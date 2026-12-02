import React, {useMemo, useState} from 'react';
import {Download, Share2, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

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
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [apkStarted, setApkStarted] = useState(false);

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
    // On Android phones, start downloading the real .apk automatically when clicked
    if (isAndroidBrowser && apkUrl) {
      triggerApkDownload();
      setShowGuide(true);
      return;
    }
    if (isInstallable && !apkUrl) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#B08D57] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#9C7A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B08D57] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border-t-4 border-[#B08D57] bg-white p-6 text-[#2B2B2B] shadow-xl"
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
                  <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">Install Harmony Haven</h3>
                  <p className="text-xs text-[#6F6A60]">Android APK &amp; offline phone app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#6F6A60] hover:bg-[#F2F1EE]"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {apkStarted && apkUrl && (
              <div className="mt-4 rounded-xl bg-[#E6EBE1] p-3 text-xs font-semibold text-[#3A5A40]">
                Downloading <strong>HarmonyHaven-Android.apk</strong> to your phone. When it finishes, tap{' '}
                <strong>Open</strong> → <strong>Install</strong>.
              </div>
            )}

            {apkUrl && (
              <div className="mt-4 space-y-2">
                <a
                  href={apkUrl}
                  download="HarmonyHaven-Android.apk"
                  onClick={() => setApkStarted(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#B08D57] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#9C7A46]"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{apkStarted ? 'Download Android App (.apk) Again' : 'Download Android App (.apk)'}</span>
                </a>
                <p className="text-center text-[11px] text-[#6F6A60]">
                  Direct Android installer — works offline &amp; auto-syncs with your Google Sheet
                </p>
              </div>
            )}

            {isInstallable && (
              <button
                type="button"
                onClick={() => void install()}
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#3A3A3A] bg-white px-4 py-2 text-sm font-bold text-[#3A3A3A] hover:bg-[#F2F1EE]"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>Quick Install via Browser</span>
              </button>
            )}

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 rounded-xl bg-[#F7F6F3] p-3.5 text-xs text-[#3A3A3A]">
                <li className="font-bold text-[#58585C]">On iPhone / iPad (Safari):</li>
                <li className="flex items-start gap-2">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">1.</span>
                  <span>
                    Tap the <Share2 className="mx-1 inline h-3.5 w-3.5 text-[#B08D57]" /> <strong>Share</strong> button,
                    then tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              !apkUrl && (
                <ol className="mt-4 space-y-2.5 text-sm text-[#3A3A3A]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-tabular font-semibold text-[#B08D57]">1.</span>
                    <span>Open your live GitHub Pages link in Chrome on Android.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono-tabular font-semibold text-[#B08D57]">2.</span>
                    <span>
                      Tap <strong>Install App</strong> at the top right to download{' '}
                      <strong>HarmonyHaven-Android.apk</strong> automatically.
                    </span>
                  </li>
                </ol>
              )
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#ECEAE5] px-4 py-2 text-sm font-semibold text-[#3A3A3A] hover:bg-[#DFDDD7]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
