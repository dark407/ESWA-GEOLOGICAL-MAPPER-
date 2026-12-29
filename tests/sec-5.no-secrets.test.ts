import fs from 'fs';
import path from 'path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  getEswaApiSecurityHeaders,
  getLocalActivatedSession,
  getStoredAdminCredentials,
  saveLocalActivatedSession,
  updateStoredAdminCredentials,
} from '../src/engine/softwareLicensingEngine';
import { verifyMasterFixedCredentials } from '../src/engine/userFeedbackEngine';
import { getSavedGmailAppPassword, saveGmailAppPassword } from '../src/firebase';

const FORBIDDEN_PATTERNS = [
  'ESWA_GATEWAY_API_SIG_2026',
  'ESWA_ENTERPRISE_TOKEN_SALT_SEC_2026',
  'ESWA_GATEWAY_SALT',
  'ESWA_ENTERPRISE_TOKEN_SALT',
  '11052003',
  'akash@master2026',
  'Akash11052003',
  'MASTER_ADMIN_FIXED_PASSWORD',
  'MASTER_FIXED_PASSWORD',
  'function xorCipher',
  'eswaProprietaryGatewayGuard',
];

function installMockStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      location: { hostname: 'app.example.com', origin: 'https://app.example.com', protocol: 'https:', search: '' },
      localStorage: mockLocalStorage,
      sessionStorage: mockLocalStorage,
    },
    configurable: true,
  });
  return mockLocalStorage;
}

describe('SEC-5: No hardcoded salts, password literals, XOR encryption, or device-stored passwords', () => {
  beforeEach(() => {
    installMockStorage();
  });

  it('removes all hardcoded salts, password literals, and XOR cipher from source files', () => {
    const filesToCheck = [
      'server.ts',
      'src/engine/softwareLicensingEngine.ts',
      'src/engine/userFeedbackEngine.ts',
      'src/firebase.ts',
    ];

    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      for (const pattern of FORBIDDEN_PATTERNS) {
        expect(content, `${rel} must not contain ${pattern}`).not.toContain(pattern);
      }
    }

    const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
    expect(serverSource).toMatch(/app\.use\(['"]\/api\/ai['"],[^)]*\brequireFirebaseAuth\b/);
    expect(serverSource).toMatch(/app\.use\(['"]\/api\/geometry['"],[^)]*\brequireFirebaseAuth\b/);
  });

  it('does not emit forged gateway signatures, XOR session envelopes, or store passwords on device', () => {
    const headers = getEswaApiSecurityHeaders();
    expect(headers['X-ESWA-Signature']).toBeUndefined();

    // Legacy fixed password check must always fail
    expect(verifyMasterFixedCredentials('akashdhanusheswar@gmail.com', '11052003')).toBe(false);

    // Admin and Gmail password helpers must never persist passwords in localStorage
    updateStoredAdminCredentials('owner@example.com', 'super-secret');
    expect(localStorage.getItem('eswa_master_admin_credentials_v1')).toBeNull();
    expect(getStoredAdminCredentials().password).toBe('');

    saveGmailAppPassword('abcd efgh ijkl mnop');
    expect(localStorage.getItem('eswa_gmail_app_password_v1')).toBeNull();
    expect(getSavedGmailAppPassword()).toBe('');

    // Session storage must not use XOR / __eswa_enc__ envelopes
    saveLocalActivatedSession({
      userId: 'user_1',
      fullName: 'Field User',
      organization: 'Site A',
      licenseKey: 'KEY-1234',
      pcHardwareId: 'PC-1111',
      activatedAtIso: '2026-12-29T00:00:00.000Z',
    });
    const rawSession = localStorage.getItem('eswa_active_client_session_v1') || '';
    expect(rawSession).not.toContain('__eswa_enc__');
    expect(getLocalActivatedSession()?.userId).toBe('user_1');
  });
});
