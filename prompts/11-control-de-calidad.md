# Tarea 11 — Control de calidad de la v1

Lee `CLAUDE.md` y `docs/PRD.md` completo. Esta tarea **verifica**; corrige solo fallos pequeños
y claramente dentro del alcance v1. Todo lo demás se reporta.

## Qué revisar

### 1. Requisitos funcionales
Recorre RF-01 a RF-10 uno por uno con los datos de ejemplo y marca cumple / no cumple con la
evidencia (captura, URL o salida de comando).

### 2. Datos sucios
Recorre la tabla de `docs/datos-ejemplo/README.md` y confirma cada comportamiento esperado.
Agrega 3 casos que no estén contemplados (p. ej. un salto de línea dentro de la descripción, un
precio negativo, una marca con emoji) y reporta cómo se comporta la app.

### 3. Rendimiento (perfil móvil, red 4G lenta simulada)
- Lighthouse móvil sobre `npm run build && npm run preview`: rendimiento ≥ 90,
  accesibilidad ≥ 95, buenas prácticas ≥ 90. Pega las puntuaciones.
- JS inicial < 100 KB gzip (`/subir` cargada aparte). Pega los tamaños del build.
- Con caché en `localStorage`, la grilla aparece antes de que termine la descarga del CSV.

### 4. Accesibilidad
- Recorrido completo solo con teclado: buscar, filtrar, abrir detalle, elegir tono, cerrar.
- Lector de pantalla (VoiceOver): la tarjeta anuncia nombre y precio; el modal anuncia su
  título; los tonos agotados se anuncian como no disponibles.
- Contraste según la tabla de `docs/marca/identidad.md`: ningún texto pequeño `malva` sobre
  `lila`; tonos en gris y textos atenuados verificados.
- Proporción 60/30/10 a simple vista en móvil y escritorio (captura de cada una).

### 5. Dispositivos
360 px, 390 px, 768 px y 1280 px. Sin scroll horizontal, sin textos cortados, botones de al
menos 44×44 px.

### 6. Seguridad básica
- `grep -r` en `dist/` sin `API_SECRET`, `CLAVE_SUBIDA` ni valores de `.dev.vars`.
- `/api/firma-subida` sin clave → 401; con método GET → 405.
- Texto con `<script>` en el nombre de un producto (CSV de prueba) no se ejecuta en la app ni en
  `/p/:codigo`.

### 7. Criterios de éxito del PRD
Para cada uno de los 5 criterios de §2, indica si se puede verificar ya, cómo, y qué falta (p. ej.
el criterio 1 requiere la prueba con una vendedora real).

## Reporte

Tabla de hallazgos con: id, severidad (bloquea / importante / menor), descripción, evidencia,
corregido sí/no. Al final, recomendación: «lista para probar con las vendedoras» o la lista de
bloqueantes.
