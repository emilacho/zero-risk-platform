/**
 * 01-dic · M16 C2 (CC3) · tramo 4: cada propuesta dice qué planos propone ensayar la mesa y lo que cuesta llevarlos al clip, con la tarifa de lista del modelo.
 * El catálogo tiene UN precio por segundo para todas las rutas: no se inventa un recargo; la cifra que se cobra la da la cotización del proveedor. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { ensayoDeLaPropuesta, traducirPropuestas } from '../video/propuestas'
import { revisarEscena, type EscenaDelPlano } from '../video/ensayo-3d'

const escena = (n: number): EscenaDelPlano => {
  const r = revisarEscena({ plano: n, figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } }, [n])
  if (!r.ok) throw new Error(r.errores.join('; '))
  return r.escena
}
const g = (...ensayados: number[]) => ({ planos: [{ n: 1, desde: 0, hasta: 4 }, { n: 2, desde: 4, hasta: 9 }, { n: 3, desde: 9, hasta: 12 }].map((p) => ({ ...p, se_ve: 'x', ...(ensayados.includes(p.n) ? { ensayo: escena(p.n) } : {}) })) })

describe('el aviso de costo del ensayo en la propuesta', () => {
  it('🔴 sin planos ensayados: no hay aviso', () => {
    expect(ensayoDeLaPropuesta(g(), 0.118)).toBeNull()
  })
  it('🔴 dice qué planos, sus segundos y la tarifa de lista por esos segundos (0.118 × 9 s = US$ 1.06)', () => {
    const e = ensayoDeLaPropuesta(g(1, 2), 0.118)!
    expect(e).toMatchObject({ planos: [1, 2], segundos: 9, precio_usd_s: 0.118, costo_de_lista_usd: 1.06 })
    expect(e.aviso).toBe('Con ensayo 3D, los planos 1, 2 (9 s) van al modelo con el video gris de referencia, que cuesta más que el clip normal (tarifa de lista desde US$ 1.06 por esos 9 s); la cifra exacta la da la cotización del proveedor antes de pedir los clips')
  })
  it('un plano: «el plano N»', () => {
    expect(ensayoDeLaPropuesta(g(3), 0.118)!.aviso).toMatch(/^Con ensayo 3D, el plano 3 \(3 s\)/)
  })
  it('🔴 sin tarifa conocida (null, 0, negativa, NaN): no se inventa una cifra', () => {
    for (const p of [null, undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const e = ensayoDeLaPropuesta(g(1), p)!
      expect(e, String(p)).toMatchObject({ precio_usd_s: null, costo_de_lista_usd: null })
      expect(e.aviso).toMatch(/el modelo no tiene tarifa de lista conocida/)
      expect(e.aviso).not.toMatch(/US\$/)
    }
  })
  it('🔴 traducirPropuestas lo pone en la propuesta que trae ensayos, y no en la que no', () => {
    const json = JSON.stringify({ figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
    const prop = (t: string, ensayo: string) => [`# Propuesta ${t}`, 'Concepto: algo', 'Duración: 8 s', 'Red: Instagram', 'Objetivo: ventas', 'Por qué: porque', '## Plano 1 · 0–4 s', 'Se ve: la clienta entra', ensayo, '## Plano 2 · 4–8 s', 'Se ve: la terraza'].join('\n')
    const r = traducirPropuestas([prop('A', `Ensayo 3D: ${json}`), prop('B', 'Ensayo 3D: ninguno')].join('\n\n'), { objetivo: 2, precioUsdS: 0.118 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.resultado.propuestas.map((p) => p.ensayo?.planos ?? null)).toEqual([[1], null])
    expect(r.resultado.propuestas[0].ensayo?.costo_de_lista_usd).toBe(0.47)
  })
})
