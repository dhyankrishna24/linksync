import React, { useState, useEffect } from 'react';
import { Sidebar, ViewType } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { NotificationsView } from './components/NotificationsView';
import { MessagesView } from './components/MessagesView';
import { CallsView } from './components/CallsView';
import { PhotosView } from './components/PhotosView';
import { ScreenMirrorView } from './components/ScreenMirrorView';
import { FilesView } from './components/FilesView';
import { ClipboardView } from './components/ClipboardView';
import { ContactsView } from './components/ContactsView';
import { SettingsView } from './components/SettingsView';
import { PairingModal } from './components/PairingModal';
import {
  DeviceInfo,
  NotificationItem,
  SmsThread,
  CallLogItem,
  ActiveCallState,
  PhotoItem,
  ContactItem,
  ClipboardItem
} from './types';
import { api } from './services/api';

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isPairingOpen, setIsPairingOpen] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [smsThreads, setSmsThreads] = useState<SmsThread[]>([]);
  const [callLogs, setCallLogs] = useState<CallLogItem[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);

  // Clipboard state
  const [clipboardText, setClipboardText] = useState('');
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardItem[]>([]);
  const [autoSyncClipboard, setAutoSyncClipboard] = useState(true);

  // Connection feedback state
  const [connectionStatus, setConnectionStatus] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);

  // Initial load & connection listeners
  useEffect(() => {
    // Start background UDP discovery immediately on launch
    if ((window as any).linksync?.discoverDevices) {
      (window as any).linksync.discoverDevices();
      (window as any).linksync.onDeviceDiscovered?.((dev: DeviceInfo) => {
        if (!isConnected && dev && dev.ip) {
          setConnectionStatus(`Found phone: ${dev.name} (${dev.ip}). Connecting...`);
          connectToTarget(dev.ip, dev.httpPort, dev.wsPort);
        }
      });
    }

    // Check saved IP or default to 192.168.1.33
    const savedIp = localStorage.getItem('linksync_target_ip');
    const targetIp = (savedIp && savedIp !== '127.0.0.1') ? savedIp : '192.168.1.33';
    connectToTarget(targetIp);

    // Watch Windows clipboard
    if ((window as any).linksync?.onClipboardChanged) {
      const cleanupClip = (window as any).linksync.onClipboardChanged((newText: string) => {
        if (!newText || newText === clipboardText) return;
        setClipboardText(newText);
        setClipboardHistory((prev) => [
          { id: Date.now().toString(), text: newText, source: 'desktop', timestamp: Date.now() },
          ...prev.slice(0, 49)
        ]);

        if (autoSyncClipboard && isConnected) {
          api.sendWsAction('SEND_CLIPBOARD', { text: newText, source: 'desktop' });
        }
      });
      return cleanupClip;
    }
  }, []);

  const connectToTarget = async (ip: string, httpPort = 8080, wsPort = 8088) => {
    setIsConnecting(true);
    setConnectionStatus(`Connecting to ${ip}:${httpPort}...`);
    localStorage.setItem('linksync_target_ip', ip);
    api.setTarget(ip, httpPort, wsPort);

    // Try HTTP status probe to verify reachability
    try {
      const status = await api.getStatus();
      if (status && (status.name || status.model)) {
        setDevice(status);
        setIsConnected(true);
        setConnectionStatus(`Connected to ${status.name || status.model} (${ip})`);
        setIsConnecting(false);
        refreshAllData();
        return;
      }
    } catch (_) {
      setConnectionStatus(`Could not reach ${ip}:${httpPort}. Make sure LinkSync is open on phone and on the same Wi-Fi.`);
      setIsConnecting(false);
    }

    // Listen to WebSocket connection state
    api.on('connection', ({ connected }) => {
      setIsConnected(connected);
      if (connected) {
        setIsConnecting(false);
        setConnectionStatus(`Connected to ${ip}!`);
        refreshAllData();
      }
    });

    // Listen to device info
    api.on('DEVICE_CONNECTED', (info: DeviceInfo) => {
      setDevice(info);
      setIsConnected(true);
      setIsConnecting(false);
      setConnectionStatus(`Connected to ${info.name || 'Phone'}`);
    });

    // Listen to incoming clipboard from phone!
    api.on('CLIPBOARD_UPDATE', (payload: any) => {
      const text = payload.text;
      if (text) {
        setClipboardText(text);
        if ((window as any).linksync?.writeClipboard) {
          (window as any).linksync.writeClipboard(text);
        }
        setClipboardHistory((prev) => [
          { id: Date.now().toString(), text, source: 'phone', timestamp: Date.now() },
          ...prev.slice(0, 49)
        ]);
      }
    });

    // Notifications
    api.on('NOTIFICATION_POSTED', (notif: NotificationItem) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n.key !== notif.key)]);
      if ((window as any).linksync?.showNotification) {
        (window as any).linksync.showNotification(notif.appName, `${notif.title}: ${notif.text}`);
      }
    });

    api.on('NOTIFICATION_REMOVED', ({ key }: { key: string }) => {
      setNotifications((prev) => prev.filter((n) => n.key !== key));
    });

    // SMS
    api.on('SMS_RECEIVED', (msg: any) => {
      refreshSms();
      if ((window as any).linksync?.showNotification) {
        (window as any).linksync.showNotification(`New SMS from ${msg.address}`, msg.body);
      }
    });

    // Calls
    api.on('CALL_STATE_CHANGED', (state: ActiveCallState) => {
      setActiveCall(state);
      if (state.state === 'ringing') {
        setIsRinging(true);
        if ((window as any).linksync?.showNotification) {
          (window as any).linksync.showNotification(
            'Incoming Phone Call',
            `Call from ${state.callerName || state.incomingNumber}`
          );
        }
      } else if (state.state === 'idle') {
        setIsRinging(false);
        refreshCalls();
      }
    });

    // Telemetry
    api.on('TELEMETRY_UPDATE', (update: any) => {
      setDevice((prev) => (prev ? { ...prev, ...update } : null));
    });
  };

  const refreshAllData = async () => {
    try {
      const [status, notifs, threads, logs, photoList, contactList, clip] = await Promise.allSettled([
        api.getStatus(),
        api.getNotifications(),
        api.getSmsThreads(),
        api.getCallLogs(),
        api.getPhotos(60, 0),
        api.getContacts(),
        api.getClipboard()
      ]);

      if (status.status === 'fulfilled') setDevice(status.value);
      if (notifs.status === 'fulfilled') setNotifications(notifs.value);
      if (threads.status === 'fulfilled') setSmsThreads(threads.value);
      if (logs.status === 'fulfilled') setCallLogs(logs.value);
      if (photoList.status === 'fulfilled') setPhotos(photoList.value);
      if (contactList.status === 'fulfilled') setContacts(contactList.value);
      if (clip.status === 'fulfilled' && clip.value) setClipboardText(clip.value);
    } catch (_) {}
  };

  const refreshSms = async () => {
    try {
      const threads = await api.getSmsThreads();
      setSmsThreads(threads);
    } catch (_) {}
  };

  const refreshCalls = async () => {
    try {
      const logs = await api.getCallLogs();
      setCallLogs(logs);
    } catch (_) {}
  };

  const handleSendClipboard = async (text: string) => {
    await api.setClipboard(text);
    api.sendWsAction('SEND_CLIPBOARD', { text, source: 'desktop' });
    setClipboardText(text);
    if ((window as any).linksync?.writeClipboard) {
      (window as any).linksync.writeClipboard(text);
    }
  };

  const handleToggleFindPhone = async () => {
    const res = await api.toggleFindPhone();
    setIsRinging(res.isRinging);
  };

  const handleSetRingMode = async (mode: 'normal' | 'vibrate' | 'silent') => {
    await api.setRingMode(mode);
    setDevice((prev) => (prev ? { ...prev, ringerMode: mode } : null));
  };

  const handleToggleFlashlight = async () => {
    const next = !isTorchOn;
    try {
      const ok = await api.toggleTorch(next);
      if (ok) setIsTorchOn(next);
    } catch (_) {}
  };

  const handleReplyNotification = async (key: string, text: string) => {
    await api.replyNotification(key, text);
  };

  const handleDismissNotification = async (key: string) => {
    await api.dismissNotification(key);
    setNotifications((prev) => prev.filter((n) => n.key !== key));
  };

  const handleSendMessage = async (address: string, body: string) => {
    await api.sendSms(address, body);
    refreshSms();
  };

  const handleDialNumber = async (number: string) => {
    await api.dialNumber(number);
  };

  const handleDeletePhoto = async (id: string) => {
    await api.deletePhoto(id);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  const handleUsbConnect = async () => {
    setIsConnecting(true);
    setConnectionStatus('Checking for phone connected via USB cable (ADB)...');
    try {
      if ((window as any).linksync?.connectUsbAdb) {
        const res = await (window as any).linksync.connectUsbAdb();
        if (res.success) {
          setConnectionStatus(`USB connection established (${res.device}). Connecting...`);
          connectToTarget('127.0.0.1');
        } else {
          setConnectionStatus(res.error || 'No phone detected over USB. Enable USB Debugging in Developer Options.');
          setIsConnecting(false);
        }
      } else {
        setConnectionStatus('Desktop bridge unavailable for USB ADB.');
        setIsConnecting(false);
      }
    } catch (err: any) {
      setConnectionStatus(`USB ADB error: ${err.message}`);
      setIsConnecting(false);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Sidebar Navigation */}
      <Sidebar
        currentView={currentView}
        onSelectView={setCurrentView}
        device={device}
        isConnected={isConnected}
        onOpenPairing={() => setIsPairingOpen(true)}
        notificationCount={notifications.length}
        unreadSmsCount={smsThreads.filter((t) => t.unreadCount > 0).length}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Status & Controls Bar */}
        <TopBar
          device={device}
          isConnected={isConnected}
          isRinging={isRinging}
          onToggleFindPhone={handleToggleFindPhone}
          onSetRingMode={handleSetRingMode}
          onToggleFlashlight={handleToggleFlashlight}
          isTorchOn={isTorchOn}
          onRefresh={refreshAllData}
        />

        {/* View Switcher */}
        <main className="flex-1 overflow-hidden relative">
          {currentView === 'dashboard' && (
            <DashboardView
              device={device}
              isConnected={isConnected}
              notifications={notifications}
              smsThreads={smsThreads}
              photos={photos}
              clipboardText={clipboardText}
              onSendClipboard={handleSendClipboard}
              onNavigate={setCurrentView}
              onReplyNotification={handleReplyNotification}
              onDismissNotification={handleDismissNotification}
              onOpenPhoto={() => setCurrentView('photos')}
              onConnectIp={(ip) => connectToTarget(ip)}
              onConnectUsb={handleUsbConnect}
              onOpenPairing={() => setIsPairingOpen(true)}
              connectionStatus={connectionStatus}
              isConnecting={isConnecting}
            />
          )}

          {currentView === 'notifications' && (
            <NotificationsView
              notifications={notifications}
              onReply={handleReplyNotification}
              onDismiss={handleDismissNotification}
            />
          )}

          {currentView === 'messages' && (
            <MessagesView
              threads={smsThreads}
              onSendMessage={handleSendMessage}
              onDial={handleDialNumber}
            />
          )}

          {currentView === 'calls' && (
            <CallsView
              callLogs={callLogs}
              activeCall={activeCall}
              onDial={handleDialNumber}
            />
          )}

          {currentView === 'photos' && (
            <PhotosView
              photos={photos}
              onRefresh={refreshAllData}
              onDeletePhoto={handleDeletePhoto}
            />
          )}

          {currentView === 'mirror' && (
            <ScreenMirrorView isConnected={isConnected} />
          )}

          {currentView === 'files' && (
            <FilesView
              onOpenFolder={(path) => (window as any).linksync?.openFolder?.(path)}
            />
          )}

          {currentView === 'clipboard' && (
            <ClipboardView
              currentClipboard={clipboardText}
              history={clipboardHistory}
              autoSync={autoSyncClipboard}
              onToggleAutoSync={setAutoSyncClipboard}
              onSendToPhone={handleSendClipboard}
              onCopyToDesktop={(text) => {
                (window as any).linksync?.writeClipboard?.(text);
              }}
              onClearHistory={() => setClipboardHistory([])}
            />
          )}

          {currentView === 'contacts' && (
            <ContactsView
              contacts={contacts}
              onDial={handleDialNumber}
              onComposeSms={() => setCurrentView('messages')}
            />
          )}

          {currentView === 'settings' && (
            <SettingsView
              autoSyncClipboard={autoSyncClipboard}
              onToggleAutoSync={setAutoSyncClipboard}
              onOpenFolder={() => (window as any).linksync?.openFolder?.()}
            />
          )}
        </main>
      </div>

      {/* Pairing & Discovery Modal */}
      <PairingModal
        isOpen={isPairingOpen}
        onClose={() => setIsPairingOpen(false)}
        onConnect={(ip, http, ws) => connectToTarget(ip, http, ws)}
      />
    </div>
  );
};
