"""Regression checks from checked-in GDS files. Run without -O."""
import hashlib
import json
import math
from pathlib import Path
import klayout.db as k

root = Path(__file__).resolve().parents[1] / "public/pic"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def verify(path):
    meta = read(path.with_suffix(".json"))
    assert hashlib.sha256(path.read_bytes()).hexdigest() == meta["sha256"]
    ly = k.Layout()
    ly.read(str(path))
    assert ly.dbu == .001 and ly.top_cell().name == meta["cell"]
    region = k.Region(ly.top_cell().begin_shapes_rec(ly.layer(1, 0))).merged()
    report = meta["report"]
    assert region.width_check(400).size() == len(report["markers"]["width"])
    assert region.space_check(200).size() == len(report["markers"]["space"])
    groups = []
    for poly in region.each():
        groups.append({i for i, probes in enumerate(report["probes"])
                       if all(poly.inside(k.Point(round(x*1000), round(y*1000))) for x, y in probes)})
    assert sorted(map(sorted, groups)) == [[i] for i in range(len(report["probes"]))]
    return meta, region


for item in read(root/"native/manifest.json"):
    path = root/(item["id"]+".gds")
    assert hashlib.sha256(path.read_bytes()).hexdigest() == item["gdsSha256"]
    if item["id"] != "filterbank":
        data, _ = verify(path)
        assert not any(data["report"]["markers"].values())

rows = read(root/"routes/index.json")
assert len(rows) == len({row["sha256"] for row in rows}) == 19
passing = []
for i, row in enumerate(rows):
    meta, region = verify(root/"routes"/(row["id"]+".gds"))
    assert meta["sha256"] == row["sha256"] and row["paths"] == meta["layers"][0]["polygons"]
    assert row["connected"] and row["markers"] == meta["report"]["markers"]
    assert row["drc"] == sum(map(len, row["markers"].values()))
    if not i:
        baseline = region
        assert row["drc"] == 11 and row["gap"] == 100
    diff = region ^ baseline
    assert (diff - k.Region(k.Box(90000, 20000, 170000, 23000))).is_empty()
    assert math.isclose(row["xor"], diff.area()/1e6)
    a, b = map(k.Region, region.each())
    assert a.separation_check(b, row["gap"]).is_empty()
    assert not a.separation_check(b, row["gap"]+1).is_empty()
    if not row["drc"] and row["gap"] >= 250 and row["radius"] >= 10:
        if abs(row["delta"])*2*math.pi*2.4/1.55 <= .030:
            passing.append(row["id"])
assert passing == ["offset-200-20"]
assert read(root/"amzi.json")["sha256"] == read(root/"routes/offset-200-20.json")["sha256"]
print("PASS: native manifest, 3 designs, baseline, 18 alternatives, default selection")
