# ADR 0004: páginas estáticas en español e inglés, carga diferida y progreso solo en el dispositivo

- **Estado:** Aceptada. Describe lo que existe.
- **Fecha:** 2026-12-26

## Contexto

El juego vive en una página con dos idiomas: español en `/` e inglés en `/en/`. Debe poder servirse como archivos estáticos en cualquier alojamiento, mostrar los cuatro servicios aunque no haya JavaScript o el juego falle, no mover el diseño mientras carga, y guardar el progreso de la persona sin enviar nada a ningún servidor.

## Opciones consideradas

**Cómo se genera la página**

| Opción | A favor | En contra |
|---|---|---|
| **Complemento de Vite que genera el HTML de los dos idiomas desde TypeScript** | Sin dependencias nuevas; una sola plantilla para ambos idiomas; salida estática | El marcado vive en cadenas de plantilla, sin las herramientas de JSX o de un motor de plantillas |
| Un marco como Astro o Next.js | Maduro y conocido | Pesado para dos páginas, y el repositorio dependería de un marco solo para generar marcado |
| HTML escrito a mano, dos veces | Sin herramientas | El marcado se duplica por idioma y las dos copias se desincronizan |
| Aplicación de una sola página que pinta todo con JavaScript | Sencilla | Sin contenido sin JavaScript y con saltos de diseño al cargar |

**Dónde se guarda el progreso**

| Opción | A favor | En contra |
|---|---|---|
| **`localStorage`** | Sin servidor, sin cookies, sin red; coherente con la promesa de que el progreso no sale del dispositivo | No se sincroniza entre dispositivos y no es privado frente a quien use el mismo navegador |
| Cookies | Compatibles con servidores | Viajan en cada solicitud; exigen aviso en muchos contextos; no hacen falta sin servidor |
| Servidor con cuentas | Sincronización | Datos personales, costo y mantenimiento; contradice el [ADR 0006](0006-sin-servidor-y-ranking-verificable.md) |

## Decisión

1. **`src/page/render.ts` exporta `renderPage(locale)`.** El complemento `pixel-oliver-pages` de `vite.config.ts` reemplaza el marcador `<!--pixel-oliver-->` de `index.html` y de `en/index.html` con `transformIndexHtml` y `order: 'pre'`, de modo que el marcado generado pasa por el resto de la cadena de Vite. La compilación es multipágina (`es` y `en`).
2. **`base: './'`**: las rutas de la compilación son relativas, y la carpeta `dist/` funciona bajo cualquier ruta del alojamiento.
3. **Carga diferida.** `src/game/boot.ts` importa el controlador solo cuando el recuadro del juego está a unos 250 píxeles de la ventana (`IntersectionObserver`) o cuando la persona lo enfoca o lo toca. Si la carga falla, muestra un aviso que remite a la lista de las cuatro zonas, que ya está en la página.
4. **Funciona sin JavaScript.** Las cuatro zonas (sección `#zonas`), con su oferta y sus enlaces, están en el HTML; `<noscript>` explica que el juego requiere JavaScript.
5. **Sin saltos al cargar.** Un script en línea, al principio de la página, marca el juego con `data-sizing`: el marcador y la pantalla conservan su lugar pero no se pintan. Otro script, justo después del marcado de la pantalla, fija su tamaño final y quita la marca. Una animación de duración cero con 1,5 segundos de retraso los libera si ese segundo script no llegara a ejecutarse. Sin esto, en una red real el navegador puede pintar el primer fragmento de HTML antes de leer el script de tamaño, y la pantalla aparece con su tamaño por defecto y salta después.
6. **Progreso en `localStorage`**, clave `pixel-oliver:v2`, con la forma `{ v: 2, badges, bestBits, bestSeconds, finished }`. Todo acceso está protegido con `try`/`catch`, los valores se validan al leer, y un botón («Borrar el progreso guardado») lo elimina. No se usan cookies ni se hace ninguna solicitud de red para guardar.
7. **El audio está apagado de forma predeterminada**, y el contexto de audio no se crea hasta que la persona lo activa.

## Consecuencias

- Los textos en español e inglés viven en TypeScript (`render.ts`, `i18n.ts`, `zones.ts`); cambiar una palabra exige recompilar.
- El progreso es local: otro navegador u otro dispositivo empieza de cero, y borrar los datos del sitio lo borra.
- Un navegador puede deshabilitar el almacenamiento sin ocultar el objeto `localStorage` (por ejemplo, en navegación privada con una cuota de cero), por lo que el código no da por hecho que guardar funcione: si falla, lo comunica en pantalla («Este navegador no permite guardar el progreso.») y el juego sigue.
- La retención de la pantalla durante la carga añade una comprobación que no existe en páginas sin ella; está cubierta por una prueba (véase Verificación).

## Verificación

`tests/game.mjs` ejecuta, contra la compilación servida, en Chromium y Firefox (y en WebKit cuando está disponible, como en la integración continua):

- una matriz de tamaños de pantalla en español y dos en inglés: sin salto de diseño, relación 16:9 conservada y sin desbordamiento horizontal;
- cuatro cargas con la página cortada en dos partes por un proxy local, para reproducir la llegada por red real: sin salto y con la retención liberada;
- encabezados en los dos idiomas, enlaces de cotización y respaldo sin JavaScript;
- movimiento reducido: la página y el juego siguen funcionando;
- el guardado: el progreso sobrevive a una recarga y se puede borrar;
- una partida completa (carga, juego, insignia, final, guardado y recarga) sin ninguna solicitud fuera del origen de la página y solo con el método GET;
- un contexto de audio que no puede reanudarse: si `AudioContext.resume()` rechaza (Firefox lo hace con `InvalidStateError` cuando la página se recarga con el contexto pendiente, como ocurre en una máquina sin dispositivo de audio), el sonido se activa igual y la consola queda sin errores;
- axe sin infracciones a 1440 y 390 píxeles y en inglés, y todos los controles visibles de al menos 24 × 24 píxeles CSS.

## Referencias

- Vite, [Plugin API: `transformIndexHtml`](https://vite.dev/guide/api-plugin.html): con `order: 'pre'` el gancho se aplica antes de procesar el HTML.
- Vite, [Opciones compartidas: `base`](https://vite.dev/config/shared-options.html): la cadena vacía o `./` sirve para despliegues incrustados.
- Mozilla, [Using the Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API): algunos navegadores deshabilitan el almacenamiento sin ocultar el objeto global, o lo dejan con cuota cero en navegación privada.
- W3C, [Understanding SC 2.2.2: Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html): el movimiento que dura más de cinco segundos y comienza solo necesita un mecanismo para pausarlo; aquí el juego no se inicia solo.
