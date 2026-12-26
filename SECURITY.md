# Política de seguridad

Pixel Oliver es una pieza de portafolio: un juego completo, sin servidor. No procesa datos reales, no se ofrece como servicio y no
tiene una versión desplegada con datos de terceros. Aun así, se atienden con prioridad los informes
sobre vulnerabilidades en el código, en las dependencias o en la configuración del repositorio.

## Cómo informar de una vulnerabilidad

Utilice el aviso privado de GitHub: pestaña **Security**, opción **Report a vulnerability**. No publique
los detalles en un *issue* ni en un *pull request*.

Incluya, si es posible:

- la versión o el *commit* afectado;
- los pasos para reproducir el problema;
- el impacto que usted estima y, si la tiene, una propuesta de corrección.

Se responderá con el mejor esfuerzo, normalmente en pocos días. No hay un programa de recompensas.

## Versiones con soporte

Solo la rama `main`.

## Prácticas del repositorio

- No se versionan secretos: `.env` está ignorado y `.env.example` solo contiene nombres de variables o valores ficticios.
- Las dependencias se actualizan con Dependabot y `npm audit` se ejecuta en cada cambio.
- Las acciones de GitHub están fijadas por *commit* y el flujo de CI solo recibe permisos de lectura.
- El proyecto no tiene servidor, cuentas ni datos de personas. El único diseño de servidor que documenta, un ranking verificable, es un concepto que no se construirá sin una decisión expresa ([ADR 0006](docs/adr/0006-sin-servidor-y-ranking-verificable.md)).
