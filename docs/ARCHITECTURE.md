# Arquitectura de Pixel Oliver

Este documento describe cómo está construido el juego tal como existe hoy, con el esquema resumido de [arc42](https://arc42.org/overview) y los niveles de contexto y contenedores del [modelo C4](https://c4model.com/). Las decisiones que lo explican están en los [ADR](adr). Última revisión: 2026-12-26.

Pixel Oliver es una pieza completa y estática: **no tiene servidor, cuentas ni base de datos**, y no hay una versión de producción distinta de la que se describe aquí. Lo que no existe, como un ranking, se marca como diseño o concepto y se explica en el [ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md).

## 1. Introducción y objetivos

### Qué es

Un videojuego de plataformas de un nivel, dibujado en un lienzo 2D, que recorre en cuatro zonas los servicios de Oliver Ascencio: desarrollo web, software a la medida, inteligencia artificial aplicada y seguridad. Cada zona termina en una insignia que abre un panel con la oferta y un enlace para cotizarla en <https://oliverascencio.com>. Está en español (`/`) e inglés (`/en/`).

### Objetivos de calidad

| Prioridad | Objetivo | Cómo se comprueba |
|---|---|---|
| 1 | **Determinismo.** Las mismas entradas producen el mismo juego. | `tests/engine.mjs`: «the same inputs always give the same world» |
| 2 | **El nivel se puede terminar.** | Robot de planificación ([ADR 0005](adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md)) |
| 3 | **Privacidad.** Nada sale del dispositivo. | `tests/game.mjs`: ninguna solicitud sale del origen y todas son GET |
| 4 | **Accesibilidad** como objetivo de WCAG 2.2 AA, con las limitaciones del apartado 8. | axe, teclado, movimiento reducido, tamaño de controles y versión sin JavaScript |
| 5 | **Ligereza.** La página carga sin el juego y el juego se descarga al acercarse. | Fragmento del controlador de 34,77 kB (14,40 kB con gzip) |
| 6 | **Mantenibilidad.** Se puede entender, probar y cambiar sin conocer el sitio. | Documentación, ADR, integración continua |

### Fuera de alcance

Servidor, cuentas, ranking, más de un nivel, edición de niveles y modos de varios jugadores. Ninguno existe ni se simula.

## 2. Restricciones

| Restricción | Motivo |
|---|---|
| Alojamiento estático, sin funciones de servidor | El juego debe poder servirse desde cualquier alojamiento de archivos y no recoge datos |
| Node 24 y TypeScript estricto con `erasableSyntaxOnly` | El motor se ejecuta directamente en Node para las pruebas ([ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md)) |
| Sin arte, código ni fuentes de terceros sin licencia explícita | Véase [LICENCIAS.md](LICENCIAS.md) |
| Español como idioma predeterminado, inglés en `/en/` | El sitio al que remite es bilingüe |
| Fuentes alojadas en el mismo origen | Sin solicitudes a terceros al cargar la página |

## 3. Contexto

```mermaid
flowchart LR
    persona["Persona visitante<br/>navegador de escritorio o de móvil"]
    juego["Pixel Oliver<br/>página estática y juego en Canvas 2D"]
    host["Alojamiento estático<br/>cualquier servidor de archivos"]
    sitio["oliverascencio.com<br/>servicios, cotización y contacto"]
    persona -->|"juega y lee las cuatro zonas"| juego
    host -->|"sirve HTML, JavaScript, CSS, fuentes y atlas"| juego
    juego -.->|"enlaces que la persona decide seguir"| sitio
```

El juego no llama a ninguna interfaz externa. Los enlaces a <https://oliverascencio.com> son anclas: el navegador solo las visita si la persona las sigue.

## 4. Estrategia de solución

| Necesidad | Solución | Decisión |
|---|---|---|
| Comportamiento repetible y comprobable | Motor de TypeScript puro, de paso fijo, sin DOM ni azar | [ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md) |
| Confianza en que el nivel se puede terminar | Un robot juega el nivel con el motor real | [ADR 0005](adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md) |
| Arte coherente, original y revisable | Sprites dibujados con código y atlas reproducible | [ADR 0003](adr/0003-arte-generado-por-codigo.md) |
| Dos idiomas, sin JavaScript obligatorio y sin saltos al cargar | Páginas estáticas generadas por un complemento de Vite | [ADR 0004](adr/0004-paginas-estaticas-y-progreso-local.md) |
| Progreso sin enviar datos | `localStorage` con acceso protegido | [ADR 0004](adr/0004-paginas-estaticas-y-progreso-local.md) |
| Repositorio que se pueda ejecutar solo | Copia independiente del juego del sitio | [ADR 0001](adr/0001-copia-derivada-del-sitio.md) |
| Evitar un servidor y sus riesgos | Sin ranking; diseño futuro verificable por repetición | [ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md) |

## 5. Vista de bloques

### 5.1 Artefactos y entornos (C4, nivel de contenedores)

```mermaid
flowchart TB
    subgraph art["Arte: Python 3 y Pillow"]
        py["tools/atlas/*.py"]
        atlas["public/assets/atlas.png<br/>y atlas.json"]
    end
    subgraph bld["Compilación: Node 24 y Vite 8"]
        plugin["pixel-oliver-pages<br/>renderPage para es y en"]
        vite["vite build"]
        dist["dist/<br/>archivos estáticos"]
    end
    subgraph run["Navegador"]
        page["Página estática<br/>HTML y CSS"]
        boot["boot.ts<br/>carga diferida"]
        ctl["controller.ts<br/>estados, bucle e interfaz"]
        eng["engine/<br/>motor puro"]
    end
    py -->|"build.py"| atlas
    atlas --> vite
    plugin --> vite
    vite --> dist
    dist --> page
    page --> boot
    boot -->|"import dinámico"| ctl
    ctl --> eng
```

El arte se genera aparte y se versiona; el juego no necesita Python para ejecutarse ni para compilarse. La compilación produce solo archivos estáticos.

### 5.2 Módulos del juego

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| [`engine/constants.ts`](../src/game/engine/constants.ts) | Tamaño de casilla y de vista, identificadores de casilla, física y enemigos | Nada |
| [`engine/level.ts`](../src/game/engine/level.ts) | Tipos del nivel y su construcción (casillas, zonas, monedas, enemigos, insignias, puntos de control) | `constants` |
| [`engine/world.ts`](../src/game/engine/world.ts) | Estado de la partida y la función `step` | `constants`, `level` |
| [`render.ts`](../src/game/render.ts) | Dibuja el mundo en el lienzo interno a partir del atlas | `engine`, `font` |
| [`font.ts`](../src/game/font.ts) | Tipografía de 3 × 5 píxeles para las pocas palabras dibujadas en el lienzo | Nada |
| [`input.ts`](../src/game/input.ts) | Teclado, botones táctiles y mando convertidos en una entrada de cuatro botones | `engine` (tipo) |
| [`audio.ts`](../src/game/audio.ts) | Efectos sintetizados con Web Audio; apagado de forma predeterminada | Nada |
| [`save.ts`](../src/game/save.ts) | Lectura y escritura validadas del progreso | `engine/level` (tipo) |
| [`i18n.ts`](../src/game/i18n.ts) | Textos del juego en español e inglés | `engine/level` (tipo) |
| [`controller.ts`](../src/game/controller.ts) | Estados, bucle, diálogos, marcador, anuncios y eventos del motor | `engine`, `render`, `input`, `audio`, `save`, `i18n` |
| [`boot.ts`](../src/game/boot.ts) | Carga diferida del controlador y respaldo si falla | `controller` (import dinámico) |
| [`page/render.ts`](../src/page/render.ts), `zones.ts`, `icons.ts` | HTML de la página en los dos idiomas | `game/i18n`, `engine/level`, `atlas.json` |

```mermaid
flowchart LR
    boot["boot.ts"] -.->|"import dinámico"| controller["controller.ts"]
    controller --> engine["engine/<br/>constants, level y world"]
    controller --> render["render.ts"]
    controller --> input["input.ts"]
    controller --> audio["audio.ts"]
    controller --> save["save.ts"]
    controller --> i18n["i18n.ts"]
    render --> engine
    render --> font["font.ts"]
    input -->|"tipo Input"| engine
    save -->|"tipo BadgeZone"| engine
    i18n -->|"tipo BadgeZone"| engine
```

La regla de dependencia es única y se mantiene: **el motor no importa nada de nadie**. Todo lo demás depende de él, nunca al revés.

### 5.3 Cadena de arte

```mermaid
flowchart LR
    pixels["pixels.py<br/>mapas de bits con paleta"] --> tiles["tiles.py<br/>suelo, bloques y peligros"]
    pixels --> actors["actors.py<br/>objetos, enemigos y escenografía"]
    pixels --> oliver["oliver.py<br/>el personaje"]
    tiles --> actors
    tiles --> build["build.py"]
    actors --> build
    oliver --> build
    build -->|"escribe"| png["atlas.png"]
    build -->|"escribe"| json["atlas.json"]
    build -->|"--check compara píxeles y fotogramas"| ci["Integración continua"]
```

## 6. Vista de ejecución

### 6.1 Carga de la página y arranque diferido

```mermaid
sequenceDiagram
    autonumber
    actor Persona
    participant Nav as Navegador
    participant Boot as boot.ts
    participant Ctl as controller.ts
    participant Rec as Recursos del mismo origen
    participant Alm as localStorage
    Persona->>Nav: abre la página
    Nav->>Nav: pinta el HTML con las zonas y retiene la pantalla
    Nav->>Boot: ejecuta el módulo de entrada
    Boot->>Boot: observa el recuadro con un margen de 250 píxeles
    Persona->>Nav: se desplaza hasta el juego
    Boot->>Ctl: importa el controlador
    Ctl->>Rec: pide atlas.json y atlas.png
    Rec-->>Ctl: tabla de fotogramas e imagen
    Ctl->>Alm: lee el progreso guardado
    Alm-->>Ctl: progreso validado o progreso vacío
    Ctl->>Nav: dibuja el primer cuadro y muestra el diálogo de inicio
```

Si la importación o la carga del atlas falla, `boot.ts` oculta la pantalla y el marcador y muestra un aviso que remite a la lista de las cuatro zonas, que ya está en la página.

### 6.2 Bucle del juego

```mermaid
sequenceDiagram
    participant RAF as requestAnimationFrame
    participant Ctl as controller.ts
    participant In as input.ts
    participant Eng as engine step
    participant Ren as render.ts
    RAF->>Ctl: frame con la marca de tiempo
    Ctl->>Ctl: acumula el tiempo transcurrido con un tope de 100 ms
    loop mientras haya tiempo acumulado y menos de 4 pasos
        Ctl->>In: read
        In-->>Ctl: izquierda, derecha, carrera y salto
        Ctl->>Eng: step con el mundo y la entrada
        Eng-->>Ctl: eventos del paso
        Ctl->>Ctl: atiende los eventos
    end
    Ctl->>Ren: dibuja el último estado
    Ctl->>Ctl: actualiza el marcador
```

### 6.3 Estados del controlador

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> playing: Jugar
    playing --> paused: Pausa, tecla P o Esc, botón Start del mando, pestaña oculta, salir de la vista o perder el foco
    paused --> playing: Reanudar, tecla P o Esc
    paused --> playing: Reiniciar
    playing --> panel: recoge una insignia
    panel --> playing: Cerrar el panel
    playing --> finished: llega a la casa
    finished --> playing: Jugar otra vez
```

Los botones «Ir a» llevan a la zona elegida y pasan a `playing` desde cualquier estado. Fuera de `playing` se detiene el bucle, se vacía la entrada, el lienzo y los controles táctiles quedan inertes y el foco pasa al diálogo.

### 6.4 Un paso de simulación

```mermaid
flowchart TB
    A["step con el mundo y la entrada"] --> B["Avanza el contador de cuadros y los efectos visuales"]
    B --> C{"¿Hay una escena final?"}
    C -->|"sí"| C1["Se desliza por la bandera, camina a la casa y emite finish"]
    C -->|"no"| D{"¿El jugador está herido?"}
    D -->|"sí"| D1["Cae y espera. Al terminar reaparece en el último punto de control"]
    D -->|"no"| E["Temporizadores: invulnerabilidad, coyote y memoria de salto"]
    E --> F["Aceleración horizontal, fricción o arrastre del aire"]
    F --> G["Salto, corte del salto al soltar y gravedad"]
    G --> H["Movimiento en X y después en Y contra las casillas"]
    H --> I["Pinchos, recogidas y contacto con enemigos"]
    I --> J{"¿Cayó a un foso?"}
    J -->|"sí"| J1["Reaparece"]
    J -->|"no"| K["Estado de animación, cambio de zona y cámara"]
    J1 --> K
```

### 6.5 Estados del jugador

```mermaid
stateDiagram-v2
    [*] --> idle
    state "En juego" as playing {
        idle --> run: velocidad horizontal mayor que 0,15
        run --> idle: velocidad horizontal de 0,15 o menos
        idle --> jump: en el aire y subiendo
        run --> jump: en el aire y subiendo
        jump --> fall: empieza a bajar
        idle --> fall: deja de pisar el suelo
        run --> fall: deja de pisar el suelo
        fall --> idle: aterriza casi quieto
        fall --> run: aterriza en movimiento
        jump --> idle: aterriza
    }
    playing --> hurt: toca un enemigo de lado o un pincho
    hurt --> playing: reaparece en el último punto de control
    playing --> win: toca la bandera
    win --> [*]
```

Los estados `idle`, `run`, `jump` y `fall` no se almacenan como decisiones: se **derivan** en cada paso del suelo, la velocidad vertical y la horizontal. `hurt` y `win` sí son estados propios.

### 6.6 Recoger una insignia

```mermaid
sequenceDiagram
    actor Persona
    participant Eng as engine step
    participant Ctl as controller.ts
    participant Alm as localStorage
    participant Pag as Página
    Persona->>Eng: toca la insignia de una zona
    Eng-->>Ctl: evento badge con la zona
    Ctl->>Pag: carga en el panel la plantilla de esa zona
    Ctl->>Alm: guarda el progreso
    Alm-->>Ctl: confirmación o fallo
    Ctl->>Pag: marca la tarjeta de la zona como obtenida y muestra el estado del guardado
    Ctl->>Ctl: pasa al estado panel y detiene el bucle
    Persona->>Pag: elige cotizar o cierra el panel
    Pag-->>Ctl: cerrar el panel
    Ctl->>Ctl: vuelve al estado playing y reanuda el bucle
```

## 7. Modelo de datos

El juego no tiene base de datos. Hay tres conjuntos de datos con ciclos de vida distintos: el **nivel**, que se construye por código y no cambia; el **mundo**, que es la partida en curso y vive en memoria; y el **progreso**, lo único que se guarda, en `localStorage`.

### 7.1 Nivel

```mermaid
erDiagram
    LEVEL ||--|{ ZONE : "se divide en"
    LEVEL ||--o{ COIN : contiene
    LEVEL ||--o{ ENEMY_SPAWN : contiene
    LEVEL ||--|{ BADGE_SPAWN : contiene
    LEVEL ||--|{ CHECKPOINT : contiene
    LEVEL ||--o{ DECOR : contiene
    LEVEL ||--|{ GATE : contiene
    ZONE ||--o| BADGE_SPAWN : "otorga una insignia"
    BADGE_SPAWN ||--|| GATE : "se anuncia en"
    LEVEL {
        int w "casillas de ancho, 320"
        int h "casillas de alto, 11"
        bytes tiles "w por h identificadores de casilla"
        point spawn "inicio"
        point goal "bandera"
        point house "casa de la meta"
    }
    ZONE {
        string id "intro, web, soft, ai, sec o finish"
        int x0 "primera columna"
        int x1 "columna final, excluida"
    }
    COIN {
        int x "columna"
        int y "fila"
    }
    ENEMY_SPAWN {
        string kind "bug o bot"
        int x "columna"
        int y "fila"
        int range "alcance horizontal del bot"
    }
    BADGE_SPAWN {
        string zone "web, soft, ai o sec"
        int x "columna"
        int y "fila"
    }
    CHECKPOINT {
        int x "columna"
    }
    DECOR {
        string name "nombre del sprite"
        int x "columna"
        int y "fila"
    }
    GATE {
        string zone "web, soft, ai o sec"
        int x "columna"
        string label "texto del cartel"
    }
```

Las zonas son `intro` (columnas 0 a 20), `web` (20 a 86), `soft` (86 a 156), `ai` (156 a 226), `sec` (226 a 296) y `finish` (296 a 320). Solo las cuatro zonas de servicio tienen insignia y cartel. Los identificadores de casilla son vacío, suelo (superficie y relleno), bloque, terminal, bloque usado, plataforma de un solo sentido (se puede atravesar desde abajo), pinchos y rack.

### 7.2 Mundo (partida en curso) y progreso guardado

```mermaid
erDiagram
    LEVEL ||--o{ WORLD : "se instancia en"
    WORLD ||--|| PLAYER : tiene
    WORLD ||--o{ ENEMY : tiene
    PROGRESS ||--|{ BADGE_STATE : "registra por zona"
    WORLD {
        int frame "pasos simulados"
        float camX "posición de la cámara"
        int checkpoint "último punto de control, o menos uno"
        int bits "monedas y terminales recogidos"
        int stomps "pisotones"
        int falls "caídas"
        int hits "golpes"
        string zone "zona actual"
        bool finished "nivel terminado"
        bytes tiles "copia de las casillas del nivel"
        bytes coinsTaken "una marca por moneda"
        bytes badgesTaken "una marca por insignia"
    }
    PLAYER {
        float x "posición"
        float y "posición"
        float vx "velocidad horizontal"
        float vy "velocidad vertical"
        bool onGround "pisa el suelo"
        string state "idle, run, jump, fall, hurt o win"
        int coyote "pasos de gracia para saltar"
        int buffer "pasos de memoria de salto"
        int invuln "pasos de invulnerabilidad"
    }
    ENEMY {
        string kind "bug o bot"
        float x "posición"
        float y "posición"
        int dir "dirección, 1 o menos 1"
        bool alive "sigue vivo"
        bool active "ya entró en la vista"
    }
    PROGRESS {
        int v "versión del formato, 2"
        int bestBits "mejor cantidad de bits"
        float bestSeconds "mejor tiempo, o nulo"
        bool finished "alguna vez terminó el nivel"
    }
    BADGE_STATE {
        string zone "web, soft, ai o sec"
        bool obtained "insignia obtenida"
    }
```

- **El mundo copia las casillas** del nivel (`tiles`, con `slice()`), porque un bloque terminal golpeado desde abajo se convierte en un bloque usado. El nivel nunca se modifica, de modo que reiniciar es crear otro mundo.
- **El progreso** se guarda con la clave `pixel-oliver:v2` como `{ v, badges, bestBits, bestSeconds, finished }`. Al leerlo se valida cada campo, y un formato desconocido se ignora. Se actualiza al recoger una insignia, al terminar el nivel y al borrarlo.
- El mundo y el progreso no se relacionan por clave: los junta el controlador, que escribe el progreso cuando el motor emite `badge` o `finish`.

## 8. Conceptos transversales

### Determinismo

`step(world, input)` no usa azar ni lee el reloj: el tiempo es el número de pasos. Las partículas y los textos flotantes también avanzan por pasos, y el ruido del fondo es una función determinista, no `Math.random`. Por eso las pruebas pueden reproducir una partida y un robot puede jugar.

### Accesibilidad

| Medida | Estado |
|---|---|
| Idioma de cada página declarado (`lang`), con enlace al otro idioma | Implementado |
| El juego **no se inicia solo**: espera el botón Jugar. Se pausa al ocultar la pestaña, salir de la vista o perder el foco | Implementado ([WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)) |
| Diálogos con `role="dialog"`, `aria-modal` y foco al abrir; el lienzo y los controles táctiles quedan `inert` mientras hay un diálogo | Implementado |
| Región `role="status"` que anuncia inicio, pausa, zona, insignia, punto de control, caída, golpe y final | Implementado; **no se probó con un lector de pantalla** |
| Controles de al menos 24 × 24 píxeles CSS ([WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)) | Comprobado en inicio, juego, panel de insignia y final, a 1440 y 390 píxeles, y en el inicio en inglés |
| Contraste y reglas de axe | Sin infracciones en inicio, juego, panel y final, a 1440 y 390 píxeles. axe no analiza el contenido del lienzo |
| Movimiento reducido: se detienen el desplazamiento del fondo, los destellos, el giro de las monedas, el parpadeo y el movimiento de adorno | Implementado; la prueba solo comprueba que todo sigue funcionando |
| Sin JavaScript: las cuatro zonas, su oferta y sus enlaces están en el HTML | Implementado y probado |
| Teclado: flechas o A y D, salto con espacio, flecha arriba, W o Z, carrera con Mayús o X, pausa con P o Esc, sonido con M. También mando y botones táctiles | Implementado y probado |

**Limitación que se debe tener presente.** El criterio [2.1.1 Teclado](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) pide que todo sea operable con el teclado «sin exigir tiempos específicos en cada pulsación». Un juego de plataformas exige precisión temporal por naturaleza, y no se afirma que el juego cumpla ese criterio. Lo que sí se garantiza es que **el contenido que el juego presenta no depende de jugarlo**: la lista de las cuatro zonas, con la oferta y los enlaces, es parte de la página y se puede leer y seguir sin jugar. No hay un modo de asistencia (más tiempo, invulnerabilidad); está en la [hoja de ruta](ROADMAP.md).

### Privacidad y seguridad

- **Sin cookies, sin analítica y sin solicitudes a terceros.** Una partida completa solo produce solicitudes GET a archivos del mismo origen; una prueba de navegador lo comprueba en cada navegador.
- **Sin entradas de texto de la persona.** No hay formularios ni parámetros que lleguen al HTML. El contenido de los paneles sale de plantillas `<template>` estáticas, y el único dato que viene del dispositivo es el progreso de `localStorage`, que se valida al leerlo.
- **Dependencias.** En ejecución, solo tres paquetes de fuentes (`@fontsource-variable/archivo`, `geist` y `geist-mono`), compilados dentro de los archivos estáticos. El resto son herramientas de desarrollo. La integración continua ejecuta `npm audit` (severidad alta o crítica) y Dependabot propone actualizaciones.
- **Gancho de pruebas.** Con `?pixel-test` en la dirección, el controlador expone `window.__pixelOliver` (el mundo, el estado, el nivel y `goTo`) para las pruebas automáticas. Cualquiera puede activarlo y modificar el estado de **su propia** partida desde la consola. Hoy es inocuo porque no hay ranking, y un ranking no debe confiar en el cliente ([ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md)).
- **Sin política de seguridad de contenido.** La página usa dos scripts en línea (retención de la pantalla y cálculo de su tamaño). Una política estricta exigiría resúmenes criptográficos o un número aleatorio por solicitud, y depende de las cabeceras del alojamiento, que este repositorio no controla.

### Internacionalización

Los textos de la página están en `page/render.ts` y `page/zones.ts`; los del juego, en `game/i18n.ts`. Cada pareja de textos se escribe junta con la función `t(es, en)`, de modo que no se desfasan. La traducción no ha tenido una revisión editorial independiente.

### Rendimiento

La página no descarga el juego hasta que el recuadro está a unos 250 píxeles de la ventana. El juego dibuja en un lienzo de 320 × 180 con `alpha: false` y sin suavizado, y lo amplía al lienzo visible, con un factor entero cuando es posible. El bucle limita el trabajo por cuadro a cuatro pasos ([ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md)). No se hicieron mediciones de uso de CPU ni de batería en dispositivos reales.

### Manejo de errores

| Situación | Comportamiento | Prueba |
|---|---|---|
| `localStorage` bloqueado o lleno | El juego sigue; muestra «Este navegador no permite guardar el progreso.» | Sin prueba automatizada |
| Falla la importación del controlador o la carga del atlas | Se ocultan la pantalla y el marcador y se muestra un aviso que remite a la lista de zonas | Sin prueba automatizada |
| El navegador no ofrece Canvas 2D | El controlador lanza un error y se aplica el mismo respaldo | Sin prueba automatizada |
| Pestaña oculta, desplazamiento fuera del juego o foco perdido | Pausa automática | Probado |
| Pestaña congelada o cuadro muy lento | Tope de 100 ms por cuadro y de 4 pasos; el juego se ve más lento en lugar de acumular retraso | No probado en este escenario |

## 9. Despliegue

```mermaid
flowchart LR
    cambio["Cambio en main<br/>o pull request"] --> verify
    subgraph ci["GitHub Actions"]
        verify["verify<br/>instala, lint, tipos, compila, sirve la compilación y ejecuta las pruebas"]
        audit["audit<br/>npm audit, severidad alta o crítica"]
    end
    cambio --> audit
    verify --> dist["dist/<br/>archivos estáticos"]
    dist -.->|"publicación manual, a cualquier alojamiento de archivos"| host["Alojamiento estático"]
```

La integración continua **no publica nada**: verifica. `dist/` es una carpeta de archivos que se sube a un alojamiento estático; el juego publicado en <https://oliverascencio.com/pixel-oliver/> sale de la copia del sitio, no de este repositorio ([ADR 0001](adr/0001-copia-derivada-del-sitio.md)). La compilación usa rutas relativas (`base: './'`), por lo que funciona bajo cualquier ruta.

## 10. Calidad: escenarios y cobertura

| Escenario | Respuesta | Comprobación | Cobertura |
|---|---|---|---|
| Las mismas entradas, dos veces | El mismo mundo | `tests/engine.mjs` | Automatizada |
| Se cambia la física o el nivel | El nivel sigue pudiéndose terminar | Robot, con y sin carrera | Automatizada, con los límites del ADR 0005 |
| Se cambia una moneda de sitio | Ninguna nace dentro de una casilla sólida y el total de bits cuadra | `tests/engine.mjs` | Automatizada |
| Se edita el PNG a mano | La integración continua falla | `npm run test:atlas` | Automatizada |
| La página llega por red en dos partes | No hay salto de diseño | `tests/game.mjs`, con un proxy que corta la página | Automatizada |
| Una persona usa solo el teclado | Puede jugar, pausar, recoger una insignia y terminar | `tests/game.mjs` | Automatizada en Chromium y Firefox |
| Un teléfono en vertical y apaisado | Controles táctiles, sin dirección atascada | `tests/game.mjs` | Automatizada en emulación; **no en dispositivos reales** |
| Una pantalla de 320 píxeles de ancho | Los diálogos caben sin desplazamiento interno | `tests/game.mjs` | Automatizada |
| Una partida completa | Ninguna solicitud sale del origen ni es distinta de GET | `tests/game.mjs` | Automatizada |
| Safari | Funciona | WebKit de Playwright en la integración continua | Automatizada; **no se probó en un dispositivo Apple** |
| Un lector de pantalla | Se anuncian los eventos | — | **No probado** |

## 11. Riesgos y deuda técnica

| Riesgo | Efecto | Estado |
|---|---|---|
| La copia del sitio y este repositorio divergen | El juego publicado y el del repositorio difieren | Sin comprobación automática. Fase 1 de la [hoja de ruta](ROADMAP.md) |
| No se demostró que los 113 bits sean alcanzables | Podría haber una moneda inalcanzable | Fase 1 |
| La dificultad no está medida con personas | El nivel podría ser demasiado fácil o difícil | Fase 3 |
| Sin interpolación entre pasos | En pantallas de más de 60 Hz el movimiento se dibuja a 60 imágenes por segundo | Aceptado ([ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md)) |
| Sin lector de pantalla ni dispositivos reales | Problemas de uso no detectados | Fase 1 |
| Rutas de error sin prueba (almacenamiento bloqueado, fallo de carga) | Una regresión pasaría inadvertida | Fase 1 |
| Sin política de seguridad de contenido | Menos defensa en profundidad | Depende del alojamiento |
| Sin modo de asistencia | El juego puede resultar inaccesible para algunas personas | Fase 3 |

## 12. Glosario

| Término | Significado |
|---|---|
| Bit | Una moneda o un bloque terminal golpeado. El nivel tiene 113 (104 monedas y 9 terminales) |
| Insignia | Objeto que se recoge al final de cada zona de servicio y abre su panel. Hay cuatro |
| Zona | Tramo del nivel con su propia paleta. Seis, de las cuales cuatro corresponden a un servicio |
| Casilla (*tile*) | Cuadrado de 16 × 16 píxeles de la cuadrícula del nivel, de 320 × 11 |
| Paso (*step*) | Una unidad de simulación, 1/60 de segundo |
| Atlas | Imagen única con todos los sprites y una tabla con la posición de cada uno |
| Coyote | Pasos de gracia, 6 (100 ms), en los que aún se puede saltar tras dejar una repisa |
| Memoria de salto | Pasos, 7 (unos 117 ms), en los que una pulsación anterior al aterrizaje todavía salta |
| Punto de control | Bandera que fija el lugar de reaparición tras una caída o un golpe |
