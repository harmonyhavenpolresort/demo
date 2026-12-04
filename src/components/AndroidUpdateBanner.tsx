import React from 'react';
import {Download, ExternalLink, Sparkles, X} from 'lucide-react';
import {openAndroidExternalUrl} from '../lib/androidSyncBridge';
import type {AndroidApkUpdateInfo} from '../lib/apkUpdate';
import {useLanguage} from '../lib/i18n';

interface AndroidUpdateBannerProps {
  update: AndroidApkUpdateInfo;
  onDismiss: () => void;
}

export const AndroidUpdateBanner: React.FC<AndroidUpdateBannerProps> = ({update, onDismiss}) => {
  const {lang, t} = useLanguage();
  const releaseNotes = lang === 'my' ? update.notesMy || update.notesEn : update.notesEn || update.notesMy;

  return (
    <div className="shrink-0 border-b border-[#D8C7A4] bg-[#F7F1E6] px-3 py-2.5 text-xs text-[#3A3A3A] sm:px-6">
      <div className="mx-auto flex max-w-[1440px] items-start justify-between gap-2.5 sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#B08D57]/15 text-[#9C7A46]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="font-bold text-[#3A3A3A]">{t.apkUpdateTitle(update.versionName)}</div>
            <p className="leading-relaxed text-[#58585C]">{t.apkUpdateBody}</p>
            {releaseNotes && (
              <p className="font-medium text-[#6F5732]">{releaseNotes}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openAndroidExternalUrl(update.apkUrl)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#B08D57] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#9C7A46]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.apkUpdateDownloadBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => openAndroidExternalUrl(update.pageUrl)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#B08D57]/55 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#6F5732] transition-colors hover:bg-[#EFE7D6]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.apkUpdateOpenPageBtn}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6F6A60] transition-colors hover:bg-[#EAE1CF] hover:text-[#3A3A3A]"
          aria-label={t.apkUpdateDismissAria}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
