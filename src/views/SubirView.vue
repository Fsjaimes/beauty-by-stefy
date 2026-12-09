<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useCatalogo } from '../composables/useCatalogo.js'
import { imgUrl } from '../utils/cloudinary.js'
import { limpiarTexto, normalizar } from '../utils/formato.js'
import { prepararImagenParaSubida } from '../utils/imagen.js'

const CLAVE_STORAGE = 'subir:clave'
const MAX_RESULTADOS_PRODUCTOS = 25

const { todos, estado: estadoCatalogo, error: errorCatalogo, recargar } = useCatalogo()

function leerClaveGuardada() {
  try {
    return localStorage.getItem(CLAVE_STORAGE) || ''
  } catch {
    return ''
  }
}

function guardarClave(valor) {
  try {
    localStorage.setItem(CLAVE_STORAGE, valor)
  } catch {
    // Modo privado
  }
}

function borrarClaveGuardada() {
  try {
    localStorage.removeItem(CLAVE_STORAGE)
  } catch {
    // Modo privado
  }
}

const claveGuardada = ref(leerClaveGuardada())
const claveInput = ref('')
const errorClave = ref('')

const busquedaProducto = ref('')
const productoSeleccionado = ref(null)
const codigoDestino = ref('')

const inputCamaraRef = ref(null)
const inputGaleriaRef = ref(null)
const archivoSeleccionado = ref(null)
const urlVistaPrevia = ref('')

const subiendo = ref(false)
const progreso = ref(0)
const errorSubida = ref('')
const resultadoSubida = ref(null)

const productosFiltrados = computed(() => {
  const termino = normalizar(busquedaProducto.value)
  if (!termino) return todos.value.slice(0, MAX_RESULTADOS_PRODUCTOS)
  const palabras = termino.split(' ').filter(Boolean)
  return todos.value
    .filter((p) => {
      const texto = normalizar(`${p.codigo} ${p.nombre} ${p.marca}`)
      return palabras.every((palabra) => texto.includes(palabra))
    })
    .slice(0, MAX_RESULTADOS_PRODUCTOS)
})

const destinosTonos = computed(() => {
  const producto = productoSeleccionado.value
  if (!producto || !Array.isArray(producto.tonos)) return []

  const usados = new Set(
    producto.tonos
      .map((t) => limpiarTexto(t.codigoImagen).toUpperCase())
      .filter(Boolean),
  )
  let siguienteNum = 1

  return producto.tonos.map((t, idx) => {
    const codigoImagen = limpiarTexto(t.codigoImagen).toUpperCase()
    if (codigoImagen) {
      return { ...t, codigoImagen, sugerencia: '' }
    }
    while (
      usados.has(`${producto.codigo.toUpperCase()}-${String(siguienteNum).padStart(2, '0')}`) ||
      siguienteNum <= idx
    ) {
      siguienteNum += 1
    }
    const sugerencia = `${producto.codigo.toUpperCase()}-${String(siguienteNum).padStart(2, '0')}`
    usados.add(sugerencia)
    siguienteNum += 1
    return { ...t, codigoImagen: '', sugerencia }
  })
})

function formatearTamano(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function revocarVistaPrevia() {
  if (urlVistaPrevia.value && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    URL.revokeObjectURL(urlVistaPrevia.value)
  }
  urlVistaPrevia.value = ''
}

function enviarClave() {
  const limpia = claveInput.value.trim()
  if (!limpia) {
    errorClave.value = 'Escribe la clave de acceso.'
    return
  }
  errorClave.value = ''
  claveGuardada.value = limpia
  guardarClave(limpia)
  claveInput.value = ''
}

function salir() {
  borrarClaveGuardada()
  claveGuardada.value = ''
  claveInput.value = ''
  errorClave.value = ''
  reiniciarFlujo()
}

function seleccionarProducto(producto) {
  productoSeleccionado.value = producto
  codigoDestino.value = producto.codigo
  limpiarArchivo()
  errorSubida.value = ''
  resultadoSubida.value = null
}

function cambiarProducto() {
  productoSeleccionado.value = null
  codigoDestino.value = ''
  limpiarArchivo()
  errorSubida.value = ''
  resultadoSubida.value = null
}

function limpiarArchivo() {
  revocarVistaPrevia()
  archivoSeleccionado.value = null
  if (inputCamaraRef.value) inputCamaraRef.value.value = ''
  if (inputGaleriaRef.value) inputGaleriaRef.value.value = ''
}

function alElegirArchivo(evento) {
  const archivo = evento.target.files?.[0]
  if (!archivo) return
  revocarVistaPrevia()
  archivoSeleccionado.value = archivo
  errorSubida.value = ''
  if (typeof URL !== 'undefined' && URL.createObjectURL) {
    urlVistaPrevia.value = URL.createObjectURL(archivo)
  }
}

function subirConXhr(url, formData, alProgreso) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        alProgreso(Math.min(100, Math.round((ev.loaded / ev.total) * 100)))
      }
    }
    xhr.onload = () => {
      try {
        const datos = JSON.parse(xhr.responseText || '{}')
        if (xhr.status >= 200 && xhr.status < 300) {
          alProgreso(100)
          resolve(datos)
        } else {
          reject(new Error(datos?.error?.message || 'Cloudinary rechazó la subida.'))
        }
      } catch {
        reject(new Error('Respuesta inesperada de Cloudinary.'))
      }
    }
    xhr.onerror = () => reject(new Error('Error de red al subir la foto.'))
    xhr.send(formData)
  })
}

