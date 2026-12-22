/**
 * c) ANIMATIC (CC5 con CC3) · los cuadros de cada propuesta con los tiempos de la voz (`animatic_sonido` de CC3) y el pedido al unidor. Puro, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { armarAnimatic, MAX_CUADROS, pedidoDelAnimatic, type SonidoDelAnimatic } from '../video/animatic'
import type { ImagenesClaveDeLaPropuesta } from '../video/imagen-clave'

const U = (n: number, k = 'a') => `https://almacen.test/oficina/imagenes/p${n}${k}.png`
const plano = (n: number, imagenes?: string[]) => ({ n, url: U(n), ...(imagenes ? { imagenes } : {}), prompt: 'x', foto_referencia_id: null, referencia_usada: false, costo_usd: 0.01, generation_id: 'g' })
const IMG: ImagenesClaveDeLaPropuesta = { id: 'P1', costo_usd: 0.03, planos: [plano(1), plano(2, [U(2), U(2, 'b')]), plano(3)] }
const MEZCLA = { voz: [{ url: 'https://almacen.test/voz/p1.mp3', en_s: 0 }], musica: { url: 'https://almacen.test/musica/m.mp3', volumen_db: -18 }, efectos: [{ url: 'https://almacen.test/fx/golpe.wav', en_s: 2.5, volumen_db: -6 }] }
const SONIDO: SonidoDelAnimatic = { id: 'P1', segundos: 8.6, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }], mezcla: MEZCLA }

describe('los cuadros del animatic', () => {
  it('🔴 cada plano muestra su imagen durante su tramo; el plano con dos cuadros se parte a la mitad; la mezcla de CC3 viaja tal cual', () => {
    const a = armarAnimatic(IMG, SONIDO)
    expect(a).toEqual({
      ok: true, id: 'P1', segundos: 8.6, mezcla: MEZCLA,
      clips: [
        { url: U(1), segundos: 2.5, imagen: true, n: 1 },
        { url: U(2), segundos: 1.75, imagen: true, n: 2 }, { url: U(2, 'b'), segundos: 1.75, imagen: true, n: 2 },
        { url: U(3), segundos: 2.6, imagen: true, n: 3 },
      ],
    })
  })
  it('🔴 los tramos se ordenan por su inicio (el orden en que llegan no manda)', () => {
    const a = armarAnimatic(IMG, { ...SONIDO, planos: [SONIDO.planos[2], SONIDO.planos[0], SONIDO.planos[1]] })
    expect(a.ok && a.clips.map((c) => c.n)).toEqual([1, 2, 2, 3])
  })
  it('🔴 dos cuadros en un tramo corto (mitades bajo el mínimo): solo el arranque', () => {
    const a = armarAnimatic(IMG, { ...SONIDO, segundos: 5.7, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 3.2 }, { n: 3, desde: 3.2, hasta: 5.7 }] })
    expect(a.ok && a.clips.filter((c) => c.n === 2)).toEqual([{ url: U(2), segundos: 0.7, imagen: true, n: 2 }])
  })
  it('🔴 un tramo impar se parte sin perder milésimas (la suma es el tramo)', () => {
    const a = armarAnimatic(IMG, { ...SONIDO, segundos: 8.601, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 6.001 }, { n: 3, desde: 6.001, hasta: 8.601 }] })
    const dos = a.ok ? a.clips.filter((c) => c.n === 2).map((c) => c.segundos) : []
    expect(dos).toEqual([1.751, 1.75])
    expect(a.ok && a.segundos).toBe(8.601)
  })
  it('sin `imagenes`, el cuadro es la url del plano', () => {
    const a = armarAnimatic({ ...IMG, planos: [plano(1), plano(2), plano(3)] }, SONIDO)
    expect(a.ok && a.clips.map((c) => c.url)).toEqual([U(1), U(2), U(3)])
  })
})

describe('lo que no arma animatic (se dice por qué, nada se adivina)', () => {
  const errores = (img: Pick<ImagenesClaveDeLaPropuesta, 'id' | 'planos'>, s: SonidoDelAnimatic) => { const a = armarAnimatic(img, s); return a.ok ? [] : a.errores }
  it('🔴 un plano sin imagen clave', () => {
    expect(errores({ ...IMG, planos: [plano(1), plano(3)] }, SONIDO)).toEqual(['plano 2: no tiene imagen clave'])
    expect(errores({ ...IMG, planos: [plano(1), { ...plano(2), url: '' }, plano(3)] }, SONIDO)).toEqual(['plano 2: no tiene imagen clave'])
  })
  it('🔴 un hueco o un encime entre tramos (los tiempos de la mezcla dejarían de caer en su imagen)', () => {
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.7, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 2: empieza en 2.7 s y el anterior termina en 2.5 s'])
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0.3, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 1: empieza en 0.3 s y el anterior termina en 0 s'])
  })
  it('🔴 dentro de la holgura (0,05 s) encadena igual, y lo que dura es la suma de los cuadros; a 0,06 s ya no', () => {
    const s = { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.54, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] }
    expect(errores(IMG, s)).toEqual([])
    const a = armarAnimatic(IMG, s)
    expect(a.ok && a.segundos).toBe(8.56)
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.56, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 2: empieza en 2.56 s y el anterior termina en 2.5 s'])
    expect(errores(IMG, { ...SONIDO, segundos: 8.66 })).toEqual(['los tramos terminan en 8.6 s y el sonido dura 8.66 s'])
  })
  it('🔴 un tramo más corto que el mínimo del unidor (0,4 s)', () => {
    expect(errores(IMG, { ...SONIDO, segundos: 5.3, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 2.8 }, { n: 3, desde: 2.8, hasta: 5.3 }] })).toEqual(['plano 2: dura 0.3 s (mínimo 0.4 s)'])
  })
  it('🔴 los tramos no llegan a lo que dura el sonido', () => {
    expect(errores(IMG, { ...SONIDO, segundos: 10 })).toEqual(['los tramos terminan en 8.6 s y el sonido dura 10 s'])
  })
  it('🔴 imágenes de otra propuesta', () => {
    expect(errores({ ...IMG, id: 'P2' }, SONIDO)).toEqual(['las imágenes son de la propuesta P2 y el sonido de la P1'])
  })
  it('🔴 sin tramos, o tiempos que no son números', () => {
    expect(errores(IMG, { ...SONIDO, planos: [] })).toEqual(['el sonido no trae tramos'])
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: '2.5' as never }, { n: 2, desde: 2.5, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 1: tiempos que no son números'])
  })
  it('🔴 más cuadros de los que acepta el unidor (30, su `MAX_CLIPS`)', () => {
    expect(MAX_CUADROS).toBe(30)
    const n = 31
    const planos = Array.from({ length: n }, (_, i) => plano(i + 1))
    const tramos = Array.from({ length: n }, (_, i) => ({ n: i + 1, desde: i, hasta: i + 1 }))
    expect(errores({ id: 'P1', planos }, { ...SONIDO, segundos: n, planos: tramos })).toEqual(['son 31 cuadros (el unidor acepta hasta 30)'])
    expect(errores({ id: 'P1', planos: planos.slice(1) }, { ...SONIDO, segundos: n - 1, planos: tramos.slice(1).map((t) => ({ ...t, desde: t.desde - 1, hasta: t.hasta - 1 })) })).toEqual([])
  })
})

describe('los bordes que pidió CC7 (#1409, 22-dic 18:29Z)', () => {
  const errores = (img: Pick<ImagenesClaveDeLaPropuesta, 'id' | 'planos'>, s: SonidoDelAnimatic) => { const a = armarAnimatic(img, s); return a.ok ? [] : a.errores }
  it('🔴 a07 · un tramo que se MONTA sobre el anterior (empieza antes de que termine) no arma: las imágenes se correrían respecto de la voz', () => {
    expect(errores({ ...IMG, planos: [plano(1), plano(2)] }, { ...SONIDO, segundos: 3, planos: [{ n: 1, desde: 0, hasta: 2 }, { n: 2, desde: 1.5, hasta: 3 }] }))
      .toEqual(['plano 2: empieza en 1.5 s y el anterior termina en 2 s'])
  })
  it('🔴 a11 · `imagenes: []` con url válida usa la url (una lista vacía no es «sin imagen»)', () => {
    const a = armarAnimatic({ ...IMG, planos: [plano(1), plano(2, []), plano(3)] }, SONIDO)
    expect(a.ok && a.clips.map((c) => c.url)).toEqual([U(1), U(2), U(3)])
  })
  it('🔴 a10 · un tramo de exactamente 0,4 s (el mínimo del unidor) pasa', () => {
    const a = armarAnimatic(IMG, { ...SONIDO, segundos: 5.4, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 2.9 }, { n: 3, desde: 2.9, hasta: 5.4 }] })
    expect(a.ok && a.clips.filter((c) => c.n === 2)).toEqual([{ url: U(2), segundos: 0.4, imagen: true, n: 2 }])
  })
  it('🔴 a16 · dos cuadros en 0,8 s exactos se parten en 0,4 + 0,4 (cada mitad llega justo al mínimo)', () => {
    const a = armarAnimatic(IMG, { ...SONIDO, segundos: 5.8, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 3.3 }, { n: 3, desde: 3.3, hasta: 5.8 }] })
    expect(a.ok && a.clips.filter((c) => c.n === 2)).toEqual([{ url: U(2), segundos: 0.4, imagen: true, n: 2 }, { url: U(2, 'b'), segundos: 0.4, imagen: true, n: 2 }])
  })
  it('🔴 a05 · un `desde` que no es número (y también un `hasta`) da «tiempos que no son números», no otro error', () => {
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: '2.5' as never, hasta: 6 }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 2: tiempos que no son números'])
    expect(errores(IMG, { ...SONIDO, planos: [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: null as never }, { n: 3, desde: 6, hasta: 8.6 }] })).toEqual(['plano 2: tiempos que no son números'])
  })
})

describe('el pedido al unidor', () => {
  it('🔴 los cuadros (sin el número de plano), la proporción, la calidad y la mezcla', () => {
    const a = armarAnimatic(IMG, SONIDO)
    if (!a.ok) throw new Error(a.errores.join())
    expect(pedidoDelAnimatic(a, { relacion: '9:16', resolucion: '480p' })).toEqual({
      clips: [{ url: U(1), segundos: 2.5, imagen: true }, { url: U(2), segundos: 1.75, imagen: true }, { url: U(2, 'b'), segundos: 1.75, imagen: true }, { url: U(3), segundos: 2.6, imagen: true }],
      relacion: '9:16', resolucion: '480p', mezcla: MEZCLA,
    })
  })
})
