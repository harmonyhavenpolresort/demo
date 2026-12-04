import type {Booking, BookingFormPayload, Room, SyncQueueItem} from '../types/booking';
import {getStoredLanguage, TRANSLATIONS} from './i18n';
import {waitForAndroidBackgroundSync} from './androidSyncBridge';
import {
  computeLocalAvailability,
  DEFAULT_APPS_SCRIPT_URL,
  deleteBookingsByIds,
  enqueueSyncItem,
  getAllBookings,
  getSyncQueue,
  loadWorkspaceMeta,
  queueOfflineAddBooking,
  queueOfflineCancelBooking,
  queueOfflineRoomStatus,
  queueOfflineUpdateBooking,
  reconcileAndroidBackgroundSync,
  removeSyncItem,
  replaceMonthBookingsFromServer,
  saveWorkspaceMeta,
  syncAndroidBridgeSnapshot,
} from './offlineDb';

export interface ScriptCallResult<T = Record<string, unknown>> {
  ok: boolean;
  expired?: boolean;
  bridgeMissing?: boolean;
  networkError?: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}

let useDirectAppsScript = false;

function isStaticHostingEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'appassets.androidplatform.net' ||
    host.endsWith('.github.io') ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.netlify.app') ||
    host.endsWith('.vercel.app')
  );
}

function isAllowedAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' || parsed.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

const APPS_SCRIPT_TIMEOUT_MS = 10000;
const APPS_SCRIPT_MUTATION_TIMEOUT_MS = 15000;
const APPS_SCRIPT_VERSION_TIMEOUT_MS = 4500;
const APPS_SCRIPT_BATCH_TIMEOUT_MS = 20000;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs = APPS_SCRIPT_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {...init, signal: controller.signal});
  } finally {
    window.clearTimeout(timerId);
  }
}

async function callAppsScriptDirect<T = Record<string, unknown>>(
  scriptUrl: string,
  body: Record<string, unknown>,
  timeoutMs = APPS_SCRIPT_TIMEOUT_MS,
): Promise<ScriptCallResult<T>> {
  if (!isAllowedAppsScriptUrl(scriptUrl)) {
    return {
      ok: false,
      message: 'URL must be a valid https://script.google.com/... Web App URL.',
    };
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(
      scriptUrl,
      {
        method: 'POST',
        redirect: 'follow',
        headers: {
          // text/plain keeps this a CORS simple request so Apps Script handles it cleanly without OPTIONS preflight
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify(body),
      },
      timeoutMs,
    );
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'AbortError';
    return {
      ok: false,
      networkError: true,
      message: timedOut ? 'Connection timed out while contacting Apps Script.' : 'Unable to reach Google Apps Script right now.',
    };
  }

  const text = await response.text();
  const trimmed = text.trim();

  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
    const missingDoPost =
      trimmed.includes('doPost') || trimmed.includes('Script function not found') || trimmed.includes('userCodeAppPanel');
    return {
      ok: false,
      bridgeMissing: true,
      message: missingDoPost
        ? 'Your Apps Script URL is live, but it does not have the JSON doPost(e) bridge installed yet. Copy the bridge code in setup and deploy a new version.'
        : 'Apps Script returned HTML instead of JSON. Ensure Web App access is set to "Anyone" and doPost(e) is deployed.',
    };
  }

  try {
    return JSON.parse(trimmed) as ScriptCallResult<T>;
  } catch {
    return {
      ok: false,
      message: `Unexpected response from Apps Script: ${trimmed.slice(0, 180)}`,
    };
  }
}

