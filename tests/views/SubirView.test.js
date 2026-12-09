import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { LIMITE_BYTES_CLOUDINARY, prepararImagenParaSubida } from '../../src/utils/imagen.js'

const DIR_EJEMPLOS = resolve(process.cwd(), 'public/mock')
const CSV_PRODUCTOS = readFileSync(resolve(DIR_EJEMPLOS, 'productos.csv'), 'utf8')
const CSV_TONOS = readFileSync(resolve(DIR_EJEMPLOS, 'tonos.csv'), 'utf8')
const CSV_CONFIG = readFileSync(resolve(DIR_EJEMPLOS, 'config.csv'), 'utf8')

function crearMockFetch({ respuestaFirma } = {}) {
  return vi.fn((url, init) => {
    if (url === '/mock/productos.csv') {
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(CSV_PRODUCTOS) })
    }
    if (url === '/mock/tonos.csv') {
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(CSV_TONOS) })
    }
    if (url === '/mock/config.csv') {
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(CSV_CONFIG) })
    }
    if (url === '/api/firma-subida') {
      return respuestaFirma(init)
    }
    return Promise.reject(new Error(`URL inesperada: ${url}`))
  })
}

async function montarSubir() {
  const { crearRouter } = await import('../../src/router.js')
  const { default: App } = await import('../../src/App.vue')
  const router = crearRouter(createMemoryHistory())
  await router.push('/subir')
  await router.isReady()
  const wrapper = mount(App, {
    global: { plugins: [router] },
  })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => {
  vi.resetModules()
  localStorage.clear()
  document.head.querySelector('meta[name="robots"]')?.remove()
  vi.stubEnv('VITE_CSV_PRODUCTOS', '/mock/productos.csv')
  vi.stubEnv('VITE_CSV_TONOS', '/mock/tonos.csv')
  vi.stubEnv('VITE_CSV_CONFIG', '/mock/config.csv')
  vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'beauty-stefy-demo')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.head.querySelector('meta[name="robots"]')?.remove()
})

