# Licencias y créditos

Este documento enumera lo que el juego incluye de terceros, con su licencia y si llega al navegador del visitante. Última revisión: 2026-12-26. Las versiones citadas son las de `package-lock.json` y `tools/atlas/requirements.txt`.

## Código y arte propios

El código del juego, el arte del atlas y los textos son obra de Oliver Ascencio. **No tienen licencia de reutilización por ahora**: se publican para su revisión y, mientras no se decida otra cosa, `package.json` declara `"license": "UNLICENSED"`. La elección de una licencia es una decisión del propietario.

El personaje es una versión estilizada del propio autor. Los 91 sprites se generan con código (`tools/atlas/`) y no proceden de ningún paquete de arte ni de ningún otro juego ([ADR 0003](adr/0003-arte-generado-por-codigo.md)). Los efectos de sonido se sintetizan en el navegador y no hay archivos de audio.

## Lo que llega al navegador

| Componente | Uso | Versión | Licencia |
|---|---|---|---|
| Geist (fuente variable, de Fontsource) | Texto de la página | 5.3.0 | SIL Open Font License 1.1 |
| Archivo (fuente variable, de Fontsource) | Títulos | 5.3.0 | SIL Open Font License 1.1 |
| Geist Mono (fuente variable, de Fontsource) | Etiquetas y cifras | 5.3.0 | SIL Open Font License 1.1 |
| Iconos de Lucide (ocho, en línea como SVG) | Flechas, pausa, sonido y reinicio de la interfaz | Texto de licencia del 2026-12-26 | ISC; cuatro de ellos, derivados de Feather, además MIT |

### Tipografías (SIL OFL 1.1)

Las tres se instalan desde los paquetes `@fontsource-variable/*` y la compilación incluye los subconjuntos `woff2` que declara cada paquete (latino, latino extendido, cirílico, cirílico extendido, vietnamita y, para Geist Mono, símbolos); el navegador descarga solo los que necesita el texto de la página. Los avisos de derechos que acompañan a cada paquete son:

| Fuente | Aviso de derechos | Origen |
|---|---|---|
| Archivo | Copyright 2020 The Archivo Project Authors | https://github.com/Omnibus-Type/Archivo |
| Geist | Copyright 2024 The Geist Project Authors | https://github.com/vercel/geist-font |
| Geist Mono | Copyright 2024 The Geist Project Authors | https://github.com/vercel/geist-font |

El texto completo de la licencia está en el archivo `LICENSE` de cada paquete (`node_modules/@fontsource-variable/archivo/LICENSE`, `.../geist/LICENSE` y `.../geist-mono/LICENSE`). Las fuentes no se modifican en este repositorio ni se venden por separado, y se distribuyen con su aviso de derechos y su licencia.

### Iconos (Lucide)

La interfaz usa ocho iconos de [Lucide](https://lucide.dev) copiados como trazados SVG en `src/page/icons.ts`, para que la página no dependa de ninguna biblioteca de iconos en tiempo de ejecución: `arrow-left`, `arrow-right`, `arrow-up`, `chevrons-right`, `pause`, `rotate-cw`, `volume-2` y `volume-x`.

Los cuatro primeros figuran en la lista de iconos que Lucide declara derivados de Feather, de modo que les alcanza también la licencia MIT de Feather; los otros cuatro solo están bajo la licencia ISC de Lucide. Se reproducen a continuación ambos textos tal como aparecen en el archivo `LICENSE` del repositorio de Lucide el 2026-12-26.

ISC, para todos los iconos de Lucide:

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
```

MIT, para los iconos derivados de Feather (`arrow-left`, `arrow-right`, `arrow-up` y `chevrons-right`):

```text
The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Lo que no llega al navegador

Son herramientas de desarrollo y de pruebas, y no se distribuyen con el juego.

| Componente | Uso | Versión | Licencia |
|---|---|---|---|
| Vite | Compilación y servidor de desarrollo | 8.4.0 | MIT |
| TypeScript | Comprobación de tipos | 5.9.3 | Apache-2.0 |
| ESLint y typescript-eslint | Análisis estático | 10.16.0 y 8.74.0 | MIT |
| `@types/node` | Tipos de Node para las pruebas | 24.19.4 | MIT |
| Playwright (`@playwright/test`) | Pruebas de navegador | 1.65.1 | Apache-2.0 |
| `@axe-core/playwright` y axe-core | Comprobación de accesibilidad | 4.14.1 | MPL-2.0 |
| Pillow | Generación y comprobación del atlas de sprites | 12.1.1 | MIT-CMU |

Las dependencias transitivas de estas herramientas tienen sus propias licencias, que figuran en `package-lock.json`. Ninguna forma parte del código que se envía al navegador; lo único de terceros que llega al visitante son las tipografías y los iconos de las tablas anteriores.

## Cómo mantener este documento

- Al añadir una dependencia que llegue al navegador, se agrega aquí una fila con su licencia y su aviso de derechos antes de publicar.
- Al actualizar las tipografías, se vuelve a leer el `LICENSE` del paquete: los avisos de derechos pueden cambiar.
- Al copiar un icono nuevo de Lucide, se comprueba en el `LICENSE` de Lucide si figura entre los derivados de Feather.
