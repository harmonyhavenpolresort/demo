import React, {useEffect, useMemo, useRef} from 'react';
import {Check, ChevronLeft, ChevronRight, CloudUpload, DoorOpen, KeyRound, Sparkles, X} from 'lucide-react';
import {DAYS_SHORT, formatIsoDate, MONTHS, todayIso} from '../lib/dateUtils';
import {useLanguage} from '../lib/i18n';
import type {Booking, Room} from '../types/booking';

interface CalendarGridProps {
  year: number;
  month: number;
  rooms: Room[];
  bookings: Booking[];
  showDeposit: boolean;
  isStaff: boolean;
  onShiftMonth: (delta: number) => void;
  onGoToday: () => void;
  onSelectBooking: (booking: Booking) => void;
  onQuickBook: (roomNo: string, dateIso: string) => void;
  onOpenSetup: () => void;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  year,
  month,
  rooms,
  bookings,
  showDeposit,
  isStaff,
  onShiftMonth,
  onGoToday,
  onSelectBooking,
  onQuickBook,
  onOpenSetup,
}) => {
  const {t} = useLanguage();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const today = todayIso();
  const daysInMonth = new Date(year, month, 0).getDate();
  const daysArray = useMemo(() => Array.from({length: daysInMonth}, (_, i) => i + 1), [daysInMonth]);

  const bookingAt = (roomNo: string, dateIso: string): Booking | null => {
    for (const b of bookings) {
      if (b.room === roomNo && b.ci <= dateIso && dateIso < b.co) {
        return b;
      }
    }
    return null;
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const currentMonthPrefix = formatIsoDate(year, month, 1).slice(0, 7);
    if (today.slice(0, 7) === currentMonthPrefix) {
      const dayNum = Number(today.slice(8));
      el.scrollLeft = Math.max(0, (dayNum - 3) * 56);
    } else {
      el.scrollLeft = 0;
    }
  }, [year, month, today]);

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col px-3 py-2.5 sm:px-6 sm:py-4 [@media(max-height:520px)]:py-1.5">
      {/* Simple Month Navigation Bar matching Apps Script */}
      <div className="mb-2 flex shrink-0 items-center gap-2 [@media(max-height:520px)]:mb-1">
        <button
          type="button"
          onClick={() => onShiftMonth(-1)}
          className="flex h-[46px] min-w-[52px] items-center justify-center rounded-xl bg-[#3A3A3A] text-white transition-colors hover:bg-[#58585C] active:bg-[#58585C] [@media(max-height:520px)]:h-[36px] [@media(max-height:520px)]:min-w-[44px]"
          aria-label={t.prevMonthAria}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <h2 className="font-display flex-1 text-center text-xl font-bold text-[#3A3A3A] sm:text-2xl [@media(max-height:520px)]:text-base">
          {MONTHS[month - 1]} {year}
        </h2>

        <button
          type="button"
          onClick={() => onShiftMonth(1)}
          className="flex h-[46px] min-w-[52px] items-center justify-center rounded-xl bg-[#3A3A3A] text-white transition-colors hover:bg-[#58585C] active:bg-[#58585C] [@media(max-height:520px)]:h-[36px] [@media(max-height:520px)]:min-w-[44px]"
          aria-label={t.nextMonthAria}
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onGoToday}
          className="h-[46px] min-w-[72px] shrink-0 rounded-xl border-2 border-[#3A3A3A] bg-white px-3 text-sm font-bold text-[#3A3A3A] transition-colors hover:bg-[#ECEAE5] whitespace-nowrap [@media(max-height:520px)]:h-[36px] [@media(max-height:520px)]:min-w-[60px] [@media(max-height:520px)]:text-xs"
        >
          {t.todayBtn}
        </button>
      </div>

      {/* Exact Legend matching Apps Script */}
      <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-[#58585C] [@media(max-height:520px)]:mb-1 [@media(max-height:520px)]:gap-x-2.5 [@media(max-height:520px)]:text-[11px]">
        {isStaff && showDeposit ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#B5483C]" />
              <span>{t.legendDepositUnpaid}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#4C7A56]" />
              <span>{t.legendDepositPaid}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyRound className="h-3.5 w-3.5 text-[#2F6690]" aria-hidden="true" />
              <span>{t.legendCheckedIn}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <DoorOpen className="h-3.5 w-3.5 text-[#6F6A60]" aria-hidden="true" />
              <span>{t.legendCheckedOut}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[#B45A78]" aria-hidden="true" />
              <span>{t.legendClean}</span>
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#2F6690]" />
              <span>{t.legendBooked}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#4C7A56]" />
              <span>{t.legendCheckedIn}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#B5483C]" />
              <span>{t.legendCheckedOut}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#B45A78]" />
              <span>{t.legendClean}</span>
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-xs border border-[#CFCBC2] bg-[#E6EBE1]" />
          <span>{isStaff ? t.legendVacantTap : t.legendVacant}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded-xs border border-black/15 bg-[#B08D57]" />
          <span>{t.legendToday}</span>
        </span>
      </div>

      {/* Room Matrix Grid */}
      {rooms.length === 0 ? (
        <div className="rounded-xl border-t-4 border-[#B08D57] bg-white p-8 text-center shadow-xs">
          <h3 className="font-display text-lg font-semibold text-[#3A3A3A]">{t.noRoomsTitle}</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6F6A60]">
            {t.noRoomsDesc}
          </p>
          <button
            type="button"
            onClick={onOpenSetup}
            className="mt-5 min-h-[44px] rounded-xl bg-[#3A3A3A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#58585C]"
          >
            {t.openConnectionSetup}
          </button>
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="min-h-0 overflow-auto overscroll-contain rounded-xl bg-white shadow-sm ring-1 ring-[#DAD8D3]"
        >
          <table className="w-max min-w-full border-separate border-spacing-0 text-center">
            <thead>
              <tr>
                <th className="font-display sticky top-0 left-0 z-30 min-w-[78px] border-r-2 border-b border-[#C9C6BF] bg-[#3A3A3A] px-2 py-2 text-sm font-normal tracking-widest text-white [@media(max-height:520px)]:py-1">
                  {t.colRoom}
                </th>
                {daysArray.map((d) => {
                  const dateIso = formatIsoDate(year, month, d);
                  const dow = new Date(year, month - 1, d).getDay();
                  const isToday = dateIso === today;
                  const isWeekend = dow === 0 || dow === 6;
                  return (
                    <th
                      key={d}
                      className={`sticky top-0 z-20 min-w-[56px] border-r border-b border-[#DAD8D3] py-1.5 text-[13px] leading-tight text-white [@media(max-height:520px)]:py-1 ${
                        isToday
                          ? 'bg-[#B08D57] font-bold'
                          : isWeekend
                            ? 'bg-[#58585C] font-normal'
                            : 'bg-[#3A3A3A] font-normal'
                      }`}
                    >
                      <div>{d}</div>
                      <div className="text-[11px] opacity-90">{DAYS_SHORT[dow]}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rooms.map((room, roomIndex) => {
                const nextRoom = rooms[roomIndex + 1];
                const isTypeBoundary =
                  Boolean(nextRoom) &&
                  nextRoom.type.trim().toLowerCase() !== room.type.trim().toLowerCase();
                const cellBottomBorderClass = isTypeBoundary
                  ? 'border-b-[3px] border-b-[#6F6A60]'
                  : 'border-b border-b-[#DAD8D3]';
                const headerBottomBorderClass = isTypeBoundary
                  ? 'border-b-[3px] border-b-[#6F6A60]'
                  : 'border-b border-b-[#C9C6BF]';

                const cells: React.ReactNode[] = [];
                let day = 1;
                while (day <= daysInMonth) {
                  const dateIso = formatIsoDate(year, month, day);
                  const b = bookingAt(room.no, dateIso);

                  if (b) {
                    let span = 1;
                    while (
                      day + span <= daysInMonth &&
                      bookingAt(room.no, formatIsoDate(year, month, day + span))?.id === b.id
                    ) {
                      span++;
                    }

                    const isPaid = b.deposit === 'Paid';
                    const useDepositPalette = isStaff && showDeposit;
                    let bgClass = 'bg-[#2F6690]';
                    if (useDepositPalette) {
                      bgClass = isPaid ? 'bg-[#4C7A56]' : 'bg-[#B5483C]';
                      if (b.status === 'Checked-in') {
                        bgClass = 'bg-[#2F6690]';
                      } else if (b.status === 'Checked-out') {
                        bgClass = 'bg-[#A9A59B]';
                      } else if (b.status === 'Clean') {
                        bgClass = 'bg-[#B45A78]';
                      }
                    } else {
                      if (b.status === 'Checked-in') {
                        bgClass = 'bg-[#4C7A56]';
                      } else if (b.status === 'Checked-out') {
                        bgClass = 'bg-[#B5483C]';
                      } else if (b.status === 'Clean') {
                        bgClass = 'bg-[#B45A78]';
                      }
                    }

                    cells.push(
                      <td
                        key={`${room.no}-${day}`}
                        colSpan={span}
                        onClick={() => onSelectBooking(b)}
                        className={`h-[50px] cursor-pointer border-r border-r-[#DAD8D3] ${cellBottomBorderClass} px-2 text-center text-[13px] font-bold text-white shadow-[inset_2px_0_0_#fff] transition-opacity hover:opacity-90 [@media(max-height:520px)]:h-[40px] ${bgClass}`}
                        title={`${b.name} (${b.status})`}
                      >
                        <div className="flex items-center justify-center gap-1 truncate">
                          {b.status === 'Checked-in' && (
                            <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {b.status === 'Checked-out' && (
                            <DoorOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {b.status === 'Clean' && (
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          {useDepositPalette && (
                            isPaid ? (
                              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            )
                          )}
                          <span className="truncate">{b.name}</span>
                          {b.pendingSync && (
                            <CloudUpload
                              className="ml-1 h-3.5 w-3.5 shrink-0 opacity-90"
                              aria-label="Waiting to upload automatically"
                            />
                          )}
                        </div>
                      </td>,
                    );
                    day += span;
                  } else {
                    cells.push(
                      <td
                        key={`${room.no}-${day}`}
                        onClick={isStaff ? () => onQuickBook(room.no, dateIso) : undefined}
                        aria-label={isStaff ? `Book room ${room.no} on ${dateIso}` : undefined}
                        className={`h-[50px] border-r border-r-[#DAD8D3] ${cellBottomBorderClass} bg-[#E6EBE1] [@media(max-height:520px)]:h-[40px] ${
                          isStaff ? 'cursor-pointer active:bg-[#CFDAC8] hover:bg-[#DCE4D5]' : ''
                        }`}
                      />,
                    );
                    day++;
                  }
                }

                return (
                  <tr key={room.no}>
                    <th
                      className={`sticky left-0 z-10 border-r-2 border-r-[#C9C6BF] ${headerBottomBorderClass} bg-white px-2 py-1 text-center align-middle text-[#3A3A3A]`}
                    >
                      <div className="font-mono-tabular text-[15px] font-bold leading-tight">{room.no}</div>
                      <div className="text-[11px] font-normal text-[#888888]">{room.type}</div>
                    </th>
                    {cells}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th className="sticky bottom-0 left-0 z-30 h-[36px] border-t-2 border-r-2 border-[#C9C6BF] bg-[#FAF9F7] px-2 text-xs font-bold text-[#3A3A3A] [@media(max-height:520px)]:h-[30px]">
                  {t.rowVacant}
                </th>
                {daysArray.map((d) => {
                  const dateIso = formatIsoDate(year, month, d);
                  const vacantCount = rooms.filter((r) => !bookingAt(r.no, dateIso)).length;
                  return (
                    <td
                      key={`vacant-${d}`}
                      className="font-mono-tabular sticky bottom-0 z-20 h-[36px] border-t-2 border-r border-t-[#C9C6BF] border-r-[#DAD8D3] bg-[#FAF9F7] text-[13px] font-bold text-[#3A3A3A] [@media(max-height:520px)]:h-[30px]"
                    >
                      {vacantCount}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
};
