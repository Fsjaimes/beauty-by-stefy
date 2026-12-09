import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import BotonWhatsApp from '../../src/components/BotonWhatsApp.vue'

const labial = {
  codigo: 'LAB-001',
  nombre: 'Labial mate larga duración',
  marca: 'Vogue',
  precio: 25000,
  tonos: [
    { tono: 'Rojo pasión', colorHex: '#B3122E', codigoImagen: 'LAB-001-01', disponible: true },
    { tono: 'Vino', colorHex: '#5E1224', codigoImagen: '', disponible: false },
  ],
}

const tonicoSinTonos = {
  codigo: 'TON-001',
  nombre: 'Tónico de rosas',
  marca: 'Dream On',
  precio: 22000,
  tonos: [],
}

function decodificar(url) {
  return new URL(url).searchParams.get('text')
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('BotonWhatsApp', () => {
  it('genera el enlace exacto para LAB-001 con tono "Rojo pasión" y abre en pestaña nueva', () => {
    const wrapper = mount(BotonWhatsApp, {
      props: {
        producto: labial,
        tonoSeleccionado: labial.tonos[0],
        numero: '573001234567',
        nombreVendedora: 'Stefy',
      },
    })

    const enlace = wrapper.get('[data-testid="boton-pedir-whatsapp"]')
    expect(enlace.text()).toContain('Pedir a Stefy por WhatsApp')
    expect(enlace.attributes('target')).toBe('_blank')
    expect(enlace.attributes('rel')).toBe('noopener noreferrer')

    const href = enlace.attributes('href')
    expect(href).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
    const lineas = decodificar(href).split('\n')
    expect(lineas[0]).toBe('Hola Stefy, me interesa este producto:')
    expect(lineas[1]).toBe('• Labial mate larga duración (Vogue)')
    expect(lineas[2]).toBe('• Tono: Rojo pasión')
    expect(lineas[3]).toMatch(/^• Precio: \$\s?25\.000$/)
    expect(lineas[4]).toBe(`${window.location.origin}/p/LAB-001`)
  })

  it('usa "Tono: por definir" cuando el producto tiene tonos disponibles y ninguno fue elegido, y omite tono cuando no hay tonos', () => {
    const conTonosSinElegir = mount(BotonWhatsApp, {
      props: {
        producto: labial,
        tonoSeleccionado: null,
        numero: '573001234567',
        nombreVendedora: '',
      },
    })

    const enlace = conTonosSinElegir.get('[data-testid="boton-pedir-whatsapp"]')
    expect(enlace.text()).toContain('Pedir por WhatsApp')
    expect(decodificar(enlace.attributes('href'))).toContain('• Tono: por definir')

    const sinTonos = mount(BotonWhatsApp, {
      props: {
        producto: tonicoSinTonos,
        tonoSeleccionado: null,
        numero: '573001234567',
        nombreVendedora: 'Stefy',
      },
    })
    expect(decodificar(sinTonos.get('[data-testid="boton-pedir-whatsapp"]').attributes('href'))).not.toContain(
      'Tono:',
    )
  })

  it('no renderiza el botón de WhatsApp si falta el número o es inválido y no incluye botón Compartir', () => {
    const wrapper = mount(BotonWhatsApp, {
      props: {
        producto: labial,
        tonoSeleccionado: null,
        numero: '',
        nombreVendedora: 'Stefy',
      },
    })

    expect(wrapper.find('[data-testid="boton-pedir-whatsapp"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="boton-compartir"]').exists()).toBe(false)
  })

  it('usa el texto secundario "Pedir solo este por WhatsApp" cuando secundario es true', () => {
    const wrapper = mount(BotonWhatsApp, {
      props: {
        producto: labial,
        tonoSeleccionado: labial.tonos[0],
        numero: '573001234567',
        nombreVendedora: 'Stefy',
        secundario: true,
      },
    })

    const enlace = wrapper.get('[data-testid="boton-pedir-whatsapp"]')
    expect(enlace.text()).toBe('Pedir solo este por WhatsApp')
    expect(wrapper.find('[data-testid="boton-compartir"]').exists()).toBe(false)
  })
})