export async function callAppsScriptBridge<T = Record<string, unknown>>(
  action: string,
  token: string | null,
  payload: Record<string, unknown> = {},
  customUrl?: string,
  timeoutMs = APPS_SCRIPT_TIMEOUT_MS,
): Promise<ScriptCallResult<T>> {
  const meta = await loadWorkspaceMeta();
  const url = customUrl || meta.scriptUrl || DEFAULT_APPS_SCRIPT_URL;
  const bodyPayload = {action, token, payload};

  if (useDirectAppsScript || isStaticHostingEnvironment()) {
    return callAppsScriptDirect<T>(url, bodyPayload, timeoutMs);
  }

  try {
    const response = await fetchWithTimeout(
      '/api/appscript',
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({url, action, token, payload}),
      },
      timeoutMs,
    );

    if (response.status === 404 || response.status === 405) {
      useDirectAppsScript = true;
      return callAppsScriptDirect<T>(url, bodyPayload, timeoutMs);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      useDirectAppsScript = true;
      return callAppsScriptDirect<T>(url, bodyPayload, timeoutMs);
    }

    return (await response.json()) as ScriptCallResult<T>;
  } catch {
    // If local/proxy route is unavailable or timed out, return networkError on abort or try direct fallback when online
    return callAppsScriptDirect<T>(url, bodyPayload, timeoutMs);
  }
}

export async function probeAppsScriptConnection(scriptUrl: string): Promise<{
  ok: boolean;
  reachable: boolean;
  bridgeInstalled: boolean;
  message?: string;
}> {
  if (useDirectAppsScript || isStaticHostingEnvironment()) {
    try {
      const result = await callAppsScriptDirect(scriptUrl, {action: 'ping'});
      return {
        ok: Boolean(result.ok || result.pong),
        reachable: !result.networkError,
        bridgeInstalled: Boolean(result.ok || result.pong),
        message: result.message,
      };
    } catch (error) {
      return {
        ok: false,
        reachable: false,
        bridgeInstalled: false,
        message: error instanceof Error ? error.message : 'Unable to reach Google Apps Script.',
      };
    }
  }

  try {
    const response = await fetch('/api/appscript/probe', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({url: scriptUrl}),
    });
    if (response.status === 404 || response.status === 405) {
      useDirectAppsScript = true;
      return probeAppsScriptConnection(scriptUrl);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      useDirectAppsScript = true;
      return probeAppsScriptConnection(scriptUrl);
    }
    return response.json() as Promise<{
      ok: boolean;
      reachable: boolean;
      bridgeInstalled: boolean;
      message?: string;
    }>;
  } catch {
    useDirectAppsScript = true;
    return probeAppsScriptConnection(scriptUrl);
  }
}

export async function fetchFormDataWithCache(token: string | null): Promise<{
  ok: boolean;
  expired?: boolean;
  bridgeMissing?: boolean;
  offlineFallback?: boolean;
  rooms: Room[];
  types: string[];
  message?: string;
}> {
  const cached = await loadWorkspaceMeta();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: cached.rooms.length > 0,
      offlineFallback: true,
      rooms: cached.rooms,
      types: cached.types,
      message: cached.rooms.length > 0 ? undefined : 'Offline with no cached room directory yet.',
    };
  }

  try {
    const res = await callAppsScriptBridge('getFormData', token);
    if (res.expired) {
      return {ok: false, expired: true, rooms: cached.rooms, types: cached.types};
    }
    if (res.bridgeMissing) {
      return {
        ok: false,
        bridgeMissing: true,
        rooms: cached.rooms,
        types: cached.types,
        message: res.message,
      };
    }
    if (Array.isArray(res.rooms) && Array.isArray(res.types)) {
      await saveWorkspaceMeta({
        rooms: res.rooms as Room[],
        types: res.types as string[],
        lastSyncAt: Date.now(),
      });
      return {
        ok: true,
        rooms: res.rooms as Room[],
        types: res.types as string[],
      };
    }
    return {
      ok: false,
      rooms: cached.rooms,
      types: cached.types,
      message: res.message || 'Could not load room list.',
    };
  } catch {
    return {
      ok: cached.rooms.length > 0,
      offlineFallback: true,
      rooms: cached.rooms,
      types: cached.types,
      message: 'Working from offline cache.',
    };
  }
}

