"""Oliver, hand-authored at 16x24 (hitbox 10x22).

He is drawn from the owner's look: curly brown hair, round glasses, a
charcoal jacket over a crimson tee, cream trousers. The head is front facing
(so the glasses always read), the body walks in profile to the right and the
renderer mirrors it for the other direction. A one pixel dark outline is added
to the whole silhouette at the end so he stays readable on any sky.
"""
from __future__ import annotations
from pixels import Canvas, hexcolor

INK = '#1b1417'
P = {
    'h': '#4d2f1b', 'H': '#7a4b2a', 'd': '#2e1a10',      # hair
    's': '#e8b78c', 'S': '#c58a60',                      # skin
    'f': '#2a2a31', 'l': '#f3dcc6', 'w': '#ffffff', 'e': '#1b1417',  # glasses
    'm': '#a4604a',                                      # mouth
    'j': '#363940', 'J': '#52565f', 'q': '#25272d',      # jacket
    'r': '#ae1428', 'R': '#7c0e1d',                      # tee
    'c': '#eee3c7', 'C': '#c9b995',                      # trousers
    'b': '#3a2a24', 'B': '#f1ece1',                      # shoes
}

W, H = 14, 22          # content size; the final canvas adds a 1px outline margin
HEAD_ROWS = 11
TORSO_ROWS = 5


def head(blink: bool = False, gaze: int = 1) -> Canvas:
    cv = Canvas(W, HEAD_ROWS)
    rows = [
        '...hHh..hHh...',
        '.hHhhhhhhhhHh.',
        'hHhhdhhhhdhhHh',
        'hhdhhhhhhhhdhh',
        'hhh' + 's' * 8 + 'hhh',
        'h' + 's' * 12 + 'h',
        '.' + 's' * 12 + '.',
        '.' + 's' * 12 + '.',
        '.' + 's' * 12 + '.',
        '.' + 's' * 12 + '.',
        '..' + 's' * 10 + '..',
    ]
    for y, row in enumerate(rows):
        assert len(row) == W, ('head', y, len(row))
    cv.paint(rows, P)
    # hair fringe shadow where it meets the forehead
    for x in range(3, 11):
        cv.put(x, 4, P['S'] if x in (3, 10) else P['s'])
    # round glasses: two 5x5 rings and a two pixel bridge
    for ox in (1, 8):
        ring = ['.fff.', 'flllf', 'flllf', 'flllf', '.fff.']
        for yy, r in enumerate(ring):
            for xx, ch in enumerate(r):
                if ch == 'f':
                    cv.put(ox + xx, 5 + yy, P['f'])
                elif ch == 'l':
                    cv.put(ox + xx, 5 + yy, P['l'])
        cv.put(ox + 1, 6, P['w'])
        px = ox + 1 + gaze            # gaze 0..2 selects the pupil column
        if blink:
            for xx in range(3):
                cv.put(ox + 1 + xx, 7, P['f'])
        else:
            cv.put(px, 7, P['e'])
            cv.put(px, 8, P['e'])
    cv.put(6, 7, P['f']); cv.put(7, 7, P['f'])        # bridge
    cv.put(6, 6, P['S']); cv.put(7, 6, P['S'])        # nose shade under the bridge
    cv.put(6, 10, P['m']); cv.put(7, 10, P['m'])
    return cv


def torso(arm_near=(0, 0), arm_far=(0, 0), both_up: bool = False) -> Canvas:
    """Jacket over a crimson tee, neck in the collar. arm_* shift the sleeve+hand."""
    cv = Canvas(W, TORSO_ROWS + 3)           # a little spare height so arms can swing
    body = [
        '....jrssrj....',
        '....jjrrjj....',
        '....jqqqqj....'.replace('qqqq', 'jqqj'),
        '....jjqqjj....',
        '....qqqqqq....',
    ]
    for y, row in enumerate(body):
        assert len(row) == W, ('torso', y, len(row))
    cv.paint(body, P)
    cv.put(5, 0, P['R']); cv.put(8, 0, P['R'])
    cv.put(5, 2, P['J']); cv.put(8, 2, P['J'])      # shoulder light
    def arm(sx: int, shift: tuple[int, int], near: bool):
        dx, dy = shift
        sleeve = P['j'] if near else P['q']
        edge = P['J'] if near else P['q']
        if both_up:
            for r in range(3):
                cv.put(sx + (0 if near else 0), 1 - r + 1, sleeve); cv.put(sx + 1, 1 - r + 1, edge)
            cv.put(sx, -1 + 1, P['s']); cv.put(sx + 1, -1 + 1, P['s'])
            return
        for r in range(3):
            cv.put(sx + dx, 1 + r + dy, sleeve); cv.put(sx + 1 + dx, 1 + r + dy, edge if near else sleeve)
        cv.put(sx + dx * 2, 4 + dy, P['s']); cv.put(sx + 1 + dx * 2, 4 + dy, P['s'])
    arm(2, arm_far, False)
    arm(10, arm_near, True)
    return cv