describe('SubirView (/subir)', () => {
  it('inyecta <meta name="robots" content="noindex"> en /subir y lo quita al volver al catálogo', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { router, wrapper } = await montarSubir()

    const meta = document.head.querySelector('meta[name="robots"]')
    expect(meta?.getAttribute('content')).toBe('noindex')

    await router.push('/')
    await flushPromises()
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull()
    wrapper.unmount()
  })

  it('pide clave, muestra todos los productos (incluyendo inactivos como BAS-002) y sugiere LAB-001-03 para tonos sin codigo_imagen', async () => {
    vi.stubGlobal('fetch', crearMockFetch())
    const { wrapper } = await montarSubir()

    expect(wrapper.find('[data-testid="paso-clave"]').exists()).toBe(true)
    await wrapper.get('[data-testid="input-clave"]').setValue('mi-clave')
    await wrapper.get('[data-testid="paso-clave"] form').trigger('submit')
    await flushPromises()

    expect(localStorage.getItem('subir:clave')).toBe('mi-clave')

    // Todos los 10 productos (incluyendo inactivo BAS-002 marcado como Inactivo)
    expect(wrapper.findAll('[data-testid="item-producto-subir"]')).toHaveLength(10)
    const bas002 = wrapper.get('[data-testid="item-producto-subir"][data-codigo="BAS-002"]')
    expect(bas002.find('[data-testid="insignia-inactivo"]').text()).toBe('Inactivo')

    // Elegir LAB-001 -> muestra destinos y sugerencia LAB-001-03 para Vino
    await wrapper.get('[data-testid="item-producto-subir"][data-codigo="LAB-001"]').trigger('click')
    expect(wrapper.findAll('[data-testid="destino-tono"]')).toHaveLength(2)
    expect(wrapper.get('[data-testid="sugerencia-codigo-tono"]').text()).toContain('LAB-001-03')

    // Botón Salir borra la clave
    await wrapper.get('[data-testid="boton-salir"]').trigger('click')
    expect(localStorage.getItem('subir:clave')).toBeNull()
    expect(wrapper.find('[data-testid="paso-clave"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('si /api/firma-subida devuelve 401 borra la clave guardada y vuelve a pedirla', async () => {
    localStorage.setItem('subir:clave', 'clave-mala')
    vi.stubGlobal(
      'fetch',
      crearMockFetch({
        respuestaFirma: () =>
          Promise.resolve({
            ok: false,
            status: 401,
            json: () => Promise.resolve({ error: 'Clave incorrecta.' }),
          }),
      }),
    )

    const { wrapper } = await montarSubir()
    await wrapper.get('[data-testid="item-producto-subir"][data-codigo="LAB-001"]').trigger('click')

    const archivo = new File(['contenido'], 'foto.jpg', { type: 'image/jpeg' })
    const inputGaleria = wrapper.get('[data-testid="input-galeria"]').element
    Object.defineProperty(inputGaleria, 'files', { value: [archivo], configurable: true })
    await wrapper.get('[data-testid="input-galeria"]').trigger('change')

    await wrapper.get('[data-testid="boton-subir-foto"]').trigger('click')
    await flushPromises()

    expect(localStorage.getItem('subir:clave')).toBeNull()
    expect(wrapper.find('[data-testid="paso-clave"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="error-clave"]').text()).toContain('Clave incorrecta')
    wrapper.unmount()
  })

  it('firma y sube a Cloudinary con FormData y XMLHttpRequest mostrando el resultado con ?v=<version>', async () => {
    localStorage.setItem('subir:clave', 'clave-correcta')
    const firmasRecibidas = []

    vi.stubGlobal(
      'fetch',
      crearMockFetch({
        respuestaFirma: (init) => {
          firmasRecibidas.push({ headers: init.headers, body: JSON.parse(init.body) })
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve({
                cloudName: 'beauty-stefy-demo',
                apiKey: 'api-key-demo',
                timestamp: 1700000000,
                signature: 'firma-demo-sha1',
                params: {
                  allowed_formats: 'jpg,jpeg,png,webp,heic,heif',
                  asset_folder: 'catalogo',
                  invalidate: 'true',
                  overwrite: 'true',
                  public_id: 'catalogo/LAB-001',
                  transformation: 'c_limit,w_2000,h_2000',
                },
              }),
          })
        },
      }),
    )

    const enviosXhr = []
    class MockXMLHttpRequest {
      constructor() {
        this.upload = {}
        this.status = 200
        this.responseText = ''
      }
      open(method, url) {
        this.method = method
        this.url = url
      }
      send(formData) {
        enviosXhr.push({ method: this.method, url: this.url, formData })
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 })
        this.responseText = JSON.stringify({ version: 1700000999, public_id: 'catalogo/LAB-001' })
        this.onload?.()
      }
    }
    vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest)

    const { wrapper } = await montarSubir()
    await wrapper.get('[data-testid="item-producto-subir"][data-codigo="LAB-001"]').trigger('click')

    const archivo = new File(['datos-foto'], 'labial.heic', { type: 'image/heic' })
    const inputGaleria = wrapper.get('[data-testid="input-galeria"]').element
    Object.defineProperty(inputGaleria, 'files', { value: [archivo], configurable: true })
    await wrapper.get('[data-testid="input-galeria"]').trigger('change')

    await wrapper.get('[data-testid="boton-subir-foto"]').trigger('click')
    await flushPromises()

    expect(firmasRecibidas).toEqual([
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Clave-Subida': 'clave-correcta',
        },
        body: { codigo: 'LAB-001' },
      },
    ])

    expect(enviosXhr).toHaveLength(1)
    expect(enviosXhr[0].url).toBe('https://api.cloudinary.com/v1_1/beauty-stefy-demo/image/upload')
    expect(enviosXhr[0].formData.get('public_id')).toBe('catalogo/LAB-001')
    expect(enviosXhr[0].formData.get('signature')).toBe('firma-demo-sha1')
    expect(enviosXhr[0].formData.get('overwrite')).toBe('true')
    expect(enviosXhr[0].formData.get('invalidate')).toBe('true')

    expect(wrapper.find('[data-testid="paso-resultado"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="imagen-resultado"]').attributes('src')).toContain(
      '/catalogo/LAB-001?v=1700000999',
    )
    expect(wrapper.text()).toContain(
      'Listo. Puede tardar unos minutos en verse en el catálogo.',
    )

    // Botón "Subir otra" regresa a elegir producto manteniendo sesión
    await wrapper.get('[data-testid="boton-subir-otra"]').trigger('click')
    expect(wrapper.find('[data-testid="paso-elegir-producto"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('rechaza imágenes no decodificables que superen el límite de 10 MB de Cloudinary', async () => {
    const archivoGrande = new File(['x'], 'enorme.heic', { type: 'image/heic' })
    Object.defineProperty(archivoGrande, 'size', { value: LIMITE_BYTES_CLOUDINARY + 1 })
    await expect(prepararImagenParaSubida(archivoGrande)).rejects.toThrow('10 MB')
  })
})
