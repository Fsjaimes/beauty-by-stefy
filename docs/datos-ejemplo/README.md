# Datos de ejemplo

CSV con la misma forma (9 productos activos de 10) que las hojas publicadas de Google Sheets. Tienen **casos sucios a
propósito**; la app y las pruebas deben manejarlos:

| Caso | Dónde | Comportamiento esperado |
|---|---|---|
| Precio con formato `"$ 18.500"` y `22.000` | LAB-002, LAB-003 | Se interpreta como 18500 y 22000 |
| Precio con decimales `"29.900,00"` (formato Número por defecto de Sheets) | POL-001 | Se interpreta como 29900, no 2990000 |
| Precio vacío | RUB-001 | Se muestra «Consultar precio»; queda al final al ordenar por precio y fuera del filtro de rango |
| Marca con espacio y minúsculas `vogue ` | LAB-003 | Se agrupa con `Vogue` en el filtro |
| Categoría y subcategoría en minúsculas o con espacio (`labios`, `labiales `) | LAB-003 | Se agrupan con `Labios` / `Labiales` |
| Presentación con mayúsculas variables (`260 Ml`, `8 Ml`, `30 ml`) | TON-001, LAB-003, BAS-001 | Se muestra normalizada (`260 ml`) |
| Descripción vacía | TON-001 | El detalle no muestra un bloque vacío |
| Orden de categorías | todas | Se respeta el orden de primera aparición en la hoja (no alfabético) |
| Tilde distinta `Esika` / `Ésika` | PES-001, POL-001 | Una sola opción de marca (se muestra la variante más frecuente o la primera) |
| `activo` en minúsculas `si` | LAB-003 | Cuenta como SI |
| `destacado` vacío | LAB-003 | Cuenta como NO |
| `activo = NO` | BAS-002 | No aparece |
| Producto sin foto | SOM-001 | Se ve el placeholder |
| Tono `disponible = no` | LAB-002 Fucsia | Se muestra en gris |
| `color_hex` sin `#` | LAB-003 Cereza | Se corrige a `#B5313A` |
| Tono de producto inexistente | XXX-999 | Se ignora sin error |
| Comillas tipográficas «» en el nombre | SOM-001 | Se muestran tal cual |
