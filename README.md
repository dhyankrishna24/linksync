# LinkSync Pro 📱⚡💻

> The ultimate open-source Microsoft Phone Link & KDE Connect alternative with full feature parity, bidirectional clipboard syncing, screen mirroring with touch control, notification quick replies, SMS, phone calls, photo gallery, and wireless file transfer.

[![Compile LinkSync (Android & Desktop)](https://github.com/dhyankrishna24/linksync/actions/workflows/compile.yml/badge.svg)](https://github.com/dhyankrishna24/linksync/actions/workflows/compile.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-indigo.svg)](LICENSE)
[![Android](https://img.shields.io/badge/Android-8.0%2B%20(API%2026--35)-emerald.svg)](https://developer.android.com)
[![Desktop](https://img.shields.io/badge/Desktop-Windows%20%7C%20Linux%20%7C%20macOS-blue.svg)](https://www.electronjs.org/)

---

## 🚀 Features Matrix

| Feature | Microsoft Phone Link | KDE Connect | **LinkSync Pro** |
| :--- | :---: | :---: | :---: |
| **Bidirectional Clipboard Sync** | ✅ (Samsung only) | ✅ | **✅ (All Android devices)** |
| **Notification Mirroring** | ✅ | ✅ | **✅ (With App Icons & Times)** |
| **Inline Quick Replies** | ✅ | ⚠️ Limited | **✅ (WhatsApp, Telegram, SMS, Slack, etc.)** |
| **SMS Threads & Messaging** | ✅ | ✅ | **✅ (Real-time Delivery & Compose)** |
| **Phone Calls & Dialer** | ✅ (Bluetooth required) | ❌ | **✅ (In-App DTMF Dialer & Call History)** |
| **Active Incoming Call Alert** | ✅ | ⚠️ Basic | **✅ (Caller ID & Accept/Decline)** |
| **Live Screen Mirroring** | ✅ (Select devices) | ❌ | **✅ (Real-time 30+ FPS Canvas Stream)** |
| **Mouse / Touch Gesture Control** | ✅ (Select devices) | ❌ | **✅ (Tap, Swipe, Back, Home via Accessibility)** |
| **Photo & Media Gallery** | ✅ | ❌ | **✅ (High-Res Browser, Lightbox, One-click Save)** |
| **Wireless File Transfer** | ⚠️ Limited | ✅ | **✅ (Drag & Drop to Downloads/LinkSync)** |
| **Find My Phone** | ❌ | ✅ | **✅ (Loud Alarm & Vibration, ignores silent)** |
| **Device Telemetry** | ✅ | ✅ | **✅ (Battery %, Charging type, Wi-Fi SSID, Carrier)** |
| **Ringer Mode Controls** | ⚠️ Read-only | ❌ | **✅ (Normal, Vibrate, Silent Toggles)** |
| **Torch / Flashlight Control** | ❌ | ❌ | **✅ (One-click Toggle)** |
| **Zero-Config Discovery** | ❌ (Microsoft Account) | ✅ | **✅ (Local UDP Broadcast + QR Code)** |
| **Compilation via GitHub Actions**| ❌ | ❌ | **✅ (Automated Multi-platform CI/CD)** |

---

## 🏗️ Architecture

```
┌───────────────────────────────────────────────┐
│              LinkSync Android App             │
│   (Kotlin • Jetpack Compose • API 26-35)      │
│                                               │
│  ├─ LinkSyncForegroundService (Core Loop)     │
│  ├─ LinkSyncHttpServer (REST API on :8080)    │
│  ├─ LinkSyncWebSocketServer (Real-time :8088) │
│  ├─ UdpDiscoveryServer (LAN Discovery :53535) │
│  ├─ ClipboardMonitor (Dual Clip Watcher)      │
│  ├─ NotificationCollectorService (Mirror/Act) │
│  ├─ ScreenMirrorService (MediaProjection)     │
│  └─ RemoteAccessibilityService (Touch Control)│
└───────────────────────▲───────────────────────┘
                        │ Local Wi-Fi / Hotspot
                        │ (HTTP REST + WebSockets + UDP)
┌───────────────────────▼───────────────────────┐
│              LinkSync Desktop App             │
│    (Electron • React 18 • TypeScript • Vite)  │
│                                               │
│  ├─ Electron Main Process (Tray & Windows API)│
│  ├─ Native Windows Clipboard Poller & Watcher │
│  ├─ Native Windows Toast Notifications        │
│  ├─ High-speed File Transfer Receiver         │
│  └─ React Fluent Dashboard & Canvas Streamer  │
└───────────────────────────────────────────────┘
```

---

## 📦 What's Included

### 1. Android Application (`android/`)
- **Native Modern Architecture**: Built in Kotlin using Jetpack Compose, Material 3, and Kotlin Coroutines.
- **Persistent Foreground Service**: Keeps connection alive reliably in background without being killed by Android battery optimization.
- **Embedded High-Performance Servers**:
  - `NanoHTTPD` on port `8080` for REST requests, photo thumbnail streaming, and file uploads.
  - `Java-WebSocket` on port `8088` for event streaming (telemetry, clipboard sync, notifications, and screen frames).
  - `UdpDiscoveryServer` on port `53535` for automatic zero-configuration discovery on the local network.
- **Full System Integrations**:
  - `NotificationListenerService` with `RemoteInput` quick reply support.
  - `Telephony` & `SmsManager` integration.
  - `MediaProjection` screen capture service with frame compression.
  - `AccessibilityService` for remote mouse clicks and swipe gestures.
  - `MediaStore` photo gallery queries.

### 2. Desktop Application (`desktop/`)
- **Cross-Platform Electron + React**: Built with React 18, TypeScript, Tailwind CSS, and Lucide icons.
- **Native Clipboard Synchronization**: Automatic bidirectional syncing with history.
- **Screen Mirroring Viewer**: Canvas-based frame renderer with virtual Android navigation buttons (Back, Home, Recents).
- **In-App Dialer & SMS Messenger**: iMessage/Phone Link style layout.
- **Wireless File Transfer Drawer**: Drag-and-drop to send files directly to phone.

### 3. GitHub Actions Workflows (`.github/workflows/`)
- `compile.yml`: Automatically compiles the Android APK and Windows Desktop binary on every push or manual trigger, uploading downloadable artifacts directly to GitHub.

---

## 🛠️ GitHub Actions Compilation

This project is configured to compile automatically using GitHub Actions:

1. Push your repository to GitHub.
2. Navigate to **Actions** in your GitHub repository.
3. The **Compile LinkSync (Android & Desktop)** workflow will automatically trigger:
   - **`compile-android`**: Sets up JDK 17 & Android SDK 35, compiles the APK with `./gradlew assembleDebug`, and uploads `LinkSync-Android-Debug-APK`.
   - **`compile-desktop`**: Sets up Node 20, runs `npm run build && npm run build:electron`, packages the Windows binary, and uploads `LinkSync-Desktop-Windows`.
4. Download the compiled artifacts directly from the GitHub Actions run summary!

---

## 💻 Local Development & Building

### Prerequisites
- **Node.js** (v18+) & **npm**
- **Java Development Kit (JDK 17+)**
- **Android SDK** (Platforms 34/35)

### Android App
```bash
cd android
./gradlew assembleDebug
```
The output APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

### Desktop App
```bash
cd desktop
npm install
npm run dev          # Run in development mode
npm run package      # Build Windows installer/portable binary
```

---

## 📄 License
MIT License. Created by [dhyankrishna24](https://github.com/dhyankrishna24).
