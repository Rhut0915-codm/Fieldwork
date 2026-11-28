import json
import os
import sys
import webbrowser
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from models import default_city_grid, sim_biomedical, sim_circadian, sim_finance, sim_heat
from quantum_core import SCENARIOS, solve_microgrid

ROOT = Path(__file__).resolve().parent
UI_DIR = ROOT / "ui"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(UI_DIR), **kwargs)

    def log_message(self, fmt, *args):
        if args and str(args[1]).startswith(("4", "5")):
            super().log_message(fmt, *args)

    def _send_json(self, payload, status=HTTPStatus.OK):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json({"ok": True})
            return
        if parsed.path == "/api/quantum/scenarios":
            self._send_json({"scenarios": SCENARIOS})
            return
        if parsed.path == "/api/heat/default":
            self._send_json({"grid": default_city_grid()})
            return
        if parsed.path == "/":
            self.path = "/index.html"
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        if length > 1_200_000:
            self._send_json({"error": "payload too large"}, HTTPStatus.REQUEST_ENTITY_TOO_LARGE)
            return

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8")) if length else {}
        except Exception:
            self._send_json({"error": "invalid json"}, HTTPStatus.BAD_REQUEST)
            return

        try:
            if parsed.path == "/api/solve/finance":
                res = sim_finance(
                    starting_cash=body.get("starting_cash", 4200),
                    monthly_income=body.get("monthly_income", 4800),
                    fixed_bills=body.get("fixed_bills", 3600),
                    volatility=body.get("volatility", 0.22),
                    shock_prob=body.get("shock_prob", 0.12),
                    shock_amount=body.get("shock_amount", 1600),
                    events=body.get("events", []),
                    seed=body.get("seed", 19),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/solve/biomedical":
                res = sim_biomedical(
                    breath_bpm=body.get("breath_bpm", 6.0),
                    stress=body.get("stress", 0.35),
                    base_hr=body.get("base_hr", 68.0),
                    seed=body.get("seed", 11),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/solve/heat":
                res = sim_heat(
                    grid=body.get("grid"),
                    hour=body.get("hour", 14.5),
                    wind_deg=body.get("wind_deg", 35.0),
                    wind_speed=body.get("wind_speed", 2.4),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/solve/circadian":
                res = sim_circadian(
                    wake_hr=body.get("wake_hr", 7.0),
                    bed_hr=body.get("bed_hr", 23.25),
                    caffeine_events=body.get("caffeine_events"),
                    sunlight_hr=body.get("sunlight_hr", 7.5),
                    half_life_h=body.get("half_life_h", 5.7),
                )
                self._send_json(res)
                return

            if parsed.path == "/api/solve/quantum":
                res = solve_microgrid(
                    nodes=body.get("nodes", []),
                    edges=body.get("edges", []),
                    p=body.get("p", 2),
                    shots=body.get("shots", 256),
                    seed=body.get("seed", 42),
                )
                self._send_json(res)
                return
        except Exception as exc:
            self._send_json({"error": str(exc)}, HTTPStatus.BAD_REQUEST)
            return

        self._send_json({"error": "unknown endpoint"}, HTTPStatus.NOT_FOUND)


def serve(port=8742, open_browser=False):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}"
    print(f"fieldwork running at {url}")
    if open_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopping server.")
        server.server_close()


if __name__ == "__main__":
    p = int(os.environ.get("FIELDWORK_PORT", "8742"))
    serve(port=p, open_browser="--open" in sys.argv)
