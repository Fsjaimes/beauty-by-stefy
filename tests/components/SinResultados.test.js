import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SinResultados from '../../src/components/SinResultados.vue'

describe('SinResultados', () => {
  it('muestra mensaje amable y emite limpiar al pulsar "Limpiar filtros"', async () => {
    const wrapper = mount(SinResultados)
    expect(wrapper.text()).toContain('Sin resultados')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('limpiar')).toHaveLength(1)
  })
})
