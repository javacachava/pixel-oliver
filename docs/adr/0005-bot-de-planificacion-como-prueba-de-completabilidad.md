# ADR 0005: un robot de planificación demuestra que el nivel se puede terminar

- **Estado:** Aceptada. Describe la prueba que existe y sus límites.
- **Fecha:** 2026-12-26

## Contexto

En un juego de plataformas el peor defecto es un nivel que no se puede terminar: un foso demasiado ancho, una plataforma inalcanzable o un enemigo que bloquea el paso. Cada cambio de las constantes de la física o del diseño del nivel puede introducirlo sin que nadie lo note hasta que alguien juegue esa parte. Probarlo a mano en cada cambio no es repetible ni escala. Como el motor es determinista y no depende del navegador ([ADR 0002](0002-motor-determinista-de-paso-fijo.md)), un programa puede jugarlo.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Robot que clona el mundo, simula planes de entrada y ejecuta el mejor** | Automático y rápido (unos segundos); usa el motor real; detecta una regresión al cambiar el nivel o la física | Es una prueba de existencia, no una medida de dificultad; una heurística puede fallar en un nivel válido |
| Grabar y reproducir entradas de una persona | Realista | Hay que grabar de nuevo después de cada cambio del nivel o de la física; es frágil |
| Análisis estático del nivel (alcances de salto frente a huecos y alturas) | Muy rápido | No considera enemigos, tiempos ni plataformas móviles; es conservador |
| Prueba manual en cada cambio | Retroalimentación humana real | No es repetible y no se hace |

## Decisión

1. **`tests/lib/bot.mjs` usa solo el motor puro.** Cada pocos cuadros clona el mundo con `cloneWorld`, simula a corto plazo un conjunto de planes de entrada candidatos (dirección, carrera, instante y duración del salto, longitud) y ejecuta el que mejor puntúa por avance, bits recogidos, pisotones e insignias, con castigo si el plan termina en un peligro. Cada plan termina frenando, para que el robot no «vea» peligros que solo despejaría un salto posterior.
2. **Dos recorridos**, con el botón de carrera y solo caminando. Los dos deben terminar el nivel y recoger las cuatro insignias, sin golpes ni caídas.
3. **Es una prueba de existencia.** Demuestra que existe una secuencia de entradas que termina el nivel con esta física. No modela a una persona.

## Consecuencias

Resultado de la última ejecución en esta copia:

| Recorrido | Cuadros | Tiempo simulado | Bits | Pisotones | Golpes | Caídas |
|---|---|---|---|---|---|---|
| Con carrera | 2 202 | 37 s | 86 de 113 | 13 | 0 | 0 |
| Solo caminando | 3 321 | 55 s | 96 de 113 | 16 | 0 | 0 |

- El robot no intenta recoger todos los bits, así que **la prueba no demuestra que los 113 sean alcanzables**. La estructura se comprueba aparte (ninguna moneda ni enemigo nace dentro de una casilla sólida, y el total de bits es el de monedas más terminales), pero el alcance de cada moneda concreta no está probado. Es un punto de la [hoja de ruta](../ROADMAP.md).
- **La dificultad no está medida:** este repositorio no incluye datos de partidas de otras personas. Que el robot termine no dice si una persona lo logra ni en cuánto tiempo.
- Un falso negativo (el robot no termina un nivel que sí se puede terminar) obliga a mejorar el robot, no el nivel. La prueba falla con un mensaje que indica dónde se detuvo.
- El robot sirve también como argumento en el diseño de un ranking: si un programa puede producir una partida válida, un ranking basado en repeticiones debe asumir que existen partidas asistidas ([ADR 0006](0006-sin-servidor-y-ranking-verificable.md)).

## Verificación

- `node tests/engine.mjs` ejecuta los dos recorridos en unos tres segundos como parte de las 28 comprobaciones del motor.
- Las comprobaciones estructurales previas (zonas contiguas que cubren el nivel, una insignia por zona y en orden, el punto de partida sobre suelo firme) evitan que el robot falle por un nivel malformado.
