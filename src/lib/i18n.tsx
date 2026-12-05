import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';

export type AppLanguage = 'en' | 'my';

const LANG_STORAGE_KEY = 'harmony_haven_language';

export function getStoredLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'my' ? 'my' : 'en';
  } catch {
    return 'en';
  }
}

export const TRANSLATIONS = {
  en: {
    brandSubtitle: 'Booking',
    navCalendar: 'Calendar',
    navNewBooking: 'New Booking',
    viewOnly: 'View only',
    logout: 'Log out',
    loadingApp: 'Loading Harmony Haven...',
    sessionExpired: 'Your login has ended. Please sign in again.',
    offlineBanner:
      'Offline — you can keep using Harmony Haven. All changes will upload automatically when internet returns.',
    uploadingBanner: (count: number) => `Uploading ${count} saved change(s) automatically...`,
    uploadedNotice: (count: number) =>
      `Uploaded ${count} saved ${count === 1 ? 'change' : 'changes'} to Apps Script.`,
    syncConflictTitle: 'Could not sync an offline change — please review and re-book if needed:',

    // Login
    loginTagline: 'Sign in to add or change bookings.',
    offlineModeReady: 'Offline Mode Ready',
    offlineResumeDesc: (name: string) =>
      `Continue with saved bookings for ${name}. Any new bookings or changes will upload automatically when internet returns.`,
    openCalendarOffline: 'Open Calendar Offline',
    username: 'Username',
    staffUsernamePlaceholder: 'Staff username',
    password: 'Password',
    passwordPlaceholder: 'Password',
    hidePassword: 'Hide password',
    showPassword: 'Show password',
    rememberMeLabel: 'Remember me on this device',
    signIn: 'Sign in',
    signingIn: 'Signing in...',
    orDivider: 'or',
    viewerPrompt: 'Housekeeping / view calendar: type the 6-digit passcode',
    sixDigitsPlaceholder: '6 digits',
    viewCalendarBtn: 'View calendar',
    checkingBtn: 'Checking...',
    appsScriptSetupLink: 'Apps Script connection setup',
    connectAppsScriptBtn: 'Connect Apps Script (1-Time Setup)',
    errEnterUserPass: 'Please enter both username and password.',
    errFirstSignInOnline: 'Internet connection is required for first-time sign in.',
    errSignInFailed: 'Could not sign in.',
    errReachAppsScript: 'Unable to reach Apps Script.',
    errBridgeNeeded: 'One-time Apps Script connection step needed so this app can talk to your sheet.',
    errEnterPasscode: 'Please type the 6-digit passcode.',
    errPasscodeOnline: 'Internet connection is required to verify passcode.',
    errWrongPasscode: 'Wrong passcode.',

    // Calendar
    todayBtn: 'Today',
    prevMonthAria: 'Previous month',
    nextMonthAria: 'Next month',
    legendDepositUnpaid: 'Deposit not paid',
    legendDepositPaid: 'Deposit paid',
    legendCheckedIn: 'Checked in',
    legendCheckedOut: 'Checked out',
    legendClean: 'Clean',
    legendBooked: 'Booked',
    legendVacantTap: 'Vacant (tap to book)',
    legendVacant: 'Vacant',
    legendToday: 'Today',
    colRoom: 'Room',
    rowVacant: 'Vacant',
    noRoomsTitle: 'No Rooms Loaded Yet',
    noRoomsDesc:
      'Connect your Google Apps Script link once so Harmony Haven can load your rooms and bookings automatically.',
    openConnectionSetup: 'Open Connection Setup',

    // Booking Form
    newBookingTitle: 'New Booking',
    editBookingTitle: (id: string) => `Edit Booking ${id}`,
    multiRoomHint: (count: number, rooms: string) =>
      `This booking has ${count} rooms (${rooms}). Name, phone, special request and deposit apply to all of them. Dates, room, guests and status apply to this room only.`,
    guestNameLabel: 'Guest name *',
    telephoneLabel: 'Telephone *',
    checkInLabel: 'Check-in *',
    checkOutLabel: 'Check-out *',
    nightsLabel: (n: number) => `${n} ${n === 1 ? 'night' : 'nights'}`,
    decreaseNightsAria: 'Decrease nights',
    increaseNightsAria: 'Increase nights',
    pickerTitle: 'Choose Dates',
    pickerTapCheckInHint: 'Tap a date for Check-in',
    pickerTapCheckOutHint: 'Tap a date after Check-in for Check-out',
    pickerDoneBtn: 'Done',
    checkOutAfterCheckIn: 'Check-out must be after check-in',
    roomOccupiedWarning: (roomNo: string) => `Room ${roomNo} is occupied for the selected dates`,
    noVacantOfType: (type: string) =>
      `No vacant ${type} room for the selected dates. Try other dates or another room type.`,
    roomsHeading: 'Rooms',
    roomBlockTitle: (idx: number) => `Room ${idx}`,
    removeBtn: 'Remove',
    roomTypeLabel: 'Room type',
    roomNoLabel: 'Room no. *',
    noVacantRoomOption: 'No vacant room',
    chooseVacantRoomOption: 'Choose a vacant room',
    roomOccupiedOption: (roomNo: string) => `Room ${roomNo} is occupied (cannot book)`,
    loadingOption: 'Loading...',
    roomMaxOption: (no: string, max: number) => `${no} (max ${max})`,
    guestsCountLabel: 'Number of guests',
    addAnotherRoom: 'Add another room',
    depositHeading: 'Deposit',
    notPaidBtn: 'Not paid',
    paidBtn: 'Paid',
    depositAmountLabel: 'Deposit amount (MMK)',
    depositAmountPlaceholder: 'Leave blank if none',
    statusLabel: 'Status',
    specialRequestLabel: 'Special request',
    savingBtn: 'Saving...',
    saveChangesBtn: 'Save changes',
    saveBookingRoomsBtn: (count: number) => `Save booking (${count} rooms)`,
    saveBookingBtn: 'Save booking',
    cancelEditingBtn: 'Cancel editing',
    errGuestName: 'Please enter the guest name.',
    errPhoneRequired: 'Please enter the telephone number.',
    errDateFormat: 'Please type the dates as DD/MM/YYYY (day / month / year).',
    errChooseRoom: (idx: number) => `Please choose a room for Room ${idx}.`,
    errRoomOccupiedCannotBook: (roomNo: string) =>
      `Room ${roomNo} is occupied and cannot be booked for these dates. Change the dates or select another vacant room.`,
    errCheckInDateRange: (ciDate: string) =>
      `Check-in is only allowed from ${ciDate} (until before check-out). Update the Check-in date to today if the guest arrived early.`,
    errCheckInPastDate: 'New bookings can only be made for today or future dates.',
    errCouldNotSave: 'Could not save booking.',

    // Status display
    statusPending: 'Pending',
    statusConfirmed: 'Confirmed',
    statusCheckedIn: 'Checked-in',
    statusCheckedOut: 'Checked-out',
    statusClean: 'Clean',

    // Booking Modal
    pendingSyncNote: 'Saved on this device — will auto-upload when internet is back.',
    modalDeposit: 'Deposit',
    modalRoom: 'Room',
    modalAllRooms: 'All rooms in this booking',
    modalDates: 'Check-in / Check-out date',
    modalTelephone: 'Telephone',
    modalSpecialRequest: 'Special request',
    modalGuestsInRoom: 'Guests in this room',
    modalStatusAndId: 'Status / Booking ID',
    modalStatus: 'Status',
    checkInIsOn: (date: string) => `Check-in is on ${date}`,
    checkOutPassed: 'Check-out date passed',
    tapAgainConfirm: 'Tap again to confirm',
    checkInBtn: 'Check in',
    checkOutBtn: 'Check out',
    markCleanBtn: 'Clean',
    editBtn: 'Edit',
    closeBtn: 'Close',
    cancelThisRoomBtn: 'Cancel this room',
    cancelBookingBtn: 'Cancel booking',
    cancelAllRoomsBtn: (count: number) => `Cancel all ${count} rooms`,

    // Install Modal
    installBtn: 'Install App',
    installTitle: 'Install Harmony Haven',
    installSubtitle: 'Android APK & offline phone app',
    apkDownloadNoteBefore: 'Downloading',
    apkDownloadNoteAfter: 'to your phone. When it finishes, tap',
    apkOpenInstall: 'Open → Install',
    downloadApkAgainBtn: 'Download Android App (.apk) Again',
    downloadApkBtn: 'Download Android App (.apk)',
    apkDirectNote: 'Direct Android installer — works offline & auto-syncs with your Google Sheet',
    apkPreviewTip: 'Open your live GitHub Pages link to download HarmonyHaven-Android.apk directly.',
    quickBrowserInstallBtn: 'Quick Install via Browser',
    browserInstallTip:
      'In Chrome or Edge, open the browser menu ⋮ → Install app (or open your live GitHub link outside preview).',
    iosTipPrefix: 'On iPhone / iPad (Safari):',
    iosTipTap: 'Tap',
    iosTipShare: 'Share',
    iosTipThen: 'then',
    iosTipAddHome: 'Add to Home Screen',

    // Android APK Update Banner
    apkUpdateTitle: (version: string) => `New Android update (v${version}) is available`,
    apkUpdateBody:
      'Thank you for using Harmony Haven! Tap Download Update to install the newest version. Do not uninstall the old app first so your saved login and offline bookings stay safe.',
    apkUpdateDownloadBtn: 'Download Update',
    apkUpdateOpenPageBtn: 'Open Webpage',
    apkUpdateDismissAria: 'Dismiss update notice',

    // Connection Setup Modal
    setupTitle: 'One-Time Apps Script Connection',
    setupSubtitle: 'Once added, everything updates and uploads automatically in the background.',
    setupStep1: 'Open your Google Sheet → Extensions → Apps Script.',
    setupStep2Before: 'Scroll to the bottom of',
    setupStep2After: 'and paste the code below.',
    setupStep3: 'Click Deploy → Manage deployments → Edit → New version → Deploy.',
    setupCodeLabel: 'Apps Script Code',
    copyCodeBtn: 'Copy Code',
    copiedBtn: 'Copied',
    setupLinkLabel: 'Apps Script Web App Link',
    testConnectionBtn: 'Test Connection',
    setupConnectedOk: 'Connected! Your Apps Script now works automatically online & offline.',
    setupFallbackMsg: 'Paste the code below into your Apps Script Code.gs and deploy a new version.',
    setupReachError: 'Could not reach Apps Script.',

    // Apps Script feedback messages
    msgOfflineSaved: 'No internet: booking saved locally and queued to auto-sync when online.',
    msgUnreachableSaved: 'Apps Script unreachable right now. Booking saved locally and queued for auto-sync.',
    msgInterruptedSaved: 'Connection interrupted: booking saved locally and queued for auto-sync.',
    msgSheetSaved: 'Booking saved to Google Sheet.',
    msgUpdateOffline: 'Changes saved locally and queued for Apps Script auto-sync.',
    msgUpdateOnline: 'Booking updated on Google Sheet.',
    msgUpdateFailed: 'Update failed.',
    msgStatusOffline: 'Status updated locally and queued to sync.',
    msgStatusOnline: 'Room status synced.',
    msgStatusFailed: 'Failed to update status.',
    msgCancelOffline: 'Cancellation saved locally and queued for sync.',
    msgCancelOnline: 'Booking cancelled on Google Sheet.',
    msgCancelFailed: 'Cancel failed.',
    msgSessionExpiredQueue: 'Session expired. Saved to offline queue—sign in again to sync.',

    // Quick Help & Tips Modal
    helpAriaLabel: 'Quick guide and tips',
    helpTitle: 'Quick Guide',
    helpSubtitle: 'What you need to know for daily use',
    helpCloseBtn: 'Got it',
    helpItems: [
      {
        title: '1. Calendar colors',
        tone: 'default' as const,
        swatches: [
          {colorClass: 'bg-[#B5483C]', label: 'Red – Deposit not paid yet'},
          {colorClass: 'bg-[#4C7A56]', label: 'Green – Deposit paid'},
          {colorClass: 'bg-[#2F6690]', label: 'Blue – Checked in'},
          {colorClass: 'bg-[#A9A59B]', label: 'Gray – Checked out'},
          {colorClass: 'bg-[#B45A78]', label: 'Pink – Clean (done)'},
          {colorClass: 'border border-[#CFCBC2] bg-[#E6EBE1]', label: 'Light green – Room available'},
        ],
        lines: [
          'Tap an available room to make a quick booking.',
          'Tap a guest name to check in/out, mark clean, edit, or delete.',
          'A [cloud] icon means the booking is waiting for internet to upload.',
        ],
      },
      {
        title: '2. How to make a booking',
        tone: 'default' as const,
        swatches: [],
        lines: [
          'Tap the calendar next to Check-in / Check-out and pick your dates. (You can also change the number of nights with - / +.)',
          'Enter the guest name, phone number, and room. All three are required.',
          'If the room is taken, pick another room or another date.',
        ],
      },
      {
        title: '3. Get ready while you have internet (important)',
        tone: 'important' as const,
        swatches: [],
        lines: [
          'Log in while you have internet.',
          'Tick "Remember me". Do not log out.',
          "Open next month's calendar once.",
          'Then the app keeps working even if the internet is off for 2-3 hours or a whole day.',
        ],
      },
      {
        title: '4. If there is no internet',
        tone: 'default' as const,
        swatches: [],
        lines: [
          "Don't worry. You can still book, change dates, check in/out, mark clean, and cancel. When the internet comes back, everything uploads to Google Sheet automatically.",
          'iPhone / Web: Upload will NOT run while the app is closed. You must open the app once internet is back so bookings upload to Google Sheet.',
          'Android APK: Uploads automatically when internet returns, even if the app is closed.',
        ],
      },
      {
        title: '5. If a room is double-booked',
        tone: 'alert' as const,
        swatches: [],
        lines: [
          'If you see "Another staff member already took this room" after saving, move the guest to another room.',
          "If the [cloud] icon is still showing, don't clear the app/browser data.",
          '(The 6-digit code Viewer account is view-only.)',
        ],
      },
    ],
    viewerHelpSubtitle: 'Simple guide for viewing rooms & schedule',
    viewerSwatchesBasic: [
      {colorClass: 'bg-[#2F6690]', label: 'Blue – Booked'},
      {colorClass: 'bg-[#4C7A56]', label: 'Green – Checked in'},
      {colorClass: 'bg-[#B5483C]', label: 'Red – Checked out'},
      {colorClass: 'bg-[#B45A78]', label: 'Pink – Clean'},
      {colorClass: 'border border-[#CFCBC2] bg-[#E6EBE1]', label: 'Light green – Room available'},
    ],
    viewerHelpItems: [
      {
        title: '1. Calendar colors',
        tone: 'default' as const,
        lines: [
          'Tap any guest name to see check-in/out dates, special requests, and room status.',
        ],
      },
      {
        title: '2. What can I do here?',
        tone: 'default' as const,
        lines: [
          'View schedule: Check which rooms are occupied (Green), Checked-out (Red) to clean, or Clean (Pink).',
          'Bookings: Only reception staff can add, edit, or cancel bookings.',
        ],
      },
      {
        title: '3. Daily checklist',
        tone: 'default' as const,
        lines: [
          'Room status: When the guest arrives, tap Check in. When they leave, tap Check out. After the room is cleaned, tap Clean.',
          'Special request: Please read the Special request carefully for every room.',
        ],
      },
      {
        title: '4. Get ready while you have internet (important)',
        tone: 'important' as const,
        lines: [
          'Log in with the 6-digit code while you have internet.',
          'Do not tap Log out so the saved room schedule stays on your phone.',
          "Open next month's calendar once while online so upcoming rooms are saved too.",
        ],
      },
      {
        title: '5. If there is no internet',
        tone: 'default' as const,
        lines: [
          'You can still view all saved room schedules and special requests offline.',
          "New bookings added by reception won't appear until internet comes back.",
          'When internet returns, open the app once to refresh and see the newest room updates.',
        ],
      },
    ],
  },
  my: {
    brandSubtitle: 'ဘိုကင်',
    navCalendar: 'ပြက္ခဒိန်',
    navNewBooking: 'ဘိုကင်အသစ်',
    viewOnly: 'ကြည့်ရှုရန်သာ',
    logout: 'ထွက်မည်',
    loadingApp: 'Harmony Haven ကို ဖွင့်နေပါသည်...',
    sessionExpired: 'အကောင့်ဝင်ချိန် ကုန်ဆုံးသွားပါပြီ။ ကျေးဇူးပြု၍ ထပ်မံဝင်ရောက်ပါ။',
    offlineBanner:
      'အင်တာနက်မရှိပါ — Harmony Haven ကို ဆက်လက်အသုံးပြုနိုင်ပါသည်။ အင်တာနက်ပြန်ရချိန်တွင် အလိုအလျောက် တင်ပေးပါမည်။',
    uploadingBanner: (count: number) => `သိမ်းထားသော ပြင်ဆင်ချက် ${count} ခုကို အလိုအလျောက် တင်နေပါသည်...`,
    uploadedNotice: (count: number) => `သိမ်းထားသော ပြင်ဆင်ချက် ${count} ခုကို Google Sheet သို့ တင်ပြီးပါပြီ။`,
    syncConflictTitle: 'အော့ဖ်လိုင်းပြင်ဆင်ချက်ကို တင်၍မရပါ — စစ်ဆေးပြီး လိုအပ်ပါက ပြန်လည်ဘိုကင်လုပ်ပါ:',

    // Login
    loginTagline: 'ဘိုကင်ထည့်ရန် သို့မဟုတ် ပြင်ဆင်ရန် ဝင်ရောက်ပါ။',
    offlineModeReady: 'အော့ဖ်လိုင်း အသုံးပြုရန် အသင့်ဖြစ်ပါသည်',
    offlineResumeDesc: (name: string) =>
      `${name} အတွက် သိမ်းထားသော ဘိုကင်များဖြင့် ဆက်သုံးနိုင်ပါသည်။ ဘိုကင်အသစ်နှင့် ပြင်ဆင်ချက်များကို အင်တာနက်ပြန်ရချိန်တွင် အလိုအလျောက် တင်ပေးပါမည်။`,
    openCalendarOffline: 'အော့ဖ်လိုင်း ပြက္ခဒိန်ဖွင့်မည်',
    username: 'အသုံးပြုသူအမည်',
    staffUsernamePlaceholder: 'ဝန်ထမ်းအမည်',
    password: 'စကားဝှက်',
    passwordPlaceholder: 'စကားဝှက်',
    hidePassword: 'စကားဝှက်ဖျောက်ရန်',
    showPassword: 'စကားဝှက်ပြရန်',
    rememberMeLabel: 'ဤဖုန်းတွင် အကောင့်မှတ်ထားမည်',
    signIn: 'ဝင်မည်',
    signingIn: 'ဝင်နေပါသည်...',
    orDivider: 'သို့မဟုတ်',
    viewerPrompt: 'သန့်ရှင်းရေး / ပြက္ခဒိန်ကြည့်ရန် - ဂဏန်း ၆ လုံး ကုဒ်ထည့်ပါ',
    sixDigitsPlaceholder: 'ဂဏန်း ၆ လုံး',
    viewCalendarBtn: 'ပြက္ခဒိန်ကြည့်မည်',
    checkingBtn: 'စစ်ဆေးနေပါသည်...',
    appsScriptSetupLink: 'Apps Script ချိတ်ဆက်မှု ဆက်တင်',
    connectAppsScriptBtn: 'Apps Script ချိတ်ဆက်မည် (တစ်ကြိမ်သာ)',
    errEnterUserPass: 'အသုံးပြုသူအမည်နှင့် စကားဝှက် နှစ်မျိုးလုံး ထည့်ပါ။',
    errFirstSignInOnline: 'ပထမဆုံးအကြိမ် ဝင်ရောက်ရန် အင်တာနက် လိုအပ်ပါသည်။',
    errSignInFailed: 'ဝင်ရောက်၍မရပါ။',
    errReachAppsScript: 'Apps Script နှင့် ချိတ်ဆက်၍မရပါ။',
    errBridgeNeeded: 'Google Sheet နှင့် ချိတ်ဆက်နိုင်ရန် တစ်ကြိမ် Apps Script ဆက်တင် လုပ်ရန်လိုပါသည်။',
    errEnterPasscode: 'ဂဏန်း ၆ လုံး ကုဒ်ကို ထည့်ပါ။',
    errPasscodeOnline: 'ကုဒ်စစ်ဆေးရန် အင်တာနက် လိုအပ်ပါသည်။',
    errWrongPasscode: 'ကုဒ်မှားနေပါသည်။',

    // Calendar
    todayBtn: 'ယနေ့',
    prevMonthAria: 'ပြီးခဲ့သောလ',
    nextMonthAria: 'နောက်လ',
    legendDepositUnpaid: 'စရံငွေ မပေးရသေး',
    legendDepositPaid: 'စရံငွေ ပေးပြီး',
    legendCheckedIn: 'Check-in ဝင်ပြီး',
    legendCheckedOut: 'Check-out ထွက်ပြီး',
    legendClean: 'သန့်ရှင်းရေးပြီး',
    legendBooked: 'ဘိုကင်ရှိ',
    legendVacantTap: 'အခန်းလွတ် (နှိပ်၍ ဘိုကင်လုပ်ပါ)',
    legendVacant: 'အခန်းလွတ်',
    legendToday: 'ယနေ့',
    colRoom: 'အခန်း',
    rowVacant: 'အခန်းလွတ်',
    noRoomsTitle: 'အခန်းစာရင်း မရှိသေးပါ',
    noRoomsDesc:
      'အခန်းများနှင့် ဘိုကင်များကို အလိုအလျောက် ဖတ်နိုင်ရန် Google Apps Script လင့်ခ်ကို တစ်ကြိမ် ချိတ်ဆက်ပါ။',
    openConnectionSetup: 'ချိတ်ဆက်မှု ဆက်တင်ဖွင့်မည်',

    // Booking Form
    newBookingTitle: 'ဘိုကင်အသစ်',
    editBookingTitle: (id: string) => `ဘိုကင်ပြင်ဆင်ရန် ${id}`,
    multiRoomHint: (count: number, rooms: string) =>
      `ဤဘိုကင်တွင် အခန်း ${count} ခန်း (${rooms}) ပါဝင်ပါသည်။ အမည်၊ ဖုန်း၊ အထူးတောင်းဆိုချက်နှင့် စရံငွေတို့သည် အခန်းအားလုံးအတွက် ဖြစ်ပြီး ရက်စွဲ၊ အခန်း၊ ဧည့်သည်ဦးရေနှင့် အခြေအနေတို့သည် ဤအခန်းတစ်ခုတည်းအတွက် ဖြစ်ပါသည်။`,
    guestNameLabel: 'ဧည့်သည်အမည် *',
    telephoneLabel: 'ဖုန်းနံပါတ် *',
    checkInLabel: 'Check-in ရက် *',
    checkOutLabel: 'Check-out ရက် *',
    nightsLabel: (n: number) => `${n} ည`,
    decreaseNightsAria: 'ညအရေအတွက် လျှော့ရန်',
    increaseNightsAria: 'ညအရေအတွက် တိုးရန်',
    pickerTitle: 'ရက်စွဲ ရွေးချယ်ရန်',
    pickerTapCheckInHint: 'Check-in ရက်ကို နှိပ်၍ ရွေးပါ',
    pickerTapCheckOutHint: 'Check-in နောက်ပိုင်း Check-out ရက်ကို နှိပ်၍ ရွေးပါ',
    pickerDoneBtn: 'ပြီးပါပြီ',
    checkOutAfterCheckIn: 'Check-out ရက်သည် Check-in ရက်ထက် နောက်ကျရပါမည်',
    roomOccupiedWarning: (roomNo: string) => `ရွေးထားသောရက်များတွင် အခန်း ${roomNo} မအားပါ`,
    noVacantOfType: (type: string) =>
      `ရွေးထားသောရက်များတွင် ${type} အခန်းလွတ် မရှိပါ။ အခြားရက် သို့မဟုတ် အခန်းအမျိုးအစား ပြောင်းကြည့်ပါ။`,
    roomsHeading: 'အခန်းများ',
    roomBlockTitle: (idx: number) => `အခန်း ${idx}`,
    removeBtn: 'ဖယ်ရှားမည်',
    roomTypeLabel: 'အခန်းအမျိုးအစား',
    roomNoLabel: 'အခန်းနံပါတ် *',
    noVacantRoomOption: 'အခန်းလွတ်မရှိပါ',
    chooseVacantRoomOption: 'အခန်းလွတ် ရွေးချယ်ပါ',
    roomOccupiedOption: (roomNo: string) => `အခန်း ${roomNo} မအားပါ (ဘိုကင်လုပ်၍မရပါ)`,
    loadingOption: 'ရှာနေပါသည်...',
    roomMaxOption: (no: string, max: number) => `${no} (အများဆုံး ${max} ဦး)`,
    guestsCountLabel: 'ဧည့်သည်ဦးရေ',
    addAnotherRoom: 'နောက်ထပ်အခန်း ထည့်မည်',
    depositHeading: 'စရံငွေ',
    notPaidBtn: 'မပေးရသေး',
    paidBtn: 'ပေးပြီး',
    depositAmountLabel: 'စရံငွေ ပမာဏ (MMK)',
    depositAmountPlaceholder: 'မရှိပါက ကွက်လပ်ထားပါ',
    statusLabel: 'အခြေအနေ',
    specialRequestLabel: 'အထူးတောင်းဆိုချက်',
    savingBtn: 'သိမ်းဆည်းနေပါသည်...',
    saveChangesBtn: 'ပြင်ဆင်မှုသိမ်းမည်',
    saveBookingRoomsBtn: (count: number) => `ဘိုကင်သိမ်းမည် (${count} ခန်း)`,
    saveBookingBtn: 'ဘိုကင်သိမ်းမည်',
    cancelEditingBtn: 'ပြင်ဆင်မှု ဖျက်သိမ်းမည်',
    errGuestName: 'ဧည့်သည်အမည် ထည့်ပါ။',
    errPhoneRequired: 'ဖုန်းနံပါတ် ထည့်ပါ။',
    errDateFormat: 'ရက်စွဲကို DD/MM/YYYY (ရက် / လ / နှစ်) ပုံစံဖြင့် ထည့်ပါ။',
    errChooseRoom: (idx: number) => `အခန်း ${idx} အတွက် အခန်းနံပါတ် ရွေးပါ။`,
    errRoomOccupiedCannotBook: (roomNo: string) =>
      `ရွေးထားသောရက်များတွင် အခန်း ${roomNo} မအားပါသဖြင့် ဘိုကင်လုပ်၍မရပါ။ ရက်စွဲပြောင်းပါ သို့မဟုတ် အခြားအခန်းလွတ် ရွေးချယ်ပါ။`,
    errCheckInDateRange: (ciDate: string) =>
      `Check-in ကို ${ciDate} မှစ၍ (Check-out မတိုင်မီအထိ) သာ ဝင်ခွင့်ရှိပါသည်။ ဧည့်သည်စောရောက်ပါက Check-in ရက်စွဲကို ယနေ့ရက်သို့ အရင်ပြောင်းပါ။`,
    errCheckInPastDate: 'ဘိုကင်အသစ်ကို ယနေ့ရက် သို့မဟုတ် နောက်ပိုင်းရက်များအတွက်သာ ပြုလုပ်နိုင်ပါသည်။',
    errCouldNotSave: 'ဘိုကင်သိမ်း၍မရပါ။',

    // Status display
    statusPending: 'စောင့်ဆိုင်းဆဲ',
    statusConfirmed: 'အတည်ပြုပြီး',
    statusCheckedIn: 'Check-in ဝင်ပြီး',
    statusCheckedOut: 'Check-out ထွက်ပြီး',
    statusClean: 'သန့်ရှင်းရေးပြီး',

    // Booking Modal
    pendingSyncNote: 'ဤဖုန်းထဲတွင် သိမ်းထားပါသည် — အင်တာနက်ပြန်ရချိန်တွင် အလိုအလျောက် တင်ပေးပါမည်။',
    modalDeposit: 'စရံငွေ',
    modalRoom: 'အခန်း',
    modalAllRooms: 'ဤဘိုကင်ရှိ အခန်းအားလုံး',
    modalDates: 'Check-in / Check-out ရက်စွဲ',
    modalTelephone: 'ဖုန်းနံပါတ်',
    modalSpecialRequest: 'အထူးတောင်းဆိုချက်',
    modalGuestsInRoom: 'ဤအခန်းရှိ ဧည့်သည်ဦးရေ',
    modalStatusAndId: 'အခြေအနေ / ဘိုကင် ID',
    modalStatus: 'အခြေအနေ',
    checkInIsOn: (date: string) => `Check-in ရက်မှာ ${date} ဖြစ်ပါသည်`,
    checkOutPassed: 'Check-out ရက် ကျော်လွန်သွားပါပြီ',
    tapAgainConfirm: 'အတည်ပြုရန် ထပ်နှိပ်ပါ',
    checkInBtn: 'Check-in ဝင်မည်',
    checkOutBtn: 'Check-out ထွက်မည်',
    markCleanBtn: 'သန့်ရှင်းရေးပြီးပြီ',
    editBtn: 'ပြင်ဆင်မည်',
    closeBtn: 'ပိတ်မည်',
    cancelThisRoomBtn: 'ဤအခန်းကို ဖျက်မည်',
    cancelBookingBtn: 'ဘိုကင်ဖျက်မည်',
    cancelAllRoomsBtn: (count: number) => `အခန်း ${count} ခန်းလုံး ဖျက်မည်`,

    // Install Modal
    installBtn: 'အက်ပ်ထည့်မည်',
    installTitle: 'Harmony Haven အက်ပ်ထည့်သွင်းရန်',
    installSubtitle: 'Android APK နှင့် အော့ဖ်လိုင်း ဖုန်းအက်ပ်',
    apkDownloadNoteBefore: 'သင့်ဖုန်းထဲသို့',
    apkDownloadNoteAfter: 'ကို ဒေါင်းလုဒ်ဆွဲနေပါသည်။ ပြီးဆုံးပါက နှိပ်ပါ -',
    apkOpenInstall: 'Open → Install',
    downloadApkAgainBtn: 'Android အက်ပ် (.apk) ထပ်မံဒေါင်းလုဒ်လုပ်မည်',
    downloadApkBtn: 'Android အက်ပ် (.apk) ဒေါင်းလုဒ်လုပ်မည်',
    apkDirectNote: 'Android တိုက်ရိုက်ထည့်သွင်းဖိုင် — အော့ဖ်လိုင်းသုံးနိုင်ပြီး Google Sheet နှင့် အလိုအလျောက်ချိတ်ဆက်သည်',
    apkPreviewTip: 'HarmonyHaven-Android.apk ကို တိုက်ရိုက်ဒေါင်းလုဒ်လုပ်ရန် သင့် GitHub Pages လင့်ခ်ကို ဖွင့်ပါ။',
    quickBrowserInstallBtn: 'ဘရောက်ဇာမှ အမြန်ထည့်သွင်းမည်',
    browserInstallTip:
      'Chrome သို့မဟုတ် Edge တွင် မီနူး ⋮ → Install app ကိုနှိပ်ပါ (သို့မဟုတ် GitHub Pages လင့်ခ်ကို ဖွင့်ပါ)။',
    iosTipPrefix: 'iPhone / iPad (Safari) တွင် -',
    iosTipTap: 'နှိပ်ပါ',
    iosTipShare: 'Share',
    iosTipThen: 'ပြီးလျှင်',
    iosTipAddHome: 'Add to Home Screen',

    // Android APK Update Banner
    apkUpdateTitle: (version: string) => `Android အက်ပ် ဗားရှင်းအသစ် (v${version}) ရရှိနိုင်ပါပြီ`,
    apkUpdateBody:
      'Harmony Haven ကို အသုံးပြုသည့်အတွက် ကျေးဇူးတင်ပါသည်။ ဗားရှင်းအသစ်ရယူရန် ဒေါင်းလုဒ်ဆွဲ၍ ထည့်သွင်းပါ။ သိမ်းထားသော အကောင့်နှင့် အော့ဖ်လိုင်းဘိုကင်များ မပျောက်စေရန် အက်ပ်အဟောင်းကို အရင်မဖျက်ပါနှင့်။',
    apkUpdateDownloadBtn: 'ဗားရှင်းအသစ် ဒေါင်းလုဒ်မည်',
    apkUpdateOpenPageBtn: 'ဝက်ဘ်စာမျက်နှာ ဖွင့်မည်',
    apkUpdateDismissAria: 'အပ်ဒိတ်သတိပေးချက် ပိတ်မည်',

    // Connection Setup Modal
    setupTitle: 'တစ်ကြိမ်သာ Apps Script ချိတ်ဆက်မှု',
    setupSubtitle: 'ထည့်သွင်းပြီးသည်နှင့် အားလုံးကို နောက်ကွယ်မှ အလိုအလျောက် ချိတ်ဆက်သိမ်းဆည်းပေးပါမည်။',
    setupStep1: 'သင့် Google Sheet ကိုဖွင့်ပါ → Extensions → Apps Script ကိုနှိပ်ပါ။',
    setupStep2Before: '',
    setupStep2After: '၏ အောက်ဆုံးသို့ဆင်းပြီး အောက်ပါကုဒ်ကို ကူးထည့်ပါ။',
    setupStep3: 'Deploy → Manage deployments → Edit → New version → Deploy ကိုနှိပ်ပါ။',
    setupCodeLabel: 'Apps Script ကုဒ်',
    copyCodeBtn: 'ကုဒ်ကူးမည်',
    copiedBtn: 'ကူးပြီးပါပြီ',
    setupLinkLabel: 'Apps Script Web App လင့်ခ်',
    testConnectionBtn: 'ချိတ်ဆက်မှုစစ်မည်',
    setupConnectedOk: 'ချိတ်ဆက်ပြီးပါပြီ! အွန်လိုင်းနှင့် အော့ဖ်လိုင်း နှစ်မျိုးလုံး အလိုအလျောက် အလုပ်လုပ်ပါပြီ။',
    setupFallbackMsg: 'အောက်ပါကုဒ်ကို Apps Script Code.gs ထဲသို့ ထည့်ပြီး New version ဖြင့် Deploy လုပ်ပါ။',
    setupReachError: 'Apps Script နှင့် ချိတ်ဆက်၍မရပါ။',

    // Apps Script feedback messages
    msgOfflineSaved: 'အင်တာနက်မရှိပါ - ဘိုကင်ကို ဖုန်းထဲတွင် သိမ်းထားပြီး အွန်လိုင်းဖြစ်ချိန်တွင် အလိုအလျောက် တင်ပေးပါမည်။',
    msgUnreachableSaved: 'Apps Script နှင့် ချိတ်ဆက်မရသေးပါ - ဘိုကင်ကို ဖုန်းထဲတွင် သိမ်းထားပြီး အလိုအလျောက် တင်ပေးပါမည်။',
    msgInterruptedSaved: 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည် - ဘိုကင်ကို ဖုန်းထဲတွင် သိမ်းထားပြီး အလိုအလျောက် တင်ပေးပါမည်။',
    msgSheetSaved: 'ဘိုကင်ကို Google Sheet ထဲသို့ သိမ်းပြီးပါပြီ။',
    msgUpdateOffline: 'ပြင်ဆင်မှုကို ဖုန်းထဲတွင် သိမ်းထားပြီး အလိုအလျောက် တင်ပေးပါမည်။',
    msgUpdateOnline: 'ဘိုကင်ကို Google Sheet တွင် ပြင်ဆင်ပြီးပါပြီ။',
    msgUpdateFailed: 'ပြင်ဆင်၍မရပါ။',
    msgStatusOffline: 'အခြေအနေကို ဖုန်းထဲတွင် ပြောင်းထားပြီး အလိုအလျောက် တင်ပေးပါမည်။',
    msgStatusOnline: 'အခန်းအခြေအနေကို တင်ပြီးပါပြီ။',
    msgStatusFailed: 'အခြေအနေပြောင်း၍မရပါ။',
    msgCancelOffline: 'ဖျက်သိမ်းမှုကို ဖုန်းထဲတွင် သိမ်းထားပြီး အလိုအလျောက် တင်ပေးပါမည်။',
    msgCancelOnline: 'ဘိုကင်ကို Google Sheet တွင် ဖျက်သိမ်းပြီးပါပြီ။',
    msgCancelFailed: 'ဖျက်သိမ်း၍မရပါ။',
    msgSessionExpiredQueue: 'အကောင့်ဝင်ချိန်ကုန်ဆုံးသွားပါသည် - ဖုန်းထဲတွင် သိမ်းထားပြီး ထပ်မံဝင်ရောက်ပါက တင်ပေးပါမည်။',

    // Quick Help & Tips Modal
    helpAriaLabel: 'အသုံးပြုနည်း လမ်းညွှန်',
    helpTitle: 'အသုံးပြုနည်း အကျဉ်း',
    helpSubtitle: 'နေ့စဉ်သုံးဖို့ သိထားသင့်တာတွေ',
    helpCloseBtn: 'နားလည်ပါပြီ',
    helpItems: [
      {
        title: '၁။ ပြက္ခဒိန်က အရောင်တွေ',
        tone: 'default' as const,
        swatches: [
          {colorClass: 'bg-[#B5483C]', label: 'အနီ – စရံ မပေးရသေးပါ'},
          {colorClass: 'bg-[#4C7A56]', label: 'အစိမ်း – စရံ ပေးပြီးပါပြီ'},
          {colorClass: 'bg-[#2F6690]', label: 'အပြာ – Check-in ဝင်ပြီး'},
          {colorClass: 'bg-[#A9A59B]', label: 'မီးခိုး – Check-out ထွက်ပြီး'},
          {colorClass: 'bg-[#B45A78]', label: 'ပန်းရောင် – သန့်ရှင်းရေးပြီး'},
          {colorClass: 'border border-[#CFCBC2] bg-[#E6EBE1]', label: 'အစိမ်းနု – အခန်းလွတ်'},
        ],
        lines: [
          'အခန်းလွတ်ကို နှိပ်ရင် ဘိုကင် အမြန်လုပ်လို့ရပါတယ်။',
          'ဧည့်သည်နာမည်ကို နှိပ်ရင် Check-in/out၊ သန့်ရှင်းရေးပြီးပြီ၊ ပြင်၊ ဖျက် လုပ်လို့ရပါတယ်။',
          '[cloud] ပုံလေး မြင်ရရင် အင်တာနက်ရမှ တင်ဖို့ စောင့်နေတာပါ။',
        ],
      },
      {
        title: '၂။ ဘိုကင် လုပ်နည်း',
        tone: 'default' as const,
        swatches: [],
        lines: [
          'Check-in / Check-out ဘေးက ပြက္ခဒိန်ကို နှိပ်ပြီး ရက်ရွေးပါ။ (ညအရေအတွက်ကို - / + နဲ့လည်း ပြောင်းလို့ရပါတယ်။)',
          'ဧည့်သည်နာမည်၊ ဖုန်းနံပါတ်၊ အခန်း ထည့်ပါ။ သုံးခုလုံး လိုပါတယ်။',
          'အခန်း မလွတ်ရင် တခြားအခန်း ဒါမှမဟုတ် တခြားရက် ရွေးပါ။',
        ],
      },
      {
        title: '၃။ အင်တာနက်ရှိတုန်း ကြိုပြင်ထားပါ (အရေးကြီး)',
        tone: 'important' as const,
        swatches: [],
        lines: [
          'အင်တာနက်ရှိတုန်း အကောင့်ဝင်ထားပါ။',
          '"ဤဖုန်းတွင် အကောင့်မှတ်ထားမည်" ကို အမှန်ခြစ်ပါ။ "ထွက်မည်" မနှိပ်ပါနဲ့။',
          'နောက်လ ပြက္ခဒိန်ကိုလည်း တစ်ခါ ဖွင့်ထားပါ။',
          'ဒီလိုလုပ်ထားရင် အင်တာနက် ၂-၃ နာရီ ဒါမှမဟုတ် ၁ ရက် ပြတ်သွားလည်း ဆက်သုံးလို့ရပါတယ်။',
        ],
      },
      {
        title: '၄။ အင်တာနက် မရှိရင်',
        tone: 'default' as const,
        swatches: [],
        lines: [
          'စိတ်မပူပါနဲ့။ ဘိုကင်၊ ရက်ပြောင်း၊ Check-in/out၊ သန့်ရှင်းရေးပြီးပြီ၊ ဖျက်သိမ်းမှု အားလုံး လုပ်လို့ရပါတယ်။ အင်တာနက်ပြန်ရရင် Google Sheet ထဲ အလိုအလျောက် တင်ပေးပါမယ်။',
          'iPhone / ဝက်ဘ်ဘရောက်ဇာ: ပိတ်ထားရင် Google Sheet ထဲ မတက်ပါဘူး။ အင်တာနက်ပြန်ရတဲ့အခါ ဖုန်းအက်ပ် / ဝက်ဘ်ကို တစ်ခါ ပြန်ဖွင့်ပေးမှ ဘိုကင်တွေ တက်ပါမယ်။',
          'Android ဖုန်းအက်ပ်: ပိတ်ထားလည်း အင်တာနက်ပြန်ရတာနဲ့ အလိုအလျောက် တင်ပေးပါတယ်။',
        ],
      },
      {
        title: '၅။ အခန်း ထပ်နေရင်',
        tone: 'alert' as const,
        swatches: [],
        lines: [
          'သိမ်းပြီးနောက် "တခြားဝန်ထမ်းက ဒီအခန်းကို အရင်ယူထားပြီးပါပြီ" လို့ ပေါ်လာရင် တခြားအခန်းကို ပြောင်းပေးပါ။',
          '[cloud] ပုံ ရှိနေသေးရင် ဖုန်းအက်ပ် / ဝက်ဘ်ဘရောက်ဇာ မှတ်တမ်းဒေတာကို မဖျက်ပါနဲ့။',
          '(ကုဒ် ၆ လုံး ကြည့်ရှုရန်သာ အကောင့်က ကြည့်ရုံပဲ ရပါတယ်။)',
        ],
      },
    ],
    viewerHelpSubtitle: 'အခန်းစာရင်းနှင့် အချိန်ဇယား ကြည့်ရန် အကျဉ်း',
    viewerSwatchesBasic: [
      {colorClass: 'bg-[#2F6690]', label: 'အပြာ – ဘိုကင်ရှိ'},
      {colorClass: 'bg-[#4C7A56]', label: 'အစိမ်း – Check-in ဝင်ပြီး'},
      {colorClass: 'bg-[#B5483C]', label: 'အနီ – Check-out ထွက်ပြီး'},
      {colorClass: 'bg-[#B45A78]', label: 'ပန်းရောင် – သန့်ရှင်းရေးပြီး'},
      {colorClass: 'border border-[#CFCBC2] bg-[#E6EBE1]', label: 'အစိမ်းနု – အခန်းလွတ်'},
    ],
    viewerHelpItems: [
      {
        title: '၁။ ပြက္ခဒိန်က အရောင်တွေ',
        tone: 'default' as const,
        lines: [
          'ဧည့်သည်နာမည်ကို နှိပ်ရင် Check-in/out ရက်စွဲ၊ အထူးတောင်းဆိုချက်နဲ့ အခန်းအခြေအနေကို ကြည့်လို့ရပါတယ်။',
        ],
      },
      {
        title: '၂။ ဒီအကောင့်နဲ့ ဘာတွေလုပ်လို့ရလဲ',
        tone: 'default' as const,
        lines: [
          'အချိန်ဇယား: ဘယ်အခန်းတွေ ဧည့်သည်ရှိလဲ (အစိမ်း)၊ သန့်ရှင်းရေးလုပ်ဖို့ Check-out ထွက်ပြီးပြီလဲ (အနီ)၊ သန့်ရှင်းရေးပြီးပြီလဲ (ပန်းရောင်) ဆိုတာ ကြည့်လို့ရပါတယ်။',
          'ဘိုကင်: ဘိုကင်အသစ်ထည့်၊ ပြင်၊ ဖျက်တာတွေကို ဧည့်ကြိုဝန်ထမ်းကပဲ လုပ်လို့ရပါတယ်။',
        ],
      },
      {
        title: '၃။ နေ့စဉ် လုပ်ဆောင်ရမည့်စာရင်း',
        tone: 'default' as const,
        lines: [
          'အခန်းအခြေအနေ: ဧည့်သည်ရောက်လာရင် Check-in ဝင်မည် နှိပ်ပါ။ ထွက်သွားရင် Check-out ထွက်မည် ပြောင်းပါ။ အခန်းသန့်ရှင်းရေး ပြီးရင် သန့်ရှင်းရေးပြီးပြီ ပြောင်းပေးပါ။',
          'အထူးတောင်းဆိုချက်: အခန်းတိုင်းအတွက် အထူးတောင်းဆိုချက်ကို သေချာဖတ်ပေးပါ။',
        ],
      },
      {
        title: '၄။ အင်တာနက်ရှိတုန်း ကြိုပြင်ထားပါ (အရေးကြီး)',
        tone: 'important' as const,
        lines: [
          'အင်တာနက်ရှိတုန်း ကုဒ် ၆ လုံးနဲ့ အကောင့်ဝင်ထားပါ။',
          'သိမ်းထားတဲ့ အချိန်ဇယား မပျောက်စေဖို့ "ထွက်မည်" မနှိပ်ပါနဲ့။',
          'နောက်လ ပြက္ခဒိန်ကိုလည်း တစ်ခါ ဖွင့်ထားရင် ရှေ့လအခန်းတွေပါ ဖုန်းထဲမှာ သိမ်းထားပေးပါမယ်။',
        ],
      },
      {
        title: '၅။ အင်တာနက် မရှိရင်',
        tone: 'default' as const,
        lines: [
          'ဖုန်းထဲ သိမ်းထားပြီးသား အခန်းအချိန်ဇယားတွေနဲ့ အထူးတောင်းဆိုချက်တွေကို ဆက်ကြည့်လို့ရပါတယ်။',
          'ဧည့်ကြိုက အသစ်ထည့်လိုက်တဲ့ ဘိုကင်တွေကိုတော့ အင်တာနက်ပြန်ရမှ မြင်ရပါမယ်။',
          'အင်တာနက်ပြန်ရရင် ဖုန်းအက်ပ်ကို တစ်ခါ ဖွင့်လိုက်တာနဲ့ နောက်ဆုံးအခန်းစာရင်းအသစ်တွေ တက်လာပါမယ်။',
        ],
      },
    ],
  },
} as const;

export type TranslationDict = (typeof TRANSLATIONS)['en'];

export function translateStatus(status: string, lang: AppLanguage): string {
  const dict = TRANSLATIONS[lang];
  if (status === 'Pending') return dict.statusPending;
  if (status === 'Confirmed') return dict.statusConfirmed;
  if (status === 'Checked-in') return dict.statusCheckedIn;
  if (status === 'Checked-out') return dict.statusCheckedOut;
  if (status === 'Clean') return dict.statusClean;
  return status;
}

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export const LanguageProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [lang, setLangState] = useState<AppLanguage>(() => getStoredLanguage());

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'my' ? 'my' : 'en';
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang: setLangState,
      t: TRANSLATIONS[lang] as TranslationDict,
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
