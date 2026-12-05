import React, {useEffect, useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight, X} from 'lucide-react';
import {
  addDaysIso,
  DAYS_SHORT,
  formatIsoDate,
  isoToDmy,
  MONTHS,
  nightsBetween,
  todayIso,
} from '../lib/dateUtils';
import {useLanguage} from '../lib/i18n';

interface DatePickerModalProps {
  open: boolean;
  initialMode: 'in' | 'out';
  checkInIso: string;
  checkOutIso: string;
  minCheckInIso?: string;
  onChangeDates: (nextCiIso: string, nextCoIso: string) => void;
  onClose: () => void;
}

export const DatePickerModal: React.FC<DatePickerModalProps> = ({
  open,
  initialMode,
  checkInIso,
  checkOutIso,
  minCheckInIso,
  onChangeDates,
  onClose,
}) => {
  const {t} = useLanguage();
  const today = todayIso();

  const [mode, setMode] = useState<'in' | 'out'>(initialMode);
  const [viewYear, setViewYear] = useState<number>(() => Number(today.slice(0, 4)));
  const [viewMonth, setViewMonth] = useState<number>(() => Number(today.slice(5, 7)));

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    const anchor = (initialMode === 'out' ? checkOutIso || checkInIso : checkInIso || checkOutIso) || today;
    setViewYear(Number(anchor.slice(0, 4)));
    setViewMonth(Number(anchor.slice(5, 7)));
  }, [open, initialMode, checkInIso, checkOutIso, today]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{day: number | null; iso: string}> = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({day: null, iso: `empty-start-${i}`});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({day: d, iso: formatIsoDate(viewYear, viewMonth, d)});
    }
    while (cells.length % 7 !== 0) {
      cells.push({day: null, iso: `empty-end-${cells.length}`});
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
  };

  const jumpToToday = () => {
    setViewYear(Number(today.slice(0, 4)));
    setViewMonth(Number(today.slice(5, 7)));
  };

  const handleDayClick = (clickedIso: string) => {
    if (mode === 'in') {
      if (minCheckInIso && clickedIso < minCheckInIso) return;
      const nextCi = clickedIso;
      const nextCo = !checkOutIso || checkOutIso <= nextCi ? addDaysIso(nextCi, 1) : checkOutIso;
      onChangeDates(nextCi, nextCo);
      setMode('out');
    } else {
      if (checkInIso && clickedIso <= checkInIso) return;
      const nextCi = checkInIso || addDaysIso(clickedIso, -1);
      onChangeDates(nextCi, clickedIso);
      onClose();
    }
  };

  const nights = checkInIso && checkOutIso ? nightsBetween(checkInIso, checkOutIso) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.pickerTitle}
    >
      <div
        className="w-full max-w-[390px] rounded-t-2xl border-t-4 border-[#B08D57] bg-white p-4 shadow-2xl sm:rounded-2xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">{t.pickerTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#777777] hover:bg-[#F2F1EE]"
            aria-label={t.closeBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Two-step Check-in / Check-out selector tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('in');
              if (checkInIso) {
                setViewYear(Number(checkInIso.slice(0, 4)));
                setViewMonth(Number(checkInIso.slice(5, 7)));
              }
            }}
            className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
              mode === 'in'
                ? 'border-[#3A3A3A] bg-[#3A3A3A] text-white'
                : 'border-[#E4E1DA] bg-[#FBFAF8] text-[#3A3A3A] hover:border-[#B08D57]'
            }`}
          >
            <div className={`text-[11px] font-semibold ${mode === 'in' ? 'text-white/75' : 'text-[#777777]'}`}>
              {t.checkInLabel.replace(' *', '')}
            </div>
            <div className="font-mono-tabular mt-0.5 text-sm font-bold">
              {checkInIso ? isoToDmy(checkInIso) : '--/--/----'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('out');
              const target = checkOutIso || checkInIso;
              if (target) {
                setViewYear(Number(target.slice(0, 4)));
                setViewMonth(Number(target.slice(5, 7)));
              }
            }}
            className={`rounded-xl border-2 px-3 py-2 text-left transition-colors ${
              mode === 'out'
                ? 'border-[#4C7A56] bg-[#4C7A56] text-white'
                : 'border-[#E4E1DA] bg-[#FBFAF8] text-[#3A3A3A] hover:border-[#B08D57]'
            }`}
          >
            <div className={`text-[11px] font-semibold ${mode === 'out' ? 'text-white/80' : 'text-[#777777]'}`}>
              {t.checkOutLabel.replace(' *', '')}
            </div>
            <div className="font-mono-tabular mt-0.5 text-sm font-bold">
              {checkOutIso ? isoToDmy(checkOutIso) : '--/--/----'}
            </div>
          </button>
        </div>

        <p className="mt-2 text-center text-xs font-medium text-[#6F6A60]">
          {mode === 'in' ? t.pickerTapCheckInHint : t.pickerTapCheckOutHint}
        </p>

        {/* Month Navigation */}
        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3A3A3A] text-white hover:bg-[#58585C]"
            aria-label={t.prevMonthAria}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="font-display flex-1 text-center text-base font-bold text-[#3A3A3A]">
            {MONTHS[viewMonth - 1]} {viewYear}
          </div>

          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3A3A3A] text-white hover:bg-[#58585C]"
            aria-label={t.nextMonthAria}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={jumpToToday}
            className="h-10 rounded-xl border border-[#C9C6BF] bg-white px-2.5 text-xs font-bold text-[#3A3A3A] hover:bg-[#F2F1EE]"
          >
            {t.todayBtn}
          </button>
        </div>

        {/* Day of Week Header */}
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#777777]">
          {DAYS_SHORT.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell) => {
            if (cell.day === null) {
              return <div key={cell.iso} className="h-10" />;
            }

            const isCheckIn = cell.iso === checkInIso;
            const isCheckOut = cell.iso === checkOutIso;
            const isInBetween = Boolean(
              checkInIso && checkOutIso && cell.iso > checkInIso && cell.iso < checkOutIso,
            );
            const isToday = cell.iso === today;
            const disabled =
              (mode === 'out' && Boolean(checkInIso && cell.iso <= checkInIso)) ||
              (mode === 'in' && Boolean(minCheckInIso && cell.iso < minCheckInIso));

            let cellClass =
              'border border-transparent bg-white text-[#222222] hover:bg-[#F2F1EE] active:bg-[#E4E1DA]';
            if (disabled) {
              cellClass = 'border border-transparent bg-white text-[#C8C5BE] cursor-not-allowed';
            } else if (isCheckIn) {
              cellClass = 'border-2 border-[#B08D57] bg-[#3A3A3A] text-white font-bold';
            } else if (isCheckOut) {
              cellClass = 'border-2 border-[#4C7A56] bg-[#4C7A56] text-white font-bold';
            } else if (isInBetween) {
              cellClass = 'border border-[#E8DEC8] bg-[#F7F1E6] text-[#3A3A3A] font-semibold';
            } else if (isToday) {
              cellClass = 'border-2 border-[#B08D57] bg-white text-[#3A3A3A] font-bold hover:bg-[#F7F1E6]';
            }

            return (
              <button
                key={cell.iso}
                type="button"
                disabled={disabled}
                onClick={() => handleDayClick(cell.iso)}
                className={`font-mono-tabular flex h-10 w-full items-center justify-center rounded-lg text-sm transition-colors ${cellClass}`}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#ECE9E2] pt-3">
          <div className="text-sm font-bold text-[#3A3A3A]">
            {nights > 0 ? t.nightsLabel(nights) : ''}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-[#3A3A3A] px-5 py-2 text-sm font-bold text-white hover:bg-[#58585C]"
          >
            {t.pickerDoneBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
