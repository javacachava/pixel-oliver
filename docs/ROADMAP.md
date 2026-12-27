# Hoja de ruta de Pixel Oliver

Este documento ordena el trabajo que separa el juego actual de uno verificado de extremo a extremo. Es una propuesta: nada de lo que figura como pendiente está implementado, y ninguna fase tiene fecha. Las razones de cada decisión están en los [ADR](adr); aquí se fija el orden, el alcance y el criterio con el que se da cada fase por terminada. Última revisión: 2026-12-26.

```mermaid
flowchart LR
  F0["Fase 0<br/>Juego estático completo<br/>(hecha)"]
  F1["Fase 1<br/>Verificación"]
  F2["Fase 2<br/>Rendimiento medido"]
  F3["Fase 3<br/>Accesibilidad y dificultad"]
  F4["Fase 4<br/>Ranking verificable<br/>(concepto)"]
  F0 --> F1 --> F2 --> F3
  F3 -. "solo con decisión expresa" .-> F4
```

Las fases 1 a 3 son trabajo de calidad que no añade infraestructura: todo seguiría siendo estático. La fase 4 añadiría un servidor y por eso no se construirá sin una decisión expresa del propietario ([ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md)).

## Fase 0. Juego estático completo (hecha)

- Motor determinista de paso fijo, con 28 comprobaciones en `tests/engine.mjs`, incluidas las cifras de salto y de fosos del [diseño del juego](DISENO-DEL-JUEGO.md) ([ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md)).
- Robot de planificación que termina el nivel con y sin el botón de carrera ([ADR 0005](adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md)).
- Arte generado con código y atlas comprobado en CI ([ADR 0003](adr/0003-arte-generado-por-codigo.md)).
- Páginas estáticas en español e inglés, con carga diferida del juego, alternativa sin JavaScript y progreso local ([ADR 0004](adr/0004-paginas-estaticas-y-progreso-local.md)).
- Pruebas de navegador con teclado, pantalla táctil, axe, tamaño mínimo de los controles (24 × 24 píxeles CSS) y movimiento reducido, y una comprobación de que ninguna petición sale del origen de la página.
- Integración continua con lint, comprobación de tipos, compilación, pruebas del motor y del atlas, y pruebas de navegador en Chromium, Firefox y WebKit.

## Fase 1. Verificación

**Objetivo:** cerrar los riesgos que hoy se aceptan sin prueba y que figuran en el apartado 11 de [ARCHITECTURE.md](ARCHITECTURE.md).

1. **Comparación con el sitio.** El juego se mantiene como copia derivada de la que publica oliverascencio.com ([ADR 0001](adr/0001-copia-derivada-del-sitio.md)) y hoy ninguna comprobación compara ambas. Un script que compare `src/game/` y `src/page/` contra una ruta del sitio, y que se ejecute a mano antes de publicar cualquiera de las dos, dejaría la divergencia a la vista.
2. **Alcanzabilidad de los 113 bits.** El robot termina el nivel, pero no recoge todos los bits, así que no demuestra que todos se puedan alcanzar. La propuesta es extender el planificador para que cada moneda y cada terminal sea un objetivo por separado, y que la prueba falle y liste los que no se alcancen.
3. **Rutas de error con prueba.** Almacenamiento bloqueado (lectura o escritura que lanzan una excepción), fallo de la carga diferida del controlador (debe aparecer la alternativa y ocultarse el escenario) y ausencia de contexto 2D.
4. **Dispositivos y lector de pantalla.** Una matriz de pruebas manuales: al menos un iPhone con Safari, un Android de gama baja con Chrome, y NVDA con Firefox, VoiceOver con Safari y TalkBack. Cada resultado se registra con fecha, dispositivo y versión en un archivo de QA; lo que no se ejecute se deja como no probado.
5. **Política de seguridad de contenido.** Si el alojamiento permite cabeceras, definir una política con *hash* para los dos scripts en línea de la página (el que marca la pantalla como pendiente de medir y el que fija su tamaño antes del primer pintado) y comprobar que el juego funciona con ella.

**Criterio de salida:** la integración continua ejecuta la comprobación de alcanzabilidad y las pruebas de rutas de error; el archivo de QA tiene la matriz completa con resultados reales; el script de comparación existe y su resultado más reciente está registrado.

## Fase 2. Rendimiento medido

**Objetivo:** sustituir la suposición de que el juego va fluido por cifras en un dispositivo de referencia. El motor dibuja una vez por cuadro y simula a 60 pasos por segundo, sin interpolación; la decisión de aceptar eso ([ADR 0002](adr/0002-motor-determinista-de-paso-fijo.md)) se revisa con datos.

