"""Items, enemies, badges, checkpoint, goal and scenery (all 16px based)."""
from __future__ import annotations
import math
from PIL import ImageDraw
from pixels import Canvas, hexcolor, sprite
from tiles import ZONES, INK

GOLD, GOLD_L, GOLD_D, GOLD_O = '#ffcf33', '#fff2a8', '#d9930f', '#5a3a05'


def coin(frame: int) -> Canvas:
    """Spinning bit: four frames, face / three quarters / edge / three quarters."""
    rx = (5.0, 3.5, 1.4, 3.5)[frame]
    cv = Canvas(16, 16)
    for y in range(2, 14):
        dy = (y + 0.5 - 8) / 6.0
        hw = rx * math.sqrt(max(0.0, 1 - dy * dy))
        for x in range(16):
            if abs(x + 0.5 - 8) <= hw + (0.4 if rx > 2 else 0.0):
                cv.put(x, y, GOLD)
    if rx > 2:
        for y in range(3, 13):
            cv.put(8 - int(rx) + 0, y, GOLD_D) if False else None
        cv.vline(8 - int(rx), 4, 7, GOLD_L)                      # highlight on the left rim
        cv.vline(7 + int(rx), 5, 6, GOLD_D)                      # shade on the right rim
        if frame in (0, 3):                                       # the "1" of a bit
            cv.vline(8, 5, 6, GOLD_D); cv.put(7, 6, GOLD_D); cv.hline(6, 10, 5, GOLD_D) if False else None
        if frame == 1:
            cv.vline(8, 5, 6, GOLD_D)
    else:
        cv.vline(8, 3, 10, GOLD_D)
    cv.outline(hexcolor(GOLD_O))
    return cv


def bug(frame: int) -> Canvas:
    """Walker. Frame 0/1 alternate the legs, 2 is squashed."""
    cr, hi, dk, base = '#d12a42', '#f4707d', '#8a1428', '#3a0b14'
    cv = Canvas(16, 16)
    if frame == 2:
        for y in range(10, 14):
            for x in range(16):
                dx, dy = (x + 0.5 - 8) / 8.0, (y + 0.5 - 13) / 4.0
                if dx * dx + dy * dy <= 1:
                    cv.put(x, y, cr)
        cv.hline(1, 13, 14, base); cv.hline(3, 11, 4, hi)
        cv.put(10, 11, '#ffffff'); cv.put(12, 11, '#ffffff'); cv.put(10, 12, INK); cv.put(12, 12, INK)
        cv.outline(hexcolor(INK))
        return cv
    for y in range(4, 12):
        for x in range(16):
            dx, dy = (x + 0.5 - 8) / 7.0, (y + 0.5 - 12) / 8.0
            if dx * dx + dy * dy <= 1:
                cv.put(x, y, cr)
    for y in range(5, 8):                                         # shell highlight
        for x in range(4, 9):
            if ((x - 6) / 3.0) ** 2 + ((y - 6) / 1.6) ** 2 <= 1:
                cv.put(x, y, hi)
    cv.vline(8, 6, 6, dk)                                         # seam
    cv.hline(1, 11, 14, base)
    cv.rect(10, 6, 4, 4, '#ffffff'); cv.put(10, 6, None); cv.put(13, 6, None)
    cv.rect(12, 7, 2, 3, INK)                                     # pupil, looking ahead
    cv.hline(9, 5, 5, INK); cv.put(9, 4, INK)                     # angry brow
    cv.put(12, 3, INK); cv.put(13, 2, INK); cv.put(14, 2, INK)    # antenna
    legs = [(3, 12), (7, 12), (11, 12)]
    for i, (x, y) in enumerate(legs):
        up = (i + frame) % 2
        cv.rect(x, y + (0 if up else 1), 2, 1, base)
        cv.rect(x + (0 if up else 1), y + 1 + (0 if up else 0), 2, 1, base)
    cv.outline(hexcolor(INK))
    return cv


