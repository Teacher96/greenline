"""Parse the official Punjab e-Transit route-planner timetable grid.

The official page renders one <table> per route:
  - rows    = stops (row header is the stop name, e.g. "Nakka Kahout up")
  - columns = trips ("Trip 1", "Trip 2", ...), cells are "hh:mm AM/PM"
  - there is a trailing "End Point" column with no times.

Mati's site stores the transpose: for each direction,
  stops = [row labels in order]
  trips[n][i] = time of trip n at stop i

Quirks handled here (all verified on the live official page, 2026-12-09):
  - Route 2 (Multan Khurd): the terminus row appears twice at the end of a
    direction's rows (e.g. "Multan Khurd up" then "Multan Khurd down").
    Both rows belong to the direction being viewed, so a table shown after
    choosing a direction is taken whole.
  - Route 3 (Tarhadda): both directions are merged into ONE grid with
    2x trip columns. The forward rows have times only in the first half of
    the columns, the return rows only in the second half, and the shared
    terminus row ("Tarhadda up") has times in all columns (arrival and
    departure one minute apart). This module splits such a merged grid
    back into two directions.
  - If a direction's final stop cell is empty in the source (the source
    repeats the terminus in a shared row), the previous stop's time is
    carried over, matching how the site was originally transcribed.
"""

import re

TIME_RE = re.compile(r"^\d{1,2}:\d{2}\s?(AM|PM)$", re.I)


def clean(text):
    return re.sub(r"\s+", " ", (text or "")).strip()


def base_name(stop):
    """Stop name without the trailing up/down suffix, casefolded."""
    s = clean(stop)
    s = re.sub(r"\s+(up|down)$", "", s, flags=re.I)
    return s.casefold()


def norm_time(text):
    t = clean(text).upper()
    t = re.sub(r"\s?(AM|PM)$", r" \1", t)
    if TIME_RE.match(t):
        hh, rest = t.split(":", 1)
        t = hh.zfill(2) + ":" + rest
    return t


def is_time(text):
    return bool(TIME_RE.match(clean(text)))


def _trim_dead_columns(rows):
    """Drop trailing columns that are empty in every row (End Point col)."""
    if not rows:
        return rows
    width = max(len(cells) for _, cells in rows)
    keep = width
    while keep > 0 and all(
        keep - 1 >= len(cells) or not is_time(cells[keep - 1])
        for _, cells in rows
    ):
        keep -= 1
    return [(label, cells[:keep]) for label, cells in rows]


def _transpose(rows, columns):
    """Build (stops, trips) for the given column indexes."""
    stops = [label for label, _ in rows]
    trips = []
    for col in columns:
        trip = []
        for _, cells in rows:
            trip.append(norm_time(cells[col]) if col < len(cells) else "")
        # carry-over for a missing final terminus time
        for i, v in enumerate(trip):
            if not is_time(v):
                if i > 0 and is_time(trip[i - 1]):
                    trip[i] = trip[i - 1]
                else:
                    raise ValueError(f"missing time at stop {stops[i]!r} col {col}")
        trips.append(trip)
    return stops, trips


def parse_table(rows):
    """rows: [(stop_label, [cell, ...]), ...] in display order.

    Returns a list of direction dicts: {"stops": [...], "trips": [[...]]}.
    One entry for a normal single-direction table, two for Tarhadda's
    merged grid.
    """
    rows = [(clean(label), [clean(c) for c in cells]) for label, cells in rows]
    rows = [(label, cells) for label, cells in rows if label]
    rows = _trim_dead_columns(rows)
    if not rows:
        return []
    width = max(len(cells) for _, cells in rows)

    def cols_with_times(idxs):
        cols = set()
        for i in idxs:
            for c, v in enumerate(rows[i][1]):
                if is_time(v):
                    cols.add(c)
        return cols

    all_idx = list(range(len(rows)))
    first_cols = cols_with_times([0])
    last_cols = cols_with_times([len(rows) - 1])
    merged = (
        width >= 4
        and first_cols
        and last_cols
        and not first_cols.issuperset(last_cols)
        and not last_cols.issuperset(first_cols)
    )
    if not merged:
        stops, trips = _transpose(rows, sorted(cols_with_times(all_idx)))
        return [{"stops": stops, "trips": trips}]

    # Merged two-direction grid (Tarhadda): split columns into the cluster
    # used by the top block of rows and the cluster used by the bottom block.
    first_cluster = sorted(first_cols)
    second_cluster = sorted(c for c in cols_with_times(all_idx) if c not in first_cols)
    if not second_cluster:
        stops, trips = _transpose(rows, first_cluster)
        return [{"stops": stops, "trips": trips}]

    def rows_for(cluster, other):
        mine, shared = [], []
        for label, cells in rows:
            has_mine = any(c < len(cells) and is_time(cells[c]) for c in cluster)
            has_other = any(c < len(cells) and is_time(cells[c]) for c in other)
            if has_mine and has_other:
                shared.append((label, cells))
            elif has_mine:
                mine.append((label, cells))
        return mine, shared

    out = []
    for cluster, other in ((first_cluster, second_cluster), (second_cluster, first_cluster)):
        mine, shared = rows_for(cluster, other)
        if not mine:
            continue
        # A shared terminus row belongs at the end of the forward direction
        # and at the start of the return direction -- unless that block
        # already has its own row for the same terminus stop.
        is_first_cluster = cluster is first_cluster
        if is_first_cluster:
            ordered = mine if (mine and shared and base_name(mine[-1][0]) == base_name(shared[0][0])) else mine + shared
        else:
            ordered = mine if (mine and shared and base_name(mine[0][0]) == base_name(shared[0][0])) else shared + mine
        stops, trips = _transpose(ordered, cluster)
        out.append({"stops": stops, "trips": trips})
    return out


def validate_dataset(old, new_routes):
    """Sanity-check a freshly scraped dataset against the current one.

    Raises ValueError on anything suspicious so the caller can abort
    without touching the site's files.
    """
    if len(new_routes) != len(old["routes"]):
        raise ValueError("route count changed unexpectedly")
    old_total = sum(
        len(d["trips"]) for r in old["routes"] for d in r["directions"]
    )
    new_total = 0
    for old_route, new_route in zip(old["routes"], new_routes):
        if len(new_route["directions"]) != 2:
            raise ValueError(f"{old_route['name']}: expected 2 directions")
        for d in new_route["directions"]:
            stops, trips = d["stops"], d["trips"]
            if len(stops) < 5:
                raise ValueError(f"{old_route['name']}: too few stops")
            if len(trips) < 3:
                raise ValueError(f"{old_route['name']}: too few trips")
            def to_min(t):
                if not is_time(t):
                    raise ValueError(f"{old_route['name']}: bad time {t!r}")
                hm, ap = t[:-3], t[-2:]
                h, m = map(int, hm.split(":"))
                return ((h % 12) + (12 if ap == "PM" else 0)) * 60 + m

            for trip in trips:
                if len(trip) != len(stops):
                    raise ValueError(f"{old_route['name']}: trip/stop mismatch")
                mins = [to_min(t) for t in trip]
                if any(b < a for a, b in zip(mins, mins[1:])):
                    raise ValueError(f"{old_route['name']}: trip times go backwards")
            firsts = [to_min(t[0]) for t in trips]
            if firsts != sorted(firsts) or len(set(firsts)) != len(firsts):
                raise ValueError(f"{old_route['name']}: trip start times not increasing")
            new_total += len(trips)
    if not (old_total * 0.5 <= new_total <= old_total * 2):
        raise ValueError(f"total trips changed suspiciously: {old_total} -> {new_total}")
    return True