export async function fetchBookingsVersion(token: string | null): Promise<{
  ok: boolean;
  version?: string;
  expired?: boolean;
  unsupported?: boolean;
  networkError?: boolean;
}> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {ok: false, networkError: true};
  }

  try {
    const res = await callAppsScriptBridge('getVersion', token, {}, undefined, APPS_SCRIPT_VERSION_TIMEOUT_MS);
    if (res.expired) {
      return {ok: false, expired: true};
    }
    if (res.networkError || res.bridgeMissing) {
      return {ok: false, networkError: true};
    }
    if (!res.ok) {
      const msg = String(res.message || '').toLowerCase();
      if (msg.includes('unknown action')) {
        return {ok: false, unsupported: true};
      }
      return {ok: false};
    }
    return {
      ok: true,
      version: res.version !== undefined && res.version !== null ? String(res.version) : '0',
    };
  } catch {
    return {ok: false, networkError: true};
  }
}

export async function fetchBookingsWithCache(
  year: number,
  month: number,
  token: string | null,
): Promise<{
  ok: boolean;
  expired?: boolean;
  bridgeMissing?: boolean;
  offlineFallback?: boolean;
  bookings: Booking[];
  showDeposit: boolean;
  canStatus: boolean;
  version?: string;
  message?: string;
}> {
  const meta = await loadWorkspaceMeta();
  const localAll = await getAllBookings();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: true,
      offlineFallback: true,
      bookings: localAll,
      showDeposit: meta.showDeposit,
      canStatus: meta.canStatus,
    };
  }

  try {
    const res = await callAppsScriptBridge('getBookings', token, {year, month});
    if (res.expired) {
      return {
        ok: false,
        expired: true,
        bookings: localAll,
        showDeposit: meta.showDeposit,
        canStatus: meta.canStatus,
      };
    }
    if (res.bridgeMissing) {
      return {
        ok: false,
        bridgeMissing: true,
        bookings: localAll,
        showDeposit: meta.showDeposit,
        canStatus: meta.canStatus,
        message: res.message,
      };
    }
    if (Array.isArray(res.bookings)) {
      const showDeposit = Boolean(res.showDeposit);
      const canStatus = Boolean(res.canStatus);
      await saveWorkspaceMeta({showDeposit, canStatus, lastSyncAt: Date.now()});
      const merged = await replaceMonthBookingsFromServer(year, month, res.bookings as Booking[]);
      return {
        ok: true,
        bookings: merged,
        showDeposit,
        canStatus,
        version: res.version !== undefined && res.version !== null ? String(res.version) : undefined,
      };
    }
    if (res.networkError) {
      return {
        ok: true,
        offlineFallback: true,
        bookings: localAll,
        showDeposit: meta.showDeposit,
        canStatus: meta.canStatus,
      };
    }
    return {
      ok: false,
      bookings: localAll,
      showDeposit: meta.showDeposit,
      canStatus: meta.canStatus,
      message: res.message || 'Failed to load bookings.',
    };
  } catch {
    return {
      ok: true,
      offlineFallback: true,
      bookings: localAll,
      showDeposit: meta.showDeposit,
      canStatus: meta.canStatus,
    };
  }
}

export async function fetchAvailableRoomsWithCache(
  token: string | null,
  checkIn: string,
  checkOut: string,
  roomType: string,
  excludeId = '',
): Promise<{
  rooms: Room[];
  busy: Record<string, Array<{name: string; ci: string; co: string}>>;
  offlineFallback?: boolean;
  expired?: boolean;
}> {
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return {rooms: [], busy: {}};
  }

  const meta = await loadWorkspaceMeta();
  if (meta.demoMode || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const local = await computeLocalAvailability(checkIn, checkOut, roomType, excludeId);
    return {...local, offlineFallback: true};
  }

  try {
    const res = await callAppsScriptBridge('getAvailableRooms', token, {
      checkIn,
      checkOut,
      type: roomType,
      excludeId,
    });
    if (res.expired) {
      return {rooms: [], busy: {}, expired: true};
    }
    if (Array.isArray(res.rooms)) {
      return {
        rooms: res.rooms as Room[],
        busy: (res.busy as Record<string, Array<{name: string; ci: string; co: string}>>) ?? {},
      };
    }
  } catch {
    // Fall through to local calculation
  }

  const local = await computeLocalAvailability(checkIn, checkOut, roomType, excludeId);
  return {...local, offlineFallback: true};
}

