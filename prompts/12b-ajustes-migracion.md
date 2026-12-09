# Tarea 12b — Ajustes de la migración

Corrección de la tarea 12. La extracción quedó bien (1.189 productos, 43 subcategorías, fotos
fieles al PDF en la muestra de gestión). Faltan tres ajustes antes de que Frank importe la hoja y
suba las fotos. No toques `src/` ni ejecutes la subida real.

## 1. `subir.py` debe poner las fotos en la carpeta `catalogo` del Media Library

La Function de la tarea 08 firma `asset_folder=catalogo` además de `public_id=catalogo/<CODIGO>`;
`subir.py` solo envía `public_id`. En una cuenta con **modo de carpetas dinámicas** (el de las
cuentas nuevas), las 1.189 fotos quedarían en la raíz del Media Library mientras las que suban las
vendedoras quedan en `catalogo`.

- Agrega `asset_folder=catalogo` a los parámetros firmados y enviados, igual que la Function
  (consulta la documentación de Cloudinary para confirmar que se firma).
- Mejor aún: que `subir.py` y la Function compartan la misma lista de parámetros (aunque sea
  documentada en un solo lugar) para que no vuelvan a separarse.
- `--simular` debe mostrar también `asset_folder`.
- Prueba unitaria (o `--simular` con vector conocido) de que la firma de `subir.py` coincide con
  la de `generarFirmaCloudinary` en `functions/api/firma-subida.js` para los mismos parámetros y
  `timestamp`.

## 2. Nombres repetidos en `dudosos.csv`

Hay 22 nombres que se repiten. La mayoría son tamaños distintos y está bien (`Fijador Naba` 30 /
60 / 120 / 250 ml), pero algunos son **idénticos en nombre y presentación**, y en el catálogo la
clienta no puede distinguirlos:

- `PRI-002` / `PRI-003` «Primer triple threat Sheglam» ($40.000 / $55.000): en la foto, el
  segundo es el primer *Good Grip*; el error viene del PDF.
- `POL-003` / `POL-004` «Polvo suelto mosaico Majikal mini» ($30.000 / $47.000), misma foto.
- `POL-031` / `POL-032` «Polvo suelto Raquel» ($26.000 / $26.000): son dos juegos de tonos
  distintos (Banana / Traslúcido / Miel y Pearl / Beige / Almendra).

Agrega el motivo `nombre_repetido` a todo producto cuyo `nombre` + `presentacion` (normalizados)
coincida con otro, con la sugerencia «Distinguir de <OTRO-CÓDIGO>». No cambies el nombre.

## 3. Fotos con tachados rojos

Según el reporte, 183 fotos son composiciones, y varias incluyen las **X rojas** que marcaban tonos
agotados en el PDF (p. ej. `POL-031`, `POL-032`, `BOL-003`). En el catálogo nuevo los agotados se
manejan en la hoja `tonos`; una X fija en la foto quedará desactualizada en cuanto cambie el
inventario.

- Detecta qué fotos incluyen una X roja (el XObject de la X suele ser una imagen aparte, pequeña y
  roja, o un trazo vectorial; usa lo que ya identificó `fotos.swift`).
- Genera esas fotos **sin** la X (omitiendo ese XObject al componer) y deja la versión con X solo
  si quitarla deja un hueco evidente.
- Marca en `dudosos.csv` con `foto_con_tachado` las que no se pudieron limpiar, y anota en el
  reporte cuántas se limpiaron y cuántas quedaron.

## Criterios de aceptación

- [ ] `python3 scripts/migracion/subir.py --limite 3` muestra `asset_folder=catalogo`, y la prueba
      de firma cruzada pasa.
- [ ] `dudosos.csv` incluye `nombre_repetido` para PRI-002/003, POL-003/004 y POL-031/032, entre
      otros; el reporte dice cuántos.
- [ ] Conteo de fotos con X: detectadas, limpiadas y pendientes; hoja de contacto (antes/después)
      de al menos 6 casos limpiados en el reporte.
- [ ] Los códigos y el resto de `productos.csv` no cambian (`diff` contra la versión anterior:
      cero cambios).
- [ ] `npm run test` y `npm run build` pasan.
