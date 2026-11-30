/**
 * 30-nov · añadido a M1 · decisión de Emilio 29-nov 16:40Z (REPASO §5, reel 10) · CC1.
 *  · Las imágenes de referencia NO son ni el primer ni el último cuadro del clip.
 *  · Un video de referencia dice para qué sirve, qué nunca se dibuja de él y qué tramo no se copia.
 * US$ 0: puro.
 */
import { describe, expect, it } from 'vitest'
import { traducirGuion } from '../video/guion'
import { fichasDeLaPieza, referenciasDelPlano, soloReferencia } from '../video/ficha'
import { pedidosPorPlano } from '../video/planos'
import { instante, textoDelVideoDeReferencia, type VideoDeReferencia } from '../video/video-de-referencia'
import type { FotoEtiquetada } from '../fotos'

const U = (x: string) => `https://almacen.example/fotos/${x}.jpg`
const IC = (n: number) => `https://almacen.example/clave/p${n}.png`

const HOJA = [
  '## Personajes',
  '- **Ana**: mujer de 40 años, delantal verde · Fotos: foto:ana-frente, foto:ana-perfil',
  '- Luis — niño de 8 años, camiseta amarilla',
  '## Plano 1 · 0–4 s', 'Se ve: Ana abre la puerta', 'Personajes: Ana',
  '## Plano 2 · 4–9 s', 'Se ve: Luis corre', 'Personajes: Luis',
  '## Plano 3 · 9–14 s', 'Se ve: Ana le sirve a Luis', 'Personajes: Ana y Luis',
  '## Audio', 'olas',
].join('\n')

describe('las imágenes de referencia no son primer ni último cuadro', () => {
  const g = traducirGuion(HOJA)
  const fotos: Record<string, string> = { 'ana-frente': U('ana-frente'), 'ana-perfil': U('ana-perfil') }
  const fichas = fichasDeLaPieza({ personajes: g.personajes, planos: g.planos, buscarFoto: (id) => fotos[id] ?? null, imagenesClave: [1, 2, 3].map((n) => ({ n, url: IC(n) })) })

  it('🔴 con primer cuadro: las referencias empiezan en la imagen 2 y se dice que nunca abren ni cierran el clip', () => {
    const r = referenciasDelPlano(g.planos[0], fichas, IC(1))
    expect(r.urls).toEqual([U('ana-frente'), U('ana-perfil')])
    expect(r.texto.startsWith('Image 1 is the opening frame of this shot')).toBe(true)
    expect(r.texto.endsWith(' Images 2-3 are references only: never the first or last frame of this shot.')).toBe(true)
  })
  it('🔴 sin primer cuadro: empiezan en la imagen 1', () => {
    const r = referenciasDelPlano(g.planos[0], fichas, null)
    expect(r.texto.endsWith(' Images 1-2 are references only: never the first or last frame of this shot.')).toBe(true)
  })
  it('🔴 una sola referencia: en singular y con su número', () => {
    expect(soloReferencia(1, 2)).toBe(' Image 2 is a reference only: never the first or last frame of this shot.')
    expect(soloReferencia(3, 2)).toBe(' Images 2-4 are references only: never the first or last frame of this shot.')
    expect(soloReferencia(0, 2)).toBe('')
  })
  it('🔴 un plano sin imagen de referencia no lleva la frase (no hay nada que no sea primer cuadro)', () => {
    const r = referenciasDelPlano(g.planos[1], fichas, IC(2))
    expect(r.urls).toEqual([])
    expect(r.texto).not.toContain('references only')
    expect(r.texto).not.toContain('reference only')
  })
  it('🔴 llega al pedido del clip, con el número de la última imagen que de verdad viaja', () => {
    const ft: FotoEtiquetada[] = [{ id: 'ana-frente', url: U('ana-frente'), origen: 'propia' }, { id: 'ana-perfil', url: U('ana-perfil'), origen: 'propia' }]
    const r = pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' }, fotos: ft, clave: 'k', relacion: '9:16', imagenesClave: [1, 2, 3].map((n) => ({ n, url: IC(n) })) })
    if (!r.ok) throw new Error(r.errores.join(' · '))
    const p3 = r.pedidos[2]
    expect(p3.referencias).toHaveLength(3)
    expect(p3.prompt).toContain('Images 2-4 are references only: never the first or last frame of this shot.')
    expect(r.pedidos[1].prompt).not.toContain('references only')
  })
})

