import { formatearPrecio, limpiarTexto } from './formato.js'

export function enlaceWhatsApp({
  numero,
  nombreVendedora,
  producto,
  tono,
  precio,
  urlProducto,
} = {}) {
  const numeroLimpio = String(numero ?? '').replace(/\D/g, '')
  if (!numeroLimpio) {
    return null
  }

  const vendedora = limpiarTexto(nombreVendedora)
  const saludo = vendedora
    ? `Hola ${vendedora}, me interesa este producto:`
    : 'Hola, me interesa este producto:'

  const esObjetoProducto = producto !== null && typeof producto === 'object'
  const nombreProducto = limpiarTexto(esObjetoProducto ? producto.nombre : producto)
  const marcaProducto = limpiarTexto(esObjetoProducto ? producto.marca : '')
  const lineaProducto = marcaProducto
    ? `• ${nombreProducto} (${marcaProducto})`
    : `• ${nombreProducto}`

  const tonoLimpio = limpiarTexto(
    tono !== null && typeof tono === 'object' ? tono.tono : tono,
  )

  const valorPrecio =
    precio !== undefined
      ? precio
      : esObjetoProducto
        ? producto.precio
        : null
  const precioTexto =
    typeof valorPrecio === 'string'
      ? limpiarTexto(valorPrecio) || formatearPrecio(null)
      : formatearPrecio(valorPrecio)

  const urlLimpia = limpiarTexto(urlProducto)

  const lineas = [saludo, lineaProducto]
  if (tonoLimpio) {
    lineas.push(`• Tono: ${tonoLimpio}`)
  }
  lineas.push(`• Precio: ${precioTexto}`)
  if (urlLimpia) {
    lineas.push(urlLimpia)
  }

  const mensaje = lineas.join('\n')
  return `https://wa.me/${numeroLimpio}?text=${encodeURIComponent(mensaje)}`
}

export function enlaceWhatsAppGeneral({ numero, nombreVendedora } = {}) {
  const numeroLimpio = String(numero ?? '').replace(/\D/g, '')
  if (!numeroLimpio) {
    return null
  }
  const vendedora = limpiarTexto(nombreVendedora)
  const mensaje = vendedora
    ? `Hola ${vendedora}, vi el catálogo y tengo una pregunta.`
    : 'Hola, vi el catálogo y tengo una pregunta.'
  return `https://wa.me/${numeroLimpio}?text=${encodeURIComponent(mensaje)}`
}