export async function submitAddBooking(
  token: string | null,
  data: BookingFormPayload,
): Promise<{ok: boolean; queuedOffline?: boolean; expired?: boolean; message: string}> {
  const t = TRANSLATIONS[getStoredLanguage()];
  const meta = await loadWorkspaceMeta();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline || meta.demoMode) {
    await queueOfflineAddBooking(data);
    return {
      ok: true,
      queuedOffline: true,
      message: t.msgOfflineSaved,
    };
  }

  try {
    const res = await callAppsScriptBridge('addBooking', token, {data}, undefined, APPS_SCRIPT_MUTATION_TIMEOUT_MS);
    if (res.expired) {
      await queueOfflineAddBooking(data);
      return {
        ok: false,
        expired: true,
        queuedOffline: true,
        message: t.msgSessionExpiredQueue,
      };
    }
    if (res.networkError || res.bridgeMissing) {
      await queueOfflineAddBooking(data);
      return {
        ok: true,
        queuedOffline: true,
        message: t.msgUnreachableSaved,
      };
    }
    return {
      ok: Boolean(res.ok),
      message: String(res.message || (res.ok ? t.msgSheetSaved : t.errCouldNotSave)),
    };
  } catch {
    await queueOfflineAddBooking(data);
    return {
      ok: true,
      queuedOffline: true,
      message: t.msgInterruptedSaved,
    };
  }
}

export async function submitUpdateBooking(
  token: string | null,
  id: string,
  data: BookingFormPayload,
): Promise<{ok: boolean; queuedOffline?: boolean; expired?: boolean; message: string}> {
  const t = TRANSLATIONS[getStoredLanguage()];
  const meta = await loadWorkspaceMeta();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline || meta.demoMode || id.startsWith('LOCAL-')) {
    await queueOfflineUpdateBooking(id, data);
    return {
      ok: true,
      queuedOffline: true,
      message: t.msgUpdateOffline,
    };
  }

  try {
    const res = await callAppsScriptBridge('updateBooking', token, {id, data}, undefined, APPS_SCRIPT_MUTATION_TIMEOUT_MS);
    if (res.expired) {
      await queueOfflineUpdateBooking(id, data);
      return {ok: false, expired: true, queuedOffline: true, message: t.msgSessionExpiredQueue};
    }
    if (res.networkError || res.bridgeMissing) {
      await queueOfflineUpdateBooking(id, data);
      return {ok: true, queuedOffline: true, message: t.msgUpdateOffline};
    }
    return {
      ok: Boolean(res.ok),
      message: String(res.message || (res.ok ? t.msgUpdateOnline : t.msgUpdateFailed)),
    };
  } catch {
    await queueOfflineUpdateBooking(id, data);
    return {ok: true, queuedOffline: true, message: t.msgUpdateOffline};
  }
}

export async function submitRoomStatus(
  token: string | null,
  id: string,
  actionType: 'checkin' | 'checkout' | 'clean',
): Promise<{ok: boolean; queuedOffline?: boolean; expired?: boolean; message: string}> {
  const t = TRANSLATIONS[getStoredLanguage()];
  const meta = await loadWorkspaceMeta();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline || meta.demoMode || id.startsWith('LOCAL-')) {
    await queueOfflineRoomStatus(id, actionType);
    return {ok: true, queuedOffline: true, message: t.msgStatusOffline};
  }

  try {
    const res = await callAppsScriptBridge(
      'setRoomStatus',
      token,
      {id, actionType},
      undefined,
      APPS_SCRIPT_MUTATION_TIMEOUT_MS,
    );
    if (res.expired) {
      await queueOfflineRoomStatus(id, actionType);
      return {ok: false, expired: true, queuedOffline: true, message: t.msgSessionExpiredQueue};
    }
    if (res.networkError || res.bridgeMissing) {
      await queueOfflineRoomStatus(id, actionType);
      return {ok: true, queuedOffline: true, message: t.msgStatusOffline};
    }
    return {
      ok: Boolean(res.ok),
      message: String(res.message || (res.ok ? t.msgStatusOnline : t.msgStatusFailed)),
    };
  } catch {
    await queueOfflineRoomStatus(id, actionType);
    return {ok: true, queuedOffline: true, message: t.msgStatusOffline};
  }
}

