# greenline robot v10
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
import time
import urllib.error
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
    # The official server is sometimes slow (a real run timed out after
    # 60s on 2026-12-09): retry transient network failures up to 3
    # times. HTTP errors (e.g. 403) are not retried; callers handle them.
    payload = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                payload = json.loads(r.read().decode("utf-8", "replace"))
            break
        except urllib.error.HTTPError:
            raise
        except (urllib.error.URLError, OSError) as exc:
            if attempt == 2:
                raise
            print(f"request attempt {attempt + 1} failed ({exc}); retrying...")
            time.sleep(5)
    if DEBUG_DIR:
        DEBUG_DIR.mkdir(parents=True, exist_ok=True)
        name = re.sub(r"[^A-Za-z0-9]+", "_", path).strip("_")
        if body and body.get("main_route_id") is not None:
            name += f"_route{body['main_route_id']}"
        (DEBUG_DIR / (name + ".json")).write_text(json.dumps(payload, indent=1)[:400000])
    return payload


def to_12h(value):
    """Normalise any API time value to 'hh:mm AM/PM'.

    Accepts: "06:00 AM", "6:00", "18:30", "18:30:00", minutes since
    midnight, and full datetimes like "2026-12-09 06:00:00" or
    "2026-12-09T06:00:00" (the live API returns datetimes -- verified
    from a real response on 2026-12-09).
    """
    if isinstance(value, (int, float)):  # minutes since midnight
        total = int(value)
        h, m = divmod(total, 60)
    else:
        s = str(value).strip().upper()
        mobj = re.search(r"(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(AM|PM)?\s*$", s)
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


def find_routes(payload, line_id=LINE_ID):
    """Return [{"id": route_id, "name": headsign}, ...] for our line.

    Real payload shape (verified 2026-12-09 from the live API):
      {"data": {"districts": [...],
                "lines": {"district-118": [{"id": 79, ...}]},
                "routes": [{"id": 660, "headsign": "Nakka Kahout to ...",
                            "line_id": 79}, ...]}}
    """
    data = payload.get("data", payload) if isinstance(payload, dict) else payload
    routes = data.get("routes") if isinstance(data, dict) else None
    if isinstance(routes, list):
        mine = [
            {"id": r["id"], "name": re.sub(r"\s+", " ", str(r.get("headsign", ""))).strip()}
            for r in routes
            if isinstance(r, dict) and str(r.get("line_id")) == str(line_id) and r.get("id") is not None
        ]
        if mine:
            return mine
    # Fallback: any dict with our line id that carries a routes list.
    for d in _walk(payload):
        if str(d.get("id")) == str(line_id):
            rs = _first(d, ["routes", "main_routes", "line_routes", "route"])
            if isinstance(rs, list) and rs:
                return [{"id": _first(r, ["id", "main_route_id", "route_id"]),
                         "name": _first(r, ["headsign", "name", "title", "route_name"])}
                        for r in rs]
    raise ValueError(
        f"routes for line {line_id} not found; top-level keys="
        f"{list(data) if isinstance(data, dict) else type(data)}")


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
        raise ValueError(
            f"stop without timings; keys="
            f"{list(stop) if isinstance(stop, dict) else type(stop)}; "
            f"sample={str(stop)[:200]}")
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
    if isinstance(block, list):
        stops_raw = block
    else:
        stops_raw = _first(block, ["stops", "stop", "stations", "route_stops", "stops_data"])
    if not isinstance(stops_raw, list) or not stops_raw:
        raise ValueError(
            "direction block has no stops list; keys="
            f"{list(block) if isinstance(block, dict) else type(block)}; "
            f"sample={str(block)[:200]}")
    stops, per_stop = [], []
    for s in stops_raw:
        stops.append(_stop_name(s))
        per_stop.append(_stop_times(s))
    # The direction's trip count is the count most stops agree on.
    counts = [len(t) for t in per_stop]
    n_trips = max(set(counts), key=counts.count)
    for i, t in enumerate(per_stop):
        if not t:
            raise ValueError(f"stop with no timings at all: {stops[i]!r}")
        if len(t) == 2 * n_trips:
            # Shared terminus (Tarhadda): this stop carries BOTH
            # directions' times interleaved as (arrival, departure)
            # pairs. As the LAST stop we need the arrivals [0::2];
            # as the FIRST stop we need the departures [1::2].
            per_stop[i] = t[1::2] if i == 0 else t[::2]
        elif len(t) > n_trips:
            per_stop[i] = t[:n_trips]
        # A stop can legitimately carry fewer values (e.g. a terminus
        # the bus only reaches on some trips): pad with its last time.
        while len(per_stop[i]) < n_trips:
            per_stop[i].append(per_stop[i][-1])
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
    out = []
    for route in find_routes(districts, line_id):
        payload = _request(
            "POST", "/home-page/get-line-schedules",
            {"line_id": line_id, "main_route_id": route["id"]},
        )
        fwd, bwd = parse_schedules(payload)
        out.append({"name": route["name"], "forward": fwd, "backward": bwd})
    if not out:
        raise ValueError("no routes returned by the official API")
    return out
