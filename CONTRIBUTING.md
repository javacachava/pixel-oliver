# Guía de contribución

Gracias por el interés en Pixel Oliver. Este repositorio es una pieza de portafolio: un juego completo, sin servidor; las contribuciones
son bienvenidas si respetan los criterios siguientes.

## Preparar el entorno

```sh
nvm use            # Node 24, según .nvmrc
npm ci
npm run dev        # http://127.0.0.1:4340/  (inglés: /en/)
```

## Antes de abrir un pull request

1. `npm run lint`
2. `npm run typecheck`
3. `npm run build`
4. `npm run test:unit` (motor y atlas, sin servidor) y `npm test` con la compilación servida: `npm run preview` en otra terminal y la variable `PIXEL_ORIGIN` si el puerto cambia.
5. Si el cambio toca el arte, regenerar el atlas con `python3 tools/atlas/build.py` y confirmar con `npm run test:atlas`. Ambos necesitan Python 3 con Pillow (`python3 -m venv .venv && . .venv/bin/activate && pip install -r tools/atlas/requirements.txt`).
6. Actualizar la documentación y el [registro de cambios](CHANGELOG.md) si el cambio es visible.

Este repositorio es una copia independiente del juego publicado en oliverascencio.com ([ADR 0001](docs/adr/0001-copia-derivada-del-sitio.md)): un cambio de motor o de arte se refleja en ambos.

## Convenciones

- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- **Ramas:** `feat/<tema>`, `fix/<tema>`, `docs/<tema>`.
- **Accesibilidad:** la interfaz debe seguir cumpliendo WCAG 2.2 nivel AA; las pruebas incluyen axe.
- **Datos:** nunca se incluyen datos personales reales, credenciales ni material con licencia incompatible.
- **Decisiones de arquitectura:** un cambio que altere la arquitectura se acompaña de un ADR en `docs/adr/`.