export async function submitCancelBooking(
  token: string | null,
  id: string,
  whole: boolean,
): Promise<{ok: boolean; queuedOffline?: boolean; expired?: boolean; message: string}> {
  const t = TRANSLATIONS[getStoredLanguage()];
  const meta = await loadWorkspaceMeta();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline || meta.demoMode || id.startsWith('LOCAL-')) {
    await queueOfflineCancelBooking(id, whole);
    return {ok: true, queuedOffline: true, message: t.msgCancelOffline};
  }

  try {
    const res = await callAppsScriptBridge('cancelBooking', token, {id, whole}, undefined, APPS_SCRIPT_MUTATION_TIMEOUT_MS);
    if (res.expired) {
      await queueOfflineCancelBooking(id, whole);
      return {ok: false, expired: true, queuedOffline: true, message: t.msgSessionExpiredQueue};
    }
    if (res.networkError || res.bridgeMissing) {
      await queueOfflineCancelBooking(id, whole);
      return {ok: true, queuedOffline: true, message: t.msgCancelOffline};
    }
    return {
      ok: Boolean(res.ok),
      message: String(res.message || (res.ok ? t.msgCancelOnline : t.msgCancelFailed)),
    };
  } catch {
    await queueOfflineCancelBooking(id, whole);
    return {ok: true, queuedOffline: true, message: t.msgCancelOffline};
  }
}

export interface RejectedSyncItem {
  summary: string;
  reason: string;
}

export interface SyncRunSummary {
  syncedCount: number;
  failedCount: number;
  remainingCount: number;
  rejectedItems: RejectedSyncItem[];
  expired?: boolean;
  bridgeMissing?: boolean;
  lastError?: string;
}

