import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const repoRoot = path.resolve(__dirname, '..');

describe('SEC-8: Electron sandbox and Master login screen hygiene', () => {
  it('enables sandbox, contextIsolation, and disables nodeIntegration in electron/main.js', () => {
    const mainJs = fs.readFileSync(path.join(repoRoot, 'electron/main.js'), 'utf8');
    expect(mainJs).not.toMatch(/sandbox\s*:\s*false/);
    expect(mainJs).toMatch(/sandbox\s*:\s*true/);
    expect(mainJs).toMatch(/contextIsolation\s*:\s*true/);
    expect(mainJs).toMatch(/nodeIntegration\s*:\s*false/);
    expect(mainJs).toContain('akash:edition-config-load-sync');
  });

  it('keeps electron/preload.js compatible with sandbox: true (no fs or path requires)', () => {
    const preloadJs = fs.readFileSync(path.join(repoRoot, 'electron/preload.js'), 'utf8');
    expect(preloadJs).not.toMatch(/require\(\s*['"](?:node:)?(?:fs|path|os|child_process|crypto)['"]\s*\)/);
    expect(preloadJs).toContain('akash:edition-config-load-sync');
  });

  it('does not pre-fill or expose the master owner email on the unauthenticated login screen', () => {
    const portal = fs.readFileSync(
      path.join(repoRoot, 'src/components/MasterAdminPortalWebsite.tsx'),
      'utf8'
    );
    expect(portal).toMatch(/const \[emailInput,\s*setEmailInput\]\s*=\s*useState<string>\(['"]['"]\);/);
    const loginViewStart = portal.indexOf('if (!isVerified)');
    expect(loginViewStart).toBeGreaterThan(-1);
    const loginViewEnd = portal.indexOf('return (\n    <div className="min-h-dvh', loginViewStart + 1);
    const loginBlock = loginViewEnd > loginViewStart
      ? portal.slice(loginViewStart, loginViewEnd)
      : portal.slice(loginViewStart, loginViewStart + 5000);
    expect(loginBlock).not.toContain('akashdhanusheswar@gmail.com');
    expect(loginBlock).not.toContain('TARGET_MASTER_EMAIL');
    expect(loginBlock).not.toContain('ALLOWED_MASTER_EMAILS');
  });
});
