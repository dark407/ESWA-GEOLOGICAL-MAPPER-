export type EngineeringModuleName =
  | 'projects'
  | 'core_logs'
  | 'monitoring'
  | 'blast_assessments';

export interface EngineeringSyncStatus {
  state: 'local_only' | 'syncing' | 'synced' | 'offline_queued';
  lastSyncedAtIso: string | null;
  cloudConnected: boolean;
  serverMirrorConnected: boolean;
  lastError?: string | null;
}

interface PendingSyncItem {
  module: EngineeringModuleName;
  id: string;
  action: 'upsert' | 'delete';
  record?: Record<string, unknown>;
  updatedAtIso: string;
}

const PENDING_SYNC_QUEUE_KEY = 'eswa_engineering_pending_sync_v1';
const SYNC_STATUS_EVENT = 'eswa-engineering-sync-status-updated';

let currentSyncStatus: EngineeringSyncStatus = {
  state: 'local_only',
  lastSyncedAtIso: null,
  cloudConnected: false,
  serverMirrorConnected: false,
  lastError: null,
};

const listeners = new Set<(status: EngineeringSyncStatus) => void>();

function notifySyncStatus(partial: Partial<EngineeringSyncStatus>): void {
  currentSyncStatus = {
    ...currentSyncStatus,
    ...partial,
    cloudConnected: false,
  };
  listeners.forEach((cb) => {
    try {
      cb(currentSyncStatus);
    } catch {
      // Ignore subscriber errors
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(SYNC_STATUS_EVENT, { detail: currentSyncStatus })
    );
  }
}

export function getEngineeringSyncStatus(): EngineeringSyncStatus {
  return {
    ...currentSyncStatus,
    cloudConnected: false,
  };
}

export function subscribeEngineeringSyncStatus(
  cb: (status: EngineeringSyncStatus) => void
): () => void {
  listeners.add(cb);
  cb(getEngineeringSyncStatus());
  return () => {
    listeners.delete(cb);
  };
}

export function sanitizeFirestoreDocId(rawId: string): string {
  const clean = String(rawId || 'item')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return clean || `doc_${Date.now()}`;
}

function loadPendingQueue(): PendingSyncItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_SYNC_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingSyncItem[]) : [];
  } catch {
    return [];
  }
}

function savePendingQueue(queue: PendingSyncItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (queue.length === 0) {
      localStorage.removeItem(PENDING_SYNC_QUEUE_KEY);
    } else {
      localStorage.setItem(PENDING_SYNC_QUEUE_KEY, JSON.stringify(queue.slice(-120)));
    }
  } catch {
    // Ignore storage errors
  }
}

export async function syncEngineeringModuleRecord(
  module: EngineeringModuleName,
  rawId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const id = sanitizeFirestoreDocId(rawId);
  const updatedAtIso = new Date().toISOString();
  const existing = loadPendingQueue().filter(
    (q) => !(q.module === module && q.id === id)
  );
  savePendingQueue([
    ...existing,
    {
      module,
      id,
      action: 'upsert',
      record: payload,
      updatedAtIso,
    },
  ]);

  notifySyncStatus({
    state: 'local_only',
    lastError: null,
  });
}

export async function deleteEngineeringModuleRecord(
  module: EngineeringModuleName,
  rawId: string
): Promise<void> {
  const id = sanitizeFirestoreDocId(rawId);
  const existing = loadPendingQueue().filter(
    (q) => !(q.module === module && q.id === id)
  );
  savePendingQueue([
    ...existing,
    {
      module,
      id,
      action: 'delete',
      updatedAtIso: new Date().toISOString(),
    },
  ]);
  notifySyncStatus({
    state: 'local_only',
    lastError: null,
  });
}

export async function flushPendingEngineeringQueue(_options?: {
  allowCloud?: boolean;
}): Promise<number> {
  notifySyncStatus({
    state: 'local_only',
    cloudConnected: false,
    lastError: null,
  });
  return 0;
}

export async function pullEngineeringModulesFromServerAndCloud(_options?: {
  allowCloud?: boolean;
}): Promise<{
  projects: Record<string, unknown>[];
  core_logs: Record<string, unknown>[];
  monitoring: Record<string, unknown>[];
  blast_assessments: Record<string, unknown>[];
}> {
  return {
    projects: [],
    core_logs: [],
    monitoring: [],
    blast_assessments: [],
  };
}
