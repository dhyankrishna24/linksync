import React, { useState } from 'react';
import {
  ClipboardCheck,
  Copy,
  Send,
  Trash2,
  Check,
  RefreshCw,
  Clock,
  Sparkles
} from 'lucide-react';
import { ClipboardItem } from '../types';

interface ClipboardViewProps {
  currentClipboard: string;
  history: ClipboardItem[];
  autoSync: boolean;
  onToggleAutoSync: (enabled: boolean) => void;
  onSendToPhone: (text: string) => void;
  onCopyToDesktop: (text: string) => void;
  onClearHistory: () => void;
}

export const ClipboardView: React.FC<ClipboardViewProps> = ({
  currentClipboard,
  history,
  autoSync,
  onToggleAutoSync,
  onSendToPhone,
  onCopyToDesktop,
  onClearHistory
}) => {
  const [manualInput, setManualInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleManualSend = () => {
    if (manualInput.trim()) {
      onSendToPhone(manualInput.trim());
      setManualInput('');
    }
  };

  const handleCopy = (id: string, text: string) => {
    onCopyToDesktop(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="p-8 max-w-5xl mx-auto h-full flex flex-col space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-indigo-400" /> Clipboard Syncing
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Bidirectional real-time clipboard sync between Windows and your Android phone.
          </p>
        </div>

        {/* Auto Sync Toggle */}
        <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-2xl shadow-sm">
          <div className="flex flex-col text-right">
            <span className="text-xs font-semibold text-white">Auto Sync</span>
            <span className="text-[10px] text-slate-400">
              {autoSync ? 'Live Bidirectional' : 'Paused'}
            </span>
          </div>
          <button
            onClick={() => onToggleAutoSync(!autoSync)}
            className={`w-11 h-6 rounded-full transition-colors relative ${
              autoSync ? 'bg-indigo-600' : 'bg-slate-700'
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                autoSync ? 'right-1' : 'left-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Active Clipboard Box & Quick Push */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 shrink-0">
        {/* Current Active Clipboard */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Current Windows Clipboard
              </span>
              <button
                onClick={() => handleCopy('current', currentClipboard)}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
              >
                {copiedId === 'current' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>Copy</span>
              </button>
            </div>
            <p className="text-xs text-slate-200 font-mono break-all whitespace-pre-wrap max-h-24 overflow-y-auto">
              {currentClipboard || 'Clipboard is currently empty'}
            </p>
          </div>
          <div className="text-[10px] text-slate-500 mt-2">
            Length: {currentClipboard.length} characters
          </div>
        </div>

        {/* Manual Push to Phone */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
              Push Custom Text to Phone
            </span>
            <textarea
              rows={2}
              placeholder="Type or paste any text to push immediately to your phone clipboard..."
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>
          <div className="flex justify-end mt-2">
            <button
              onClick={handleManualSend}
              disabled={!manualInput.trim()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" /> Send to Phone Clipboard
            </button>
          </div>
        </div>
      </div>

      {/* Clipboard History List */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-slate-400" /> Clipboard History ({history.length})
          </h3>
          {history.length > 0 && (
            <button
              onClick={onClearHistory}
              className="text-xs text-slate-500 hover:text-rose-400 flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear History
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
          {history.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-start justify-between gap-4 transition-all hover:border-slate-700"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                      item.source === 'phone'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    From {item.source}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </span>
                </div>
                <p className="text-xs text-slate-300 font-mono break-all whitespace-pre-wrap line-clamp-3">
                  {item.text}
                </p>
              </div>

              <button
                onClick={() => handleCopy(item.id, item.text)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
                title="Copy to Windows Clipboard"
              >
                {copiedId === item.id ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}

          {history.length === 0 && (
            <div className="h-48 flex flex-col items-center justify-center text-slate-500 text-xs">
              No clipboard history yet. Copy any text on your phone or PC to see it sync here!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