describe('un video de referencia dice para qué sirve, qué no dibujar y qué tramo no copiar (reel 10)', () => {
  const PREVIS: VideoDeReferencia = {
    que_es: 'a grey 3D blocking previs',
    usos: ['camara', 'tiempos', 'encuadre', 'puesta', 'movimiento'],
    nunca_dibujar: ['its grey figures', 'its grey boat', 'its grey sand', 'its grey water'],
    no_copiar: [{ desde_s: 8.4, hasta_s: 10.2, que: "the camera sees only the back of the blue figure's head" }],
  }
  it('🔴 arma las tres partes, en ese orden', () => {
    const r = textoDelVideoDeReferencia(PREVIS)
    if (!r.ok) throw new Error(r.errores.join(' · '))
    expect(r.texto).toBe(
      'Video 1 is a grey 3D blocking previs. Use it only for the camera path, timing, framing, staging and the movement of what moves.'
      + ' Never render its grey figures, its grey boat, its grey sand and its grey water.'
      + " In Video 1, from 0:08.4 to 0:10.2, the camera sees only the back of the blue figure's head. Do not copy that.",
    )
  })
  it('usa el número que se le da y acepta un solo uso, sin tramos', () => {
    const r = textoDelVideoDeReferencia({ indice: 2, que_es: 'a phone recording of the room', usos: ['camara'], nunca_dibujar: ['the people in it'] })
    expect(r).toEqual({ ok: true, texto: 'Video 2 is a phone recording of the room. Use it only for the camera path. Never render the people in it.' })
  })
  it('🔴 sin para qué sirve, sin qué no dibujar o sin qué es: no arma el texto (el modelo lo copiaría entero)', () => {
    const sinUso = textoDelVideoDeReferencia({ ...PREVIS, usos: [] })
    expect(sinUso.ok).toBe(false)
    if (!sinUso.ok) expect(sinUso.errores.join(' ')).toContain('para qué sirve')
    const sinNunca = textoDelVideoDeReferencia({ ...PREVIS, nunca_dibujar: ['  '] })
    expect(sinNunca.ok).toBe(false)
    if (!sinNunca.ok) expect(sinNunca.errores.join(' ')).toContain('no se dibuja nunca')
    expect(textoDelVideoDeReferencia({ ...PREVIS, que_es: ' ' }).ok).toBe(false)
  })
  it('🔴 un tramo al revés, sin descripción o un uso inventado se rechazan', () => {
    expect(textoDelVideoDeReferencia({ ...PREVIS, no_copiar: [{ desde_s: 10, hasta_s: 8, que: 'x' }] }).ok).toBe(false)
    expect(textoDelVideoDeReferencia({ ...PREVIS, no_copiar: [{ desde_s: 1, hasta_s: 2, que: ' ' }] }).ok).toBe(false)
    expect(textoDelVideoDeReferencia({ ...PREVIS, no_copiar: [{ desde_s: -1, hasta_s: 2, que: 'x' }] }).ok).toBe(false)
    expect(textoDelVideoDeReferencia({ ...PREVIS, usos: ['color' as never] }).ok).toBe(false)
    expect(textoDelVideoDeReferencia({ ...PREVIS, indice: 0 }).ok).toBe(false)
  })
  it('el instante se escribe como en el reel: minutos y segundos con un decimal', () => {
    expect(instante(8.4)).toBe('0:08.4')
    expect(instante(10.2)).toBe('0:10.2')
    expect(instante(75)).toBe('1:15.0')
  })
  it('🔴 (CC6 sobre #1305) se redondea antes de partir en minutos: nunca «0:60.0»', () => {
    expect(instante(59.96)).toBe('1:00.0')
    expect(instante(119.96)).toBe('2:00.0')
    expect(instante(59.94)).toBe('0:59.9')
    expect(instante(0)).toBe('0:00.0')
  })
  it('🔴 (CC6 v10) el tramo usa el número del video, no «Video 1» fijo', () => {
    const r = textoDelVideoDeReferencia({ ...PREVIS, indice: 2 })
    expect(r.ok && r.texto).toContain('In Video 2, from 0:08.4 to 0:10.2,')
    expect(r.ok && r.texto).not.toContain('Video 1')
  })
  it('🔴 (CC6) un tramo que ya termina en punto no deja «..»; uno que es solo «.» se rechaza', () => {
    const r = textoDelVideoDeReferencia({ ...PREVIS, no_copiar: [{ desde_s: 1, hasta_s: 2, que: 'the camera sees only the back of the head.' }] })
    expect(r.ok && r.texto).toContain('the back of the head. Do not copy that.')
    expect(r.ok && r.texto).not.toContain('..')
    expect(textoDelVideoDeReferencia({ ...PREVIS, no_copiar: [{ desde_s: 1, hasta_s: 2, que: ' . ' }] }).ok).toBe(false)
  })
  it('🔴 (CC6 v3) un número de video con decimales se rechaza', () => {
    expect(textoDelVideoDeReferencia({ ...PREVIS, indice: 1.5 }).ok).toBe(false)
  })
  it('🔴 (CC6 v6) un uso repetido se nombra una sola vez', () => {
    const r = textoDelVideoDeReferencia({ ...PREVIS, usos: ['camara', 'camara', 'tiempos'] })
    expect(r.ok && r.texto).toContain('Use it only for the camera path and timing.')
  })
})
