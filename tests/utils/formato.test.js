import { describe, it, expect } from 'vitest'
import {
  limpiarTexto,
  limpiarMultilinea,
  normalizar,
  aSlug,
  esSi,
  parsearPrecio,
  formatearPrecio,
  normalizarHex,
  etiquetaCanonica,
  normalizarPresentacion,
} from '../../src/utils/formato.js'

describe('limpiarTexto', () => {
  it('elimina espacios extremos y colapsa espacios internos múltiples', () => {
    expect(limpiarTexto('  Vogue   Mate  ')).toBe('Vogue Mate')
    expect(limpiarTexto('vogue ')).toBe('vogue')
    expect(limpiarTexto('Labial\t\n mate')).toBe('Labial mate')
  })

  it('conserva comillas tipográficas «» tal cual (caso SOM-001)', () => {
    expect(limpiarTexto('Paleta de sombras «Atardecer»')).toBe(
      'Paleta de sombras «Atardecer»',
    )
  })

  it('maneja undefined, null, vacío y números', () => {
    expect(limpiarTexto(undefined)).toBe('')
    expect(limpiarTexto(null)).toBe('')
    expect(limpiarTexto('')).toBe('')
    expect(limpiarTexto(25000)).toBe('25000')
  })
})

describe('normalizar', () => {
  it('iguala textos con mayúsculas, tildes y espacios (casos Ésika, vogue, labial)', () => {
    expect(normalizar('Ésika ')).toBe(normalizar('esika'))
    expect(normalizar('Ésika')).toBe('esika')
    expect(normalizar('vogue ')).toBe(normalizar('Vogue'))
    expect(normalizar('labial')).toBe(normalizar('Labial'))
    expect(normalizar('Pestañina')).toBe('pestanina')
  })

  it('maneja casos límite', () => {
    expect(normalizar(undefined)).toBe('')
    expect(normalizar(null)).toBe('')
    expect(normalizar('')).toBe('')
    expect(normalizar(123)).toBe('123')
  })
})

describe('aSlug', () => {
  it('convierte textos con tildes, espacios y símbolos en slugs legibles', () => {
    expect(aSlug('Primer y fijadores')).toBe('primer-y-fijadores')
    expect(aSlug('Primer facial')).toBe('primer-facial')
    expect(aSlug('Polvos compactos y sueltos')).toBe('polvos-compactos-y-sueltos')
    expect(aSlug('Ésika')).toBe('esika')
    expect(aSlug('Dream On')).toBe('dream-on')
    expect(aSlug('Ani-K')).toBe('ani-k')
    expect(aSlug('  Labios / Brillos!  ')).toBe('labios-brillos')
  })

  it('maneja valores vacíos o sin caracteres alfanuméricos', () => {
    expect(aSlug('')).toBe('')
    expect(aSlug('   ---  ')).toBe('')
    expect(aSlug(null)).toBe('')
    expect(aSlug(undefined)).toBe('')
  })
})

describe('esSi', () => {
  it('reconoce SI en cualquier combinación de mayúsculas, tildes y espacios (casos LAB-003, BAS-002, LAB-002)', () => {
    expect(esSi('SI')).toBe(true)
    expect(esSi('si')).toBe(true)
    expect(esSi('Sí')).toBe(true)
    expect(esSi('  sí  ')).toBe(true)
    expect(esSi('NO')).toBe(false)
    expect(esSi('no')).toBe(false)
    expect(esSi('')).toBe(false)
  })

  it('maneja casos límite', () => {
    expect(esSi(undefined)).toBe(false)
    expect(esSi(null)).toBe(false)
    expect(esSi(1)).toBe(false)
  })
})

describe('parsearPrecio', () => {
  it('extrae dígitos de precios con formato colombiano (casos LAB-002, LAB-003 y moneda COP)', () => {
    expect(parsearPrecio('$ 18.500')).toBe(18500)
    expect(parsearPrecio('22.000')).toBe(22000)
    expect(parsearPrecio('25000')).toBe(25000)
    expect(parsearPrecio('COP 25.000')).toBe(25000)
    expect(parsearPrecio('$ 25.000 cop')).toBe(25000)
  })

  it('descarta decimales de 1 o 2 dígitos sin multiplicar por 100 (caso POL-001)', () => {
    expect(parsearPrecio('25.000,00')).toBe(25000)
    expect(parsearPrecio('29.900,00')).toBe(29900)
    expect(parsearPrecio('25000.5')).toBe(25000)
    expect(parsearPrecio('$25,000.00')).toBe(25000)
  })

  it('acepta números positivos ya numéricos y redondea decimales', () => {
    expect(parsearPrecio(25000)).toBe(25000)
    expect(parsearPrecio(25000.4)).toBe(25000)
  })

  it('devuelve null ante valores vacíos, cero, negativos o texto inválido (caso RUB-001)', () => {
    expect(parsearPrecio('')).toBeNull()
    expect(parsearPrecio('   ')).toBeNull()
    expect(parsearPrecio('Consultar')).toBeNull()
    expect(parsearPrecio('-5000')).toBeNull()
    expect(parsearPrecio(-5000)).toBeNull()
    expect(parsearPrecio('1e3')).toBeNull()
    expect(parsearPrecio(0)).toBeNull()
    expect(parsearPrecio('0')).toBeNull()
    expect(parsearPrecio('0,00')).toBeNull()
    expect(parsearPrecio('copia 25000')).toBeNull()
    expect(parsearPrecio(null)).toBeNull()
    expect(parsearPrecio(undefined)).toBeNull()
    expect(parsearPrecio(NaN)).toBeNull()
    expect(parsearPrecio(Infinity)).toBeNull()
  })
})

