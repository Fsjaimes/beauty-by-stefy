import { describe, expect, it, vi } from 'vitest'
import { onRequest, resolverUrlAbsoluta } from '../../functions/_middleware.js'

describe('_middleware', () => {
  it('resuelve rutas relativas con el origen de la petición y respeta URLs absolutas', () => {
    expect(resolverUrlAbsoluta('/logo.png', 'https://beautybystefy.pages.dev')).toBe(
      'https://beautybystefy.pages.dev/logo.png',
    )
    expect(resolverUrlAbsoluta('logo.png', 'https://beautybystefy.pages.dev')).toBe(
      'https://beautybystefy.pages.dev/logo.png',
    )
    expect(
      resolverUrlAbsoluta('https://res.cloudinary.com/demo/image/upload/x.jpg', 'https://beautybystefy.pages.dev'),
    ).toBe('https://res.cloudinary.com/demo/image/upload/x.jpg')
    expect(resolverUrlAbsoluta('', 'https://beautybystefy.pages.dev')).toBe('')
  })

  it('agrega cabeceras de seguridad a respuestas de Functions sin alterar su cuerpo', async () => {
    const nextApi = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    const resApi = await onRequest({
      request: new Request('https://beautybystefy.pages.dev/api/firma-subida', { method: 'POST' }),
      next: nextApi,
    })
    expect(resApi.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(resApi.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(await resApi.json()).toEqual({ ok: true })
  })
})
