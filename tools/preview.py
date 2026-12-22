"""Preview the public site on loopback without serving repository files."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRECTORIES = {"assets", "scripts", "styles"}


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if path == ROOT:
            self.path = "/index.html"
        elif path != ROOT / "index.html":
            if (not path.is_relative_to(ROOT) or not path.is_file()
                    or path.relative_to(ROOT).parts[0] not in DIRECTORIES):
                self.send_error(404)
                return None
        return super().send_head()


if __name__ == "__main__":
    ThreadingHTTPServer.request_queue_size = 32
    port = int(os.getenv("VILLA_PORT", "5198"))
    with ThreadingHTTPServer(("127.0.0.1", port), Preview) as server:
        print(f"Preview at http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
