import { getApiBase } from '../firebase';

export interface UserFeedbackItem {
  id: string;
  userName: string;
  userEmail?: string;
  deviceId?: string;
  industryMode?: string;
  message: string;
  photoUrl?: string; // Base64 data URL or cloud image URL
  createdAt: string;
  status: 'new' | 'reviewed' | 'resolved';
}

const LOCAL_FEEDBACK_QUEUE_KEY = 'eswa_offline_feedback_queue_v1';

export function getOfflineFeedbackQueue(): UserFeedbackItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACK_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveOfflineFeedbackQueue(items: UserFeedbackItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_FEEDBACK_QUEUE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('eswa-feedback-queue-updated'));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Submit feedback from the user application
 */
export async function submitUserFeedback(data: {
  userName: string;
  userEmail?: string;
  deviceId?: string;
  industryMode?: string;
  message: string;
  photoUrl?: string;
}): Promise<{ success: boolean; message: string }> {
  const feedbackItem: UserFeedbackItem = {
    id: `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    userName: data.userName.trim() || 'Field Geologist',
    userEmail: data.userEmail?.trim() || '',
    deviceId: data.deviceId || 'UNKNOWN_DEVICE',
    industryMode: data.industryMode || 'NATM',
    message: data.message.trim(),
    photoUrl: data.photoUrl || '',
    createdAt: new Date().toISOString(),
    status: 'new',
  };

  const queue = getOfflineFeedbackQueue();
  queue.unshift(feedbackItem);
  saveOfflineFeedbackQueue(queue);

  return { success: true, message: 'Thank you! Your feedback has been saved locally.' };
}

/**
 * Subscribe to all user feedback for the Master Admin Portal
 */
export function subscribeToAllFeedback(callback: (items: UserFeedbackItem[]) => void): () => void {
  const emitLocal = () => {
    callback(getOfflineFeedbackQueue());
  };
  emitLocal();

  const onLocalUpdate = () => emitLocal();
  if (typeof window !== 'undefined') {
    window.addEventListener('eswa-feedback-queue-updated', onLocalUpdate);
    window.addEventListener('storage', onLocalUpdate);
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('eswa-feedback-queue-updated', onLocalUpdate);
      window.removeEventListener('storage', onLocalUpdate);
    }
  };
}

/**
 * Update feedback item status
 */
export async function updateFeedbackStatus(
  feedbackId: string,
  status: 'new' | 'reviewed' | 'resolved'
): Promise<void> {
  const queue = getOfflineFeedbackQueue().map((item) =>
    item.id === feedbackId ? { ...item, status } : item
  );
  saveOfflineFeedbackQueue(queue);
}

/**
 * Delete feedback item
 */
export async function deleteFeedbackItem(feedbackId: string): Promise<void> {
  const queue = getOfflineFeedbackQueue().filter((item) => item.id !== feedbackId);
  saveOfflineFeedbackQueue(queue);
}

/**
 * Master Admin Direct Gmail + Fixed Password Authentication Helpers (No OTP)
 */
export const TARGET_MASTER_EMAIL = 'akashdhanusheswar@gmail.com';
export const ALLOWED_MASTER_EMAILS = [
  'akashdhanusheswar@gmail.com',
  'dhoniakash707@gmail.com',
  'dhoniakash407@gmail.com',
];

export function isAllowedMasterEmail(email: string): boolean {
  const clean = (email || '').trim().toLowerCase();
  return ALLOWED_MASTER_EMAILS.includes(clean);
}

/**
 * Legacy client-side fixed password verification removed.
 * Master authentication must use Firebase Auth or the server verification code flow.
 */
export function verifyMasterFixedCredentials(
  _emailInput: string,
  _passwordInput: string
): boolean {
  return false;
}

const LEGACY_OTP_VERIFIED_KEY = 'eswa_master_verified_session_v1';
const MASTER_VERIFIED_TOKEN_KEY = 'eswa_master_fixed_pass_verified_v5';

function getTodayDateKey(): string {
  try {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function isMasterLocallyVerified(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.removeItem(LEGACY_OTP_VERIFIED_KEY);
    const val =
      localStorage.getItem(MASTER_VERIFIED_TOKEN_KEY) ||
      sessionStorage.getItem(MASTER_VERIFIED_TOKEN_KEY);
    if (!val) return false;
    const parsed = JSON.parse(val);
    if (
      !isAllowedMasterEmail(parsed.email) ||
      parsed.verified !== true ||
      parsed.authMethod !== 'FIXED_PASSWORD_NO_OTP'
    ) {
      return false;
    }
    const todayKey = getTodayDateKey();
    if (parsed.verifiedDateKey === todayKey) {
      return true;
    }
    if (parsed.verifiedAt) {
      const elapsedMs = Date.now() - new Date(parsed.verifiedAt).getTime();
      if (elapsedMs >= 0 && elapsedMs < 24 * 60 * 60 * 1000 && parsed.verifiedDateKey === todayKey) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function saveMasterLocallyVerified(email: string = TARGET_MASTER_EMAIL) {
  if (typeof window === 'undefined') return;
  const cleanEmail = isAllowedMasterEmail(email)
    ? email.trim().toLowerCase()
    : TARGET_MASTER_EMAIL;
  const payload = JSON.stringify({
    email: cleanEmail,
    verified: true,
    authMethod: 'FIXED_PASSWORD_NO_OTP',
    verifiedAt: new Date().toISOString(),
    verifiedDateKey: getTodayDateKey(),
  });
  try {
    localStorage.removeItem(LEGACY_OTP_VERIFIED_KEY);
    localStorage.setItem(MASTER_VERIFIED_TOKEN_KEY, payload);
    sessionStorage.setItem(MASTER_VERIFIED_TOKEN_KEY, payload);
  } catch {
    // Ignore
  }
}

export function clearMasterLocalVerification() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_OTP_VERIFIED_KEY);
    localStorage.removeItem('eswa_master_fixed_pass_verified_v4');
    sessionStorage.removeItem('eswa_master_fixed_pass_verified_v4');
    localStorage.removeItem(MASTER_VERIFIED_TOKEN_KEY);
    sessionStorage.removeItem(MASTER_VERIFIED_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

let inMemoryMasterSessionToken: string | null = null;

export function getMasterSessionToken(): string | null {
  return inMemoryMasterSessionToken;
}

export function clearMasterSessionToken(): void {
  inMemoryMasterSessionToken = null;
}

/**
 * Request a server-generated 6-digit verification code for an allow-listed owner email.
 * The code is never generated on, returned to, or stored on the client.
 */
export async function requestMasterEmailCode(
  requestedEmail: string = TARGET_MASTER_EMAIL
): Promise<{
  success: boolean;
  emailSent: boolean;
  method?: string;
  message: string;
}> {
  const cleanEmail = (requestedEmail || '').trim().toLowerCase();
  const apiBase = getApiBase();

  try {
    const srvResp = await fetch(`${apiBase}/api/auth/send-master-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail }),
    });
    const srvData = (await srvResp.json().catch(() => ({}))) as {
      ok?: boolean;
      emailDelivered?: boolean;
      method?: string;
      message?: string;
    };

    if (!srvResp.ok || !srvData.ok) {
      return {
        success: false,
        emailSent: false,
        message: srvData.message || 'Verification code request was rejected by the server.',
      };
    }

    return {
      success: true,
      emailSent: Boolean(srvData.emailDelivered),
      method: srvData.method,
      message:
        srvData.message || 'Verification code dispatched to the authorized owner email.',
    };
  } catch {
    return {
      success: false,
      emailSent: false,
      message: 'Unable to reach the verification server. Please try again.',
    };
  }
}

/**
 * Verify a 6-digit code exclusively on the server and store the signed session token in memory.
 */
export async function verifyMasterEmailCode(
  enteredCode: string,
  enteredEmail: string = TARGET_MASTER_EMAIL
): Promise<boolean> {
  const cleanCode = (enteredCode || '').trim();
  const cleanEmail = (enteredEmail || '').trim().toLowerCase();
  if (!/^\d{6}$/.test(cleanCode) || !cleanEmail) return false;

  try {
    const apiBase = getApiBase();
    const resp = await fetch(`${apiBase}/api/auth/verify-master-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, enteredCode: cleanCode }),
    });
    if (!resp.ok) {
      return false;
    }
    const data = (await resp.json().catch(() => ({}))) as {
      valid?: boolean;
      sessionToken?: string;
    };
    if (data.valid && typeof data.sessionToken === 'string' && data.sessionToken.length > 0) {
      inMemoryMasterSessionToken = data.sessionToken;
      saveMasterLocallyVerified(cleanEmail);
      return true;
    }
  } catch {
    // Reject verification if server is unreachable
  }

  return false;
}

