import React, {useState} from 'react';
import {Download, Share2, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/381344399_1540358480125451_7537977875854717562_n_f34288cd.jpg`;

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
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
                  <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">
                    Install Harmony Haven on {isIOS ? 'iPhone / iPad' : 'Android'}
                  </h3>
                  <p className="text-xs text-[#6F6A60]">Works like a native app &amp; saves changes offline</p>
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

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#3A3A3A]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">1.</span>
                  <span>
                    Tap the <Share2 className="mx-1 inline h-4 w-4 text-[#B08D57]" /> <strong>Share</strong> button in
                    Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#3A3A3A]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">1.</span>
                  <span>Open this app link in Chrome on your Android phone.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">2.</span>
                  <span>
                    Tap the Chrome menu <strong>⋮</strong> and choose <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular font-semibold text-[#B08D57]">3.</span>
                  <span>
                    Use it anywhere—even with no internet. All bookings upload automatically when signal comes back.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#3A3A3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#58585C]"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>Got it</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
