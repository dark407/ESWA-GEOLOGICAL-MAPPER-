export const RUNTIME_PUBLIC_ORIGIN =
  'https://ais-pre-5ptwqnfp5dwhotfkvwrapg-951690892189.asia-southeast1.run.app';

export function getApiBase(): string {
  if (typeof window === 'undefined') return RUNTIME_PUBLIC_ORIGIN;
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    return '';
  }
  return RUNTIME_PUBLIC_ORIGIN;
}

export const GMAIL_SYNC_ENABLED_STORAGE_KEY = 'eswa_gmail_cloud_sync_enabled_v1';

// Strictly 100% Offline Local Storage Mode: purge any stale Google/Firebase session keys on startup
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('eswa_active_google_user_v1');
    localStorage.removeItem(GMAIL_SYNC_ENABLED_STORAGE_KEY);
    localStorage.removeItem('eswa_google_user_explicitly_signed_out_v1');
  } catch {
    // Ignore storage access errors
  }
}

export function isGmailCloudSyncEnabled(): boolean {
  return false;
}

export function setGmailCloudSyncEnabled(_enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GMAIL_SYNC_ENABLED_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export let firestoreCloudPermissionDenied = true;
export let firestoreQuotaExceeded = false;

export function isQuotaOrRateLimitError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    msg.includes('resource-exhausted') ||
    msg.includes('quota') ||
    msg.includes('429') ||
    msg.includes('too many requests') ||
    msg.includes('limit exceeded')
  );
}

export function markFirestoreCloudPermissionDenied(_error?: unknown): void {
  firestoreCloudPermissionDenied = true;
}

export function resetCloudSyncGuards(): void {
  firestoreCloudPermissionDenied = true;
  firestoreQuotaExceeded = false;
}

export function isCloudFirestoreAvailable(): boolean {
  return false;
}

export const db: null = null;
export const auth: {
  currentUser: {
    uid?: string;
    email?: string | null;
    displayName?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerData?: Array<{ providerId?: string | null; email?: string | null }>;
  } | null;
} = {
  currentUser: null,
};

export async function testConnection(): Promise<void> {
  // Offline-first application: no Firebase connection check
}

export const SCOPES: string[] = [];

export function isEmbeddedWebViewOrRestrictedOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.protocol === 'file:') return true;
  const win = window as unknown as {
    __ESWA_NATIVE_ANDROID_APK__?: boolean;
    __ESWA_NATIVE_DESKTOP__?: boolean;
    eswaDesktop?: unknown;
    akashDesktop?: unknown;
  };
  if (
    win.__ESWA_NATIVE_ANDROID_APK__ ||
    win.__ESWA_NATIVE_DESKTOP__ ||
    win.eswaDesktop ||
    win.akashDesktop
  ) {
    return true;
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/; wv\)|Android.*Version\/[0-9.]+.*Chrome\//i.test(ua) || /Electron/i.test(ua)) {
    return true;
  }
  return false;
}

const GMAIL_APP_PASS_STORAGE_KEY = 'eswa_gmail_app_password_v1';

export function getSavedGmailAppPassword(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(GMAIL_APP_PASS_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGmailAppPassword(appPassword: string): void {
  if (typeof window === 'undefined') return;
  const clean = appPassword.replace(/\s+/g, '').trim();
  try {
    if (clean) {
      localStorage.setItem(GMAIL_APP_PASS_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(GMAIL_APP_PASS_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const initAuth = (
  _onAuthSuccess?: (user: { email?: string | null }, token: string) => void,
  onAuthFailure?: () => void
) => {
  onAuthFailure?.();
  return () => {};
};

export const googleSignIn = async (
  _requireDriveScope = false
): Promise<{ user: { email?: string | null }; accessToken: string } | null> => {
  return null;
};

export const getAccessToken = async (): Promise<string | null> => {
  return null;
};

export const logout = async () => {
  // No-op in offline mode
};

export function buildGmailWebComposeUrl(params: {
  to: string;
  subject: string;
  body: string;
  authUserEmail?: string;
}): string {
  const u = new URL('https://mail.google.com/mail/');
  u.searchParams.set('view', 'cm');
  u.searchParams.set('fs', '1');
  u.searchParams.set('to', params.to.trim());
  u.searchParams.set('su', params.subject);
  u.searchParams.set('body', params.body);
  if (params.authUserEmail) {
    u.searchParams.set('authuser', params.authUserEmail.trim());
  }
  return u.toString();
}

export function buildMailtoUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  return `mailto:${encodeURIComponent(params.to.trim())}?subject=${encodeURIComponent(
    params.subject
  )}&body=${encodeURIComponent(params.body)}`;
}

export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  fromEmail?: string;
  smtpAppPassword?: string;
  skipInteractivePopup?: boolean;
}): Promise<{
  ok: boolean;
  messageId?: string;
  method?: string;
  error?: string;
  gmailComposeUrl?: string;
}> {
  const cleanTo = params.to.trim();
  if (!cleanTo || !cleanTo.includes('@')) {
    return { ok: false, error: 'Recipient email address is invalid.' };
  }
  const gmailComposeUrl = buildGmailWebComposeUrl({
    to: cleanTo,
    subject: params.subject,
    body: params.textBody,
    authUserEmail: params.fromEmail || '',
  });
  return {
    ok: false,
    error: 'Offline local-only mode active.',
    gmailComposeUrl,
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  _operationType: OperationType,
  _path: string | null
): never {
  const errMsg = error instanceof Error ? error.message : String(error);
  throw new Error(errMsg);
}
