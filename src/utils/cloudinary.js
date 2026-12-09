import { limpiarTexto } from './formato.js'

const PLACEHOLDER_LOCAL = '/placeholder.svg'

function obtenerCloud() {
  return limpiarTexto(import.meta.env.VITE_CLOUDINARY_CLOUD)
}

export function imgUrl(codigo, ancho = 400) {
  const cloud = obtenerCloud()
  const codigoLimpio = limpiarTexto(codigo)
  if (!cloud || !codigoLimpio) {
    return PLACEHOLDER_LOCAL
  }
  const cloudCodificado = encodeURIComponent(cloud)
  const codigoCodificado = encodeURIComponent(codigoLimpio)
  return `https://res.cloudinary.com/${cloudCodificado}/image/upload/w_${ancho},h_${ancho},c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/${codigoCodificado}`
}

export function imgSrcset(codigo, anchos = [200, 400, 800]) {
  const cloud = obtenerCloud()
  const codigoLimpio = limpiarTexto(codigo)
  if (!cloud || !codigoLimpio) {
    return PLACEHOLDER_LOCAL
  }
  return anchos
    .map((ancho) => `${imgUrl(codigoLimpio, ancho)} ${ancho}w`)
    .join(', ')
}
