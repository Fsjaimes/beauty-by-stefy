export const LADO_MAXIMO_PX = 1600
export const CALIDAD_JPEG = 0.85
export const LIMITE_BYTES_CLOUDINARY = 10 * 1024 * 1024 // 10 MB en el plan gratuito de Cloudinary

function calcularDimensiones(ancho, alto, maximo = LADO_MAXIMO_PX) {
  if (ancho <= maximo && alto <= maximo) {
    return { ancho, alto }
  }
  const escala = maximo / Math.max(ancho, alto)
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  }
}

function decodificarConImagen(archivo, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      reject(new Error('Sin decodificador de imagen'))
      return
    }
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    let finalizado = false
    const limpiar = () => {
      if (finalizado) return false
      finalizado = true
      clearTimeout(temporizador)
      URL.revokeObjectURL(url)
      return true
    }
    const temporizador = setTimeout(() => {
      if (limpiar()) reject(new Error('Tiempo agotado al decodificar la imagen'))
    }, timeoutMs)
    img.onload = () => {
      if (limpiar()) {
        resolve({ fuente: img, ancho: img.naturalWidth, alto: img.naturalHeight, cerrar: () => {} })
      }
    }
    img.onerror = () => {
      if (limpiar()) reject(new Error('No se pudo decodificar la imagen'))
    }
    img.src = url
  })
}

async function decodificarImagen(archivo) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(archivo)
      return {
        fuente: bitmap,
        ancho: bitmap.width,
        alto: bitmap.height,
        cerrar: () => bitmap.close?.(),
      }
    } catch {
      // Fallback a Image()
    }
  }
  return decodificarConImagen(archivo)
}

function exportarCanvasJpeg(canvas, calidad) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('canvas.toBlob no disponible'))
      return
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo generar el JPEG'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      calidad,
    )
  })
}

export async function prepararImagenParaSubida(archivo) {
  if (!archivo) {
    throw new Error('Selecciona una foto antes de subir.')
  }

  try {
    if (typeof document === 'undefined') {
      throw new Error('Canvas no disponible')
    }
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext?.('2d')
    if (!ctx || typeof canvas.toBlob !== 'function') {
      throw new Error('Contexto 2D no disponible')
    }

    const decodificada = await decodificarImagen(archivo)
    try {
      const { ancho, alto } = calcularDimensiones(decodificada.ancho, decodificada.alto)
      canvas.width = ancho
      canvas.height = alto
      ctx.drawImage(decodificada.fuente, 0, 0, ancho, alto)
      const blob = await exportarCanvasJpeg(canvas, CALIDAD_JPEG)

      if (blob.size > LIMITE_BYTES_CLOUDINARY) {
        throw new Error(
          'La foto supera el límite de 10 MB de Cloudinary. Toma una foto más liviana o recórtala antes de subirla.',
        )
      }

      const nombreBase = (archivo.name || 'foto').replace(/\.[^.]+$/, '')
      const archivoOptimizado =
        typeof File !== 'undefined'
          ? new File([blob], `${nombreBase}.jpg`, { type: 'image/jpeg' })
          : blob

      return {
        archivo: archivoOptimizado,
        redimensionada: true,
        ancho,
        alto,
      }
    } finally {
      decodificada.cerrar()
    }
  } catch (err) {
    if (err?.message?.includes('límite de 10 MB')) {
      throw err
    }
    // El navegador no pudo decodificar la imagen (p. ej. HEIC): subir original si cumple el límite de 10 MB
    if (archivo.size > LIMITE_BYTES_CLOUDINARY) {
      throw new Error(
        'La foto supera el límite de 10 MB de Cloudinary. Toma una foto más liviana o recórtala antes de subirla.',
      )
    }
    return {
      archivo,
      redimensionada: false,
      ancho: null,
      alto: null,
    }
  }
}
