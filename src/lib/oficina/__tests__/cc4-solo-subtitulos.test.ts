/**
 * 10-dic · botón «Subtítulos» (CC4) · el armado del video con SOLO subtítulos (el dueño eligió subtítulos y no texto animado):
 * aunque la marca tenga logo y firma, y el guion traiga textos, no se dibuja nada más que los subtítulos.
 */
import { describe, expect, it } from 'vitest'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { disenoDeAnuncio } from '../composicion'

const SUB = [{ desde: 0.2, hasta: 1, palabras: [{ texto: 'Pasa', desde: 0.2, hasta: 0.5 }, { texto: 'y', desde: 0.5, hasta: 1 }] }]
const ENTRADA: EntradaDelVideoCompuesto = {
  planos: [{ n: 1, texto_en_pantalla: 'Pan del día', rol: 'llamado' }], clips: [{ n: 1, cortar_a_s: 4 }], relacion: '9:16', resolucion: '720p', nombre_del_video: 'video-unido.mp4',
  logo: 'data:image/png;base64,AAAA', firma: '@marca', diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), subtitulos: SUB, solo_subtitulos: true,
}

describe('10-dic · botón «Subtítulos» · solo subtítulos', () => {
  it('con logo, firma y texto del guion: solo los subtítulos (sin logo, sin firma, sin textos, sin cierre) y sin avisos', () => {
    const r = armarVideoCompuesto(ENTRADA)
    if (!r.ok) throw new Error(r.motivo)
    expect(r.pedido).toMatchObject({ logo: null, firma: null, textos: [], cierre: null, subtitulos: SUB, segundos: 4, video: 'video-unido.mp4' })
    expect(r.pedido).not.toHaveProperty('animaciones')
    expect(r).toMatchObject({ textos: 0, con_cierre: false, avisos: [] })
  })
  it('(p13 de CC6) un unido sin pista de audio conserva `con_audio: false`; con audio, el pedido no trae el campo', () => {
    const r = armarVideoCompuesto({ ...ENTRADA, con_audio: false })
    if (!r.ok) throw new Error(r.motivo)
    expect(r.pedido.con_audio).toBe(false)
    const c = armarVideoCompuesto(ENTRADA)
    if (!c.ok) throw new Error(c.motivo)
    expect(c.pedido).not.toHaveProperty('con_audio')
  })
  it('sin subtítulos no hay nada que dibujar', () => {
    expect(armarVideoCompuesto({ ...ENTRADA, subtitulos: [] })).toEqual({ ok: false, motivo: 'no hay subtítulos que dibujar' })
    expect(armarVideoCompuesto({ ...ENTRADA, subtitulos: null })).toEqual({ ok: false, motivo: 'no hay subtítulos que dibujar' })
  })
  it('sin la marca, la misma pieza con texto animado sí lleva logo, texto y cierre (control)', () => {
    const r = armarVideoCompuesto({ ...ENTRADA, solo_subtitulos: false })
    if (!r.ok) throw new Error(r.motivo)
    expect(r.pedido.logo).toBe('data:image/png;base64,AAAA')
    expect(r.pedido.cierre).not.toBeNull()
  })
})
