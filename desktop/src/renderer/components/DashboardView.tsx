import React, { useState } from 'react';
import {
  Bell,
  MessageSquare,
  Phone,
  Image as ImageIcon,
  Smartphone,
  FolderSync,
  Clipboard,
  Send,
  ArrowRight,
  BatteryCharging,
  Wifi,
  Usb,
  Search,
  AlertCircle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { DeviceInfo, NotificationItem, SmsThread, PhotoItem } from '../types';
import { ViewType } from './Sidebar';

interface DashboardViewProps {
  device: DeviceInfo | null;
  isConnected: boolean;
  notifications: NotificationItem[];
  smsThreads: SmsThread[];
  photos: PhotoItem[];
  clipboardText: string;
  onSendClipboard: (text: string) => void;
  onNavigate: (view: ViewType) => void;
  onReplyNotification: (key: string, text: string) => void;
  onDismissNotification: (key: string) => void;
  onOpenPhoto: (photo: PhotoItem) => void;
  onConnectIp?: (ip: string) => void;
  onConnectUsb?: () => void;
  onOpenPairing?: () => void;
  connectionStatus?: string;
  isConnecting?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  device,
  isConnected,
  notifications,
  smsThreads,
  photos,
  clipboardText,
  onSendClipboard,
  onNavigate,
  onReplyNotification,
  onDismissNotification,
  onOpenPhoto,
  onConnectIp,
  onConnectUsb,
  onOpenPairing,
  connectionStatus,
  isConnecting
}) => {
  const [clipInput, setClipInput] = useState('');
  const [manualIp, setManualIp] = useState('192.168.1.33');
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});

  const handleSendClip = () => {
    if (clipInput.trim()) {
      onSendClipboard(clipInput.trim());
      setClipInput('');
    }
  };

  const handleReply = (key: string) => {
    const text = replyInputs[key]?.trim();
    if (text) {
      onReplyNotification(key, text);
      setReplyInputs((prev) => ({ ...prev, [key]: '' }));
    }
  };

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto overflow-y-auto h-full">
      {/* Welcome & Quick Status */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            {isConnected ? `Connected to ${device?.name}` : 'Welcome to LinkSync'}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {isConnected
              ? 'All features active: clipboard syncing, notification mirroring, calls, SMS, and screen stream.'
              : 'Connect your phone to sync your clipboard, calls, notifications, and photos.'}
          </p>
        </div>
      </div>

      {/* Prominent Quick Connect Card when NOT connected */}
      {!isConnected && (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-950/70 via-slate-900 to-indigo-950/40 border border-indigo-500/40 shadow-xl space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold">
                <Wifi className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Connect Your Android Phone</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  1. Open the LinkSync app on your Android phone &nbsp;•&nbsp; 2. Ensure phone and PC are on the same Wi-Fi
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex-1 min-w-[280px]">
              <input
                type="text"
                placeholder="Enter Phone IP shown on phone screen (e.g. 192.168.1.34)"
                value={manualIp}
                onChange={(e) => setManualIp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && manualIp.trim() && onConnectIp?.(manualIp.trim())}
                className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
            </div>

            <button
              onClick={() => manualIp.trim() && onConnectIp?.(manualIp.trim())}
              disabled={isConnecting || !manualIp.trim()}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors shadow-md shadow-indigo-600/30"
            >
              {isConnecting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5" />}
              Connect Wi-Fi
            </button>

            <button
              onClick={() => onConnectUsb?.()}
              disabled={isConnecting}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition-colors"
              title="Plug your phone into PC with USB Cable and enable USB Debugging"
            >
              <Usb className="w-3.5 h-3.5 text-emerald-400" /> Connect via USB
            </button>

            <button
              onClick={() => onOpenPairing?.()}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-400 text-xs font-semibold rounded-xl flex items-center gap-1.5 border border-slate-700 transition-colors"
            >
              <Search className="w-3.5 h-3.5" /> Full Scanner / QR
            </button>
          </div>

          {connectionStatus && (
            <div className="text-xs px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{connectionStatus}</span>
            </div>
          )}
        </div>
      )}

      {/* Primary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Real-time Clipboard Card */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                  <Clipboard className="w-4 h-4" />
                </div>
                <h3 className="font-semibold text-white text-base">Live Clipboard</h3>
              </div>
              <button
                onClick={() => onNavigate('clipboard')}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium"
              >
                History <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 font-mono break-all max-h-24 overflow-y-auto">
              {clipboardText || 'Clipboard is currently empty.'}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              placeholder="Push text to phone clipboard..."
              value={clipInput}
              onChange={(e) => setClipInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendClip()}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              onClick={handleSendClip}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
            >
              <Send className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Quick Actions Card */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm flex flex-col justify-between">
          <h3 className="font-semibold text-white text-base mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onNavigate('mirror')}
              className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-left transition-all group"
            >
              <Smartphone className="w-5 h-5 text-indigo-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-semibold text-slate-200">Screen Mirror</div>
              <div className="text-[11px] text-slate-400">Stream phone screen</div>
            </button>
            <button
              onClick={() => onNavigate('files')}
              className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-left transition-all group"
            >
              <FolderSync className="w-5 h-5 text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-semibold text-slate-200">Send Files</div>
              <div className="text-[11px] text-slate-400">Instant wireless drop</div>
            </button>
            <button
              onClick={() => onNavigate('calls')}
              className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-left transition-all group"
            >
              <Phone className="w-5 h-5 text-amber-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-semibold text-slate-200">Dial Phone</div>
              <div className="text-[11px] text-slate-400">Make call from PC</div>
            </button>
            <button
              onClick={() => onNavigate('photos')}
              className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 text-left transition-all group"
            >
              <ImageIcon className="w-5 h-5 text-violet-400 mb-2 group-hover:scale-110 transition-transform" />
              <div className="text-xs font-semibold text-slate-200">Photo Gallery</div>
              <div className="text-[11px] text-slate-400">Browse camera roll</div>
            </button>
          </div>
        </div>

        {/* Device Health / Stats */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-white text-base">Phone Status</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
              Online
            </span>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Model:</span>
              <span className="text-slate-200 font-medium">{device?.model || 'Android Phone'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">OS Version:</span>
              <span className="text-slate-200 font-medium">Android {device?.androidVersion || '14'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Battery Level:</span>
              <span className="text-slate-200 font-semibold">{device?.batteryLevel || 0}%</span>
            </div>
            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all"
                style={{ width: `${device?.batteryLevel || 0}%` }}
              />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Wi-Fi: {device?.wifiSsid || 'Connected'}</span>
            <span>IP: {device?.ip || '127.0.0.1'}</span>
          </div>
        </div>
      </div>

      {/* Notifications & Messages Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Notifications */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-indigo-400" />
              <h3 className="font-semibold text-white text-base">Recent Notifications</h3>
            </div>
            <button
              onClick={() => onNavigate('notifications')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
            >
              View all ({notifications.length}) <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3">
            {notifications.slice(0, 3).map((item) => (
              <div
                key={item.key}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 flex flex-col gap-2"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider">
                      {item.appName}
                    </span>
                    <h4 className="text-xs font-semibold text-slate-200 mt-0.5">{item.title}</h4>
                    <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{item.text}</p>
                  </div>
                  <button
                    onClick={() => onDismissNotification(item.key)}
                    className="text-slate-500 hover:text-slate-300 text-xs"
                    title="Dismiss"
                  >
                    ×
                  </button>
                </div>

                {item.canReply && (
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      placeholder={`Reply via ${item.appName}...`}
                      value={replyInputs[item.key] || ''}
                      onChange={(e) =>
                        setReplyInputs({ ...replyInputs, [item.key]: e.target.value })
                      }
                      onKeyDown={(e) => e.key === 'Enter' && handleReply(item.key)}
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      onClick={() => handleReply(item.key)}
                      className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}

            {notifications.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">No active notifications</div>
            )}
          </div>
        </div>

        {/* Recent SMS Messages */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-indigo-400" />
              <h3 className="font-semibold text-white text-base">Recent Conversations</h3>
            </div>
            <button
              onClick={() => onNavigate('messages')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
            >
              Open Messages <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3">
            {smsThreads.slice(0, 3).map((thread) => (
              <div
                key={thread.threadId}
                onClick={() => onNavigate('messages')}
                className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 hover:border-slate-700 cursor-pointer transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-800 text-indigo-400 flex items-center justify-center font-bold text-xs uppercase">
                    {(thread.contactName || thread.address).slice(0, 2)}
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">
                      {thread.contactName || thread.address}
                    </h4>
                    <p className="text-xs text-slate-400 line-clamp-1">{thread.snippet}</p>
                  </div>
                </div>
                <span className="text-[10px] text-slate-500">
                  {new Date(thread.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}

            {smsThreads.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">No recent SMS messages</div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Photos Row */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-indigo-400" />
            <h3 className="font-semibold text-white text-base">Recent Photos</h3>
          </div>
          <button
            onClick={() => onNavigate('photos')}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
          >
            Browse all photos <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {photos.slice(0, 6).map((photo) => (
            <div
              key={photo.id}
              onClick={() => onOpenPhoto(photo)}
              className="aspect-square rounded-xl overflow-hidden bg-slate-950 border border-slate-800 hover:border-indigo-500/50 cursor-pointer transition-all hover:scale-[1.02]"
            >
              <img
                src={photo.thumbnailUrl}
                alt={photo.displayName}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          ))}

          {photos.length === 0 && (
            <div className="col-span-full py-8 text-center text-xs text-slate-500">
              No photos loaded yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
