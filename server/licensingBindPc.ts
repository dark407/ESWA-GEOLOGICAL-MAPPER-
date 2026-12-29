import type express from 'express';
import type { AuthenticatedRequest } from './firebaseAuthMiddleware.ts';

export interface LicensingStoreShape {
  access_requests: Record<string, Record<string, unknown>>;
  software_licenses: Record<string, Record<string, unknown>>;
  software_releases: Record<string, Record<string, unknown>>;
  master_pcs: Record<string, Record<string, unknown>>;
  deleted_tombstones?: Record<string, string>;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function stripPasswordField(record: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = { ...record };
  delete sanitized.password;
  return sanitized;
}

export function createBindPcHandler(deps: {
  readStore: () => LicensingStoreShape;
  writeStore: (store: LicensingStoreShape) => void;
  nowIso?: () => string;
}): express.RequestHandler {
  const nowIso = deps.nowIso ?? (() => new Date().toISOString());

  return (req, res) => {
    try {
      const auth = (req as AuthenticatedRequest).auth;
      if (!auth?.uid) {
        res.status(401).json({
          ok: false,
          error: 'AUTHENTICATION_REQUIRED',
          message: 'A verified Firebase ID token is required to bind a license to a PC.',
        });
        return;
      }

      const body = (req.body || {}) as {
        licenseUserId?: unknown;
        pcHardwareId?: unknown;
        pcName?: unknown;
        installedVersion?: unknown;
      };

      const licenseUserId = String(body.licenseUserId || '').trim();
      const pcHardwareId = String(body.pcHardwareId || '').trim();
      const pcName = String(body.pcName || 'Licensed Workstation').trim().slice(0, 120);
      const installedVersion = String(body.installedVersion || '').trim().slice(0, 40);

      if (
        !licenseUserId ||
        licenseUserId.length > 128 ||
        !VALID_ID_REGEX.test(licenseUserId)
      ) {
        res.status(400).json({ ok: false, error: 'INVALID_LICENSE_ID' });
        return;
      }

      if (
        !pcHardwareId ||
        pcHardwareId.length < 4 ||
        pcHardwareId.length > 128 ||
        !VALID_ID_REGEX.test(pcHardwareId)
      ) {
        res.status(400).json({ ok: false, error: 'INVALID_PC_HARDWARE_ID' });
        return;
      }

      const store = deps.readStore();
      const existingLicense = store.software_licenses?.[licenseUserId];
      if (!existingLicense) {
        res.status(404).json({ ok: false, error: 'LICENSE_NOT_FOUND' });
        return;
      }

      const licenseOwnerUid = String(existingLicense.ownerUid || '').trim();
      const licenseEmail = String(existingLicense.email || '').trim().toLowerCase();
      const authEmail = String(auth.email || '').trim().toLowerCase();
      const isEmailVerified = auth.claims?.email_verified === true;

      const isOwner =
        auth.isAdmin ||
        licenseUserId === auth.uid ||
        (licenseOwnerUid !== '' && licenseOwnerUid === auth.uid) ||
        (isEmailVerified && authEmail !== '' && licenseEmail !== '' && authEmail === licenseEmail);

      if (!isOwner) {
        res.status(403).json({
          ok: false,
          error: 'FORBIDDEN_LICENSE_OWNER',
          message: 'You are not authorized to bind this license.',
        });
        return;
      }

      const status = String(existingLicense.status || '').toUpperCase();
      if (status !== 'ACTIVE') {
        res.status(403).json({
          ok: false,
          error: 'LICENSE_NOT_ACTIVE',
          message: `This license is currently ${status || 'INACTIVE'}.`,
        });
        return;
      }

      const boundHwId = String(existingLicense.boundPcHardwareId || '').trim();
      if (boundHwId && boundHwId !== pcHardwareId) {
        res.status(409).json({
          ok: false,
          error: 'PC_ALREADY_BOUND',
          message: 'This license is already bound to another workstation.',
        });
        return;
      }

      const sanitized = stripPasswordField({
        ...existingLicense,
        ownerUid: licenseOwnerUid || (auth.isAdmin ? '' : auth.uid),
        boundPcHardwareId: pcHardwareId,
        boundPcName: String(existingLicense.boundPcName || pcName).slice(0, 120),
        installedVersion: installedVersion || String(existingLicense.installedVersion || '').slice(0, 40),
        lastSeenAtIso: nowIso(),
      });

      if (!sanitized.ownerUid) {
        delete sanitized.ownerUid;
      }

      store.software_licenses[licenseUserId] = sanitized;
      deps.writeStore(store);

      res.json({ ok: true, license: sanitized });
    } catch (err: unknown) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to bind PC to license',
      });
    }
  };
}
