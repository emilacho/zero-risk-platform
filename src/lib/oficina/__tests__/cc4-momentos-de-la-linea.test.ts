/**
 * 22-dic · S4-01 (rediseño de #1405 con CC1 y CC3) · `momentosDeLaLinea`: dónde cae cada gesto del sujeto, con la forma que pidió CC3
 * (`plano`, `en_s` dentro del plano, `tipo` fijo). Puro, sin red.
 */
import { describe, expect, it } from 'vitest'
import { DIBUJO_DEL_SUJETO, momentosDeLaLinea, TIPOS_DE_MOMENTO, type PlanoConMomentos } from '../video/momentos-de-la-linea'

const SUJETO = { anticipa_s: 0.4, arranca_s: 0.8, frena_s: 2.5 }
const PLANOS: PlanoConMomentos[] = [
  { n: 1, desde: 0, hasta: 3, sujeto: SUJETO },
  { n: 2, desde: 3, hasta: 6, sujeto: { anticipa_s: 0.2, arranca_s: 1, frena_s: 2 } },
  { n: 3, desde: 6, hasta: 9 },
]
const dib = (...ns: number[]) => ns.map((n) => ({ n, id: DIBUJO_DEL_SUJETO }))

describe('momentosDeLaLinea', () => {
  it('🔴 los nombres que acordamos con CC1 y CC3', () => {
    expect(TIPOS_DE_MOMENTO).toEqual(['anticipa', 'arranca', 'frena'])
    expect(DIBUJO_DEL_SUJETO).toBe('movimiento_del_sujeto')
  })
  it('🔴 un momento de cada tipo por plano dibujado, con en_s DENTRO del plano, ordenados por plano y segundo', () => {
    expect(momentosDeLaLinea(PLANOS, dib(2, 1))).toEqual([
      { plano: 1, en_s: 0.4, tipo: 'anticipa' }, { plano: 1, en_s: 0.8, tipo: 'arranca' }, { plano: 1, en_s: 2.5, tipo: 'frena' },
      { plano: 2, en_s: 0.2, tipo: 'anticipa' }, { plano: 2, en_s: 1, tipo: 'arranca' }, { plano: 2, en_s: 2, tipo: 'frena' },
    ])
  })
  it('🔴 si en ese plano ganó la cámara (el sujeto no se dibujó), no hay momentos; otros dibujos no cuentan', () => {
    expect(momentosDeLaLinea(PLANOS, dib(2)).map((m) => m.plano)).toEqual([2, 2, 2])
    expect(momentosDeLaLinea(PLANOS, [{ n: 1, id: 'empuje_motivado' }, { n: 2, id: 'contador' }])).toEqual([])
    expect(momentosDeLaLinea(PLANOS, [])).toEqual([])
  })
  it('🔴 plano dibujado sin sujeto, o repetido: nada de más', () => {
    expect(momentosDeLaLinea(PLANOS, dib(3))).toEqual([])
    expect(momentosDeLaLinea([PLANOS[0], { ...PLANOS[0], sujeto: { anticipa_s: 0, arranca_s: 0.1, frena_s: 0.2 } }], dib(1))).toHaveLength(3)
  })
  it('🔴 se mide contra el plano REAL (cortado): lo que cae fuera no va; el borde sí; plano vacío o al revés, nada', () => {
    const corto = [{ ...PLANOS[0], hasta: 1 }]
    expect(momentosDeLaLinea(corto, dib(1)).map((m) => m.tipo)).toEqual(['anticipa', 'arranca'])
    expect(momentosDeLaLinea([{ ...PLANOS[0], hasta: 2.5 }], dib(1)).map((m) => m.tipo)).toEqual(['anticipa', 'arranca', 'frena'])
    expect(momentosDeLaLinea([{ ...PLANOS[0], hasta: 0 }], dib(1))).toEqual([])
    expect(momentosDeLaLinea([{ n: 1, desde: 2, hasta: 2, sujeto: { anticipa_s: 0, arranca_s: 0, frena_s: 0 } }], dib(1))).toEqual([])
  })
  it('🔴 segundos negativos o no numéricos no van; los demás del plano sí, y se redondean a 4 decimales', () => {
    const raro = [{ n: 1, desde: 0, hasta: 3, sujeto: { anticipa_s: -0.1, arranca_s: Number.NaN, frena_s: 1.234567 } }]
    expect(momentosDeLaLinea(raro, dib(1))).toEqual([{ plano: 1, en_s: 1.2346, tipo: 'frena' }])
  })
  it('🔴 si la hoja trae los segundos desordenados, salen ordenados por segundo', () => {
    const al_reves = [{ n: 4, desde: 0, hasta: 3, sujeto: { anticipa_s: 2, arranca_s: 1, frena_s: 0.5 } }]
    expect(momentosDeLaLinea(al_reves, dib(4)).map((m) => m.tipo)).toEqual(['frena', 'arranca', 'anticipa'])
    expect(momentosDeLaLinea([PLANOS[1], PLANOS[0]], dib(1, 2)).map((m) => `${m.plano}@${m.en_s}`)).toEqual(['1@0.4', '1@0.8', '1@2.5', '2@0.2', '2@1', '2@2'])
  })
})
