import socket
import json
import threading
import time
from typing import Callable, Dict, List, Optional

DISCOVERY_PORT = 53535

class DeviceDiscovery:
    def __init__(self, port: int = DISCOVERY_PORT):
        self.port = port
        self.discovered_devices: Dict[str, dict] = {}
        self._listeners: List[Callable[[dict], None]] = []
        self._running = False
        self._socket: Optional[socket.socket] = None
        self._listen_thread: Optional[threading.Thread] = None

    def add_listener(self, callback: Callable[[dict], None]):
        self._listeners.append(callback)

    def start(self):
        if self._running:
            return
        self._running = True
        try:
            self._socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            self._socket.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            self._socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            # Bind to 0.0.0.0 on an ephemeral or port 0 for receiving replies
            self._socket.bind(('0.0.0.0', 0))
            self._socket.settimeout(1.0)
        except Exception as e:
            print(f"[Discovery] Failed to bind discovery socket: {e}")
            return

        self._listen_thread = threading.Thread(
            target=self._listen_loop,
            daemon=True,
            name="LinkSyncUdpDiscovery"
        )
        self._listen_thread.start()

    def stop(self):
        self._running = False
        if self._socket:
            try:
                self._socket.close()
            except Exception:
                pass
            self._socket = None

    def broadcast_ping(self):
        """Send broadcast ping to local network on port 53535."""
        if not self._running or not self._socket:
            self.start()

        message = json.dumps({"type": "LINKSYNC_DISCOVERY_PING", "client": "desktop"}).encode('utf-8')
        try:
            # Broadcast to standard LAN broadcast address
            self._socket.sendto(message, ('<broadcast>', self.port))
            self._socket.sendto(message, ('255.255.255.255', self.port))
        except Exception as e:
            print(f"[Discovery] Broadcast ping warning: {e}")

    def _listen_loop(self):
        while self._running and self._socket:
            try:
                data, addr = self._socket.recvfrom(4096)
                text = data.decode('utf-8', errors='ignore').strip()
                if "LINKSYNC_DISCOVERY_PONG" in text or "device" in text:
                    parsed = json.loads(text)
                    device_info = parsed.get("device", parsed)
                    # Ensure IP is captured
                    if not device_info.get("ip"):
                        device_info["ip"] = addr[0]

                    ip = device_info.get("ip") or addr[0]
                    self.discovered_devices[ip] = device_info

                    for listener in self._listeners:
                        try:
                            listener(device_info)
                        except Exception as e:
                            print(f"[Discovery] Listener error: {e}")
            except socket.timeout:
                continue
            except Exception:
                if not self._running:
                    break
                time.sleep(0.1)

    def get_devices(self) -> List[dict]:
        return list(self.discovered_devices.values())

discovery = DeviceDiscovery()
