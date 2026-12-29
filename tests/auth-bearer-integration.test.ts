import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type express from 'express';
import {
  auth,
  authenticatedFetch,
  getFirebaseAuthHeaders,
} from '../src/firebase';
import {
  createFirebaseAuthMiddleware,
  isVerifiedOwnerAdmin,
  type AuthenticatedRequest,
  type VerifyIdTokenFn,
} from '../server/firebaseAuthMiddleware';
import {
  createBindPcHandler,
  type LicensingStoreShape,
} from '../server/licensingBindPc';
import {
  grantOwnerAdminClaim,
  parseSetAdminArgs,
  type AdminClaimAuthClient,
} from '../scripts/set-admin-claim';

const repoRoot = path.resolve(__dirname, '..');

function createMockReq(options?: {
  method?: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}): AuthenticatedRequest {
  return {
    method: options?.method ?? 'POST',
    headers: options?.headers ?? {},
    body: options?.body ?? {},
    query: {},
  } as unknown as AuthenticatedRequest;
}

function createMockRes() {
  const state: { statusCode: number; jsonBody: unknown } = {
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

describe('Sign-in, Bearer ID token forwarding, route protection, and admin claim script', () => {
  const originalUser = auth.currentUser;

  afterEach(() => {
    auth.currentUser = originalUser;
  });

  it('attaches Authorization: Bearer <idToken> when signed in and strips it when signed out', async () => {
    auth.currentUser = {
      uid: 'u_signed_in',
      email: 'user@example.com',
      getIdToken: async () => 'firebase-id-token-abc',
    };

    const captured: Array<{ url: RequestInfo | URL; init: RequestInit }> = [];
    const mockFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      captured.push({ url, init: init ?? {} });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    await authenticatedFetch(
      '/api/ai/eswa-chat',
      {
        method: 'POST',
        body: JSON.stringify({ message: 'Check FOS' }),
      },
      mockFetch
    );

    expect(captured).toHaveLength(1);
    const signedInHeaders = captured[0].init.headers as Record<string, string>;
    expect(signedInHeaders.Authorization).toBe('Bearer firebase-id-token-abc');
    expect(signedInHeaders['Content-Type']).toBe('application/json');

    // Signed out: never attach or forward a spoofed Authorization header
    auth.currentUser = null;
    const signedOutHeaders = await getFirebaseAuthHeaders(true, {
      authorization: 'Bearer spoofed-client-token',
    });
    expect(signedOutHeaders.Authorization).toBeUndefined();
    expect(signedOutHeaders.authorization).toBeUndefined();
    expect(signedOutHeaders['Content-Type']).toBe('application/json');
  });

  it('returns 401 signed out, 403 non-admin on admin list, and 200 signed in for AI chat, CAD import, licence activation, and admin list', async () => {
    const verifyIdToken: VerifyIdTokenFn = async (token) => {
      if (token === 'user-token') {
        return { uid: 'uid_user', email: 'user@example.com', email_verified: true };
      }
      if (token === 'owner-admin-token') {
        return {
          uid: 'uid_owner',
          email: 'owner@example.com',
          email_verified: true,
          admin: true,
        };
      }
      throw new Error('Invalid token');
    };

    const { requireFirebaseAuth, requireFirebaseAdmin } = createFirebaseAuthMiddleware({
      verifyIdToken,
    });

    const store: LicensingStoreShape = {
      access_requests: {},
      software_licenses: {
        uid_user: {
          userId: 'uid_user',
          ownerUid: 'uid_user',
          email: 'user@example.com',
          status: 'ACTIVE',
          boundPcHardwareId: '',
        },
      },
      software_releases: {},
      master_pcs: {},
    };
    const bindPcHandler = createBindPcHandler({
      readStore: () => store,
      writeStore: (next) => {
        Object.assign(store, next);
      },
    });

    const invokeRoute = async (
      middleware: express.RequestHandler,
      handler: express.RequestHandler,
      req: AuthenticatedRequest
    ) => {
      const mockRes = createMockRes();
      let passed = false;
      await middleware(req, mockRes.res, () => {
        passed = true;
      });
      if (passed) {
        await handler(req, mockRes.res, () => {});
      }
      return mockRes.state;
    };

    const okHandler: express.RequestHandler = (_req, res) => {
      res.status(200).json({ ok: true });
    };

    // Signed out -> 401 on all four flows
    for (const [mw, handler] of [
      [requireFirebaseAuth, okHandler], // /api/ai/eswa-chat
      [requireFirebaseAuth, okHandler], // /api/geometry/parse-cad
      [requireFirebaseAuth, bindPcHandler], // /api/licensing/bind-pc
      [requireFirebaseAdmin, okHandler], // /api/licensing/state
    ] as const) {
      const res = await invokeRoute(
        mw,
        handler,
        createMockReq({
          body: { licenseUserId: 'uid_user', pcHardwareId: 'PC-TEST-1001' },
        })
      );
      expect(res.statusCode).toBe(401);
    }

    // Signed-in normal user -> 200 on AI chat, CAD import, licence activation; 403 on admin list
    const userAuthHeader = { authorization: 'Bearer user-token' };
    expect(
      (await invokeRoute(requireFirebaseAuth, okHandler, createMockReq({ headers: userAuthHeader }))).statusCode
    ).toBe(200);
    expect(
      (await invokeRoute(requireFirebaseAuth, okHandler, createMockReq({ headers: userAuthHeader }))).statusCode
    ).toBe(200);
    expect(
      (
        await invokeRoute(
          requireFirebaseAuth,
          bindPcHandler,
          createMockReq({
            headers: userAuthHeader,
            body: { licenseUserId: 'uid_user', pcHardwareId: 'PC-USER-9001' },
          })
        )
      ).statusCode
    ).toBe(200);
    expect(
      (await invokeRoute(requireFirebaseAdmin, okHandler, createMockReq({ headers: userAuthHeader }))).statusCode
    ).toBe(403);

    // Signed-in owner with admin custom claim -> 200 on admin list
    const adminRes = await invokeRoute(
      requireFirebaseAdmin,
      okHandler,
      createMockReq({ headers: { authorization: 'Bearer owner-admin-token' } })
    );
    expect(adminRes.statusCode).toBe(200);
  });

  it('wires authenticatedFetch on AI/CAD client calls and Firebase Google Sign-In on master & licence screens', () => {
    const clientFiles = [
      'src/components/EswaAiExecutiveChatbot.tsx',
      'src/components/QuickSketchShapeSolver.tsx',
      'src/components/FreeformCustomProfileEditor.tsx',
      'src/engine/cvPipeline.ts',
      'src/engine/digitalTwinPhotogrammetryEngine.ts',
      'src/App.tsx',
    ];
    for (const rel of clientFiles) {
      const src = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
      expect(src, `${rel} must use authenticatedFetch`).toContain('authenticatedFetch(');
    }

    const masterPortal = fs.readFileSync(
      path.join(repoRoot, 'src/components/MasterAdminPortalWebsite.tsx'),
      'utf8'
    );
    expect(masterPortal).toContain('googleSignIn');
    expect(masterPortal).toContain('verifyMasterAdminWithServer');
    expect(masterPortal).not.toContain('Direct Gmail Username');

    // Starter Tier verified owner email checks (no IAM required)
    expect(
      isVerifiedOwnerAdmin({
        email: 'akashdhanusheswar@gmail.com',
        email_verified: true,
      })
    ).toEqual({ isAdmin: true, method: 'verified_owner_email' });
    expect(
      isVerifiedOwnerAdmin({
        email: 'akashdhanusheswar@gmail.com',
        email_verified: false,
      })
    ).toEqual({ isAdmin: false });
    expect(
      isVerifiedOwnerAdmin({
        email: 'stranger@example.com',
        email_verified: true,
      })
    ).toEqual({ isAdmin: false });
    expect(
      isVerifiedOwnerAdmin({
        admin: 'true',
        email: 'stranger@example.com',
        email_verified: true,
      })
    ).toEqual({ isAdmin: false });
    expect(
      isVerifiedOwnerAdmin({
        admin: true,
        email: 'any@example.com',
      })
    ).toEqual({ isAdmin: true, method: 'custom_claim' });

    const licenceGate = fs.readFileSync(
      path.join(repoRoot, 'src/components/SoftwareAccessGateAndUpdater.tsx'),
      'utf8'
    );
    expect(licenceGate).toContain('googleSignIn');
    expect(licenceGate).toContain('Sign in with Google');
    expect(licenceGate).not.toContain('Password / Position / Mobile Number');

    const serverSrc = fs.readFileSync(path.join(repoRoot, 'server.ts'), 'utf8');
    expect(serverSrc).toMatch(/app\.get\(['"]\/api\/auth\/admin-status['"],\s*requireFirebaseAdmin/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api\/ai['"],\s*aiRateLimit,\s*requireFirebaseAuth\)/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api\/geometry['"],\s*requireFirebaseAuth\)/);
    expect(serverSrc).toMatch(/app\.get\(['"]\/api\/licensing\/state['"],\s*requireFirebaseAdmin/);
    expect(serverSrc).toMatch(/app\.post\(\s*['"]\/api\/licensing\/bind-pc['"],\s*requireFirebaseAuth/);
  });

  it('validates args and grants/revokes owner admin custom claims in scripts/set-admin-claim.ts without hardcoded secrets', async () => {
    expect(() => parseSetAdminArgs([])).toThrow();
    expect(() => parseSetAdminArgs(['--email', 'not-an-email'])).toThrow();
    expect(parseSetAdminArgs(['--email', 'Owner@Example.com'])).toEqual({
      email: 'owner@example.com',
      uid: undefined,
      revoke: false,
    });
    expect(parseSetAdminArgs(['--uid=abc1234', '--revoke'])).toEqual({
      email: undefined,
      uid: 'abc1234',
      revoke: true,
    });

    let storedClaims: Record<string, unknown> | null = { org: 'ESWA' };
    const mockAuthClient: AdminClaimAuthClient = {
      getUserByEmail: async (email) => ({
        uid: 'owner_uid_1',
        email,
        customClaims: storedClaims ?? undefined,
      }),
      getUser: async (uid) => ({
        uid,
        email: 'owner@example.com',
        customClaims: storedClaims ?? undefined,
      }),
      setCustomUserClaims: async (_uid, claims) => {
        storedClaims = claims;
      },
    };

    const granted = await grantOwnerAdminClaim(mockAuthClient, {
      email: 'owner@example.com',
      revoke: false,
    });
    expect(granted.claims).toEqual({ org: 'ESWA', admin: true, eswaAdmin: true });
    expect(storedClaims).toEqual({ org: 'ESWA', admin: true, eswaAdmin: true });

    const revoked = await grantOwnerAdminClaim(mockAuthClient, {
      uid: 'owner_uid_1',
      revoke: true,
    });
    expect(revoked.claims).toEqual({ org: 'ESWA' });
    expect(storedClaims).toEqual({ org: 'ESWA' });

    const scriptSrc = fs.readFileSync(path.join(repoRoot, 'scripts/set-admin-claim.ts'), 'utf8');
    expect(scriptSrc).not.toMatch(/private_key|BEGIN PRIVATE KEY|client_secret/i);
  });
});
