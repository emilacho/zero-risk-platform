/**
 * 29-nov · GO Lenovo «cada propuesta lleva todas las imágenes que pide su pieza» (Emilio 10:17Z: «sí, tiene que tener todas las imágenes de acuerdo al output y su
 * longitud, especialmente en los momentos clave o escenas clave») · ningún número fijo de la plantilla (`imagenes_generadas_max`) corta imágenes: ni el borrador,
 * ni la dirección visual, ni la imagen final, ni la re-imagen. El freno de gasto del borrador (#1128) sigue: crece al precio medido y frena lo que cuesta más.
 * US$ 0, todo en memoria (ensayo).
 */
import { describe, expect, it } from 'vitest'
import { TODAS_LAS_IMAGENES, topeParaLasImagenesDeLaPieza } from '../imagenes-de-la-pieza'
import { decisionDeReImagenL } from '../orquestador-laminas'
import type { Estado, Plantilla } from '../tipos'

const estado = (refs: string[]): Estado => ({
  ultimo: -1, pasos_ejecutados: 0, gasto_usd: 0, vueltas: {}, fichas: [],
  artefactos: { visual_direction: { version: 1, datos: { imagenes: refs.map((ref) => ({ ref, modo: 'generada' })), refs_generadas: refs } } },
} as unknown as Estado)
const plantilla = (max: number): Plantilla => ({
  tipo: 't', familia: 'f', pasos: [{ clave: 'mirar', tipo: 'codigo', quien: 'sala', funcion: 'mirar', condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: 'x', tope_usd: 0, vuelve_a: { paso: 'imagen', max: 1 } }],
  limites: { tope_encargo_usd: 10, imagenes_generadas_max: max }, indicaciones: {},
} as unknown as Plantilla)

describe('el tope del borrador para lo que pide la pieza', () => {
  it('nunca menos que el del paso; crece con las imágenes al precio dado; sin tope de paso, 0 (nunca gasta sin tope)', () => {
    expect(topeParaLasImagenesDeLaPieza(0.1, 12, 0.02)).toBe(0.24)
    expect(topeParaLasImagenesDeLaPieza(0.48, 3, 0.02)).toBe(0.48)
    expect(topeParaLasImagenesDeLaPieza(0.48, 30, 0.02)).toBe(0.6)
    expect(topeParaLasImagenesDeLaPieza(0, 30, 0.02)).toBe(0)
    expect(topeParaLasImagenesDeLaPieza(Number.NaN, 30, 0.02)).toBe(0)
  })
  it('«todas» no es un número que se pueda alcanzar', () => {
    expect(TODAS_LAS_IMAGENES).toBe(Number.POSITIVE_INFINITY)
    expect(['a', 'b', 'c'].slice(0, TODAS_LAS_IMAGENES)).toEqual(['a', 'b', 'c'])
  })
})

describe('la re-imagen rehace todas las que hay que rehacer', () => {
  const cinco = ['hook', 'problem', 'reframe', 'proof', 'benefit']
  it('con 2 en la plantilla y 5 generadas: sin pedido, las 5; con pedido, las pedidas que son generadas', () => {
    expect(decisionDeReImagenL(estado(cinco), plantilla(2), { razon: 'r' })).toMatchObject({ re_imagen: true, refs: cinco })
    expect(decisionDeReImagenL(estado(cinco), plantilla(2), { razon: 'r' }, ['problem', 'proof', 'benefit', 'no-es'])).toMatchObject({ re_imagen: true, refs: ['problem', 'proof', 'benefit'] })
  })
})
