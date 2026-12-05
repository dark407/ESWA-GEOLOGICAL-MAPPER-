import React, { useEffect, useState } from 'react';
import { Cloud, CloudOff, HardDrive, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  EngineeringSyncStatus,
  flushPendingEngineeringQueue,
  getEngineeringSyncStatus,
  pullEngineeringModulesFromServerAndCloud,
  subscribeEngineeringSyncStatus,
} from '../engine/engineeringPersistenceEngine';
import {
  GoogleUserAccountInfo,
  pullUserWorkspaceFromCloud,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  syncUserWorkspaceToCloud,
} from '../engine/userCloudAndPackageEngine';
import {
  firestoreQuotaExceeded,
  resetCloudSyncGuards,
} from '../firebase';

export interface GoogleCloudSyncHeaderControlProps {
  googleUser: GoogleUserAccountInfo | null | undefined;
  onUserChanged?: (user: GoogleUserAccountInfo | null) => void;
  onOpenSettingsAccount?: () => void;
  variant?: 'light' | 'dark-amber' | 'dark-cyan';
  accentBorderColor?: string;
}

export const GoogleCloudSyncHeaderControl: React.FC<
  GoogleCloudSyncHeaderControlProps
> = ({
  googleUser,
  onUserChanged,
  onOpenSettingsAccount,
  variant = 'light',
  accentBorderColor,
}) => {
  const [syncStatus, setSyncStatus] = useState<EngineeringSyncStatus>(() =>
    getEngineeringSyncStatus()
  );
  const [isBusy, setIsBusy] = useState(false);
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null);

  useEffect(() => {
    return subscribeEngineeringSyncStatus(setSyncStatus);
  }, []);

  const showTempNote = (msg: string) => {
    setFeedbackNote(msg);
    window.setTimeout(() => {
      setFeedbackNote((prev) => (prev === msg ? null : prev));
    }, 5000);
  };

  const runFullTwoWayGmailSync = async (user: GoogleUserAccountInfo) => {
    resetCloudSyncGuards();
    // 1. Pull cloud data from any other app using this Gmail first & merge safely into local storage
    const pullRes = await pullUserWorkspaceFromCloud();
    // 2. Flush queued edits and push the merged complete local workspace to this Gmail account
    await flushPendingEngineeringQueue({ allowCloud: true });
    const pushRes = await syncUserWorkspaceToCloud(user);
    await pullEngineeringModulesFromServerAndCloud({ allowCloud: true });

    if (pullRes.quotaExceeded || pushRes.quotaExceeded || firestoreQuotaExceeded) {
      showTempNote('Quota limit — saved locally');
    } else if (pushRes.synced || pullRes.pulled) {
      showTempNote('Synced');
    } else {
      showTempNote('Local saved');
    }
  };

  const handleSignIn = async () => {
    setIsBusy(true);
    try {
      const res = await signInWithGoogleAccount({ preferPopup: true });
      if (res.user) {
        onUserChanged?.(res.user);
        await runFullTwoWayGmailSync(res.user);
      } else if (res.requiresEmailPrompt) {
        onOpenSettingsAccount?.();
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleManualSync = async () => {
    if (!googleUser) return;
    setIsBusy(true);
    try {
      await runFullTwoWayGmailSync(googleUser);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = async () => {
    setIsBusy(true);
    try {
      await signOutGoogleAccount();
      onUserChanged?.(null);
      setFeedbackNote(null);
    } finally {
      setIsBusy(false);
    }
  };

  const isDark = variant !== 'light';
  const accentText =
    variant === 'dark-amber'
      ? 'text-amber-400'
      : variant === 'dark-cyan'
      ? 'text-cyan-400'
      : 'text-sky-700';

  const baseButtonCls = isDark
    ? 'bg-slate-900/95 border-slate-700 text-slate-200 hover:bg-slate-800'
    : 'bg-white/95 border-slate-300 text-slate-800 hover:bg-stone-50';

  if (!googleUser) {
    return (
      <button
        type="button"
        disabled={isBusy}
        onClick={handleSignIn}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border shadow-sm transition-all cursor-pointer active:scale-95 whitespace-nowrap ${baseButtonCls}`}
        style={
          !isDark && accentBorderColor
            ? { borderColor: `${accentBorderColor}45` }
            : undefined
        }
        title="Default: Local Storage Only (0 cloud quota used). Add your Gmail and click Sync to access your data in another app with the same Gmail account."
      >
        <HardDrive className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`} />
        <span className="font-semibold">
          {isBusy ? 'Connecting...' : 'Local Only · Add Gmail'}
        </span>
      </button>
    );
  }

  const stateBadgeLabel = isBusy
    ? 'Syncing'
    : feedbackNote
    ? feedbackNote
    : syncStatus.cloudConnected
    ? 'Gmail Sync'
    : 'Local Safe';

  return (
    <div
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border shadow-sm whitespace-nowrap ${baseButtonCls}`}
      style={
        !isDark && accentBorderColor
          ? { borderColor: `${accentBorderColor}55` }
          : undefined
      }
    >
      <ShieldCheck className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
      <span
        className="max-w-[125px] truncate font-semibold"
        title={`${googleUser.displayName} (${googleUser.email}) — Local storage primary; click Sync to push/pull with this Gmail`}
      >
        {googleUser.email}
      </span>
      <span
        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
          isDark
            ? 'bg-slate-800 text-emerald-300 border border-slate-700'
            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
        }`}
      >
        {syncStatus.cloudConnected ? (
          <Cloud className="w-3 h-3 shrink-0" />
        ) : (
          <CloudOff className="w-3 h-3 shrink-0 text-amber-500" />
        )}
        <span>{stateBadgeLabel}</span>
      </span>

      <button
        type="button"
        disabled={isBusy}
        onClick={handleManualSync}
        className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
          isDark
            ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
            : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
        }`}
        title="Push local data to your Gmail account and pull data from other apps using the same Gmail"
      >
        <RefreshCw className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`} />
        <span>Sync</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={handleSignOut}
        className={`p-1 rounded transition-colors cursor-pointer ${
          isDark ? 'hover:bg-slate-800 text-rose-400' : 'hover:bg-rose-50 text-rose-600'
        }`}
        title="Disconnect Gmail and stay in 100% Local Storage Only mode"
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
