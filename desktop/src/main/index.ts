import { app, BrowserWindow, ipcMain, clipboard, Notification, shell, Tray, Menu } from 'electron';
import path from 'path';
import fs from 'fs';
import os from 'os';
import dgram from 'dgram';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let lastClipboardText = '';
let clipboardSyncInterval: NodeJS.Timeout | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0f172a',
    title: 'LinkSync - Phone Link Pro',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Clipboard listeners & synchronization
function startClipboardWatcher() {
  if (clipboardSyncInterval) return;
  lastClipboardText = clipboard.readText();
  clipboardSyncInterval = setInterval(() => {
    const current = clipboard.readText();
    if (current && current !== lastClipboardText) {
      lastClipboardText = current;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('clipboard:changed', current);
      }
    }
  }, 400);
}

function stopClipboardWatcher() {
  if (clipboardSyncInterval) {
    clearInterval(clipboardSyncInterval);
    clipboardSyncInterval = null;
  }
}

// UDP Discovery for LAN phones
function startLanDiscovery() {
  const client = dgram.createSocket('udp4');
  client.bind(() => {
    client.setBroadcast(true);
    const message = Buffer.from(JSON.stringify({ type: 'LINKSYNC_DISCOVERY_PING', client: 'desktop' }));
    client.send(message, 0, message.length, 53535, '255.255.255.255', (err) => {
      if (err) console.error('Discovery broadcast error:', err);
    });
  });

  client.on('message', (msg, rinfo) => {
    try {
      const data = JSON.parse(msg.toString());
      if (data.type === 'LINKSYNC_DISCOVERY_PONG' && data.device) {
        if (!data.device.ip || data.device.ip === '127.0.0.1') {
          data.device.ip = rinfo.address;
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('discovery:found', data.device);
        }
      }
    } catch (e) {
      console.error('Error parsing discovery response:', e);
    }
  });

  setTimeout(() => {
    try { client.close(); } catch (_) {}
  }, 5000);
}

// IPC Handlers
ipcMain.handle('clipboard:read', () => {
  return clipboard.readText();
});

ipcMain.handle('clipboard:write', (_, text: string) => {
  lastClipboardText = text;
  clipboard.writeText(text);
  return true;
});

ipcMain.handle('notification:show', (_, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({
      title,
      body,
      silent: false
    }).show();
  }
  return true;
});

ipcMain.handle('file:save', async (_, { defaultName, buffer }) => {
  const downloadDir = path.join(os.homedir(), 'Downloads', 'LinkSync');
  if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
  }
  const filePath = path.join(downloadDir, defaultName);
  await fs.promises.writeFile(filePath, Buffer.from(buffer));
  return filePath;
});

ipcMain.handle('file:openFolder', async (_, targetPath: string) => {
  if (targetPath) {
    shell.showItemInFolder(targetPath);
  } else {
    const downloadDir = path.join(os.homedir(), 'Downloads', 'LinkSync');
    shell.openPath(downloadDir);
  }
});

ipcMain.on('clipboard:startSync', () => {
  startClipboardWatcher();
});

ipcMain.on('clipboard:stopSync', () => {
  stopClipboardWatcher();
});

ipcMain.handle('discovery:scan', async () => {
  startLanDiscovery();
  return [];
});

app.whenReady().then(() => {
  createWindow();
  startClipboardWatcher();
  startLanDiscovery();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  stopClipboardWatcher();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
