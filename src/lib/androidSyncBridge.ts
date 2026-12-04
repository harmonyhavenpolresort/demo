import type {SyncQueueItem} from '../types/booking';

export interface AndroidBackgroundSyncResults {
  completedQueueIds: string[];
  completedTempIds: string[];
  syncedCount: number;
  rejectedItems: Array<{summary: string; reason: string}>;
  refreshedToken?: string;
}

interface HarmonyAndroidBridgeApi {
  saveSyncState: (json: string) => void;
  isBackgroundSyncRunning: () => boolean;
  consumeBackgroundSyncResults: () => string;
  getAppVersionInfo?: () => string;
  openExternalUrl?: (url: string) => void;
}

export interface AndroidNativeVersionInfo {
  versionCode: number;
  versionName: string;
  commit: string;
  builtAtMs: number;
}

declare global {
  interface Window {
    HarmonyAndroidBridge?: HarmonyAndroidBridgeApi;
  }
}

export function hasAndroidSyncBridge(): boolean {
  return typeof window !== 'undefined' && typeof window.HarmonyAndroidBridge !== 'undefined';
}

export function isAndroidApkRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return hasAndroidSyncBridge() || window.location.hostname === 'appassets.androidplatform.net';
}

export function getAndroidNativeVersionInfo(): AndroidNativeVersionInfo | null {
  if (!hasAndroidSyncBridge()) return null;
  try {
    const raw = window.HarmonyAndroidBridge?.getAppVersionInfo?.();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AndroidNativeVersionInfo>;
    return {
      versionCode: typeof parsed.versionCode === 'number' ? parsed.versionCode : 1,
      versionName: typeof parsed.versionName === 'string' && parsed.versionName ? parsed.versionName : '1.0',
      commit: typeof parsed.commit === 'string' ? parsed.commit : '',
      builtAtMs: typeof parsed.builtAtMs === 'number' ? parsed.builtAtMs : 0,
    };
  } catch {
    return null;
  }
}

export function openAndroidExternalUrl(url: string): boolean {
  if (typeof window === 'undefined' || (!url.startsWith('https://') && !url.startsWith('http://'))) {
    return false;
  }
  try {
    if (window.HarmonyAndroidBridge?.openExternalUrl) {
      window.HarmonyAndroidBridge.openExternalUrl(url);
      return true;
    }
  } catch {
    // fallback to WebView shouldOverrideUrlLoading
  }
  try {
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}

export function isAndroidBackgroundSyncRunning(): boolean {
  if (!hasAndroidSyncBridge()) return false;
  try {
    return Boolean(window.HarmonyAndroidBridge?.isBackgroundSyncRunning());
  } catch {
    return false;
  }
}

export async function waitForAndroidBackgroundSync(maxWaitMs = 8000): Promise<void> {
  if (!isAndroidBackgroundSyncRunning()) return;
  const started = Date.now();
  while (isAndroidBackgroundSyncRunning() && Date.now() - started < maxWaitMs) {
    await new Promise((resolve) => window.setTimeout(resolve, 350));
  }
}

export function pushSnapshotToAndroidBridge(snapshot: {
  scriptUrl: string;
  token: string | null;
  username: string;
  password: string;
  queue: SyncQueueItem[];
}): void {
  if (!hasAndroidSyncBridge()) return;
  try {
    window.HarmonyAndroidBridge?.saveSyncState(JSON.stringify(snapshot));
  } catch {
    // Ignore native bridge serialization errors
  }
}

export function consumeAndroidBgResultsRaw(): AndroidBackgroundSyncResults {
  const empty: AndroidBackgroundSyncResults = {
    completedQueueIds: [],
    completedTempIds: [],
    syncedCount: 0,
    rejectedItems: [],
  };
  if (!hasAndroidSyncBridge()) return empty;
  try {
    const raw = window.HarmonyAndroidBridge?.consumeBackgroundSyncResults();
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<AndroidBackgroundSyncResults>;
    return {
      completedQueueIds: Array.isArray(parsed.completedQueueIds) ? parsed.completedQueueIds : [],
      completedTempIds: Array.isArray(parsed.completedTempIds) ? parsed.completedTempIds : [],
      syncedCount: typeof parsed.syncedCount === 'number' ? parsed.syncedCount : 0,
      rejectedItems: Array.isArray(parsed.rejectedItems) ? parsed.rejectedItems : [],
      refreshedToken: typeof parsed.refreshedToken === 'string' && parsed.refreshedToken ? parsed.refreshedToken : undefined,
    };
  } catch {
    return empty;
  }
}
