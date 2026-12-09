import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import ProductoDetalle from '../../src/components/ProductoDetalle.vue'

afterEach(() => {
  vi.unstubAllEnvs()
  document.body.innerHTML = ''
  document.body.style.overflow = ''
})

const labial = {
  codigo: 'LAB-001',
  nombre: 'Labial mate larga duración',
  marca: 'Vogue',
  categoria: 'Labios',
  categoriaNorm: 'labios',
  subcategoria: 'Labiales',
  subcategoriaNorm: 'labiales',
  presentacion: '3.5 g',
  precio: 25000,
  descripcion: 'Acabado mate, hasta 12 h de duración.',
  destacado: true,
  tonos: [
    { tono: 'Rojo pasión', colorHex: '#B3122E', codigoImagen: 'LAB-001-01', disponible: true },
    { tono: 'Nude rosado', colorHex: '#C98B84', codigoImagen: 'LAB-001-02', disponible: true },
    { tono: 'Vino', colorHex: '#5E1224', codigoImagen: '', disponible: false },
  ],
}

const tonicoSinDescripcion = {
  codigo: 'TON-001',
  nombre: 'Tónico de rosas',
  marca: 'Dream On',
  categoria: 'Skincare',
  categoriaNorm: 'skincare',
  subcategoria: 'Tónicos',
  subcategoriaNorm: 'tonicos',
  presentacion: '260 ml',
  precio: 22000,
  descripcion: '',
  destacado: false,
  tonos: [],
}

