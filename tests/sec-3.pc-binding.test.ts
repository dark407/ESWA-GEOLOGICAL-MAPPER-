import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import type express from 'express';
import {
  createBindPcHandler,
  stripPasswordField,
  type LicensingStoreShape,
} from '../server/licensingBindPc';
import type { AuthenticatedRequest, VerifiedAuthContext } from '../server/firebaseAuthMiddleware';

function createMockReq(
  body: Record<string, unknown>,
  auth?: VerifiedAuthContext
): AuthenticatedRequest {
  return {
    body,
    auth,
    headers: {},
  } as unknown as AuthenticatedRequest;
}

function createMockRes() {
  const state: { statusCode: number; jsonBody: any } = { statusCode: 200, jsonBody: null };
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

function makeSeedStore(): LicensingStoreShape {
  return {
    access_requests: {},
    software_licenses: {
      lic_alpha: {
        userId: 'lic_alpha',
        ownerUid: 'uid_alpha',
        email: 'alpha@example.com',
        password: 'legacy-plaintext-password',
        licenseKey: 'ESWA-KEY-1234',
        boundPcHardwareId: '',
        boundPcName: '',
        status: 'ACTIVE',
        installedVersion: '2.8.0',
        lastSeenAtIso: '2026-01-01T00:00:00.000Z',
        createdAtIso: '2026-01-01T00:00:00.000Z',
      },
      lic_revoked: {
        userId: 'lic_revoked',
        ownerUid: 'uid_beta',
        email: 'beta@example.com',
        licenseKey: 'ESWA-KEY-9999',
        boundPcHardwareId: '',
        boundPcName: '',
        status: 'REVOKED',
      },
    },
    software_releases: {},
    master_pcs: {},
  };
}

describe('SEC-3: License privacy, password removal, and server-side PC binding', () => {
  it('enforces auth, ownership, single-PC lock, active status, and strips password in /api/licensing/bind-pc', () => {
    let store = makeSeedStore();
    const handler = createBindPcHandler({
      readStore: () => store,
      writeStore: (next) => {
        store = next;
      },
      nowIso: () => '2026-12-29T00:00:00.000Z',
    });

    // Unauthenticated -> 401
    const unauthRes = createMockRes();
    handler(
      createMockReq({ licenseUserId: 'lic_alpha', pcHardwareId: 'PC-AAAA-1111' }),
      unauthRes.res,
      () => {}
    );
    expect(unauthRes.state.statusCode).toBe(401);

    // Another user trying to bind someone else's unbound license -> 403
    const otherRes = createMockRes();
    handler(
      createMockReq(
        { licenseUserId: 'lic_alpha', pcHardwareId: 'PC-ATTACK-999' },
        { uid: 'uid_stranger', email: 'stranger@example.com', isAdmin: false, claims: { email_verified: true } }
      ),
      otherRes.res,
      () => {}
    );
    expect(otherRes.state.statusCode).toBe(403);
    expect(store.software_licenses.lic_alpha.boundPcHardwareId).toBe('');

    // Inactive/revoked license -> 403
    const revokedRes = createMockRes();
    handler(
      createMockReq(
        { licenseUserId: 'lic_revoked', pcHardwareId: 'PC-BETA-1111' },
        { uid: 'uid_beta', email: 'beta@example.com', isAdmin: false, claims: { email_verified: true } }
      ),
      revokedRes.res,
      () => {}
    );
    expect(revokedRes.state.statusCode).toBe(403);

    // Owner binds unbound active license -> 200 and strips password
    const bindRes = createMockRes();
    handler(
      createMockReq(
        { licenseUserId: 'lic_alpha', pcHardwareId: 'PC-ALPHA-0001', pcName: 'Field Laptop' },
        { uid: 'uid_alpha', email: 'alpha@example.com', isAdmin: false, claims: { email_verified: true } }
      ),
      bindRes.res,
      () => {}
    );
    expect(bindRes.state.statusCode).toBe(200);
    expect(bindRes.state.jsonBody.license.boundPcHardwareId).toBe('PC-ALPHA-0001');
    expect(bindRes.state.jsonBody.license.password).toBeUndefined();
    expect(store.software_licenses.lic_alpha.password).toBeUndefined();

    // Same PC re-bind succeeds -> 200
    const samePcRes = createMockRes();
    handler(
      createMockReq(
        { licenseUserId: 'lic_alpha', pcHardwareId: 'PC-ALPHA-0001' },
        { uid: 'uid_alpha', email: 'alpha@example.com', isAdmin: false, claims: { email_verified: true } }
      ),
      samePcRes.res,
      () => {}
    );
    expect(samePcRes.state.statusCode).toBe(200);

    // Different PC rejected -> 409 Conflict
    const diffPcRes = createMockRes();
    handler(
      createMockReq(
        { licenseUserId: 'lic_alpha', pcHardwareId: 'PC-OTHER-2222' },
        { uid: 'uid_alpha', email: 'alpha@example.com', isAdmin: false, claims: { email_verified: true } }
      ),
      diffPcRes.res,
      () => {}
    );
    expect(diffPcRes.state.statusCode).toBe(409);
    expect(store.software_licenses.lic_alpha.boundPcHardwareId).toBe('PC-ALPHA-0001');

    expect(stripPasswordField({ userId: 'u1', password: 'secret' })).toEqual({ userId: 'u1' });
  });

  it('denies public get and client-side updates in firestore.rules and removes password from schema', () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const blueprint = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
    ) as {
      entities: { SoftwareLicense: { properties: Record<string, unknown>; required: string[] } };
    };

    // Blueprint must not define or require password on SoftwareLicense
    expect(blueprint.entities.SoftwareLicense.properties.password).toBeUndefined();
    expect(blueprint.entities.SoftwareLicense.required).not.toContain('password');

    // Rules must not reference password on software_licenses
    expect(rules).not.toMatch(/'password'/);
    expect(rules).not.toMatch(/\.password\b/);

    // Extract match /access_requests/{requestId} block
    const accessBlock = rules.match(/match \/access_requests\/\{requestId\}\s*\{[\s\S]*?\n    \}/)?.[0] || '';
    expect(accessBlock).not.toBe('');
    expect(accessBlock).not.toMatch(/allow get:\s*if\s*isValidId\(requestId\);/);
    expect(accessBlock).toMatch(/isAdmin\(\)/);
    expect(accessBlock).toMatch(/isEmailVerified\(\)/);
    expect(accessBlock).toMatch(/ownerUid == request\.auth\.uid/);

    // Extract match /software_licenses/{userId} block
    const licenseBlock = rules.match(/match \/software_licenses\/\{userId\}\s*\{[\s\S]*?\n    \}/)?.[0] || '';
    expect(licenseBlock).not.toBe('');
    expect(licenseBlock).not.toMatch(/allow get:\s*if\s*isValidId\(userId\);/);
    expect(licenseBlock).toMatch(/isAdmin\(\)/);
    expect(licenseBlock).toMatch(/isOwner\(userId\)/);
    // Client-side PC binding update must be completely removed (admin-only update)
    expect(licenseBlock).toMatch(/allow update:\s*if\s*isValidId\(userId\)\s*&&\s*isValidSoftwareLicense\(incoming\(\)\)\s*&&\s*isAdmin\(\);/);
    expect(licenseBlock).not.toContain('boundPcHardwareId');
  });
});
