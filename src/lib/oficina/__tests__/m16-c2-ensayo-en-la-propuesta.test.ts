/**
 * 01-dic · M16 C2 (CC3) · tramo 4: cada propuesta dice qué planos propone ensayar la mesa y lo que cuesta llevarlos al clip.
 * 10-dic · #12 (RESPUESTA de Lenovo 19:58Z, opción 2): la cifra es el EXTRA por el video de referencia, con la tarifa con video del proveedor (seedance-2.5 a 720p:
 * 0,3264 − 0,2647 = 0,0617 US$/s, leídas del /estimate real del 10-dic); sin ese extra, el aviso no da cifra. La que se cobra la da la cotización del proveedor. US$ 0.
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
    expect(ensayoDeLaPropuesta(g(), 0.0617)).toBeNull()
  })
  it('🔴 dice qué planos, sus segundos y CUÁNTO MÁS cuesta la pieza, con coma decimal (0,0617 × 9 s = US$ 0,56)', () => {
    const e = ensayoDeLaPropuesta(g(1, 2), 0.0617)!
    expect(e).toMatchObject({ planos: [1, 2], segundos: 9, extra_usd_s: 0.0617, costo_de_lista_usd: 0.56 })
    expect(e.aviso).toBe('Con ensayo 3D, los planos 1, 2 (9 s) van al modelo con el video gris de referencia, que cuesta unos US$ 0,56 más por la pieza (tarifa de lista); la cifra exacta la da la cotización del proveedor antes de pedir los clips')
  })
  it('un plano: «el plano N»', () => {
    expect(ensayoDeLaPropuesta(g(3), 0.0617)!.aviso).toMatch(/^Con ensayo 3D, el plano 3 \(3 s\)/)
  })
  it('🔴 sin el extra (null, 0, negativo, NaN): no se inventa una cifra, pero se dice que cuesta más', () => {
    for (const p of [null, undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const e = ensayoDeLaPropuesta(g(1), p)!
      expect(e, String(p)).toMatchObject({ extra_usd_s: null, costo_de_lista_usd: null })
      expect(e.aviso).toBe('Con ensayo 3D, el plano 1 (4 s) va al modelo con el video gris de referencia, que cuesta más que el clip normal; la cifra exacta la da la cotización del proveedor antes de pedir los clips')
      expect(e.aviso).not.toMatch(/US\$/)
    }
  })
  it('🔴 traducirPropuestas lo pone en la propuesta que trae ensayos, y no en la que no', () => {
    const json = JSON.stringify({ figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
    const prop = (t: string, ensayo: string) => [`# Propuesta ${t}`, 'Concepto: algo', 'Duración: 8 s', 'Red: Instagram', 'Objetivo: ventas', 'Por qué: porque', '## Plano 1 · 0–4 s', 'Se ve: la clienta entra', ensayo, '## Plano 2 · 4–8 s', 'Se ve: la terraza'].join('\n')
    const r = traducirPropuestas([prop('A', `Ensayo 3D: ${json}`), prop('B', 'Ensayo 3D: ninguno')].join('\n\n'), { objetivo: 2, extraEnsayoUsdS: 0.0617 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.resultado.propuestas.map((p) => p.ensayo?.planos ?? null)).toEqual([[1], null])
    expect(r.resultado.propuestas[0].ensayo?.costo_de_lista_usd).toBe(0.25)
  })
})