describe('ProductoDetalle', () => {
  it('cambia la imagen a codigoImagen del tono seleccionado (LAB-001-02) y vuelve a la principal sin codigoImagen', async () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'beauty-stefy')

    const wrapper = mount(ProductoDetalle, {
      props: {
        producto: labial,
        tonoSeleccionado: labial.tonos[1], // Nude rosado -> LAB-001-02
      },
    })
    await nextTick()

    const img = document.body.querySelector('[data-testid="imagen-detalle"]')
    expect(img.getAttribute('data-codigo-imagen')).toBe('LAB-001-02')
    expect(img.getAttribute('src')).toContain('/w_800,')
    expect(img.getAttribute('src')).toContain('/catalogo/LAB-001-02')

    await wrapper.setProps({ tonoSeleccionado: null })
    expect(img.getAttribute('data-codigo-imagen')).toBe('LAB-001')
    expect(img.getAttribute('src')).toContain('/catalogo/LAB-001')

    wrapper.unmount()
  })

  it('no renderiza bloque de descripción cuando la descripción está vacía (TON-001)', async () => {
    const wrapper = mount(ProductoDetalle, {
      props: {
        producto: tonicoSinDescripcion,
        tonoSeleccionado: null,
      },
    })
    await nextTick()

    expect(document.body.querySelector('[data-testid="descripcion-detalle"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="selector-tonos"]')).toBeNull()
    expect(document.body.querySelector('[data-testid="presentacion-detalle"]').textContent.trim()).toBe('260 ml')

    wrapper.unmount()
  })

  it('cierra con Escape y al hacer clic en el fondo, y emite filtrar-categoria al pulsar las migas', async () => {
    const wrapper = mount(ProductoDetalle, {
      props: {
        producto: labial,
        tonoSeleccionado: null,
      },
    })
    await nextTick()

    const fondo = document.body.querySelector('[data-testid="detalle-fondo"]')
    const dialog = document.body.querySelector('[data-testid="producto-detalle"]')
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.body.style.overflow).toBe('hidden')

    const botonesMigas = dialog.querySelectorAll('[data-testid="migas-detalle"] button')
    botonesMigas[1].click()
    await nextTick()
    expect(wrapper.emitted('filtrar-categoria')).toEqual([
      [{ categoria: 'labios', subcategoria: 'labiales' }],
    ])

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    fondo.click()
    expect(wrapper.emitted('cerrar')).toHaveLength(2)

    await wrapper.setProps({ producto: null })
    expect(document.body.style.overflow).toBe('')

    wrapper.unmount()
  })

  it('pide elegir tono si el producto tiene tonos disponibles y agrega con aviso breve cuando ya hay tono', async () => {
    const wrapper = mount(ProductoDetalle, {
      props: {
        producto: labial,
        tonoSeleccionado: null,
      },
      attachTo: document.body,
    })
    await nextTick()

    const btnAgregar = document.body.querySelector('[data-testid="boton-agregar-pedido"]')
    btnAgregar.click()
    await nextTick()

    // No agrega sin tono y muestra aviso junto al selector
    expect(wrapper.emitted('agregar')).toBeUndefined()
    expect(document.body.querySelector('[data-testid="aviso-elegir-tono"]')).not.toBeNull()

    // Al seleccionar tono y agregar, emite agregar y muestra aviso breve sin cerrar
    await wrapper.setProps({ tonoSeleccionado: labial.tonos[0] })
    expect(document.body.querySelector('[data-testid="aviso-elegir-tono"]')).toBeNull()

    btnAgregar.click()
    await nextTick()
    expect(wrapper.emitted('agregar')).toEqual([[{ codigo: 'LAB-001', tono: 'Rojo pasión' }]])
    expect(document.body.querySelector('[data-testid="aviso-agregado-detalle"]').textContent.trim()).toBe(
      'Agregado a tu pedido',
    )
    expect(wrapper.emitted('cerrar')).toBeUndefined()

    wrapper.unmount()
  })

  it('incluye botón Compartir redondo de solo ícono junto a Agregar, usa navigator.share o copia /p/<codigo> y avisa en el aria-live del pie', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    })

    const conShare = mount(ProductoDetalle, {
      props: { producto: labial, tonoSeleccionado: null },
      attachTo: document.body,
    })
    await nextTick()

    const btnCompartir = document.body.querySelector('[data-testid="boton-compartir"]')
    expect(btnCompartir.getAttribute('aria-label')).toBe('Compartir producto')
    expect(btnCompartir.getAttribute('title')).toBe('Compartir producto')
    expect(btnCompartir.textContent.trim()).toBe('')

    btnCompartir.click()
    await nextTick()
    expect(shareMock).toHaveBeenCalledWith({
      title: 'Labial mate larga duración',
      url: `${window.location.origin}/p/LAB-001`,
    })
    conShare.unmount()

    // Fallback portapapeles -> "Enlace copiado" en el aviso aria-live del pie
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    })
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    })

    const conClipboard = mount(ProductoDetalle, {
      props: { producto: labial, tonoSeleccionado: null },
      attachTo: document.body,
    })
    await nextTick()

    document.body.querySelector('[data-testid="boton-compartir"]').click()
    await Promise.resolve()
    await nextTick()

    expect(writeTextMock).toHaveBeenCalledWith(`${window.location.origin}/p/LAB-001`)
    const aviso = document.body.querySelector('[data-testid="aviso-agregado-detalle"]')
    expect(aviso).not.toBeNull()
    expect(aviso.textContent.trim()).toBe('Enlace copiado')
    expect(aviso.closest('[role="status"][aria-live="polite"]')).not.toBeNull()

    conClipboard.unmount()
  })

  it('respeta saltos de línea en la descripción con whitespace-pre-line sin interpretar HTML', async () => {
    const descripcionMultilinea =
      'CÓMO SE USA\n1. Aplica 2 gotas sobre la piel limpia.\n2. Masajea suavemente <b>sin enjuagar</b>.'
    const wrapper = mount(ProductoDetalle, {
      props: {
        producto: {
          ...tonicoSinDescripcion,
          codigo: 'SUE-007',
          nombre: 'Esencia dual Lula',
          descripcion: descripcionMultilinea,
        },
        tonoSeleccionado: null,
      },
      attachTo: document.body,
    })
    await nextTick()

    const desc = document.body.querySelector('[data-testid="descripcion-detalle"]')
    expect(desc).not.toBeNull()
    expect(desc.className).toContain('whitespace-pre-line')
    expect(desc.textContent.trim()).toBe(descripcionMultilinea)
    expect(desc.querySelector('b')).toBeNull()

    wrapper.unmount()
  })
})
