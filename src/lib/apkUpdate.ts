import {getAndroidNativeVersionInfo, isAndroidApkRuntime} from './androidSyncBridge';

const DEFAULT_PAGES_VERSION_URL = 'https://harmonyhavenpolresort.github.io/demo/version.json';
const DEFAULT_PAGES_SITE_URL = 'https://harmonyhavenpolresort.github.io/demo/';
const DEFAULT_ANDROID_APK_URL =
  'https://github.com/harmonyhavenpolresort/demo/releases/download/latest-apk/HarmonyHaven-Android.apk';

// Wait briefly after a push before prompting so the APK release workflow finishes uploading.
const RELEASE_PROPAGATION_WAIT_MS = 3 * 60 * 1000;

export interface AndroidApkUpdateInfo {
  versionCode: number;
  versionName: string;
  notesEn: string;
  notesMy: string;
  commit: string;
  apkUrl: string;
  pageUrl: string;
}

interface RemoteVersionPayload {
  versionCode?: unknown;
  versionName?: unknown;
  notesEn?: unknown;
  notesMy?: unknown;
  commit?: unknown;
  builtAtMs?: unknown;
  apkUrl?: unknown;
  pageUrl?: unknown;
}

function getLocalInstalledVersion() {
  const nativeInfo = getAndroidNativeVersionInfo();
  const envCode = Number(import.meta.env.VITE_APP_VERSION_CODE || '') || 1;
  const envName = (import.meta.env.VITE_APP_VERSION_NAME as string | undefined) || '1.0';
  const envCommit = (import.meta.env.VITE_APP_COMMIT as string | undefined) || '';
  const envBuiltAtMs = Number(import.meta.env.VITE_APP_BUILT_AT_MS || '') || 0;

  return {
    versionCode: nativeInfo?.versionCode ?? envCode,
    versionName: nativeInfo?.versionName ?? envName,
    commit: nativeInfo?.commit || envCommit,
    builtAtMs: nativeInfo?.builtAtMs || envBuiltAtMs,
  };
}

function resolveVersionCheckUrl(): string {
  const envUrl = import.meta.env.VITE_PAGES_VERSION_URL as string | undefined;
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl;
  }
  return DEFAULT_PAGES_VERSION_URL;
}

function resolveDefaultApkUrl(remoteApkUrl?: unknown): string {
  if (typeof remoteApkUrl === 'string' && remoteApkUrl.startsWith('https://')) {
    return remoteApkUrl;
  }
  const envUrl = import.meta.env.VITE_ANDROID_APK_URL as string | undefined;
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl;
  }
  return DEFAULT_ANDROID_APK_URL;
}

function resolveDefaultPageUrl(remotePageUrl?: unknown): string {
  if (typeof remotePageUrl === 'string' && remotePageUrl.startsWith('https://')) {
    return remotePageUrl;
  }
  const envUrl = import.meta.env.VITE_PAGES_SITE_URL as string | undefined;
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl;
  }
  return DEFAULT_PAGES_SITE_URL;
}

export async function checkForAndroidApkUpdate(): Promise<AndroidApkUpdateInfo | null> {
  if (!isAndroidApkRuntime()) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;

  const baseUrl = resolveVersionCheckUrl();
  const requestUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(requestUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const remote = (await response.json()) as RemoteVersionPayload;
    const remoteVersionCode = typeof remote.versionCode === 'number' ? remote.versionCode : 0;
    const remoteVersionName =
      typeof remote.versionName === 'string' && remote.versionName.trim()
        ? remote.versionName.trim()
        : '';
    const remoteCommit = typeof remote.commit === 'string' ? remote.commit.trim() : '';
    const remoteBuiltAtMs = typeof remote.builtAtMs === 'number' ? remote.builtAtMs : 0;

    if (remoteBuiltAtMs > 0 && Date.now() - remoteBuiltAtMs < RELEASE_PROPAGATION_WAIT_MS) {
      return null;
    }

    const local = getLocalInstalledVersion();
    const hasNewVersionCode = remoteVersionCode > local.versionCode;
    const hasNewCommit =
      Boolean(remoteCommit && local.commit && remoteCommit !== local.commit) &&
      remoteVersionCode >= local.versionCode &&
      (remoteBuiltAtMs === 0 || remoteBuiltAtMs > local.builtAtMs);

    if (!hasNewVersionCode && !hasNewCommit) {
      return null;
    }

    return {
      versionCode: remoteVersionCode || local.versionCode,
      versionName: remoteVersionName || local.versionName,
      notesEn: typeof remote.notesEn === 'string' ? remote.notesEn : '',
      notesMy: typeof remote.notesMy === 'string' ? remote.notesMy : '',
      commit: remoteCommit,
      apkUrl: resolveDefaultApkUrl(remote.apkUrl),
      pageUrl: resolveDefaultPageUrl(remote.pageUrl),
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}