def bot(frame: int) -> Canvas:
    """Flyer: a little surveillance drone with a red eye. 0/1 rotor frames, 2 = hit."""
    st, st_l, st_d, eye = '#9db0c6', '#d6e2ef', '#566679', '#ff4256'
    cv = Canvas(16, 16)
    for y in range(5, 13):
        for x in range(1, 15):
            dx, dy = (x + 0.5 - 8) / 7.0, (y + 0.5 - 9) / 4.2
            if abs(dx) ** 3.0 + abs(dy) ** 3.0 <= 1:
                cv.put(x, y, st)
    cv.hline(3, 5, 9, st_l); cv.hline(2, 6, 5, st_l)
    cv.hline(2, 11, 12, st_d); cv.hline(3, 12, 10, st_d)
    cv.rect(9, 6, 5, 5, '#1f2733')                                # eye socket
    cv.rect(10, 7, 3, 3, eye)
    cv.put(10, 7, '#ffffff')
    cv.put(8, 4, st_d); cv.put(8, 3, st_d)                       # mast
    if frame == 0:
        cv.hline(1, 2, 14, '#c9d3df'); cv.hline(2, 1, 12, '#8d99a8')
    elif frame == 1:
        cv.hline(5, 2, 6, '#c9d3df')
    else:
        for y in range(3, 14):
            for x in range(16):
                if cv.get(x, y)[3]:
                    cv.put(x, y, '#ffffff')
    cv.put(4, 13, st_d); cv.put(11, 13, st_d); cv.put(4, 14, st_d); cv.put(11, 14, st_d)
    cv.outline(hexcolor(INK))
    return cv


GLYPHS = {
    'web': ['..####..', '.#.##.#.', '#..##..#', '########', '#..##..#', '.#.##.#.', '..####..'],
    'soft': ['..#..#.#..', '.#...#..#.', '#...#....#', '.#..#...#.', '..#.#..#..'],
    'ai': ['...##...', '...##...', '..####..', '########', '########', '..####..', '...##...', '...##...'],
    'sec': ['########', '########', '###..###', '###..###', '.##..##.', '..####..', '...##...'],
}


def badge(zone: str) -> Canvas:
    z = ZONES[zone]
    cv = Canvas(20, 20)
    d = ImageDraw.Draw(cv.im)
    def hexa(r, col):
        pts = [(9.5 + r * math.cos(math.radians(a)), 9.5 + r * math.sin(math.radians(a))) for a in (-90, -30, 30, 90, 150, 210)]
        d.polygon(pts, fill=hexcolor(col))
    hexa(9.4, '#ffffff'); hexa(8.2, z['accent']); hexa(6.6, '#15181e')
    g = GLYPHS[zone]
    gw, gh = len(g[0]), len(g)
    ox, oy = (20 - gw) // 2, (20 - gh) // 2
    for yy, row in enumerate(g):
        for xx, ch in enumerate(row):
            if ch == '#':
                cv.put(ox + xx, oy + yy, z['glow'])
    if zone == 'soft':                                           # the slash of </>
        for (x, y) in ((11, 5), (11, 6), (10, 7), (10, 8), (9, 9), (9, 10), (9, 11)):
            pass
    cv.put(5, 5, '#ffffff'); cv.put(6, 4, '#ffffff')
    cv.outline(hexcolor(INK))
    return cv


def checkpoint(state: int) -> Canvas:
    """16x32 post. state 0 = off, 1/2 = flag waving."""
    cv = Canvas(16, 32)
    cv.rect(7, 6, 2, 24, '#aeb7c2'); cv.vline(8, 6, 24, '#6f7886')
    cv.rect(5, 28, 6, 4, '#4a525e'); cv.hline(5, 28, 6, '#7b8594')
    cv.rect(6, 3, 4, 4, '#dfe6ee'); cv.put(6, 3, '#ffffff'); cv.rect(8, 5, 2, 2, '#8a94a1')
    if state == 0:
        for r, w in enumerate((7, 6, 5, 4, 3, 2)):
            cv.hline(9, 17 + r, w, '#7a8290')
    else:
        lift = 0 if state == 1 else 1
        for r, w in enumerate((8, 7, 6, 4, 3, 2)):
            cv.hline(9, 5 + r + (lift if r > 2 else 0), w, '#d12a42')
        cv.hline(9, 5, 7, '#f4707d')
    cv.outline(hexcolor(INK))
    return cv


