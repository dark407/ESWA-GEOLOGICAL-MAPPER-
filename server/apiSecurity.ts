import type { NextFunction, Request, Response } from 'express';

export interface CorsMiddlewareOptions {
  /** Additional explicitly allowed origins beyond env ALLOWED_ORIGINS / APP_URL and same-host matches. */
  allowedOrigins?: string[];
  allowMethods?: string;
  allowHeaders?: string;
}

function normalizeOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return `${parsed.protocol}//${parsed.host}`.toLowerCase();
  } catch {
    return null;
  }
}

function getConfiguredAllowedOrigins(extraOrigins?: string[]): Set<string> {
  const set = new Set<string>();
  const envRaw = [
    process.env.ALLOWED_ORIGINS || '',
    process.env.APP_URL || '',
    ...(extraOrigins || []),
  ];
  for (const chunk of envRaw) {
    for (const item of chunk.split(',')) {
      const normalized = normalizeOrigin(item);
      if (normalized) set.add(normalized);
    }
  }
  return set;
}

function isSameHostOrigin(originNormalized: string, req: Request): boolean {
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const host = String(req.headers.host || '').trim().toLowerCase();
  try {
    const originHost = new URL(originNormalized).host.toLowerCase();
    return (
      (Boolean(forwardedHost) && originHost === forwardedHost) ||
      (Boolean(host) && originHost === host)
    );
  } catch {
    return false;
  }
}

/**
 * Strict own-origin / allow-list CORS middleware.
 * Never emits Access-Control-Allow-Origin: *.
 */
export function createApiCorsMiddleware(options?: CorsMiddlewareOptions) {
  const allowMethods =
    options?.allowMethods || 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
  const allowHeaders =
    options?.allowHeaders ||
    'Content-Type, Authorization, X-ESWA-Hardware-ID, X-ESWA-User-UID';

  return (req: Request, res: Response, next: NextFunction): void => {
    const allowedOrigins = getConfiguredAllowedOrigins(options?.allowedOrigins);
    const originHeader = String(req.headers.origin || '').trim();

    res.setHeader('Vary', 'Origin');

    if (originHeader) {
      const normalized = normalizeOrigin(originHeader);
      const isAllowed =
        normalized !== null &&
        (allowedOrigins.has(normalized) || isSameHostOrigin(normalized, req));

      if (!isAllowed) {
        if (req.method === 'OPTIONS') {
          res.status(403).json({ error: 'CORS origin not allowed.' });
          return;
        }
        next();
        return;
      }

      res.setHeader('Access-Control-Allow-Origin', normalized);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }

    res.setHeader('Access-Control-Allow-Methods', allowMethods);
    res.setHeader('Access-Control-Allow-Headers', allowHeaders);

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

/**
 * In-memory sliding-window rate limiter keyed by route group, client IP, and optional authenticated UID.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const hits = new Map<string, number[]>();
  const { windowMs, maxRequests, keyPrefix } = options;
  const message =
    options.message || 'Too many requests. Please try again later.';

  const pruneStale = (now: number) => {
    if (hits.size < 2000) return;
    for (const [k, timestamps] of hits.entries()) {
      const recent = timestamps.filter((t) => now - t < windowMs);
      if (recent.length === 0) hits.delete(k);
      else hits.set(k, recent);
    }
  };

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    pruneStale(now);

    const authUid = (req as Request & { auth?: { uid?: string } }).auth?.uid || 'anon';
    const ip =
      (req.socket?.remoteAddress || req.ip || 'unknown').toString().trim() ||
      'unknown';
    const key = `${keyPrefix}:${ip}:${authUid}`;

    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ ok: false, error: message });
      return;
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
