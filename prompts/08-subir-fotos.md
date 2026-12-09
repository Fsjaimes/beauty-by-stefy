# Tarea 08 — Página `/subir` con subida firmada

Lee `CLAUDE.md`, `docs/PRD.md` (§7, RF-09, §14) y `docs/configuracion-servicios.md` §2.
Consulta la documentación actual de Cloudinary (Upload API, firma de peticiones, modo de
carpetas dinámicas) y de Cloudflare Pages Functions antes de escribir código.

## Objetivo

Que una vendedora suba o reemplace la foto de un producto desde el celular en menos de un
minuto, sin entrar a Cloudinary y sin poder equivocarse con el nombre del archivo.

## Por qué subida firmada

- Un upload preset sin firma deja la puerta abierta a cualquiera que lea el JavaScript.
- Las subidas sin firma no pueden sobrescribir una imagen existente; aquí reemplazar fotos es un
  flujo normal.
- El API secret vive solo en la Function, como secreto de Cloudflare.

## Function `functions/api/firma-subida.js`

- `POST` con JSON `{ codigo }` y header `X-Clave-Subida`.
- Compara la clave con `env.CLAVE_SUBIDA` en tiempo constante. Si no coincide → `401`.
- Valida `codigo` con `^[A-Z0-9][A-Z0-9-]{1,40}$` (tras `trim` y mayúsculas). Si no → `400`.
- Devuelve `{ cloudName, apiKey, timestamp, signature, params }`, donde `params` son los que se
  firman y el navegador debe enviar tal cual:
  - `public_id = catalogo/<CODIGO>` (o la combinación equivalente de `public_id` / `asset_folder` /
    `public_id_prefix` que la documentación indique para que la URL de entrega sea exactamente
    `catalogo/<CODIGO>` y la imagen aparezca en la carpeta `catalogo` del Media Library),
  - `overwrite = true`, `invalidate = true`,
  - restricción a formatos de imagen y transformación entrante que limite el lado mayor a
    2000 px, si la API lo permite en subidas firmadas.
- Firma con Web Crypto (SHA-1 o SHA-256 según la documentación), parámetros ordenados
  alfabéticamente.
- Cualquier otro método → `405`. Errores internos → `500` sin filtrar detalles ni secretos.
- Pruebas unitarias de la función de firma con un vector conocido (calculado a mano o tomado de
  la documentación).

## Vista `SubirView.vue` (`/subir`)

1. **Clave:** si no hay clave guardada, pide la clave; se guarda en `localStorage` y se valida con
   la primera petición (si responde 401, se borra y se vuelve a pedir). Botón «Salir» la borra.
2. **Elegir producto:** buscador por código o nombre sobre **todos** los productos (incluidos
   inactivos, marcados como tal), usando `useCatalogo` y los mismos datos de la hoja. Cada
   resultado muestra la foto actual en miniatura.
3. **Elegir destino:** «Foto principal» o un tono que tenga `codigo_imagen`. Si un tono no tiene
   `codigo_imagen`, muestra la sugerencia «Agrega `LAB-001-03` en la columna codigo_imagen de la
   hoja tonos».
4. **Foto:** `<input type="file" accept="image/*">` con dos botones: «Tomar foto»
   (`capture="environment"`) y «Elegir de la galería». Vista previa antes de subir.
5. **Reducir antes de subir:** si el navegador puede decodificar la imagen, redimensiona en canvas
   a 1600 px de lado mayor y JPEG calidad 0,85. Si no puede (p. ej. HEIC en Android), sube el
   original si no supera el límite de tamaño del plan gratuito de Cloudinary (verifícalo) y avisa
   si lo supera.
6. **Subir:** pide la firma a la Function y hace `POST` directo a la Upload API de Cloudinary con
   `FormData` (sin el Upload Widget, para no cargar un script externo). Barra de progreso
   (`XMLHttpRequest` con `upload.onprogress`).
7. **Resultado:** muestra la foto ya servida desde Cloudinary (`imgUrl` con `?v=<version>` para
   saltar la caché del navegador) y el mensaje «Listo. Puede tardar unos minutos en verse en el
   catálogo.» Botón «Subir otra».
8. Excluir `/subir` de buscadores: `<meta name="robots" content="noindex">` al entrar a la ruta y
   `public/robots.txt` con `Disallow: /subir`.

## Desarrollo local

- `.dev.vars` (ignorado por git) con `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`,
  `CLAVE_SUBIDA`; crea `.dev.vars.example`.
- Documenta en el reporte cómo probar con `wrangler pages dev` junto al servidor de Vite (proxy de
  `/api` en `vite.config.js` o build + `wrangler pages dev dist`).
- Comprueba en la documentación de Cloudflare si las Functions leen las variables definidas para
  el build (`VITE_*`). Repórtalo: decide si `CSV_PRODUCTOS` del PRD sigue haciendo falta.

## Criterios de aceptación

- [ ] Clave incorrecta → 401 y la vista vuelve a pedirla.
- [ ] `codigo` con caracteres raros → 400.
- [ ] Con una cuenta de Cloudinary real (Frank la configura): subir `LAB-001` desde el celular
      deja la imagen en `catalogo/LAB-001` y se ve en el catálogo; subirla otra vez la reemplaza.
- [ ] El API secret no aparece en el bundle (`grep -r` sobre `dist/`).
- [ ] Flujo completo usable con una mano a 360 px; capturas de cada paso en el reporte.
