# Scripts de revisión

Miden la carga automática en un Chrome headless real (vía CDP, sin dependencias). Sirven cuando
el navegador integrado no está dibujando fotogramas (pestaña o ventana fuera de vista), caso en
el que `IntersectionObserver` no dispara y las mediciones salen falsas.

```bash
node scripts/revision/medir-paginacion.mjs http://localhost:5181/ 1280 768
node scripts/revision/medir-fin-y-categoria.mjs http://localhost:5181/ 375 812
node scripts/revision/correr.mjs http://localhost:5180/ 1280 900 scripts/revision/checks-tarea-05.js captura.png
```

Requieren el servidor con el set grande (`public/mock/grande/`) y Google Chrome instalado.