- Elegir un teléfono de gama media como referencia y registrar el tiempo por cuadro (mediana y percentil 95) durante una partida completa con las herramientas de rendimiento del navegador.
- Medir el uso de memoria tras diez minutos de partidas y reinicios, para descartar fugas.
- Probar en pantallas de 120 y 144 Hz y decidir, con lo observado, si hace falta interpolar entre pasos. La interpolación tocaría solo el dibujo, nunca la simulación.

**Criterio de salida:** las cifras y el dispositivo quedan documentados; si se cambia el dibujo, un ADR nuevo recoge la decisión; la suite de pruebas del motor sigue pasando sin cambios, porque la simulación no se toca.

## Fase 3. Accesibilidad y dificultad

**Objetivo:** que más personas puedan terminar el nivel, y comprobarlo con personas y no con el robot.

- **Modo de asistencia** con opciones independientes y rotuladas: velocidad reducida del juego (menos pasos por segundo, con la misma simulación), sin daño por enemigos ni pinchos y teclas reasignables. Una opción de asistencia queda registrada en el resultado para que no se confunda con una marca sin ella.
- **Pruebas con personas.** Un protocolo escrito y al menos cinco personas que no jueguen habitualmente, observadas sin ayuda: tiempo hasta terminar, caídas y golpes por zona, abandonos y si leyeron los paneles. Sin telemetría: la observación es presencial y las notas se guardan en `docs/`.
- **Ajuste del nivel** con los resultados: fosos, densidad de enemigos o posición de los puntos de control, siempre dentro de lo que comprueban las pruebas del motor.

**Criterio de salida:** el protocolo y los resultados están publicados; el modo de asistencia existe en ambos idiomas y tiene pruebas de teclado y de axe; si el nivel cambia, las cifras de [DISENO-DEL-JUEGO.md](DISENO-DEL-JUEGO.md) se actualizan.

## Fase 4. Ranking verificable (concepto, no se construirá sin decisión expresa)

**Qué sería.** Una tabla de mejores marcas en la que una marca solo cuenta si un servidor, ejecutando el mismo motor determinista, reproduce la partida enviada y obtiene el mismo resultado. El diseño completo y sus límites están en el [ADR 0006](adr/0006-sin-servidor-y-ranking-verificable.md); aquí se ordena lo que habría que hacer si se aprobara.

1. **Formato de repetición** con versión: una entrada de cuatro bits por paso (izquierda, derecha, carrera y salto), la versión del motor y la del nivel, y un apodo opcional. Una partida de unos 55 segundos son 3 300 pasos, del orden de 1,7 kB sin comprimir.
2. **Grabadora** en el controlador, que no cambia la simulación.
3. **Verificador** que crea el mundo con `createWorld`, aplica `step` con cada entrada, exige que el último evento sea `finish` y calcula él mismo bits, pisotones y tiempo. No acepta ninguna cifra del cliente y rechaza repeticiones de otra versión del motor o del nivel. El motor está escrito en TypeScript con sintaxis borrable, de modo que Node 24 lo ejecuta tal cual, sin compilar.
4. **Almacenamiento, retención y límites de uso**, moderación de apodos y un aviso de privacidad.
5. **Separación de categorías** si hay modo de asistencia, y reconocimiento explícito de que la verificación no impide el juego asistido por herramientas: el robot del [ADR 0005](adr/0005-bot-de-planificacion-como-prueba-de-completabilidad.md) es la prueba.

**Decisiones previas que no están tomadas:** dónde se ejecuta el servidor, dónde se guardan las marcas y por cuánto tiempo, qué límites se aplican, qué apodos se admiten y cómo se moderan, y qué aviso de privacidad se publica y con qué base. Mientras no se tomen, el juego sigue sin servidor, sin cuentas y sin datos de personas.

**Criterio de salida (si se aprobara):** un envío falsificado o alterado se rechaza en pruebas automáticas; una repetición válida de una versión anterior del motor se rechaza con un mensaje claro; el aviso de privacidad y el aviso del juego dicen lo mismo que hace el sistema.

## Preguntas abiertas

| Pregunta | Qué depende de ella |
|---|---|
| ¿Debe el sitio consumir este repositorio como dependencia en lugar de mantener una copia? | Elimina el riesgo de divergencia, pero acopla las dos publicaciones. Hoy se eligió la copia derivada ([ADR 0001](adr/0001-copia-derivada-del-sitio.md)). |
| ¿Qué licencia tendrá el código? | Resuelto el 27 de diciembre de 2026: licencia MIT para el código y el arte propios (archivo `LICENSE`). |
| ¿Se añadirán más niveles? | Obligaría a revisar la estructura de zonas, que hoy son cuatro servicios y un nivel. |

## Fuera de alcance

Cuentas de usuario, compras dentro del juego, publicidad, multijugador y cualquier recogida de datos de las personas que juegan.