export async function syncPendingQueue(token: string | null): Promise<SyncRunSummary> {
  await waitForAndroidBackgroundSync();
  const bgSummary = await reconcileAndroidBackgroundSync();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const q = await getSyncQueue();
    return {
      syncedCount: bgSummary.syncedCount,
      failedCount: bgSummary.rejectedItems.length,
      remainingCount: q.length,
      rejectedItems: bgSummary.rejectedItems,
    };
  }

  const queue = await getSyncQueue();
  if (queue.length === 0) {
    return {
      syncedCount: bgSummary.syncedCount,
      failedCount: bgSummary.rejectedItems.length,
      remainingCount: 0,
      rejectedItems: bgSummary.rejectedItems,
    };
  }

  let syncedCount = bgSummary.syncedCount;
  let failedCount = bgSummary.rejectedItems.length;
  let lastError: string | undefined;
  const rejectedItems: RejectedSyncItem[] = [...bgSummary.rejectedItems];

  const cleanupSyncedItem = async (item: SyncQueueItem, skipBridgePush = false) => {
    await removeSyncItem(item.queueId, skipBridgePush);
    if (item.tempId) {
      const all = await getAllBookings();
      const staleIds = all.filter((b) => b.id === item.tempId || b.id.startsWith(`${item.tempId}-`)).map((b) => b.id);
      if (staleIds.length > 0) {
        await deleteBookingsByIds(staleIds);
      }
    }
  };

  // Upload multiple queued items in one single batchSync request when supported by Apps Script
  let batchFallbackNeeded = false;
  try {
    const batchRes = await callAppsScriptBridge(
      'batchSync',
      token,
      {
        items: queue.map((item) => ({
          queueId: item.queueId,
          action: item.action,
          payload: item.payload,
        })),
      },
      undefined,
      APPS_SCRIPT_BATCH_TIMEOUT_MS,
    );

    if (batchRes.expired) {
      return {
        syncedCount,
        failedCount,
        remainingCount: queue.length,
        rejectedItems,
        expired: true,
        lastError: 'Session expired. Sign in again to resume syncing.',
      };
    }

    if (batchRes.bridgeMissing) {
      return {
        syncedCount,
        failedCount,
        remainingCount: queue.length,
        rejectedItems,
        bridgeMissing: true,
        lastError: batchRes.message,
      };
    }

    if (batchRes.networkError) {
      return {
        syncedCount,
        failedCount,
        remainingCount: queue.length,
        rejectedItems,
        lastError: batchRes.message,
      };
    }

    if (batchRes.ok && Array.isArray(batchRes.results)) {
      const resultList = batchRes.results as Array<{
        queueId?: string;
        ok?: boolean;
        expired?: boolean;
        message?: string;
      }>;
      const resultById = new Map(
        resultList.filter((r) => typeof r.queueId === 'string').map((r) => [r.queueId as string, r]),
      );

      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        const r = resultById.get(item.queueId) ?? resultList[i];
        if (!r) continue;

        if (r.expired) {
          await syncAndroidBridgeSnapshot();
          const remainingNow = await getSyncQueue();
          return {
            syncedCount,
            failedCount,
            remainingCount: remainingNow.length,
            rejectedItems,
            expired: true,
            lastError: 'Session expired. Sign in again to resume syncing.',
          };
        }

        if (r.ok) {
          await cleanupSyncedItem(item, true);
          syncedCount++;
        } else {
          failedCount++;
          lastError = String(r.message || 'Server rejected change.');
          rejectedItems.push({summary: item.summary, reason: lastError});
          await cleanupSyncedItem(item, true);
        }
      }

      await syncAndroidBridgeSnapshot();
      await saveWorkspaceMeta({lastSyncAt: Date.now(), demoMode: false});
      const remainingAfterBatch = await getSyncQueue();
      return {
        syncedCount,
        failedCount,
        remainingCount: remainingAfterBatch.length,
        rejectedItems,
        lastError,
      };
    }

    const msg = String(batchRes.message || '').toLowerCase();
    if (!batchRes.ok && (msg.includes('unknown action') || msg.includes('batchsync'))) {
      batchFallbackNeeded = true;
    } else if (!batchRes.ok) {
      batchFallbackNeeded = true;
    }
  } catch {
    batchFallbackNeeded = true;
  }

  if (batchFallbackNeeded) {
    for (const item of queue) {
      try {
        const res = await callAppsScriptBridge(item.action, token, item.payload, undefined, APPS_SCRIPT_MUTATION_TIMEOUT_MS);

        if (res.expired) {
          return {
            syncedCount,
            failedCount,
            remainingCount: queue.length - syncedCount - rejectedItems.length,
            rejectedItems,
            expired: true,
            lastError: 'Session expired. Sign in again to resume syncing.',
          };
        }

        if (res.bridgeMissing) {
          return {
            syncedCount,
            failedCount,
            remainingCount: queue.length - syncedCount - rejectedItems.length,
            rejectedItems,
            bridgeMissing: true,
            lastError: res.message,
          };
        }

        if (res.networkError) {
          return {
            syncedCount,
            failedCount,
            remainingCount: queue.length - syncedCount - rejectedItems.length,
            rejectedItems,
            lastError: res.message,
          };
        }

        if (res.ok) {
          await cleanupSyncedItem(item);
          syncedCount++;
        } else {
          failedCount++;
          lastError = String(res.message || 'Server rejected change.');
          rejectedItems.push({summary: item.summary, reason: lastError});
          await cleanupSyncedItem(item);
        }
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Network error during sync.';
        const updated: SyncQueueItem = {
          ...item,
          attempts: item.attempts + 1,
          lastError,
        };
        await enqueueSyncItem(updated);
        return {
          syncedCount,
          failedCount: failedCount + 1,
          remainingCount: queue.length - syncedCount - rejectedItems.length,
          rejectedItems,
          lastError,
        };
      }
    }
  }

  await saveWorkspaceMeta({lastSyncAt: Date.now(), demoMode: false});
  const remaining = await getSyncQueue();
  return {
    syncedCount,
    failedCount,
    remainingCount: remaining.length,
    rejectedItems,
    lastError,
  };
}
