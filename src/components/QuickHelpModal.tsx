import React, {useEffect} from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  HelpCircle,
  Lock,
  WifiOff,
  X,
} from 'lucide-react';
import {useLanguage} from '../lib/i18n';

interface QuickHelpModalProps {
  open: boolean;
  onClose: () => void;
}

const ITEM_ICONS = [CalendarDays, Calendar, Lock, WifiOff, AlertTriangle];

export const QuickHelpModal: React.FC<QuickHelpModalProps> = ({open, onClose}) => {
  const {lang, setLang, t} = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.helpTitle}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[480px] flex-col rounded-t-2xl border-t-4 border-[#B08D57] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#ECE9E2] px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F1E6] text-[#B08D57]">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">{t.helpTitle}</h3>
              <p className="text-xs text-[#6F6A60]">{t.helpSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex overflow-hidden rounded-lg border border-[#D3D0C9] bg-[#F2F1EE]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`min-h-[32px] px-2 text-[11px] font-bold transition-colors ${
                  lang === 'en' ? 'bg-[#B08D57] text-white' : 'text-[#58585C] hover:text-[#3A3A3A]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('my')}
                className={`min-h-[32px] px-2 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  lang === 'my' ? 'bg-[#B08D57] text-white' : 'text-[#58585C] hover:text-[#3A3A3A]'
                }`}
              >
                မြန်မာ
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#777777] hover:bg-[#F2F1EE]"
              aria-label={t.closeBtn}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-3.5">
          {t.helpItems.map((item, idx) => {
            const Icon = ITEM_ICONS[idx % ITEM_ICONS.length];
            const isAlert = idx === 4;
            return (
              <div
                key={idx}
                className={`rounded-xl border p-3 ${
                  isAlert
                    ? 'border-[#E5B8B5] bg-[#FCEBE9]/55'
                    : 'border-[#E6E3DC] bg-[#FBFAF8]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      isAlert ? 'bg-[#FCEBE9] text-[#B3261E]' : 'bg-[#F7F1E6] text-[#9C7A46]'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#3A3A3A]">{item.title}</div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-[#555555]">{item.body}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[#ECE9E2] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-[#3A3A3A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#58585C]"
          >
            {t.helpCloseBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
