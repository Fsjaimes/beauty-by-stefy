import { describe, expect, it, vi, afterEach } from 'vitest'
import {
  compararEnTiempoConstante,
  construirParametrosFirma,
  generarFirmaCloudinary,
  onRequest,
  validarCodigo,
} from '../../functions/api/firma-subida.js'

const ENV_PRUEBA = {
  CLAVE_SUBIDA: 'clave-super-secreta',
  CLOUDINARY_API_KEY: '1234567890',
  CLOUDINARY_API_SECRET: 'secreto-prueba',
  VITE_CLOUDINARY_CLOUD: 'beauty-stefy-demo',
}

function crearRequest(metodo, cuerpo, headers = {}) {
  const init = {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  }
  if (cuerpo !== undefined) {
    init.body = typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)
  }
  return new Request('https://ejemplo.pages.dev/api/firma-subida', init)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('generarFirmaCloudinary', () => {
  it('coincide con el vector conocido de la documentación de Cloudinary (orden alfabético independiente de entrada)', async () => {
    // Cadena esperada: eager=w_400,h_300,c_pad|w_260,h_200,c_crop&public_id=sample_image&timestamp=1315060510abcd
    const firma = await generarFirmaCloudinary(
      {
        timestamp: 1315060510,
        public_id: 'sample_image',
        eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop',
      },
      'abcd',
    )
    expect(firma).toBe('bfd09f95f331f558cbd1320e67aa8d488770583e')
  })

  it('coincide con el vector conocido para catalogo/LAB-001', async () => {
    const params = construirParametrosFirma('LAB-001')
    const firma = await generarFirmaCloudinary(
      { ...params, timestamp: 1700000000 },
      'secreto-prueba',
    )
    expect(firma).toBe('65e07e90829bf19f0b293ee6a615e0d41e8f9c54')
  })
})

describe('validarCodigo y compararEnTiempoConstante', () => {
  it('acepta códigos válidos tras trim y mayúsculas y rechaza caracteres raros', () => {
    expect(validarCodigo('LAB-001')).toBe('LAB-001')
    expect(validarCodigo(' lab-001-02 ')).toBe('LAB-001-02')
    expect(validarCodigo('A1')).toBe('A1')

    expect(validarCodigo('')).toBeNull()
    expect(validarCodigo('A')).toBeNull()
    expect(validarCodigo('-LAB-001')).toBeNull()
    expect(validarCodigo('LAB 001')).toBeNull()
    expect(validarCodigo('LAB_001')).toBeNull()
    expect(validarCodigo('../etc/passwd')).toBeNull()
    expect(validarCodigo('LAB/001')).toBeNull()
    expect(validarCodigo('A'.repeat(42))).toBeNull()
    expect(validarCodigo(null)).toBeNull()
  })

  it('compara claves correctamente', async () => {
    expect(await compararEnTiempoConstante('abc123', 'abc123')).toBe(true)
    expect(await compararEnTiempoConstante('abc123', 'abc124')).toBe(false)
    expect(await compararEnTiempoConstante('abc', 'abcdef')).toBe(false)
    expect(await compararEnTiempoConstante('', 'abc')).toBe(false)
  })
})

describe('onRequest (/api/firma-subida)', () => {
  it('devuelve 405 para métodos distintos de POST', async () => {
    const resGet = await onRequest({
      request: crearRequest('GET'),
      env: ENV_PRUEBA,
    })
    expect(resGet.status).toBe(405)
    expect(resGet.headers.get('Allow')).toBe('POST')
  })

  it('devuelve 401 si la clave falta o no coincide', async () => {
    const resSinClave = await onRequest({
      request: crearRequest('POST', { codigo: 'LAB-001' }),
      env: ENV_PRUEBA,
    })
    expect(resSinClave.status).toBe(401)

    const resClaveMala = await onRequest({
      request: crearRequest('POST', { codigo: 'LAB-001' }, { 'X-Clave-Subida': 'incorrecta' }),
      env: ENV_PRUEBA,
    })
    expect(resClaveMala.status).toBe(401)
  })

  it('devuelve 400 si el código tiene caracteres inválidos o JSON malformado', async () => {
    const resRaro = await onRequest({
      request: crearRequest(
        'POST',
        { codigo: '../LAB$001' },
        { 'X-Clave-Subida': ENV_PRUEBA.CLAVE_SUBIDA },
      ),
      env: ENV_PRUEBA,
    })
    expect(resRaro.status).toBe(400)

    const resJsonMalo = await onRequest({
      request: crearRequest('POST', '{invalido', {
        'X-Clave-Subida': ENV_PRUEBA.CLAVE_SUBIDA,
      }),
      env: ENV_PRUEBA,
    })
    expect(resJsonMalo.status).toBe(400)
  })

  it('devuelve 200 con firma válida, parámetros firmados y sin exponer el API secret', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000000 * 1000)

    const res = await onRequest({
      request: crearRequest(
        'POST',
        { codigo: ' lab-001 ' },
        { 'X-Clave-Subida': ENV_PRUEBA.CLAVE_SUBIDA },
      ),
      env: ENV_PRUEBA,
    })
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')

    const texto = await res.text()
    expect(texto).not.toContain(ENV_PRUEBA.CLOUDINARY_API_SECRET)
    expect(texto).not.toContain(ENV_PRUEBA.CLAVE_SUBIDA)

    const datos = JSON.parse(texto)
    expect(datos).toEqual({
      cloudName: 'beauty-stefy-demo',
      apiKey: '1234567890',
      timestamp: 1700000000,
      signature: '65e07e90829bf19f0b293ee6a615e0d41e8f9c54',
      params: {
        allowed_formats: 'jpg,jpeg,png,webp,heic,heif',
        asset_folder: 'catalogo',
        invalidate: 'true',
        overwrite: 'true',
        public_id: 'catalogo/LAB-001',
        transformation: 'c_limit,w_2000,h_2000',
      },
    })
  })

  it('devuelve 500 sin filtrar secretos cuando faltan variables de entorno', async () => {
    const res = await onRequest({
      request: crearRequest('POST', { codigo: 'LAB-001' }, { 'X-Clave-Subida': 'x' }),
      env: {},
    })
    expect(res.status).toBe(500)
    const texto = await res.text()
    expect(texto).not.toContain('CLOUDINARY_API_SECRET')
  })
})
