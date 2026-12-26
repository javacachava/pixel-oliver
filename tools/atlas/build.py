#!/usr/bin/env python3
"""Genera el atlas de sprites de Pixel Oliver (PNG y JSON) a partir de los módulos de arte.

Todo el arte se dibuja con código: cada sprite es una lista de cadenas (un carácter por píxel), así que el
atlas puede revisarse como texto y regenerarse sin depender de ninguna herramienta gráfica.

Uso, desde la raíz del repositorio:

    python3 tools/atlas/build.py           escribe public/assets/atlas.png y public/assets/atlas.json
    python3 tools/atlas/build.py --check   no escribe nada; termina con error si el atlas versionado
                                           no coincide con el que producen los módulos de arte

La comprobación compara los píxeles decodificados y la tabla de fotogramas, no los bytes del PNG, porque la
compresión del archivo puede variar entre versiones de Pillow sin que cambie ni un píxel.

Requiere Python 3.11 o superior y Pillow (la versión probada está en tools/atlas/requirements.txt).
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))

import actors  # noqa: E402
import oliver  # noqa: E402
import tiles  # noqa: E402
from PIL import Image  # noqa: E402
from pixels import pack  # noqa: E402

out_dir = here.parents[1] / 'public' / 'assets'


def build() -> tuple[Image.Image, bytes, dict]:
    """Dibuja todos los sprites, los empaqueta y devuelve la imagen, el PNG codificado y el JSON."""
    items: dict = {}
    items.update(oliver.frames())
    items.update(tiles.all_tiles())
    items.update(actors.all_actors())
    sheet, placed = pack(items, width=256, pad=1)
    buffer = io.BytesIO()
    sheet.im.save(buffer, format='PNG', optimize=True)
    png = buffer.getvalue()
    frames = {name: {'x': x, 'y': y, 'w': w, 'h': h} for name, (x, y, w, h) in sorted(placed.items())}
    meta = {
        'image': 'atlas.png',
        'size': [sheet.w, sheet.h],
        'imageSha256': hashlib.sha256(png).hexdigest(),
        'generator': 'tools/atlas/build.py',
        'frameCount': len(frames),
    }
    return sheet.im, png, {'meta': meta, 'frames': frames}


def write() -> None:
    image, png, document = build()
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / 'atlas.png').write_bytes(png)
    (out_dir / 'atlas.json').write_text(json.dumps(document, indent=1) + '\n')
    meta = document['meta']
    print(f"{meta['frameCount']} sprites, atlas {image.width}x{image.height}, sha256 {meta['imageSha256'][:12]}")


def check() -> int:
    image, _png, document = build()
    committed_png = out_dir / 'atlas.png'
    committed_json = out_dir / 'atlas.json'
    if not committed_png.exists() or not committed_json.exists():
        print('Falta public/assets/atlas.png o atlas.json: ejecute tools/atlas/build.py.', file=sys.stderr)
        return 1
    problems = []
    with Image.open(committed_png) as stored:
        stored = stored.convert('RGBA')
        if stored.size != image.size:
            problems.append(f'tamaño {stored.size} en el repositorio y {image.size} generado')
        elif stored.tobytes() != image.convert('RGBA').tobytes():
            problems.append('los píxeles del atlas versionado difieren de los generados')
    stored_json = json.loads(committed_json.read_text())
    if stored_json.get('frames') != document['frames']:
        problems.append('la tabla de fotogramas de atlas.json difiere de la generada')
    for key in ('size', 'frameCount'):
        if stored_json.get('meta', {}).get(key) != document['meta'][key]:
            problems.append(f'meta.{key} difiere de lo generado')
    if problems:
        print('El atlas versionado no coincide con el arte:', *problems, sep='\n  - ', file=sys.stderr)
        return 1
    print(f"Atlas coherente con el arte: {document['meta']['frameCount']} sprites, {image.width}x{image.height}.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description='Genera o comprueba el atlas de sprites de Pixel Oliver.')
    parser.add_argument('--check', action='store_true', help='comprobar sin escribir')
    args = parser.parse_args()
    if args.check:
        return check()
    write()
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
