import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buscarProductoActivoEnCsv,
  construirMetaProducto,
  escaparAtributo,
  onRequest,
  renderizarMetaTags,
} from '../../functions/p/[codigo].js'

const CSV_EJEMPLO = readFileSync(
  resolve(process.cwd(), 'docs/datos-ejemplo/productos.csv'),
  'utf8',
)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('construirMetaProducto y renderizarMetaTags', () => {
  it('construye los meta tags OG y Twitter con imagen Cloudinary 1200x630 f_jpg (sin f_auto)', () => {
    const producto = {
      codigo: 'LAB-001',
      nombre: 'Labial mate larga duración',
      marca: 'Vogue',
      precio: 25000,
      descripcion: 'Acabado mate, hasta 12 h de duración. No reseca los labios.',
    }

    const { title, metas } = construirMetaProducto(producto, {
      origen: 'https://beautybystefy.pages.dev',
      cloudName: 'beauty-stefy',
    })

    expect(title).toBe('Labial mate larga duración — Vogue')

    const porClave = Object.fromEntries(metas.map((m) => [m.key, m.content]))
    expect(porClave['og:type']).toBe('product')
    expect(porClave['og:title']).toBe('Labial mate larga duración — Vogue')
    expect(porClave['og:url']).toBe('https://beautybystefy.pages.dev/p/LAB-001')
    expect(porClave.description).toMatch(
      /^\$\s?25\.000 · Acabado mate, hasta 12 h de duración\. No reseca los labios\.$/,
    )
    expect(porClave['og:description']).toBe(porClave.description)
    expect(porClave['og:image']).toBe(
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_1200,h_630,c_pad,b_white,f_jpg,q_auto,d_catalogo:placeholder.png/catalogo/LAB-001',
    )
    expect(porClave['og:image']).not.toContain('f_auto')
    expect(porClave['og:image:width']).toBe('1200')
    expect(porClave['og:image:height']).toBe('630')
    expect(porClave['og:image:alt']).toBe('Labial mate larga duración')
    expect(porClave['twitter:card']).toBe('summary_large_image')
  })

  it('recorta descripciones mayores a 150 caracteres, omite separador si está vacía y usa logo.png sin cloudName', () => {
    const descripcionLarga = 'A'.repeat(200)
    const { metas } = construirMetaProducto(
      {
        codigo: 'SOM-001',
        nombre: 'Paleta de sombras «Atardecer»',
        marca: 'Samy',
        precio: null,
        descripcion: descripcionLarga,
      },
      { origen: 'http://localhost:8788', cloudName: '' },
    )
    const porClave = Object.fromEntries(metas.map((m) => [m.key, m.content]))
    const parteDesc = porClave.description.split(' · ')[1]
    expect(parteDesc.length).toBeLessThanOrEqual(150)
    expect(parteDesc.endsWith('…')).toBe(true)
    expect(porClave.description.startsWith('Consultar precio · ')).toBe(true)
    expect(porClave['og:image']).toBe('http://localhost:8788/logo.png')

    const sinDesc = construirMetaProducto(
      { codigo: 'TON-001', nombre: 'Tónico de rosas', marca: 'Dream On', precio: 22000, descripcion: '' },
      { origen: 'http://localhost:8788', cloudName: 'demo' },
    )
    const descTon = sinDesc.metas.find((m) => m.key === 'description').content
    expect(descTon).toMatch(/^\$\s?22\.000$/)
    expect(descTon).not.toContain('·')
  })

  it('escapa comillas dobles, <, >, apóstrofos y & al renderizar atributos HTML', () => {
    expect(escaparAtributo('Labial "Mate" <script>&\'test\'')).toBe(
      'Labial &quot;Mate&quot; &lt;script&gt;&amp;&#39;test&#39;',
    )

    const { metas } = construirMetaProducto(
      {
        codigo: 'TST-001',
        nombre: 'Base "Ultra" <24h>',
        marca: 'A&B',
        precio: 30000,
        descripcion: 'Cobertura "total" <sin> grasa & brillo',
      },
      { origen: 'https://ejemplo.pages.dev', cloudName: 'demo' },
    )
    const html = renderizarMetaTags(metas)
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<24h>')
    expect(html).toContain('Base &quot;Ultra&quot; &lt;24h&gt; — A&amp;B')
    expect(html).toContain('&quot;total&quot; &lt;sin&gt; grasa &amp; brillo')
  })
})

describe('buscarProductoActivoEnCsv', () => {
  it('encuentra productos activos tolerando comillas/comas, mayúsculas y decimales, y descarta inactivos o inexistentes', () => {
    const lab001 = buscarProductoActivoEnCsv(CSV_EJEMPLO, 'lab-001')
    expect(lab001).toEqual({
      codigo: 'LAB-001',
      nombre: 'Labial mate larga duración',
      marca: 'Vogue',
      precio: 25000,
      descripcion: 'Acabado mate, hasta 12 h de duración. No reseca los labios.',
    })

    expect(buscarProductoActivoEnCsv(CSV_EJEMPLO, 'POL-001')?.precio).toBe(29900)
    expect(buscarProductoActivoEnCsv(CSV_EJEMPLO, 'LAB-003')?.precio).toBe(22000)
    expect(buscarProductoActivoEnCsv(CSV_EJEMPLO, 'BAS-002')).toBeNull() // activo = NO
    expect(buscarProductoActivoEnCsv(CSV_EJEMPLO, 'NOEXISTE')).toBeNull()
  })
})

describe('onRequest (/p/[codigo])', () => {
  it('devuelve index.html sin cambios ante producto inexistente, inactivo o fallo de CSV', async () => {
    const htmlBase = '<!doctype html><html><head><title>Beauty by Stefy</title><meta property="og:title" content="Beauty by Stefy — Catálogo de maquillaje" /></head><body></body></html>'
    const assetsFetch = vi.fn((url) => {
      if (new URL(url).pathname === '/mock/productos.csv') {
        return Promise.resolve(new Response(CSV_EJEMPLO, { status: 200 }))
      }
      return Promise.resolve(
        new Response(htmlBase, { status: 200, headers: { 'Content-Type': 'text/html' } }),
      )
    })

    // Inexistente
    const resNoExiste = await onRequest({
      request: new Request('http://localhost:8788/p/NOEXISTE'),
      params: { codigo: 'NOEXISTE' },
      env: { ASSETS: { fetch: assetsFetch }, VITE_CSV_PRODUCTOS: '/mock/productos.csv' },
    })
    expect(resNoExiste.status).toBe(200)
    expect(await resNoExiste.text()).toBe(htmlBase)

    // Inactivo (BAS-002)
    const resInactivo = await onRequest({
      request: new Request('http://localhost:8788/p/BAS-002'),
      params: { codigo: 'BAS-002' },
      env: { ASSETS: { fetch: assetsFetch }, VITE_CSV_PRODUCTOS: '/mock/productos.csv' },
    })
    expect(resInactivo.status).toBe(200)
    expect(await resInactivo.text()).toBe(htmlBase)

    // CSV caído
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('Red caída'))))
    const resCaido = await onRequest({
      request: new Request('http://localhost:8788/p/LAB-001'),
      params: { codigo: 'LAB-001' },
      env: { ASSETS: { fetch: assetsFetch }, VITE_CSV_PRODUCTOS: 'https://sheets.ejemplo/productos.csv' },
    })
    expect(resCaido.status).toBe(200)
    expect(await resCaido.text()).toBe(htmlBase)
  })
})
