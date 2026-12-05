import React, {useEffect, useRef, useState} from 'react';
import {AlertTriangle, Calendar, Check, Minus, Plus, Trash2, X} from 'lucide-react';
import {fetchAvailableRoomsWithCache, submitAddBooking, submitUpdateBooking} from '../lib/appscriptClient';
import {computeLocalAvailability} from '../lib/offlineDb';
import {
  addDaysIso,
  formatTypedDmy,
  isoToDmy,
  nightsBetween,
  parseDmyToIso,
  todayIso,
} from '../lib/dateUtils';
import {translateStatus, useLanguage} from '../lib/i18n';
import type {Booking, BookingFormPayload, BookingStatus, Room} from '../types/booking';
import {DatePickerModal} from './DatePickerModal';

const LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/381344399_1540358480125451_7537977875854717562_n_f34288cd.jpg`;

interface RoomBlockState {
  type: string;
  room: string;
  want: string;
  guests: number;
  avail: Room[];
  busy: Record<string, Array<{name: string; ci: string; co: string}>>;
  loaded: boolean;
}

interface BookingFormProps {
  token: string | null;
  rooms: Room[];
  types: string[];
  editingBooking: Booking | null;
  prefillRoom?: {roomNo: string; dateIso: string} | null;
  onSaved: (targetYear: number, targetMonth: number, message: string, queuedOffline?: boolean) => void;
  onCancel: () => void;
  onExpired: () => void;
}

const MAX_BLOCKS = 10;

export const BookingForm: React.FC<BookingFormProps> = ({
  token,
  rooms,
  types,
  editingBooking,
  prefillRoom,
  onSaved,
  onCancel,
  onExpired,
}) => {
  const {lang, t} = useLanguage();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [checkInDmy, setCheckInDmy] = useState(isoToDmy(todayIso()));
  const [checkOutDmy, setCheckOutDmy] = useState(isoToDmy(addDaysIso(todayIso(), 1)));
  const [deposit, setDeposit] = useState<'Paid' | 'Not paid'>('Not paid');
  const [depositAmount, setDepositAmount] = useState('');
  const [status, setStatus] = useState<BookingStatus>('Pending');
  const [request, setRequest] = useState('');
  const [blocks, setBlocks] = useState<RoomBlockState[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{text: string; tone: 'error' | 'ok' | 'info'} | null>(null);
  const [datePickerMode, setDatePickerMode] = useState<'in' | 'out' | null>(null);

  const seqRef = useRef<number[]>([]);

  const ciIso = parseDmyToIso(checkInDmy);
  const coIso = parseDmyToIso(checkOutDmy);
  const nights = ciIso && coIso ? nightsBetween(ciIso, coIso) : 0;

  const makeBlock = (type?: string, room?: string, guests = 2): RoomBlockState => ({
    type: type || types[0] || '',
    room: room || '',
    want: room || '',
    guests,
    avail: [],
    busy: {},
    loaded: false,
  });

  useEffect(() => {
    setMessage(null);
    if (editingBooking) {
      setName(editingBooking.name);
      setPhone(editingBooking.phone);
      setCheckInDmy(isoToDmy(editingBooking.ci));
      setCheckOutDmy(isoToDmy(editingBooking.co));
      setDeposit(editingBooking.deposit === 'Paid' ? 'Paid' : 'Not paid');
      setDepositAmount(editingBooking.depositAmount === '' ? '' : String(editingBooking.depositAmount));
      setStatus(editingBooking.status);
      setRequest(editingBooking.request || '');
      setBlocks([makeBlock(editingBooking.type, editingBooking.room, Number(editingBooking.guests) || 2)]);
    } else if (prefillRoom) {
      const matched = rooms.find((r) => r.no === prefillRoom.roomNo);
      setName('');
      setPhone('');
      setCheckInDmy(isoToDmy(prefillRoom.dateIso));
      setCheckOutDmy(isoToDmy(addDaysIso(prefillRoom.dateIso, 1)));
      setDeposit('Not paid');
      setDepositAmount('');
      setStatus('Pending');
      setRequest('');
      setBlocks([makeBlock(matched?.type || types[0], prefillRoom.roomNo, 2)]);
    } else {
      const today = todayIso();
      setName('');
      setPhone('');
      setCheckInDmy(isoToDmy(today));
      setCheckOutDmy(isoToDmy(addDaysIso(today, 1)));
      setDeposit('Not paid');
      setDepositAmount('');
      setStatus('Pending');
      setRequest('');
      setBlocks([makeBlock(types[0], '', 2)]);
    }
  }, [editingBooking, prefillRoom, types, rooms]);

  const loadAvailabilityForBlock = async (
    index: number,
    blockType: string,
    checkIn: string,
    checkOut: string,
    preselect?: string,
  ) => {
    if (!checkIn || !checkOut || checkOut <= checkIn || !blockType) return;
    const callSeq = (seqRef.current[index] || 0) + 1;
    seqRef.current[index] = callSeq;
    const excludeId = editingBooking?.id || '';

    const applyAvailabilityToBlock = (
      availRooms: Room[],
      busyMap: Record<string, Array<{name: string; ci: string; co: string}>>,
      preferExistingUserPick: boolean,
    ) => {
      setBlocks((prev) =>
        prev.map((blk, i) => {
          if (i !== index || seqRef.current[index] !== callSeq || blk.type !== blockType) return blk;
          const selectedRoom = preferExistingUserPick
            ? blk.want || blk.room || preselect
            : preselect || blk.want || blk.room;
          const stillAvail = selectedRoom ? availRooms.some((r) => r.no === selectedRoom) : false;
          const takenElsewhere = new Set(
            prev.filter((_, j) => j !== index).map((o) => o.room).filter(Boolean),
          );
          const firstUnchosenVacant = availRooms.find((r) => !takenElsewhere.has(r.no))?.no || '';
          return {
            ...blk,
            avail: availRooms,
            busy: busyMap,
            loaded: true,
            // Never silently switch to a different room if the requested room is occupied
            room: selectedRoom ? (stillAvail ? selectedRoom : '') : firstUnchosenVacant,
          };
        }),
      );
    };

    // 1. Show instant cached availability immediately from IndexedDB
    try {
      const local = await computeLocalAvailability(checkIn, checkOut, blockType, excludeId);
      if (seqRef.current[index] !== callSeq) return;
      applyAvailabilityToBlock(local.rooms, local.busy, false);
    } catch {
      // ignore local cache read failure and rely on network check
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    // 2. Verify live availability with Google Apps Script in the background
    const res = await fetchAvailableRoomsWithCache(
      token,
      checkIn,
      checkOut,
      blockType,
      excludeId,
    );

    if (seqRef.current[index] !== callSeq) return;
    if (res.expired) {
      onExpired();
      return;
    }

    if (!res.offlineFallback) {
      applyAvailabilityToBlock(res.rooms, res.busy, true);
    }
  };

  useEffect(() => {
    if (!ciIso || !coIso || coIso <= ciIso) return;
    blocks.forEach((b, idx) => {
      if (!b.loaded && b.type) {
        void loadAvailabilityForBlock(idx, b.type, ciIso, coIso, b.want || b.room);
      }
    });
  }, [ciIso, coIso, blocks.length]);

  const handleDateTextChange = (which: 'in' | 'out', raw: string) => {
    const formatted = formatTypedDmy(raw);
    if (which === 'in') {
      setCheckInDmy(formatted);
      const nextCi = parseDmyToIso(formatted);
      if (nextCi) {
        if (!coIso || coIso <= nextCi) {
          setCheckOutDmy(isoToDmy(addDaysIso(nextCi, 1)));
        }
        setBlocks((prev) => prev.map((b) => ({...b, loaded: false})));
      }
    } else {
      setCheckOutDmy(formatted);
      const nextCo = parseDmyToIso(formatted);
      if (nextCo && ciIso && nextCo > ciIso) {
        setBlocks((prev) => prev.map((b) => ({...b, loaded: false})));
      }
    }
  };

  const handleDateBlur = (which: 'in' | 'out') => {
    if (which === 'in' && ciIso) {
      setCheckInDmy(isoToDmy(ciIso));
    } else if (which === 'out' && coIso) {
      setCheckOutDmy(isoToDmy(coIso));
    }
  };

  const handleApplyPickedDates = (nextCiIso: string, nextCoIso: string) => {
    if (nextCiIso === ciIso && nextCoIso === coIso) return;
    setCheckInDmy(isoToDmy(nextCiIso));
    setCheckOutDmy(isoToDmy(nextCoIso));
    setBlocks((prev) => prev.map((b) => ({...b, loaded: false})));
  };

  const handleAdjustNights = (delta: number) => {
    if (!ciIso) return;
    const currentNights = nights > 0 ? nights : 1;
    const nextNights = Math.max(1, currentNights + delta);
    setCheckOutDmy(isoToDmy(addDaysIso(ciIso, nextNights)));
    setBlocks((prev) => prev.map((b) => ({...b, loaded: false})));
  };

  const handleDepositChange = (next: 'Paid' | 'Not paid') => {
    setDeposit(next);
    if (next === 'Not paid') {
      setDepositAmount('');
    }
    if (status === 'Pending' || status === 'Confirmed') {
      setStatus(next === 'Paid' ? 'Confirmed' : 'Pending');
    }
  };

  const handleDepositAmountChange = (rawValue: string) => {
    setDepositAmount(rawValue);
    const trimmed = rawValue.trim();
    const numeric = Number(trimmed);
    const hasPositiveAmount = trimmed !== '' && !Number.isNaN(numeric) && numeric > 0;
    const nextDeposit: 'Paid' | 'Not paid' = hasPositiveAmount ? 'Paid' : 'Not paid';
    setDeposit(nextDeposit);
    if (status === 'Pending' || status === 'Confirmed') {
      setStatus(nextDeposit === 'Paid' ? 'Confirmed' : 'Pending');
    }
  };

  const handleBlockTypeChange = (idx: number, nextType: string) => {
    setBlocks((prev) =>
      prev.map((b, i) =>
        i === idx ? {...b, type: nextType, room: '', want: '', avail: [], busy: {}, loaded: false} : b,
      ),
    );
    if (ciIso && coIso && coIso > ciIso) {
      void loadAvailabilityForBlock(idx, nextType, ciIso, coIso);
    }
  };

  const handleBlockRoomChange = (idx: number, nextRoom: string) => {
    setBlocks((prev) => prev.map((b, i) => (i === idx ? {...b, room: nextRoom, want: nextRoom} : b)));
  };

  const handleBlockGuestsChange = (idx: number, nextGuests: number) => {
    setBlocks((prev) =>
      prev.map((b, i) => (i === idx ? {...b, guests: Math.max(1, nextGuests || 1)} : b)),
    );
  };

  const handleAddRoomBlock = () => {
    if (blocks.length >= MAX_BLOCKS) return;
    const last = blocks[blocks.length - 1];
    const nextIdx = blocks.length;
    const nextBlock = makeBlock(last?.type || types[0], '', last?.guests || 2);
    setBlocks((prev) => [...prev, nextBlock]);
    if (ciIso && coIso && coIso > ciIso) {
      void loadAvailabilityForBlock(nextIdx, nextBlock.type, ciIso, coIso);
    }
  };

  const handleRemoveRoomBlock = (idx: number) => {
    setBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setMessage({text: t.errGuestName, tone: 'error'});
      return;
    }
    if (!phone.trim()) {
      setMessage({text: t.errPhoneRequired, tone: 'error'});
      return;
    }
    if (!ciIso || !coIso) {
      setMessage({text: t.errDateFormat, tone: 'error'});
      return;
    }
    if (coIso <= ciIso) {
      setMessage({text: t.checkOutAfterCheckIn, tone: 'error'});
      return;
    }
    const today = todayIso();
    if (!editingBooking && ciIso < today) {
      setMessage({text: t.errCheckInPastDate, tone: 'error'});
      return;
    }
    const wasAlreadyCheckedIn = editingBooking?.status === 'Checked-in' && ciIso <= today;
    if (status === 'Checked-in' && !wasAlreadyCheckedIn && (ciIso > today || today >= coIso)) {
      setMessage({text: t.errCheckInDateRange(isoToDmy(ciIso)), tone: 'error'});
      return;
    }
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i];
      if (!blk.room) {
        const occupiedWant = blk.want && blk.loaded && !blk.avail.some((r) => r.no === blk.want);
        setMessage({
          text: occupiedWant ? t.errRoomOccupiedCannotBook(blk.want) : t.errChooseRoom(i + 1),
          tone: 'error',
        });
        return;
      }
    }

    const payload: BookingFormPayload = {
      name: name.trim(),
      phone: phone.trim(),
      checkIn: ciIso,
      checkOut: coIso,
      request: request.trim(),
      status,
      deposit,
      depositAmount: depositAmount.trim(),
      rooms: blocks.map((b) => ({room: b.room, guests: b.guests})),
    };

    setSaving(true);
    setMessage({text: t.savingBtn, tone: 'info'});
    try {
      const res = editingBooking
        ? await submitUpdateBooking(token, editingBooking.id, payload)
        : await submitAddBooking(token, payload);

      if (res.expired && !res.queuedOffline) {
        onExpired();
        return;
      }

      if (res.ok) {
        const y = Number(ciIso.slice(0, 4));
        const m = Number(ciIso.slice(5, 7));
        onSaved(y, m, res.message, res.queuedOffline);
      } else {
        setMessage({text: res.message || t.errCouldNotSave, tone: 'error'});
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[540px] px-4 py-5 sm:py-8">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-t-4 border-[#B08D57] bg-white p-5 shadow-md sm:p-7"
      >
        <div className="text-center">
          <img
            src={LOGO_SRC}
            alt="Harmony Haven"
            className="mx-auto h-20 w-20 rounded-full border-2 border-[#B08D57]/40 object-cover"
          />
          <h2 className="font-display mt-2 text-2xl font-semibold text-[#3A3A3A]">
            {editingBooking ? t.editBookingTitle(editingBooking.id) : t.newBookingTitle}
          </h2>
        </div>

        {editingBooking && editingBooking.rooms.length > 1 && (
          <div className="mt-4 rounded-lg bg-[#F7F1E6] p-3 text-xs leading-relaxed text-[#7A6A45]">
            {t.multiRoomHint(editingBooking.rooms.length, editingBooking.rooms.join(', '))}
          </div>
        )}

        <div className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="guest-name" className="block text-sm font-bold text-[#3A3A3A]">
              {t.guestNameLabel}
            </label>
            <input
              id="guest-name"
              type="text"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="guest-phone" className="block text-sm font-bold text-[#3A3A3A]">
              {t.telephoneLabel}
            </label>
            <input
              id="guest-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="font-mono-tabular mt-1 min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="check-in" className="block text-sm font-bold text-[#3A3A3A]">
                {t.checkInLabel}
              </label>
              <div className="relative mt-1">
                <input
                  id="check-in"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={checkInDmy}
                  onChange={(e) => handleDateTextChange('in', e.target.value)}
                  onBlur={() => handleDateBlur('in')}
                  placeholder="DD/MM/YYYY"
                  className="font-mono-tabular min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white pr-12 pl-3 text-sm text-[#222222] focus:border-[#B08D57] focus:outline-none sm:text-base"
                />
                <button
                  type="button"
                  onClick={() => setDatePickerMode('in')}
                  className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-[#F2F1EE] text-[#3A3A3A] hover:bg-[#E4E1DA] active:bg-[#DFDDD7]"
                  aria-label={t.checkInLabel}
                >
                  <Calendar className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="check-out" className="block text-sm font-bold text-[#3A3A3A]">
                {t.checkOutLabel}
              </label>
              <div className="relative mt-1">
                <input
                  id="check-out"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={checkOutDmy}
                  onChange={(e) => handleDateTextChange('out', e.target.value)}
                  onBlur={() => handleDateBlur('out')}
                  placeholder="DD/MM/YYYY"
                  className="font-mono-tabular min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white pr-12 pl-3 text-sm text-[#222222] focus:border-[#B08D57] focus:outline-none sm:text-base"
                />
                <button
                  type="button"
                  onClick={() => setDatePickerMode('out')}
                  className="absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg bg-[#F2F1EE] text-[#3A3A3A] hover:bg-[#E4E1DA] active:bg-[#DFDDD7]"
                  aria-label={t.checkOutLabel}
                >
                  <Calendar className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {ciIso && coIso && (
            <div
              className={`flex items-center justify-between rounded-lg px-2 py-1.5 text-sm font-bold ${
                nights > 0 ? 'bg-[#F7F1E6] text-[#3A3A3A]' : 'bg-[#FCEBE9] text-[#B3261E]'
              }`}
            >
              <button
                type="button"
                disabled={nights <= 1}
                onClick={() => handleAdjustNights(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#3A3A3A] shadow-2xs hover:bg-[#ECEAE5] disabled:opacity-35"
                aria-label={t.decreaseNightsAria}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span>{nights > 0 ? t.nightsLabel(nights) : t.checkOutAfterCheckIn}</span>
              <button
                type="button"
                onClick={() => handleAdjustNights(1)}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-[#3A3A3A] shadow-2xs hover:bg-[#ECEAE5]"
                aria-label={t.increaseNightsAria}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}

          {blocks.map((b, idx) => {
            if (!b.loaded) return null;
            const wantOccupied = b.want && b.busy[b.want] && !b.avail.some((r) => r.no === b.want);
            if (wantOccupied) {
              return (
                <div
                  key={`warn-${idx}`}
                  className="rounded-lg bg-[#FCEBE9] p-3 text-xs text-[#7A2018]"
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#B3261E]" />
                    <span>{t.roomOccupiedWarning(b.want)}</span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {b.busy[b.want].map((c, ci) => (
                      <div key={ci}>
                        {c.name}: {isoToDmy(c.ci)} → {isoToDmy(c.co)}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            if (b.avail.length === 0) {
              return (
                <div
                  key={`none-${idx}`}
                  className="rounded-lg bg-[#FCEBE9] p-3 text-xs font-bold text-[#7A2018]"
                >
                  {t.noVacantOfType(b.type)}
                </div>
              );
            }
            return null;
          })}

          <div className="border-t border-[#E4E1DA] pt-3">
            <div className="font-display text-base font-semibold tracking-wide text-[#3A3A3A]">{t.roomsHeading}</div>
            <div className="mt-2 space-y-3">
              {blocks.map((b, idx) => {
                const takenInOtherBlocks = new Set(
                  blocks.filter((_, j) => j !== idx).map((o) => o.room).filter(Boolean),
                );
                const options = b.avail.filter((r) => !takenInOtherBlocks.has(r.no));

                return (
                  <div
                    key={`room-block-${idx}`}
                    className="rounded-xl border-2 border-[#E4E1DA] bg-[#FBFAF8] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#3A3A3A]">{t.roomBlockTitle(idx + 1)}</span>
                      {blocks.length > 1 && !editingBooking && (
                        <button
                          type="button"
                          onClick={() => handleRemoveRoomBlock(idx)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#C9C6BF] px-2.5 text-xs font-semibold text-[#8A3D35] hover:bg-[#FCEBE9]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t.removeBtn}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#3A3A3A]">{t.roomTypeLabel}</label>
                        <select
                          value={b.type}
                          onChange={(e) => handleBlockTypeChange(idx, e.target.value)}
                          className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3 text-sm text-[#222222] focus:border-[#B08D57] focus:outline-none"
                        >
                          {types.map((typeItem) => (
                            <option key={typeItem} value={typeItem}>
                              {typeItem}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#3A3A3A]">{t.roomNoLabel}</label>
                        {(() => {
                          const wantOccupied = Boolean(
                            b.loaded && b.want && !b.avail.some((r) => r.no === b.want),
                          );
                          return (
                            <select
                              value={b.room}
                              onChange={(e) => handleBlockRoomChange(idx, e.target.value)}
                              className={`font-mono-tabular mt-1 min-h-[44px] w-full rounded-xl border-2 bg-white px-3 text-sm focus:outline-none ${
                                wantOccupied && !b.room
                                  ? 'border-[#B3261E] text-[#7A2018] focus:border-[#B3261E]'
                                  : 'border-[#D3D0C9] text-[#222222] focus:border-[#B08D57]'
                              }`}
                            >
                              {options.length > 0 ? (
                                <>
                                  {!b.room && (
                                    <option value="">
                                      {wantOccupied ? t.roomOccupiedOption(b.want) : t.chooseVacantRoomOption}
                                    </option>
                                  )}
                                  {options.map((r) => (
                                    <option key={r.no} value={r.no}>
                                      {t.roomMaxOption(r.no, r.max)}
                                    </option>
                                  ))}
                                </>
                              ) : (
                                <option value="">
                                  {b.loaded
                                    ? wantOccupied
                                      ? t.roomOccupiedOption(b.want)
                                      : t.noVacantRoomOption
                                    : t.loadingOption}
                                </option>
                              )}
                            </select>
                          );
                        })()}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#3A3A3A]">{t.guestsCountLabel}</label>
                      <input
                        type="number"
                        min={1}
                        value={b.guests}
                        onChange={(e) => handleBlockGuestsChange(idx, Number(e.target.value))}
                        className="font-mono-tabular mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3 text-sm text-[#222222] focus:border-[#B08D57] focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}

              {!editingBooking && blocks.length < MAX_BLOCKS && (
                <button
                  type="button"
                  onClick={handleAddRoomBlock}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#B08D57] bg-white px-4 text-sm font-bold text-[#3A3A3A] hover:bg-[#F7F1E6]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{t.addAnotherRoom}</span>
                </button>
              )}
            </div>
          </div>

          <div className="border-t border-[#E4E1DA] pt-3 space-y-3">
            <div className="font-display text-base font-semibold tracking-wide text-[#3A3A3A]">{t.depositHeading}</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleDepositChange('Not paid')}
                className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 text-sm font-bold transition-colors ${
                  deposit === 'Not paid'
                    ? 'border-[#B5483C] bg-[#B5483C] text-white'
                    : 'border-[#C9C6BF] bg-white text-[#555555]'
                }`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                <span>{t.notPaidBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDepositChange('Paid')}
                className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border-2 text-sm font-bold transition-colors ${
                  deposit === 'Paid'
                    ? 'border-[#4C7A56] bg-[#4C7A56] text-white'
                    : 'border-[#C9C6BF] bg-white text-[#555555]'
                }`}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{t.paidBtn}</span>
              </button>
            </div>

            <div>
              <label htmlFor="dep-amount" className="block text-sm font-bold text-[#3A3A3A]">
                {t.depositAmountLabel}
              </label>
              <input
                id="dep-amount"
                type="number"
                inputMode="numeric"
                min={0}
                value={depositAmount}
                onChange={(e) => handleDepositAmountChange(e.target.value)}
                placeholder={t.depositAmountPlaceholder}
                className="font-mono-tabular mt-1 min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
              />
            </div>

            {editingBooking && (() => {
              const today = todayIso();
              const canSelectCheckedIn =
                Boolean(ciIso && coIso && ciIso <= today && today < coIso) ||
                (editingBooking.status === 'Checked-in' && Boolean(ciIso && ciIso <= today));
              return (
                <div>
                  <label htmlFor="booking-status" className="block text-sm font-bold text-[#3A3A3A]">
                    {t.statusLabel}
                  </label>
                  <select
                    id="booking-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookingStatus)}
                    className="mt-1 min-h-[46px] w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
                  >
                    <option value="Pending">{translateStatus('Pending', lang)}</option>
                    <option value="Confirmed">{translateStatus('Confirmed', lang)}</option>
                    <option value="Checked-in" disabled={!canSelectCheckedIn}>
                      {translateStatus('Checked-in', lang)}
                      {!canSelectCheckedIn && ciIso ? ` (${isoToDmy(ciIso)})` : ''}
                    </option>
                    <option value="Checked-out">{translateStatus('Checked-out', lang)}</option>
                    <option value="Clean">{translateStatus('Clean', lang)}</option>
                  </select>
                </div>
              );
            })()}
          </div>

          <div>
            <label htmlFor="special-request" className="block text-sm font-bold text-[#3A3A3A]">
              {t.specialRequestLabel}
            </label>
            <textarea
              id="special-request"
              rows={2}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              className="mt-1 w-full rounded-xl border-2 border-[#D3D0C9] bg-white px-3.5 py-2.5 text-base text-[#222222] focus:border-[#B08D57] focus:outline-none"
            />
          </div>

          {message && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-center text-sm font-bold ${
                message.tone === 'error'
                  ? 'bg-[#FCEBE9] text-[#B3261E]'
                  : message.tone === 'ok'
                    ? 'bg-[#E6EBE1] text-[#4C7A56]'
                    : 'bg-[#F2F1EE] text-[#3A3A3A]'
              }`}
            >
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[50px] w-full rounded-xl bg-[#3A3A3A] px-5 py-3 text-base font-bold tracking-wide text-white transition-colors hover:bg-[#58585C] disabled:opacity-55"
          >
            {saving
              ? t.savingBtn
              : editingBooking
                ? t.saveChangesBtn
                : blocks.length > 1
                  ? t.saveBookingRoomsBtn(blocks.length)
                  : t.saveBookingBtn}
          </button>

          {editingBooking && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[46px] w-full rounded-xl border-2 border-[#3A3A3A] bg-white px-5 py-2.5 text-base font-bold text-[#3A3A3A] hover:bg-[#ECEAE5]"
            >
              {t.cancelEditingBtn}
            </button>
          )}
        </div>
      </form>

      <DatePickerModal
        open={datePickerMode !== null}
        initialMode={datePickerMode ?? 'in'}
        checkInIso={ciIso}
        checkOutIso={coIso}
        minCheckInIso={editingBooking ? undefined : todayIso()}
        onChangeDates={handleApplyPickedDates}
        onClose={() => setDatePickerMode(null)}
      />
    </div>
  );
};
