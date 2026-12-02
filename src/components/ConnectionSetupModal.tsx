import React, {useState} from 'react';
import {Check, Copy, X} from 'lucide-react';
import {APPS_SCRIPT_DOPOST_BRIDGE} from '../lib/appscriptBridgeCode';
import {probeAppsScriptConnection} from '../lib/appscriptClient';
import {DEFAULT_APPS_SCRIPT_URL, saveWorkspaceMeta} from '../lib/offlineDb';

interface ConnectionSetupModalProps {
  open: boolean;
  scriptUrl: string;
  onClose: () => void;
  onScriptUrlSaved: (nextUrl: string) => void;
}

export const ConnectionSetupModal: React.FC<ConnectionSetupModalProps> = ({
  open,
  scriptUrl,
  onClose,
  onScriptUrlSaved,
}) => {
  const [urlInput, setUrlInput] = useState(scriptUrl || DEFAULT_APPS_SCRIPT_URL);
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ok: boolean; text: string} | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleTestAndSave = async () => {
    const trimmed = urlInput.trim() || DEFAULT_APPS_SCRIPT_URL;
    await saveWorkspaceMeta({scriptUrl: trimmed});
    onScriptUrlSaved(trimmed);
    setChecking(true);
    setStatusMsg(null);
    try {
      const res = await probeAppsScriptConnection(trimmed);
      setStatusMsg({
        ok: res.bridgeInstalled,
        text: res.bridgeInstalled
          ? 'Connected! Your Apps Script now works automatically online & offline.'
          : res.message || 'Paste the code below into your Apps Script Code.gs and deploy a new version.',
      });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not reach Apps Script.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(APPS_SCRIPT_DOPOST_BRIDGE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-auto rounded-2xl border-t-4 border-[#B08D57] bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#3A3A3A]">
              One-Time Apps Script Connection
            </h3>
            <p className="mt-1 text-xs text-[#6F6A60]">
              Once added, everything updates and uploads automatically in the background.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#6F6A60] hover:bg-[#F2F1EE]"
            aria-label="Close setup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-4 space-y-2 text-sm text-[#3A3A3A]">
          <li>
            <strong>1.</strong> Open your Google Sheet → <strong>Extensions</strong> → <strong>Apps Script</strong>.
          </li>
          <li>
            <strong>2.</strong> Scroll to the bottom of <code className="rounded bg-[#F2F1EE] px-1">Code.gs</code> and
            paste the code below.
          </li>
          <li>
            <strong>3.</strong> Click <strong>Deploy → Manage deployments → Edit → New version → Deploy</strong>.
          </li>
        </ol>

        <div className="mt-4 rounded-xl border border-[#DAD8D3] bg-[#FBFAF8] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#3A3A3A]">Apps Script Code</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#3A3A3A] px-3 text-xs font-bold text-white hover:bg-[#58585C]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
          <pre className="font-mono-tabular mt-2.5 max-h-56 overflow-auto rounded-lg bg-[#2B2B2B] p-3 text-[11px] leading-relaxed text-[#F2F1EE]">
            {APPS_SCRIPT_DOPOST_BRIDGE}
          </pre>
        </div>

        <div className="mt-4 space-y-2">
          <label className="block text-xs font-bold text-[#3A3A3A]">Apps Script Web App Link</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="font-mono-tabular min-h-[42px] flex-1 rounded-xl border-2 border-[#D3D0C9] px-3 text-xs text-[#222222] focus:border-[#B08D57] focus:outline-none"
            />
            <button
              type="button"
              disabled={checking}
              onClick={handleTestAndSave}
              className="min-h-[42px] rounded-xl bg-[#4C7A56] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
            >
              {checking ? 'Checking...' : 'Test Connection'}
            </button>
          </div>
          {statusMsg && (
            <div
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                statusMsg.ok ? 'bg-[#E6EBE1] text-[#4C7A56]' : 'bg-[#FCEBE9] text-[#B5483C]'
              }`}
            >
              {statusMsg.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
