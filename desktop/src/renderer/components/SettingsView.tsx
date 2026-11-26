import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  Bell,
  ClipboardCheck,
  FolderOpen,
  Volume2,
  Monitor,
  ShieldCheck,
  Info
} from 'lucide-react';

interface SettingsViewProps {
  autoSyncClipboard: boolean;
  onToggleAutoSync: (val: boolean) => void;
  onOpenFolder: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  autoSyncClipboard,
  onToggleAutoSync,
  onOpenFolder
}) => {
  const [playNotificationSounds, setPlayNotificationSounds] = useState(true);
  const [startAtLogin, setStartAtLogin] = useState(true);
  const [minimizeToTray, setMinimizeToTray] = useState(true);

  return (
    <div className="p-8 max-w-4xl mx-auto h-full flex flex-col space-y-6 overflow-y-auto">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 text-indigo-400" /> Settings & Preferences
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Customize sync behaviors, notifications, and storage locations.
        </p>
      </div>

      {/* Settings Sections */}
      <div className="space-y-4">
        {/* Clipboard Sync Settings */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-indigo-400" /> Clipboard Synchronization
          </h3>

          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-slate-200">Continuous Auto-Sync</h4>
              <p className="text-[11px] text-slate-400">
                Immediately sync text copied on PC to phone, and vice-versa.
              </p>
            </div>
            <button
              onClick={() => onToggleAutoSync(!autoSyncClipboard)}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                autoSyncClipboard ? 'bg-indigo-600' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                  autoSyncClipboard ? 'right-1' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Notifications & Sounds */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-400" /> Windows Toast Notifications
          </h3>

          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-slate-200">Show Incoming Call Alerts</h4>
              <p className="text-[11px] text-slate-400">
                Display high-priority pop-ups on PC when phone rings.
              </p>
            </div>
            <button className="w-11 h-6 rounded-full bg-indigo-600 transition-colors relative">
              <div className="w-4 h-4 rounded-full bg-white absolute top-1 right-1" />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-slate-200">Play Notification Sounds</h4>
              <p className="text-[11px] text-slate-400">
                Play an audible chime when phone notifications arrive on PC.
              </p>
            </div>
            <button
              onClick={() => setPlayNotificationSounds(!playNotificationSounds)}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                playNotificationSounds ? 'bg-indigo-600' : 'bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                  playNotificationSounds ? 'right-1' : 'left-1'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Storage & Files */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-indigo-400" /> File Storage
          </h3>

          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-slate-200">LinkSync Downloads Folder</h4>
              <p className="text-[11px] text-slate-400">
                Default location for files and photos received from phone.
              </p>
            </div>
            <button
              onClick={onOpenFolder}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition-colors"
            >
              Open Folder
            </button>
          </div>
        </div>

        {/* About & System */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-400" /> About LinkSync Pro
          </h3>
          <p className="text-xs text-slate-400">Version 1.0.0 (Windows Native + Electron)</p>
          <p className="text-[11px] text-slate-500">
            Open-source cross-platform Microsoft Phone Link alternative with end-to-end LAN encryption.
          </p>
        </div>
      </div>
    </div>
  );
};
