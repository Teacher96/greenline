#!/usr/bin/env python3
# greenline robot v8
"""Offline tests for timetable_parser using the timetable values verified
on the live official page on 2026-12-09. Run: python3 tools/test_parser.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from timetable_parser import parse_table


def fmt(mins):
    h, m = divmod(mins, 60)
    ap = "AM" if h < 12 else "PM"
    return f"{h % 12 or 12:02d}:{m:02d} {ap}"


def grid(stops, starts, step_stops=4):
    """Build official-style rows: stops as rows, trips as columns."""
    rows = []
    for i, stop in enumerate(stops):
        rows.append((stop, [fmt(s + i * step_stops) for s in starts]))
    return rows


def test_route1_clean_grid():
    stops = [
        "Nakka Kahout up", "Kalma Chowk Talagang up", "Chabeel/ Dhok Jhamal up",
        "Mudhwal Town/ Attock Pump up", "Nadra office Talagang up",
        "GBS Talagang up", "Fatima Jinnah Road up",
        "Mundial Chowk/ Tehsil Office up", "City Hospital up",
        "Chinji Chowk up", "Old Bus Stand Talagang up",
        "Siddiq Akbar Chowk/ Jahaz Chowk up",
        "Al-Mumtaz Hospital/ Ghara Town up", "Bypass Chowk Talagang up",
    ]
    starts = [360 + 35 * k for k in range(27)]  # 06:00 AM, every 35 min
    (d,) = parse_table(grid(stops, starts))
    assert d["stops"] == stops
    assert len(d["trips"]) == 27
    assert d["trips"][0][0] == "06:00 AM" and d["trips"][0][-1] == "06:52 AM"
    assert d["trips"][1][0] == "06:35 AM" and d["trips"][2][0] == "07:10 AM"
    assert d["trips"][26][0] == "09:10 PM" and d["trips"][26][-1] == "10:02 PM"
    print("route1 clean grid OK")


def test_route3_merged_grid():
    up = ["Bypass Chowk Talagang up", "Akwal up", "Saghar up"]
    down = ["Tarhadda Down", "Latti Down", "Mial Down"]
    up_starts = [360, 420, 480]          # 06:00, 07:00, 08:00
    down_starts = [429, 489, 549]        # 07:09, 08:09, 09:09 from Tarhadda
    rows = []
    # forward rows: times only in the first 3 columns
    for i, s in enumerate(up):
        rows.append((s, [fmt(t + i * 4) for t in up_starts] + ["", "", ""]))
    # shared terminus row: arrivals (up trips) and departures (down trips)
    rows.append(("Tarhadda up",
                 [fmt(t + 68) for t in up_starts] + [fmt(t) for t in down_starts]))
    # return rows: times only in the last 3 columns; Tarhadda row already
    # covers the first down stop, so return rows start from Latti.
    for i, s in enumerate(down[1:]):
        rows.append((s, ["", "", ""] + [fmt(t + (i + 1) * 4) for t in down_starts]))
    dirs = parse_table(rows)
    assert len(dirs) == 2, dirs
    fwd, back = dirs
    assert fwd["stops"] == up + ["Tarhadda up"]
    assert fwd["trips"][0] == ["06:00 AM", "06:04 AM", "06:08 AM", "07:08 AM"]
    assert back["stops"][0] == "Tarhadda up"
    assert back["trips"][0][0] == "07:09 AM"
    assert len(back["trips"]) == 3 and all(len(t) == len(back["stops"]) for t in back["trips"])
    print("route3 merged grid OK")


def test_api_payload():
    import etransit_api

    payload = {
        "data": {
            "forward": {"stops": [
                {"name": "Nakka Kahout up", "timings": ["06:00:00", "06:35:00"]},
                {"name": "Kalma Chowk Talagang up", "timings": ["6:04 AM", "06:39"]},
            ]},
            "backward": {"stops": [
                {"stop_name": "Bypass Chowk Talagang Down",
                 "times": [{"start_time": "18:30"}, {"start_time": "19:05"}]},
                {"stop_name": "Kalma Chowk Talagang Down",
                 "times": [{"start_time": "18:34"}, {"start_time": "19:09"}]},
            ]},
        }
    }
    fwd, bwd = etransit_api.parse_schedules(payload)
    assert fwd["stops"] == ["Nakka Kahout up", "Kalma Chowk Talagang up"]
    assert fwd["trips"] == [["06:00 AM", "06:04 AM"], ["06:35 AM", "06:39 AM"]]
    assert bwd["trips"] == [["06:30 PM", "06:34 PM"], ["07:05 PM", "07:09 PM"]]
    assert etransit_api.to_12h("00:00") == "12:00 AM"
    assert etransit_api.to_12h("12:00 PM") == "12:00 PM"
    assert etransit_api.to_12h(795) == "01:15 PM"
    # the live API returns full datetimes (verified 2026-12-09)
    assert etransit_api.to_12h("2026-12-09 06:00:00") == "06:00 AM"
    assert etransit_api.to_12h("2026-12-09T18:30:00") == "06:30 PM"
    assert etransit_api.to_12h("2026-12-09 12:00:00") == "12:00 PM"
    print("API payload parsing OK")


def test_find_routes_real_shape():
    import etransit_api

    payload = {"code": 200, "success": True, "data": {
        "districts": [{"id": 118, "name": "Talagang"}],
        "lines": {"district-118": [{"id": 79, "line_name": "PTC Electric Bus (TLG)"}]},
        "routes": [
            {"id": 660, "headsign": "Nakka Kahout to Bypass Chowk", "line_id": 79},
            {"id": 635, "headsign": "Talagang to Multan Khurd", "line_id": 79},
            {"id": 636, "headsign": "Talagang to Tarhadda", "line_id": 79},
            {"id": 999, "headsign": "Some Other Route", "line_id": 12},
        ],
    }}
    routes = etransit_api.find_routes(payload, 79)
    assert [r["id"] for r in routes] == [660, 635, 636], routes
    assert routes[0]["name"] == "Nakka Kahout to Bypass Chowk"
    print("find_routes (real payload shape) OK")


if __name__ == "__main__":
    test_route1_clean_grid()
    test_route3_merged_grid()
    test_api_payload()
    test_find_routes_real_shape()
    print("all parser tests passed")
