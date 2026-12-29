import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auth } from '../src/firebase';
import {
  checkIsCurrentPcMaster,
  getLocalMasterPcBypass,
  hasVerifiedAdminCustomClaim,
  isMasterAdminLoggedIn,
  refreshVerifiedAdminClaim,
  setLocalMasterPcBypass,
} from '../src/engine/softwareLicensingEngine';
import { isMasterAdminAuthorized } from '../src/engine/userCloudAndPackageEngine';

function installMockBrowser(hostname: string) {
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
      location: {
        hostname,
        origin: `https://${hostname}`,
        protocol: 'https:',
        search: '',
      },
      localStorage: mockLocalStorage,
      sessionStorage: mockLocalStorage,
    },
    configurable: true,
  });

  return mockLocalStorage;
}

describe('SEC-4: No client-side master bypass via localStorage, email, or hostname', () => {
  const originalUser = auth.currentUser;

  beforeEach(() => {
    auth.currentUser = null;
    setLocalMasterPcBypass(false);
  });

  afterEach(() => {
    auth.currentUser = originalUser;
    setLocalMasterPcBypass(false);
  });

  it('denies admin rights even when localStorage flags, owner emails, or dev hostnames are set', async () => {
    for (const host of ['localhost', 'preview-app.run.app', 'aistudio.google.com']) {
      const storage = installMockBrowser(host);
      storage.setItem('eswa_master_pc_bypass_v1', 'true');
      storage.setItem(
        'eswa_master_admin_credentials_v1',
        JSON.stringify({ email: 'akashdhanusheswar@gmail.com', password: 'ignored' })
      );
      storage.setItem(
        'eswa_active_client_session_v1',
        JSON.stringify({ userId: 'akashdhanusheswar@gmail.com' })
      );

      // Even calling setLocalMasterPcBypass(true) must not elevate rights or keep the localStorage flag
      setLocalMasterPcBypass(true);

      expect(getLocalMasterPcBypass()).toBe(false);
      expect(isMasterAdminLoggedIn()).toBe(false);
      expect(isMasterAdminAuthorized('akashdhanusheswar@gmail.com')).toBe(false);
      expect(isMasterAdminAuthorized('dhoniakash707@gmail.com')).toBe(false);
      expect(await checkIsCurrentPcMaster()).toBe(false);
      expect(storage.getItem('eswa_master_pc_bypass_v1')).toBeNull();
    }
  });

  it('grants admin rights strictly from verified Firebase Auth custom claims', async () => {
    installMockBrowser('app.example.com');

    // User without admin claim -> false
    auth.currentUser = {
      uid: 'user_regular',
      email: 'akashdhanusheswar@gmail.com',
      getIdTokenResult: async () => ({ claims: { email_verified: true } }),
    } as typeof auth.currentUser;
    expect(await refreshVerifiedAdminClaim()).toBe(false);
    expect(getLocalMasterPcBypass()).toBe(false);

    // Spoofed string claim -> false
    auth.currentUser = {
      uid: 'user_spoof',
      getIdTokenResult: async () => ({ claims: { admin: 'true' } }),
    } as typeof auth.currentUser;
    expect(await refreshVerifiedAdminClaim()).toBe(false);
    expect(getLocalMasterPcBypass()).toBe(false);

    // Verified boolean admin claim -> true
    auth.currentUser = {
      uid: 'user_admin',
      getIdTokenResult: async () => ({ claims: { admin: true } }),
    } as typeof auth.currentUser;
    expect(await refreshVerifiedAdminClaim()).toBe(true);
    expect(getLocalMasterPcBypass()).toBe(true);
    expect(isMasterAdminLoggedIn()).toBe(true);
    expect(isMasterAdminAuthorized()).toBe(true);

    // Signing out or changing UID immediately revokes access
    auth.currentUser = { uid: 'different_user' } as typeof auth.currentUser;
    expect(getLocalMasterPcBypass()).toBe(false);

    expect(hasVerifiedAdminCustomClaim({ admin: true })).toBe(true);
    expect(hasVerifiedAdminCustomClaim({ role: 'admin' })).toBe(true);
    expect(hasVerifiedAdminCustomClaim({ role: 'master' })).toBe(true);
    expect(hasVerifiedAdminCustomClaim({ admin: 'true' })).toBe(false);
    expect(hasVerifiedAdminCustomClaim({})).toBe(false);
  });
});
