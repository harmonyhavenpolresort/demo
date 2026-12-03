export interface Room {
  no: string;
  type: string;
  max: number;
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Checked-in' | 'Checked-out' | 'Clean';
export type DepositState = 'Paid' | 'Not paid' | '';

export interface Booking {
  id: string;
  name: string;
  phone: string;
  ci: string; // YYYY-MM-DD
  co: string; // YYYY-MM-DD
  room: string;
  type: string;
  rooms: string[];
  guests: number;
  deposit: DepositState;
  depositAmount: string | number;
  status: BookingStatus;
  request: string;
  pendingSync?: boolean;
  localOnly?: boolean;
  updatedAt?: number;
}

export interface RoomBlockInput {
  room: string;
  guests: number;
}

export interface BookingFormPayload {
  name: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  request: string;
  status: BookingStatus;
  deposit: 'Paid' | 'Not paid';
  depositAmount: string;
  rooms: RoomBlockInput[];
}

export type SyncActionType = 'addBooking' | 'updateBooking' | 'setRoomStatus' | 'cancelBooking';

export interface SyncQueueItem {
  queueId: string;
  createdAt: number;
  action: SyncActionType;
  tempId?: string;
  targetId?: string;
  payload: Record<string, unknown>;
  summary: string;
  attempts: number;
  lastError?: string;
}

export interface SessionInfo {
  token: string;
  role: 'staff' | 'viewer';
  name: string;
  username?: string;
  cachedAt: number;
}

export interface CachedWorkspaceMeta {
  scriptUrl: string;
  rooms: Room[];
  types: string[];
  showDeposit: boolean;
  canStatus: boolean;
  lastSyncAt: number | null;
  demoMode?: boolean;
}
