# Guía del catálogo — Beauty by Stefy

Esta guía te explica paso a paso cómo mantener el catálogo siempre al día desde tu celular o computador.

---

## 1. Cómo funciona

El catálogo web se alimenta directamente de la hoja de Google Sheets que compartes con tu socia.

- **La hoja es el catálogo.** Todo lo que cambies en la hoja aparece en la página sin tener que pedirle nada a nadie.
- **Las fotos se suben desde la página `/subir`.** Así quedan con el nombre correcto automáticamente.
- **Tarda unos minutos.** Cuando guardas un cambio en la hoja, Google puede tardar entre 2 y 5 minutos en mostrarlo en el catálogo. Ten un poquito de paciencia y recarga la página.

---

## 2. Agregar un producto nuevo

Son tres pasos cortos:

### Paso 1: Agrégalo en la hoja `productos`
1. Abre el archivo de Google Sheets y entra a la pestaña **`productos`**.
2. Ve hasta la última fila vacía y llena las columnas:
   - **`codigo`:** inventa un código corto que no exista todavía (por ejemplo, `LAB-015` para un labial o `TON-008` para un tónico).
   - **`nombre`:** el nombre que verán las clientas.
   - **`marca`:** elígela de la lista desplegable (si no tiene marca, déjala vacía).
   - **`categoria`** y **`subcategoria`:** elígelas de la lista desplegable.
   - **`presentacion`:** tamaño o contenido, si aplica (por ejemplo, `30 ml` o `3.5 g`).
   - **`precio`:** solo el número, sin puntos ni signo `$` (por ejemplo, `25000`). Si aún no tiene precio, déjalo vacío y el catálogo mostrará «Consultar precio».
   - **`descripcion`:** una frase corta con lo más importante del producto (opcional).
   - **`activo`:** elige **`SI`**.
   - **`destacado`:** elige **`SI`** solo si quieres que salga primero en el catálogo; si no, **`NO`**.

![captura: fila nueva en la hoja productos](pendiente)

### Paso 2: Sube su foto desde `/subir`
1. Espera 2 a 5 minutos para que el producto nuevo aparezca en la lista.
2. Abre en tu celular el enlace **`/subir`** del catálogo.
3. Si te pide la clave, escríbela y toca **Continuar** (solo te la pide la primera vez).
4. Busca el producto por su código o nombre y tócalo.
5. Deja marcada **Foto principal**.
6. Toca **Tomar foto** (con tu cámara) o **Elegir de la galería**.
7. Revisa la vista previa y toca **Subir foto**.

![captura: pantalla /subir con vista previa de la foto](pendiente)

### Paso 3: Agrega sus tonos (solo si tiene)
Si el producto viene en varios tonos o aromas, agrégalos en la pestaña **`tonos`** (mira el punto 7).

---

## 3. Cambiar un precio o un nombre

1. Abre la pestaña **`productos`**.
2. Busca la fila del producto.
3. Edita la celda de **`precio`** (solo números, sin puntos ni `$`) o la celda de **`nombre`**.
4. Listo. No toques la columna `codigo`. En unos minutos el cambio ya se verá en el catálogo.

---

## 4. Cambiar una foto

Si conseguiste una foto mejor o cambió el empaque:

1. Entra a **`/subir`** desde tu celular.
2. Busca el producto y tócalo.
3. Elige **Foto principal** (o el tono cuya foto quieres cambiar).
4. Toma la foto nueva o elígela de tu galería y toca **Subir foto**.
5. La foto nueva reemplaza la anterior automáticamente. Puede tardar unos minutos en actualizarse para todas las clientas.

---

## 5. Retirar un producto (y volver a mostrarlo)

**Nunca borres la fila.** En lugar de borrarla:

1. Ve a la pestaña **`productos`**.
2. En la fila del producto, cambia la columna **`activo`** de `SI` a **`NO`**.
3. El producto desaparece del catálogo en unos minutos, pero su información y su foto quedan guardadas.

Si más adelante vuelve a llegar, solo cambia **`activo`** de nuevo a **`SI`** y volverá a aparecer con su foto.

---

## 6. Agregar una marca, categoría o subcategoría nueva

Las listas desplegables salen de la pestaña **`listas`** (esa pestaña es privada y las clientas no la ven).

1. Abre la pestaña **`listas`**.
2. Escribe el nombre nuevo al final de la columna que corresponda:
   - **Columna A:** marcas.
   - **Columna B:** categorías.
   - **Columna C:** subcategorías.
