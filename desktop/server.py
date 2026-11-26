import os
import sys
import mimetypes
import socket
from http.server import HTTPServer, SimpleHTTPRequestHandler
import threading

mimetypes.init()
mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('text/css', '.css')
mimetypes.add_type('image/svg+xml', '.svg')
mimetypes.add_type('application/json', '.json')

def get_dist_path() -> str:
    """Resolve path to dist directory for both development and PyInstaller standalone exe."""
    if hasattr(sys, '_MEIPASS'):
        # PyInstaller temp folder
        p = os.path.join(sys._MEIPASS, 'dist')
        if os.path.isdir(p):
            return p
        return sys._MEIPASS

    # Running from source
    current_dir = os.path.dirname(os.path.abspath(__file__))
    dist_dir = os.path.join(current_dir, 'dist')
    if os.path.isdir(dist_dir):
        return dist_dir

    # Fallback checking parent
    parent_dist = os.path.join(os.path.dirname(current_dir), 'dist')
    if os.path.isdir(parent_dist):
        return parent_dist

    return current_dir

class LinkSyncHttpHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        directory = get_dist_path()
        super().__init__(*args, directory=directory, **kwargs)

    def end_headers(self):
        # Enable CORS and disable aggressive caching for local desktop app
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        # SPA routing: if path doesn't point to a real file, fallback to index.html
        path_without_query = self.path.split('?')[0].lstrip('/')
        dist = get_dist_path()
        target_path = os.path.join(dist, path_without_query)

        if not os.path.exists(target_path) and not path_without_query.startswith('assets/'):
            self.path = '/index.html'

        return super().do_GET()

    def log_message(self, format, *args):
        # Suppress noisy HTTP request logging in console
        pass

def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

class LocalAppServer:
    def __init__(self, port: int = 0):
        self.port = port or find_free_port()
        self.httpd: HTTPServer = None
        self._thread: threading.Thread = None

    def start(self):
        self.httpd = HTTPServer(('127.0.0.1', self.port), LinkSyncHttpHandler)
        self._thread = threading.Thread(target=self.httpd.serve_forever, daemon=True, name="LinkSyncHttpServer")
        self._thread.start()
        print(f"[Server] LinkSync local server running at http://127.0.0.1:{self.port} (serving {get_dist_path()})")
        return self.port

    def stop(self):
        if self.httpd:
            self.httpd.shutdown()
            self.httpd.server_close()
            self.httpd = None

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}"
