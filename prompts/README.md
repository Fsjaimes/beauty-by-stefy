# Prompts del agente desarrollador

Cada archivo es una tarea autocontenida. El agente desarrollador ejecuta **una por sesión**, en
orden; Frank (o la sesión de gestión) revisa el reporte antes de pasar a la siguiente.

## Cómo lanzar una tarea

1. Abrir una sesión nueva de Claude Code con la carpeta `catalogo-maquillaje` como directorio de
   trabajo (así carga `CLAUDE.md` automáticamente).
2. Enviar:

   ```text
   Ejecuta la tarea descrita en prompts/0N-<nombre>.md. Sigue CLAUDE.md. No hagas commit.
   Al terminar, entrega el reporte que pide la tarea.
   ```

3. Traer el reporte a la sesión de gestión para revisarlo y decidir si se acepta, se corrige o se
   pasa a la siguiente.

## Orden y dependencias

| # | Tarea | Depende de | Estado |
|---|---|---|---|
| 01 | [Base del proyecto](01-base-del-proyecto.md) | — | Aceptada |
| 02 | [Utilidades](02-utilidades.md) | 01 | Aceptada |
| 02b | [Corrección de precios](02b-correccion-precios.md) | 02 | Aceptada |
| 03 | [Carga de datos](03-carga-de-datos.md) | 02 | Aceptada |
| 03b | [Categorías y presentación](03b-categorias-y-presentacion.md) | 03 | Aceptada |
| 04 | [Listado](04-listado.md) | 03b | Aceptada |
| 04b | [Ajustes del listado](04b-ajustes-listado.md) | 04 | Aceptada |
| 04c | [La carga automática se detiene](04c-paginacion-se-detiene.md) | 04b | Aceptada |
| 05 | [Búsqueda, filtros, orden y URL](05-busqueda-filtros-orden.md) | 04c | Aceptada |
| 06 | [Detalle y tonos](06-detalle-y-tonos.md) | 05 | Aceptada |
| 07 | [Pedir por WhatsApp](07-pedir-por-whatsapp.md) | 06 | Aceptada |
| 08 | [Subir fotos](08-subir-fotos.md) | 03b | Aceptada (fotos ya en Cloudinary; falta subir una desde `/subir` en producción) |
| 09 | [Vista previa en WhatsApp](09-vista-previa-whatsapp.md) | 02, 08 | Aceptada (OG verificado en producción; falta probar en un chat real de WhatsApp) |
| 10 | [Despliegue y guía](10-despliegue-y-guia.md) | 07, 09 | Aceptada |
| 10b | [Rutas de las Functions](10b-rutas-de-functions.md) | 10 | Aceptada |
| 11 | [Control de calidad](11-control-de-calidad.md) | 10b, 12b | Aceptada (ajustes de 44 px sin commit ni desplegar) |
| 12 | [Migración desde el PDF](12-migracion-desde-pdf.md) | 03b | Aceptada |
| 12b | [Ajustes de la migración](12b-ajustes-migracion.md) | 12 | Aceptada |
| 13 | [Mostrar la foto completa](13-imagen-completa.md) | 11 | Aceptada |
| 14 | [Mi pedido](14-mi-pedido.md) | 13 | Aceptada |
| 15 | [Rediseño visual](15-rediseno-visual.md) | 14 | Aceptada |
| 16 | [Agregar sutil, compartir y encabezado con historias](16-ajustes-tarjeta-y-compartir.md) | 15 | Aceptada |
| 16b | [Scroll del detalle en escritorio](16b-scroll-detalle-escritorio.md) | 16 | Aceptada |
| 17 | [Encabezado compacto con lupa](17-filtros-compactos.md) | 16, 16b | Aceptada |
| 18 | [Mi pedido con fondo blanco](18-pedido-fondo-blanco.md) | 14, 15 | Aceptada |

- 04 → 07 tocan las mismas vistas: van en serie.
- 12 (migración) no toca la app: puede correr en paralelo con 04–07 en otra sesión.
- 08 y 09 trabajan sobre todo en `functions/` y `SubirView`: pueden correr en paralelo con
  04–07 **en otro worktree** si se quiere acelerar.

## Antes de las tareas 08 y 09

Frank completa `docs/configuracion-servicios.md` §2 (cuenta de Cloudinary y placeholder) para
probar subidas reales. El resto se desarrolla con `docs/datos-ejemplo/`.

## Cómo revisar cada reporte

- ¿Cumple cada criterio de aceptación con evidencia (captura, salida de comando)?
- ¿Tocó solo lo que pedía la tarea? (`git status` / `git diff --stat` si el repo ya tiene git)
- ¿`npm run build` y `npm run test` pasan?
- ¿Dejó decisiones o dudas que cambien el PRD? Si sí, se actualiza `docs/PRD.md` antes de seguir.
