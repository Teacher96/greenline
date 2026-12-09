#!/usr/bin/env python3
"""Daily robot: refresh Mati's Green Bus timings from the official
Punjab e-Transit backend and update ONLY the data in this repo.

How it works:
  1. Calls the official e-Transit API (the same one the official website
     itself uses):
       GET  /repo/backend/public/api/home-page/districts-with-lines?page=planner
       POST /repo/backend/public/api/home-page/get-line-schedules
     for Talagang (city 118), line 79 (PTC Electric Bus TLG), all 3 routes,
     both directions.
  2. Validates the fetched data. If anything looks wrong (site down,
     format changed, missing direction, nonsense times) it exits with an
     error and changes NOTHING -- the website keeps its last good data.
  3. If the data changed, rewrites the data block in data.js and the
     identical embedded copy inside index.html. Nothing else in any file
     is touched, so the website's interface stays exactly the same.

Run by .github/workflows/update-timings.yml on GitHub's servers.
Manual run:  python3 tools/update_timings.py [--dry-run]
Set API_DEBUG_DIR=api_debug to save the raw API responses for inspection.
"""

import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import etransit_api
from timetable_parser import base_name, validate_dataset

ROOT = Path(__file__).resolve().parent.parent


def load_current():
    text = (ROOT / "data.js").read_text(encoding="utf-8")
    m = re.search(r"window\.GREEN_BUS=(\{.*\});?\s*$", text, re.S)
    if not m:
        raise ValueError("could not find GREEN_BUS data in data.js")
    return json.loads(m.group(1)), text[: m.start()]


def write_dataset(data, header):
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    assignment = f"window.GREEN_BUS={payload};"

    data_js = ROOT / "data.js"
    new_data_js = header + assignment + "\n"
    if data_js.read_text(encoding="utf-8") != new_data_js:
        data_js.write_text(new_data_js, encoding="utf-8")
        print("data.js updated")
    else:
        print("data.js unchanged")

    index = ROOT / "index.html"
    html = index.read_text(encoding="utf-8")
    new_html, n = re.subn(r"window\.GREEN_BUS=\{.*?\};", assignment, html, count=1)
    if n != 1:
        raise ValueError("could not find embedded GREEN_BUS data in index.html")
    if new_html != html:
        index.write_text(new_html, encoding="utf-8")
        print("index.html data updated")
    else:
        print("index.html unchanged")


def _match_direction(old_route, fetched, used):
    """Match a fetched direction to one of the site's existing directions
    by its first stop, falling back to the route-name direction."""
    first_base = base_name(fetched["stops"][0])
    for i, old_dir in enumerate(old_route["directions"]):
        if i not in used and base_name(old_dir["stops"][0]) == first_base:
            return i
    return None


def build_dataset(current, fetched_routes):
    by_name = {}
    for fr in fetched_routes:
        by_name[re.sub(r"\s+", " ", fr["name"]).strip().casefold()] = fr

    routes = []
    for old_route in current["routes"]:
        key = re.sub(r"\s+", " ", old_route["name"]).strip().casefold()
        fr = by_name.get(key)
        if fr is None:
            raise ValueError(f"route {old_route['name']!r} not returned by official API")
        used, directions = set(), [None, None]
        for fetched in (fr["forward"], fr["backward"]):
            idx = _match_direction(old_route, fetched, used)
            if idx is None:
                # fall back: forward = the direction named like the route
                idx = 0 if fetched is fr["forward"] else 1
                if idx in used:
                    raise ValueError(
                        f"{old_route['name']}: could not match direction "
                        f"starting at {fetched['stops'][0]!r}")
            used.add(idx)
            new_dir = dict(old_route["directions"][idx])
            new_dir["stops"] = fetched["stops"]
            new_dir["trips"] = fetched["trips"]
            directions[idx] = new_dir
        if any(d is None for d in directions):
            raise ValueError(f"{old_route['name']}: a direction is missing")
        routes.append({**old_route, "directions": directions})
    return {**current, "routes": routes}


def main():
    dry_run = "--dry-run" in sys.argv
    current, header = load_current()
    fetched = etransit_api.fetch_all()
    print("routes from official API:", [r["name"] for r in fetched])
    new_data = build_dataset(current, fetched)
    validate_dataset(current, new_data["routes"])
    total = sum(len(d["trips"]) for r in new_data["routes"] for d in r["directions"])
    print(f"validated OK: {len(new_data['routes'])} routes, {total} trips total")
    if new_data == current:
        print("no changes -- website already up to date")
        return 0
    for r in new_data["routes"]:
        for d in r["directions"]:
            print(f"  {d['label']}: {len(d['stops'])} stops, {len(d['trips'])} trips, "
                  f"first {d['trips'][0][0]}, last {d['trips'][-1][0]}")
    if dry_run:
        print("dry run: data changed, files NOT written")
        return 0
    write_dataset(new_data, header)
    print("done: timings refreshed from the official API")
    return 0


if __name__ == "__main__":
    sys.exit(main())
