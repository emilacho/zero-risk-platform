import { describe, expect, it } from 'vitest'
import { CATALOGO_DE_HERRAMIENTAS, catalogoParaElDirector, codigosSinCamino, herramientaDelCatalogo, precioEnPalabras } from '../documento-maestro/catalogo'
import { costoDelDocumento, costoReal, precioDeLaFila } from '../documento-maestro/costo'
import { COSTO_IMAGEN_CON_FOTO_USD, VARIAS } from '../../estudio/catalogo'
import { FICHAS_POR_OMISION, MODELO_APROBADO } from '../../video/parametros'
import { OPENAI_TTS_USD_POR_MINUTO } from '../../voz/biblioteca'
import { TOPE_DE_LA_MIRADA_USD } from '../plantillas/video-mesa'

/** copia del contrato de CC1 (`SIN_CAMINO_SEGUN_EL_LISTADO_1`) + F4 (Jefatura, fuera del sprint) */
const SIN_CAMINO_ESPERADO = ['A5', 'A8', 'A10', 'A11', 'A12', 'A13', 'B12', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C9', 'D2', 'D7', 'D8', 'F4']

describe('catálogo vivo · los códigos del Listado 1', () => {
  it('tiene los 56 códigos, sin repetir, con el grupo de su letra', () => {
    const esperados = [['A', 13], ['B', 13], ['C', 9], ['D', 8], ['E', 8], ['F', 5]].flatMap(([l, n]) => Array.from({ length: n as number }, (_, i) => `${l}${i + 1}`))
    expect(CATALOGO_DE_HERRAMIENTAS.map((h) => h.codigo)).toEqual(esperados)
    for (const h of CATALOGO_DE_HERRAMIENTAS) expect(h.grupo).toBe(h.codigo[0])
  })
  it('lo que no tiene camino coincide con el contrato de CC1', () => {
    expect(codigosSinCamino()).toEqual(SIN_CAMINO_ESPERADO)
  })
  it('todo reemplazo existe y tiene camino', () => {
    for (const h of CATALOGO_DE_HERRAMIENTAS.filter((x) => x.reemplazo)) {
      const r = herramientaDelCatalogo(h.reemplazo as string)
      expect(r, h.codigo).not.toBeNull()
      expect(r!.camino, h.codigo).not.toBe('no')
    }
  })
  it('los precios salen del código vivo, no de una copia', () => {
    expect(herramientaDelCatalogo('A6')!.precio).toEqual({ unidad: 'por_segundo', usd: FICHAS_POR_OMISION[MODELO_APROBADO].precio_usd_s })
    expect(herramientaDelCatalogo('A5')!.precio).toMatchObject({ usd: VARIAS.precio_usd })
    expect(herramientaDelCatalogo('C5')!.precio).toEqual({ unidad: 'por_minuto', usd: OPENAI_TTS_USD_POR_MINUTO })
    expect(herramientaDelCatalogo('B8')!.precio).toEqual({ unidad: 'por_pieza', usd: TOPE_DE_LA_MIRADA_USD })
    expect(herramientaDelCatalogo('A1')!.precio).toMatchObject({ usd: +(COSTO_IMAGEN_CON_FOTO_USD * 1.5).toFixed(4) })
  })
  it('un código que no existe da null', () => {
    expect(herramientaDelCatalogo('Z9')).toBeNull()
  })
  it('el texto del director nombra el reemplazo y deja fuera E y F', () => {
    const t = catalogoParaElDirector()
    expect(t).toContain('A8 · Kling o3')
    expect(t).toContain('NO se puede pedir hoy → reemplazo A6')
    expect(t).toContain('A6 · Video · Seedance 2.5')
    expect(t).toContain('US$ 0,118 por segundo')
    expect(t).not.toContain('E2 ·')
    expect(t).not.toContain('F5 ·')
    // 23-dic (Lenovo 17:05Z) · ya no hay sección de Riesgos: lo que no tiene camino ni reemplazo va como faltante en el inventario
    expect(t).not.toMatch(/riesgo/i)
  })
  it('el precio en palabras', () => {
    expect(precioEnPalabras({ unidad: 'gratis' })).toBe('gratis')
    expect(precioEnPalabras({ unidad: 'sin_precio', motivo: 'x' })).toBe('sin precio (x)')
    expect(precioEnPalabras({ unidad: 'por_pieza', usd: 3.1 })).toBe('≈ US$ 3,1 por pieza')
  })
})

describe('sección 9 · costo del documento', () => {
  const S = FICHAS_POR_OMISION[MODELO_APROBADO].precio_usd_s as number
  it('video por segundo, imagen por cantidad, gratis en 0', () => {
    const c = costoDelDocumento([
      { plano: 1, herramienta: 'A6', duracion_s: 5 },
      { plano: 2, herramienta: 'A2', duracion_s: 0, cantidad: 3 },
      { plano: 3, herramienta: 'B1', duracion_s: 0 },
    ], 45)
    const img = herramientaDelCatalogo('A2')!.precio as { usd: number }
    expect(c.filas.map((f) => f.usd)).toEqual([+(S * 5).toFixed(4), +(img.usd * 3).toFixed(4), 0])
    expect(c.total_usd).toBe(+(S * 5 + img.usd * 3).toFixed(4))
    expect(c.completo).toBe(true)
    expect(c.cabe_en_el_tope).toBe(true)
    expect(c.por_fila).toHaveLength(3)
  })
  it('lo que se cobra por pieza se cuenta una sola vez', () => {
    const c = costoDelDocumento([
      { plano: 1, herramienta: 'B8', duracion_s: 4 },
      { plano: 2, herramienta: 'B8', duracion_s: 4 },
    ], 45)
    expect(c.filas.map((f) => f.estado)).toEqual(['con_precio', 'ya_contada'])
    expect(c.total_usd).toBe(TOPE_DE_LA_MIRADA_USD)
  })
  it('pasarse del tope dice que no cabe, con margen negativo', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A6', duracion_s: 30 }], 1)
    expect(c.cabe_en_el_tope).toBe(false)
    expect(c.margen_usd).toBeLessThan(0)
  })
  it('justo en el tope cabe', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A6', duracion_s: 10 }], +(S * 10).toFixed(4))
    expect(c.cabe_en_el_tope).toBe(true)
    expect(c.margen_usd).toBe(0)
  })
  it('sin precio o sin duración: la fila queda null y el tope no se juzga', () => {
    const c = costoDelDocumento([
      { plano: 1, herramienta: 'A7', duracion_s: 5 },
      { plano: 2, herramienta: 'A6', duracion_s: 0 },
      { plano: 3, herramienta: 'B1', duracion_s: 0 },
    ], 45)
    expect(c.filas[0]).toMatchObject({ usd: null, estado: 'sin_precio' })
    expect(c.filas[1]).toMatchObject({ usd: null, estado: 'sin_precio', motivo: 'la fila no trae duración' })
    expect(c.sin_precio).toEqual([1, 2])
    expect(c.completo).toBe(false)
    expect(c.cabe_en_el_tope).toBeNull()
    expect(c.por_fila).toEqual([{ plano: 3, usd: 0 }])
  })
  it('cantidad inválida no se adivina (cero o con decimales)', () => {
    expect(costoDelDocumento([{ plano: 1, herramienta: 'A1', duracion_s: 0, cantidad: 0 }], 45).filas[0].usd).toBeNull()
    expect(costoDelDocumento([{ plano: 1, herramienta: 'A1', duracion_s: 0, cantidad: 1.5 }], 45).filas[0].usd).toBeNull()
  })
  it('por minuto divide los segundos entre 60', () => {
    const c5 = herramientaDelCatalogo('C5')!
    expect(precioDeLaFila(c5, { plano: 1, herramienta: 'C5', duracion_s: 30 }, new Set())).toEqual({ usd: +(OPENAI_TTS_USD_POR_MINUTO / 2).toFixed(4), estado: 'con_precio' })
  })
  it('herramienta sin camino: se cotiza con su reemplazo y queda marcada', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A8', duracion_s: 5 }], 45)
    expect(c.filas[0]).toMatchObject({ cotizada_con: 'A6', usd: +(S * 5).toFixed(4), estado: 'sin_camino' })
    expect(c.sin_camino).toEqual([1])
    expect(c.completo).toBe(true)
  })
  it('🟡 CC6 h19 · sin reemplazo en la fila, manda el del catálogo (A5 → A1)', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A5', duracion_s: 0, cantidad: 2 }], 45)
    expect(herramientaDelCatalogo('A5')!.reemplazo).toBe('A1')
    expect(c.filas[0]).toMatchObject({ cotizada_con: 'A1', usd: +((herramientaDelCatalogo('A1')!.precio as { usd: number }).usd * 2).toFixed(4), estado: 'sin_camino' })
    expect(c.completo).toBe(true)
  })
  it('el reemplazo que escribió el director manda sobre el del catálogo', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A5', duracion_s: 0, reemplazo: 'A3' }], 45)
    expect(c.filas[0].cotizada_con).toBe('A3')
  })
  it('sin camino y sin reemplazo: sin cifra, el documento queda incompleto y no «cabe»', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'C2', duracion_s: 15 }], 45)
    expect(c.filas[0]).toMatchObject({ usd: null, estado: 'sin_camino', cotizada_con: null })
    expect(c.completo).toBe(false)
    expect(c.cabe_en_el_tope).toBeNull()
  })
  it('🟡 CC6 · un reemplazo escrito en texto (no es código) no cuesta 0 ni «cabe»', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A5', duracion_s: 0, cantidad: 30, reemplazo: 'una imagen fija con gpt-image (A1)' }], 1)
    expect(c.filas[0]).toMatchObject({ usd: null, estado: 'sin_camino', cotizada_con: null })
    expect(c.filas[0].motivo).toContain('no es un código del catálogo')
    expect(c.completo).toBe(false)
    expect(c.cabe_en_el_tope).toBeNull()
    const conCodigo = costoDelDocumento([{ plano: 1, herramienta: 'A5', duracion_s: 0, cantidad: 30, reemplazo: 'A1' }], 1)
    expect(conCodigo.cabe_en_el_tope).toBe(false)
  })
  it('🟡 CC6 · un reemplazo apagado señala la fila como apagada', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'D2', duracion_s: 5, reemplazo: 'D3' }], 45)
    expect(c.filas[0]).toMatchObject({ cotizada_con: 'D3', usd: 1.15 })
    expect(c.apagadas).toEqual([1])
  })
  it('un reemplazo que tampoco tiene camino no se cotiza', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'A8', duracion_s: 5, reemplazo: 'A12' }], 45)
    expect(c.filas[0]).toMatchObject({ usd: null, cotizada_con: null })
    expect(c.completo).toBe(false)
  })
  it('código desconocido: incompleto', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'Z1', duracion_s: 5 }], 45)
    expect(c.desconocidas).toEqual([1])
    expect(c.sin_precio).toEqual([])
    expect(c.completo).toBe(false)
  })
  it('lo apagado cuesta y queda señalado', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'D3', duracion_s: 8 }], 45)
    expect(c.apagadas).toEqual([1])
    expect(c.total_usd).toBe(1.15)
  })
  it('una voz de pago sin camino (C5) y sin reemplazo queda sin cifra', () => {
    const c = costoDelDocumento([{ plano: 1, herramienta: 'C5', duracion_s: 30 }], 45)
    expect(c.filas[0]).toMatchObject({ usd: null, estado: 'sin_camino' })
    expect(c.sin_precio).toEqual([1])
  })
})

describe('sección 9 · lo real al cerrar', () => {
  it('suma lo real y dice qué falta', () => {
    expect(costoReal([{ plano: 1, costo_usd_real: 0.59 }, { plano: 2 }, { plano: 3, costo_usd_real: 0.1 }])).toEqual({ total_usd: 0.69, completo: false, faltan: [2] })
    expect(costoReal([{ plano: 1, costo_usd_real: 0 }])).toEqual({ total_usd: 0, completo: true, faltan: [] })
  })
  it('🟡 CC6 h11 · un costo real NaN cuenta como faltante y no ensucia el total', () => {
    expect(costoReal([{ plano: 1, costo_usd_real: 0.5 }, { plano: 2, costo_usd_real: Number.NaN }])).toEqual({ total_usd: 0.5, completo: false, faltan: [2] })
  })
})
