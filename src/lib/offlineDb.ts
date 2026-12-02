import type {
  Booking,
  BookingFormPayload,
  CachedWorkspaceMeta,
  Room,
  SessionInfo,
  SyncQueueItem,
} from '../types/booking';

const DB_NAME = 'haven_booking_offline_db';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_BOOKINGS = 'bookings';
const STORE_QUEUE = 'sync_queue';

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwVlppuXRJcjUgeMWRXl4MLGGpFdtEEK-5bl82sFT53BtetFUlJQzErSnPNSIfW0pXp/exec';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
      if (!db.objectStoreNames.contains(STORE_BOOKINGS)) {
        const bookingStore = db.createObjectStore(STORE_BOOKINGS, {keyPath: 'id'});
        bookingStore.createIndex('ci', 'ci', {unique: false});
        bookingStore.createIndex('room', 'room', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        const queueStore = db.createObjectStore(STORE_QUEUE, {keyPath: 'queueId'});
        queueStore.createIndex('createdAt', 'createdAt', {unique: false});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getMetaValue<T>(key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function setMetaValue<T>(key: string, value: T | null): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    if (value === null) {
      store.delete(key);
    } else {
      store.put(value, key);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadSession(): Promise<SessionInfo | null> {
  return getMetaValue<SessionInfo>('session');
}

export async function saveSession(session: SessionInfo | null): Promise<void> {
  return setMetaValue('session', session);
}

export interface SavedLoginCredentials {
  username: string;
  password: string;
  savedAt: number;
}

export async function loadSavedLogin(): Promise<SavedLoginCredentials | null> {
  return getMetaValue<SavedLoginCredentials>('saved_login');
}

export async function saveLoginCredentials(creds: {username: string; password: string} | null): Promise<void> {
  if (!creds) {
    return setMetaValue('saved_login', null);
  }
  return setMetaValue<SavedLoginCredentials>('saved_login', {
    username: creds.username,
    password: creds.password,
    savedAt: Date.now(),
  });
}

export async function loadWorkspaceMeta(): Promise<CachedWorkspaceMeta> {
  const meta = await getMetaValue<CachedWorkspaceMeta>('workspace');
  return (
    meta ?? {
      scriptUrl: DEFAULT_APPS_SCRIPT_URL,
      rooms: [],
      types: [],
      showDeposit: true,
      canStatus: true,
      lastSyncAt: null,
      demoMode: false,
    }
  );
}

export async function saveWorkspaceMeta(meta: Partial<CachedWorkspaceMeta>): Promise<CachedWorkspaceMeta> {
  const current = await loadWorkspaceMeta();
  const next: CachedWorkspaceMeta = {...current, ...meta};
  await setMetaValue('workspace', next);
  return next;
}

export async function getAllBookings(): Promise<Booking[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKINGS, 'readonly');
    const req = tx.objectStore(STORE_BOOKINGS).getAll();
    req.onsuccess = () => resolve((req.result as Booking[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function replaceMonthBookingsFromServer(
  year: number,
  month: number,
  serverBookings: Booking[],
): Promise<Booking[]> {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;
  const monthStart = `${monthPrefix}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthEnd = `${monthPrefix}-${String(lastDay).padStart(2, '0')}`;

  const existing = await getAllBookings();
  const pendingLocal = existing.filter((b) => b.pendingSync);
  const pendingIds = new Set(pendingLocal.map((b) => b.id));

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKINGS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKINGS);

    for (const b of existing) {
      const overlapsMonth = b.ci <= monthEnd && b.co > monthStart;
      if (overlapsMonth && !pendingIds.has(b.id)) {
        store.delete(b.id);
      }
    }

    for (const sb of serverBookings) {
      if (!pendingIds.has(sb.id)) {
        store.put({...sb, pendingSync: false, localOnly: false});
      }
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return getAllBookings();
}

export async function upsertBookings(bookings: Booking[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKINGS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKINGS);
    for (const b of bookings) {
      store.put(b);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteBookingsByIds(ids: string[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKINGS, 'readwrite');
    const store = tx.objectStore(STORE_BOOKINGS);
    for (const id of ids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readonly');
    const req = tx.objectStore(STORE_QUEUE).getAll();
    req.onsuccess = () => {
      const list = (req.result as SyncQueueItem[]) ?? [];
      list.sort((a, b) => a.createdAt - b.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueSyncItem(item: SyncQueueItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeSyncItem(queueId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    tx.objectStore(STORE_QUEUE).delete(queueId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearOfflineDatabase(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKINGS, STORE_QUEUE, STORE_META], 'readwrite');
    tx.objectStore(STORE_BOOKINGS).clear();
    tx.objectStore(STORE_QUEUE).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function computeLocalAvailability(
  checkIn: string,
  checkOut: string,
  roomType: string,
  excludeBookingId = '',
): Promise<{
  rooms: Room[];
  busy: Record<string, Array<{name: string; ci: string; co: string}>>;
}> {
  const [meta, bookings] = await Promise.all([loadWorkspaceMeta(), getAllBookings()]);
  const roomsOfType = meta.rooms.filter((r) => !roomType || r.type === roomType);
  const busy: Record<string, Array<{name: string; ci: string; co: string}>> = {};

  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (b.ci < checkOut && b.co > checkIn) {
      if (!busy[b.room]) busy[b.room] = [];
      busy[b.room].push({name: b.name, ci: b.ci, co: b.co});
    }
  }

  const available = roomsOfType.filter((r) => !busy[r.no] || busy[r.no].length === 0);
  return {rooms: available, busy};
}

export async function queueOfflineAddBooking(payload: BookingFormPayload): Promise<{
  createdBookings: Booking[];
  queueItem: SyncQueueItem;
}> {
  const meta = await loadWorkspaceMeta();
  const tempGroupId = `LOCAL-${Date.now().toString(36).toUpperCase()}`;
  const roomNumbers = payload.rooms.map((r) => r.room);

  const createdBookings: Booking[] = payload.rooms.map((rb, idx) => {
    const matchedRoom = meta.rooms.find((r) => r.no === rb.room);
    return {
      id: payload.rooms.length > 1 ? `${tempGroupId}-${idx + 1}` : tempGroupId,
      name: payload.name,
      phone: payload.phone,
      ci: payload.checkIn,
      co: payload.checkOut,
      room: rb.room,
      type: matchedRoom?.type ?? meta.types[0] ?? 'Standard',
      rooms: roomNumbers,
      guests: rb.guests,
      deposit: payload.deposit,
      depositAmount: payload.depositAmount,
      status: payload.status || (payload.deposit === 'Paid' ? 'Confirmed' : 'Pending'),
      request: payload.request,
      pendingSync: true,
      localOnly: true,
      updatedAt: Date.now(),
    };
  });

  await upsertBookings(createdBookings);

  const queueItem: SyncQueueItem = {
    queueId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    action: 'addBooking',
    tempId: tempGroupId,
    payload: {data: payload},
    summary: `New booking: ${payload.name} (${roomNumbers.join(', ')}) · ${payload.checkIn} → ${payload.checkOut}`,
    attempts: 0,
  };
  await enqueueSyncItem(queueItem);

  return {createdBookings, queueItem};
}

export async function queueOfflineUpdateBooking(
  id: string,
  payload: BookingFormPayload,
): Promise<{updatedBooking: Booking | null; queueItem: SyncQueueItem}> {
  const [all, meta] = await Promise.all([getAllBookings(), loadWorkspaceMeta()]);
  const existing = all.find((b) => b.id === id);
  let updatedBooking: Booking | null = null;

  if (existing) {
    const targetRoom = payload.rooms[0]?.room ?? existing.room;
    const matchedRoom = meta.rooms.find((r) => r.no === targetRoom);
    updatedBooking = {
      ...existing,
      name: payload.name,
      phone: payload.phone,
      ci: payload.checkIn,
      co: payload.checkOut,
      room: targetRoom,
      type: matchedRoom?.type ?? existing.type,
      guests: payload.rooms[0]?.guests ?? existing.guests,
      deposit: payload.deposit,
      depositAmount: payload.depositAmount,
      status: payload.status,
      request: payload.request,
      pendingSync: true,
      updatedAt: Date.now(),
    };
    await upsertBookings([updatedBooking]);
  }

  const queueItem: SyncQueueItem = {
    queueId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    action: 'updateBooking',
    targetId: id,
    payload: {id, data: payload},
    summary: `Update booking ${id}: ${payload.name} (${payload.status})`,
    attempts: 0,
  };
  await enqueueSyncItem(queueItem);

  return {updatedBooking, queueItem};
}

export async function queueOfflineRoomStatus(
  id: string,
  actionType: 'checkin' | 'checkout',
): Promise<SyncQueueItem> {
  const all = await getAllBookings();
  const existing = all.find((b) => b.id === id);
  if (existing) {
    const nextStatus = actionType === 'checkin' ? 'Checked-in' : 'Checked-out';
    await upsertBookings([
      {
        ...existing,
        status: nextStatus,
        pendingSync: true,
        updatedAt: Date.now(),
      },
    ]);
  }

  const queueItem: SyncQueueItem = {
    queueId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    action: 'setRoomStatus',
    targetId: id,
    payload: {id, actionType},
    summary: `${actionType === 'checkin' ? 'Check in' : 'Check out'}: ${existing?.name ?? id} (Room ${existing?.room ?? ''})`,
    attempts: 0,
  };
  await enqueueSyncItem(queueItem);
  return queueItem;
}

export async function queueOfflineCancelBooking(id: string, whole: boolean): Promise<SyncQueueItem> {
  const all = await getAllBookings();
  const existing = all.find((b) => b.id === id);

  if (existing) {
    if (whole && existing.rooms.length > 1) {
      const matchingIds = all
        .filter((b) => b.name === existing.name && b.ci === existing.ci && existing.rooms.includes(b.room))
        .map((b) => b.id);
      await deleteBookingsByIds(matchingIds);
    } else {
      await deleteBookingsByIds([id]);
    }
  }

  const queueItem: SyncQueueItem = {
    queueId: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    action: 'cancelBooking',
    targetId: id,
    payload: {id, whole},
    summary: `Cancel ${whole ? 'all rooms' : 'room'}: ${existing?.name ?? id}`,
    attempts: 0,
  };
  await enqueueSyncItem(queueItem);
  return queueItem;
}
