import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AlertTriangle, CalendarDays, HelpCircle, PlusCircle, WifiOff, X} from 'lucide-react';
import {AndroidUpdateBanner} from './components/AndroidUpdateBanner';
import {BookingForm} from './components/BookingForm';
import {BookingModal} from './components/BookingModal';
import {CalendarGrid} from './components/CalendarGrid';
import {ConnectionSetupModal} from './components/ConnectionSetupModal';
import {LoginView} from './components/LoginView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {QuickHelpModal} from './components/QuickHelpModal';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {isAndroidApkRuntime} from './lib/androidSyncBridge';
import {checkForAndroidApkUpdate, type AndroidApkUpdateInfo} from './lib/apkUpdate';
import {
  callAppsScriptBridge,
  fetchBookingsVersion,
  fetchBookingsWithCache,
  fetchFormDataWithCache,
  type RejectedSyncItem,
  submitCancelBooking,
  submitRoomStatus,
  syncPendingQueue,
} from './lib/appscriptClient';
import {
  DEFAULT_APPS_SCRIPT_URL,
  getAllBookings,
  getSyncQueue,
  loadSavedLogin,
  loadSession,
  loadWorkspaceMeta,
  reconcileAndroidBackgroundSync,
  saveSession,
  saveWorkspaceMeta,
  syncAndroidBridgeSnapshot,
} from './lib/offlineDb';
import {useLanguage} from './lib/i18n';
import type {Booking, Room, SessionInfo} from './types/booking';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/381344399_1540358480125451_7537977875854717562_n_f34288cd.jpg`;

type ActiveView = 'login' | 'calendar' | 'form';

export default function App() {
  const isOnline = useOnlineStatus();
  const {lang, setLang, t} = useLanguage();
  const now = new Date();

  const [booting, setBooting] = useState(true);
  const [activeView, setActiveView] = useState<ActiveView>('login');
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loginNotice, setLoginNotice] = useState('');

  const [scriptUrl, setScriptUrl] = useState(DEFAULT_APPS_SCRIPT_URL);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [showDeposit, setShowDeposit] = useState(true);
  const [canStatus, setCanStatus] = useState(true);

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [autoNotice, setAutoNotice] = useState<string | null>(null);
  const [syncWarnings, setSyncWarnings] = useState<RejectedSyncItem[]>([]);
  const [setupOpen, setSetupOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [apkUpdate, setApkUpdate] = useState<AndroidApkUpdateInfo | null>(null);
  const [dismissedApkUpdateKey, setDismissedApkUpdateKey] = useState<string | null>(null);

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [prefillRoom, setPrefillRoom] = useState<{roomNo: string; dateIso: string} | null>(null);

  const lastSeenVersionRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);
  const lastFallbackSyncAtRef = useRef(0);

  const isStaff = session?.role === 'staff';
  const isCalendarViewport = !booting && Boolean(session) && activeView === 'calendar';
  const apkUpdateKey = apkUpdate ? `${apkUpdate.versionCode}:${apkUpdate.commit}` : null;
  const handleCloseHelp = useCallback(() => setHelpOpen(false), []);

  const reloadLocalCache = useCallback(async () => {
    const [meta, localBookings, localQueue] = await Promise.all([
      loadWorkspaceMeta(),
      getAllBookings(),
      getSyncQueue(),
    ]);
    setScriptUrl(meta.scriptUrl);
    setRooms(meta.rooms);
    setTypes(meta.types);
    setShowDeposit(meta.showDeposit);
    setCanStatus(meta.canStatus);
    setBookings(localBookings);
    setPendingCount(localQueue.length);
    return {meta, localBookings, localQueue};
  }, []);

  const trySilentRelogin = useCallback(async (role?: 'staff' | 'viewer'): Promise<SessionInfo | null> => {
    if (role === 'viewer' || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;
    const savedLogin = await loadSavedLogin();
    if (!savedLogin?.username || !savedLogin?.password) return null;
    try {
      const res = await callAppsScriptBridge('login', null, {
        username: savedLogin.username,
        password: savedLogin.password,
      });
      if (res.ok && typeof res.token === 'string') {
        const refreshed: SessionInfo = {
          token: res.token,
          role: 'staff',
          name: String(res.name || savedLogin.username),
          username: savedLogin.username,
          cachedAt: Date.now(),
        };
        await saveSession(refreshed);
        setSession(refreshed);
        return refreshed;
      }
    } catch {
      // ignore network/error and let normal flow handle it
    }
    return null;
  }, []);

  const loadMonthData = useCallback(
    async (targetYear: number, targetMonth: number, activeSession: SessionInfo | null): Promise<boolean> => {
      if (!activeSession) return false;
      const meta = await loadWorkspaceMeta();
      if (meta.demoMode) {
        const allLocal = await getAllBookings();
        setBookings(allLocal);
        return false;
      }

      let res = await fetchBookingsWithCache(targetYear, targetMonth, activeSession.token);
      if (res.expired) {
        const refreshed = await trySilentRelogin(activeSession.role);
        if (refreshed) {
          res = await fetchBookingsWithCache(targetYear, targetMonth, refreshed.token);
        }
      }
      if (res.expired) {
        await saveSession(null);
        setSession(null);
        setActiveView('login');
        setLoginNotice(t.sessionExpired);
        return false;
      }
      setBookings(res.bookings);
      setShowDeposit(res.showDeposit);
      setCanStatus(res.canStatus);
      if (res.ok && !res.offlineFallback && res.version !== undefined) {
        lastSeenVersionRef.current = res.version;
      }
      return Boolean(res.ok && !res.offlineFallback);
    },
    [t.sessionExpired, trySilentRelogin],
  );

  const enterWorkspace = useCallback(
    async (nextSession: SessionInfo, skipNetwork = false) => {
      setSession(nextSession);
      await saveSession(nextSession);
      setActiveView('calendar');

      const meta = await loadWorkspaceMeta();
      if (skipNetwork || meta.demoMode || !navigator.onLine) {
        await reloadLocalCache();
        return;
      }

      let currentSession = nextSession;
      let formRes = await fetchFormDataWithCache(currentSession.token);
      if (formRes.expired) {
        const refreshed = await trySilentRelogin(currentSession.role);
        if (refreshed) {
          currentSession = refreshed;
          formRes = await fetchFormDataWithCache(refreshed.token);
        }
      }
      if (formRes.expired) {
        await saveSession(null);
        setSession(null);
        setActiveView('login');
        setLoginNotice(t.sessionExpired);
        return;
      }
      setRooms(formRes.rooms);
      setTypes(formRes.types);
      await syncAndroidBridgeSnapshot();
      await loadMonthData(year, month, currentSession);
      const q = await getSyncQueue();
      setPendingCount(q.length);
    },
    [loadMonthData, month, reloadLocalCache, t.sessionExpired, trySilentRelogin, year],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{meta}, savedSession] = await Promise.all([reloadLocalCache(), loadSession()]);
      if (cancelled) return;

      if (savedSession) {
        if (meta.demoMode || !navigator.onLine) {
          setSession(savedSession);
          setActiveView('calendar');
        } else {
          try {
            const check = await callAppsScriptBridge('checkSession', savedSession.token);
            if (cancelled) return;
            if (check.ok) {
              const verifiedSession: SessionInfo = {
                token: savedSession.token,
                role: check.role === 'viewer' ? 'viewer' : 'staff',
                name: String(check.name || savedSession.name),
                username: savedSession.username,
                cachedAt: Date.now(),
              };
              await enterWorkspace(verifiedSession);
            } else if (check.networkError || check.bridgeMissing) {
              setSession(savedSession);
              setActiveView('calendar');
            } else {
              const refreshed = await trySilentRelogin(savedSession.role);
              if (cancelled) return;
              if (refreshed) {
                await enterWorkspace(refreshed);
              } else {
                await saveSession(null);
                setSession(null);
                setActiveView('login');
              }
            }
          } catch {
            setSession(savedSession);
            setActiveView('calendar');
          }
        }
      } else {
        setActiveView('login');
      }
      if (!cancelled) setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runSilentAutoSync = useCallback(async () => {
    if (!navigator.onLine || !session || syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const meta = await loadWorkspaceMeta();
      if (meta.demoMode) return;

      let activeSession = session;
      const bgPre = await reconcileAndroidBackgroundSync();
      if (bgPre.rejectedItems.length > 0) {
        setSyncWarnings((prev) => [...prev, ...bgPre.rejectedItems]);
      }
      const freshSessionAfterBg = await loadSession();
      if (freshSessionAfterBg && freshSessionAfterBg.token !== activeSession.token) {
        activeSession = freshSessionAfterBg;
        setSession(freshSessionAfterBg);
      }

      const pending = await getSyncQueue();
      if (pending.length > 0) {
        let summary = await syncPendingQueue(activeSession.token);
        if (summary.expired) {
          const refreshed = await trySilentRelogin(activeSession.role);
          if (refreshed) {
            activeSession = refreshed;
            summary = await syncPendingQueue(refreshed.token);
          }
        }
        await reloadLocalCache();
        const totalSynced = bgPre.syncedCount + summary.syncedCount;
        if (summary.rejectedItems.length > 0) {
          setSyncWarnings((prev) => [...prev, ...summary.rejectedItems]);
        }
        if (totalSynced > 0 || summary.rejectedItems.length > 0 || bgPre.rejectedItems.length > 0) {
          await loadMonthData(year, month, activeSession);
          if (totalSynced > 0) {
            setAutoNotice(t.uploadedNotice(totalSynced));
            setTimeout(() => setAutoNotice(null), 3500);
          }
          return;
        }
      } else if (bgPre.syncedCount > 0 || bgPre.rejectedItems.length > 0) {
        await reloadLocalCache();
        await loadMonthData(year, month, activeSession);
        if (bgPre.syncedCount > 0) {
          setAutoNotice(t.uploadedNotice(bgPre.syncedCount));
          setTimeout(() => setAutoNotice(null), 3500);
        }
        return;
      }

      // Lightweight CacheService check (zero Sheet open unless bookings_ver changed)
      let verRes = await fetchBookingsVersion(activeSession.token);
      if (verRes.expired) {
        const refreshed = await trySilentRelogin(activeSession.role);
        if (refreshed) {
          activeSession = refreshed;
          verRes = await fetchBookingsVersion(refreshed.token);
        }
      }
      if (verRes.expired) {
        await saveSession(null);
        setSession(null);
        setActiveView('login');
        setLoginNotice(t.sessionExpired);
        return;
      }
      if (verRes.networkError) return;

      if (verRes.unsupported) {
        // Fallback for deployments before getVersion is added to Code.gs
        const nowMs = Date.now();
        if (nowMs - lastFallbackSyncAtRef.current >= 30000) {
          lastFallbackSyncAtRef.current = nowMs;
          await loadMonthData(year, month, activeSession);
        }
        return;
      }

      if (verRes.ok && verRes.version !== undefined) {
        if (lastSeenVersionRef.current !== null && verRes.version === lastSeenVersionRef.current) {
          return;
        }
        const loaded = await loadMonthData(year, month, activeSession);
        if (loaded) {
          lastSeenVersionRef.current = verRes.version;
        }
      }
    } finally {
      syncInFlightRef.current = false;
    }
  }, [loadMonthData, month, reloadLocalCache, session, t, trySilentRelogin, year]);

  // Auto-upload & fast 4.5s live version check whenever online and app is visible
  useEffect(() => {
    if (!isOnline || !session) return;

    void runSilentAutoSync();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runSilentAutoSync();
      }
    }, 4500);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void runSilentAutoSync();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [isOnline, session, runSilentAutoSync]);

  // Check quietly for newer Android APK releases when online & logged in inside native APK
  useEffect(() => {
    if (!isOnline || !session || activeView === 'login' || !isAndroidApkRuntime()) {
      return;
    }

    let cancelled = false;
    let lastCheckedAt = 0;

    const runCheck = async (force = false) => {
      const nowMs = Date.now();
      if (!force && nowMs - lastCheckedAt < 30 * 60 * 1000) return;
      lastCheckedAt = nowMs;
      const update = await checkForAndroidApkUpdate();
      if (!cancelled) {
        setApkUpdate(update);
      }
    };

    void runCheck(true);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void runCheck(false);
      }
    };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [activeView, isOnline, session]);

  const handleLogout = async () => {
    lastSeenVersionRef.current = null;
    await saveSession(null);
    await saveWorkspaceMeta({demoMode: false});
    setSession(null);
    setEditingBooking(null);
    setPrefillRoom(null);
    setSelectedBooking(null);
    setLoginNotice('');
    setActiveView('login');
  };

  const handleShiftMonth = async (delta: number) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setYear(nextY);
    setMonth(nextM);
    await loadMonthData(nextY, nextM, session);
  };

  const handleGoToday = async () => {
    const t = new Date();
    const ty = t.getFullYear();
    const tm = t.getMonth() + 1;
    setYear(ty);
    setMonth(tm);
    await loadMonthData(ty, tm, session);
  };

  const handleQuickBook = (roomNo: string, dateIso: string) => {
    if (!isStaff) return;
    setEditingBooking(null);
    setPrefillRoom({roomNo, dateIso});
    setActiveView('form');
  };

  const handleStatusAction = async (bookingId: string, actionType: 'checkin' | 'checkout' | 'clean') => {
    const res = await submitRoomStatus(session?.token ?? null, bookingId, actionType);
    if (res.expired && !res.queuedOffline) {
      await handleLogout();
      setLoginNotice(t.sessionExpired);
      return;
    }
    setSelectedBooking(null);
    await reloadLocalCache();
    if (!res.queuedOffline) {
      await loadMonthData(year, month, session);
    }
    setAutoNotice(res.message);
    setTimeout(() => setAutoNotice(null), 3500);
  };

  const handleCancelAction = async (bookingId: string, whole: boolean) => {
    const res = await submitCancelBooking(session?.token ?? null, bookingId, whole);
    if (res.expired && !res.queuedOffline) {
      await handleLogout();
      setLoginNotice(t.sessionExpired);
      return;
    }
    setSelectedBooking(null);
    await reloadLocalCache();
    if (!res.queuedOffline) {
      await loadMonthData(year, month, session);
    }
    setAutoNotice(res.message);
    setTimeout(() => setAutoNotice(null), 3500);
  };

  return (
    <div
      className={
        isCalendarViewport
          ? 'flex h-dvh flex-col overflow-hidden bg-[#F2F1EE] text-[#2B2B2B]'
          : 'min-h-screen bg-[#F2F1EE] pb-20 text-[#2B2B2B] md:pb-8'
      }
    >
      {/* Harmony Haven Header matching Apps Script (#3A3A3A + #B08D57 gold bottom line) */}
      <header className="pt-safe sticky top-0 z-30 shrink-0 border-b-[3px] border-[#B08D57] bg-[#3A3A3A] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-4 sm:px-6 [@media(max-height:520px)]:py-1.5">
          <button
            type="button"
            onClick={() => setActiveView(session ? 'calendar' : 'login')}
            className="flex items-center gap-2.5 text-left shrink-0 sm:gap-3"
          >
            <img
              src={LOGO_SRC}
              alt="Harmony Haven"
              className="h-9 w-9 rounded-full border border-[#B08D57]/60 object-cover shrink-0 sm:h-11 sm:w-11"
            />
            <div>
              <div className="font-display text-sm leading-tight font-normal tracking-[0.14em] text-white sm:text-lg sm:tracking-[0.2em] whitespace-nowrap">
                HARMONY HAVEN
              </div>
              <div className="text-[10px] tracking-[0.16em] text-white/75 uppercase sm:text-[11px] sm:tracking-[0.22em]">
                {t.brandSubtitle}
              </div>
            </div>
          </button>

          {session && (
            <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => setActiveView('calendar')}
                className={`border-b-2 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  activeView === 'calendar'
                    ? 'border-[#B08D57] text-white'
                    : 'border-transparent text-white/70 hover:text-white'
                }`}
              >
                {t.navCalendar}
              </button>
              {isStaff && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBooking(null);
                    setPrefillRoom(null);
                    setActiveView('form');
                  }}
                  className={`border-b-2 py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    activeView === 'form'
                      ? 'border-[#B08D57] text-white'
                      : 'border-transparent text-white/70 hover:text-white'
                  }`}
                >
                  {t.navNewBooking}
                </button>
              )}
            </nav>
          )}

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex overflow-hidden rounded-lg border border-white/30 bg-[#2E2E2E]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[34px] px-2 text-[11px] font-bold transition-colors sm:px-2.5 sm:text-xs ${
                  lang === 'en' ? 'bg-[#B08D57] text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('my')}
                className={`min-h-[34px] px-2 text-[11px] font-bold transition-colors sm:px-2.5 sm:text-xs whitespace-nowrap ${
                  lang === 'my' ? 'bg-[#B08D57] text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                မြန်မာ
              </button>
            </div>
            {session && (
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-white/30 bg-[#2E2E2E] text-white/90 transition-colors hover:border-[#B08D57] hover:text-white sm:h-[38px] sm:w-[38px]"
                aria-label={t.helpAriaLabel}
                title={t.helpTitle}
              >
                <HelpCircle className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
              </button>
            )}
            {session && activeView !== 'login' && <PWAInstallButton />}
            {session && (
              <div className="text-right text-xs leading-snug text-[#E8E6E1]">
                <div className="hidden sm:block font-medium">
                  {isStaff ? session.name : t.viewOnly}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[36px] items-center rounded-md border border-white/55 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap sm:px-3"
                >
                  {t.logout}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Quiet automatic status bar only when offline or uploading */}
      {(!isOnline || pendingCount > 0 || autoNotice) && (
        <div className="shrink-0 border-b border-[#DAD8D3] bg-[#F7F1E6] px-4 py-2 text-xs font-medium text-[#58585C]">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2">
            {!isOnline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#B08D57]" aria-hidden="true" />
                <span>{t.offlineBanner}</span>
              </>
            ) : autoNotice ? (
              <span>{autoNotice}</span>
            ) : (
              <span>{t.uploadingBanner(pendingCount)}</span>
            )}
          </div>
        </div>
      )}

      {/* Dismissible Android APK update banner (after login, only inside native APK when newer build exists) */}
      {session &&
        activeView !== 'login' &&
        apkUpdate &&
        apkUpdateKey &&
        dismissedApkUpdateKey !== apkUpdateKey && (
          <AndroidUpdateBanner
            update={apkUpdate}
            onDismiss={() => setDismissedApkUpdateKey(apkUpdateKey)}
          />
        )}

      {/* Conflict / rejection alert when an offline change cannot upload (e.g. room booked online by another staff) */}
      {syncWarnings.length > 0 && (
        <div className="shrink-0 border-b border-[#E5B8B5] bg-[#FCEBE9] px-4 py-2.5 text-xs text-[#7A2018]">
          <div className="mx-auto flex max-w-[1440px] items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B3261E]" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-bold">{t.syncConflictTitle}</div>
                {syncWarnings.map((w, idx) => (
                  <div key={`${w.summary}-${idx}`}>
                    <span className="font-semibold">{w.summary}</span> — {w.reason}
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSyncWarnings([])}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#7A2018] hover:bg-[#F5D6D3]"
              aria-label="Dismiss sync warning"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={isCalendarViewport ? 'flex min-h-0 flex-1 flex-col' : ''}>
        {booting ? (
          <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-[#6F6A60]">
            {t.loadingApp}
          </div>
        ) : activeView === 'login' ? (
          <LoginView
            isOnline={isOnline}
            hasCachedOfflineData={rooms.length > 0}
            cachedSession={session}
            initialMessage={loginNotice}
            onAuthenticated={(s) => void enterWorkspace(s)}
            onResumeOfflineSession={() => {
              if (session) setActiveView('calendar');
            }}
            onOpenSetup={() => setSetupOpen(true)}
          />
        ) : activeView === 'calendar' ? (
          <CalendarGrid
            year={year}
            month={month}
            rooms={rooms}
            bookings={bookings}
            showDeposit={showDeposit}
            isStaff={Boolean(isStaff)}
            onShiftMonth={handleShiftMonth}
            onGoToday={handleGoToday}
            onSelectBooking={setSelectedBooking}
            onQuickBook={handleQuickBook}
            onOpenSetup={() => setSetupOpen(true)}
          />
        ) : (
          <BookingForm
            token={session?.token ?? null}
            rooms={rooms}
            types={types}
            editingBooking={editingBooking}
            prefillRoom={prefillRoom}
            onSaved={async (targetY, targetM, msg, queuedOffline) => {
              setEditingBooking(null);
              setPrefillRoom(null);
              setYear(targetY);
              setMonth(targetM);
              await reloadLocalCache();
              setActiveView('calendar');
              setAutoNotice(msg);
              setTimeout(() => setAutoNotice(null), 3500);
              if (!queuedOffline && navigator.onLine) {
                void loadMonthData(targetY, targetM, session);
              }
            }}
            onCancel={() => {
              setEditingBooking(null);
              setPrefillRoom(null);
              setActiveView('calendar');
            }}
            onExpired={handleLogout}
          />
        )}
      </main>

      {/* Simple 2-Tab Mobile Bottom Bar matching Apps Script */}
      {session && (
        <nav
          className={`${
            isCalendarViewport ? 'shrink-0' : 'fixed right-0 bottom-0 left-0 z-40'
          } flex border-t-2 border-[#DAD8D3] bg-white md:hidden pb-safe`}
          aria-label="Mobile navigation"
        >
          <button
            type="button"
            onClick={() => setActiveView('calendar')}
            className={`flex flex-1 flex-col items-center justify-center border-t-[3px] py-2 text-sm font-bold [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-xs ${
              activeView === 'calendar'
                ? 'border-[#B08D57] bg-[#F2F1EE] text-[#3A3A3A]'
                : 'border-transparent bg-white text-[#8A8A8A]'
            }`}
          >
            <CalendarDays className="mb-0.5 h-5 w-5 [@media(max-height:520px)]:h-4 [@media(max-height:520px)]:w-4" aria-hidden="true" />
            <span>{t.navCalendar}</span>
          </button>

          {isStaff && (
            <button
              type="button"
              onClick={() => {
                setEditingBooking(null);
                setPrefillRoom(null);
                setActiveView('form');
              }}
              className={`flex flex-1 flex-col items-center justify-center border-t-[3px] py-2 text-sm font-bold [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-xs ${
                activeView === 'form'
                  ? 'border-[#B08D57] bg-[#F2F1EE] text-[#3A3A3A]'
                  : 'border-transparent bg-white text-[#8A8A8A]'
              }`}
            >
              <PlusCircle className="mb-0.5 h-5 w-5 [@media(max-height:520px)]:h-4 [@media(max-height:520px)]:w-4" aria-hidden="true" />
              <span>{t.navNewBooking}</span>
            </button>
          )}
        </nav>
      )}

      {/* Booking Detail Modal */}
      <BookingModal
        booking={selectedBooking}
        isStaff={Boolean(isStaff)}
        canStatus={canStatus}
        showDeposit={showDeposit}
        onClose={() => setSelectedBooking(null)}
        onEdit={(b) => {
          setSelectedBooking(null);
          setEditingBooking(b);
          setPrefillRoom(null);
          setActiveView('form');
        }}
        onStatusAction={handleStatusAction}
        onCancelAction={handleCancelAction}
      />

      {/* One-time Apps Script Connection Modal */}
      <ConnectionSetupModal
        open={setupOpen}
        scriptUrl={scriptUrl}
        onClose={() => setSetupOpen(false)}
        onScriptUrlSaved={(next) => setScriptUrl(next)}
      />

      {/* Compact Bilingual Quick Guide & FAQ */}
      <QuickHelpModal
        open={helpOpen}
        isStaff={Boolean(isStaff)}
        onClose={handleCloseHelp}
      />
    </div>
  );
}
