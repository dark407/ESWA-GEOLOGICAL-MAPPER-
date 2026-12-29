import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type express from 'express';
import {
  createMasterAuthHandlers,
  verifyMasterSessionToken,
} from '../server/masterAuth';

function createMockReq(body: Record<string, unknown>, ip = '127.0.0.1'): express.Request {
  return {
    body,
    ip,
    headers: {},
    socket: { remoteAddress: ip },
  } as unknown as express.Request;
}

function createMockRes() {
  const state: {
    statusCode: number;
    headers: Record<string, string>;
    jsonBody: any;
  } = {
    statusCode: 200,
    headers: {},
    jsonBody: null,
  };

  const res = {
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    setHeader(name: string, value: string) {
      state.headers[name.toLowerCase()] = String(value);
      return res;
    },
    json(payload: unknown) {
      state.jsonBody = payload;
      return res;
    },
  } as unknown as express.Response;

  return { res, state };
}

function createTempChallengePath(): string {
  return path.join(
    os.tmpdir(),
    `eswa-sec1-test-${crypto.randomBytes(6).toString('hex')}.json`
  );
}

describe('SEC-1: Master sign-in code hardening', () => {
  const tempFiles: string[] = [];

  afterEach(() => {
    vi.restoreAllMocks();
    for (const file of tempFiles.splice(0)) {
      if (fs.existsSync(file)) {
        fs.unlinkSync(file);
      }
    }
  });

  it('never returns or logs the generated code, ignores caller-supplied code, and rejects non-owner emails', async () => {
    const challengeFilePath = createTempChallengePath();
    tempFiles.push(challengeFilePath);

    let deliveredCode = '';
    const logSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const handlers = createMasterAuthHandlers({
      allowedEmails: ['owner@example.com'],
      sessionSecret: 'test-only-signing-secret-key-123456',
      challengeFilePath,
      deliverCode: async ({ code }) => {
        deliveredCode = code;
        return { delivered: true, method: 'TEST_DELIVERY' };
      },
    });

    // Non-owner email must be rejected
    const nonOwnerRes = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'attacker@example.com', code: '123456' }, '10.0.0.1'),
      nonOwnerRes.res,
      () => {}
    );
    expect(nonOwnerRes.state.statusCode).toBe(403);
    expect(deliveredCode).toBe('');

    // Owner request with caller-chosen code must ignore it
    const ownerRes = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'owner@example.com', code: '999999' }, '10.0.0.2'),
      ownerRes.res,
      () => {}
    );
    expect(ownerRes.state.statusCode).toBe(200);
    expect(/^\d{6}$/.test(deliveredCode)).toBe(true);
    expect(ownerRes.state.jsonBody.code).toBeUndefined();
    expect(JSON.stringify(ownerRes.state.jsonBody)).not.toContain(deliveredCode);

    const allLogs = [
      ...logSpy.mock.calls,
      ...warnSpy.mock.calls,
      ...errorSpy.mock.calls,
    ]
      .flat()
      .map(String)
      .join(' ');
    expect(allLogs).not.toContain(deliveredCode);

    // Persisted file must not store the plaintext code
    const diskRaw = fs.readFileSync(challengeFilePath, 'utf8');
    expect(diskRaw).not.toContain(deliveredCode);
  });

  it('ties codes to the requesting email, enforces 5-attempt cap, single use, signed session, and rate limiting', async () => {
    const challengeFilePath = createTempChallengePath();
    tempFiles.push(challengeFilePath);

    const deliveredCodes = new Map<string, string>();
    const secret = 'test-only-signing-secret-key-654321';

    const handlers = createMasterAuthHandlers({
      allowedEmails: ['owner1@example.com', 'owner2@example.com'],
      sessionSecret: secret,
      challengeFilePath,
      sendLimitPerIp: 3,
      sendLimitPerEmail: 2,
      deliverCode: async ({ email, code }) => {
        deliveredCodes.set(email, code);
        return { delivered: true, method: 'TEST_DELIVERY' };
      },
    });

    // Issue code for owner1
    const send1 = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'owner1@example.com' }, '10.0.0.10'),
      send1.res,
      () => {}
    );
    expect(send1.state.statusCode).toBe(200);
    const owner1Code = deliveredCodes.get('owner1@example.com')!;

    // Code issued for owner1 must NOT verify for owner2
    const crossEmailRes = createMockRes();
    handlers.handleVerifyMasterCode(
      createMockReq({ email: 'owner2@example.com', enteredCode: owner1Code }, '10.0.0.11'),
      crossEmailRes.res,
      () => {}
    );
    expect(crossEmailRes.state.statusCode).toBe(401);
    expect(crossEmailRes.state.jsonBody.valid).toBe(false);

    // Valid verification issues a signed session token and consumes the code (single-use)
    const verifyOk = createMockRes();
    handlers.handleVerifyMasterCode(
      createMockReq({ email: 'owner1@example.com', enteredCode: owner1Code }, '10.0.0.10'),
      verifyOk.res,
      () => {}
    );
    expect(verifyOk.state.statusCode).toBe(200);
    expect(verifyOk.state.jsonBody.valid).toBe(true);
    const sessionToken = String(verifyOk.state.jsonBody.sessionToken || '');
    const verifiedSession = verifyMasterSessionToken(sessionToken, { secret });
    expect(verifiedSession?.sub).toBe('owner1@example.com');
    expect(verifiedSession?.role).toBe('master');

    // Reusing the same code must fail
    const reuseRes = createMockRes();
    handlers.handleVerifyMasterCode(
      createMockReq({ email: 'owner1@example.com', enteredCode: owner1Code }, '10.0.0.10'),
      reuseRes.res,
      () => {}
    );
    expect(reuseRes.state.statusCode).toBe(401);
    expect(reuseRes.state.jsonBody.valid).toBe(false);

    // Issue a second code and exhaust 5 wrong attempts
    const send2 = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'owner1@example.com' }, '10.0.0.10'),
      send2.res,
      () => {}
    );
    expect(send2.state.statusCode).toBe(200);
    const owner1Code2 = deliveredCodes.get('owner1@example.com')!;
    const wrongCode = owner1Code2 === '000000' ? '000001' : '000000';

    for (let i = 1; i <= 4; i++) {
      const attempt = createMockRes();
      handlers.handleVerifyMasterCode(
        createMockReq({ email: 'owner1@example.com', enteredCode: wrongCode }, '10.0.0.10'),
        attempt.res,
        () => {}
      );
      expect(attempt.state.statusCode).toBe(401);
      expect(attempt.state.jsonBody.attemptsRemaining).toBe(5 - i);
    }

    const fifthAttempt = createMockRes();
    handlers.handleVerifyMasterCode(
      createMockReq({ email: 'owner1@example.com', enteredCode: wrongCode }, '10.0.0.10'),
      fifthAttempt.res,
      () => {}
    );
    expect(fifthAttempt.state.statusCode).toBe(429);

    // Even the real code must fail after lockout
    const afterLockout = createMockRes();
    handlers.handleVerifyMasterCode(
      createMockReq({ email: 'owner1@example.com', enteredCode: owner1Code2 }, '10.0.0.10'),
      afterLockout.res,
      () => {}
    );
    expect(afterLockout.state.statusCode).toBe(401);
    expect(afterLockout.state.jsonBody.valid).toBe(false);

    // 3rd send for the same email hits per-email rate limit
    const rateLimited = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'owner1@example.com' }, '10.0.0.10'),
      rateLimited.res,
      () => {}
    );
    expect(rateLimited.state.statusCode).toBe(429);
  });

  it('rejects all requests when owner allow-list is empty', async () => {
    const challengeFilePath = createTempChallengePath();
    tempFiles.push(challengeFilePath);

    const handlers = createMasterAuthHandlers({
      allowedEmails: [],
      sessionSecret: 'test-only-signing-secret-key-empty',
      challengeFilePath,
      deliverCode: async () => ({ delivered: true, method: 'TEST_DELIVERY' }),
    });

    const res = createMockRes();
    await handlers.handleSendMasterCode(
      createMockReq({ email: 'anyone@example.com' }, '10.0.0.20'),
      res.res,
      () => {}
    );
    expect(res.state.statusCode).toBe(403);
  });
});
