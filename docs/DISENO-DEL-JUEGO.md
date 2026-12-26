# Diseño del juego

Este documento describe el juego como diseño: qué se propone al visitante, qué reglas tiene, cómo se siente al controlarlo y por qué cada cifra es la que es. La estructura técnica está en [ARCHITECTURE.md](ARCHITECTURE.md) y las decisiones con alternativas, en los [ADR](adr). Última revisión: 2026-12-26.

Las cifras de salto y de fosos que aparecen aquí las comprueba `tests/engine.mjs` sobre el motor real. Si se cambia una constante de [`constants.ts`](../src/game/engine/constants.ts), la prueba falla y este documento debe actualizarse con la cifra nueva.

## Premisa y propósito

Pixel Oliver es una pieza de portafolio: un solo nivel de plataformas que recorre, en orden, las cuatro áreas de servicio que ofrece [oliverascencio.com](https://oliverascencio.com). Cada zona es un servicio, y la insignia que la cierra abre un panel con lo que incluye, lo que se entrega y un enlace para solicitar una cotización.

El diseño se rige por cuatro ideas:

1. **El servicio se descubre en el recorrido.** La explicación llega cuando el visitante llega al final de la zona, no antes.
2. **Nada depende de jugar.** La misma información está en la página como texto (sección `#zonas`) y un enlace permite saltarse el juego. Quien no quiere jugar no pierde nada.
3. **Equivocarse cuesta segundos, no progreso.** No hay vidas ni pantalla de derrota. Un golpe o una caída devuelven al último punto de control y lo conseguido se conserva.
4. **El control perdona.** Los márgenes de tiempo y la altura variable del salto están ajustados para que un visitante que no suele jugar llegue al final.

La cuarta idea es una intención de diseño, no un resultado: la dificultad no se ha medido con personas (ver [Lo que no se ha medido](#lo-que-no-se-ha-medido)).

## Recorrido

El nivel mide 320 casillas de ancho y 11 de alto, con casillas de 16 píxeles: 5 120 × 176 píxeles lógicos, que se ven a través de una ventana de 320 × 180. Son 16 pantallas de largo.

```mermaid
flowchart LR
    I["Inicio"] --> W["Web"]
    W --> S["Software"]
    S --> A["Inteligencia artificial"]
    A --> E["Seguridad"]
    E --> M["Meta"]
    W -. "insignia" .-> P["Panel del servicio"]
    S -. "insignia" .-> P
    A -. "insignia" .-> P
    E -. "insignia" .-> P
    P --> C["Contacto con el servicio preseleccionado"]
    M --> F["Cuadro final con los resultados"]
    F --> C2["Contacto"]
```

| Zona | Casillas | Servicio que presenta | Ambiente | Color de zona |
|---|---|---|---|---|
| Inicio | 0 a 20 | Ninguno: es la zona de aprendizaje, sin enemigos ni pinchos | Amanecer | Ninguno |
| Web | 20 a 86 | Sitios web y páginas comerciales (`web`) | Amanecer: sol, nubes y colinas cálidas | `#e0405a` |
| Software | 86 a 156 | Software a medida (`software`) | Día: cielo azul y edificios en capas | `#5aa0f0` |
| Inteligencia artificial | 156 a 226 | Inteligencia artificial y automatización (`ai-automation`) | Atardecer: colinas violetas y una red de nodos | `#f07ca6` |
| Seguridad | 226 a 296 | Infraestructura y seguridad básica (`support-security`) | Noche: estrellas, luna y filas de servidores | `#3ed9a4` |
| Meta | 296 a 320 | Ninguno: bandera, casa y cuadro final | Vuelve al amanecer | Ninguno |

El ambiente cambia sin cortes: entre dos anclas del nivel (casillas 0, 53, 121, 191, 261 y 308) el cielo y las capas del fondo se mezclan con una curva suavizada, de modo que al avanzar se pasa de un amanecer a la noche y de nuevo al amanecer. Cada ambiente tiene además su propio juego de casillas (suelo, bloques, plataformas y racks).

Cada zona se anuncia con un cartel en su entrada (`WEB`, `SOFTWARE`, `IA` y `SEGURIDAD`; en inglés `AI` y `SECURITY`). El cartel del juego tiene un ancho de 52 píxeles, por eso es la única vez que aparece la sigla: en el resto del texto se escribe «inteligencia artificial».

Las insignias están en el último tramo de cada zona (casillas 83, 155, 224 y 293) y los cuatro puntos de control, en las casillas 63, 130, 203 y 270.

## Controles

| Acción | Teclado | Mando | Pantalla táctil |
|---|---|---|---|
| Moverse | Flechas izquierda y derecha, o A y D | Palanca izquierda (eje horizontal, umbral 0,45) o cruceta | Botones izquierda y derecha |
| Saltar | Espacio, flecha arriba, W o Z | Botones A y X, o cruceta arriba | Botón de salto |
| Correr | Shift izquierdo o derecho, o X | Botones B y Y, o los dos gatillos | Botón de carrera |
| Pausa | P o Esc | Start | Botón de pausa |
| Sonido | M | | Botón de sonido de la barra |

Los nombres de los botones del mando siguen la disposición estándar del API Gamepad (índices 0, 2 y 12 para saltar; 1, 3, 6 y 7 para correr; 9 para pausar).

Correr es opcional: ningún foso del nivel exige hacerlo (ver [Física y sensación de control](#física-y-sensación-de-control)).

## Reglas

### Puntuación

- **Bits.** Hay 113: 104 monedas y 9 bloques terminales. Un bloque terminal se golpea desde abajo; paga un bit y queda usado.
- **Insignias.** Hay cuatro, una por zona. Al recogerla se abre un panel con el nombre del servicio, su descripción, lo que se entrega y dos enlaces (solicitar una cotización y ver los servicios). El botón «Seguir jugando» lo cierra.
- **Resultado.** Al llegar a la meta, el personaje se desliza por el mástil mientras baja la bandera, camina hasta la casa y entra. Después aparece un cuadro con los bits, las insignias, el tiempo y el mejor resultado guardado, junto con un enlace a Contacto.
- **Progreso.** El mejor resultado y las insignias se guardan solo en el navegador (`localStorage`, clave `pixel-oliver:v2`). Un enlace permite borrarlos. Si el navegador no permite guardar, el juego funciona igual y lo avisa.

### Distribución por zona

| Zona | Monedas | Terminales | Bichos | Robots | Pinchos |
|---|---:|---:|---:|---:|---:|
| Inicio | 5 | 1 | 0 | 0 | 0 |
| Web | 21 | 1 | 4 | 0 | 0 |
| Software | 26 | 2 | 4 | 0 | 4 |
| Inteligencia artificial | 25 | 2 | 1 | 4 | 3 |
| Seguridad | 21 | 3 | 3 | 2 | 4 |
| Meta | 6 | 0 | 0 | 0 | 0 |
| **Total** | **104** | **9** | **12** | **6** | **11** |

La intención es que los peligros crezcan de la primera a la última zona: nada en el inicio, solo bichos en Web, pinchos a partir de Software, robots que flotan en Inteligencia artificial y la mayor densidad de terminales y de peligros mezclados en Seguridad. La zona de Inteligencia artificial incluye además el tramo más exigente en saltos: un foso de 18 casillas que se cruza por cuatro plataformas de un solo sentido.

### Daño, caídas y puntos de control

- No hay vidas. Un golpe o una caída devuelven al jugador al último punto de control (o al inicio, si no ha pasado por ninguno).
- Se conservan las monedas recogidas, los bloques golpeados y los enemigos derrotados.
- **Golpe.** El personaje sale despedido hacia atrás (204 píxeles por segundo hacia arriba y 72 hacia atrás), permanece 46 pasos (unos 0,77 s) en estado de daño y reaparece con 80 pasos (unos 1,33 s) de invulnerabilidad. El aviso en pantalla dice «Otra vez».
- **Caída.** Si el personaje baja del borde inferior del nivel, reaparece de inmediato, también con invulnerabilidad. El aviso dice «Cuidado con el vacío».
- **Punto de control.** Pasar por uno lo guarda y lo avisa con «Punto guardado».
- Mientras hay un panel, el cuadro final o la pausa, el juego se detiene y el control del lienzo queda inactivo.

### Enemigos y peligros

| Enemigo | Tamaño | Velocidad | Comportamiento |
|---|---|---|---|
| Bicho | 12 × 10 | 0,5 px por paso (30 px/s) | Camina por el suelo y da la vuelta ante una pared o al borde de una repisa |
| Robot | 12 × 10 | 0,55 px por paso (33 px/s) | Patrulla en horizontal dentro de un rango de casillas y sube y baja unos 6 píxeles con una onda |

Los enemigos solo se mueven mientras están a menos de 64 píxeles de la pantalla; fuera de ese margen quedan quietos. Los pinchos son casillas fijas que dañan al tocarlas.

```mermaid
flowchart TD
    A["El jugador toca a un enemigo activo"] --> B{"Cae y su base estaba en el tramo superior del enemigo"}
    B -- "Si" --> C["El enemigo es derrotado y el jugador rebota"]
    B -- "No" --> D{"El jugador es invulnerable"}
    D -- "Si" --> E["Sin efecto"]
    D -- "No" --> F["Golpe y regreso al último punto de control"]
```

El pisotón exige que el jugador esté cayendo y que, en el paso anterior, su base estuviera a no más de 7 píxeles por debajo del borde superior del enemigo (que mide 10). El rebote es de 264 px/s, o de 384 px/s si el botón de salto sigue pulsado, lo que permite encadenar saltos sobre varios enemigos. Un pisotón vale aunque el jugador sea invulnerable.

## Física y sensación de control

Todas las magnitudes de movimiento viven en [`constants.ts`](../src/game/engine/constants.ts), expresadas en píxeles por paso (60 pasos por segundo). La columna «Por segundo» es solo una conversión para leerlas.

| Constante | Valor por paso | Por segundo | Efecto |
|---|---:|---:|---|
| Caminar | 1,55 px | 93 px/s | Velocidad máxima sin correr |
| Correr | 2,45 px | 147 px/s | Velocidad máxima con el botón de carrera |
| Aceleración en suelo | 0,13 px/paso² | 468 px/s² | Unos 12 pasos hasta caminar y 19 hasta correr desde parado |
| Aceleración en el aire | 0,09 px/paso² | 324 px/s² | El control en el aire es menor que en el suelo |
| Fricción en suelo | 0,16 px/paso² | 576 px/s² | Unos 16 pasos para detenerse por completo desde la carrera al soltar el movimiento |
| Resistencia del aire | 0,015 px/paso² | 54 px/s² | Frena apenas al soltar el movimiento en el aire |
| Gravedad | 0,32 px/paso² | 1 152 px/s² | |
| Caída máxima | 7,5 px | 450 px/s | |
| Impulso del salto | 6,7 px | 402 px/s | |
| Corte del salto | 2,2 px | 132 px/s | Al soltar el botón, la subida se limita a esta velocidad |
| Tiempo de coyote | 6 pasos | 100 ms | Se puede saltar poco después de dejar una repisa |
| Memoria de salto | 7 pasos | unos 117 ms | Pulsar justo antes de aterrizar cuenta como salto |

Al invertir el sentido (empujar hacia un lado mientras se avanza hacia el otro) la aceleración se duplica, para que los giros no se sientan pesados.

### Cifras medidas

Las mide `tests/engine.mjs` sobre un nivel plano y vacío, con 30 pasos de carrera previa cuando se indica:

| Salto | Altura | Duración en el aire | Recorrido horizontal |
|---|---:|---:|---:|
| Vertical, botón mantenido | 66,8 px (4,2 casillas) | 41 pasos (unos 0,68 s) | 0 |
| Vertical, toque breve (3 pasos) | 24,7 px (1,5 casillas) | 22 pasos (unos 0,37 s) | 0 |
| Caminando, botón mantenido | 66,8 px | 41 pasos | 63,6 px (4,0 casillas) |
| Corriendo, botón mantenido | 66,8 px | 41 pasos | 100,4 px (6,3 casillas) |

El foso más ancho del nivel, contando las plataformas de un solo sentido como apoyo, mide 3 casillas (48 px). Un salto caminando recorre 63,6 px, de modo que **ningún foso obliga a correr**. La prueba lo comprueba como condición necesaria y el robot de planificación que solo camina lo confirma en la práctica: termina el nivel sin caídas ni golpes ([ADR 0005](adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md)).

Duración mínima del nivel: 5 120 píxeles son unos 35 segundos corriendo sin parar y unos 55 caminando. El robot tarda 37 y 55 segundos respectivamente, de modo que una partida real, con exploración y errores, será más larga (no se ha medido con personas).

## Cámara y presentación

- **Cámara.** Apunta al centro del personaje y se adelanta 22 píxeles en la dirección en que mira, para mostrar lo que viene. Se acerca a ese punto un 10 % de la distancia en cada paso, con lo que sigue sin sacudidas, y salta de golpe solo al reaparecer. Nunca sale del nivel.
- **Ampliación.** La ventana de 320 × 180 se amplía por un factor entero siempre que el sobrante no supere el 20 % de la escala; en ese caso se usa un factor fraccionario para aprovechar la pantalla. El suavizado de imagen está desactivado para conservar la nitidez.
- **Fondo y efectos.** El fondo se compone por capas con desplazamiento relativo. El «azar» visual de los fondos (estrellas, nubes, edificios) sale de una función de ruido determinista. En todo el código fuente `Math.random` solo se usa para el ruido de un efecto de sonido, que no afecta al estado del juego.
- **Arte.** Los 91 sprites del atlas se generan con código ([ADR 0003](adr/0003-arte-generado-por-codigo.md)); el personaje es una versión estilizada del autor.

## Sonido

El sonido está apagado de forma predeterminada. Al activarlo se crea el contexto de audio y se sintetizan diez efectos: salto, aterrizaje, moneda, pisotón, daño, bloque, insignia, punto de control, meta y final. No hay archivos de audio.

## Movimiento reducido

Con `prefers-reduced-motion` se detienen el desplazamiento del fondo, el parpadeo de las estrellas, el giro de las monedas, la animación de la bandera y de los enemigos, el parpadeo de la invulnerabilidad y la animación de reposo del personaje. El juego sigue siendo jugable, porque el movimiento forma parte de la mecánica, y la pausa está siempre disponible, también de forma automática al perder el foco o al salir de la pantalla.

## Decisiones de diseño

| Decisión | Razón |
|---|---|
| Un nivel lineal en lugar de un menú de servicios | El visitante recorre las áreas en el orden en que se presentan en el sitio y cada panel llega con una pequeña recompensa. |
| Insignia al final de la zona, no al principio | Obliga a ver la zona completa antes de leer su servicio, y el panel funciona como cierre. |
| Sin vidas ni reinicio del nivel | La visita es breve y el objetivo es que se vean las cuatro zonas; fallar no debe expulsar al visitante. |
| Salto de altura variable, tiempo de coyote y memoria de salto | Son los tres mecanismos que más perdonan en un juego de plataformas y casi no se perciben como ayuda. |
| Correr opcional | Un visitante que solo usa las flechas y el salto puede terminar; correr solo acorta el tiempo. |
| Pausa automática | Un juego dentro de una página no debe seguir corriendo cuando el visitante se desplaza o cambia de pestaña. |
| Mismo contenido en texto y en el juego | La información comercial no depende de una destreza ni de un lienzo, que un lector de pantalla no puede recorrer como texto. |
| Física determinista | Permite comprobar con un robot que el nivel es completable y deja abierta la posibilidad de verificar resultados repitiendo la partida ([ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md)). |

## Lo que no se ha medido

- **Dificultad con personas.** El robot demuestra que el nivel se puede terminar; no mide cuánto cuesta a un visitante normal. No hay datos de partidas reales.
- **Alcance de las cuatro zonas.** No se sabe cuántos visitantes llegan a cada insignia ni cuántos pasan después a Contacto. El sitio no recoge esa información y esta copia del juego tampoco.
- **Hipótesis comercial.** Que un recorrido jugable ayude a decidir una contratación es una hipótesis del autor, no un resultado.
- **Accesibilidad de extremo a extremo.** Están comprobados el teclado, el contraste con axe, el tamaño de los controles y el movimiento reducido. No se han comprobado Safari, teléfonos físicos ni lectores de pantalla ([ROADMAP.md](ROADMAP.md)).

## Cómo ajustar el diseño

| Para cambiar | Dónde | Qué ejecutar después |
|---|---|---|
| La sensación del salto o de la carrera | [`constants.ts`](../src/game/engine/constants.ts) | `npm run test:engine`; actualizar la tabla de cifras de este documento |
| La disposición del nivel (casillas, enemigos, monedas, puntos de control) | [`level.ts`](../src/game/engine/level.ts) | `npm run test:engine` (el robot debe seguir terminando el nivel) y revisar la distribución por zona |
| El texto de cada servicio | [`zones.ts`](../src/page/zones.ts) | `npm test` |
| Los colores y los ambientes | [`render.ts`](../src/game/render.ts) | `npm test` y una revisión visual |
| Los sprites | [`tools/atlas/`](../tools/atlas) | `python3 tools/atlas/build.py` y después `npm run test:atlas` |
