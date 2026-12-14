"""Build original parametric PIC test layouts and audit the serialized masks."""
from pathlib import Path
from math import cos, sin, pi, hypot
from hashlib import sha256
import json
import klayout.db as k

ROOT = Path(__file__).resolve().parents[1] / 'public/pic'
LAB = ROOT / 'routes'
LAB.mkdir(exist_ok=True)
DBU = .001  # um


def point(x, y):
    return k.Point(round(x / DBU), round(y / DBU))


def smooth(x, y, span, rise, n=100):
    return [(x + span*i/n, y + rise*(1-cos(pi*i/n))/2) for i in range(n+1)]


def length(points):
    return sum(hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(points, points[1:]))


def mask(cell, layer, xy, width=.5):
    cell.shapes(layer).insert(k.DPath([k.DPoint(x, y) for x, y in xy], width).polygon().to_itype(DBU))
    return length(xy)


def build(path, channels=1, shift=0, span=20, ring=False):
    ly = k.Layout()
    ly.dbu = DBU
    wg = ly.layer(1, 0)
    top = ly.create_cell('RING_10' if ring else f'AMZI_BANK_{channels}')
    lengths, ports = [], []

    def child(parent, name, y=0):
        cell = ly.create_cell(name)
        parent.insert(k.CellInstArray(cell.cell_index(), k.Trans(point(0, y))))
        return cell

    if ring:
        circle = child(top, 'CAVITY')
        def disk(r):
            return k.Region(k.Polygon([point(r*cos(i*pi/360), 10.7+r*sin(i*pi/360)) for i in range(720)]))
        circle.shapes(wg).insert(disk(10.25) - disk(9.75))
        mask(top, wg, [(-14, 0), (14, 0)])
        ports = [[[-13, 0], [13, 0]], [[0, 20.7], [0, .7]]]
    else:
        for j in range(channels):
            y = 74*j
            lane = child(top, f'CH{j+1}', y)
            ports.append([[1, y], [259, y], [90, y+22], [170, y+22], [130, y-12-4*j]])
            for side in (0, 1):
                block = child(lane, f'MMI_{j}_{side}')
                def rect(a, b, h):
                    block.shapes(wg).insert(k.Box(point(a, -h), point(b, h)))
                rect(240 if side else 0, 260 if side else 20, .25)
                rect(226 if side else 20, 240 if side else 34, 2)
            arms = []
            for sign, height in [(1, 22), (-1, 12+4*j)]:
                h = sign*height
                start = sign*1.1
                pts = [(34, start)] + smooth(36, start, 54, h-start)
                if sign == 1 and shift:
                    pts += smooth(112-span, h, span, -shift)
                    pts += smooth(148, h-shift, span, shift)
                pts += smooth(170, h, 54, start-h) + [(226, start)]
                arms.append(mask(lane, wg, pts))
            lengths.append(arms)
            if channels == 1:
                # Independent monitor net with a 100 nm as-drawn edge gap.
                monitor = child(lane, 'MONITOR')
                mask(monitor, wg, [(0, 40)] + smooth(46, 40, 60, -17.4)
                     + smooth(154, 22.6, 60, 17.4) + [(260, 40)])
                ports.append([[1, 40], [130, 22.6], [259, 40]])

    opt = k.SaveLayoutOptions()
    opt.gds2_write_timestamps = False
    ly.write(str(path), opt)
    return inspect(path, ports, lengths)


def bounds(box):
    return [[box.left/1000, box.bottom/1000], [box.right/1000, box.top/1000]]


def polygon(poly):
    return [[p.x/1000, p.y/1000] for p in poly.resolved_holes().each_point_hull()]


def inspect(path, ports, lengths):
    ly = k.Layout()
    ly.read(str(path))
    assert ly.dbu == DBU
    top = ly.top_cell()
    wg = ly.layer(1, 0)
    region = k.Region(top.begin_shapes_rec(wg)).merged()
    components = list(region.each())
    membership = [[next((i for i, poly in enumerate(components) if poly.inside(point(*p))), -1)
                   for p in group] for group in ports]
    connected = (len(components) == len(ports) == len({g[0] for g in membership})
                 and all(min(g) >= 0 and len(set(g)) == 1 for g in membership))
    markers = {key: [bounds(pair.bbox()) for pair in pairs.each()]
               for key, pairs in [('width', region.width_check(400)), ('space', region.space_check(200))]}
    # Largest passing integer threshold, between distinct nets only.
    gap = None
    if len(components) == 2:
        a, b = map(k.Region, components)
        lo, hi = 0, 10000
        while hi - lo > 1:
            mid = (hi + lo)//2
            if a.separation_check(b, mid).is_empty():
                lo = mid
            else:
                hi = mid
        gap = lo
    parts, shapes, stages = [], [], []
    for inst in top.each_inst():
        name = inst.cell.name
        parts.append(dict(id=name, kind='CELL', cell=name, bounds=bounds(inst.bbox())))
    it = top.begin_shapes_rec(wg)
    while not it.at_end():
        shapes.append(polygon(it.shape().polygon.transformed(it.trans())))
        stages.append(1 if it.cell().name.startswith(('MMI', 'CAVITY')) else 2)
        it.next()
    raw = path.read_bytes()
    report = dict(engine='klayout.db '+k.__version__, markers=markers, connected=connected,
                  gapNm=gap, probes=ports, netComponents=membership, componentCount=len(components),
                  armLengths=lengths, rulesNm=dict(width=400, space=200))
    data = dict(id=path.stem, cell=top.name, bounds=bounds(top.bbox()), unitMeters=1e-6,
                polygonCount=len(shapes), bytes=len(raw), sha256=sha256(raw).hexdigest(),
                provenance='CircuitMind parametric mask / scripts/export_pic_assets.py',
                parts=parts, layers=[dict(id='1/0', polygons=shapes, construction=stages)], report=report)
    path.with_suffix('.json').write_text(json.dumps(data, separators=(',', ':')), encoding='utf8')
    return data, region


def run():
    for name, args in [('ring', dict(ring=True)), ('bank', dict(channels=4)), ('amzi', dict(shift=.2))]:
        data, _ = build(ROOT / (name+'.gds'), **args)
        report = data['report']
        print(name, report['connected'], [len(v) for v in report['markers'].values()])
        assert report['connected'] and not any(report['markers'].values())

    rows = []
    for nm, span in [(0, 20)] + [(d, s) for d in (50, 100, 150, 200, 400, 800) for s in (4, 10, 20)]:
        name = f'offset-{nm}-{span}'
        data, region = build(LAB / (name+'.gds'), shift=nm/1000, span=span)
        r = data['report']
        if not rows:
            baseline = region
            original = r['armLengths'][0][0]
            assert r['markers']['space']
        radius = 2*span**2/(pi**2*nm/1000) if nm else None
        change = r['armLengths'][0][0]-original
        rows.append(dict(id=name, shift=nm, span=span, radius=radius, sha256=data['sha256'],
                         gap=r['gapNm'], drc=sum(map(len, r['markers'].values())), connected=r['connected'],
                         lengths=r['armLengths'][0], delta=change, xor=(baseline ^ region).area()*DBU**2,
                         paths=data['layers'][0]['polygons'], markers=r['markers']))
    assert any(not row['drc'] and row['connected'] for row in rows)
    (LAB/'index.json').write_text(json.dumps(rows, separators=(',', ':')), encoding='utf8')
    for row in rows:
        print(row['id'], row['drc'], row['connected'], round(row['delta'], 5))


if __name__ == '__main__':
    run()
