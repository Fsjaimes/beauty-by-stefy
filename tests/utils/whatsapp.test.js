import { describe, it, expect } from 'vitest'
import {
  MAX_LINEAS_PEDIDO,
  enlacePedidoWhatsApp,
  enlaceWhatsApp,
  enlaceWhatsAppGeneral,
} from '../../src/utils/whatsapp.js'

function decodificarMensaje(url) {
  const parsed = new URL(url)
  return parsed.searchParams.get('text')
}

describe('enlaceWhatsApp', () => {
  it('arma el enlace wa.me con el mensaje exacto incluyendo tono', () => {
    const url = enlaceWhatsApp({
      numero: '573001234567',
      nombreVendedora: 'Stefy',
      producto: { nombre: 'Labial mate larga duración', marca: 'Vogue' },
      tono: 'Rojo pasión',
      precio: 25000,
      urlProducto: 'https://beautybystefy.pages.dev/p/LAB-001',
    })

    expect(url).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
    const lineas = decodificarMensaje(url).split('\n')
    expect(lineas).toHaveLength(5)
    expect(lineas[0]).toBe('Hola Stefy, me interesa este producto:')
    expect(lineas[1]).toBe('• Labial mate larga duración (Vogue)')
    expect(lineas[2]).toBe('• Tono: Rojo pasión')
    expect(lineas[3]).toMatch(/^• Precio: \$\s?25\.000$/)
    expect(lineas[4]).toBe('https://beautybystefy.pages.dev/p/LAB-001')
  })

  it('omite la línea de tono cuando no hay tono', () => {
    const url = enlaceWhatsApp({
      numero: '573001234567',
      nombreVendedora: 'Stefy',
      producto: { nombre: 'Paleta de sombras «Atardecer»', marca: 'Samy' },
      tono: '',
      precio: 45000,
      urlProducto: 'https://beautybystefy.pages.dev/p/SOM-001',
    })

    const mensaje = decodificarMensaje(url)
    const lineas = mensaje.split('\n')
    expect(mensaje).not.toContain('Tono:')
    expect(lineas).toHaveLength(4)
    expect(lineas[0]).toBe('Hola Stefy, me interesa este producto:')
    expect(lineas[1]).toBe('• Paleta de sombras «Atardecer» (Samy)')
    expect(lineas[2]).toMatch(/^• Precio: \$\s?45\.000$/)
    expect(lineas[3]).toBe('https://beautybystefy.pages.dev/p/SOM-001')
  })

  it('limpia el número a solo dígitos y acepta número ya numérico', () => {
    const urlTexto = enlaceWhatsApp({
      numero: '+57 300 123-4567',
      nombreVendedora: 'Stefy',
      producto: { nombre: 'Rubor en crema', marca: 'Samy' },
      precio: null,
      urlProducto: 'https://beautybystefy.pages.dev/p/RUB-001',
    })
    expect(urlTexto).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
    expect(decodificarMensaje(urlTexto)).toContain('• Precio: Consultar precio')

    const urlNumero = enlaceWhatsApp({
      numero: 573001234567,
      nombreVendedora: 'Stefy',
      producto: { nombre: 'Rubor en crema', marca: 'Samy' },
      precio: null,
      urlProducto: 'https://beautybystefy.pages.dev/p/RUB-001',
    })
    expect(urlNumero).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
  })

  it('devuelve null cuando el número queda vacío o inválido', () => {
    expect(
      enlaceWhatsApp({
        numero: '',
        nombreVendedora: 'Stefy',
        producto: { nombre: 'Rubor', marca: 'Samy' },
      }),
    ).toBeNull()
    expect(enlaceWhatsApp({ numero: null })).toBeNull()
    expect(enlaceWhatsApp({ numero: undefined })).toBeNull()
    expect(enlaceWhatsApp({ numero: 'sin-digitos' })).toBeNull()
    expect(enlaceWhatsApp()).toBeNull()
  })
})

describe('enlaceWhatsAppGeneral', () => {
  it('arma el enlace general con nombre de vendedora y sin nombre', () => {
    const conNombre = enlaceWhatsAppGeneral({
      numero: '+57 300 123 4567',
      nombreVendedora: 'Stefy',
    })
    expect(conNombre).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
    expect(decodificarMensaje(conNombre)).toBe(
      'Hola Stefy, vi el catálogo y tengo una pregunta.',
    )

    const sinNombre = enlaceWhatsAppGeneral({ numero: '573001234567', nombreVendedora: '' })
    expect(decodificarMensaje(sinNombre)).toBe('Hola, vi el catálogo y tengo una pregunta.')
  })

  it('devuelve null si falta el número o no tiene dígitos', () => {
    expect(enlaceWhatsAppGeneral({ numero: '' })).toBeNull()
    expect(enlaceWhatsAppGeneral({ numero: 'abc' })).toBeNull()
    expect(enlaceWhatsAppGeneral()).toBeNull()
  })
})

