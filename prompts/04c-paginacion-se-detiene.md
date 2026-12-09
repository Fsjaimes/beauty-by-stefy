# Tarea 04c — La carga automática se detiene

Corrección de la tarea 04b. Los otros dos ajustes de la 04b quedaron bien; este no.

## Cómo se reproduce (navegador real, pestaña visible)

1. Levanta la app con el set grande:
   `VITE_CSV_PRODUCTOS=/mock/grande/productos.csv VITE_CSV_TONOS=/mock/grande/tonos.csv VITE_CSV_CONFIG=/mock/grande/config.csv npm run dev -- --port 5181`
2. Ventana de escritorio de ~780 px de alto. Recarga sin caché.
3. Baja hasta el final varias veces, esperando ~1 s entre cada vez
   (`window.scrollTo({ top: 9999999, behavior: 'instant' })`).

**Resultado observado (revisión de gestión):** 48 → 72 → 96 y ahí se queda. Con el centinela
**visible** en pantalla (`getBoundingClientRect().top` ≈ 676 con `innerHeight` = 780), subir al
inicio y volver a bajar tampoco carga más. «Ver más» sí funciona (96 → 120), pero después el
scroll sigue sin cargar.

**Esperado:** cada vez que el final de la grilla entra en pantalla se agrega una tanda, hasta
llegar a 1.200.

Las pruebas de Vitest pasan porque simulan `IntersectionObserver`; el fallo solo aparece en el
navegador.

## Qué hacer

1. Encuentra la causa real (sospechas a revisar, no conclusiones: el observer queda observando
   un centinela viejo cuando el bloque `v-if="hayMas"` se vuelve a renderizar; `cargandoAuto` queda
   en `true`; el tope de tandas automáticas deja el observer en estado «intersectando» sin volver a
   notificar). Explícala en el reporte.
2. Corrígela con la solución más simple que resista: por ejemplo, un centinela que **no** se
   destruya entre tandas (fuera del `v-if`, oculto cuando no hay más), y re-observar
   (`unobserve` + `observe`) tras cada tanda para forzar una notificación nueva.
3. Mantén el tope de 3 tandas automáticas seguidas, pero que el siguiente scroll vuelva a cargar.
4. Agrega una prueba que cubra la causa que encontraste.

## Verificación obligatoria en navegador real

Con el set grande y la pestaña visible (no en segundo plano: los navegadores pausan
`IntersectionObserver` en pestañas ocultas), pega en el reporte la secuencia de tarjetas tras 15
bajadas al final, de 1 s cada una. Debe crecer de 24 en 24 sin quedarse quieta. Repite con
375×812.

## Criterios de aceptación

- [ ] Secuencia de 15 bajadas creciendo en escritorio y en móvil (pegada en el reporte).
- [ ] Subir al inicio y volver al final carga una tanda nueva si quedan productos.
- [ ] Al llegar a 1.200 desaparecen el centinela y «Ver más», sin errores en consola.
- [ ] Cambiar de categoría vuelve a 24 y la carga automática sigue funcionando en la nueva
      categoría.
- [ ] `npm run test` y `npm run build` pasan.
