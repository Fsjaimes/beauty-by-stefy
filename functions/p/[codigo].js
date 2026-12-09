import Papa from 'papaparse'
import {
  esSi,
  formatearPrecio,
  limpiarTexto,
  normalizar,
  parsearPrecio,
} from '../../src/utils/formato.js'

const TTL_CACHE_SEGUNDOS = 300
const TIMEOUT_CSV_MS = 5000
const MAX_DESCRIPCION = 150

export function escaparAtributo(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function recortarDescripcion(texto, maximo = MAX_DESCRIPCION) {
  const limpio = limpiarTexto(texto)
  if (limpio.length <= maximo) return limpio
  return `${limpio.slice(0, maximo - 1).trimEnd()}…`
}

export function construirUrlImagenOg(cloudName, codigo, origen) {
  const cloudLimpio = limpiarTexto(cloudName)
  const codigoLimpio = limpiarTexto(codigo)
  if (!cloudLimpio || !codigoLimpio) {
    return `${origen}/logo.png`
  }
  return `https://res.cloudinary.com/${encodeURIComponent(cloudLimpio)}/image/upload/w_1200,h_630,c_pad,b_white,f_jpg,q_auto,d_catalogo:placeholder.png/catalogo/${encodeURIComponent(codigoLimpio)}`
}

export function construirMetaProducto(producto, { origen = '', cloudName = '' } = {}) {
  const nombre = limpiarTexto(producto.nombre)
  const marca = limpiarTexto(producto.marca)
  const titulo = marca ? `${nombre} — ${marca}` : nombre

  const precioFormateado = formatearPrecio(
    typeof producto.precio === 'number' ? producto.precio : parsearPrecio(producto.precio),
  )
  const descRecortada = recortarDescripcion(producto.descripcion, MAX_DESCRIPCION)
  const descripcion = descRecortada
    ? `${precioFormateado} · ${descRecortada}`
    : precioFormateado

  const codigo = limpiarTexto(producto.codigo)
  const url = `${origen}/p/${encodeURIComponent(codigo)}`
  const imagen = construirUrlImagenOg(cloudName, codigo, origen)

  const metas = [
    { attr: 'name', key: 'description', content: descripcion },
    { attr: 'property', key: 'og:type', content: 'product' },
    { attr: 'property', key: 'og:title', content: titulo },
    { attr: 'property', key: 'og:description', content: descripcion },
    { attr: 'property', key: 'og:url', content: url },
    { attr: 'property', key: 'og:image', content: imagen },
    { attr: 'property', key: 'og:image:width', content: '1200' },
    { attr: 'property', key: 'og:image:height', content: '630' },
    { attr: 'property', key: 'og:image:alt', content: nombre },
    { attr: 'name', key: 'twitter:card', content: 'summary_large_image' },
    { attr: 'name', key: 'twitter:title', content: titulo },
    { attr: 'name', key: 'twitter:description', content: descripcion },
    { attr: 'name', key: 'twitter:image', content: imagen },
  ]

  return { title: titulo, metas }
}

export function renderizarMetaTags(metas) {
  return metas
    .map(
      ({ attr, key, content }) =>
        `<meta ${attr}="${escaparAtributo(key)}" content="${escaparAtributo(content)}" />`,
    )
    .join('\n    ')
}

export function buscarProductoActivoEnCsv(textoCsv, codigoBuscado) {
  const codigoNorm = normalizar(codigoBuscado)
  if (!codigoNorm || !textoCsv) return null

  const resultado = Papa.parse(textoCsv, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (encabezado) => normalizar(encabezado),
  })
  const filas = Array.isArray(resultado.data) ? resultado.data : []

  for (const fila of filas) {
    const codigo = limpiarTexto(fila.codigo)
    if (!codigo || normalizar(codigo) !== codigoNorm) continue
    if (!esSi(fila.activo)) return null

    return {
      codigo,
      nombre: limpiarTexto(fila.nombre),
      marca: limpiarTexto(fila.marca),
      precio: parsearPrecio(fila.precio),
      descripcion: limpiarTexto(fila.descripcion),
    }
  }

  return null
}

async function obtenerCsvProductos(csvUrlCruda, request, env, waitUntil) {
  const urlLimpia = limpiarTexto(csvUrlCruda)
  if (!urlLimpia) return null

  // Ruta local relativa (desarrollo con wrangler pages dev y mocks)
  if (urlLimpia.startsWith('/')) {
    if (!env.ASSETS?.fetch) return null
    const res = await env.ASSETS.fetch(new URL(urlLimpia, request.url))
    if (!res.ok) return null
    return await res.text()
  }

  // URL absoluta (Google Sheets publicado): usar Cache API por 5 minutos
  let cache = null
  let cacheKey = null
  try {
    if (typeof caches !== 'undefined' && caches.default) {
      cache = caches.default
      cacheKey = new Request(urlLimpia, { method: 'GET' })
      const enCache = await cache.match(cacheKey)
      if (enCache) {
        return await enCache.text()
      }
    }
  } catch {
    cache = null
  }

  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_CSV_MS)
  try {
    const respuesta = await fetch(urlLimpia, {
      signal: controlador.signal,
      cf: { cacheTtl: TTL_CACHE_SEGUNDOS, cacheEverything: true },
    })
    if (!respuesta.ok) return null

    const texto = await respuesta.text()
    if (cache && cacheKey) {
      const paraCache = new Response(texto, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Cache-Control': `public, max-age=${TTL_CACHE_SEGUNDOS}`,
        },
      })
      const guardar = cache.put(cacheKey, paraCache).catch(() => {})
      if (typeof waitUntil === 'function') {
        waitUntil(guardar)
      }
    }
    return texto
  } finally {
    clearTimeout(temporizador)
  }
}

export async function onRequest(context) {
  const { request, env = {}, params = {}, waitUntil } = context

  const respuestaBase = await env.ASSETS.fetch(new URL('/', request.url))
  const codigo = typeof params.codigo === 'string' ? params.codigo : ''

  if (!codigo || !respuestaBase.ok) {
    return respuestaBase
  }

  try {
    const csvUrl = env.VITE_CSV_PRODUCTOS || env.CSV_PRODUCTOS || ''
    const textoCsv = await obtenerCsvProductos(csvUrl, request, env, waitUntil)
    if (!textoCsv) {
      return respuestaBase
    }

    const producto = buscarProductoActivoEnCsv(textoCsv, codigo)
    if (!producto) {
      return respuestaBase
    }

    const origen = new URL(request.url).origin
    const cloudName = env.VITE_CLOUDINARY_CLOUD || env.CLOUDINARY_CLOUD_NAME || ''
    const { title, metas } = construirMetaProducto(producto, { origen, cloudName })
    const htmlMetas = `\n    ${renderizarMetaTags(metas)}\n  `

    if (typeof HTMLRewriter === 'undefined') {
      return respuestaBase
    }

    const reescritor = new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(title)
        },
      })
      .on(
        'meta[name="description"], meta[property="og:type"], meta[property="og:title"], meta[property="og:description"], meta[property="og:url"], meta[property="og:image"], meta[property="og:image:width"], meta[property="og:image:height"], meta[property="og:image:alt"], meta[name="twitter:card"], meta[name="twitter:title"], meta[name="twitter:description"], meta[name="twitter:image"]',
        {
          element(el) {
            el.remove()
          },
        },
      )
      .on('head', {
        element(el) {
          el.append(htmlMetas, { html: true })
        },
      })

    return reescritor.transform(respuestaBase)
  } catch {
    return respuestaBase
  }
}
