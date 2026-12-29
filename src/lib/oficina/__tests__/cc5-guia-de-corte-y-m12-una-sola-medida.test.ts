/**
 * 29-dic · aviso de CC5 (plan de CC7 22-dic, punto 9; CC7 14:50Z: «va en tu rama de la guía de corte»):
 * los silencios de la guía de corte (S4-14 (3)) y las pausas de las reglas del editor (M12, #1395) son LA MISMA medida.
 * Un solo número (PAUSA_LARGA_S, Emilio 21-dic 21:35Z «pausas > 0,8 s») y una sola comparación (esPausaLarga): mover uno mueve los dos.
 * US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SILENCIO_QUE_SE_CORTA_S, silenciosDelClip } from '../video/guia-de-corte'
import { esPausaLarga, medirElHabla, PAUSA_LARGA_S } from '../video/reglas-del-editor'

const w = (texto: string, desde: number, hasta: number) => ({ texto, desde, hasta })
/** los silencios de la guía ENTRE palabras (la guía también mira antes de la primera y después de la última; M12 no) */
const entrePalabras = (palabras: ReturnType<typeof w>[]) => {
  const ps = [...palabras].sort((a, b) => a.desde - b.desde)
  return silenciosDelClip({ duracion_s: ps[ps.length - 1].hasta, palabras: ps }).filter((s) => s.desde >= ps[0].hasta - 1e-9)
}

describe('guía de corte y M12 · una sola medida', () => {
  it('🔴 el número de la guía ES el de M12 (0,8 s de Emilio)', () => {
    expect(SILENCIO_QUE_SE_CORTA_S).toBe(PAUSA_LARGA_S)
    expect(PAUSA_LARGA_S).toBe(0.8)
  })

  it('🔴 la guía no tiene número ni comparación propios: lee los de M12 (un 0,8 escrito a mano daría el mismo valor hoy y se separaría mañana)', () => {
    const codigo = readFileSync(join(__dirname, '../video/guia-de-corte.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(codigo).toMatch(/SILENCIO_QUE_SE_CORTA_S\s*=\s*PAUSA_LARGA_S\b/)
    expect(codigo).not.toMatch(/\b0\.8\b/)
    expect(codigo).not.toMatch(/[<>]=?\s*SILENCIO_QUE_SE_CORTA_S|SILENCIO_QUE_SE_CORTA_S\s*[<>]/)
    expect(codigo.match(/esPausaLarga\(/g)?.length).toBe(2)
  })

  it('🔴 la comparación: redondea a centésimas y pide MÁS de 0,8 s', () => {
    expect(3.7 - 2.9).toBeGreaterThan(0.8) // el resto de coma flotante que antes contaba en la guía y no en M12
    expect(esPausaLarga(3.7 - 2.9)).toBe(false)
    expect(esPausaLarga(0.8)).toBe(false)
    expect(esPausaLarga(0.81)).toBe(true)
    expect(esPausaLarga(0.804)).toBe(false)
    expect(esPausaLarga(0.806)).toBe(true)
  })

  it.each([
    ['el resto de coma flotante (2,9 → 3,7)', [w('hola', 2.1, 2.9), w('a', 3.7, 4.0)]],
    ['justo 0,8 s', [w('a', 0, 1), w('b', 1.8, 2)]],
    ['0,81 s', [w('a', 0, 1), w('b', 1.81, 2)]],
    ['varias, mezcladas y desordenadas', [w('d', 6.1, 6.5), w('a', 0.2, 0.9), w('b', 1.2, 1.5), w('c', 2.31, 3.0), w('e', 7.3, 8)]],
  ])('🔴 en el mismo clip, la guía y M12 marcan los mismos huecos entre palabras · %s', (_n, palabras) => {
    const m12 = medirElHabla(palabras).pausas.map((p) => [p.desde, p.hasta])
    const guia = entrePalabras(palabras).map((s) => [s.desde, s.hasta])
    expect(guia.map(([a, b]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10])).toEqual(m12.map(([a, b]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10]))
  })

  it('🔴 la guía también ve el silencio de las puntas (antes de la primera palabra y al final), con la misma medida', () => {
    expect(silenciosDelClip({ duracion_s: 5, palabras: [w('a', 0.81, 1), w('b', 1.2, 4.2)] })).toEqual([{ desde: 0, hasta: 0.8 }])
    expect(silenciosDelClip({ duracion_s: 5, palabras: [w('a', 0.8, 1), w('b', 1.2, 4.2)] })).toEqual([])
  })
})
