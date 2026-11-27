import {
  DeviceInfo,
  NotificationItem,
  SmsThread,
  SmsMessage,
  CallLogItem,
  PhotoItem,
  ContactItem,
  ClipboardItem
} from '../types';

export class LinkSyncApiClient {
  private baseUrl: string = 'http://192.168.1.33:8080';
  private wsUrl: string = 'ws://192.168.1.33:8088';
  private ws: WebSocket | null = null;
  private eventListeners: Map<string, Set<(data: any) => void>> = new Map();
  private reconnectTimer: any = null;

  constructor() {}

  setTarget(ip: string, httpPort: number = 8080, wsPort: number = 8088) {
    this.baseUrl = `http://${ip}:${httpPort}`;
    this.wsUrl = `ws://${ip}:${wsPort}`;
    this.connectWebSocket();
  }

  connectWebSocket() {
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
    }

    try {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.onopen = () => {
        this.emit('connection', { connected: true });
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      };

      this.ws.onclose = () => {
        this.emit('connection', { connected: false });
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.emit('connection', { connected: false });
      };

      this.ws.onmessage = (event) => {
        try {
          const envelope = JSON.parse(event.data);
          let payload = envelope.data;
          try {
            payload = JSON.parse(envelope.data);
          } catch (_) {}
          this.emit(envelope.type, payload);
        } catch (e) {
          console.error('Error handling WebSocket message:', e);
        }
      };
    } catch (e) {
      console.error('Failed to connect WebSocket:', e);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (!this.reconnectTimer) {
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        this.connectWebSocket();
      }, 3500);
    }
  }

  on(event: string, callback: (data: any) => void) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
    return () => {
      this.eventListeners.get(event)?.delete(callback);
    };
  }

  private emit(event: string, data: any) {
    this.eventListeners.get(event)?.forEach((cb) => {
      try { cb(data); } catch (e) { console.error(e); }
    });
  }

  sendWsAction(type: string, data: any) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const message = JSON.stringify({
        type,
        data: typeof data === 'string' ? data : JSON.stringify(data)
      });
      this.ws.send(message);
    }
  }

  // Resilient fetch: attempts direct connection first; on CORS/Private Network block falls back to local Python proxy
  private async safeFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
    const directUrl = `${this.baseUrl}${endpoint}`;
    try {
      const res = await fetch(directUrl, options);
      if (res.ok || res.status < 400) {
        return res;
      }
    } catch (_) {}

    // Fallback via desktop proxy
    const proxyUrl = `/proxy?url=${encodeURIComponent(directUrl)}`;
    return fetch(proxyUrl, options);
  }

  // HTTP API Calls
  async getStatus(): Promise<DeviceInfo> {
    const res = await this.safeFetch('/api/status');
    return res.json();
  }

  async getClipboard(): Promise<string> {
    const res = await this.safeFetch('/api/clipboard');
    const data = await res.json();
    return data.text || '';
  }

  async setClipboard(text: string): Promise<boolean> {
    const res = await this.safeFetch('/api/clipboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const data = await res.json();
    return data.success;
  }

  async getNotifications(): Promise<NotificationItem[]> {
    const res = await this.safeFetch('/api/notifications');
    return res.json();
  }

  async dismissNotification(key: string): Promise<boolean> {
    const res = await this.safeFetch(`/api/notifications/dismiss?key=${encodeURIComponent(key)}`, {
      method: 'POST'
    });
    const data = await res.json();
    return data.success;
  }

  async replyNotification(key: string, message: string): Promise<boolean> {
    const res = await this.safeFetch('/api/notifications/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, message })
    });
    const data = await res.json();
    return data.success;
  }

  async getSmsThreads(): Promise<SmsThread[]> {
    const res = await this.safeFetch('/api/sms/threads');
    return res.json();
  }

  async getSmsMessages(threadId: string): Promise<SmsMessage[]> {
    const res = await this.safeFetch(`/api/sms/messages?threadId=${encodeURIComponent(threadId)}`);
    return res.json();
  }

  async sendSms(address: string, message: string): Promise<boolean> {
    const res = await this.safeFetch('/api/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ address, message })
    });
    const data = await res.json();
    return data.success;
  }

  async getCallLogs(): Promise<CallLogItem[]> {
    const res = await this.safeFetch('/api/calls');
    return res.json();
  }

  async dialNumber(number: string): Promise<boolean> {
    const res = await this.safeFetch('/api/calls/dial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ number })
    });
    const data = await res.json();
    return data.success;
  }

  async getContacts(query?: string): Promise<ContactItem[]> {
    const url = query ? `/api/contacts?q=${encodeURIComponent(query)}` : `/api/contacts`;
    const res = await this.safeFetch(url);
    return res.json();
  }

  async getPhotos(limit: number = 60, offset: number = 0): Promise<PhotoItem[]> {
    const res = await this.safeFetch(`/api/photos?limit=${limit}&offset=${offset}`);
    const data: PhotoItem[] = await res.json();
    return data.map((item) => ({
      ...item,
      thumbnailUrl: `${this.baseUrl}${item.thumbnailUrl}`,
      fullUrl: `${this.baseUrl}${item.fullUrl}`
    }));
  }

  async deletePhoto(id: string): Promise<boolean> {
    const res = await this.safeFetch(`/api/photos/${id}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    return data.success;
  }

  async uploadFile(file: File, onProgress?: (percent: number) => void): Promise<boolean> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('filename', file.name);

    const xhr = new XMLHttpRequest();
    return new Promise((resolve, reject) => {
      xhr.open('POST', `${this.baseUrl}/api/files/upload`);
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            onProgress(Math.round((e.loaded / e.total) * 100));
          }
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(true);
        } else {
          // Fallback via desktop proxy
          const proxyXhr = new XMLHttpRequest();
          proxyXhr.open('POST', `/proxy?url=${encodeURIComponent(`${this.baseUrl}/api/files/upload?filename=${encodeURIComponent(file.name)}`)}`);
          proxyXhr.onload = () => {
            if (proxyXhr.status >= 200 && proxyXhr.status < 300) {
              resolve(true);
            } else {
              reject(new Error(proxyXhr.statusText));
            }
          };
          proxyXhr.onerror = () => reject(new Error('Upload failed'));
          proxyXhr.send(formData);
        }
      };
      xhr.onerror = () => {
        const proxyXhr = new XMLHttpRequest();
        proxyXhr.open('POST', `/proxy?url=${encodeURIComponent(`${this.baseUrl}/api/files/upload?filename=${encodeURIComponent(file.name)}`)}`);
        proxyXhr.onload = () => {
          if (proxyXhr.status >= 200 && proxyXhr.status < 300) {
            resolve(true);
          } else {
            reject(new Error('Proxy upload failed'));
          }
        };
        proxyXhr.onerror = () => reject(new Error('Network error during upload'));
        proxyXhr.send(formData);
      };
      xhr.send(formData);
    });
  }

  async toggleFindPhone(): Promise<{ isRinging: boolean }> {
    const res = await this.safeFetch('/api/control/find-phone', { method: 'POST' });
    return res.json();
  }

  async setRingMode(mode: 'normal' | 'vibrate' | 'silent'): Promise<boolean> {
    const res = await this.safeFetch(`/api/control/ring-mode?mode=${mode}`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }

  async toggleTorch(enabled: boolean): Promise<boolean> {
    const res = await this.safeFetch(`/api/control/torch?enabled=${enabled}`, { method: 'POST' });
    const data = await res.json();
    return data.success;
  }

  sendTouchEvent(action: string, x: number = 0, y: number = 0, endX: number = 0, endY: number = 0) {
    this.sendWsAction('TOUCH_EVENT', { action, x, y, endX, endY });
  }
}

export const api = new LinkSyncApiClient();
