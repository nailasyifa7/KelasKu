"""
KelasKu — Local Development Server
Menyajikan file statis & ES Modules pada http://localhost:3000 (IPv4 + IPv6)
dengan MIME type yang benar dan halaman awal diarahkan ke login.html.
"""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import socket
import sys
import threading

PORT = 3000
ROOT_DIR = Path(__file__).resolve().parent


class KelasKuHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".ico": "image/x-icon",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        super().end_headers()

    def do_GET(self):
        if self.path == "/":
            self.path = "/login.html"
        elif self.path.startswith("/?"):
            self.path = "/login.html" + self.path[1:]
        super().do_GET()


class ThreadingHTTPServerV6(ThreadingHTTPServer):
    address_family = socket.AF_INET6


def main():
    os.chdir(ROOT_DIR)
    servers = []

    srv_v4 = ThreadingHTTPServer(("127.0.0.1", PORT), KelasKuHandler)
    servers.append(srv_v4)

    try:
        srv_v6 = ThreadingHTTPServerV6(("::1", PORT), KelasKuHandler)
        servers.append(srv_v6)
    except OSError:
        pass

    for srv in servers[1:]:
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()

    print(f"KelasKu dev server berjalan di http://localhost:{PORT}/login.html", flush=True)
    sys.stdout.flush()

    try:
        servers[0].serve_forever()
    except KeyboardInterrupt:
        print("\nServer dihentikan.", flush=True)
    finally:
        for srv in servers:
            srv.server_close()


if __name__ == "__main__":
    main()
