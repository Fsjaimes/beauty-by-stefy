import { describe, expect, it, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ProductoCard from '../../src/components/ProductoCard.vue'

afterEach(() => {
  vi.unstubAllEnvs()
})

const productoBase = {
  codigo: 'LAB-001',
  nombre: 'Labial mate larga duración',
  marca: 'Vogue',
  presentacion: '3.5 g',
  precio: 25000,
  destacado: true,
  tonos: [
    { tono: 'Rojo pasión', colorHex: '#B3122E', codigoImagen: 'LAB-001-01', disponible: true },
    { tono: 'Nude rosado', colorHex: '#C98B84', codigoImagen: 'LAB-001-02', disponible: true },
    { tono: 'Vino', colorHex: '#5E1224', codigoImagen: '', disponible: false },
    { tono: 'Coral', colorHex: '#F26B5B', codigoImagen: '', disponible: true },
    { tono: 'Fucsia', colorHex: '#D6247A', codigoImagen: '', disponible: true },
    { tono: 'Cereza', colorHex: '#B5313A', codigoImagen: '', disponible: true },
    { tono: 'Terracota', colorHex: '#A6543A', codigoImagen: '', disponible: true },
  ],
}

describe('ProductoCard', () => {
  it('renderiza imagen con atributos de rendimiento, marca, nombre, precio, destacado y hasta 3 tonos "+N tonos" (o presentación sin tonos)', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', '')
    const wrapper = mount(ProductoCard, {
      props: { producto: productoBase, indice: 0 },
    })

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe('/placeholder.svg')
    expect(img.attributes('alt')).toBe('Labial mate larga duración')
    expect(img.attributes('loading')).toBe('eager')
    expect(img.attributes('fetchpriority')).toBe('high')
    expect(img.attributes('decoding')).toBe('async')
    expect(img.attributes('width')).toBe('400')
    expect(img.attributes('height')).toBe('400')

    expect(wrapper.text()).toContain('Destacado')
    expect(wrapper.text()).toContain('Vogue')
    expect(wrapper.text()).toContain('Labial mate larga duración')
    expect(wrapper.text()).toMatch(/\$\s?25\.000/)
    expect(wrapper.text()).toContain('+4 tonos')

    const sinTonos = mount(ProductoCard, {
      props: { producto: { ...productoBase, tonos: [] }, indice: 1 },
    })
    expect(sinTonos.text()).toContain('3.5 g')
  })

  it('no incluye <h2> ni elementos de bloque dentro de <button> y expone nombre accesible "<nombre>, <marca>, <precio>"', () => {
    const wrapper = mount(ProductoCard, {
      props: { producto: productoBase, indice: 0 },
    })

    const boton = wrapper.get('button')
    expect(boton.find('h1, h2, h3, h4, div, p').exists()).toBe(false)

    const nombreAccesible = boton.attributes('aria-label')
    expect(nombreAccesible).toMatch(/^Labial mate larga duración, Vogue, \$\s?25\.000$/)
    expect(nombreAccesible).not.toContain('tono')

    const sinMarca = mount(ProductoCard, {
      props: {
        producto: { ...productoBase, marca: '', tonos: [] },
        indice: 1,
      },
    })
    expect(sinMarca.get('button').attributes('aria-label')).toMatch(
      /^Labial mate larga duración, \$\s?25\.000$/,
    )
  })

  it('usa loading="lazy" a partir de la quinta tarjeta y sin fetchpriority', () => {
    const wrapper = mount(ProductoCard, {
      props: { producto: { ...productoBase, destacado: false, tonos: [] }, indice: 4 },
    })

    const img = wrapper.get('img')
    expect(img.attributes('loading')).toBe('lazy')
    expect(img.attributes('fetchpriority')).toBeUndefined()
    expect(wrapper.text()).not.toContain('Destacado')
  })

  it('muestra "Consultar precio" cuando precio es null y emite abrir con el código al hacer clic', async () => {
    const wrapper = mount(ProductoCard, {
      props: {
        producto: {
          codigo: 'RUB-001',
          nombre: 'Rubor en crema',
          marca: 'Samy',
          presentacion: '',
          precio: null,
          destacado: false,
          tonos: [],
        },
        indice: 2,
      },
    })

    expect(wrapper.text()).toContain('Consultar precio')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('abrir')).toEqual([['RUB-001']])
  })

  it('muestra botón de agregar solo en productos sin tonos (sin abrir el detalle) y cambia a check ciruela cuando está en el pedido', async () => {
    const conTonos = mount(ProductoCard, {
      props: { producto: productoBase, indice: 0, enPedido: true },
    })
    expect(conTonos.find('[data-testid="boton-agregar-rapido"]').exists()).toBe(false)
    expect(conTonos.find('[data-testid="insignia-en-pedido"]').exists()).toBe(false)

    const sinTonos = mount(ProductoCard, {
      props: {
        producto: { ...productoBase, codigo: 'TON-001', nombre: 'Tónico de rosas', tonos: [] },
        indice: 1,
        enPedido: false,
      },
    })
    const btnMas = sinTonos.get('[data-testid="boton-agregar-rapido"]')
    expect(btnMas.attributes('aria-label')).toBe('Agregar Tónico de rosas a mi pedido')
    expect(sinTonos.get('[data-testid="circulo-agregar-rapido"]').classes()).toContain('bg-superficie')
    await btnMas.trigger('click')
    expect(sinTonos.emitted('agregar')).toEqual([['TON-001']])
    expect(sinTonos.emitted('abrir')).toBeUndefined()

    await sinTonos.setProps({ enPedido: true })
    expect(btnMas.attributes('aria-label')).toBe(
      'Tónico de rosas está en tu pedido. Agregar otro',
    )
    expect(sinTonos.get('[data-testid="circulo-agregar-rapido"]').classes()).toContain('bg-ciruela')
    expect(sinTonos.find('[data-testid="insignia-en-pedido"]').exists()).toBe(false)
  })
})
