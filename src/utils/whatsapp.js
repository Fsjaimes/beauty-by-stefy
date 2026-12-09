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

export const MAX_LINEAS_PEDIDO = 30

export function enlacePedidoWhatsApp({
  numero,
  nombreVendedora,
  lineas = [],
} = {}) {
  const numeroLimpio = String(numero ?? '').replace(/\D/g, '')
  if (!numeroLimpio) {
    return null
  }
  if (!Array.isArray(lineas) || lineas.length === 0 || lineas.length > MAX_LINEAS_PEDIDO) {
    return null
  }

  const vendedora = limpiarTexto(nombreVendedora)
  const saludo = vendedora
    ? `Hola ${vendedora}, quiero pedir estos productos:`
    : 'Hola, quiero pedir estos productos:'

  const textoLineas = [saludo]
  let totalAproximado = 0
  let tieneConPrecio = false
  let tieneSinPrecio = false
  const codigos = []
  const codigosVistos = new Set()

  lineas.forEach((item, indice) => {
    const prod = item?.producto && typeof item.producto === 'object' ? item.producto : item
    const codigo = limpiarTexto(item?.codigo ?? prod?.codigo)
    const nombre = limpiarTexto(item?.nombre ?? prod?.nombre)
    const marca = limpiarTexto(item?.marca ?? prod?.marca)
    const tono = limpiarTexto(
      item?.tono !== null && typeof item?.tono === 'object' ? item.tono.tono : item?.tono,
    )
    const cantidadCruda = Number(item?.cantidad)
    const cantidad = Number.isFinite(cantidadCruda) && cantidadCruda >= 1 ? Math.round(cantidadCruda) : 1

    const precioCrudo = item?.precio !== undefined ? item.precio : prod?.precio
    const tienePrecio = typeof precioCrudo === 'number' && Number.isFinite(precioCrudo) && precioCrudo > 0

    let textoPrecio
    if (tienePrecio) {
      const subtotal = precioCrudo * cantidad
      totalAproximado += subtotal
      tieneConPrecio = true
      textoPrecio = formatearPrecio(subtotal)
    } else {
      tieneSinPrecio = true
      textoPrecio = formatearPrecio(null)
    }

    const titulo = marca ? `${nombre} (${marca})` : nombre
    const partes = [`${indice + 1}. ${titulo}`]
    if (tono) {
      partes.push(`Tono: ${tono}`)
    }
    partes.push(`x${cantidad}`)
    partes.push(textoPrecio)
    textoLineas.push(partes.join(' · '))

    if (codigo && !codigosVistos.has(codigo.toUpperCase())) {
      codigosVistos.add(codigo.toUpperCase())
      codigos.push(codigo)
    }
  })

  if (tieneConPrecio && tieneSinPrecio) {
    textoLineas.push(
      `Total aproximado: ${formatearPrecio(totalAproximado)} (+ productos con precio por consultar)`,
    )
  } else if (tieneConPrecio) {
    textoLineas.push(`Total aproximado: ${formatearPrecio(totalAproximado)}`)
  } else {
    textoLineas.push(`Total aproximado: ${formatearPrecio(null)}`)
  }

  if (codigos.length > 0) {
    textoLineas.push(`Códigos: ${codigos.join(', ')}`)
  }

  const mensaje = textoLineas.join('\n')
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
