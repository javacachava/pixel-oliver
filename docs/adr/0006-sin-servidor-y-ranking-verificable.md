# ADR 0006: sin servidor, y un diseño de ranking verificable que no se construye

- **Estado:** Aceptada. La parte «sin servidor» describe lo que existe. La parte del ranking es un **diseño, no una implementación**.
- **Fecha:** 2026-12-26

## Contexto

La extensión natural de un juego es una tabla de mejores marcas. Esa tabla exige un servidor, y con él aparecen cuestiones que hoy el proyecto no tiene: datos de personas (un apodo ya es un dato), almacenamiento, costos, moderación y, sobre todo, **trampas**. Un cliente puede enviar cualquier cifra.

El propósito del juego es mostrar, en una pieza interactiva, los cuatro servicios que ofrece Oliver Ascencio y la forma de trabajar detrás: es una pieza de portafolio, no un producto. Que el progreso no salga del dispositivo es parte de su mensaje, y el alojamiento previsto es estático.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Sin servidor: progreso solo en el dispositivo** | Sin datos de personas, sin costos ni abuso; coherente con lo que la página afirma | No hay comparación entre jugadores |
| Ranking con las cifras que envía el cliente | Rápido de construir | Cualquiera puede falsificar su puntuación; hay datos personales, moderación y costos; la tabla no significa nada |
| **Ranking con verificación por repetición** | Una marca solo cuenta si el servidor, ejecutando el mismo motor determinista, reproduce la partida y obtiene el mismo resultado | Exige un servidor que ejecute el motor, almacenamiento, límites de uso, moderación de apodos y un aviso de privacidad; no impide el juego asistido |

## Decisión

1. **El proyecto no tiene servidor, cuentas ni ranking.** Nada sale del dispositivo ([ADR 0004](0004-paginas-estaticas-y-progreso-local.md)).
2. **El diseño del ranking verificable queda documentado como concepto** en la [hoja de ruta](../ROADMAP.md) (fase 4) y **no se construirá sin una decisión expresa del propietario**.
3. Si algún día se construye, partirá de este diseño:
   - **Qué se envía.** Una lista de entradas por paso (cuatro bits: izquierda, derecha, carrera y salto), la versión del motor y la del nivel, y un apodo opcional. Una partida de unos 55 segundos son 3 300 pasos, es decir, cerca de 1,7 kB sin comprimir.
   - **Qué hace el servidor.** Crea el mundo con `createWorld(level)`, ejecuta `step` con cada entrada en orden, comprueba que el último evento es `finish`, y calcula él mismo los bits, los pisotones y el tiempo (los pasos divididos por 60). No acepta ninguna cifra del cliente. Rechaza una repetición cuya versión de motor o de nivel no coincida con la vigente, porque una repetición solo es válida para el motor que la grabó.
   - **Qué no impide.** Esta verificación evita puntuaciones inventadas, pero **no impide el juego asistido por herramientas**: el robot del [ADR 0005](0005-bot-de-planificacion-como-prueba-de-completabilidad.md) es la prueba de que un programa puede producir una partida válida. Un ranking tendría que aceptar ese límite o separar las categorías.
4. **Antes de construirlo** haría falta decidir: dónde se ejecuta el servidor, dónde se guardan las marcas y cuánto tiempo, qué límites de uso se aplican, qué apodos se admiten y cómo se moderan, y qué aviso de privacidad se publica y con qué base. Ninguna de esas decisiones está tomada.

## Consecuencias

- Hoy no hay forma de comparar marcas entre personas. Es una renuncia deliberada.
- Que el motor sea determinista y no dependa del navegador ([ADR 0002](0002-motor-determinista-de-paso-fijo.md)) no es solo una comodidad para las pruebas: es lo que haría posible una verificación por repetición sin rehacer el juego.
- La cifra de 1,7 kB es una estimación de tamaño a partir del recorrido del robot (3 321 pasos × 4 bits), no un formato implementado.

## Verificación

No hay nada que verificar en la parte futura, y por eso está marcada como concepto. Para la parte actual:

- `tests/game.mjs` registra todas las solicitudes de la página durante una partida completa (carga, juego, insignia, final, guardado y recarga) y comprueba, en cada navegador, que **ninguna sale del origen de la página y que todas son GET**. Un envío con `sendBeacon` o `fetch` con `POST` haría fallar la prueba. Véase también [ARCHITECTURE.md](../ARCHITECTURE.md), apartado de seguridad y privacidad.

## Referencias

- Glenn Fiedler, [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/): la reproducibilidad exacta entre ejecuciones con las mismas entradas, y su uso en simulaciones de paso fijo sincronizado.
