import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import IconoCategoria from '../../src/components/IconoCategoria.vue'

describe('IconoCategoria', () => {
  it('asigna su ícono específico a Todo y a las 9 categorías del catálogo (sin importar mayúsculas o espacios)', () => {
    const esperados = [
      ['', 'todo'],
      ['Todo', 'todo'],
      ['Skincare', 'gota'],
      ['Primer y fijadores', 'atomizador'],
      ['Rostro', 'polvera'],
      ['Labios', 'labios'],
      ['Ojos', 'ojo'],
      ['Brochas', 'brocha'],
      ['Corporal', 'locion'],
      ['Capilar', 'peine'],
      ['Accesorios', 'bolso'],
      ['  PRIMER Y FIJADORES  ', 'atomizador'],
    ]

    for (const [categoria, iconoEsperado] of esperados) {
      const wrapper = mount(IconoCategoria, { props: { categoria } })
      const svg = wrapper.get('svg')
      expect(svg.attributes('data-icono')).toBe(iconoEsperado)
      expect(svg.attributes('aria-hidden')).toBe('true')
    }
  })

  it('usa el ícono genérico destello para una categoría nueva o desconocida sin errores', () => {
    const wrapper = mount(IconoCategoria, { props: { categoria: 'Fragancias' } })
    expect(wrapper.get('svg').attributes('data-icono')).toBe('destello')
  })
})
