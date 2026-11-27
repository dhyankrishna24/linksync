import os
import sys
import json
import mimetypes
import socket
from http.server import HTTPServer, SimpleHTTPRequestHandler
import urllib.request
from urllib.parse import parse_qs, urlparse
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
        p = os.path.join(sys._MEIPASS, 'dist')
        if os.path.isdir(p):
            return p
        return sys._MEIPASS

    current_dir = os.path.dirname(os.path.abspath(__file__))
    dist_dir = os.path.join(current_dir, 'dist')
    if os.path.isdir(dist_dir):
        return dist_dir

    parent_dist = os.path.join(os.path.dirname(current_dir), 'dist')
    if os.path.isdir(parent_dist):
        return parent_dist

    return current_dir

class LinkSyncHttpHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        directory = get_dist_path()
        super().__init__(*args, directory=directory, **kwargs)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        # Proxy handler to bypass any browser CORS / Private Network Access limitations
        if self.path.startswith('/proxy?'):
            qs = parse_qs(urlparse(self.path).query)
            target_url = qs.get('url', [''])[0]
            if target_url:
                try:
                    req = urllib.request.Request(target_url, headers={'User-Agent': 'LinkSync-Desktop'})
                    with urllib.request.urlopen(req, timeout=5) as resp:
                        content = resp.read()
                        self.send_response(resp.status)
                        self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json'))
                        self.end_headers()
                        self.wfile.write(content)
                        return
                except Exception as e:
                    self.send_response(502)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'error': str(e)}).encode())
                    return

        # SPA routing: if path doesn't point to a real file, fallback to index.html
        path_without_query = self.path.split('?')[0].lstrip('/')
        dist = get_dist_path()
        target_path = os.path.join(dist, path_without_query)

        if not os.path.exists(target_path) and not path_without_query.startswith('assets/'):
            self.path = '/index.html'

        return super().do_GET()

    def do_POST(self):
        # Handle POST proxy
        if self.path.startswith('/proxy?'):
            qs = parse_qs(urlparse(self.path).query)
            target_url = qs.get('url', [''])[0]
            if target_url:
                try:
                    content_len = int(self.headers.get('Content-Length', 0))
                    body = self.rfile.read(content_len) if content_len > 0 else None
                    req = urllib.request.Request(
                        target_url,
                        data=body,
                        headers={
                            'Content-Type': self.headers.get('Content-Type', 'application/json'),
                            'User-Agent': 'LinkSync-Desktop'
                        },
                        method='POST'
                    )
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        content = resp.read()
                        self.send_response(resp.status)
                        self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json'))
                        self.end_headers()
                        self.wfile.write(content)
                        return
                except Exception as e:
                    self.send_response(502)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'error': str(e)}).encode())
                    return

        self.send_response(404)
        self.end_headers()

    def do_DELETE(self):
        # Handle DELETE proxy
        if self.path.startswith('/proxy?'):
            qs = parse_qs(urlparse(self.path).query)
            target_url = qs.get('url', [''])[0]
            if target_url:
                try:
                    req = urllib.request.Request(
                        target_url,
                        headers={'User-Agent': 'LinkSync-Desktop'},
                        method='DELETE'
                    )
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        content = resp.read()
                        self.send_response(resp.status)
                        self.send_header('Content-Type', resp.headers.get('Content-Type', 'application/json'))
                        self.end_headers()
                        self.wfile.write(content)
                        return
                except Exception as e:
                    self.send_response(502)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({'error': str(e)}).encode())
                    return

        self.send_response(404)
        self.end_headers()

    def log_message(self, format, *args):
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
