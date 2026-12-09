function escaparAtributo(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function resolverUrlAbsoluta(valor, origen) {
  if (typeof valor !== 'string' || !valor.trim()) return ''
  const limpio = valor.trim()
  if (/^https?:\/\//i.test(limpio)) return limpio
  if (limpio.startsWith('/')) return `${origen}${limpio}`
  return `${origen}/${limpio}`
}

export async function onRequest(context) {
  const { request, next } = context
  const url = new URL(request.url)

  const respuestaOriginal = await next()
  const tipoContenido = respuestaOriginal.headers.get('content-type') || ''

  // Cabeceras básicas de seguridad (también en respuestas de Functions, donde _headers no aplica)
  const headers = new Headers(respuestaOriginal.headers)
  if (!headers.has('X-Content-Type-Options')) {
    headers.set('X-Content-Type-Options', 'nosniff')
  }
  if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  }

  if (!tipoContenido.includes('text/html') || typeof HTMLRewriter === 'undefined') {
    return new Response(respuestaOriginal.body, {
      status: respuestaOriginal.status,
      statusText: respuestaOriginal.statusText,
      headers,
    })
  }

  if (!headers.has('Cache-Control')) {
    headers.set('Cache-Control', 'no-cache')
  }

  const origen = url.origin
  const urlCanonica = `${origen}${url.pathname}`
  let tieneOgUrl = false

  const respuestaBase = new Response(respuestaOriginal.body, {
    status: respuestaOriginal.status,
    statusText: respuestaOriginal.statusText,
    headers,
  })

  return new HTMLRewriter()
    .on('meta[property="og:image"]', {
      element(el) {
        const actual = el.getAttribute('content')
        if (actual && !/^https?:\/\//i.test(actual.trim())) {
          el.setAttribute('content', resolverUrlAbsoluta(actual, origen))
        }
      },
    })
    .on('meta[property="og:url"]', {
      element(el) {
        tieneOgUrl = true
        const actual = el.getAttribute('content')
        if (actual && !/^https?:\/\//i.test(actual.trim())) {
          el.setAttribute('content', resolverUrlAbsoluta(actual, origen))
        }
      },
    })
    .on('head', {
      element(el) {
        el.onEndTag((endTag) => {
          if (!tieneOgUrl) {
            endTag.before(
              `    <meta property="og:url" content="${escaparAtributo(urlCanonica)}" />\n  `,
              { html: true },
            )
          }
        })
      },
    })
    .transform(respuestaBase)
}
