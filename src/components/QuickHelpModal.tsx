import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  CloudUpload,
  Eye,
  HelpCircle,
  Lock,
  WifiOff,
  X,
} from 'lucide-react';
import {useLanguage} from '../lib/i18n';

interface QuickHelpModalProps {
  open: boolean;
  isStaff: boolean;
  onClose: () => void;
}

const STAFF_ICONS = [CalendarDays, Calendar, Lock, WifiOff, AlertTriangle];
const VIEWER_ICONS = [CalendarDays, Eye, ClipboardCheck, Lock, WifiOff];

function renderTextWithCloudIcon(text: string): React.ReactNode {
  if (!text.includes('[cloud]')) return text;
  const parts = text.split('[cloud]');
  return (
    <>
      {parts.map((part, idx) => (
        <React.Fragment key={idx}>
          {part}
          {idx < parts.length - 1 && (
            <CloudUpload
              className="mx-0.5 inline h-4 w-4 align-text-bottom text-[#B08D57]"
              aria-label="Cloud upload icon"
            />
          )}
        </React.Fragment>
      ))}
    </>
  );
}

export const QuickHelpModal: React.FC<QuickHelpModalProps> = ({
  open,
  isStaff,
  onClose,
}) => {
  const {lang, setLang, t} = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setOpenIndex(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  const toggleItem = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  const items = isStaff
    ? t.helpItems
    : t.viewerHelpItems.map((item, idx) => ({
        ...item,
        swatches: idx === 0 ? t.viewerSwatchesBasic : [],
      }));

  const icons = isStaff ? STAFF_ICONS : VIEWER_ICONS;
  const subtitle = isStaff ? t.helpSubtitle : t.viewerHelpSubtitle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.helpTitle}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[460px] flex-col rounded-t-2xl border-t-4 border-[#B08D57] bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-[#ECE9E2] px-5 pt-4 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7F1E6] text-[#B08D57]">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">{t.helpTitle}</h3>
              <p className="text-xs text-[#6F6A60]">{subtitle}</p>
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

        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3.5 sm:px-5">
          {items.map((item, idx) => {
            const Icon = icons[idx % icons.length];
            const isOpen = openIndex === idx;
            const isAlert = item.tone === 'alert';
            const isImportant = item.tone === 'important';

            return (
              <div
                key={idx}
                className={`overflow-hidden rounded-xl border transition-colors ${
                  isOpen
                    ? isAlert
                      ? 'border-[#E5B8B5] bg-[#FCEBE9]/45'
                      : isImportant
                        ? 'border-[#B08D57] bg-[#F7F1E6]/45'
                        : 'border-[#B08D57] bg-[#FBFAF8]'
                    : 'border-[#E6E3DC] bg-white hover:bg-[#FBFAF8]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(idx)}
                  aria-expanded={isOpen}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isAlert ? 'bg-[#FCEBE9] text-[#B3261E]' : 'bg-[#F7F1E6] text-[#9C7A46]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-bold leading-snug text-[#3A3A3A]">
                      {item.title}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#777777] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#3A3A3A]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-[#ECE9E2] px-4 py-3 text-[13px] leading-relaxed text-[#444444]">
                    {item.swatches.length > 0 && (
                      <div className="space-y-1.5 pb-1">
                        {item.swatches.map((sw, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2.5">
                            <span
                              className={`h-3.5 w-3.5 shrink-0 rounded-full ${sw.colorClass}`}
                              aria-hidden="true"
                            />
                            <span className="font-medium text-[#2B2B2B]">{sw.label}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <ul className="space-y-1.5">
                      {item.lines.map((line, lIdx) => {
                        const colonIdx = line.indexOf(':');
                        const hasPrefix = colonIdx > 0 && colonIdx < 28;
                        const label = hasPrefix ? line.slice(0, colonIdx) : '';
                        const rest = hasPrefix ? line.slice(colonIdx + 1) : line;

                        return (
                          <li key={lIdx} className="flex items-start gap-2">
                            <span
                              className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                                isAlert ? 'bg-[#B3261E]' : 'bg-[#B08D57]'
                              }`}
                              aria-hidden="true"
                            />
                            <span>
                              {hasPrefix ? (
                                <>
                                  <strong className="font-bold text-[#2B2B2B]">{label}:</strong>
                                  {renderTextWithCloudIcon(rest)}
                                </>
                              ) : (
                                renderTextWithCloudIcon(line)
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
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