async function subirFoto() {
  if (!archivoSeleccionado.value || !codigoDestino.value || subiendo.value) return

  subiendo.value = true
  progreso.value = 0
  errorSubida.value = ''

  try {
    const preparada = await prepararImagenParaSubida(archivoSeleccionado.value)

    const respuestaFirma = await fetch('/api/firma-subida', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Clave-Subida': claveGuardada.value,
      },
      body: JSON.stringify({ codigo: codigoDestino.value }),
    })

    if (respuestaFirma.status === 401) {
      borrarClaveGuardada()
      claveGuardada.value = ''
      errorClave.value = 'Clave incorrecta. Vuelve a ingresarla.'
      return
    }

    const firma = await respuestaFirma.json().catch(() => ({}))
    if (!respuestaFirma.ok) {
      throw new Error(firma.error || 'No se pudo autorizar la subida.')
    }

    const formData = new FormData()
    formData.append('file', preparada.archivo)
    formData.append('api_key', firma.apiKey)
    formData.append('timestamp', String(firma.timestamp))
    formData.append('signature', firma.signature)
    for (const [clave, valor] of Object.entries(firma.params ?? {})) {
      formData.append(clave, String(valor))
    }

    const urlSubida = `https://api.cloudinary.com/v1_1/${encodeURIComponent(firma.cloudName)}/image/upload`
    const respuestaCloudinary = await subirConXhr(urlSubida, formData, (pct) => {
      progreso.value = pct
    })

    const version = respuestaCloudinary.version ?? Date.now()
    const baseImagen = imgUrl(codigoDestino.value, 800)
    const urlConVersion = `${baseImagen}?v=${encodeURIComponent(String(version))}`

    resultadoSubida.value = {
      codigo: codigoDestino.value,
      nombreProducto: productoSeleccionado.value?.nombre ?? codigoDestino.value,
      urlImagen: urlConVersion,
    }
  } catch (err) {
    errorSubida.value = err?.message || 'No se pudo subir la foto. Intenta de nuevo.'
  } finally {
    subiendo.value = false
  }
}

function reiniciarFlujo() {
  productoSeleccionado.value = null
  codigoDestino.value = ''
  busquedaProducto.value = ''
  limpiarArchivo()
  progreso.value = 0
  errorSubida.value = ''
  resultadoSubida.value = null
}

onBeforeUnmount(() => {
  revocarVistaPrevia()
})
</script>

