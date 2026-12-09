import { describe, it, expect, afterEach, vi } from 'vitest'
import { imgUrl, imgSrcset } from '../../src/utils/cloudinary.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('cloudinary (sin VITE_CLOUDINARY_CLOUD)', () => {
  it('devuelve /placeholder.svg en desarrollo cuando VITE_CLOUDINARY_CLOUD está vacío', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', '')
    expect(imgUrl('LAB-001')).toBe('/placeholder.svg')
    expect(imgSrcset('LAB-001')).toBe('/placeholder.svg')
  })

  it('devuelve /placeholder.svg si el código está vacío, null o undefined', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'mi-cloud')
    expect(imgUrl('')).toBe('/placeholder.svg')
    expect(imgUrl(null)).toBe('/placeholder.svg')
    expect(imgUrl(undefined)).toBe('/placeholder.svg')
    expect(imgSrcset('')).toBe('/placeholder.svg')
    expect(imgSrcset(null)).toBe('/placeholder.svg')
  })
})

describe('cloudinary (con VITE_CLOUDINARY_CLOUD configurado)', () => {
  it('genera la URL cuadrada con c_pad y b_auto con fallback placeholder y ancho por defecto 400 (DES-023 y SOM-001)', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'beauty-stefy')
    expect(imgUrl('DES-023', 400)).toBe(
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_400,h_400,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/DES-023',
    )
    expect(imgUrl('SOM-001')).toBe(
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_400,h_400,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/SOM-001',
    )
    expect(imgUrl('LAB-001-01', 800)).toBe(
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_800,h_800,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/LAB-001-01',
    )
  })

  it('codifica el código con encodeURIComponent', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'beauty-stefy')
    expect(imgUrl('LAB 001/extra?v=1', 200)).toBe(
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_200,h_200,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/LAB%20001%2Fextra%3Fv%3D1',
    )
  })

  it('genera la cadena srcset para los anchos por defecto [200, 400, 800] y personalizados', () => {
    vi.stubEnv('VITE_CLOUDINARY_CLOUD', 'beauty-stefy')
    const base =
      'https://res.cloudinary.com/beauty-stefy/image/upload/w_ANCHO,h_ANCHO,c_pad,b_auto,f_auto,q_auto,d_catalogo:placeholder.png/catalogo/LAB-001'

    expect(imgSrcset('LAB-001')).toBe(
      [
        `${base.replaceAll('ANCHO', '200')} 200w`,
        `${base.replaceAll('ANCHO', '400')} 400w`,
        `${base.replaceAll('ANCHO', '800')} 800w`,
      ].join(', '),
    )

    expect(imgSrcset('LAB-001', [300, 600])).toBe(
      [
        `${base.replaceAll('ANCHO', '300')} 300w`,
        `${base.replaceAll('ANCHO', '600')} 600w`,
      ].join(', '),
    )
  })
})