def leg(cv: Canvas, y0: int, hip: int, ankle: int, lift: int = 0, far: bool = False):
    n = 4 - lift
    for r in range(n):
        x = hip if n == 1 else round(hip + (ankle - hip) * r / (n - 1))
        for dx in range(3):
            shade = P['C'] if (far or dx == 0) else P['c']
            cv.put(x + dx - 1, y0 + r, shade)
    sy = y0 + n
    for k in range(4):
        cv.put(ankle - 1 + k, sy, P['q'] if far else P['b'])
        cv.put(ankle - 1 + k, sy + 1, P['C'] if far else P['B'])


def legs(near=(7, 7, 0), far=(6, 6, 0)) -> Canvas:
    cv = Canvas(W, 6)
    leg(cv, 0, far[0], far[1], far[2], far=True)
    leg(cv, 0, near[0], near[1], near[2])
    return cv


def assemble(head_cv: Canvas, torso_cv: Canvas, legs_cv: Canvas, bob: int = 0, head_dx: int = 0) -> Canvas:
    body = Canvas(W, H)
    body.blit(torso_cv, 0, HEAD_ROWS + bob)
    body.blit(legs_cv, 0, HEAD_ROWS + TORSO_ROWS)
    body.blit(head_cv, head_dx, bob)
    out = Canvas(16, 24)
    out.blit(body, 1, 1)
    out.outline(hexcolor(INK))
    return out


def frames() -> dict[str, Canvas]:
    f: dict[str, Canvas] = {}
    h0 = head()
    hb = head(blink=True)
    stand = legs(near=(9, 9, 0), far=(4, 4, 0))
    f['oli_idle_0'] = assemble(h0, torso(), stand)
    f['oli_idle_1'] = assemble(h0, torso((0, 1), (0, 1)), stand, bob=1)
    f['oli_blink'] = assemble(hb, torso(), stand)
    # run cycle (near leg is the lighter one): contact, down, passing, then the mirror
    cycle = [
        (legs(near=(7, 10, 0), far=(6, 3, 0)), 0, ((1, 0), (-1, 0))),
        (legs(near=(7, 9, 0), far=(6, 4, 1)), 1, ((1, 0), (-1, 0))),
        (legs(near=(7, 7, 0), far=(6, 8, 2)), 0, ((0, 0), (0, 0))),
        (legs(near=(6, 3, 0), far=(7, 10, 0)), 0, ((-1, 0), (1, 0))),
        (legs(near=(6, 4, 1), far=(7, 9, 0)), 1, ((-1, 0), (1, 0))),
        (legs(near=(6, 8, 2), far=(7, 7, 0)), 0, ((0, 0), (0, 0))),
    ]
    for i, (lg, bob, (an, af)) in enumerate(cycle):
        f[f'oli_run_{i}'] = assemble(head(gaze=2), torso(an, af), lg, bob=bob)
    f['oli_jump'] = assemble(head(gaze=2), torso(both_up=True), legs(near=(8, 11, 1), far=(5, 3, 0)))
    f['oli_fall'] = assemble(head(gaze=2), torso((1, 0), (-1, 0)), legs(near=(8, 10, 0), far=(5, 3, 0)))
    f['oli_hurt'] = assemble(head(blink=True), torso((1, 0), (-1, 0)), legs(near=(8, 9, 0), far=(5, 4, 0)), head_dx=-1)
    f['oli_win_0'] = assemble(head(), torso(both_up=True), stand)
    f['oli_win_1'] = assemble(head(), torso(both_up=True), stand, bob=1)
    return f


if __name__ == '__main__':
    import sys
    from PIL import Image
    fr = frames()
    names = list(fr)
    scale = 12
    bgs = ['#f3c9a6', '#243447', '#ffffff']
    sheet = Image.new('RGBA', (len(names) * 18 * scale // 1, len(bgs) * 26 * scale), (0, 0, 0, 255))
    for bi, bg in enumerate(bgs):
        for i, n in enumerate(names):
            cell = Image.new('RGBA', (18, 26), hexcolor(bg))
            cell.alpha_composite(fr[n].im, (1, 1))
            cell = cell.resize((18 * scale, 26 * scale), Image.NEAREST)
            sheet.paste(cell, (i * 18 * scale, bi * 26 * scale))
    out = sys.argv[1] if len(sys.argv) > 1 else 'oliver-preview.png'
    sheet.convert('RGB').save(out)
    print(out, len(names), 'frames')
