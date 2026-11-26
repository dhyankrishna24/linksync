import { app, BrowserWindow, ipcMain, clipboard, Notification, shell, Tray, Menu } from 'electron';
import path from 'path';
import fs from 'fs';
import os from 'os';
import dgram from 'dgram';

// Disable Chromium security blocks for local LAN connections (phone REST + WebSocket)
app.commandLine.appendSwitch('disable-web-security');
app.commandLine.appendSwitch('disable-features', 'BlockInsecurePrivateNetworkRequests');
app.commandLine.appendSwitch('allow-insecure-localhost', 'true');

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let lastClipboardText = '';
let clipboardSyncInterval: NodeJS.Timeout | null = null;

function getPreloadPath(): string {
  const candidates = [
    path.join(__dirname, '../preload/index.js'),
    path.join(__dirname, '..', 'preload', 'index.js'),
    path.join(app.getAppPath(), 'dist-electron', 'preload', 'index.js')
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return path.join(__dirname, '../preload/index.js');
}

function getHtmlPath(): string {
  const candidates = [
    path.join(__dirname, '../../dist/index.html'),
    path.join(__dirname, '..', '..', 'dist', 'index.html'),
    path.join(app.getAppPath(), 'dist', 'index.html'),
    path.join(__dirname, '../dist/index.html')
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return path.join(app.getAppPath(), 'dist', 'index.html');
}

function createWindow() {
  const preloadPath = getPreloadPath();
  const htmlPath = getHtmlPath();

  console.log('[LinkSync] Initializing Desktop Window');
  console.log('[LinkSync] App path:', app.getAppPath());
  console.log('[LinkSync] __dirname:', __dirname);
  console.log('[LinkSync] Preload:', preloadPath);
  console.log('[LinkSync] HTML:', htmlPath);

  mainWindow = new BrowserWindow({
    width: 1240,
    height: 840,
    minWidth: 920,
    minHeight: 620,
    backgroundColor: '#0f172a',
    title: 'LinkSync - Phone Link Pro',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      allowRunningInsecureContent: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(htmlPath).catch((err) => {
      console.error('[LinkSync] loadFile error:', err);
      // Fallback try loading with alternate path
      const fallback = path.join(app.getAppPath(), 'dist', 'index.html');
      mainWindow?.loadFile(fallback);
    });
  }

  // Press F12 or Ctrl+Shift+I to toggle DevTools
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key === 'I')) {
      mainWindow?.webContents.toggleDevTools();
    }
  });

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
  try {
    const client = dgram.createSocket('udp4');
    client.bind(() => {
      try {
        client.setBroadcast(true);
        const message = Buffer.from(JSON.stringify({ type: 'LINKSYNC_DISCOVERY_PING', client: 'desktop' }));
        client.send(message, 0, message.length, 53535, '255.255.255.255', (err) => {
          if (err) console.error('[LinkSync] Discovery broadcast error:', err);
        });
      } catch (err) {
        console.error('[LinkSync] Broadcast setup error:', err);
      }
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
        console.error('[LinkSync] Error parsing discovery response:', e);
      }
    });

    setTimeout(() => {
      try { client.close(); } catch (_) {}
    }, 6000);
  } catch (e) {
    console.error('[LinkSync] UDP socket initialization error:', e);
  }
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
  if (targetPath && fs.existsSync(targetPath)) {
    shell.showItemInFolder(targetPath);
  } else {
    const downloadDir = path.join(os.homedir(), 'Downloads', 'LinkSync');
    if (!fs.existsSync(downloadDir)) fs.mkdirSync(downloadDir, { recursive: true });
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
