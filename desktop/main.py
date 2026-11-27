import os
import sys

# Ensure both current directory and parent directory are on sys.path
_current_dir = os.path.dirname(os.path.abspath(__file__))
_parent_dir = os.path.dirname(_current_dir)
for _p in (_current_dir, _parent_dir):
    if _p and _p not in sys.path:
        sys.path.insert(0, _p)

import json
import time
import subprocess
import threading
import webview

try:
    from desktop.clipboard_helper import clipboard
    from desktop.discovery import discovery
    from desktop.server import LocalAppServer
except ModuleNotFoundError:
    from clipboard_helper import clipboard
    from discovery import discovery
    from server import LocalAppServer

class DesktopApi:
    """Exposed to JavaScript running in WebView2."""

    def __init__(self):
        self.window: webview.Window = None

    def set_window(self, win: webview.Window):
        self.window = win

    def write_clipboard(self, text: str) -> bool:
        """Write text to Windows clipboard."""
        return clipboard.set_text(text)

    def get_clipboard(self) -> str:
        """Read text from Windows clipboard."""
        return clipboard.get_text()

    def discover_devices(self) -> list:
        """Trigger UDP LAN broadcast ping to find Android phones running LinkSync."""
        discovery.broadcast_ping()
        return discovery.get_devices()

    def connect_usb_adb(self) -> dict:
        """Forward ports via ADB and connect over USB."""
        try:
            res = subprocess.run(["adb", "devices"], capture_output=True, text=True, timeout=5)
            lines = [l.strip() for l in res.stdout.strip().splitlines() if l.strip() and not l.startswith("*")]
            devices = [l.split()[0] for l in lines[1:] if "device" in l and not "offline" in l]
            if not devices:
                return {
                    "success": False,
                    "error": "No phone detected via USB. Enable 'USB Debugging' in Developer Options on your phone and plug in USB cable."
                }

            subprocess.run(["adb", "forward", "tcp:8080", "tcp:8080"], check=True, timeout=5)
            subprocess.run(["adb", "forward", "tcp:8088", "tcp:8088"], check=True, timeout=5)
            return {"success": True, "ip": "127.0.0.1", "device": devices[0]}
        except Exception as e:
            return {"success": False, "error": str(e)}

    def open_folder(self, folder_path: str = "") -> bool:
        """Open downloads directory or specified folder in Windows Explorer."""
        try:
            if not folder_path:
                target = os.path.join(os.path.expanduser("~"), "Downloads", "LinkSync")
                os.makedirs(target, exist_ok=True)
                folder_path = target
            else:
                os.makedirs(folder_path, exist_ok=True)

            if sys.platform == "win32":
                os.startfile(folder_path)
            else:
                subprocess.Popen(["xdg-open", folder_path])
            return True
        except Exception as e:
            print(f"[DesktopApi] open_folder error: {e}")
            return False

    def show_notification(self, title: str, message: str) -> bool:
        """Show native Windows notification."""
        def _notify():
            try:
                if sys.platform == "win32":
                    ps_cmd = (
                        f"[reflection.assembly]::loadwithpartialname('System.Windows.Forms') | Out-Null; "
                        f"$notify = New-Object System.Windows.Forms.NotifyIcon; "
                        f"$notify.Icon = [System.Drawing.SystemIcons]::Information; "
                        f"$notify.Visible = $True; "
                        f"$notify.ShowBalloonTip(3000, '{title}', '{message}', [System.Windows.Forms.ToolTipIcon]::Info)"
                    )
                    subprocess.Popen(
                        ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps_cmd],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL
                    )
            except Exception as e:
                print(f"[DesktopApi] Notification warning: {e}")

        threading.Thread(target=_notify, daemon=True).start()
        return True


def start_app():
    # 1. Start local embedded HTTP server
    server = LocalAppServer()
    port = server.start()

    api = DesktopApi()

    # 2. Start UDP Discovery
    discovery.start()
    discovery.broadcast_ping()

    # 3. Setup window
    window = webview.create_window(
        title="LinkSync - Phone Link Pro",
        url=server.url,
        js_api=api,
        width=1220,
        height=820,
        min_size=(900, 600),
        background_color='#020617',
        text_select=False
    )
    api.set_window(window)

    # 4. Connect clipboard updates to WebView
    def handle_desktop_clipboard(text: str):
        try:
            safe_text = json.dumps(text)
            window.evaluate_js(f"window.__dispatchDesktopClipboard && window.__dispatchDesktopClipboard({safe_text});")
        except Exception:
            pass

    clipboard.add_listener(handle_desktop_clipboard)
    clipboard.start_watching(interval_sec=0.35)

    # 5. Connect discovery updates to WebView
    def handle_discovered_device(dev: dict):
        try:
            safe_dev = json.dumps(dev)
            window.evaluate_js(f"window.__dispatchDeviceDiscovered && window.__dispatchDeviceDiscovered({safe_dev});")
        except Exception:
            pass

    discovery.add_listener(handle_discovered_device)

    # 6. Start GUI loop
    try:
        # Edge WebView2 is the default and preferred engine on Windows
        webview.start(debug=False)
    except Exception as e:
        print(f"[LinkSync] WebView initialization note: {e}")
        # Fallback to browser if webview window is closed or unsupported
        import webbrowser
        webbrowser.open(server.url)
    finally:
        clipboard.stop_watching()
        discovery.stop()
        server.stop()

if __name__ == '__main__':
    start_app()
