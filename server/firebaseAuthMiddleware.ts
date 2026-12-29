import fs from 'fs';
import path from 'path';
import type express from 'express';
import { getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

export interface VerifiedAuthContext {
  uid: string;
  email: string | null;
  isAdmin: boolean;
  adminMethod?: 'custom_claim' | 'verified_owner_email';
  claims: Record<string, unknown>;
}

export interface AuthenticatedRequest extends express.Request {
  auth?: VerifiedAuthContext;
}

export type VerifyIdTokenFn = (
  token: string
) => Promise<Pick<DecodedIdToken, 'uid'> & Record<string, unknown>>;

let cachedAdminApp: App | null = null;

function readConfiguredProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('Missing firebase-applet-config.json for Firebase ID token verification.');
  }
  const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId?: unknown;
  };
  const projectId = String(parsed?.projectId || '').trim();
  if (!projectId || projectId === 'remixed-project-id' || projectId === 'DEFAULT_GHP_PROJECT') {
    throw new Error('firebase-applet-config.json does not contain a valid projectId.');
  }
  return projectId;
}

function getFirebaseAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  const projectId = readConfiguredProjectId();
  cachedAdminApp = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  return cachedAdminApp;
}

/**
 * Verifies a Firebase ID token without requiring IAM permissions
 * (does not pass checkRevoked=true, so it works on both Starter Tier and user-owned projects).
 */
export const defaultVerifyFirebaseIdToken: VerifyIdTokenFn = async (token: string) => {
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);
  return decoded as Pick<DecodedIdToken, 'uid'> & Record<string, unknown>;
};

const DEFAULT_ADMIN_OWNER_EMAILS = ['akashdhanusheswar@gmail.com'];
const ADMIN_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseAllowedAdminOwnerEmails(raw?: string): string[] {
  const source = raw !== undefined ? raw : process.env.MASTER_OWNER_EMAILS || '';
  const parsed = Array.from(
    new Set(
      source
        .split(',')
        .map((entry) => entry.trim().toLowerCase())
        .filter((entry) => ADMIN_EMAIL_REGEX.test(entry))
    )
  );
  if (parsed.length > 0) return parsed;
  return raw !== undefined ? [] : [...DEFAULT_ADMIN_OWNER_EMAILS];
}

export function isAdminClaim(claims: Record<string, unknown>): boolean {
  if (claims.admin === true) return true;
  if (claims.eswaAdmin === true) return true;
  if (claims.role === 'admin' || claims.role === 'master') return true;
  return false;
}

export function isVerifiedOwnerAdmin(
  claims: Record<string, unknown>,
  allowedOwnerEmails?: string[]
): { isAdmin: boolean; method?: 'custom_claim' | 'verified_owner_email' } {
  if (isAdminClaim(claims)) {
    return { isAdmin: true, method: 'custom_claim' };
  }
  const emailVerified = claims.email_verified === true;
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  if (emailVerified && email) {
    const allowList = allowedOwnerEmails ?? parseAllowedAdminOwnerEmails();
    if (allowList.includes(email)) {
      return { isAdmin: true, method: 'verified_owner_email' };
    }
  }
  return { isAdmin: false };
}

export function extractBearerToken(req: express.Request): string | null {
  const rawHeader = req.headers.authorization || req.headers.Authorization;
  const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  if (!headerVal || typeof headerVal !== 'string') return null;
  const match = headerVal.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

export function sanitizeOwnerScope(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

/**
 * Resolves the engineering workspace owner strictly from the verified Firebase token.
 * If the caller supplies a different ownerScope in query, body, or x-eswa-user-uid header,
 * responds with 403 and returns null.
 */
export function resolveAuthorizedEngineeringScope(
  req: AuthenticatedRequest,
  res: express.Response
): string | null {
  const verifiedUid = sanitizeOwnerScope(req.auth?.uid);
  if (!verifiedUid) {
    res.status(401).json({
      ok: false,
      error: 'AUTHENTICATION_REQUIRED',
      message: 'A valid Firebase ID token is required.',
    });
    return null;
  }

  const candidateScopes: unknown[] = [
    req.query?.ownerScope,
    (req.body as { ownerScope?: unknown } | undefined)?.ownerScope,
    req.headers?.['x-eswa-user-uid'],
  ];

  for (const candidate of candidateScopes) {
    if (candidate === undefined || candidate === null) continue;
    const rawStr = Array.isArray(candidate) ? String(candidate[0] ?? '') : String(candidate);
    if (!rawStr.trim()) continue;
    const sanitizedCandidate = sanitizeOwnerScope(rawStr);
    if (sanitizedCandidate !== verifiedUid) {
      res.status(403).json({
        ok: false,
        error: 'FORBIDDEN_OWNER_SCOPE',
        message: "Access to another user's engineering data is forbidden.",
      });
      return null;
    }
  }

  return verifiedUid;
}

export function createFirebaseAuthMiddleware(options?: {
  verifyIdToken?: VerifyIdTokenFn;
  allowedOwnerEmails?: string[];
}) {
  const verifyIdToken = options?.verifyIdToken ?? defaultVerifyFirebaseIdToken;

  const verifyAndAttachAuth = async (
    req: AuthenticatedRequest,
    res: express.Response
  ): Promise<VerifiedAuthContext | null> => {
    if (req.method === 'OPTIONS') {
      return null;
    }

    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        ok: false,
        error: 'AUTHENTICATION_REQUIRED',
        message: 'Authorization Bearer Firebase ID token is required.',
      });
      return null;
    }

    try {
      const decoded = await verifyIdToken(token);
      const uid = typeof decoded?.uid === 'string' ? decoded.uid.trim() : '';
      if (!uid) {
        res.status(401).json({
          ok: false,
          error: 'INVALID_ID_TOKEN',
          message: 'Firebase ID token is missing a valid user ID.',
        });
        return null;
      }

      const adminCheck = isVerifiedOwnerAdmin(decoded, options?.allowedOwnerEmails);
      const authCtx: VerifiedAuthContext = {
        uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        isAdmin: adminCheck.isAdmin,
        adminMethod: adminCheck.method,
        claims: decoded,
      };
      req.auth = authCtx;
      return authCtx;
    } catch {
      res.status(401).json({
        ok: false,
        error: 'INVALID_ID_TOKEN',
        message: 'Invalid or expired Firebase ID token.',
      });
      return null;
    }
  };

  const requireFirebaseAuth: express.RequestHandler = async (req, res, next) => {
    if (req.method === 'OPTIONS') {
      next();
      return;
    }
    const authCtx = await verifyAndAttachAuth(req as AuthenticatedRequest, res);
    if (!authCtx) return;
    next();
  };

  const requireFirebaseAdmin: express.RequestHandler = async (req, res, next) => {
    if (req.method === 'OPTIONS') {
      next();
      return;
    }
    const authCtx = await verifyAndAttachAuth(req as AuthenticatedRequest, res);
    if (!authCtx) return;
    if (!authCtx.isAdmin) {
      res.status(403).json({
        ok: false,
        error: 'ADMIN_REQUIRED',
        message: 'Administrator privileges are required for licensing endpoints.',
      });
      return;
    }
    next();
  };

  return {
    requireFirebaseAuth,
    requireFirebaseAdmin,
  };
}
