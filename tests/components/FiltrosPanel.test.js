import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import FiltrosPanel from '../../src/components/FiltrosPanel.vue'

const doceMarcas = Array.from({ length: 12 }, (_, idx) => ({
  valor: `marca-${idx + 1}`,
  etiqueta: `Marca ${idx + 1}`,
  cantidad: 12 - idx,
}))

describe('FiltrosPanel', () => {
  it('muestra las primeras 8 marcas, permite expandir con "Ver todas" y filtra marcas con el buscador interno', async () => {
    const wrapper = mount(FiltrosPanel, {
      props: {
        marcasDisponibles: doceMarcas,
        rangoPrecios: { min: 15000, max: 60000 },
        totalResultados: 50,
      },
    })

    const lateral = wrapper.get('[data-testid="panel-filtros-escritorio"]')
    expect(lateral.findAll('[data-testid="checkbox-marca"]')).toHaveLength(8)
    expect(lateral.get('[data-testid="boton-ver-todas-marcas"]').text()).toContain('Ver todas (12)')

    await lateral.get('[data-testid="boton-ver-todas-marcas"]').trigger('click')
    expect(lateral.findAll('[data-testid="checkbox-marca"]')).toHaveLength(12)

    await lateral.get('[data-testid="input-buscar-marca"]').setValue('Marca 11')
    expect(lateral.findAll('[data-testid="checkbox-marca"]')).toHaveLength(1)
  })

  it('formatea el precio en COP al perder el foco y emite número limpio', async () => {
    const wrapper = mount(FiltrosPanel, {
      props: {
        marcasDisponibles: doceMarcas.slice(0, 3),
        rangoPrecios: { min: 18500, max: 48900 },
        totalResultados: 9,
      },
    })

    const inputMin = wrapper.get('[data-testid="panel-filtros-escritorio"] [data-testid="input-precio-min"]')
    expect(inputMin.attributes('placeholder')).toMatch(/\$\s?18\.500/)

    await inputMin.trigger('focus')
    await inputMin.setValue('25000')
    await inputMin.trigger('blur')

    expect(wrapper.emitted('update:precioMin')).toEqual([[25000]])
    expect(inputMin.element.value).toMatch(/\$\s?25\.000/)
  })

  it('abre el panel móvil, cierra con Escape y devuelve el foco al botón que lo abrió', async () => {
    const contenedor = document.createElement('div')
    document.body.appendChild(contenedor)

    const wrapper = mount(FiltrosPanel, {
      attachTo: contenedor,
      props: {
        marcasDisponibles: doceMarcas.slice(0, 3),
        rangoPrecios: { min: 18500, max: 48900 },
        totalResultados: 9,
      },
    })

    const botonAbrir = wrapper.get('[data-testid="boton-filtros-movil"]')
    await botonAbrir.trigger('click')
    await nextTick()

    const dialog = document.body.querySelector('[data-testid="panel-filtros-movil"]')
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.textContent).toContain('Ver 9 productos')

    // Cierre con Escape devuelve foco al botón Filtros
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(document.body.querySelector('[data-testid="panel-filtros-movil"]')).toBeNull()
    expect(document.activeElement).toBe(botonAbrir.element)

    wrapper.unmount()
    contenedor.remove()
  })

  it('muestra "Filtros" en blanco con 0 activos, número en ciruela con aria-label con 1 y 2 activos (incluyendo orden) y oculta "Limpiar todo" sin filtros', async () => {
    const wrapper = mount(FiltrosPanel, {
      props: {
        marcasDisponibles: doceMarcas.slice(0, 3),
        rangoPrecios: { min: 18500, max: 48900 },
        totalResultados: 9,
        marcas: [],
        precioMin: null,
        precioMax: null,
        orden: 'destacados',
        filtrosActivos: 0,
        busqueda: '',
      },
    })

    const btnFiltros = wrapper.get('[data-testid="boton-filtros-movil"]')
    expect(btnFiltros.text()).toBe('Filtros')
    expect(btnFiltros.attributes('aria-label')).toBe('Filtros')
    expect(btnFiltros.classes()).toContain('bg-superficie')
    expect(wrapper.find('[data-testid="boton-limpiar-escritorio"]').exists()).toBe(false)

    // 1 filtro activo: orden distinto de "destacados"
    await wrapper.setProps({ orden: 'precio-asc' })
    expect(btnFiltros.text()).toBe('1')
    expect(btnFiltros.attributes('aria-label')).toBe('Filtros, 1 activo')
    expect(btnFiltros.classes()).toContain('bg-ciruela')
    expect(wrapper.get('[data-testid="boton-limpiar-escritorio"]').text()).toBe('Limpiar todo')

    // 2 filtros activos: 1 marca + rango de precio (orden vuelve a destacados)
    await wrapper.setProps({
      orden: 'destacados',
      marcas: ['marca-1'],
      precioMax: 40000,
      filtrosActivos: 2,
    })
    expect(btnFiltros.text()).toBe('2')
    expect(btnFiltros.attributes('aria-label')).toBe('Filtros, 2 activos')
    expect(btnFiltros.classes()).toContain('bg-ciruela')
  })
})
