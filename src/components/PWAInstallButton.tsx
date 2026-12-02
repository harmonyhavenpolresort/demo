import React, {useMemo, useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useLanguage} from '../lib/i18n';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/381344399_1540358480125451_7537977875854717562_n_f34288cd.jpg`;

function resolveAndroidApkUrl(): string | null {
  const envUrl = import.meta.env.VITE_ANDROID_APK_URL as string | undefined;
  if (envUrl && envUrl.startsWith('https://')) {
    return envUrl;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith('.github.io')) {
      const owner = host.split('.')[0];
      const repo = window.location.pathname.split('/').filter(Boolean)[0];
      if (owner && repo) {
        return `https://github.com/${owner}/${repo}/releases/download/latest-apk/HarmonyHaven-Android.apk`;
      }
    }
  }
  return null;
}

export const PWAInstallButton: React.FC = () => {
  const {t} = useLanguage();
  const {isInstallable, isInstalled, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [apkStarted, setApkStarted] = useState(false);
  const [previewApkNote, setPreviewApkNote] = useState(false);
  const [browserTip, setBrowserTip] = useState(false);

  const apkUrl = useMemo(() => resolveAndroidApkUrl(), []);
  const isAndroidBrowser = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /android/i.test(navigator.userAgent);
  }, []);

  if (isInstalled) {
    return null;
  }

  const triggerApkDownload = () => {
    if (!apkUrl) return;
    const link = document.createElement('a');
    link.href = apkUrl;
    link.download = 'HarmonyHaven-Android.apk';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setApkStarted(true);
  };

  const handleClick = async () => {
    setApkStarted(false);
    setPreviewApkNote(false);
    setBrowserTip(false);
    // Keep Android auto-APK download behavior unchanged
    if (isAndroidBrowser && apkUrl) {
      triggerApkDownload();
      setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  const handleQuickBrowserInstall = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setBrowserTip(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#B08D57] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#9C7A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B08D57] whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-3.5"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.installBtn}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-auto rounded-2xl border-t-4 border-[#B08D57] bg-white p-6 text-[#2B2B2B] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={LOGO_SRC}
                  alt="Harmony Haven"
                  className="h-11 w-11 rounded-full border border-[#DAD8D3] object-cover shrink-0"
                />
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">{t.installTitle}</h3>
                  <p className="text-xs text-[#6F6A60]">{t.installSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#6F6A60] hover:bg-[#F2F1EE]"
                aria-label={t.closeBtn}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {apkStarted && apkUrl && (
              <div className="mt-4 rounded-xl bg-[#E6EBE1] p-3 text-xs font-semibold text-[#3A5A40]">
                {t.apkDownloadNoteBefore} <strong>HarmonyHaven-Android.apk</strong> {t.apkDownloadNoteAfter}{' '}
                <strong>{t.apkOpenInstall}</strong>.
              </div>
            )}

            <div className="mt-4 space-y-2">
              {apkUrl ? (
                <a
                  href={apkUrl}
                  download="HarmonyHaven-Android.apk"
                  onClick={() => setApkStarted(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#B08D57] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#9C7A46]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{apkStarted ? t.downloadApkAgainBtn : t.downloadApkBtn}</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setPreviewApkNote(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#B08D57] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#9C7A46]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t.downloadApkBtn}</span>
                </button>
              )}
              <p className="text-center text-[11px] text-[#6F6A60]">{t.apkDirectNote}</p>
              {previewApkNote && (
                <p className="rounded-lg bg-[#F7F1E6] px-3 py-2 text-center text-xs font-medium text-[#7A6A45]">
                  {t.apkPreviewTip}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleQuickBrowserInstall()}
              className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#3A3A3A] bg-white px-4 py-2 text-sm font-bold text-[#3A3A3A] hover:bg-[#F2F1EE]"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>{t.quickBrowserInstallBtn}</span>
            </button>
            {browserTip && (
              <p className="mt-2 rounded-lg bg-[#F7F1E6] px-3 py-2 text-center text-xs font-medium text-[#7A6A45]">
                {t.browserInstallTip}
              </p>
            )}

            <p className="mt-4 text-center text-xs leading-relaxed text-[#58585C]">
              <strong>{t.iosTipPrefix}</strong> {t.iosTipTap}{' '}
              <Share className="mx-0.5 inline h-3.5 w-3.5 text-[#B08D57]" aria-hidden="true" />{' '}
              <strong>{t.iosTipShare}</strong> {t.iosTipThen} <strong>{t.iosTipAddHome}</strong>.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#ECEAE5] px-4 py-2 text-sm font-semibold text-[#3A3A3A] hover:bg-[#DFDDD7]"
            >
              {t.closeBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
