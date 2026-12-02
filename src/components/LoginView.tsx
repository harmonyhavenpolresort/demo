import React, {useEffect, useState} from 'react';
import {Eye, EyeOff, KeyRound, Lock, WifiOff} from 'lucide-react';
import {callAppsScriptBridge} from '../lib/appscriptClient';
import {loadSavedLogin, saveLoginCredentials} from '../lib/offlineDb';
import {useLanguage} from '../lib/i18n';
import type {SessionInfo} from '../types/booking';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/381344399_1540358480125451_7537977875854717562_n_f34288cd.jpg`;

interface LoginViewProps {
  isOnline: boolean;
  hasCachedOfflineData: boolean;
  cachedSession: SessionInfo | null;
  onAuthenticated: (session: SessionInfo) => void;
  onResumeOfflineSession: () => void;
  onOpenSetup: () => void;
  initialMessage?: string;
}

export const LoginView: React.FC<LoginViewProps> = ({
  isOnline,
  hasCachedOfflineData,
  cachedSession,
  onAuthenticated,
  onResumeOfflineSession,
  onOpenSetup,
  initialMessage = '',
}) => {
  const {t} = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [loadingViewer, setLoadingViewer] = useState(false);
  const [staffMessage, setStaffMessage] = useState(initialMessage);
  const [viewerMessage, setViewerMessage] = useState('');
  const [bridgeMissingHint, setBridgeMissingHint] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSavedLogin();
      if (cancelled || !saved) return;
      setUsername((prev) => prev || saved.username);
      setPassword((prev) => prev || saved.password);
      setRememberMe(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loadingStaff) return;
    if (!username.trim() || !password) {
      setStaffMessage(t.errEnterUserPass);
      return;
    }
    if (!isOnline) {
      setStaffMessage(t.errFirstSignInOnline);
      return;
    }

    setLoadingStaff(true);
    setStaffMessage('');
    setBridgeMissingHint(false);

    try {
      const res = await callAppsScriptBridge('login', null, {
        username: username.trim(),
        password,
      });
      if (res.bridgeMissing) {
        setBridgeMissingHint(true);
        setStaffMessage(t.errBridgeNeeded);
        return;
      }
      if (res.ok && typeof res.token === 'string') {
        await saveLoginCredentials(rememberMe ? {username: username.trim(), password} : null);
        onAuthenticated({
          token: res.token,
          role: 'staff',
          name: String(res.name || username.trim()),
          username: username.trim(),
          cachedAt: Date.now(),
        });
      } else {
        setStaffMessage(String(res.message || t.errSignInFailed));
      }
    } catch (err) {
      setStaffMessage(err instanceof Error ? err.message : t.errReachAppsScript);
    } finally {
      setLoadingStaff(false);
    }
  };

  const handleViewerLogin = async (codeValue?: string) => {
    const code = (codeValue ?? passcode).trim();
    if (loadingViewer) return;
    if (!/^\d{6}$/.test(code)) {
      setViewerMessage(t.errEnterPasscode);
      return;
    }
    if (!isOnline) {
      setViewerMessage(t.errPasscodeOnline);
      return;
    }

    setLoadingViewer(true);
    setViewerMessage('');
    setBridgeMissingHint(false);

    try {
      const res = await callAppsScriptBridge('viewerLogin', null, {code});
      if (res.bridgeMissing) {
        setBridgeMissingHint(true);
        setViewerMessage(t.errBridgeNeeded);
        return;
      }
      if (res.ok && typeof res.token === 'string') {
        setPasscode('');
        onAuthenticated({
          token: res.token,
          role: 'viewer',
          name: 'Viewer',
          cachedAt: Date.now(),
        });
      } else {
        setViewerMessage(String(res.message || t.errWrongPasscode));
      }
    } catch (err) {
      setViewerMessage(err instanceof Error ? err.message : t.errReachAppsScript);
    } finally {
      setLoadingViewer(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[460px] px-4 py-6 sm:py-10">
      <div className="rounded-xl border-t-4 border-[#B08D57] bg-white p-6 shadow-md sm:p-8">
        <div className="text-center">
          <img
            src={LOGO_SRC}
            alt="Harmony Haven"
            className="mx-auto h-24 w-24 rounded-full border-2 border-[#B08D57]/40 object-cover shadow-xs"
          />
          <h1 className="font-display mt-3 text-2xl font-semibold tracking-wide text-[#3A3A3A]">
            Harmony Haven
          </h1>
          <p className="mt-1 text-sm text-[#777777]">{t.loginTagline}</p>
        </div>

        {!isOnline && cachedSession && hasCachedOfflineData && (
          <div className="mt-5 rounded-xl border border-[#B08D57] bg-[#F7F1E6] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#3A3A3A]">
              <WifiOff className="h-4 w-4 shrink-0 text-[#B08D57]" aria-hidden="true" />
              <span>{t.offlineModeReady}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#58585C]">
              {t.offlineResumeDesc(cachedSession.name || 'Staff')}
            </p>
            <button
              type="button"
              onClick={onResumeOfflineSession}
              className="mt-3 min-h-[44px] w-full rounded-xl bg-[#3A3A3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#58585C]"
            >
              {t.openCalendarOffline}
            </button>
          </div>
        )}

        <form onSubmit={handleStaffLogin} className="mt-5 space-y-4">
          <div>
            <label htmlFor="staff-user" className="block text-sm font-bold text-[#3A3A3A]">
              {t.username}
            </label>
            <input
              id="staff-user"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t.staffUsernamePlaceholder}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="staff-pass" className="block text-sm font-bold text-[#3A3A3A]">
              {t.password}
            </label>
            <div className="relative mt-1.5">
              <input
                id="staff-pass"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                className="min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white pr-11 pl-3.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="absolute top-0 right-0 flex h-[46px] w-[46px] items-center justify-center text-[#58585C] hover:text-[#3A3A3A]"
                aria-label={showPw ? t.hidePassword : t.showPassword}
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => {
                const checked = e.target.checked;
                setRememberMe(checked);
                if (!checked) {
                  void saveLoginCredentials(null);
                }
              }}
              className="h-4 w-4 rounded border-[#D3D0C9] accent-[#B08D57]"
            />
            <span className="text-sm font-medium text-[#3A3A3A]">{t.rememberMeLabel}</span>
          </label>

          <button
            type="submit"
            disabled={loadingStaff}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#3A3A3A] px-4 py-3 text-base font-bold tracking-wide text-white transition-colors hover:bg-[#58585C] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{loadingStaff ? t.signingIn : t.signIn}</span>
          </button>

          {staffMessage && (
            <div className="rounded-xl bg-[#FCEBE9] px-3.5 py-2.5 text-center text-sm font-semibold text-[#B5483C]">
              {staffMessage}
            </div>
          )}

          {bridgeMissingHint && (
            <button
              type="button"
              onClick={onOpenSetup}
              className="min-h-[44px] w-full rounded-xl border-2 border-[#B08D57] bg-[#F7F1E6] px-4 py-2 text-sm font-bold text-[#3A3A3A] hover:bg-[#EFE6D4]"
            >
              {t.connectAppsScriptBtn}
            </button>
          )}
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#999999]">
          <div className="h-px flex-1 bg-[#DDD9D2]" />
          <span>{t.orDivider}</span>
          <div className="h-px flex-1 bg-[#DDD9D2]" />
        </div>

        <div className="space-y-3">
          <label htmlFor="viewer-code" className="block text-center text-sm font-bold text-[#3A3A3A]">
            {t.viewerPrompt}
          </label>
          <input
            id="viewer-code"
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="off"
            value={passcode}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
              setPasscode(cleaned);
              if (cleaned.length === 6) {
                void handleViewerLogin(cleaned);
              }
            }}
            placeholder={t.sixDigitsPlaceholder}
            className="font-mono-tabular min-h-[48px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 text-center text-xl tracking-[0.4em] text-[#222222] focus:border-[#B08D57] focus:outline-none"
          />
          <button
            type="button"
            disabled={loadingViewer}
            onClick={() => handleViewerLogin()}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#3A3A3A] bg-white px-4 py-2.5 text-base font-bold text-[#3A3A3A] hover:bg-[#ECEAE5] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>{loadingViewer ? t.checkingBtn : t.viewCalendarBtn}</span>
          </button>

          {viewerMessage && (
            <div className="rounded-xl bg-[#FCEBE9] px-3.5 py-2.5 text-center text-sm font-semibold text-[#B5483C]">
              {viewerMessage}
            </div>
          )}
        </div>

        <div className="mt-5 border-t border-[#ECE9E2] pt-3 text-center">
          <button
            type="button"
            onClick={onOpenSetup}
            className="text-xs font-medium text-[#6F6A60] underline-offset-2 hover:text-[#3A3A3A] hover:underline"
          >
            {t.appsScriptSetupLink}
          </button>
        </div>
      </div>
    </div>
  );
};