describe('formatearPrecio', () => {
  it('formatea números en pesos colombianos sin decimales', () => {
    const resultado = formatearPrecio(25000)
    expect(resultado).toMatch(/^\$\s?25\.000$/)
    expect(formatearPrecio(18500)).toMatch(/^\$\s?18\.500$/)
    expect(formatearPrecio(0)).toMatch(/^\$\s?0$/)
  })

  it('devuelve "Consultar precio" cuando no hay número válido (caso RUB-001)', () => {
    expect(formatearPrecio(null)).toBe('Consultar precio')
    expect(formatearPrecio(undefined)).toBe('Consultar precio')
    expect(formatearPrecio(NaN)).toBe('Consultar precio')
    expect(formatearPrecio('')).toBe('Consultar precio')
  })
})

describe('normalizarHex', () => {
  it('normaliza códigos con o sin # y de 3 o 6 dígitos a #RRGGBB en mayúsculas (caso LAB-003 Cereza)', () => {
    expect(normalizarHex('#B3122E')).toBe('#B3122E')
    expect(normalizarHex('B5313A')).toBe('#B5313A')
    expect(normalizarHex(' #b3122e ')).toBe('#B3122E')
    expect(normalizarHex('#abc')).toBe('#AABBCC')
    expect(normalizarHex('f0a')).toBe('#FF00AA')
  })

  it('devuelve null ante valores inválidos o vacíos', () => {
    expect(normalizarHex('')).toBeNull()
    expect(normalizarHex(null)).toBeNull()
    expect(normalizarHex(undefined)).toBeNull()
    expect(normalizarHex('#12345')).toBeNull()
    expect(normalizarHex('#GGGGGG')).toBeNull()
    expect(normalizarHex('##B3122E')).toBeNull()
    expect(normalizarHex('rojo')).toBeNull()
  })
})

describe('etiquetaCanonica', () => {
  it('prioriza frecuencia sobre formato de escritura', () => {
    expect(etiquetaCanonica(['Ésika', 'esika', 'esika'])).toBe('esika')
    expect(etiquetaCanonica(['Esika', 'Ésika', 'Ésika'])).toBe('Ésika')
    expect(etiquetaCanonica(['Vogue', 'vogue ', 'Vogue'])).toBe('Vogue')
  })

  it('en empate desempata por mayúscula inicial, luego más tildes y luego la primera', () => {
    expect(etiquetaCanonica(['vogue', 'Vogue'])).toBe('Vogue')
    expect(etiquetaCanonica(['labial', 'Labial'])).toBe('Labial')
    expect(etiquetaCanonica(['Esika', 'Ésika'])).toBe('Ésika')
    expect(etiquetaCanonica(['esika', 'ésika'])).toBe('ésika')
    expect(etiquetaCanonica(['Vogue', 'VOGUE'])).toBe('Vogue')
  })

  it('maneja arreglos vacíos o valores nulos', () => {
    expect(etiquetaCanonica([])).toBe('')
    expect(etiquetaCanonica(null)).toBe('')
    expect(etiquetaCanonica(undefined)).toBe('')
    expect(etiquetaCanonica(['', '  ', null, undefined])).toBe('')
  })
})

describe('normalizarPresentacion', () => {
  it('normaliza unidades reconocidas a minúscula con un espacio', () => {
    expect(normalizarPresentacion('260 Ml')).toBe('260 ml')
    expect(normalizarPresentacion('100Ml')).toBe('100 ml')
    expect(normalizarPresentacion('3.5 G')).toBe('3.5 g')
    expect(normalizarPresentacion('30ML')).toBe('30 ml')
    expect(normalizarPresentacion('8 Ml')).toBe('8 ml')
    expect(normalizarPresentacion('50 gr')).toBe('50 g')
    expect(normalizarPresentacion('50GR')).toBe('50 g')
    expect(normalizarPresentacion('3.4 OZ')).toBe('3.4 oz')
    expect(normalizarPresentacion('1 KG')).toBe('1 kg')
    expect(normalizarPresentacion('1.5 L')).toBe('1.5 l')
    expect(normalizarPresentacion('  2,5  ml ')).toBe('2,5 ml')
  })

  it('devuelve el texto limpio sin modificar cuando no reconoce el patrón', () => {
    expect(normalizarPresentacion('  12   tonos  ')).toBe('12 tonos')
    expect(normalizarPresentacion('Estuche x 3')).toBe('Estuche x 3')
    expect(normalizarPresentacion('250 mg')).toBe('250 mg')
  })

  it('devuelve cadena vacía ante vacío, null o undefined', () => {
    expect(normalizarPresentacion('')).toBe('')
    expect(normalizarPresentacion('   ')).toBe('')
    expect(normalizarPresentacion(null)).toBe('')
    expect(normalizarPresentacion(undefined)).toBe('')
  })
})

describe('limpiarMultilinea', () => {
  it('conserva saltos de línea y limpia espacios extra por línea', () => {
    expect(
      limpiarMultilinea('  CÓMO SE USA \r\n 1.  Aplica  2 gotas.\n\n\n 2. Masajea.  '),
    ).toBe('CÓMO SE USA\n1. Aplica 2 gotas.\n\n2. Masajea.')
    expect(limpiarMultilinea(null)).toBe('')
    expect(limpiarMultilinea('   \n  ')).toBe('')
  })
})
