import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

function parseVersionTuple(spec: string): [number, number, number] {
  const cleaned = spec.replace(/^[\^~>=<\s]+/, '');
  const parts = cleaned.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

function isGte(actual: string, min: string): boolean {
  const a = parseVersionTuple(actual);
  const b = parseVersionTuple(min);
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return true;
    if (a[i] < b[i]) return false;
  }
  return true;
}

describe('SEC-7: Patched production dependency versions and overrides', () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')
  ) as {
    dependencies: Record<string, string>;
    overrides?: Record<string, string>;
  };

  it('pins nodemailer and vite to patched versions without known high/critical issues', () => {
    expect(isGte(pkg.dependencies.nodemailer || '0.0.0', '10.1.4')).toBe(true);
    expect(isGte(pkg.dependencies.vite || '0.0.0', '6.4.6')).toBe(true);
  });

  it('pins patched overrides for @grpc/grpc-js, body-parser, cross-spawn, websocket-driver, and ws', () => {
    const ov = pkg.overrides || {};
    expect(isGte(ov['@grpc/grpc-js'] || '0.0.0', '1.13.6')).toBe(true);
    expect(isGte(ov['body-parser'] || '0.0.0', '1.20.9')).toBe(true);
    expect(isGte(ov['cross-spawn'] || '0.0.0', '7.1.0')).toBe(true);
    expect(isGte(ov['websocket-driver'] || '0.0.0', '0.8.3')).toBe(true);
    expect(isGte(ov['ws'] || '0.0.0', '8.23.0')).toBe(true);
  });
});
