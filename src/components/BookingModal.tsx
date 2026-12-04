import React, {useEffect, useState} from 'react';
import {Check, CloudUpload, DoorOpen, KeyRound, Sparkles, X} from 'lucide-react';
import {formatMmk, isoToDmy, todayIso} from '../lib/dateUtils';
import {translateStatus, useLanguage} from '../lib/i18n';
import type {Booking} from '../types/booking';

interface BookingModalProps {
  booking: Booking | null;
  isStaff: boolean;
  canStatus: boolean;
  showDeposit: boolean;
  onClose: () => void;
  onEdit: (booking: Booking) => void;
  onStatusAction: (bookingId: string, actionType: 'checkin' | 'checkout' | 'clean') => Promise<void>;
  onCancelAction: (bookingId: string, whole: boolean) => Promise<void>;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  booking,
  isStaff,
  canStatus,
  showDeposit,
  onClose,
  onEdit,
  onStatusAction,
  onCancelAction,
}) => {
  const {lang, t} = useLanguage();
  const [confirmStep, setConfirmStep] = useState<'checkin' | 'checkout' | 'clean' | 'cancelOne' | 'cancelAll' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setConfirmStep(null);
    setBusy(false);
  }, [booking]);

  if (!booking) return null;

  const today = todayIso();
  const hasMultipleRooms = Array.isArray(booking.rooms) && booking.rooms.length > 1;
  const isPaid = booking.deposit === 'Paid';
  const isCheckInTooEarly = booking.ci > today;
  const isCheckInExpired = today >= booking.co;
  const canCheckInByDate = !isCheckInTooEarly && !isCheckInExpired;

  const runAction = async (step: 'checkin' | 'checkout' | 'clean' | 'cancelOne' | 'cancelAll') => {
    if (confirmStep !== step) {
      setConfirmStep(step);
      return;
    }
    setBusy(true);
    try {
      if (step === 'checkin') await onStatusAction(booking.id, 'checkin');
      else if (step === 'checkout') await onStatusAction(booking.id, 'checkout');
      else if (step === 'clean') await onStatusAction(booking.id, 'clean');
      else if (step === 'cancelOne') await onCancelAction(booking.id, false);
      else if (step === 'cancelAll') await onCancelAction(booking.id, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-[430px] overflow-auto rounded-t-2xl border-t-4 border-[#B08D57] bg-white p-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-2xl font-semibold text-[#3A3A3A]">{booking.name}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#888888] hover:bg-[#F2F1EE]"
            aria-label="Close booking details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {booking.pendingSync && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-[#F7F1E6] px-3 py-2 text-xs font-semibold text-[#7A6A45]">
            <CloudUpload className="h-4 w-4 shrink-0 text-[#B08D57]" aria-hidden="true" />
            <span>{t.pendingSyncNote}</span>
          </div>
        )}

        <div className="mt-3 space-y-2.5 text-[16px] text-[#2B2B2B]">
          {showDeposit && booking.deposit && (
            <div>
              <span className="block text-[13px] text-[#888888]">{t.modalDeposit}</span>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-bold text-white ${
                    isPaid ? 'bg-[#4C7A56]' : 'bg-[#B5483C]'
                  }`}
                >
                  {isPaid ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                  {isPaid ? t.paidBtn : t.notPaidBtn}
                </span>
                {isStaff && booking.depositAmount !== '' && (
                  <span className="font-mono-tabular text-sm font-semibold text-[#3A3A3A]">
                    {formatMmk(booking.depositAmount)}
                  </span>
                )}
              </div>
            </div>
          )}

          <div>
            <span className="block text-[13px] text-[#888888]">{t.modalRoom}</span>
            <div>
              {booking.room} ({booking.type})
            </div>
          </div>

          {isStaff && hasMultipleRooms && (
            <div>
              <span className="block text-[13px] text-[#888888]">{t.modalAllRooms}</span>
              <div className="font-mono-tabular">{booking.rooms.join(', ')}</div>
            </div>
          )}

          <div>
            <span className="block text-[13px] text-[#888888]">{t.modalDates}</span>
            <div className="font-mono-tabular">
              {isoToDmy(booking.ci)} → {isoToDmy(booking.co)}
            </div>
          </div>

          {isStaff && (
            <div>
              <span className="block text-[13px] text-[#888888]">{t.modalTelephone}</span>
              {booking.phone ? (
                <a
                  href={`tel:${booking.phone}`}
                  className="font-mono-tabular inline-block font-semibold text-[#2F6690] underline decoration-[#2F6690]/40 underline-offset-2"
                >
                  {booking.phone}
                </a>
              ) : (
                <div className="font-mono-tabular">-</div>
              )}
            </div>
          )}

          <div>
            <span className="block text-[13px] text-[#888888]">{t.modalSpecialRequest}</span>
            <div>{booking.request || '-'}</div>
          </div>

          {isStaff ? (
            <>
              <div>
                <span className="block text-[13px] text-[#888888]">{t.modalGuestsInRoom}</span>
                <div className="font-mono-tabular">{booking.guests}</div>
              </div>
              <div>
                <span className="block text-[13px] text-[#888888]">{t.modalStatusAndId}</span>
                <div>
                  {translateStatus(booking.status, lang)} / <span className="font-mono-tabular text-sm">{booking.id}</span>
                </div>
              </div>
            </>
          ) : (
            <div>
              <span className="block text-[13px] text-[#888888]">{t.modalStatus}</span>
              <div>{translateStatus(booking.status, lang)}</div>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {canStatus && (booking.status === 'Pending' || booking.status === 'Confirmed') && (
            <button
              type="button"
              disabled={busy || !canCheckInByDate}
              onClick={() => runAction('checkin')}
              className="col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#4C7A56] px-4 py-2.5 text-[15px] font-bold text-white hover:opacity-90 disabled:opacity-55"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>
                {isCheckInTooEarly
                  ? t.checkInIsOn(isoToDmy(booking.ci))
                  : isCheckInExpired
                    ? t.checkOutPassed
                    : confirmStep === 'checkin'
                      ? t.tapAgainConfirm
                      : t.checkInBtn}
              </span>
            </button>
          )}

          {canStatus && booking.status === 'Checked-in' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('checkout')}
              className="col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#2F6690] px-4 py-2.5 text-[15px] font-bold text-white hover:opacity-90 disabled:opacity-55"
            >
              <DoorOpen className="h-4 w-4" aria-hidden="true" />
              <span>{confirmStep === 'checkout' ? t.tapAgainConfirm : t.checkOutBtn}</span>
            </button>
          )}

          {canStatus && booking.status === 'Checked-out' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('clean')}
              className="col-span-2 flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#B45A78] px-4 py-2.5 text-[15px] font-bold text-white hover:opacity-90 disabled:opacity-55"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{confirmStep === 'clean' ? t.tapAgainConfirm : t.markCleanBtn}</span>
            </button>
          )}

          {isStaff ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onEdit(booking)}
                className="min-h-[46px] rounded-xl bg-[#3A3A3A] px-3 py-2.5 text-[15px] font-bold text-white hover:bg-[#58585C]"
              >
                {t.editBtn}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="min-h-[46px] rounded-xl bg-[#ECEAE5] px-3 py-2.5 text-[15px] font-bold text-[#3A3A3A] hover:bg-[#DFDDD7]"
              >
                {t.closeBtn}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction('cancelOne')}
                className={`${
                  hasMultipleRooms ? '' : 'col-span-2'
                } min-h-[46px] rounded-xl bg-[#B3261E] px-3 py-2.5 text-[15px] font-bold text-white hover:opacity-90 disabled:opacity-55`}
              >
                {confirmStep === 'cancelOne'
                  ? t.tapAgainConfirm
                  : hasMultipleRooms
                    ? t.cancelThisRoomBtn
                    : t.cancelBookingBtn}
              </button>
              {hasMultipleRooms && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction('cancelAll')}
                  className="min-h-[46px] rounded-xl bg-[#B3261E] px-3 py-2.5 text-[15px] font-bold text-white hover:opacity-90 disabled:opacity-55"
                >
                  {confirmStep === 'cancelAll'
                    ? t.tapAgainConfirm
                    : t.cancelAllRoomsBtn(booking.rooms.length)}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="col-span-2 min-h-[46px] rounded-xl bg-[#ECEAE5] px-3 py-2.5 text-[15px] font-bold text-[#3A3A3A] hover:bg-[#DFDDD7]"
            >
              {t.closeBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
