"""Preview helper: lay sprites on a background at an integer zoom."""
from __future__ import annotations
import sys
from PIL import Image
from pixels import Canvas, hexcolor


def preview(items: dict[str, Canvas], path: str, zoom: int = 8, bg: str = '#9fc5e8', cols: int = 12, cell: int = 20):
    names = list(items)
    rows = (len(names) + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * cell * zoom, rows * cell * zoom), hexcolor(bg))
    for i, n in enumerate(names):
        cv = items[n]
        x, y = (i % cols) * cell * zoom, (i // cols) * cell * zoom
        tile = cv.im.resize((cv.w * zoom, cv.h * zoom), Image.NEAREST)
        sheet.alpha_composite(tile, (x + zoom, y + zoom))
    sheet.convert('RGB').save(path)
    return path
