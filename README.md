# Pixel Oliver

**Videojuego de plataformas en Canvas 2D, sin servidor ni motor de juegos externo: un nivel de 320 casillas que recorre cuatro áreas de servicio, con un motor determinista de 60 pasos por segundo, arte generado con código, español e inglés y progreso guardado solo en el dispositivo.**

El repositorio contiene el juego completo, su motor y sus pruebas, el generador del arte, las dos páginas (español e inglés) que lo alojan y la documentación de diseño y de arquitectura: decisiones con alternativas, diagramas, hoja de ruta y licencias. No tiene servidor ni cuentas por decisión de diseño, y el único trabajo futuro que lo cambiaría, un ranking verificable, está documentado como concepto y no se construirá sin una decisión expresa.

*English: a platform game on Canvas 2D with no server and no third-party game engine: a 320-tile level that walks through four service areas, a deterministic 60-steps-per-second engine, code-generated art, Spanish and English, and progress stored only on the device. The repository holds the complete game, its engine and tests, the sprite generator, the two pages that host it, and the design and architecture documentation (in Spanish).*

[![CI](https://github.com/javacachava/pixel-oliver/actions/workflows/ci.yml/badge.svg)](https://github.com/javacachava/pixel-oliver/actions/workflows/ci.yml)

[Juego en vivo](https://oliverascencio.com/pixel-oliver/) · [Diseño del juego](docs/DISENO-DEL-JUEGO.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Hoja de ruta](docs/ROADMAP.md) · [Decisiones (ADR)](docs/adr) · [Licencias](docs/LICENCIAS.md) · [Índice de documentación](docs/README.md)

![Pixel Oliver a 1440 píxeles: encabezado, barra con bits e insignias y la pantalla del juego](docs/evidence/nivel-1440.png)

## Estado

> **Juego completo, versión 0.1.0.** Se juega de principio a fin y no simula nada: el motor, el nivel, el arte, el sonido y el progreso local son reales. Es la copia derivada del juego que publica [oliverascencio.com](https://oliverascencio.com) ([ADR 0001](docs/adr/0001-copia-derivada-del-sitio.md)). Lo que no se ha comprobado figura en la tabla.

| Área | Estado | Detalle |
|---|---|---|
| Motor determinista de paso fijo | Implementado | 60 pasos por segundo, acumulador con tope de 4 pasos por cuadro, mismas entradas dan siempre el mismo mundo. 28 comprobaciones en `tests/engine.mjs` ([ADR 0002](docs/adr/0002-motor-determinista-de-paso-fijo.md)). |
| Nivel | Implementado | 320 × 11 casillas, seis zonas, 113 bits, 18 enemigos, 11 pinchos, 4 insignias y 4 puntos de control. |
| Dibujo | Implementado | Canvas 2D con fondos por capas en cuatro ambientes, 91 sprites y escala entera cuando es posible. |
| Control | Implementado | Teclado, mando y pantalla táctil; pausa automática al perder el foco o salir de la pantalla. |
| Progreso | Implementado | Solo en `localStorage` (`pixel-oliver:v2`); el juego funciona igual si el navegador no deja guardar. |
| Sonido | Implementado | Diez efectos sintetizados en el navegador, apagado de forma predeterminada. |
| Español e inglés | Implementado | Dos páginas con el mismo contenido y alternativa sin JavaScript. |
| Arte generado con código | Implementado | Python y Pillow; la integración continua comprueba que el atlas coincide con el código ([ADR 0003](docs/adr/0003-arte-generado-por-codigo.md)). |
| Que el nivel se puede terminar | Parcial | Un robot de planificación lo termina corriendo y solo caminando. No demuestra que los 113 bits sean alcanzables ([ADR 0005](docs/adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md)). |
| Accesibilidad | Parcial | Verificada con axe, teclado, tamaño mínimo de controles (24 × 24 píxeles CSS), movimiento reducido y sin JavaScript. Sin lector de pantalla ni dispositivos reales. |
| Navegadores | Parcial | Chromium y Firefox verificados. WebKit solo se ejecuta en la integración continua; no se probó en un dispositivo Apple. |
| Dificultad | No medida | No hay datos de partidas con personas (fase 3 de la hoja de ruta). |
| Comparación automática con el sitio | No existe | La divergencia entre las dos copias no se comprueba (fase 1). |
| Rendimiento medido en un dispositivo de referencia | No existe | Fase 2. |
| Política de seguridad de contenido | No existe | Depende del alojamiento. |
| Servidor, cuentas y ranking | Fuera de alcance | Decisión de diseño ([ADR 0006](docs/adr/0006-sin-servidor-y-ranking-verificable.md)). |
| Ranking verificable por repetición | Concepto | Documentado, no construido; exige una decisión expresa del propietario. |

## Qué incluye

- **Un nivel completo y jugable.** Cuatro zonas de servicio (web, software, inteligencia artificial y seguridad) con su ambiente, sus peligros y una insignia que abre un panel con lo que incluye el servicio y un enlace para pedir una cotización.
- **Un motor propio, pequeño y verificable.** El controlador del juego pesa 14,4 kB con gzip; solo el motor Phaser del prototipo anterior pesaba 1 266 396 bytes sin comprimir ([ADR 0002](docs/adr/0002-motor-determinista-de-paso-fijo.md)). Al ser determinista, un robot puede jugar el nivel dentro de las pruebas.
- **Arte sin dependencias de terceros.** Los 91 sprites se dibujan con código y el atlas se versiona junto con él.
- **Páginas que no dependen del juego.** La información de los servicios está también en la página como texto, con un enlace para saltarse el juego, y el juego se carga solo cuando el visitante se acerca a él.
- **Control cuidado.** Salto de altura variable, tiempo de coyote y memoria de salto, con cifras comprobadas por las pruebas ([diseño del juego](docs/DISENO-DEL-JUEGO.md)).
- **Privacidad por construcción.** No hay cookies, analítica ni servicios externos. Todas las peticiones de una partida completa van al mismo origen y son GET, y una prueba de navegador lo comprueba en cada navegador.
- **Documentación de nivel de producción.** Arquitectura con 13 diagramas, seis decisiones documentadas con sus alternativas, diseño del juego, hoja de ruta con criterios de salida y licencias.

## Stack

| Capa | Hoy | Objetivo |
|---|---|---|
| Juego | TypeScript estricto (con `erasableSyntaxOnly`), Canvas 2D y un motor propio de paso fijo | Igual |
| Páginas | HTML estático generado por un complemento de Vite 8.4, en español e inglés | Igual |
| Arte | Python 3 y Pillow 12.1.1; atlas PNG versionado | Igual |
| Estilos y tipografías | CSS propio; Archivo, Geist y Geist Mono de Fontsource, alojadas en el mismo origen | Igual |
| Progreso | `localStorage` | Igual |
| Servidor | Ninguno | Ninguno. El ranking verificable (fase 4) añadiría un verificador que ejecuta el mismo motor, solo con decisión expresa |
| Pruebas | Motor (28 comprobaciones y robot de planificación), atlas y Playwright 1.65 con axe en Chromium, Firefox y WebKit | Además, alcanzabilidad de los 113 bits, rutas de error y dispositivos reales |
| Alojamiento | Estático | Estático |

## Empezar

Requisitos: Node 24 (`nvm use`) y npm. Las pruebas de la parte del atlas necesitan Python 3 con Pillow (`pip install -r tools/atlas/requirements.txt`, mejor dentro de un entorno virtual). Las pruebas de navegador necesitan Google Chrome (en `/usr/bin/google-chrome` o en la ruta de `CHROMIUM_PATH`) y los navegadores de Playwright.

```sh
npm ci
npm run dev        # http://127.0.0.1:4340/  (inglés: /en/)
```

Verificación completa, igual que en la integración continua:

```sh
npm run lint && npm run typecheck && npm run build
npm run test:unit                      # motor, robot de planificación y atlas
npx playwright install --with-deps chromium firefox webkit
npm run preview &                      # sirve la compilación en http://127.0.0.1:4341/
PIXEL_ORIGIN=http://127.0.0.1:4341 npm run test:browser
```

Para regenerar el atlas después de cambiar el arte: `python3 tools/atlas/build.py` y después `npm run test:atlas`.

Variables de entorno de las pruebas de navegador:

| Variable | Uso |
|---|---|
| `PIXEL_ORIGIN` | Origen contra el que corren las pruebas (por defecto `http://127.0.0.1:4341`). |
| `CHROMIUM_PATH` | Ruta del ejecutable de Chrome. |
| `SKIP_FIREFOX` y `SKIP_WEBKIT` | Omiten ese navegador, por ejemplo en una máquina sin las bibliotecas de WebKit. |

No se requieren claves ni servicios externos.

## Estructura

```text
index.html, en/index.html   Páginas de entrada; su contenido lo genera src/page/render.ts
src/
  main.ts                   Punto de entrada: carga diferida del juego y estilos
  game/                     Controlador, entrada, dibujo, audio, progreso y textos
    engine/                 Motor sin dependencias del navegador: constantes, nivel y mundo
  page/                     Plantilla de las páginas, zonas de servicio e iconos
  styles/                   Tokens, base, página y juego
public/assets/              Atlas de sprites (PNG y tabla de cuadros)
tools/atlas/                Generador del arte en Python y su comprobación
tests/                      Motor y robot de planificación, y recorrido de navegador
docs/                       Diseño, arquitectura, hoja de ruta, ADR, licencias y evidencias
```

## Documentación

| Documento | Contenido |
|---|---|
| [DISENO-DEL-JUEGO.md](docs/DISENO-DEL-JUEGO.md) | Premisa, reglas, controles, física con cifras medidas y decisiones de diseño |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Contexto, bloques, flujos, estados, modelo de datos, seguridad y riesgos, con 13 diagramas |
| [ROADMAP.md](docs/ROADMAP.md) | Fases con criterios de salida y preguntas abiertas |
| [adr/](docs/adr) | Seis decisiones de arquitectura con alternativas, consecuencias y verificación |
| [LICENCIAS.md](docs/LICENCIAS.md) | Tipografías, iconos y herramientas, con su licencia |
| [evidence/](docs/evidence) | Capturas de las pantallas |

## Calidad y seguridad

- TypeScript estricto, ESLint, compilación y pruebas en cada cambio (GitHub Actions con permisos de solo lectura y acciones fijadas por *commit*).
- `npm audit` y Dependabot semanal. Política de reporte en [SECURITY.md](SECURITY.md); guía de contribución en [CONTRIBUTING.md](CONTRIBUTING.md).
- El código del juego no usa cookies, `sendBeacon`, `XMLHttpRequest` ni WebSocket. Hace una sola petición propia (`fetch`) para la tabla del atlas, al mismo origen; el resto de las peticiones de la página son sus propios archivos estáticos.
- La página tiene dos scripts en línea y no hay política de seguridad de contenido; se trata en la [hoja de ruta](docs/ROADMAP.md).
- Con `?pixel-test` en la dirección, la página expone un objeto de depuración para las pruebas (`window.__pixelOliver`) que puede modificar el mundo. Solo afecta a la sesión de quien lo activa.
- Este repositorio no contiene credenciales ni datos personales.

## Licencia y créditos

El código y el arte propios no tienen licencia de reutilización por ahora; se publican para su revisión. Las tipografías Archivo, Geist y Geist Mono se distribuyen con licencia SIL OFL 1.1 y los iconos proceden de Lucide (ISC, con cuatro derivados de Feather bajo MIT); el detalle completo está en [docs/LICENCIAS.md](docs/LICENCIAS.md).

Autoría: Oliver Ascencio · [oliverascencio.com](https://oliverascencio.com)
