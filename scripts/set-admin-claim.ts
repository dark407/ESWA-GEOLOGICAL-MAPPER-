import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type UserRecord } from 'firebase-admin/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface AdminClaimAuthClient {
  getUserByEmail(email: string): Promise<Pick<UserRecord, 'uid' | 'email' | 'customClaims'>>;
  getUser(uid: string): Promise<Pick<UserRecord, 'uid' | 'email' | 'customClaims'>>;
  setCustomUserClaims(uid: string, customUserClaims: Record<string, unknown> | null): Promise<void>;
}

export interface ParsedSetAdminArgs {
  email?: string;
  uid?: string;
  revoke: boolean;
}

export function parseSetAdminArgs(argv: string[]): ParsedSetAdminArgs {
  let email: string | undefined;
  let uid: string | undefined;
  let revoke = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i] || '').trim();
    if (arg === '--revoke') {
      revoke = true;
      continue;
    }
    if (arg === '--email' && i + 1 < argv.length) {
      email = String(argv[i + 1] || '').trim().toLowerCase();
      i += 1;
      continue;
    }
    if (arg.startsWith('--email=')) {
      email = arg.slice('--email='.length).trim().toLowerCase();
      continue;
    }
    if (arg === '--uid' && i + 1 < argv.length) {
      uid = String(argv[i + 1] || '').trim();
      i += 1;
      continue;
    }
    if (arg.startsWith('--uid=')) {
      uid = arg.slice('--uid='.length).trim();
    }
  }

  if (!email && !uid) {
    throw new Error('Provide --email <owner-email> or --uid <firebase-uid>.');
  }
  if (email && !EMAIL_REGEX.test(email)) {
    throw new Error(`Invalid email address: ${email}`);
  }
  if (uid && uid.length < 4) {
    throw new Error('Firebase UID appears too short.');
  }

  return { email, uid, revoke };
}

export function readFirebaseProjectId(configPath?: string): string {
  const targetPath = configPath ?? path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (!fs.existsSync(targetPath)) {
    throw new Error('Missing firebase-applet-config.json.');
  }
  const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8')) as {
    projectId?: unknown;
  };
  const projectId = String(parsed?.projectId || '').trim();
  if (!projectId || projectId === 'remixed-project-id' || projectId === 'DEFAULT_GHP_PROJECT') {
    throw new Error('firebase-applet-config.json does not contain a valid projectId.');
  }
  return projectId;
}

export async function grantOwnerAdminClaim(
  authClient: AdminClaimAuthClient,
  target: ParsedSetAdminArgs
): Promise<{
  uid: string;
  email: string | null;
  claims: Record<string, unknown>;
}> {
  const user = target.uid
    ? await authClient.getUser(target.uid)
    : await authClient.getUserByEmail(String(target.email));

  const existingClaims =
    user.customClaims && typeof user.customClaims === 'object'
      ? { ...user.customClaims }
      : {};

  const nextClaims: Record<string, unknown> = { ...existingClaims };
  if (target.revoke) {
    delete nextClaims.admin;
    delete nextClaims.eswaAdmin;
    if (nextClaims.role === 'admin' || nextClaims.role === 'master') {
      delete nextClaims.role;
    }
  } else {
    nextClaims.admin = true;
    nextClaims.eswaAdmin = true;
  }

  await authClient.setCustomUserClaims(user.uid, nextClaims);

  return {
    uid: user.uid,
    email: user.email ?? null,
    claims: nextClaims,
  };
}

async function runCli(): Promise<void> {
  const parsed = parseSetAdminArgs(process.argv.slice(2));
  const projectId = readFirebaseProjectId();
  const app = getApps().length > 0 ? getApp() : initializeApp({ projectId });
  const result = await grantOwnerAdminClaim(getAuth(app), parsed);
  const actionLabel = parsed.revoke ? 'Revoked admin custom claim for' : 'Granted admin custom claim to';
  console.log(
    `${actionLabel} ${result.email || result.uid} (uid=${result.uid}) in project ${projectId}.`
  );
  console.log('The user must sign out and back in (or refresh their ID token) for the claim to take effect.');
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  runCli().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Failed to update admin custom claim: ${message}`);
    console.error(
      'Note: Running setCustomUserClaims() requires a user-owned Firebase project with roles/firebaseauth.admin IAM via Application Default Credentials.'
    );
    process.exitCode = 1;
  });
}
