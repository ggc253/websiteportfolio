#!/usr/bin/env python3
"""Look at the site on this computer before publishing:  python3 preview.py
Opens http://localhost:8047 in your browser. Press Control-C here to stop."""
import os
import re
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = 8047
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # /sinkhole serves sinkhole.html, the same way Netlify does
        real = super().translate_path(path)
        if not os.path.exists(real) and os.path.exists(real + ".html"):
            return real + ".html"
        return real

    def do_GET(self):
        # Safari only plays a video file if it can ask for it in pieces
        m = re.match(r"bytes=(\d+)-(\d*)$", self.headers.get("Range", ""))
        path = self.translate_path(self.path)
        if not m or not os.path.isfile(path):
            return super().do_GET()
        size = os.path.getsize(path)
        start = int(m.group(1))
        end = min(int(m.group(2) or size - 1), size - 1)
        if start > end:
            return self.send_error(416)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        with open(path, "rb") as f:
            f.seek(start)
            left = end - start + 1
            try:
                while left > 0:
                    chunk = f.read(min(65536, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(f"Previewing at http://localhost:{PORT}  (Control-C to stop)")
    if not os.environ.get("NO_OPEN"):
        threading.Timer(0.5, webbrowser.open, [f"http://localhost:{PORT}"]).start()
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