describe('enlacePedidoWhatsApp', () => {
  it('decodifica exactamente igual al ejemplo de la tarea 14', () => {
    const url = enlacePedidoWhatsApp({
      numero: '573001234567',
      nombreVendedora: 'Stefy',
      lineas: [
        {
          codigo: 'LAB-001',
          nombre: 'Labial matte',
          marca: 'Samy',
          tono: 'Rojo pasión',
          cantidad: 2,
          precio: 15000,
        },
        {
          codigo: 'LOJ-001',
          nombre: 'Sacapuntas doble',
          marca: 'Montoc',
          tono: '',
          cantidad: 1,
          precio: null,
        },
      ],
    })

    expect(url).toMatch(/^https:\/\/wa\.me\/573001234567\?text=/)
    const normalizado = decodificarMensaje(url).replace(/\u00A0/g, ' ')
    expect(normalizado).toBe(
      [
        'Hola Stefy, quiero pedir estos productos:',
        '1. Labial matte (Samy) · Tono: Rojo pasión · x2 · $ 30.000',
        '2. Sacapuntas doble (Montoc) · x1 · Consultar precio',
        'Total aproximado: $ 30.000 (+ productos con precio por consultar)',
        'Códigos: LAB-001, LOJ-001',
      ].join('\n'),
    )
  })

  it('funciona sin nombre de vendedora, sin productos por consultar y deduplica códigos repetidos', () => {
    const url = enlacePedidoWhatsApp({
      numero: '+57 300 123 4567',
      nombreVendedora: '',
      lineas: [
        { codigo: 'LAB-001', nombre: 'Labial matte', marca: 'Samy', tono: 'Rojo pasión', cantidad: 1, precio: 25000 },
        { codigo: 'LAB-001', nombre: 'Labial matte', marca: 'Samy', tono: 'Nude rosado', cantidad: 2, precio: 25000 },
        { codigo: 'ACC-001', nombre: 'Esponja', marca: '', tono: '', cantidad: 1, precio: 10000 },
      ],
    })

    const normalizado = decodificarMensaje(url).replace(/\u00A0/g, ' ')
    expect(normalizado).toBe(
      [
        'Hola, quiero pedir estos productos:',
        '1. Labial matte (Samy) · Tono: Rojo pasión · x1 · $ 25.000',
        '2. Labial matte (Samy) · Tono: Nude rosado · x2 · $ 50.000',
        '3. Esponja · x1 · $ 10.000',
        'Total aproximado: $ 85.000',
        'Códigos: LAB-001, ACC-001',
      ].join('\n'),
    )
  })

  it('muestra "Total aproximado: Consultar precio" cuando ninguna línea tiene precio', () => {
    const url = enlacePedidoWhatsApp({
      numero: '573001234567',
      nombreVendedora: 'Stefy',
      lineas: [{ codigo: 'RUB-001', nombre: 'Rubor', marca: 'Samy', tono: '', cantidad: 1, precio: null }],
    })
    expect(decodificarMensaje(url)).toContain('Total aproximado: Consultar precio')
  })

  it('acepta hasta 30 líneas y devuelve null con más de 30 líneas, lista vacía o número inválido', () => {
    const crearLineas = (n) =>
      Array.from({ length: n }, (_, i) => ({
        codigo: `PRD-${String(i + 1).padStart(3, '0')}`,
        nombre: `Producto ${i + 1}`,
        marca: 'Vogue',
        tono: '',
        cantidad: 1,
        precio: 10000,
      }))

    expect(MAX_LINEAS_PEDIDO).toBe(30)
    expect(
      enlacePedidoWhatsApp({ numero: '573001234567', nombreVendedora: 'Stefy', lineas: crearLineas(30) }),
    ).not.toBeNull()
    expect(
      enlacePedidoWhatsApp({ numero: '573001234567', nombreVendedora: 'Stefy', lineas: crearLineas(31) }),
    ).toBeNull()
    expect(enlacePedidoWhatsApp({ numero: '573001234567', lineas: [] })).toBeNull()
    expect(enlacePedidoWhatsApp({ numero: '', lineas: crearLineas(1) })).toBeNull()
  })
})
