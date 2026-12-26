"""Ground, blocks and hazards for the four zones (16x16 tiles).

Each zone keeps the same tile shapes but its own palette and surface detail:
Web (sunrise, brand crimson), Software (afternoon steel), IA (dusk rose) and
Seguridad (night emerald). Patterns are deterministic.
"""
from __future__ import annotations
import random
from pixels import Canvas, hexcolor

INK = '#1b1417'

ZONES = {
    'web': dict(
        top=['#f0475b', '#d12a42', '#8a1428'], fill=['#3d2a31', '#33232a', '#281a20'], speck='#5f444c',
        block=['#f6dcc0', '#dca97c', '#a8683f'], accent='#d12a42', glow='#ffe3b8'),
    'soft': dict(
        top=['#b8d6f0', '#6f9ccc', '#3e6896'], fill=['#2c3f5a', '#243449', '#1b283a'], speck='#46618a',
        block=['#cfe0f1', '#86a9cf', '#4d739d'], accent='#3d86e0', glow='#d9ecff'),
    'ai': dict(
        top=['#ffa3c0', '#e5508a', '#9d2459'], fill=['#41203d', '#341832', '#27111f'], speck='#6b3560',
        block=['#ffcadb', '#ee8fb0', '#b24f78'], accent='#e5508a', glow='#ffd6e4'),
    'sec': dict(
        top=['#8ff5d6', '#33d3a2', '#168c6c'], fill=['#14262d', '#0f1d24', '#0a151a'], speck='#21495a',
        block=['#a7f0dc', '#52bd9d', '#2e806a'], accent='#33d3a2', glow='#c4fff0'),
}


def _rng(*seed) -> random.Random:
    return random.Random(hash(seed) & 0xFFFFFFFF if False else '|'.join(map(str, seed)))


def ground_top(zone: str, variant: int = 0) -> Canvas:
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, z['fill'][0])
    r = _rng(zone, 'top', variant)
    for _ in range(6):
        cv.put(r.randrange(16), r.randrange(6, 16), z['speck'])
    for _ in range(4):
        cv.put(r.randrange(16), r.randrange(6, 16), z['fill'][2])
    # surface band: highlight, body, shade
    cv.hline(0, 0, 16, z['top'][0])
    cv.rect(0, 1, 16, 2, z['top'][1])
    cv.hline(0, 3, 16, z['top'][2])
    if zone == 'web':                       # blades of ribbon hanging from the surface
        for x in range(16):
            if (x + variant * 3) % 5 in (0, 2):
                cv.put(x, 4, z['top'][1]); 
            if (x + variant * 3) % 5 == 0:
                cv.put(x, 5, z['top'][2])
    elif zone == 'soft':                    # rivets and a seam
        for x in (2, 13):
            cv.put(x, 1, z['top'][2]); cv.put(x, 2, z['top'][0])
        cv.vline(8 if variant else 7, 4, 1, z['top'][2])
    elif zone == 'ai':                      # glowing dots along the edge
        for x in range(1 + variant, 16, 5):
            cv.put(x, 1, '#fff0f6')
    else:                                   # LED pads and a trace
        for x in range(2 + variant, 16, 6):
            cv.put(x, 1, '#e8fff8'); cv.put(x, 4, z['fill'][2])
        cv.hline(0, 5, 16, z['speck'])
    return cv


def ground_fill(zone: str, variant: int = 0) -> Canvas:
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, z['fill'][1 if variant == 2 else 0])
    r = _rng(zone, 'fill', variant)
    if zone == 'soft':                      # blueprint grid
        cv.hline(0, 0, 16, z['speck']); cv.vline(0, 0, 16, z['speck'])
        for _ in range(3):
            cv.put(r.randrange(1, 16), r.randrange(1, 16), z['fill'][2])
    elif zone == 'sec':                     # circuit traces with pads
        y = 4 + variant * 4
        cv.hline(0, y, 9, z['speck']); cv.vline(8, y, 5, z['speck']); cv.hline(8, y + 4, 8, z['speck'])
        cv.put(2, y - 1, z['top'][2]); cv.put(14, y + 5, z['top'][2])
    elif zone == 'ai':                      # constellations
        pts = [(r.randrange(1, 15), r.randrange(1, 15)) for _ in range(4)]
        for x, y in pts:
            cv.put(x, y, z['speck'])
        cv.put(pts[0][0], pts[0][1], z['top'][1] if variant == 0 else z['speck'])
    else:                                   # strata
        for _ in range(8):
            cv.put(r.randrange(16), r.randrange(16), z['speck'])
        cv.hline(r.randrange(0, 6), 7 + variant, 6, z['fill'][2])
    for _ in range(3):
        cv.put(r.randrange(16), r.randrange(16), z['fill'][2])
    return cv


