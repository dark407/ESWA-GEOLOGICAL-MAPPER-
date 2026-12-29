import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import nodemailer from 'nodemailer';

export interface MasterSessionPayload {
  sub: string;
  role: 'master';
  iat: number;
  exp: number;
  jti: string;
}

interface StoredMasterChallenge {
  email: string;
  salt: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

export interface MasterAuthDeliveryResult {
  delivered: boolean;
  method: string;
}

export interface MasterAuthOptions {
  allowedEmails?: string[];
  sessionSecret?: string;
  challengeFilePath?: string;
  mirrorConfigPath?: string;
  ttlMs?: number;
  sessionTtlMs?: number;
  maxVerifyAttempts?: number;
  sendLimitPerIp?: number;
  sendLimitPerEmail?: number;
  verifyLimitPerIp?: number;
  rateWindowMs?: number;
  now?: () => number;
  deliverCode?: (params: {
    email: string;
    code: string;
    expiresMinutes: number;
  }) => Promise<MasterAuthDeliveryResult>;
}

const DEFAULT_CHALLENGE_FILE = '/tmp/akash-release-cache/master-auth-challenge.json';
const DEFAULT_MIRROR_CONFIG = '/tmp/akash-release-cache/licensing-cloud-mirror.json';
const DEFAULT_CHALLENGE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const DEFAULT_MAX_VERIFY_ATTEMPTS = 5;
const DEFAULT_RATE_WINDOW_MS = 15 * 60 * 1000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Ephemeral CSPRNG fallback when SESSION_SIGNING_SECRET is not configured in env.
// Never hardcoded and regenerated on each server boot.
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

export function parseAllowedOwnerEmails(raw?: string): string[] {
  const source = raw !== undefined ? raw : process.env.MASTER_OWNER_EMAILS || '';
  return Array.from(
    new Set(
      source
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter((entry) => EMAIL_REGEX.test(entry))
    )
  );
}

function resolveSessionSecret(override?: string): string {
  const candidate = (override ?? process.env.SESSION_SIGNING_SECRET ?? '').trim();
  if (candidate.length >= 16) {
    return candidate;
  }
  return EPHEMERAL_SESSION_SECRET;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

export function signMasterSessionToken(
  email: string,
  options?: { secret?: string; ttlMs?: number; nowMs?: number }
): { token: string; expiresAt: number; payload: MasterSessionPayload } {
  const nowMs = options?.nowMs ?? Date.now();
  const ttlMs = options?.ttlMs ?? DEFAULT_SESSION_TTL_MS;
  const iat = Math.floor(nowMs / 1000);
  const exp = Math.floor((nowMs + ttlMs) / 1000);
  const payload: MasterSessionPayload = {
    sub: email.trim().toLowerCase(),
    role: 'master',
    iat,
    exp,
    jti: crypto.randomUUID(),
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const secret = resolveSessionSecret(options?.secret);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();
  return {
    token: `${encodedPayload}.${base64UrlEncode(sig)}`,
    expiresAt: exp * 1000,
    payload,
  };
}

export function verifyMasterSessionToken(
  token: string,
  options?: { secret?: string; nowMs?: number }
): MasterSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [encodedPayload, encodedSig] = parts;
  const secret = resolveSessionSecret(options?.secret);
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest();

  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecode(encodedSig);
  } catch {
    return null;
  }

  if (actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  let payload: MasterSessionPayload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload).toString('utf8'));
  } catch {
    return null;
  }

  const nowSec = Math.floor((options?.nowMs ?? Date.now()) / 1000);
  if (
    !payload ||
    payload.role !== 'master' ||
    typeof payload.sub !== 'string' ||
    !EMAIL_REGEX.test(payload.sub) ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec
  ) {
    return null;
  }

  return payload;
}

class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  check(
    key: string,
    maxRequests: number,
    windowMs: number,
    nowMs: number
  ): { allowed: boolean; retryAfterSec: number } {
    const cutoff = nowMs - windowMs;
    const recent = (this.buckets.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      this.buckets.set(key, recent);
      return { allowed: false, retryAfterSec };
    }
    recent.push(nowMs);
    this.buckets.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  }
}

function hashChallengeCode(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 32).toString('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIp(req: express.Request): string {
  const ip = String(req.ip || req.socket?.remoteAddress || 'unknown').trim();
  return ip || 'unknown';
}

