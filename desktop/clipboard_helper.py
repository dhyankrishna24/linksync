import sys
import time
import threading
import ctypes
from ctypes import wintypes
from typing import Callable, Optional

# Win32 Constants
CF_UNICODETEXT = 13
GMEM_MOVEABLE = 0x0002
GMEM_ZEROINIT = 0x0040
GHND = GMEM_MOVEABLE | GMEM_ZEROINIT

class ClipboardHelper:
    """Native Windows clipboard manager using Win32 API ctypes with 64-bit support."""

    def __init__(self):
        self._is_windows = sys.platform == 'win32'
        if self._is_windows:
            self.user32 = ctypes.windll.user32
            self.kernel32 = ctypes.windll.kernel32

            # 64-bit pointer configuration
            self.kernel32.GlobalAlloc.restype = ctypes.c_void_p
            self.kernel32.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
            self.kernel32.GlobalLock.argtypes = [ctypes.c_void_p]
            self.kernel32.GlobalUnlock.argtypes = [ctypes.c_void_p]

            self.user32.OpenClipboard.argtypes = [wintypes.HWND]
            self.user32.CloseClipboard.argtypes = []
            self.user32.EmptyClipboard.argtypes = []
            self.user32.GetClipboardData.restype = ctypes.c_void_p
            self.user32.GetClipboardData.argtypes = [wintypes.UINT]
            self.user32.SetClipboardData.restype = ctypes.c_void_p
            self.user32.SetClipboardData.argtypes = [wintypes.UINT, ctypes.c_void_p]

        self._last_text: str = ""
        self._watcher_thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._callbacks = []

    def get_text(self) -> str:
        """Read unicode text from clipboard."""
        if not self._is_windows:
            return ""

        for _ in range(5):
            if self.user32.OpenClipboard(None):
                try:
                    h_clip = self.user32.GetClipboardData(CF_UNICODETEXT)
                    if not h_clip:
                        return ""
                    self.kernel32.GlobalLock.restype = ctypes.c_wchar_p
                    p_text = self.kernel32.GlobalLock(h_clip)
                    if not p_text:
                        return ""
                    text = str(p_text)
                    self.kernel32.GlobalUnlock(h_clip)
                    return text
                finally:
                    self.user32.CloseClipboard()
            time.sleep(0.04)
        return ""

    def set_text(self, text: str) -> bool:
        """Write unicode text to clipboard."""
        if not self._is_windows or text is None:
            return False

        self._last_text = text  # Prevent echo back

        encoded = (text + '\0').encode('utf-16le')
        for _ in range(5):
            if self.user32.OpenClipboard(None):
                try:
                    self.user32.EmptyClipboard()
                    h_mem = self.kernel32.GlobalAlloc(GHND, len(encoded))
                    if not h_mem:
                        return False

                    self.kernel32.GlobalLock.restype = ctypes.c_void_p
                    p_mem = self.kernel32.GlobalLock(h_mem)
                    if not p_mem:
                        return False

                    ctypes.memmove(p_mem, encoded, len(encoded))
                    self.kernel32.GlobalUnlock(h_mem)

                    self.user32.SetClipboardData(CF_UNICODETEXT, h_mem)
                    return True
                finally:
                    self.user32.CloseClipboard()
            time.sleep(0.04)
        return False

    def add_listener(self, callback: Callable[[str], None]):
        """Register a callback for when clipboard content changes."""
        self._callbacks.append(callback)

    def start_watching(self, interval_sec: float = 0.35):
        """Start background daemon monitoring clipboard sequence changes."""
        if not self._is_windows or self._watcher_thread is not None:
            return

        self._stop_event.clear()
        self._watcher_thread = threading.Thread(
            target=self._watch_loop,
            args=(interval_sec,),
            daemon=True,
            name="LinkSyncClipboardWatcher"
        )
        self._watcher_thread.start()

    def stop_watching(self):
        """Stop watcher thread."""
        self._stop_event.set()
        if self._watcher_thread:
            self._watcher_thread.join(timeout=1.0)
            self._watcher_thread = None

    def _watch_loop(self, interval_sec: float):
        last_seq = 0
        try:
            last_seq = self.user32.GetClipboardSequenceNumber()
            self._last_text = self.get_text()
        except Exception:
            pass

        while not self._stop_event.is_set():
            time.sleep(interval_sec)
            try:
                curr_seq = self.user32.GetClipboardSequenceNumber()
                if curr_seq != last_seq:
                    last_seq = curr_seq
                    curr_text = self.get_text()
                    if curr_text and curr_text != self._last_text:
                        self._last_text = curr_text
                        for cb in self._callbacks:
                            try:
                                cb(curr_text)
                            except Exception as e:
                                print(f"[Clipboard] Callback error: {e}")
            except Exception:
                pass

clipboard = ClipboardHelper()
