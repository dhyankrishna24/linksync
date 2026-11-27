import socket
import json
import threading
import time
import re
import subprocess
import urllib.request
from typing import Callable, Dict, List, Optional

DISCOVERY_PORT = 53535

def get_broadcast_addresses() -> List[str]:
    """Calculate broadcast addresses for all active local IPv4 interfaces."""
    broadcasts = ['255.255.255.255', '<broadcast>']
    try:
        import psutil
        for _, addrs in psutil.net_if_addrs().items():
            for addr in addrs:
                if addr.family == socket.AF_INET and not addr.address.startswith('127.'):
                    ip = addr.address
                    mask = addr.netmask or '255.255.255.0'
                    if not ip.startswith('169.254.') and not ip.startswith('100.'):
                        ip_parts = [int(x) for x in ip.split('.')]
                        mask_parts = [int(x) for x in mask.split('.')]
                        bcast = [(ip_parts[i] | (~mask_parts[i] & 0xFF)) for i in range(4)]
                        broadcasts.append('.'.join(str(x) for x in bcast))
    except Exception:
        pass
    return list(set(broadcasts))

def get_arp_ips() -> List[str]:
    """Extract active local IP addresses from system ARP table."""
    try:
        output = subprocess.check_output(['arp', '-a'], text=True, timeout=2)
        ips = re.findall(r'(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', output)
        candidates = []
        for ip in set(ips):
            if (
                not ip.startswith('127.') and
                not ip.startswith('169.254.') and
                not ip.startswith('224.') and
                not ip.startswith('239.') and
                not ip.endswith('.255') and
                not ip.endswith('.1')
            ):
                candidates.append(ip)
        return candidates
    except Exception:
        return []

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
        """Send broadcast ping across all subnets and unicast probe active ARP IPs."""
        if not self._running or not self._socket:
            self.start()

        message = json.dumps({"type": "LINKSYNC_DISCOVERY_PING", "client": "desktop"}).encode('utf-8')
        
        # 1. Broadcast across all interface broadcast addresses
        for bcast in get_broadcast_addresses():
            try:
                self._socket.sendto(message, (bcast, self.port))
            except Exception:
                pass

        # 2. Unicast to candidate IPs from ARP table in background
        threading.Thread(target=self._probe_arp_ips, args=(message,), daemon=True).start()

    def _probe_arp_ips(self, ping_message: bytes):
        candidate_ips = get_arp_ips()
        for ip in candidate_ips:
            try:
                if self._socket:
                    self._socket.sendto(ping_message, (ip, self.port))
            except Exception:
                pass

            # Quick HTTP probe on port 8080
            try:
                url = f"http://{ip}:8080/api/status"
                req = urllib.request.Request(url, headers={'User-Agent': 'LinkSync-Desktop'})
                with urllib.request.urlopen(req, timeout=0.8) as resp:
                    if resp.status == 200:
                        data = json.loads(resp.read().decode('utf-8'))
                        if "name" in data or "model" in data:
                            data["ip"] = ip
                            self._handle_discovered(data)
            except Exception:
                pass

    def _handle_discovered(self, device_info: dict):
        ip = device_info.get("ip")
        if not ip:
            return
        self.discovered_devices[ip] = device_info
        for listener in self._listeners:
            try:
                listener(device_info)
            except Exception as e:
                print(f"[Discovery] Listener error: {e}")

    def _listen_loop(self):
        while self._running and self._socket:
            try:
                data, addr = self._socket.recvfrom(4096)
                text = data.decode('utf-8', errors='ignore').strip()
                if "LINKSYNC_DISCOVERY_PONG" in text or "device" in text:
                    parsed = json.loads(text)
                    device_info = parsed.get("device", parsed)
                    if not device_info.get("ip"):
                        device_info["ip"] = addr[0]
                    self._handle_discovered(device_info)
            except socket.timeout:
                continue
            except Exception:
                if not self._running:
                    break
                time.sleep(0.1)

    def get_devices(self) -> List[dict]:
        return list(self.discovered_devices.values())

discovery = DeviceDiscovery()
