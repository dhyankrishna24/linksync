export interface DeviceInfo {
  id: string;
  name: string;
  model: string;
  androidVersion: string;
  ip: string;
  port?: number;
  httpPort?: number;
  wsPort?: number;
  batteryLevel: number;
  isCharging: boolean;
  chargingType: 'ac' | 'usb' | 'wireless' | 'none';
  wifiSsid: string;
  wifiSignalLevel: number;
  carrierName: string;
  networkType: string;
  ringerMode: 'normal' | 'vibrate' | 'silent';
  isDndActive: boolean;
  paired: boolean;
  connected: boolean;
}

export interface NotificationItem {
  id: string;
  key: string;
  packageName: string;
  appName: string;
  title: string;
  text: string;
  subText?: string;
  timestamp: number;
  canReply: boolean;
  icon?: string; // base64 or url
}

export interface SmsMessage {
  id: string;
  threadId: string;
  address: string;
  contactName?: string;
  body: string;
  date: number;
  type: 'inbox' | 'sent' | 'draft' | 'outbox';
  read: boolean;
}

export interface SmsThread {
  threadId: string;
  address: string;
  contactName?: string;
  snippet: string;
  date: number;
  unreadCount: number;
}

export interface CallLogItem {
  id: string;
  number: string;
  name?: string;
  type: 'incoming' | 'outgoing' | 'missed' | 'rejected';
  date: number;
  durationSeconds: number;
}

export interface ActiveCallState {
  state: 'ringing' | 'offhook' | 'idle';
  incomingNumber?: string;
  callerName?: string;
  timestamp?: number;
}

export interface PhotoItem {
  id: string;
  displayName: string;
  dateTaken: number;
  sizeBytes: number;
  mimeType: string;
  width: number;
  height: number;
  thumbnailUrl: string;
  fullUrl: string;
}

export interface FileTransferItem {
  id: string;
  name: string;
  size: number;
  progress: number;
  speed: string;
  status: 'pending' | 'transferring' | 'completed' | 'failed';
  direction: 'upload' | 'download';
  timestamp: number;
}

export interface ClipboardItem {
  id: string;
  text: string;
  source: 'phone' | 'desktop';
  timestamp: number;
}

export interface ContactItem {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string;
  photoUri?: string;
}

export interface MediaPlaybackState {
  isPlaying: boolean;
  trackTitle: string;
  artist: string;
  album: string;
  durationMs: number;
  positionMs: number;
}
