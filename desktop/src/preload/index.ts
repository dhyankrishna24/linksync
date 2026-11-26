import { contextBridge, ipcRenderer } from 'electron';

export interface LinkSyncApi {
  readClipboard: () => Promise<string>;
  writeClipboard: (text: string) => Promise<void>;
  showNotification: (title: string, body: string) => Promise<void>;
  saveFile: (defaultName: string, buffer: ArrayBuffer) => Promise<string | null>;
  openFolder: (path: string) => Promise<void>;
  startAutoClipboardSync: () => void;
  stopAutoClipboardSync: () => void;
  onClipboardChanged: (callback: (text: string) => void) => () => void;
  discoverDevices: () => Promise<any[]>;
  onDeviceDiscovered: (callback: (device: any) => void) => () => void;
}

const api: LinkSyncApi = {
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  writeClipboard: (text: string) => ipcRenderer.invoke('clipboard:write', text),
  showNotification: (title: string, body: string) => ipcRenderer.invoke('notification:show', { title, body }),
  saveFile: (defaultName: string, buffer: ArrayBuffer) => ipcRenderer.invoke('file:save', { defaultName, buffer }),
  openFolder: (path: string) => ipcRenderer.invoke('file:openFolder', path),
  startAutoClipboardSync: () => ipcRenderer.send('clipboard:startSync'),
  stopAutoClipboardSync: () => ipcRenderer.send('clipboard:stopSync'),
  onClipboardChanged: (callback) => {
    const handler = (_: any, text: string) => callback(text);
    ipcRenderer.on('clipboard:changed', handler);
    return () => ipcRenderer.removeListener('clipboard:changed', handler);
  },
  discoverDevices: () => ipcRenderer.invoke('discovery:scan'),
  onDeviceDiscovered: (callback) => {
    const handler = (_: any, device: any) => callback(device);
    ipcRenderer.on('discovery:found', handler);
    return () => ipcRenderer.removeListener('discovery:found', handler);
  }
};

contextBridge.exposeInMainWorld('linksync', api);
