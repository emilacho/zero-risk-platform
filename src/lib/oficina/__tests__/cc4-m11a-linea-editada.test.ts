/**
 * 29-nov · Sprint 3 · M11a (CC4) · LA LÍNEA EDITADA: rearmar es gratis solo si usa los clips ya pagados, sin alargarlos ni agregar planos.
 * Todo lo que el dueño corrige (orden, cortes, textos, cierre) se revisa contra la línea que guardó la composición. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import type { LineaDeLaPieza } from '../video/motor-composicion'
import { revisarLineaEditada, SEGUNDOS_MINIMOS_DEL_CLIP } from '../video/linea-editada'

const U = (n: number) => `https://almacen.test/videos/req-${n}.mp4`
const ORIGINAL: LineaDeLaPieza = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [1, 2, 3].map((n) => ({ n, url: U(n), cortar_a_s: 4 })),
  textos: [{ desde: 0, hasta: 4, texto: 'Pan del día' }],
  cierre: { titular: 'Reserva hoy', desde: 9.5 },
  subtitulos: [{ desde: 0, hasta: 1, palabras: [{ texto: 'Hola', desde: 0, hasta: 1 }] }],
}
const igual = () => structuredClone(ORIGINAL)

describe('M11a · la línea sin cambios pasa tal cual', () => {
  it('la misma línea: ok, 12 s, los clips no cambian y los subtítulos se conservan', () => {
    const r = revisarLineaEditada(ORIGINAL, igual())
    expect(r).toEqual({ ok: true, linea: ORIGINAL, segundos: 12, cambian_los_clips: false, avisos: [] })
  })
  it('la dirección puede no venir: se toma la del clip pagado', () => {
    const e = igual(); e.clips = e.clips.map(({ n, cortar_a_s }) => ({ n, cortar_a_s }) as never)
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && r.linea.clips.map((c) => c.url)).toEqual([U(1), U(2), U(3)])
  })
})

describe('M11a · reordenar, acortar y quitar: sí, y los subtítulos se vuelven a sacar', () => {
  it('reordenado (3,1,2): ok, cambian los clips, subtítulos fuera con su aviso', () => {
    const e = igual(); e.clips = [e.clips[2], e.clips[0], e.clips[1]]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.linea.clips.map((c) => c.n)).toEqual([3, 1, 2])
    expect(r.cambian_los_clips).toBe(true)
    expect(r.linea.subtitulos).toBeNull()
    expect(r.avisos).toEqual([expect.stringMatching(/subtítulos se vuelven a sacar/)])
  })
  it('acortado el plano 2 a 2.5 s y quitado el 3: 6.5 s', () => {
    const e = igual(); e.clips = [e.clips[0], { ...e.clips[1], cortar_a_s: 2.5 }]; e.cierre = { titular: 'Reserva hoy', desde: 5 }
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && [r.segundos, r.cambian_los_clips]).toEqual([6.5, true])
  })
  it('solo cambian los textos: los clips no cambian y los subtítulos se quedan', () => {
    const e = igual(); e.textos = [{ desde: 1, hasta: 3, texto: '  Pan recién horneado  ' }]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && [r.cambian_los_clips, r.linea.subtitulos, r.linea.textos]).toEqual([false, ORIGINAL.subtitulos, [{ desde: 1, hasta: 3, texto: 'Pan recién horneado' }]])
  })
  it('sin cierre (null): se compone sin cierre', () => {
    const e = igual(); e.cierre = null
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && r.linea.cierre).toBeNull()
  })
  it('el cierre conserva lo de la marca que no se editó (solo cambian titular y segundo)', () => {
    const o = { ...ORIGINAL, cierre: { titular: 'Reserva hoy', desde: 9.5, cuerpo: 'Abierto todo el día' } as LineaDeLaPieza['cierre'] }
    const r = revisarLineaEditada(o, { ...structuredClone(o), cierre: { titular: 'Ven ya', desde: 10 } })
    expect(r.ok && r.linea.cierre).toEqual({ titular: 'Ven ya', desde: 10, cuerpo: 'Abierto todo el día' })
  })
})

describe('M11a · lo que costaría plata o rompe la pieza: no, con todas las razones', () => {
  it('🔴 un plano que no se filmó (n: 4): no', () => {
    const e = igual(); e.clips.push({ n: 4, url: U(4), cortar_a_s: 3 })
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r).toEqual({ ok: false, errores: [expect.stringMatching(/clip 4 no es uno de los ya filmados/)] })
  })
  it('🔴 alargar un clip más allá de lo pagado: no (filmar de nuevo)', () => {
    const e = igual(); e.clips[0].cortar_a_s = 4.5
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/plano 1 pide 4.5 s y su clip pagado da 4 s/)])
  })
  it('🔴 el mismo clip dos veces: no', () => {
    const e = igual(); e.clips = [e.clips[0], e.clips[0]]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores.some((x) => /plano 1 aparece dos veces/.test(x))).toBe(true)
  })
  it('🔴 otra dirección para un clip pagado: no (no se une un archivo ajeno)', () => {
    const e = igual(); e.clips[1].url = 'https://otro.test/x.mp4'
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/plano 2 no trae la dirección de su clip pagado/)])
  })
  it('🔴 un clip pagado sin dirección guardada: no se puede rearmar', () => {
    const o = { ...ORIGINAL, clips: [{ n: 1, url: null, cortar_a_s: 4 }] }
    const r = revisarLineaEditada(o, { ...structuredClone(o), textos: [], cierre: null })
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/no tiene guardada la dirección/)])
  })
  it(`🔴 un clip de menos de ${SEGUNDOS_MINIMOS_DEL_CLIP} s, o sin segundos: no`, () => {
    const e = igual(); e.clips[0].cortar_a_s = 0.5; (e.clips[1] as { cortar_a_s: unknown }).cortar_a_s = 'tres'
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores.length).toBe(2)
  })
  it('🔴 sin clips, o con algo que no es una línea: no', () => {
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), clips: [] }).ok).toBe(false)
    expect(revisarLineaEditada(ORIGINAL, null)).toEqual({ ok: false, errores: [expect.stringMatching(/al menos un clip/)] })
  })
  it('🔴 un texto que pasa del final, vacío o al revés: no, y las tres razones juntas', () => {
    const e = igual(); e.textos = [{ desde: 10, hasta: 13, texto: 'Tarde' }, { desde: 0, hasta: 2, texto: '   ' }, { desde: 3, hasta: 2, texto: 'Al revés' }]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/«Tarde».*termina en 13 s y la pieza dura 12 s/), expect.stringMatching(/texto 2 está vacío/), expect.stringMatching(/«Al revés».*no tiene un tramo válido/)])
  })
  it('🔴 un texto que calzaba en 12 s y deja de calzar al quitar un clip: no', () => {
    const e = igual(); e.clips = [e.clips[0], e.clips[1]]; e.textos = [{ desde: 7, hasta: 9, texto: 'Fin' }]; e.cierre = null
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/termina en 9 s y la pieza dura 8 s/)])
  })
  it('🔴 el cierre en el final o después, o sin titular: no', () => {
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), cierre: { titular: 'Reserva hoy', desde: 12 } }).ok).toBe(false)
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), cierre: { titular: ' ', desde: 9 } }).ok).toBe(false)
  })
})
