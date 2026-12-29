import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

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

export let firestoreCloudPermissionDenied = false;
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
  firestoreCloudPermissionDenied = false;
  firestoreQuotaExceeded = false;
}

export interface AuthUserLike {
  uid?: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
  isAnonymous?: boolean;
  tenantId?: string | null;
  providerData?: Array<{ providerId?: string | null; email?: string | null }>;
  getIdToken?: (forceRefresh?: boolean) => Promise<string>;
  getIdTokenResult?: (
    forceRefresh?: boolean
  ) => Promise<{ claims?: Record<string, unknown> }>;
}

const isBrowserRuntime =
  typeof window !== 'undefined' && typeof document !== 'undefined';

let firebaseApp: FirebaseApp | null = null;
let firebaseAuthInstance: Auth | null = null;
let firestoreInstance: Firestore | null = null;

function hasValidFirebaseConfig(): boolean {
  const pid = String(firebaseConfig?.projectId || '').trim();
  const key = String(firebaseConfig?.apiKey || '').trim();
  return Boolean(
    pid &&
      key &&
      pid !== 'remixed-project-id' &&
      pid !== 'DEFAULT_GHP_PROJECT'
  );
}

if (isBrowserRuntime && hasValidFirebaseConfig()) {
  try {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    firebaseAuthInstance = getAuth(firebaseApp);
    firestoreInstance = getFirestore(
      firebaseApp,
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    firebaseApp = null;
    firebaseAuthInstance = null;
    firestoreInstance = null;
  }
}

export const db: Firestore | null = firestoreInstance;

/**
 * Shared auth facade kept synced with Firebase Auth in browser runtimes
 * while remaining safely injectable inside automated Node/Vitest tests.
 */
export const auth: { currentUser: AuthUserLike | null } = {
  currentUser: null,
};

if (firebaseAuthInstance) {
  onAuthStateChanged(firebaseAuthInstance, (user: User | null) => {
    auth.currentUser = user;
  });
}

export function isCloudFirestoreAvailable(): boolean {
  return Boolean(db && !firestoreCloudPermissionDenied && !firestoreQuotaExceeded);
}

export async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (isBrowserRuntime && db) {
  void testConnection();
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
    // Never retain mail passwords on the client device.
    localStorage.removeItem(GMAIL_APP_PASS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return '';
}

export function saveGmailAppPassword(_appPassword: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GMAIL_APP_PASS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const initAuth = (
  onAuthSuccess?: (user: AuthUserLike, token: string) => void,
  onAuthFailure?: () => void
): (() => void) => {
  if (!firebaseAuthInstance) {
    const current = auth.currentUser;
    if (current && typeof current.getIdToken === 'function') {
      void current
        .getIdToken()
        .then((token) => {
          if (token) onAuthSuccess?.(current, token);
          else onAuthFailure?.();
        })
        .catch(() => onAuthFailure?.());
    } else {
      onAuthFailure?.();
    }
    return () => {};
  }

  return onAuthStateChanged(firebaseAuthInstance, async (user: User | null) => {
    auth.currentUser = user;
    if (!user) {
      onAuthFailure?.();
      return;
    }
    try {
      const idToken = await user.getIdToken();
      if (idToken) {
        onAuthSuccess?.(user, idToken);
      } else {
        onAuthFailure?.();
      }
    } catch {
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (
  _requireDriveScope = false
): Promise<{ user: AuthUserLike; accessToken: string } | null> => {
  if (!firebaseAuthInstance) {
    throw new Error(
      'Firebase Authentication is unavailable in this environment. Open the web app to sign in with Google.'
    );
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(firebaseAuthInstance, provider);
  auth.currentUser = credential.user;
  const idToken = await credential.user.getIdToken();
  return {
    user: credential.user,
    accessToken: idToken,
  };
};

export const getIdToken = async (forceRefresh = false): Promise<string | null> => {
  const activeUser = firebaseAuthInstance?.currentUser ?? auth.currentUser;
  if (!activeUser || typeof activeUser.getIdToken !== 'function') {
    return null;
  }
  try {
    const token = await activeUser.getIdToken(forceRefresh);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return getIdToken(false);
};

export const getFirebaseAuthHeaders = async (
  includeJson = false,
  extraHeaders?: HeadersInit
): Promise<Record<string, string>> => {
  const headers: Record<string, string> = {};
  if (extraHeaders instanceof Headers) {
    extraHeaders.forEach((value, key) => {
      headers[key] = value;
    });
  } else if (Array.isArray(extraHeaders)) {
    for (const [key, value] of extraHeaders) {
      headers[key] = value;
    }
  } else if (extraHeaders && typeof extraHeaders === 'object') {
    Object.assign(headers, extraHeaders);
  }

  if (includeJson && !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
    headers['Content-Type'] = 'application/json';
  }

  const token = await getIdToken(false);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else {
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'authorization') {
        delete headers[key];
      }
    }
  }

  return headers;
};

/**
 * Fetches an /api/* endpoint with the signed-in Firebase user's ID token
 * attached as `Authorization: Bearer <idToken>`.
 */
export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const hasBody = init.body !== undefined && init.body !== null;
  const isFormData =
    typeof FormData !== 'undefined' && init.body instanceof FormData;
  const includeJson = hasBody && !isFormData && typeof init.body === 'string';
  const headers = await getFirebaseAuthHeaders(includeJson, init.headers);
  return fetchImpl(input, {
    ...init,
    headers,
  });
}

export const logout = async (): Promise<void> => {
  auth.currentUser = null;
  if (!firebaseAuthInstance) return;
  try {
    await signOut(firebaseAuthInstance);
  } catch {
    // Ignore sign-out errors
  }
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
    error: 'Email delivery requires server-side configuration.',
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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string | null | undefined;
      email: string | null | undefined;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = firebaseAuthInstance?.currentUser ?? auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
