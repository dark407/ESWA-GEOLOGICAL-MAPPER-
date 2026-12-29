import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createApiCorsMiddleware, createRateLimiter } from '../server/apiSecurity';

function createMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown;
  let ended = false;
  const res = {
    setHeader: vi.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = String(v);
      return res;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      body = payload;
      return res;
    }),
    end: vi.fn(() => {
      ended = true;
      return res;
    }),
  } as unknown as Response;

  return {
    res,
    headers,
    getStatus: () => statusCode,
    getBody: () => body,
    isEnded: () => ended,
  };
}

describe('SEC-6: CORS origin restriction, rate limiting, and admin-protected integration routes', () => {
  it('blocks disallowed cross-origin preflight and never emits Access-Control-Allow-Origin: *', () => {
    const prev = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = 'https://app.eswa.example';
    try {
      const middleware = createApiCorsMiddleware();

      // Disallowed origin preflight -> 403, no ACAO header
      const bad = createMockRes();
      const badNext = vi.fn();
      middleware(
        {
          method: 'OPTIONS',
          headers: { origin: 'https://evil.example', host: 'api.eswa.example' },
        } as unknown as Request,
        bad.res,
        badNext
      );
      expect(bad.getStatus()).toBe(403);
      expect(bad.headers['access-control-allow-origin']).toBeUndefined();
      expect(badNext).not.toHaveBeenCalled();

      // Allowed origin -> exact origin reflected (never '*'), credentials allowed
      const good = createMockRes();
      const goodNext = vi.fn();
      middleware(
        {
          method: 'GET',
          headers: { origin: 'https://app.eswa.example', host: 'api.eswa.example' },
        } as unknown as Request,
        good.res,
        goodNext
      );
      expect(good.headers['access-control-allow-origin']).toBe('https://app.eswa.example');
      expect(good.headers['access-control-allow-origin']).not.toBe('*');
      expect(goodNext).toHaveBeenCalledTimes(1);

      // Same-host origin -> allowed automatically
      const same = createMockRes();
      const sameNext = vi.fn();
      middleware(
        {
          method: 'POST',
          headers: { origin: 'https://api.eswa.example', host: 'api.eswa.example' },
        } as unknown as Request,
        same.res,
        sameNext
      );
      expect(same.headers['access-control-allow-origin']).toBe('https://api.eswa.example');
      expect(sameNext).toHaveBeenCalledTimes(1);
    } finally {
      if (prev === undefined) delete process.env.ALLOWED_ORIGINS;
      else process.env.ALLOWED_ORIGINS = prev;
    }
  });

  it('enforces sliding-window rate limits with HTTP 429 and Retry-After', () => {
    const limiter = createRateLimiter({
      keyPrefix: 'sec6-test',
      windowMs: 60_000,
      maxRequests: 2,
    });
    const req = {
      socket: { remoteAddress: '203.0.113.10' },
      headers: {},
    } as unknown as Request;

    const r1 = createMockRes();
    const n1 = vi.fn();
    limiter(req, r1.res, n1);
    expect(n1).toHaveBeenCalledTimes(1);

    const r2 = createMockRes();
    const n2 = vi.fn();
    limiter(req, r2.res, n2);
    expect(n2).toHaveBeenCalledTimes(1);

    const r3 = createMockRes();
    const n3 = vi.fn();
    limiter(req, r3.res, n3);
    expect(n3).not.toHaveBeenCalled();
    expect(r3.getStatus()).toBe(429);
    expect(Number(r3.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });

  it('protects email, Google Drive, and GitHub routes with admin middleware and contains zero wildcard CORS headers in server.ts', () => {
    const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    expect(serverSrc).not.toContain("Access-Control-Allow-Origin', '*'");
    expect(serverSrc).toMatch(/app\.use\(['"]\/api\/email['"],\s*integrationAdminRateLimit,\s*requireFirebaseAdmin\)/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api\/gdrive['"],\s*integrationAdminRateLimit,\s*requireFirebaseAdmin\)/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api\/github['"],\s*integrationAdminRateLimit,\s*requireFirebaseAdmin\)/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api['"],\s*apiCors\)/);
    expect(serverSrc).toMatch(/app\.use\(['"]\/api['"],\s*apiGlobalRateLimit\)/);
  });
});