3. Vuelve a la pestaña **`productos`**: la opción nueva ya aparecerá en el desplegable.

> **Consejo:** antes de agregar una marca o categoría, revisa que no esté escrita ya con otra tilde o mayúscula (por ejemplo, `Ésika` en vez de crear `Esika`).

![captura: pestaña listas con marcas, categorías y subcategorías](pendiente)

---

## 7. Agregar tonos y marcarlos como agotados

### Agregar tonos a un producto
1. Abre la pestaña **`tonos`**.
2. Por cada tono o aroma, agrega una fila con:
   - **`codigo_producto`:** exactamente el mismo código del producto en la hoja `productos` (por ejemplo, `LAB-015`).
   - **`tono`:** el nombre del tono o aroma (por ejemplo, `Rojo pasión` o `Rosas`).
   - **`color_hex`:** opcional. El código de color para el circulito (por ejemplo, `#B3122E`). Si es un aroma o no tiene color, déjalo vacío.
   - **`codigo_imagen`:** opcional. Llena esta celda solo si quieres subir una foto distinta para ese tono (por ejemplo, `LAB-015-01`). Después podrás subir esa foto desde `/subir`.
   - **`disponible`:** elige **`SI`**.

### Marcar un tono como agotado
1. En la pestaña **`tonos`**, busca la fila de ese tono.
2. Cambia **`disponible`** de `SI` a **`NO`**.
3. En el catálogo ese tono aparecerá en gris con el aviso **«Agotado»** y las clientas no podrán elegirlo. Cuando vuelva a llegar, cámbialo otra vez a **`SI`**.

![captura: hoja tonos con tonos disponibles y agotados](pendiente)

---

## 8. Cambiar el número de WhatsApp o la vendedora de contacto

1. Abre la pestaña **`config`**.
2. Edita la columna **`valor`** en la fila que necesites:
   - **`whatsapp`:** escribe el número completo con el `57` adelante, sin `+`, sin espacios y sin guiones (ejemplo: `573177045295`).
   - **`nombre_vendedora`:** el nombre que aparece en el botón de WhatsApp y en el saludo (ejemplo: `Stefy`).
   - **`nombre_catalogo`:** el título principal de la página (`Beauty by Stefy`).
3. En unos minutos todos los botones de WhatsApp enviarán los mensajes al número nuevo.

---

## 9. Reglas de oro

Guarda estas cuatro reglas siempre presentes:

1. **Nunca cambies el código de un producto.** El código conecta el producto con su foto, con sus tonos y con los enlaces que ya compartiste por WhatsApp. Si el producto cambió de proveedor pero es el mismo, solo edita el precio o el nombre. Si es un producto distinto, pon el anterior en `activo = NO` y crea una fila nueva con un código nuevo.
2. **Escribe el precio solo con números.** Pon `25000`, sin signo `$`, sin puntos y sin comas. El catálogo le pone el formato `$ 25.000` solito.
3. **No agregues columnas privadas.** No pongas costo, ganancia ni nombre del proveedor en las pestañas `productos`, `tonos` ni `config`. Todo lo que pongas ahí es visible en el catálogo público.
4. **No borres filas.** Para ocultar un producto usa `activo = NO`, y para un tono agotado usa `disponible = NO`.

---

## 10. Problemas frecuentes

### «Hice un cambio en la hoja pero todavía no se ve en el catálogo»
- Google tarda entre **2 y 5 minutos** en actualizar los datos.
- Espera unos minutos y recarga la página en tu celular (desliza hacia abajo).
- Si cambiaste un producto, revisa que la columna **`activo`** diga **`SI`**.

### «Subí una foto pero no aparece o sigue saliendo la anterior»
- Confirma que al subir elegiste el **código exacto** del producto (y si era la foto de un tono, que ese código esté escrito en la columna `codigo_imagen` de la hoja `tonos`).
- Si acabas de reemplazar una foto vieja, tu celular puede mostrar la anterior durante unos minutos. Cierra la pestaña y vuelve a abrir el catálogo.
- Si al subir te salió un aviso de que la foto es muy pesada, toma una foto normal con la cámara (sin modo profesional) o recórtala un poco antes de subirla.

### «Olvidé la clave de `/subir`» o «Me dice clave incorrecta»
- Revisa que no tengas mayúsculas activadas ni un espacio al final al escribirla.
- Si no la recuerdas o dejó de funcionar, escríbele a Frank para que te la vuelva a pasar o la cambie.
