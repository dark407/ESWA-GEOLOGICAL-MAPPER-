import { describe, expect, it } from 'vitest';
import type express from 'express';
import {
  createFirebaseAuthMiddleware,
  isAdminClaim,
  resolveAuthorizedEngineeringScope,
  type AuthenticatedRequest,
  type VerifyIdTokenFn,
} from '../server/firebaseAuthMiddleware';

function createMockReq(options?: {
  method?: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
}): AuthenticatedRequest {
  return {
    method: options?.method ?? 'GET',
    headers: options?.headers ?? {},
    query: options?.query ?? {},
    body: options?.body ?? {},
  } as unknown as AuthenticatedRequest;
}

function createMockRes() {
  const state: { statusCode: number; jsonBody: any } = {
    statusCode: 200,
    jsonBody: null,
  };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.jsonBody = payload;
      return res;
    },
  } as unknown as express.Response;
  return { res, state };
}

const fakeVerifyIdToken: VerifyIdTokenFn = async (token) => {
  if (token === 'valid-user-a') {
    return { uid: 'user_alpha', email: 'alpha@example.com' };
  }
  if (token === 'valid-user-b') {
    return { uid: 'user_beta', email: 'beta@example.com' };
  }
  if (token === 'valid-admin') {
    return { uid: 'admin_uid', email: 'admin@example.com', admin: true };
  }
  if (token === 'spoofed-admin-string') {
    return { uid: 'user_spoof', email: 'spoof@example.com', admin: 'true' };
  }
  throw new Error('Invalid token');
};

describe('SEC-2: Licensing and engineering route authentication & authorization', () => {
  const { requireFirebaseAuth, requireFirebaseAdmin } = createFirebaseAuthMiddleware({
    verifyIdToken: fakeVerifyIdToken,
  });

  it('returns 401 when no token, malformed header, or invalid token is provided', async () => {
    for (const middleware of [requireFirebaseAuth, requireFirebaseAdmin]) {
      // Missing header
      const noHeaderReq = createMockReq();
      const noHeaderRes = createMockRes();
      let nextCalled = false;
      await middleware(noHeaderReq, noHeaderRes.res, () => {
        nextCalled = true;
      });
      expect(noHeaderRes.state.statusCode).toBe(401);
      expect(nextCalled).toBe(false);

      // Non-Bearer scheme
      const badSchemeReq = createMockReq({ headers: { authorization: 'Basic abc123' } });
      const badSchemeRes = createMockRes();
      await middleware(badSchemeReq, badSchemeRes.res, () => {
        nextCalled = true;
      });
      expect(badSchemeRes.state.statusCode).toBe(401);
      expect(nextCalled).toBe(false);

      // Invalid token
      const badTokenReq = createMockReq({ headers: { authorization: 'Bearer forged-token' } });
      const badTokenRes = createMockRes();
      await middleware(badTokenReq, badTokenRes.res, () => {
        nextCalled = true;
      });
      expect(badTokenRes.state.statusCode).toBe(401);
      expect(nextCalled).toBe(false);
    }
  });

  it('allows only verified admin custom claims on licensing endpoints (non-admin gets 403)', async () => {
    // Normal authenticated user -> 403
    const userReq = createMockReq({ headers: { authorization: 'Bearer valid-user-a' } });
    const userRes = createMockRes();
    let nextCalled = false;
    await requireFirebaseAdmin(userReq, userRes.res, () => {
      nextCalled = true;
    });
    expect(userRes.state.statusCode).toBe(403);
    expect(nextCalled).toBe(false);

    // String-typed admin claim must NOT grant admin access -> 403
    const spoofReq = createMockReq({
      headers: { authorization: 'Bearer spoofed-admin-string' },
    });
    const spoofRes = createMockRes();
    await requireFirebaseAdmin(spoofReq, spoofRes.res, () => {
      nextCalled = true;
    });
    expect(spoofRes.state.statusCode).toBe(403);
    expect(nextCalled).toBe(false);

    // Verified admin claim -> allowed
    const adminReq = createMockReq({ headers: { authorization: 'Bearer valid-admin' } });
    const adminRes = createMockRes();
    await requireFirebaseAdmin(adminReq, adminRes.res, () => {
      nextCalled = true;
    });
    expect(adminRes.state.statusCode).toBe(200);
    expect(nextCalled).toBe(true);
    expect(adminReq.auth?.isAdmin).toBe(true);

    expect(isAdminClaim({ admin: true })).toBe(true);
    expect(isAdminClaim({ role: 'admin' })).toBe(true);
    expect(isAdminClaim({ role: 'master' })).toBe(true);
    expect(isAdminClaim({ admin: 'true' })).toBe(false);
    expect(isAdminClaim({})).toBe(false);
  });

  it("derives engineering owner strictly from verified token and returns 403 for another user's ownerScope", async () => {
    // Own scope omitted -> resolves to verified token uid
    const ownReq = createMockReq({ headers: { authorization: 'Bearer valid-user-a' } });
    const ownRes = createMockRes();
    let authed = false;
    await requireFirebaseAuth(ownReq, ownRes.res, () => {
      authed = true;
    });
    expect(authed).toBe(true);
    expect(resolveAuthorizedEngineeringScope(ownReq, ownRes.res)).toBe('user_alpha');

    // Explicit matching scope -> allowed
    const matchReq = createMockReq({
      headers: { authorization: 'Bearer valid-user-a', 'x-eswa-user-uid': 'user_alpha' },
      query: { ownerScope: 'user_alpha' },
      body: { ownerScope: 'user_alpha' },
    });
    const matchRes = createMockRes();
    await requireFirebaseAuth(matchReq, matchRes.res, () => {});
    expect(resolveAuthorizedEngineeringScope(matchReq, matchRes.res)).toBe('user_alpha');

    // Another user via query param -> 403
    const queryAttackReq = createMockReq({
      headers: { authorization: 'Bearer valid-user-a' },
      query: { ownerScope: 'user_beta' },
    });
    const queryAttackRes = createMockRes();
    await requireFirebaseAuth(queryAttackReq, queryAttackRes.res, () => {});
    expect(resolveAuthorizedEngineeringScope(queryAttackReq, queryAttackRes.res)).toBeNull();
    expect(queryAttackRes.state.statusCode).toBe(403);

    // Another user via body -> 403
    const bodyAttackReq = createMockReq({
      headers: { authorization: 'Bearer valid-user-a' },
      body: { ownerScope: 'user_beta' },
    });
    const bodyAttackRes = createMockRes();
    await requireFirebaseAuth(bodyAttackReq, bodyAttackRes.res, () => {});
    expect(resolveAuthorizedEngineeringScope(bodyAttackReq, bodyAttackRes.res)).toBeNull();
    expect(bodyAttackRes.state.statusCode).toBe(403);

    // Another user via x-eswa-user-uid header -> 403
    const headerAttackReq = createMockReq({
      headers: { authorization: 'Bearer valid-user-a', 'x-eswa-user-uid': 'user_beta' },
    });
    const headerAttackRes = createMockRes();
    await requireFirebaseAuth(headerAttackReq, headerAttackRes.res, () => {});
    expect(resolveAuthorizedEngineeringScope(headerAttackReq, headerAttackRes.res)).toBeNull();
    expect(headerAttackRes.state.statusCode).toBe(403);
  });
});
