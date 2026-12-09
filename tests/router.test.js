import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import App from '../src/App.vue'
import { crearRouter } from '../src/router.js'

async function montarEnRuta(rutaInicial) {
  const router = crearRouter(createMemoryHistory())
  await router.push(rutaInicial)
  await router.isReady()
  const wrapper = mount(App, {
    global: {
      plugins: [router],
    },
  })
  return { wrapper, router }
}

describe('Router base', () => {
  it('muestra la vista de catálogo en /', async () => {
    const { wrapper, router } = await montarEnRuta('/')
    expect(router.currentRoute.value.path).toBe('/')
    expect(wrapper.text()).toContain('Beauty by Stefy')
  })

  it('carga de forma diferida la vista /subir', async () => {
    const { wrapper, router } = await montarEnRuta('/subir')
    expect(router.currentRoute.value.path).toBe('/subir')
    expect(wrapper.text()).toContain('Subir fotos')
  })

  it('redirige /p/:codigo a /?producto=:codigo', async () => {
    const { router } = await montarEnRuta('/p/LAB-001')
    expect(router.currentRoute.value.fullPath).toBe('/?producto=LAB-001')
    expect(router.currentRoute.value.query.producto).toBe('LAB-001')
  })

  it('redirige cualquier ruta desconocida a /', async () => {
    const { router } = await montarEnRuta('/esta-ruta-no-existe/123')
    expect(router.currentRoute.value.path).toBe('/')
  })
})
