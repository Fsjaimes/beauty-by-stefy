const REGEX_CODIGO = /^[A-Z0-9][A-Z0-9-]{1,40}$/
const FORMATOS_PERMITIDOS = 'jpg,jpeg,png,webp,heic,heif'
const TRANSFORMACION_ENTRANTE = 'c_limit,w_2000,h_2000'
const CARPETA_CATALOGO = 'catalogo'

function respuestaJson(datos, status = 200, headersExtra = {}) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headersExtra,
    },
  })
}

export function validarCodigo(codigo) {
  if (typeof codigo !== 'string') return null
  const limpio = codigo.trim().toUpperCase()
  return REGEX_CODIGO.test(limpio) ? limpio : null
}

export async function compararEnTiempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false
  }
  const codificador = new TextEncoder()
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', codificador.encode(a)),
    crypto.subtle.digest('SHA-256', codificador.encode(b)),
  ])
  const bytesA = new Uint8Array(hashA)
  const bytesB = new Uint8Array(hashB)
  let diferencia = 0
  for (let i = 0; i < bytesA.length; i++) {
    diferencia |= bytesA[i] ^ bytesB[i]
  }
  return diferencia === 0
}

export function construirParametrosFirma(codigoValidado) {
  return {
    allowed_formats: FORMATOS_PERMITIDOS,
    asset_folder: CARPETA_CATALOGO,
    invalidate: 'true',
    overwrite: 'true',
    public_id: `${CARPETA_CATALOGO}/${codigoValidado}`,
    transformation: TRANSFORMACION_ENTRANTE,
  }
}

export async function generarFirmaCloudinary(parametros, apiSecret) {
  const cadenaOrdenada = Object.keys(parametros)
    .filter((clave) => parametros[clave] !== undefined && parametros[clave] !== null && parametros[clave] !== '')
    .sort()
    .map((clave) => `${clave}=${parametros[clave]}`)
    .join('&')

  const datos = new TextEncoder().encode(`${cadenaOrdenada}${apiSecret}`)
  const buffer = await crypto.subtle.digest('SHA-1', datos)
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

export async function onRequest(context) {
  const { request, env = {} } = context

  if (request.method !== 'POST') {
    return respuestaJson(
      { error: 'Método no permitido' },
      405,
      { Allow: 'POST' },
    )
  }

  try {
    const claveEsperada = env.CLAVE_SUBIDA
    const apiKey = env.CLOUDINARY_API_KEY
    const apiSecret = env.CLOUDINARY_API_SECRET
    const cloudName = env.VITE_CLOUDINARY_CLOUD || env.CLOUDINARY_CLOUD_NAME

    if (!claveEsperada || !apiKey || !apiSecret || !cloudName) {
      return respuestaJson({ error: 'Servicio de subida no configurado.' }, 500)
    }

    const claveRecibida = request.headers.get('X-Clave-Subida') ?? ''
    const claveValida = await compararEnTiempoConstante(claveRecibida, claveEsperada)
    if (!claveValida) {
      return respuestaJson({ error: 'Clave incorrecta.' }, 401)
    }

    let cuerpo
    try {
      cuerpo = await request.json()
    } catch {
      return respuestaJson({ error: 'Cuerpo JSON inválido.' }, 400)
    }

    const codigoValidado = validarCodigo(cuerpo?.codigo)
    if (!codigoValidado) {
      return respuestaJson(
        { error: 'Código de producto inválido.' },
        400,
      )
    }

    const timestamp = Math.floor(Date.now() / 1000)
    const params = construirParametrosFirma(codigoValidado)
    const signature = await generarFirmaCloudinary(
      { ...params, timestamp },
      apiSecret,
    )

    return respuestaJson({
      cloudName,
      apiKey,
      timestamp,
      signature,
      params,
    })
  } catch {
    return respuestaJson({ error: 'Error interno al firmar la subida.' }, 500)
  }
}
