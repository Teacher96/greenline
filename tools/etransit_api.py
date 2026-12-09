"""Client for the official Punjab e-Transit backend API.

Found in the official site's own JavaScript (2026-12-09):
  base: https://etransit.punjab.gov.pk/repo/backend/public/api
  GET  /home-page/districts-with-lines?page=planner
       -> all districts, their lines and routes (we need city 118, line 79)
  POST /home-page/get-line-schedules   {"line_id": 79, "main_route_id": <id>}
       -> {"data": {"forward": {...stops...}, "backward": {...stops...}}}
       each direction has stops, and each stop carries its trip timings.

The parsing below is deliberately tolerant about field names (name /
stop_name / title, timings / times / start_time, ...) and time formats
("06:00 AM", "6:00", "18:30", "18:30:00"), because the exact payload
shape can drift. Anything unrecognised raises ValueError, and the caller
then changes nothing on the website.
"""

import json
import os
import re
import urllib.request
from pathlib import Path

BASE = "https://etransit.punjab.gov.pk/repo/backend/public/api"
CITY_ID = 118   # Talagang
LINE_ID = 79    # PTC Electric Bus (TLG)

DEBUG_DIR = Path(os.environ.get("API_DEBUG_DIR", "")) if os.environ.get("API_DEBUG_DIR") else None


def _request(method, path, body=None):
    url = BASE + path
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                          "AppleWebKit/537.36 (KHTML, like Gecko) "
                          "Chrome/126.0 Safari/537.36",
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Referer": "https://etransit.punjab.gov.pk/public/route-planner",
            "Origin": "https://etransit.punjab.gov.pk",
        },
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        payload = json.loads(r.read().decode("utf-8", "replace"))
    if DEBUG_DIR:
        DEBUG_DIR.mkdir(parents=True, exist_ok=True)
        name = re.sub(r"[^A-Za-z0-9]+", "_", path).strip("_") + ".json"
        (DEBUG_DIR / name).write_text(json.dumps(payload, indent=1)[:200000])
    return payload


def to_12h(value):
    """Normalise any API time value to 'hh:mm AM/PM'."""
    if isinstance(value, (int, float)):  # minutes since midnight
        total = int(value)
        h, m = divmod(total, 60)
    else:
        s = str(value).strip().upper()
        mobj = re.match(r"^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$", s)
        if not mobj:
            raise ValueError(f"unrecognised time value: {value!r}")
        h, m, ap = int(mobj.group(1)), int(mobj.group(2)), mobj.group(3)
        if ap == "PM" and h != 12:
            h += 12
        elif ap == "AM" and h == 12:
            h = 0
    ap = "AM" if h < 12 else "PM"
    return f"{h % 12 or 12:02d}:{m:02d} {ap}"


def _first(d, keys):
    for k in keys:
        if isinstance(d, dict) and d.get(k) not in (None, ""):
            return d[k]
    return None


def _walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from _walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from _walk(v)


def find_line(payload, line_id=LINE_ID):
    """Locate the line object (with its routes) anywhere in the payload."""
    for d in _walk(payload):
        if str(d.get("id")) == str(line_id):
            routes = _first(d, ["routes", "main_routes", "line_routes", "route"])
            if isinstance(routes, list) and routes:
                return d, routes
    raise ValueError(f"line {line_id} with routes not found in districts payload")


def _stop_name(stop):
    if isinstance(stop, str):
        return stop
    name = _first(stop, ["name", "stop_name", "title", "stop", "label", "station_name"])
    if name is None:
        raise ValueError(f"stop without a name: {str(stop)[:120]}")
    return re.sub(r"\s+", " ", str(name)).strip()


def _stop_times(stop):
    raw = _first(stop, ["timings", "times", "schedules", "start_times", "start_time"])
    if raw is None:
        raise ValueError(f"stop without timings: {str(stop)[:120]}")
    if not isinstance(raw, list):
        raw = [raw]
    times = []
    for item in raw:
        if isinstance(item, dict):
            item = _first(item, ["start_time", "time", "timing", "departure_time", "value"])
        times.append(to_12h(item))
    return times


def parse_direction(block):
    """One direction block -> {"stops": [...], "trips": [[...], ...]}."""
    stops_raw = _first(block, ["stops", "stop", "stations", "route_stops"])
    if not isinstance(stops_raw, list) or not stops_raw:
        raise ValueError("direction block has no stops list")
    stops, per_stop = [], []
    for s in stops_raw:
        stops.append(_stop_name(s))
        per_stop.append(_stop_times(s))
    n_trips = max(len(t) for t in per_stop)
    if any(len(t) != n_trips for t in per_stop):
        raise ValueError("stops have different numbers of trip timings")
    trips = [[per_stop[i][k] for i in range(len(stops))] for k in range(n_trips)]
    return {"stops": stops, "trips": trips}


def parse_schedules(payload):
    """get-line-schedules payload -> (forward, backward) direction dicts."""
    data = payload.get("data", payload) if isinstance(payload, dict) else payload
    fwd = _first(data, ["forward", "forward_route", "up", "forward_direction"])
    bwd = _first(data, ["backward", "backward_route", "down", "backward_direction",
                        "reverse", "return"])
    if fwd is None or bwd is None:
        raise ValueError(f"schedule payload lacks forward/backward: keys={list(data) if isinstance(data, dict) else type(data)}")
    return parse_direction(fwd), parse_direction(bwd)


def fetch_all(line_id=LINE_ID):
    """Return [{"name": route_name, "forward": dir, "backward": dir}, ...]."""
    districts = _request("GET", "/home-page/districts-with-lines?page=planner")
    _, routes = find_line(districts, line_id)
    out = []
    for route in routes:
        route_id = _first(route, ["id", "main_route_id", "route_id"])
        name = _first(route, ["name", "title", "route_name", "label"])
        if route_id is None or name is None:
            raise ValueError(f"route entry missing id/name: {str(route)[:120]}")
        payload = _request(
            "POST", "/home-page/get-line-schedules",
            {"line_id": line_id, "main_route_id": route_id},
        )
        fwd, bwd = parse_schedules(payload)
        out.append({"name": re.sub(r"\s+", " ", str(name)).strip(),
                    "forward": fwd, "backward": bwd})
    if not out:
        raise ValueError("no routes returned by the official API")
    return out
