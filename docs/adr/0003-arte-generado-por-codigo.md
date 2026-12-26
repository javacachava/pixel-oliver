# ADR 0003: arte dibujado con código y atlas reproducible

- **Estado:** Aceptada. Describe la cadena de arte que existe.
- **Fecha:** 2026-12-26

## Contexto

El juego necesita unos 90 sprites de píxeles (personaje, casillas de cuatro zonas, monedas, enemigos, insignias, escenografía), con una paleta coherente por zona y una licencia sin ambigüedad. Quien mantiene el proyecto es una sola persona, y el repositorio es público: cualquiera debe poder ver de dónde sale cada imagen y comprobar que el archivo versionado corresponde a su fuente.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| Dibujar en un editor gráfico y versionar los PNG | Libertad de dibujo; flujo habitual | Los cambios son binarios y no se pueden revisar; nada garantiza que el PNG corresponda a una fuente; depende de una herramienta y de su licencia |
| Usar paquetes de arte de terceros | Rápido | Obliga a respetar licencias y atribuciones, y el estilo no sería propio |
| **Dibujar con módulos de Python y Pillow, y generar el atlas** | Los cambios de arte se revisan como texto; la paleta y los patrones están en un solo lugar; es reproducible; `--check` puede verificar que el atlas versionado coincide con la fuente; el arte es original | Escribir píxeles como código es más lento y menos expresivo que dibujar |
| Dibujar los sprites en tiempo de ejecución con Canvas, sin atlas | Ninguna imagen que cargar | Cuesta CPU en cada carga, es más difícil iterar sobre un sprite y se pierde el control píxel a píxel |

## Decisión

1. **Cada sprite es una lista de cadenas** con un carácter por píxel, indexado a una paleta. Los módulos de `tools/atlas/` los convierten en imágenes RGBA:
   - `pixels.py`: herramientas (mapas de bits con paleta, un lienzo y un empaquetador por estantes);
   - `tiles.py`: suelo, bloques y peligros de las cuatro zonas, con la paleta de cada una;
   - `actors.py`: monedas, enemigos, insignias, punto de control, meta y escenografía;
   - `oliver.py`: el personaje, dibujado a mano en 16 × 24 con una caja de colisión de 10 × 22;
   - `sheet.py`: ayuda para previsualizar sprites ampliados;
   - `build.py`: compone el atlas y escribe `public/assets/atlas.png` y `public/assets/atlas.json`.
2. **El atlas está versionado**: el juego no necesita Python para ejecutarse. El PNG mide 256 × 178 píxeles y contiene 91 sprites; el JSON es la tabla de fotogramas.
3. **`python3 tools/atlas/build.py --check`** regenera el atlas en memoria y lo compara con el versionado **por píxeles decodificados y por la tabla de fotogramas, no por los bytes del PNG**: la compresión del archivo puede variar entre versiones de Pillow sin que cambie un solo píxel.
4. **Pillow está fijado** (`Pillow==12.1.1` en `tools/atlas/requirements.txt`).
5. **No se incluye arte de terceros.** Las fuentes tipográficas y los iconos de la interfaz tienen su licencia propia, listada en [LICENCIAS.md](../LICENCIAS.md).

## Consecuencias

- Un cambio de arte es una revisión de código: se ve qué píxel cambia y en qué sprite.
- Editar el PNG a mano rompe `--check`, y la integración continua falla: la fuente de verdad es el código.
- Quien quiera tocar el arte necesita Python con Pillow; quien solo quiera jugar o programar el juego, no.
- La expresividad está limitada a lo que se puede describir con cadenas de píxeles y rutinas sencillas; las animaciones son de pocos fotogramas (por ejemplo, la moneda gira en cuatro).

## Verificación

- `npm run test:atlas` termina con «Atlas coherente con el arte: 91 sprites, 256x178» y con error si hay diferencia.
- La integración continua instala Pillow en un entorno virtual y ejecuta esa comprobación en cada cambio.
- Una prueba de navegador comprueba que el atlas se sirve como imagen PNG y que los iconos de insignia que salen de él por CSS son visibles.
