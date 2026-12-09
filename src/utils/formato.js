const formateadorCOP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

export function limpiarTexto(v) {
  return String(v ?? '').trim().replace(/\s+/g, ' ')
}

export function limpiarMultilinea(v) {
  return String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((linea) => linea.trim().replace(/[ \t]+/g, ' '))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function normalizar(v) {
  return limpiarTexto(v)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function aSlug(v) {
  return normalizar(v)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function esSi(v) {
  return normalizar(v) === 'si'
}

export function parsearPrecio(v) {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return null
    const redondeado = Math.round(v)
    return redondeado > 0 ? redondeado : null
  }

  const texto = limpiarTexto(v)
  if (!texto) return null

  const sinMoneda = texto.replace(/(?<![\p{L}])cop(?![\p{L}])/giu, '')
  if (/[-−\p{L}]/u.test(sinMoneda)) return null

  const sinSimbolo = sinMoneda.replace(/\$/g, '').trim()
  const sinDecimales = sinSimbolo.replace(/[.,]\d{1,2}$/, '')
  const digitos = sinDecimales.replace(/\D/g, '')
  if (!digitos) return null

  const numero = Number(digitos)
  return Number.isFinite(numero) && numero > 0 ? numero : null
}

export function formatearPrecio(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    return 'Consultar precio'
  }
  return formateadorCOP.format(n)
}

export function normalizarHex(v) {
  const limpio = limpiarTexto(v).replace(/^#/, '')
  if (/^[0-9a-fA-F]{6}$/.test(limpio)) {
    return `#${limpio.toUpperCase()}`
  }
  if (/^[0-9a-fA-F]{3}$/.test(limpio)) {
    const [r, g, b] = limpio.toUpperCase()
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return null
}

function empiezaConMayuscula(texto) {
  return /^\p{Lu}/u.test(texto)
}

function contarDiacriticos(texto) {
  return (texto.normalize('NFD').match(/[\u0300-\u036f]/g) ?? []).length
}

function esMejorEtiqueta(candidata, cantidadCandidata, actual, cantidadActual) {
  if (!actual) return true
  if (cantidadCandidata !== cantidadActual) {
    return cantidadCandidata > cantidadActual
  }
  const candMayus = empiezaConMayuscula(candidata)
  const actMayus = empiezaConMayuscula(actual)
  if (candMayus !== actMayus) {
    return candMayus
  }
  const candTildes = contarDiacriticos(candidata)
  const actTildes = contarDiacriticos(actual)
  if (candTildes !== actTildes) {
    return candTildes > actTildes
  }
  return false
}

export function etiquetaCanonica(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return ''

  const conteo = new Map()
  for (const valor of valores) {
    const limpio = limpiarTexto(valor)
    if (!limpio) continue
    conteo.set(limpio, (conteo.get(limpio) ?? 0) + 1)
  }

  let mejor = ''
  let maximo = 0
  for (const [etiqueta, cantidad] of conteo.entries()) {
    if (esMejorEtiqueta(etiqueta, cantidad, mejor, maximo)) {
      mejor = etiqueta
      maximo = cantidad
    }
  }

  return mejor
}

export function normalizarPresentacion(v) {
  const limpio = limpiarTexto(v)
  if (!limpio) return ''

  const coincidencia = limpio.match(/^(\d+(?:[.,]\d+)?)\s*(ml|gr|g|oz|kg|l)$/i)
  if (!coincidencia) return limpio

  const cantidad = coincidencia[1]
  const unidadCruda = coincidencia[2].toLowerCase()
  const unidad = unidadCruda === 'gr' ? 'g' : unidadCruda
  return `${cantidad} ${unidad}`
}
