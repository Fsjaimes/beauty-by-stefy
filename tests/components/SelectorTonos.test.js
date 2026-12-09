import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SelectorTonos from '../../src/components/SelectorTonos.vue'

const tonosLabial = [
  { tono: 'Rojo pasión', colorHex: '#B3122E', codigoImagen: 'LAB-001-01', disponible: true },
  { tono: 'Nude rosado', colorHex: '#C98B84', codigoImagen: 'LAB-001-02', disponible: true },
  { tono: 'Vino', colorHex: '#5E1224', codigoImagen: '', disponible: false },
]

describe('SelectorTonos', () => {
  it('no renderiza nada cuando no hay tonos', () => {
    const wrapper = mount(SelectorTonos, { props: { tonos: [] } })
    expect(wrapper.find('[data-testid="selector-tonos"]').exists()).toBe(false)
  })

  it('muestra título "Tonos", marca agotados con aria-disabled y no permite seleccionarlos', async () => {
    const wrapper = mount(SelectorTonos, {
      props: { tonos: tonosLabial, modelValue: null },
    })

    expect(wrapper.text()).toContain('Tonos')
    const opciones = wrapper.findAll('[data-testid="opcion-tono"]')
    expect(opciones).toHaveLength(3)

    const vino = opciones[2]
    expect(vino.text()).toContain('Vino')
    expect(vino.text()).toContain('Agotado')
    expect(vino.attributes('aria-disabled')).toBe('true')

    await vino.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await opciones[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[tonosLabial[1]]])
  })

  it('navega con flechas saltando tonos agotados', async () => {
    const wrapper = mount(SelectorTonos, {
      props: { tonos: tonosLabial, modelValue: tonosLabial[0] },
    })

    const opciones = wrapper.findAll('[data-testid="opcion-tono"]')
    await opciones[0].trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([tonosLabial[1]])

    // Desde el último disponible (índice 1), ArrowRight salta "Vino" (agotado) y vuelve a índice 0
    await opciones[1].trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.emitted('update:modelValue')[1]).toEqual([tonosLabial[0]])
  })

  it('usa título "Variantes" sin círculos de color cuando ningún tono tiene colorHex', () => {
    const variantes = [
      { tono: 'Rosas', colorHex: null, codigoImagen: '', disponible: true },
      { tono: 'Aloe vera', colorHex: null, codigoImagen: '', disponible: true },
    ]
    const wrapper = mount(SelectorTonos, {
      props: { tonos: variantes, modelValue: null },
    })

    expect(wrapper.text()).toContain('Variantes')
    expect(wrapper.text()).not.toContain('Tonos')
    // Sin círculos de color (aria-hidden)
    expect(wrapper.find('[aria-hidden="true"]').exists()).toBe(false)
  })
})
