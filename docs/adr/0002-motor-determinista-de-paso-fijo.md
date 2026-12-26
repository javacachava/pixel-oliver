# ADR 0002: motor propio, determinista y de paso fijo sobre Canvas 2D

- **Estado:** Aceptada. Describe el motor que existe.
- **Fecha:** 2026-12-26

## Contexto

El juego es un nivel de plataformas con casillas de 16 píxeles, unos veinte enemigos, monedas, cuatro insignias y cuatro puntos de control. Lo que se le exige no es el de un motor general:

- **Verificable sin navegador.** Un nivel que no se puede terminar es el peor defecto de un juego de plataformas, y la forma más barata de descartarlo es que un programa lo juegue ([ADR 0005](0005-bot-de-planificacion-como-prueba-de-completabilidad.md)). Eso exige un motor que no dependa del DOM y se comporte igual en cada ejecución.
- **Ligero.** Vive en una página de portafolio y no debe cargar de entrada: se importa solo cuando el recuadro del juego está por mostrarse.
- **Controlable.** Debe poder pausarse solo cuando la persona se va (pestaña oculta, desplazamiento, foco perdido), por accesibilidad y por no gastar batería.
- **Nítido.** Un lienzo de 320 × 180 píxeles lógicos ampliado sin difuminar.

El primer prototipo del juego usaba Phaser 4.2.1 con la física Arcade. Solo el archivo del motor (`phaser-arcade-physics.min.js`) pesaba 1 266 396 bytes sin comprimir.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Motor propio de paso fijo sobre Canvas 2D** | Funciones puras comprobables en Node; peso mínimo; control total de la pausa, el tiempo y el dibujo; sin dependencias de ejecución para el juego | Hay que escribir y mantener la física, las colisiones y los enemigos |
| Phaser con física Arcade | Escenas, entrada, audio y mapas de casillas ya resueltos; comunidad amplia | 1 266 396 bytes solo del motor en el prototipo anterior, casi todo sin usar; la física vive dentro del bucle del marco, lo que dificulta ejecutarla sin navegador |
| PixiJS para dibujar y lógica propia | Dibujo acelerado por WebGL | Añade una dependencia y un contexto WebGL para un lienzo de 320 × 180 que Canvas 2D dibuja sin esfuerzo, y aun así habría que escribir la física |
| DOM y CSS, con cada sprite como elemento | Árbol de accesibilidad nativo | Cientos de elementos que se mueven en cada paso; el cuadro de píxeles perfecto y la cámara por casillas resultan incómodos |
| WebGL directo | Margen de rendimiento | Complejidad injustificada para esta resolución |

La comparación entre las tres últimas filas es de criterio, no de medición: no se midió el rendimiento de DOM ni de WebGL en este caso.

## Decisión

1. **Paso de simulación fijo a 60 por segundo** (`STEP_MS = 1000 / 60`), independiente de la frecuencia de la pantalla.
2. **El motor es TypeScript sin DOM** (`src/game/engine/`). No importa nada del navegador y no usa azar: `step(world, input)` es una función de un mundo y una entrada. Node 24 ejecuta esos archivos directamente, y la opción `erasableSyntaxOnly` de `tsconfig.json` impide usar sintaxis de TypeScript que exige generar código (como `enum`), que Node no admite al eliminar los tipos.
3. **Bucle con acumulador.** `requestAnimationFrame` acumula el tiempo transcurrido (con tope de 100 ms por cuadro) y ejecuta los pasos que caben, **hasta 4 por cuadro**. Si se alcanzan 4, se descarta el tiempo acumulado: bajo una carga extrema el juego se ve más lento, pero no entra en la espiral en la que cada cuadro debe recuperar más pasos que el anterior.
4. **Dibujo en dos lienzos.** Una escena de 320 × 180 se dibuja en un lienzo fuera de pantalla (`alpha: false`, `imageSmoothingEnabled = false`) y se amplía al lienzo visible. La ampliación usa un factor entero cuando no desperdicia más de una quinta parte del espacio; si no, uno fraccionario.
5. **Colisiones sobre la cuadrícula.** El jugador se mueve por ejes separados (primero X y después Y) contra casillas sólidas, y los enemigos y la persona jugadora son cajas alineadas con los ejes. Los parámetros de la física están en [DISENO-DEL-JUEGO.md](../DISENO-DEL-JUEGO.md).
6. **Pausa automática** al ocultarse la pestaña (`visibilitychange`), al salir de la página (`pagehide`), al salir del encuadre (`IntersectionObserver`) y al perder el foco.
7. **El motor no interpola** entre estados. Se dibuja siempre el último paso simulado.

## Consecuencias

- Las mismas entradas producen el mismo mundo. Eso permite la prueba del robot y, en el diseño, la verificación de partidas por repetición ([ADR 0006](0006-sin-servidor-y-ranking-verificable.md)).
- La compilación del juego es pequeña. En esta copia, con Vite 8.4, el fragmento del controlador pesa 34,77 kB (14,40 kB comprimido con gzip), el JavaScript de entrada 3,7 kB y el CSS 19,5 kB. Solo el archivo del motor del primer prototipo era unas 36 veces más grande, sin comprimir, que todo el fragmento del controlador actual.
- **Sin interpolación**, en una pantalla de 120 Hz o más el movimiento se dibuja a 60 imágenes por segundo, y con un reloj de pantalla irregular puede verse el temblor leve que Fiedler describe cuando el estado de la simulación se muestra en un instante algo distinto del de dibujo. Es un compromiso aceptado para un juego de píxeles; no se midió su efecto en pantallas reales.
- Los aciertos y fallos de la física dependen de este código: cualquier cambio en las constantes cambia lo que es posible en el nivel, y la prueba del robot es la red de seguridad.

## Verificación

Las 28 comprobaciones de `tests/engine.mjs` cubren, entre otras:

- las velocidades máximas al caminar y al correr, y que la fricción detiene al jugador;
- la altura del salto completo (unas cuatro casillas), el salto corto al soltar el botón y que mantenerlo no rebota sin fin;
- las cifras de salto que cita el [diseño del juego](../DISENO-DEL-JUEGO.md) sobre un nivel plano (altura, tiempo en el aire y recorrido caminando y corriendo) y que ningún foso del nivel es más ancho de lo que cubre un salto caminando;
- el tiempo de coyote (saltar poco después de dejar una repisa) y la memoria de salto (pulsar justo antes de aterrizar);
- el pisotón, el daño lateral, la caída a un foso, los pinchos, los puntos de control y la bandera;
- que `cloneWorld` produce una copia independiente y que **las mismas entradas dan siempre el mismo mundo**.

Las pruebas de navegador comprueban que la pausa automática funciona al desplazarse fuera del juego y al perder el foco.

## Referencias

- Mozilla, [Anatomy of a video game](https://developer.mozilla.org/en-US/docs/Games/Anatomy): `requestAnimationFrame` como base de los bucles por cuadro.
- Glenn Fiedler, [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/): paso fijo, acumulador, espiral de la muerte, tope de pasos por cuadro, reproducibilidad exacta y suavizado con el resto del acumulador.
- Mozilla, [Optimizing canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas): contexto con `alpha: false` para que el navegador lo optimice.
- Mozilla, [`imageSmoothingEnabled`](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled): desactivar el suavizado para conservar la nitidez al ampliar píxeles.
- Node.js, [TypeScript](https://nodejs.org/api/typescript.html): eliminación de tipos estable desde Node 24.12 y la opción `erasableSyntaxOnly`.
