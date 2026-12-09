# Tarea 10 — Preparar despliegue y guía de las vendedoras

Lee `CLAUDE.md`, `docs/PRD.md` (§8, §12) y `docs/configuracion-servicios.md`.

## Objetivo

Dejar el repo listo para que Frank lo conecte a Cloudflare Pages sin sorpresas, y escribir la
guía que usarán las vendedoras. **El despliegue real lo hace Frank** (requiere sus cuentas): tú
preparas y documentas.

## Qué hacer

### Despliegue
1. Confirmar que `npm run build` genera `dist/` con `index.html` y **sin** `404.html` en la raíz
   ni `_redirects` (el fallback SPA de Cloudflare depende de eso).
2. `public/_headers`:
   - `/assets/*` → `Cache-Control: public, max-age=31536000, immutable` (archivos con hash de Vite).
   - `/` y `/index.html` → `Cache-Control: no-cache`.
   - Cabeceras básicas de seguridad para todo el sitio: `X-Content-Type-Options: nosniff`,
     `Referrer-Policy: strict-origin-when-cross-origin`.
   - Verifica en la documentación que `_headers` no afecta las respuestas de las Functions o
     cómo lo hace, y repórtalo.
3. `public/mock/` (incluido `public/mock/grande/`, 1.200 productos falsos) hoy termina en `dist/`
   y se publicaría. Excluye esos datos del build de producción (p. ej. moviéndolos fuera de
   `public/` y sirviéndolos solo en desarrollo con un middleware de Vite, o borrándolos de `dist`
   en el build) sin romper `npm run dev` ni las pruebas.
4. Si hace falta para `wrangler pages dev`, un `wrangler.toml` mínimo con la salida `dist`
   (verifica en la documentación si es compatible con el despliegue por Git).
5. Actualizar `.env.example`, `.dev.vars.example` y `docs/configuracion-servicios.md` con lo que
   se haya decidido en las tareas 08 y 09 (variables finales).
6. Los meta `og:image` y `og:url` genéricos de `index.html` hoy son relativos (`/logo.png`); los
   bots de WhatsApp y Facebook necesitan URLs absolutas. Haz que la Function de la tarea 09 (o un
   middleware equivalente) los complete con el origen de la petición también en la portada, sin
   escribir el dominio a mano.
7. Sección «Despliegue» en el `README.md` del repo: pasos, variables y cómo verificar tras
   desplegar (abrir `/`, `/subir`, `/p/<codigo>`, `curl` de los meta tags).

### Guía de las vendedoras — `docs/guia-vendedoras.md`
Lenguaje simple, segunda persona, frases cortas, pensado para leerse en el celular. Sin jerga
técnica (nada de «CSV», «deploy», «public ID»). Secciones:
1. Cómo funciona (la hoja es el catálogo; los cambios se ven en unos minutos).
2. Agregar un producto (hoja → `/subir` → tonos).
3. Cambiar un precio o un nombre.
4. Cambiar una foto.
5. Retirar un producto (y volver a mostrarlo).
6. Agregar una marca, categoría o subcategoría nueva (hoja `listas`).
7. Agregar tonos y marcarlos como agotados.
8. Cambiar el número de WhatsApp o la vendedora de contacto (hoja `config`).
9. **Reglas de oro:** nunca cambiar un código; escribir el precio sin puntos ni signo; no
   agregar columnas de costo o proveedor; no borrar filas, usar `activo = NO`.
10. Problemas frecuentes (el cambio no se ve; la foto no aparece; olvidé la clave).

Deja marcadores `![captura: …](pendiente)` donde una captura ayude; Frank las agrega.

## Criterios de aceptación

- [ ] `npm run build` limpio; `ls dist` sin `404.html` ni `_redirects`.
- [ ] `npx wrangler pages dev dist` sirve la app, `/api/firma-subida` y `/p/LAB-001`.
- [ ] La guía cubre los 10 puntos y una persona no técnica puede seguirla sin ayuda.
- [ ] Lista final de variables de entorno en el reporte, idéntica en README, `.env.example` y
      `docs/configuracion-servicios.md`.