function readServerEmailCredentials(mirrorConfigPath: string): {
  oauthAccessToken: string;
  smtpUser: string;
  smtpAppPassword: string;
} {
  let oauthAccessToken = '';
  let smtpUser = (process.env.GMAIL_SMTP_USER || '').trim();
  let smtpAppPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();

  try {
    if (fs.existsSync(mirrorConfigPath)) {
      const parsed = JSON.parse(fs.readFileSync(mirrorConfigPath, 'utf8'));
      const cfg = parsed?.email_config;
      if (cfg && typeof cfg === 'object') {
        if (!oauthAccessToken && typeof cfg.oauthAccessToken === 'string') {
          oauthAccessToken = cfg.oauthAccessToken.trim();
        }
        if (!smtpUser && typeof cfg.smtpUser === 'string') {
          smtpUser = cfg.smtpUser.trim();
        }
        if (!smtpAppPassword && typeof cfg.smtpAppPassword === 'string') {
          smtpAppPassword = cfg.smtpAppPassword.replace(/\s+/g, '').trim();
        }
      }
    }
  } catch {
    // Ignore mirror config read error; fall back to env only
  }

  return { oauthAccessToken, smtpUser, smtpAppPassword };
}

async function defaultDeliverCode(
  params: { email: string; code: string; expiresMinutes: number },
  mirrorConfigPath: string
): Promise<MasterAuthDeliveryResult> {
  const { email, code, expiresMinutes } = params;
  const { oauthAccessToken, smtpUser, smtpAppPassword } =
    readServerEmailCredentials(mirrorConfigPath);

  const subject = 'ESWA Software Access Control — Master Verification Code';
  const textBody = [
    'ESWA GEOLOGICAL MAPPER — SOFTWARE ACCESS CONTROL',
    '',
    `Your 6-Digit Master Verification Code is: ${code}`,
    '',
    `Master Account: ${email}`,
    `Valid for: ${expiresMinutes} minutes`,
    '',
    'If you did not request this code, ignore this email.',
  ].join('\n');

  const htmlBody = `<div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px; border: 1px solid #f59e0b;">
    <h2 style="color: #fbbf24; margin-top: 0; font-size: 18px;">ESWA Software Access Control</h2>
    <p style="color: #cbd5e1; font-size: 14px; line-height: 1.5;">
      Use the following 6-digit verification code to complete Master Owner sign-in:
    </p>
    <div style="background: #020617; border: 2px solid #f59e0b; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
      <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 6px;">Master Verification Code</div>
      <div style="font-family: monospace; font-size: 32px; font-weight: 900; letter-spacing: 0.35em; color: #fbbf24;">${code}</div>
    </div>
    <p style="color: #94a3b8; font-size: 12px; font-family: monospace; margin-bottom: 0;">
      Master Account: ${email} · Expires in ${expiresMinutes} minutes.
    </p>
  </div>`;

  // 1. Server-stored Gmail OAuth API token
  if (oauthAccessToken) {
    try {
      const boundary = `eswa_master_otp_${crypto.randomBytes(8).toString('hex')}`;
      const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
      const mimeLines = [
        `To: ${email}`,
        `Subject: ${encodedSubject}`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        textBody,
        '',
        `--${boundary}`,
        'Content-Type: text/html; charset="UTF-8"',
        'Content-Transfer-Encoding: 8bit',
        '',
        htmlBody,
        '',
        `--${boundary}--`,
        '',
      ];
      const rawEncoded = Buffer.from(mimeLines.join('\r\n'), 'utf8')
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      const gmailResp = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${oauthAccessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw: rawEncoded }),
        }
      );
      if (gmailResp.ok) {
        return { delivered: true, method: 'GMAIL_OAUTH_API' };
      }
    } catch {
      // Fall through to SMTP
    }
  }

  // 2. Server-side Gmail SMTP via Nodemailer (requires both user and app password)
  if (smtpAppPassword && smtpUser && EMAIL_REGEX.test(smtpUser)) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: smtpUser,
          pass: smtpAppPassword,
        },
      });
      await transporter.sendMail({
        from: `"ESWA Software Access Control" <${smtpUser}>`,
        to: email,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return { delivered: true, method: 'GMAIL_SMTP' };
    } catch {
      // Fall through to unconfigured/failed result
    }
  }

  return { delivered: false, method: 'UNAVAILABLE' };
}

