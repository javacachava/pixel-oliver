# ADR 0001: copia independiente del juego publicado en el sitio

- **Estado:** Aceptada. Describe el repositorio tal como existe.
- **Fecha:** 2026-12-26

## Contexto

Pixel Oliver nació dentro del sitio personal de Oliver Ascencio, un sitio estático hecho con Astro, donde se publica en <https://oliverascencio.com/pixel-oliver/>. Allí convive con páginas, estilos y material de trabajo que no forman parte del juego ni se publican. Este repositorio debe poder clonarse, compilarse y probarse por sí solo, para que quien lo revise pueda ejecutar el juego y leer su código sin depender del sitio. Al mismo tiempo, el sitio sigue siendo la versión que ven los visitantes, y mantener dos copias del mismo código crea un riesgo de divergencia que conviene decidir de forma explícita.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Copia independiente, con las diferencias acotadas y documentadas** | Se clona, compila y prueba sin nada más; el código del juego se puede leer completo; el sitio no depende de este repositorio | Las dos copias pueden divergir; la sincronización es manual |
| Paquete compartido que el sitio consume | Una sola fuente de verdad | Exige un registro de paquetes o una dependencia de Git y un proceso de versiones; el sitio pasaría a depender de este repositorio por una pieza de portafolio |
| Incluir el sitio entero en el repositorio | Un solo historial | El sitio contiene contenido ajeno al juego y material de trabajo que no se publica |
| Publicar solo el motor | Poco código que mantener | No se puede jugar ni evaluar el conjunto: arte, interfaz y pruebas de navegador |

## Decisión

1. El repositorio es una **copia independiente**: tiene su propia compilación, sus pruebas y su documentación. El sitio publicado sigue siendo la versión que ven los visitantes.
2. El código de `src/game/` (motor, controlador, entrada, audio, dibujo, progreso y textos) y el arte provienen del sitio y se mantienen **iguales**. Las únicas diferencias son comentarios que nombraban un componente del sitio y ahora nombran `src/page/render.ts`.
3. Las diferencias con el sitio son una lista cerrada:
   - La página la genera `src/page/render.ts` mediante un complemento de Vite, en lugar del componente de Astro del sitio ([ADR 0004](0004-paginas-estaticas-y-progreso-local.md)).
   - La cabecera y el pie son los mínimos necesarios, y los enlaces de contacto y servicios apuntan con direcciones absolutas al sitio.
   - La imagen del atlas se sirve desde `/assets/atlas.png`, y el atlas se regenera con `tools/atlas/` dentro de este repositorio ([ADR 0003](0003-arte-generado-por-codigo.md)).
   - Las pruebas se adaptaron al nuevo contenedor de la página y suman una comprobación que no existía (véase Verificación).
4. Un cambio de motor, de nivel o de arte se aplica **en ambas copias**. La [guía de contribución](../../CONTRIBUTING.md) lo recuerda.

## Consecuencias

- Quien clone el repositorio puede jugar, leer el código y ejecutar las pruebas con Node, Python y Pillow, sin nada más.
- La divergencia es un riesgo real y no está automatizado: ninguna comprobación compara las dos copias. La [hoja de ruta](../ROADMAP.md) propone una comparación periódica de `src/game/` contra el sitio.
- Los textos de las zonas, en `src/page/zones.ts`, se copiaron de los datos de servicios del sitio y se mantienen a mano.

## Verificación

- La compilación y las pruebas de este repositorio no necesitan el sitio.
- Una prueba de navegador comprueba que los iconos de insignia, que salen del atlas por CSS, se sirven como imagen PNG. Hacía falta: el servidor de vista previa de Vite responde `index.html` con estado 200 a las rutas que no existen, de modo que un enlace roto al atlas pasa inadvertido si solo se mira el estado HTTP. Al crear esta copia se detectó justamente eso: la ruta heredada del sitio apuntaba a un archivo que aquí no existe, y las insignias de la bandeja salían vacías sin que ninguna prueba fallara.