LETTERS = {
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
}


def goal_flag(frame: int) -> Canvas:
    cv = Canvas(16, 12)
    for y in range(12):
        wave = (1 if (y // 3 + frame) % 2 else 0)
        for x in range(14):
            if x + wave < 15:
                cv.put(x + wave, y, '#d12a42')
    cv.hline(0, 0, 15, '#f4707d')
    for i, ch in enumerate('OA'):
        for yy, row in enumerate(LETTERS[ch]):
            for xx, c in enumerate(row):
                if c == '#':
                    cv.put(2 + i * 6 + xx, 2 + yy, '#ffffff')
    cv.outline(hexcolor(INK))
    return cv


def goal_pole() -> Canvas:
    """One 16x16 segment of the goal pole; the top segment carries a gold finial."""
    cv = Canvas(16, 16)
    cv.rect(7, 0, 2, 16, '#c9d1db'); cv.vline(8, 0, 16, '#7f8998'); cv.vline(7, 0, 16, '#eef2f7')
    cv.outline(hexcolor(INK))
    return cv


def goal_top() -> Canvas:
    cv = Canvas(16, 16)
    cv.rect(7, 6, 2, 10, '#c9d1db'); cv.vline(8, 6, 10, '#7f8998'); cv.vline(7, 6, 10, '#eef2f7')
    for y in range(1, 8):
        for x in range(16):
            dx, dy = (x + 0.5 - 8) / 3.6, (y + 0.5 - 4) / 3.4
            if dx * dx + dy * dy <= 1:
                cv.put(x, y, GOLD)
    cv.put(7, 2, GOLD_L); cv.put(6, 3, GOLD_L); cv.put(10, 5, GOLD_D); cv.put(9, 6, GOLD_D)
    cv.outline(hexcolor(INK))
    return cv


# ----------------------------------------------------------------------------- scenery

def post(zone: str) -> Canvas:
    """Gate pillar, 16x48, striped in the zone accent."""
    z = ZONES[zone]
    cv = Canvas(16, 48)
    cv.rect(4, 0, 8, 48, '#2a2f39'); cv.vline(4, 0, 48, '#444b59'); cv.vline(11, 0, 48, '#171a20')
    for y in range(6, 48, 12):
        cv.rect(4, y, 8, 3, z['accent']); cv.hline(4, y, 8, z['glow'])
    cv.rect(2, 0, 12, 4, '#3a414e'); cv.hline(2, 0, 12, '#5a6374'); cv.hline(2, 3, 12, '#171a20')
    cv.rect(2, 44, 12, 4, '#3a414e'); cv.hline(2, 44, 12, '#5a6374')
    cv.outline(hexcolor(INK))
    return cv


def arrow_sign() -> Canvas:
    cv = Canvas(16, 24)
    cv.rect(7, 10, 2, 14, '#7b5a3c'); cv.vline(7, 10, 14, '#a07a52')
    cv.rect(1, 2, 14, 9, '#f2e2c4'); cv.hline(1, 2, 14, '#fff6e0'); cv.hline(1, 10, 14, '#c9b48c')
    for i, w in enumerate((1, 2, 3, 4, 3, 2, 1)):
        pass
    cv.hline(3, 6, 8, '#ae1428')
    for k in range(4):
        cv.put(10 + k // 2 + (0 if k < 2 else 0), 3 + k, '#ae1428') if False else None
    for (x, y) in ((9, 4), (10, 5), (11, 6), (10, 7), (9, 8)):
        cv.put(x, y, '#ae1428')
    cv.outline(hexcolor(INK))
    return cv


def sign_web() -> Canvas:
    """A browser-window signpost."""
    cv = Canvas(24, 32)
    cv.rect(11, 18, 2, 14, '#6d4f36'); cv.vline(11, 18, 14, '#93704c')
    cv.rect(1, 2, 22, 17, '#fff7e8'); cv.rect(1, 2, 22, 4, '#d12a42')
    for x in (3, 5, 7):
        cv.put(x, 4, '#ffd1d8')
    cv.hline(3, 9, 12, '#d9b98f'); cv.hline(3, 12, 17, '#e8d3b0'); cv.hline(3, 15, 9, '#e8d3b0')
    cv.rect(15, 8, 6, 5, '#f0475b'); cv.put(16, 9, '#ffd1d8')
    cv.outline(hexcolor(INK))
    return cv


def bush_web() -> Canvas:
    cv = Canvas(32, 16)
    for (cx, cy, r) in ((8, 11, 6.5), (15, 8, 7.5), (23, 11, 6.5)):
        for y in range(16):
            for x in range(32):
                if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r and y <= 15:
                    cv.put(x, y, '#e8566a' if (x * 3 + y * 5) % 7 else '#ff9aa8')
    for (x, y) in ((6, 8), (12, 5), (19, 6), (24, 9), (15, 10), (9, 12), (21, 12)):
        cv.put(x, y, '#ffe9c9')
    cv.hline(0, 15, 32, '#8a1428')
    cv.outline(hexcolor(INK))
    return cv


def monitor() -> Canvas:
    cv = Canvas(20, 24)
    cv.rect(8, 16, 4, 6, '#4a525e'); cv.rect(4, 21, 12, 2, '#3a414e')
    cv.rect(1, 1, 18, 15, '#2b313b'); cv.hline(1, 1, 18, '#5a6374')
    cv.rect(3, 3, 14, 11, '#0c1118')
    for i, (w, col) in enumerate(((6, '#7fb2ff'), (9, '#9fd0ff'), (4, '#ffd479'), (8, '#7fb2ff'), (5, '#9fd0ff'))):
        cv.hline(4 + (2 if i in (1, 3) else 0), 4 + i * 2, w, col)
    cv.outline(hexcolor(INK))
    return cv


def plant() -> Canvas:
    cv = Canvas(16, 20)
    cv.rect(4, 13, 8, 6, '#c9a27a'); cv.hline(3, 13, 10, '#e2c39d'); cv.hline(4, 18, 8, '#8c6a49')
    for (x, y, h) in ((8, 12, 10), (5, 12, 7), (11, 12, 8)):
        for k in range(h):
            cv.put(x + (k // 4 if x > 8 else -(k // 4) if x < 8 else 0), y - k, '#4cae6a')
    for (x, y) in ((6, 4), (10, 5), (8, 2), (4, 7), (12, 6)):
        cv.rect(x, y, 2, 2, '#6fd08a')
    cv.outline(hexcolor(INK))
    return cv


def orb() -> Canvas:
    cv = Canvas(16, 16)
    for y in range(16):
        for x in range(16):
            d = math.hypot(x + 0.5 - 8, y + 0.5 - 8)
            if d <= 5:
                cv.put(x, y, '#ff8fb3' if d > 3 else '#ffd6e4')
            elif d <= 6.4:
                cv.put(x, y, '#e5508a')
    cv.put(6, 5, '#ffffff'); cv.put(7, 5, '#ffffff'); cv.put(6, 6, '#ffffff')
    cv.outline(hexcolor(INK))
    return cv


def chip() -> Canvas:
    cv = Canvas(24, 24)
    cv.rect(4, 4, 16, 16, '#2b2330'); cv.hline(4, 4, 16, '#5a4a63'); cv.vline(4, 4, 16, '#4a3c52')
    cv.rect(8, 8, 8, 8, '#e5508a'); cv.rect(9, 9, 6, 6, '#41203d'); cv.put(11, 11, '#ffd6e4'); cv.put(12, 12, '#ffd6e4')
    for k in range(5):
        cv.rect(1, 6 + k * 3, 3, 1, '#c9b2c6'); cv.rect(20, 6 + k * 3, 3, 1, '#c9b2c6')
        cv.rect(6 + k * 3, 1, 1, 3, '#c9b2c6'); cv.rect(6 + k * 3, 20, 1, 3, '#c9b2c6')
    cv.outline(hexcolor(INK))
    return cv


def camera() -> Canvas:
    cv = Canvas(24, 32)
    cv.rect(11, 12, 3, 20, '#4a525e'); cv.vline(11, 12, 20, '#7b8594')
    cv.rect(3, 4, 16, 8, '#cfd6df'); cv.hline(3, 4, 16, '#ffffff'); cv.hline(3, 11, 16, '#7b8594')
    cv.rect(15, 5, 6, 6, '#1f2733'); cv.rect(17, 6, 3, 4, '#33d3a2'); cv.put(17, 6, '#e8fff8')
    cv.rect(9, 11, 5, 3, '#8d97a5')
    cv.rect(6, 29, 11, 3, '#4a525e')
    cv.outline(hexcolor(INK))
    return cv


def lock() -> Canvas:
    cv = Canvas(20, 24)
    for y in range(2, 12):
        for x in range(20):
            d = math.hypot(x + 0.5 - 10, y + 0.5 - 9)
            if 4.2 <= d <= 6.6 and y <= 11:
                cv.put(x, y, '#cfd6df')
    cv.rect(3, 11, 14, 11, '#33d3a2'); cv.hline(3, 11, 14, '#8ff5d6'); cv.hline(3, 21, 14, '#168c6c'); cv.vline(16, 11, 11, '#1f9c7a')
    cv.rect(9, 14, 2, 4, '#0b151a'); cv.rect(8, 14, 4, 2, '#0b151a')
    cv.outline(hexcolor(INK))
    return cv


def house() -> Canvas:
    """The studio at the end of the level: where the visitor says hello."""
    cv = Canvas(48, 52)
    cv.rect(3, 20, 42, 32, '#2b313b'); cv.hline(3, 20, 42, '#4a5261')
    for y in range(24, 50, 4):
        cv.hline(3, y, 42, '#242a33')
    cv.rect(0, 13, 48, 7, '#d12a42'); cv.hline(0, 13, 48, '#f4707d'); cv.hline(0, 19, 48, '#8a1428')
    cv.rect(4, 2, 40, 11, '#171a20'); cv.hline(4, 2, 40, '#3a414e')
    for i, ch in enumerate('OA'):
        for yy, row in enumerate(LETTERS[ch]):
            for xx, c in enumerate(row):
                if c == '#':
                    cv.put(17 + i * 8 + xx, 4 + yy, '#ffffff')
    cv.rect(18, 30, 12, 22, '#ffd98a'); cv.rect(19, 31, 10, 21, '#fff1c8')
    cv.rect(18, 30, 12, 2, '#8a1428'); cv.vline(23, 32, 20, '#e6c27a'); cv.vline(24, 32, 20, '#e6c27a')
    cv.rect(6, 27, 8, 8, '#0c1118'); cv.rect(7, 28, 6, 6, '#9fd0ff'); cv.hline(7, 31, 6, '#7fb2ff')
    cv.rect(34, 27, 8, 8, '#0c1118'); cv.rect(35, 28, 6, 6, '#9fd0ff'); cv.hline(35, 31, 6, '#7fb2ff')
    cv.outline(hexcolor(INK))
    return cv


def all_actors() -> dict[str, Canvas]:
    out: dict[str, Canvas] = {}
    for f in range(4):
        out[f'coin_{f}'] = coin(f)
    for f in range(3):
        out[f'bug_{f}'] = bug(f)
        out[f'bot_{f}'] = bot(f)
    for z in ZONES:
        out[f'badge_{z}'] = badge(z)
        out[f'post_{z}'] = post(z)
    for s in range(3):
        out[f'cp_{s}'] = checkpoint(s)
    out['goal_flag_0'] = goal_flag(0)
    out['goal_flag_1'] = goal_flag(1)
    out['goal_pole'] = goal_pole()
    out['goal_top'] = goal_top()
    out['d_arrow'] = arrow_sign()
    out['d_web_sign'] = sign_web()
    out['d_web_bush'] = bush_web()
    out['d_soft_monitor'] = monitor()
    out['d_soft_plant'] = plant()
    out['d_ai_orb'] = orb()
    out['d_ai_chip'] = chip()
    out['d_sec_camera'] = camera()
    out['d_sec_lock'] = lock()
    out['d_house'] = house()
    return out