export function createMasterAuthHandlers(options: MasterAuthOptions = {}) {
  const challengeFilePath = options.challengeFilePath ?? DEFAULT_CHALLENGE_FILE;
  const mirrorConfigPath = options.mirrorConfigPath ?? DEFAULT_MIRROR_CONFIG;
  const ttlMs = options.ttlMs ?? DEFAULT_CHALLENGE_TTL_MS;
  const sessionTtlMs = options.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
  const maxVerifyAttempts = options.maxVerifyAttempts ?? DEFAULT_MAX_VERIFY_ATTEMPTS;
  const sendLimitPerIp = options.sendLimitPerIp ?? 5;
  const sendLimitPerEmail = options.sendLimitPerEmail ?? 3;
  const verifyLimitPerIp = options.verifyLimitPerIp ?? 20;
  const rateWindowMs = options.rateWindowMs ?? DEFAULT_RATE_WINDOW_MS;
  const now = options.now ?? (() => Date.now());
  const deliverCode =
    options.deliverCode ??
    ((params) => defaultDeliverCode(params, mirrorConfigPath));

  const getAllowedOwners = (): string[] =>
    options.allowedEmails
      ? Array.from(
          new Set(
            options.allowedEmails
              .map((entry) => entry.trim().toLowerCase())
              .filter((entry) => EMAIL_REGEX.test(entry))
          )
        )
      : parseAllowedOwnerEmails();

  const rateLimiter = new SlidingWindowRateLimiter();
  let memoryChallenges: Record<string, StoredMasterChallenge> = {};

  const persistChallenges = (challenges: Record<string, StoredMasterChallenge>) => {
    memoryChallenges = challenges;
    try {
      const dir = path.dirname(challengeFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      fs.writeFileSync(challengeFilePath, JSON.stringify(challenges), {
        encoding: 'utf8',
        mode: 0o600,
      });
    } catch {
      // In-memory store remains authoritative if disk write fails
    }
  };

  const loadChallenges = (): Record<string, StoredMasterChallenge> => {
    const currentNow = now();
    let merged: Record<string, StoredMasterChallenge> = { ...memoryChallenges };
    if (Object.keys(merged).length === 0) {
      try {
        if (fs.existsSync(challengeFilePath)) {
          const raw = JSON.parse(fs.readFileSync(challengeFilePath, 'utf8'));
          if (raw && typeof raw === 'object') {
            merged = raw;
          }
        }
      } catch {
        merged = {};
      }
    }

    const active: Record<string, StoredMasterChallenge> = {};
    for (const [emailKey, entry] of Object.entries(merged)) {
      if (
        entry &&
        typeof entry.email === 'string' &&
        typeof entry.salt === 'string' &&
        typeof entry.codeHash === 'string' &&
        typeof entry.expiresAt === 'number' &&
        entry.expiresAt > currentNow
      ) {
        active[emailKey] = {
          email: entry.email.toLowerCase(),
          salt: entry.salt,
          codeHash: entry.codeHash,
          expiresAt: entry.expiresAt,
          attempts: Number(entry.attempts) || 0,
        };
      }
    }
    memoryChallenges = active;
    return active;
  };

  const handleSendMasterCode: express.RequestHandler = async (req, res) => {
    try {
      const currentNow = now();
      const clientIp = getClientIp(req);
      const ipLimit = rateLimiter.check(
        `send:ip:${clientIp}`,
        sendLimitPerIp,
        rateWindowMs,
        currentNow
      );
      if (!ipLimit.allowed) {
        res.setHeader('Retry-After', String(ipLimit.retryAfterSec));
        res.status(429).json({
          ok: false,
          error: 'RATE_LIMITED',
          message: 'Too many verification code requests. Please try again later.',
        });
        return;
      }

      // Intentionally ignore any caller-supplied code, smtpAppPassword, or accessToken.
      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
        res.status(400).json({
          ok: false,
          error: 'INVALID_EMAIL',
          message: 'A valid owner email address is required.',
        });
        return;
      }

      const allowedOwners = getAllowedOwners();
      if (allowedOwners.length === 0 || !allowedOwners.includes(cleanEmail)) {
        res.status(403).json({
          ok: false,
          error: 'OWNER_NOT_ALLOWED',
          message: 'This email is not authorized for master sign-in.',
        });
        return;
      }

      const emailLimit = rateLimiter.check(
        `send:email:${cleanEmail}`,
        sendLimitPerEmail,
        rateWindowMs,
        currentNow
      );
      if (!emailLimit.allowed) {
        res.setHeader('Retry-After', String(emailLimit.retryAfterSec));
        res.status(429).json({
          ok: false,
          error: 'RATE_LIMITED',
          message: 'Too many verification code requests for this email. Please try again later.',
        });
        return;
      }

      // CSPRNG 6-digit code generated exclusively on the server
      const generatedCode = crypto.randomInt(100000, 1000000).toString();
      const expiresMinutes = Math.max(1, Math.round(ttlMs / 60000));

      const delivery = await deliverCode({
        email: cleanEmail,
        code: generatedCode,
        expiresMinutes,
      });

      if (!delivery.delivered) {
        res.status(503).json({
          ok: false,
          emailDelivered: false,
          error: 'DELIVERY_UNAVAILABLE',
          message:
            'Verification email could not be delivered. Configure server mail credentials and try again.',
        });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const codeHash = hashChallengeCode(generatedCode, salt);
      const challenges = loadChallenges();
      challenges[cleanEmail] = {
        email: cleanEmail,
        salt,
        codeHash,
        expiresAt: currentNow + ttlMs,
        attempts: 0,
      };
      persistChallenges(challenges);

      // Never log the code or return it in the response.
      console.info(`[Master Auth] Verification challenge dispatched (${delivery.method}).`);

      res.json({
        ok: true,
        emailDelivered: true,
        method: delivery.method,
        message: 'Verification code dispatched to the authorized owner email.',
      });
    } catch {
      res.status(500).json({ ok: false, error: 'SERVER_ERROR' });
    }
  };

  const handleVerifyMasterCode: express.RequestHandler = (req, res) => {
    try {
      const currentNow = now();
      const clientIp = getClientIp(req);
      const ipLimit = rateLimiter.check(
        `verify:ip:${clientIp}`,
        verifyLimitPerIp,
        rateWindowMs,
        currentNow
      );
      if (!ipLimit.allowed) {
        res.setHeader('Retry-After', String(ipLimit.retryAfterSec));
        res.status(429).json({
          ok: false,
          valid: false,
          error: 'RATE_LIMITED',
          message: 'Too many verification attempts. Please try again later.',
        });
        return;
      }

      const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
      const cleanCode = String(req.body?.enteredCode || '').trim();
      if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || !/^\d{6}$/.test(cleanCode)) {
        res.status(400).json({
          ok: false,
          valid: false,
          error: 'INVALID_REQUEST',
          message: 'A valid owner email and 6-digit verification code are required.',
        });
        return;
      }

      const allowedOwners = getAllowedOwners();
      if (allowedOwners.length === 0 || !allowedOwners.includes(cleanEmail)) {
        res.status(403).json({
          ok: false,
          valid: false,
          error: 'OWNER_NOT_ALLOWED',
          message: 'This email is not authorized for master sign-in.',
        });
        return;
      }

      const challenges = loadChallenges();
      const activeChallenge = challenges[cleanEmail];
      if (!activeChallenge || activeChallenge.expiresAt <= currentNow) {
        res.status(401).json({
          ok: false,
          valid: false,
          error: 'CHALLENGE_MISSING_OR_EXPIRED',
          message: 'No active verification code found for this email.',
        });
        return;
      }

      if (activeChallenge.attempts >= maxVerifyAttempts) {
        delete challenges[cleanEmail];
        persistChallenges(challenges);
        res.status(429).json({
          ok: false,
          valid: false,
          error: 'MAX_ATTEMPTS_EXCEEDED',
          message: 'Maximum verification attempts exceeded. Request a new code.',
        });
        return;
      }

      const candidateHash = hashChallengeCode(cleanCode, activeChallenge.salt);
      const isMatch = timingSafeHexEqual(candidateHash, activeChallenge.codeHash);

      if (!isMatch) {
        activeChallenge.attempts += 1;
        if (activeChallenge.attempts >= maxVerifyAttempts) {
          delete challenges[cleanEmail];
          persistChallenges(challenges);
          res.status(429).json({
            ok: false,
            valid: false,
            error: 'MAX_ATTEMPTS_EXCEEDED',
            message: 'Maximum verification attempts exceeded. Request a new code.',
          });
          return;
        }
        challenges[cleanEmail] = activeChallenge;
        persistChallenges(challenges);
        res.status(401).json({
          ok: false,
          valid: false,
          error: 'INVALID_CODE',
          attemptsRemaining: maxVerifyAttempts - activeChallenge.attempts,
          message: 'Invalid verification code.',
        });
        return;
      }

      // Single-use: consume and delete the challenge immediately on success
      delete challenges[cleanEmail];
      persistChallenges(challenges);

      const session = signMasterSessionToken(cleanEmail, {
        secret: options.sessionSecret,
        ttlMs: sessionTtlMs,
        nowMs: currentNow,
      });

      res.json({
        ok: true,
        valid: true,
        sessionToken: session.token,
        expiresAt: session.expiresAt,
      });
    } catch {
      res.status(500).json({ ok: false, valid: false, error: 'SERVER_ERROR' });
    }
  };

  return { handleSendMasterCode, handleVerifyMasterCode };
}