<template>
  <div class="min-h-dvh bg-lila text-ciruela">
    <!-- Encabezado compacto -->
    <header class="sticky top-0 z-20 border-b border-malva/30 bg-lila/95 backdrop-blur-sm">
      <div class="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-3">
        <h1 class="font-titulo text-xl font-bold tracking-tight text-ciruela">
          Subir fotos
        </h1>
        <div class="flex items-center gap-2">
          <RouterLink
            to="/"
            class="inline-flex min-h-10 items-center rounded-control border border-malva bg-superficie px-3 py-1.5 text-xs font-semibold text-ciruela transition-colors hover:bg-lila-oscuro/40"
          >
            Catálogo
          </RouterLink>
          <button
            v-if="claveGuardada"
            type="button"
            data-testid="boton-salir"
            class="inline-flex min-h-10 cursor-pointer items-center rounded-control border border-ciruela px-3 py-1.5 text-xs font-semibold text-ciruela transition-colors hover:bg-ciruela hover:text-superficie"
            @click="salir"
          >
            Salir
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-xl px-4 py-5 pb-12">
      <!-- Paso 1: Pedir clave -->
      <section
        v-if="!claveGuardada"
        data-testid="paso-clave"
        class="rounded-tarjeta border border-malva/40 bg-superficie p-5 shadow-xs"
      >
        <h2 class="font-titulo text-lg font-bold text-ciruela">
          Acceso para vendedoras
        </h2>
        <p class="mt-1 text-sm text-ciruela">
          Ingresa la clave para subir o reemplazar fotos del catálogo.
        </p>

        <form class="mt-4 flex flex-col gap-3" @submit.prevent="enviarClave">
          <div>
            <label for="clave-subida" class="mb-1 block text-sm font-semibold text-ciruela">
              Clave de subida
            </label>
            <input
              id="clave-subida"
              v-model="claveInput"
              type="password"
              autocomplete="current-password"
              placeholder="Escribe la clave…"
              data-testid="input-clave"
              class="min-h-12 w-full rounded-control border border-malva bg-superficie px-3.5 py-2.5 text-base text-ciruela placeholder:text-malva"
            />
          </div>

          <p
            v-if="errorClave"
            role="alert"
            data-testid="error-clave"
            class="rounded-control border border-ciruela/40 bg-crema px-3 py-2 text-sm font-medium text-ciruela"
          >
            {{ errorClave }}
          </p>

          <button
            type="submit"
            data-testid="boton-continuar-clave"
            class="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-control bg-ciruela px-5 py-3 text-base font-semibold text-superficie transition-colors hover:bg-ciruela-oscuro"
          >
            Continuar
          </button>
        </form>
      </section>

      <!-- Paso 4: Resultado -->
      <section
        v-else-if="resultadoSubida"
        data-testid="paso-resultado"
        class="rounded-tarjeta border border-malva/40 bg-superficie p-5 text-center shadow-xs"
      >
        <div class="mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-control border border-malva/30 bg-superficie">
          <img
            :src="resultadoSubida.urlImagen"
            :alt="resultadoSubida.nombreProducto"
            width="800"
            height="800"
            data-testid="imagen-resultado"
            class="h-full w-full object-cover"
          />
        </div>

        <p class="mt-4 font-titulo text-xl font-bold text-ciruela">
          ¡Foto guardada!
        </p>
        <p class="mt-1 text-xs font-semibold text-malva">
          {{ resultadoSubida.codigo }}
        </p>
        <p class="mt-2 text-sm text-ciruela">
          Listo. Puede tardar unos minutos en verse en el catálogo.
        </p>

        <button
          type="button"
          data-testid="boton-subir-otra"
          class="mt-5 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-control bg-ciruela px-5 py-3 text-base font-semibold text-superficie transition-colors hover:bg-ciruela-oscuro"
          @click="reiniciarFlujo"
        >
          Subir otra
        </button>
      </section>

      <!-- Paso 2: Elegir producto -->
      <section
        v-else-if="!productoSeleccionado"
        data-testid="paso-elegir-producto"
        class="flex flex-col gap-4"
      >
        <div class="rounded-tarjeta border border-malva/40 bg-superficie p-4 shadow-xs">
          <label for="buscador-subir" class="mb-1.5 block text-sm font-semibold text-ciruela">
            1. Elige el producto
          </label>
          <input
            id="buscador-subir"
            v-model="busquedaProducto"
            type="search"
            placeholder="Buscar por código o nombre (ej. LAB-001)…"
            data-testid="input-buscar-producto"
            class="min-h-12 w-full rounded-control border border-malva bg-superficie px-3.5 py-2.5 text-base text-ciruela placeholder:text-malva"
          />
        </div>

        <div
          v-if="estadoCatalogo === 'cargando'"
          class="rounded-tarjeta border border-malva/40 bg-superficie p-6 text-center text-sm text-ciruela"
        >
          Cargando productos…
        </div>

        <div
          v-else-if="estadoCatalogo === 'error'"
          role="alert"
          class="rounded-tarjeta border border-malva/40 bg-superficie p-5 text-center shadow-xs"
        >
          <p class="text-sm text-ciruela">
            {{ errorCatalogo || 'No pudimos cargar la lista de productos.' }}
          </p>
          <button
            type="button"
            class="mt-3 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-control bg-ciruela px-5 py-2 text-sm font-semibold text-superficie hover:bg-ciruela-oscuro"
            @click="recargar"
          >
            Reintentar
          </button>
        </div>

        <p
          v-else-if="productosFiltrados.length === 0"
          class="rounded-tarjeta border border-malva/40 bg-superficie p-5 text-center text-sm text-ciruela"
        >
          No encontramos productos con esa búsqueda.
        </p>

        <ul v-else class="flex flex-col gap-2.5">
          <li v-for="producto in productosFiltrados" :key="producto.codigo">
            <button
              type="button"
              data-testid="item-producto-subir"
              :data-codigo="producto.codigo"
              class="flex w-full cursor-pointer items-center gap-3 rounded-tarjeta border border-malva/40 bg-superficie p-2.5 text-left shadow-xs transition-shadow hover:border-malva hover:shadow-sm"
              @click="seleccionarProducto(producto)"
            >
              <img
                :src="imgUrl(producto.codigo, 200)"
                :alt="producto.nombre"
                width="64"
                height="64"
                loading="lazy"
                class="h-16 w-16 shrink-0 rounded-control border border-malva/25 bg-superficie object-cover"
              />
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-1.5">
                  <span class="text-xs font-bold text-ciruela">{{ producto.codigo }}</span>
                  <span
                    v-if="!producto.activo"
                    data-testid="insignia-inactivo"
                    class="rounded-chip bg-agotado-fondo px-2 py-0.5 text-[11px] font-semibold text-agotado"
                  >
                    Inactivo
                  </span>
                </span>
                <span class="mt-0.5 block truncate text-sm font-semibold text-ciruela">
                  {{ producto.nombre }}
                </span>
                <span v-if="producto.marca" class="block truncate text-xs text-malva">
                  {{ producto.marca }}
                </span>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <!-- Paso 3: Elegir destino y foto -->
      <section
        v-else
        data-testid="paso-subir-foto"
        class="flex flex-col gap-4"
      >
        <!-- Producto elegido -->
        <div class="flex items-center gap-3 rounded-tarjeta border border-malva/40 bg-superficie p-3 shadow-xs">
          <img
            :src="imgUrl(productoSeleccionado.codigo, 200)"
            :alt="productoSeleccionado.nombre"
            width="56"
            height="56"
            class="h-14 w-14 shrink-0 rounded-control border border-malva/25 bg-superficie object-cover"
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-xs font-bold text-ciruela">{{ productoSeleccionado.codigo }}</span>
              <span
                v-if="!productoSeleccionado.activo"
                class="rounded-chip bg-agotado-fondo px-2 py-0.5 text-[11px] font-semibold text-agotado"
              >
                Inactivo
              </span>
            </div>
            <p class="truncate text-sm font-semibold text-ciruela">
              {{ productoSeleccionado.nombre }}
            </p>
          </div>
          <button
            type="button"
            data-testid="boton-cambiar-producto"
            class="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-control border border-malva px-3 py-1.5 text-xs font-semibold text-ciruela hover:bg-lila/40"
            @click="cambiarProducto"
          >
            Cambiar
          </button>
        </div>

        <!-- Elegir destino (Foto principal o tono con codigo_imagen) -->
        <div class="rounded-tarjeta border border-malva/40 bg-superficie p-4 shadow-xs">
          <p class="mb-2.5 text-sm font-semibold text-ciruela">
            2. ¿Qué foto vas a subir?
          </p>

          <div role="radiogroup" aria-label="Destino de la foto" class="flex flex-col gap-2">
            <button
              type="button"
              role="radio"
              data-testid="destino-principal"
              :aria-checked="codigoDestino === productoSeleccionado.codigo ? 'true' : 'false'"
              class="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-control border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors"
              :class="
                codigoDestino === productoSeleccionado.codigo
                  ? 'border-ciruela bg-ciruela text-superficie'
                  : 'border-malva bg-superficie text-ciruela hover:bg-lila/40'
              "
              @click="codigoDestino = productoSeleccionado.codigo"
            >
              <span>Foto principal</span>
              <span class="text-xs opacity-90">{{ productoSeleccionado.codigo }}</span>
            </button>

            <template v-for="(tono, idx) in destinosTonos" :key="`${tono.tono}-${idx}`">
              <button
                v-if="tono.codigoImagen"
                type="button"
                role="radio"
                data-testid="destino-tono"
                :data-codigo-destino="tono.codigoImagen"
                :aria-checked="codigoDestino === tono.codigoImagen ? 'true' : 'false'"
                class="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-control border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors"
                :class="
                  codigoDestino === tono.codigoImagen
                    ? 'border-ciruela bg-ciruela text-superficie'
                    : 'border-malva bg-superficie text-ciruela hover:bg-lila/40'
                "
                @click="codigoDestino = tono.codigoImagen"
              >
                <span class="flex min-w-0 items-center gap-2">
                  <span
                    v-if="tono.colorHex"
                    aria-hidden="true"
                    class="inline-block h-4 w-4 shrink-0 rounded-chip border border-malva/50"
                    :style="{ backgroundColor: tono.colorHex }"
                  />
                  <span class="truncate">Tono: {{ tono.tono }}</span>
                </span>
                <span class="shrink-0 text-xs opacity-90">{{ tono.codigoImagen }}</span>
              </button>

              <div
                v-else
                data-testid="sugerencia-codigo-tono"
                class="rounded-control border border-dashed border-agotado-borde bg-agotado-fondo/60 px-3.5 py-2.5 text-xs text-agotado"
              >
                <p class="font-semibold text-ciruela">
                  Tono: {{ tono.tono }} (sin código de imagen)
                </p>
                <p class="mt-0.5">
                  Agrega <code class="font-bold text-ciruela">{{ tono.sugerencia }}</code> en la columna
                  <code>codigo_imagen</code> de la hoja tonos.
                </p>
              </div>
            </template>
          </div>
        </div>

        <!-- Seleccionar o tomar foto -->
        <div class="rounded-tarjeta border border-malva/40 bg-superficie p-4 shadow-xs">
          <p class="mb-3 text-sm font-semibold text-ciruela">
            3. Toma o elige la foto
          </p>

          <input
            ref="inputCamaraRef"
            type="file"
            accept="image/*"
            capture="environment"
            data-testid="input-camara"
            class="sr-only"
            @change="alElegirArchivo"
          />
          <input
            ref="inputGaleriaRef"
            type="file"
            accept="image/*"
            data-testid="input-galeria"
            class="sr-only"
            @change="alElegirArchivo"
          />

          <div class="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="boton-tomar-foto"
              class="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-control bg-ciruela px-3 py-2.5 text-sm font-semibold text-superficie transition-colors hover:bg-ciruela-oscuro"
              @click="inputCamaraRef?.click()"
            >
              Tomar foto
            </button>
            <button
              type="button"
              data-testid="boton-elegir-galeria"
              class="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-malva bg-superficie px-3 py-2.5 text-sm font-semibold text-ciruela transition-colors hover:bg-lila/40"
              @click="inputGaleriaRef?.click()"
            >
              Elegir de la galería
            </button>
          </div>

          <!-- Vista previa antes de subir -->
          <div v-if="archivoSeleccionado" data-testid="vista-previa-foto" class="mt-4">
            <div class="mx-auto aspect-square w-full max-w-xs overflow-hidden rounded-control border border-malva/30 bg-superficie">
              <img
                v-if="urlVistaPrevia"
                :src="urlVistaPrevia"
                alt="Vista previa de la foto elegida"
                class="h-full w-full object-cover"
              />
            </div>
            <p class="mt-2 text-center text-xs text-malva">
              {{ archivoSeleccionado.name }} · {{ formatearTamano(archivoSeleccionado.size) }}
            </p>
          </div>

          <!-- Barra de progreso -->
          <div v-if="subiendo" class="mt-4">
            <div class="mb-1 flex justify-between text-xs font-semibold text-ciruela">
              <span>Subiendo foto…</span>
              <span>{{ progreso }} %</span>
            </div>
            <div
              role="progressbar"
              :aria-valuenow="progreso"
              aria-valuemin="0"
              aria-valuemax="100"
              data-testid="barra-progreso"
              class="h-2.5 w-full overflow-hidden rounded-chip bg-lila"
            >
              <div
                class="h-full rounded-chip bg-ciruela transition-all duration-150"
                :style="{ width: `${progreso}%` }"
              />
            </div>
          </div>

          <p
            v-if="errorSubida"
            role="alert"
            data-testid="error-subida"
            class="mt-3 rounded-control border border-ciruela/40 bg-crema px-3 py-2 text-sm font-medium text-ciruela"
          >
            {{ errorSubida }}
          </p>

          <button
            v-if="archivoSeleccionado"
            type="button"
            :disabled="subiendo"
            data-testid="boton-subir-foto"
            class="mt-4 inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-control bg-ciruela px-5 py-3 text-base font-semibold text-superficie transition-colors hover:bg-ciruela-oscuro disabled:cursor-not-allowed disabled:bg-agotado-fondo disabled:text-agotado"
            @click="subirFoto"
          >
            {{ subiendo ? 'Subiendo…' : `Subir foto (${codigoDestino})` }}
          </button>
        </div>
      </section>
    </main>
  </div>
</template>