def block(zone: str) -> Canvas:
    """A solid floating block: beveled panels, corner studs."""
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, z['block'][1])
    cv.hline(0, 0, 16, z['block'][0]); cv.vline(0, 0, 16, z['block'][0])
    cv.hline(0, 15, 16, z['block'][2]); cv.vline(15, 0, 16, z['block'][2])
    for (x, y) in ((2, 2), (12, 2), (2, 12), (12, 12)):
        cv.rect(x, y, 2, 2, z['block'][2])
        cv.put(x, y, z['block'][0])
    cv.rect(5, 5, 6, 6, z['block'][2])
    cv.rect(6, 6, 4, 4, z['block'][1])
    cv.hline(6, 6, 4, z['block'][0])
    cv.outline(hexcolor(INK)) if False else None
    # dark outer frame so blocks separate from the sky
    for i in range(16):
        for (x, y) in ((i, 0), (i, 15), (0, i), (15, i)):
            pass
    return cv


def terminal(zone: str, frame: int = 0) -> Canvas:
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, '#262a32')
    cv.hline(0, 0, 16, '#434955'); cv.vline(0, 0, 16, '#434955')
    cv.hline(0, 15, 16, '#14161a'); cv.vline(15, 0, 16, '#14161a')
    cv.rect(2, 2, 12, 12, '#0b0d11')
    cv.hline(2, 2, 12, '#161a21')
    acc = z['accent'] if zone != 'web' else '#ff6b7e'
    for (x, y) in ((4, 5), (5, 6), (6, 7), (5, 8), (4, 9)):     # the > prompt
        cv.put(x, y, acc)
    if frame == 0:                                              # blinking cursor
        cv.hline(8, 9, 4, acc)
    else:
        cv.hline(8, 9, 4, '#1c222b')
    for (x, y) in ((1, 1), (14, 1), (1, 14), (14, 14)):
        cv.put(x, y, '#6c7482')
    return cv


def used_block() -> Canvas:
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, '#5b5760')
    cv.hline(0, 0, 16, '#7d7985'); cv.vline(0, 0, 16, '#7d7985')
    cv.hline(0, 15, 16, '#3b3840'); cv.vline(15, 0, 16, '#3b3840')
    cv.rect(2, 2, 12, 12, '#47444c')
    cv.rect(3, 3, 10, 10, '#35323a')
    for (x, y) in ((1, 1), (14, 1), (1, 14), (14, 14)):
        cv.put(x, y, '#8d8996')
    return cv


def rack(zone: str) -> Canvas:
    """Server rack tile: used as walls and obstacles in the infrastructure zones."""
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 16, '#2b313b')
    cv.hline(0, 0, 16, '#4a5261'); cv.vline(0, 0, 16, '#3a4150')
    cv.hline(0, 15, 16, '#171a20'); cv.vline(15, 0, 16, '#171a20')
    for i, y in enumerate((2, 7, 12)):
        cv.rect(2, y, 12, 3, '#161a21')
        cv.hline(2, y, 12, '#222834')
        cv.put(3, y + 1, '#43e68a' if (i + (zone == 'sec')) % 2 == 0 else '#ffb02e')
        cv.put(5, y + 1, '#43e68a' if i != 1 else '#6b7686')
        for x in range(8, 13, 2):
            cv.put(x, y + 1, '#3a4150')
    return cv


def platform(zone: str) -> Canvas:
    """One-way thin platform (top 6 rows of the tile)."""
    z = ZONES[zone]
    cv = Canvas(16, 16)
    cv.rect(0, 0, 16, 5, z['block'][1])
    cv.hline(0, 0, 16, z['block'][0])
    cv.hline(0, 4, 16, z['block'][2])
    cv.hline(1, 5, 14, '#1b1417')
    cv.put(2, 2, z['block'][2]); cv.put(13, 2, z['block'][2])
    cv.hline(5, 2, 6, z['accent'])
    return cv


def spikes() -> Canvas:
    cv = Canvas(16, 16)
    widths = [2, 2, 2, 4, 4, 4, 4, 4, 4]
    for k in range(4):
        cx = k * 4
        for i, w in enumerate(widths):
            y = 16 - len(widths) + i
            x0 = cx + (4 - w) // 2
            for xx in range(w):
                tone = '#e9edf3' if xx == 0 else ('#7b8494' if xx == w - 1 else '#b6bdc9')
                cv.put(x0 + xx, y, tone)
        cv.put(cx + 1, 7, '#e03a4e'); cv.put(cx + 2, 7, '#e03a4e')
        cv.put(cx + 1, 8, '#e03a4e')
    cv.rect(0, 15, 16, 1, '#4b5362')
    return cv


def all_tiles() -> dict[str, Canvas]:
    out: dict[str, Canvas] = {}
    for zone in ZONES:
        out[f't_{zone}_top_0'] = ground_top(zone, 0)
        out[f't_{zone}_top_1'] = ground_top(zone, 1)
        for v in range(3):
            out[f't_{zone}_fill_{v}'] = ground_fill(zone, v)
        out[f't_{zone}_block'] = block(zone)
        out[f't_{zone}_platform'] = platform(zone)
        out[f't_{zone}_rack'] = rack(zone)
        out[f't_{zone}_term_0'] = terminal(zone, 0)
        out[f't_{zone}_term_1'] = terminal(zone, 1)
    out['t_used'] = used_block()
    out['t_spikes'] = spikes()
    return out
