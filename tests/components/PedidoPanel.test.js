import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import PedidoPanel from '../../src/components/PedidoPanel.vue'

afterEach(() => {
  document.body.innerHTML = ''
  document.body.style.overflow = ''
})

const lineasEjemplo = [
  {
    clave: 'lab-001::rojo pasion',
    codigo: 'LAB-001',
    nombre: 'Labial matte',
    marca: 'Samy',
    tono: 'Rojo pasión',
    colorHex: '#B3122E',
    tonoAgotado: false,
    cantidad: 2,
    precio: 15000,
    subtotal: 30000,
    codigoImagen: 'LAB-001-01',
  },
  {
    clave: 'loj-001::',
    codigo: 'LOJ-001',
    nombre: 'Sacapuntas doble',
    marca: 'Montoc',
    tono: '',
    colorHex: null,
    tonoAgotado: false,
    cantidad: 1,
    precio: null,
    subtotal: null,
    codigoImagen: 'LOJ-001',
  },
]

describe('PedidoPanel', () => {
  it('muestra líneas, total aproximado con nota de consultar, controles accesibles y enlace de WhatsApp sin vaciar al enviar', async () => {
    const wrapper = mount(PedidoPanel, {
      props: {
        abierto: true,
        lineas: lineasEjemplo,
        totalUnidades: 3,
        totalAproximado: 30000,
        tienePrecioPorConsultar: true,
        excedeMaximoLineas: false,
        numero: '573001234567',
        nombreVendedora: 'Stefy',
      },
    })
    await nextTick()

    const dialog = document.body.querySelector('[data-testid="panel-mi-pedido"]')
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-labelledby')).toBe('titulo-mi-pedido')
    expect(dialog.textContent).not.toMatch(/carrito|comprar/i)

    expect(dialog.querySelectorAll('[data-testid="linea-pedido"]')).toHaveLength(2)
    expect(dialog.querySelector('[data-testid="total-aproximado"]').textContent).toMatch(/\$\s?30\.000/)
    expect(dialog.querySelector('[data-testid="nota-por-consultar"]').textContent).toContain(
      '+ productos con precio por consultar',
    )

    const botonEnviar = dialog.querySelector('[data-testid="boton-enviar-pedido"]')
    expect(botonEnviar.tagName).toBe('A')
    expect(botonEnviar.textContent).toContain('Enviar pedido a Stefy por WhatsApp')
    expect(botonEnviar.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)

    // Aumentar y disminuir cantidad emiten cambiar-cantidad
    const btnMas = dialog.querySelector('[data-testid="boton-aumentar-cantidad"]')
    expect(btnMas.getAttribute('aria-label')).toContain('Aumentar cantidad de Labial matte')
    btnMas.click()
    await nextTick()
    expect(wrapper.emitted('cambiar-cantidad')[0]).toEqual([
      { clave: 'lab-001::rojo pasion', cantidad: 3 },
    ])

    // Vaciar pide confirmación antes de emitir vaciar
    dialog.querySelector('[data-testid="boton-vaciar-pedido"]').click()
    await nextTick()
    expect(wrapper.emitted('vaciar')).toBeUndefined()
    expect(dialog.querySelector('[data-testid="confirmacion-vaciar"]')).not.toBeNull()

    dialog.querySelector('[data-testid="boton-confirmar-vaciar"]').click()
    await nextTick()
    expect(wrapper.emitted('vaciar')).toHaveLength(1)

    wrapper.unmount()
  })

  it('desactiva el botón de envío si supera 30 líneas y lo oculta si no hay número de WhatsApp', async () => {
    const wrapper = mount(PedidoPanel, {
      props: {
        abierto: true,
        lineas: lineasEjemplo,
        totalUnidades: 3,
        totalAproximado: 30000,
        tienePrecioPorConsultar: true,
        excedeMaximoLineas: true,
        numero: '573001234567',
        nombreVendedora: 'Stefy',
      },
    })
    await nextTick()

    const dialog = document.body.querySelector('[data-testid="panel-mi-pedido"]')
    expect(dialog.querySelector('[data-testid="aviso-maximo-lineas"]')).not.toBeNull()
    const btnEnviar = dialog.querySelector('[data-testid="boton-enviar-pedido"]')
    expect(btnEnviar.tagName).toBe('BUTTON')
    expect(btnEnviar.hasAttribute('disabled')).toBe(true)

    await wrapper.setProps({ numero: '' })
    expect(dialog.querySelector('[data-testid="boton-enviar-pedido"]')).toBeNull()

    wrapper.unmount()
  })

  it('muestra estado vacío instructivo, marca tonos agotados sin borrarlos y cierra con Escape', async () => {
    const wrapper = mount(PedidoPanel, {
      props: {
        abierto: true,
        lineas: [{ ...lineasEjemplo[0], tonoAgotado: true }],
        totalUnidades: 2,
        totalAproximado: 30000,
        numero: '573001234567',
      },
    })
    await nextTick()

    const dialog = document.body.querySelector('[data-testid="panel-mi-pedido"]')
    expect(dialog.querySelector('[data-testid="insignia-tono-agotado"]').textContent.trim()).toBe('Agotado')

    await wrapper.setProps({ lineas: [], totalUnidades: 0 })
    expect(dialog.querySelector('[data-testid="pedido-vacio"]')).not.toBeNull()
    expect(dialog.textContent).not.toMatch(/carrito|comprar/i)

    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('cerrar')).toHaveLength(1)

    wrapper.unmount()
  })
})
