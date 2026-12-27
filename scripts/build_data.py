#!/usr/bin/env python3
"""Turn data/bmrcl.zip (GTFS) plus data/layout.json into src/data/network.json.

Usage: python3 scripts/build_data.py [--fetch]
--fetch downloads the latest feed from github.com/Vonter/bmrcl-gtfs first.
The script stops with an error if the feed no longer matches the map layout,
for example when new stations open.
"""
import csv, io, json, pathlib, sys, urllib.request, zipfile
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parent.parent
ZIP = ROOT / "data/bmrcl.zip"
URL = "https://raw.githubusercontent.com/Vonter/bmrcl-gtfs/main/gtfs/bmrcl.zip"
if "--fetch" in sys.argv:
    ZIP.write_bytes(urllib.request.urlopen(URL).read())
z = zipfile.ZipFile(ZIP)
table = lambda n: list(csv.DictReader(io.TextIOWrapper(z.open(n), "utf-8-sig")))
secs = lambda t: sum(int(a) * b for a, b in zip(t.split(":"), (3600, 60, 1)))

layout = json.loads((ROOT / "data/layout.json").read_text("utf-8"))
stops = {s["stop_id"]: s for s in table("stops.txt")}
parent = lambda i: stops[i]["parent_station"] or i
kn = {t["record_id"]: t["translation"] for t in table("translations.txt") if t["table_name"] == "stops" and t["language"] == "kn"}
trips = {t["trip_id"]: t for t in table("trips.txt")}
times = defaultdict(list)
for r in table("stop_times.txt"):
    times[r["trip_id"]].append(r)
for v in times.values():
    v.sort(key=lambda r: int(r["stop_sequence"]))

stations, index, lines, service = [], {}, [], defaultdict(dict)
for rid in ("PURPLE", "GREEN", "YELLOW", "PINK"):
    spec = layout[rid]
    mine = {t: v for t, v in times.items() if trips[t]["route_id"] == rid}
    longest = {d: max((v for t, v in mine.items() if trips[t]["direction_id"] == d), key=len) for d in "01"}
    order = [parent(r["stop_id"]) for r in longest["0"]]
    if [parent(r["stop_id"]) for r in longest["1"]] != order[::-1]:
        sys.exit(f"{rid}: the two directions do not mirror each other")
    if len(order) != len(spec["labels"]) or spec["nodes"][-1][0] != len(order) - 1:
        sys.exit(f"{rid}: feed has {len(order)} stations, layout has {len(spec['labels'])}. Update data/layout.json")
    for sid, label in zip(order, spec["labels"]):
        if sid not in index:
            index[sid] = len(stations)
            stations.append({"id": sid.lower(), "name": "", "official": stops[sid]["stop_name"], "kn": kn[sid], "side": "r",
                             "at": [round(float(stops[sid][k]), 5) for k in ("stop_lat", "stop_lon")]})
        if label:
            stations[index[sid]]["name"], stations[index[sid]]["side"] = label.split("|")
    n = len(order)
    off = [[0] * n, [0] * n]
    for d in (0, 1):
        run = longest[str(d)]
        for i, r in enumerate(run):
            off[d][i if d == 0 else n - 1 - i] = secs(r["departure_time"]) - secs(run[0]["departure_time"])
    pos = {s: i for i, s in enumerate(order)}
    worst = 0
    for t, v in mine.items():
        d = int(trips[t]["direction_id"])
        a, b = pos[parent(v[0]["stop_id"])], pos[parent(v[-1]["stop_id"])]
        start = secs(v[0]["departure_time"]) - off[d][a]  # as if it had started at the terminus
        for r in v[1:-1]:
            worst = max(worst, abs(secs(r["departure_time"]) - start - off[d][pos[parent(r["stop_id"])]]))
        groups = service[trips[t]["service_id"]].setdefault(rid.lower(), [{}, {}])
        groups[d].setdefault(f"{a}-{b}", []).append(start)
    if worst > 90:
        sys.exit(f"{rid}: running times vary by {worst}s between trains, the compact format no longer fits")
    print(f"{rid}: {n} stations, {len(mine)} trains, largest timing error {worst}s")
    lines.append({"id": rid.lower(), "name": spec["name"], "stops": [index[s] for s in order], "off": off, "nodes": spec["nodes"]})
if any(not s["name"] for s in stations):
    sys.exit("some stations have no label in data/layout.json")
for by_line in service.values():
    for g in by_line.values():
        for d in g:
            for v in d.values():
                v.sort()

# Put back the final trains the feed leaves out. A gap under 5 minutes is the same train, a little late.
for sid, by_line in json.loads((ROOT / "data/last_trains.json").read_text("utf-8")).items():
    if sid == "_note":
        continue
    for rid, clocks in by_line.items():
        end = len(layout[rid]["labels"]) - 1
        for d, clock in enumerate(clocks):
            through, due = service[sid][rid.lower()][d][f"{end}-0" if d else f"0-{end}"], secs(clock + ":00")
            if through[-1] > due:
                sys.exit(f"{sid} {rid}: the feed now runs later than {clock}. Check data/last_trains.json against BMRCL's timetable")
            if through[-1] < due:
                print(f"{sid} {rid}: last train from {'the last' if d else 'the first'} station moved {(due - through[-1]) // 60} min later, to {clock}")
                if due - through[-1] < 300:
                    through.pop()
                through.append(due)

days = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
week = [None] * 7
for c in table("calendar.txt"):
    for i, d in enumerate(days):
        if c[d] == "1":
            week[i] = c["service_id"]
if None in week:
    sys.exit("calendar.txt leaves a weekday without a timetable")
special = {c["date"]: c["service_id"] for c in table("calendar_dates.txt") if c["exception_type"] == "1"}

# Fares go by number of stops. Read the slabs back from the feed and check every pair.
adj = defaultdict(set)
for l in lines:
    for a, b in zip(l["stops"], l["stops"][1:]):
        adj[a].add(b); adj[b].add(a)
price = {f["fare_id"]: float(f["price"]) for f in table("fare_attributes.txt")}
by_hops = defaultdict(set)
pair = {(index[r["origin_id"]], index[r["destination_id"]]): price[r["fare_id"]] for r in table("fare_rules.txt") if r["fare_id"].startswith("token")}
for a in range(len(stations)):
    dist, q = {a: 0}, [a]
    for x in q:
        for y in adj[x]:
            if y not in dist:
                dist[y] = dist[x] + 1; q.append(y)
    for b, h in dist.items():
        if b != a:
            by_hops[h].add(pair[a, b])
if any(len(v) != 1 for v in by_hops.values()):
    sys.exit("fares no longer depend only on the number of stops")
fares = [0] + [int(by_hops[h].copy().pop()) for h in range(1, max(by_hops) + 1)]

out = {"updated": table("feed_info.txt")[0]["feed_version"], "stations": stations, "lines": lines, "fares": fares, "week": week, "special": special, "trips": service}
p = ROOT / "src/data/network.json"
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), "utf-8")
print(f"{len(stations)} stations, {len(pair)} fares checked, {p.stat().st_size // 1024} KB")
