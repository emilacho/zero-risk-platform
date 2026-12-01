/**
 * 2-dic · «súmale todo» parte 3 · el fondo ilustrado (CC4 · DALE de Emilio 1-dic 08:07Z · opción A de LENOVO 16:51Z: solo el motor · US$ 0).
 *  · una pieza SIN video con fondo ilustrado válido se pinta en un lienzo, con los colores de la marca, en cada `seek(t)` de la línea;
 *  · con video, el fondo se ignora y la pieza sale IGUAL que siempre; sin video y sin fondo válido, no se arma;
 *  · determinista: mismo pedido y mismo segundo ⇒ mismo dibujo; nada de azar, reloj ni red; el aviso MIT de los pinceles va en la página;
 *  · los dos estilos del boceto: plano con grano (grano una sola vez) y papel recortado (sombra de papel, sin grano).
 * El pintor y la línea corren aquí TAL CUAL, sobre un lienzo falso que anota lo que se pinta. Dos marcas de rubros distintos.
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { ESTILOS_ILUSTRADOS, FICHAS_DE_ESTILOS, fondoIlustradoValido, SEMILLA_MAXIMA, type FondoIlustrado } from '../../../../packages/carousel-engine/src/fondo-ilustrado'
import type { FontEntry } from '../../../../packages/carousel-engine/src'

const FUENTES: FontEntry[] = [{ name: 'Inter', data: new Uint8Array([1, 2, 3]).buffer, weight: 400, style: 'normal' }]
const DISENO = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'marca' }, 'semilla-1')
const PANADERIA: FondoIlustrado = { estilo: 'plano_con_grano', colores: { fondo: '#f6efe2', a: '#c8553d', b: '#f2a541', c: '#3b2f2f' }, semilla: 7 }
const TALLER: FondoIlustrado = { estilo: 'papel_recortado', colores: { fondo: '#14213d', a: '#fca311', b: '#4a6fa5', c: '#e5e5e5' }, semilla: 7 }
const pedido = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
  ancho: 108, alto: 192, segundos: 6, video: 'unido.mp4', logo: null, firma: 'marca', diseno: DISENO,
  textos: [{ desde: 0, hasta: 4, texto: 'Hoy abrimos' }], cierre: null, ...o,
})

/** un lienzo falso que anota cada cosa que se pinta (con el color y el primer punto del camino) */
function lienzo(log: string[], nombre: string) {
  const ctx: Record<string, unknown> = {
    fillStyle: '', shadowColor: '', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
    fillRect: (x: number, y: number, w: number, h: number) => log.push(`${nombre}:rect ${ctx.fillStyle} ${x},${y},${w},${h}`),
    fill: (p: { pts: number[][] }) => log.push(`${nombre}:fill ${ctx.fillStyle} ${p.pts.length} ${[p.pts[0], p.pts[1]].map((q) => q.map((n) => n.toFixed(3)).join(',')).join(';')}${ctx.shadowColor ? ' sombra' : ''}`),
    save: () => log.push(`${nombre}:save`),
    restore: () => { ctx.shadowColor = ''; log.push(`${nombre}:restore`) },
    drawImage: (c: { nombre: string }) => log.push(`${nombre}:dibuja ${c.nombre}`),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (img: { data: Uint8ClampedArray }) => log.push(`${nombre}:grano ${img.data.reduce((n, v, i) => n + (i % 4 === 3 && v > 0 ? 1 : 0), 0)}`),
  }
  return { nombre, width: 0, height: 0, getContext: () => ctx }
}
class Path2D { pts: number[][] = []; moveTo(x: number, y: number) { this.pts.push([x, y]) } lineTo(x: number, y: number) { this.pts.push([x, y]) } closePath() {} }

/** corre TODOS los `<script>` del documento, en orden, en una página falsa */
function pagina(html: string) {
  const log: string[] = []
  let creados = 0
  const fondo = lienzo(log, 'fondo')
  const window: { __timelines?: Record<string, { seek: (t?: number) => unknown }>; __zrAlSeek?: unknown[] } = {}
  const document = {
    getElementById: (id: string) => (id === 'fondo' ? fondo : null),
    createElement: () => lienzo(log, `grano${++creados}`),
  }
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function('window', 'document', 'Path2D', m[1])(window, document, Path2D)
  const cuadro = (t: number) => { log.length = 0; window.__timelines!.main.seek(t); return [...log] }
  return { log, cuadro, creados: () => creados }
}

describe('«súmale todo» 3 · qué fondo se puede pintar', () => {
  it('🔴 estilo del catálogo, 4 colores hex de 6 cifras y semilla entera en rango', () => {
    expect(ESTILOS_ILUSTRADOS).toEqual(['plano_con_grano', 'papel_recortado'])
    expect(fondoIlustradoValido(PANADERIA)).toEqual(PANADERIA)
    expect(fondoIlustradoValido({ ...TALLER, semilla: SEMILLA_MAXIMA, extra: 1 })).toEqual({ ...TALLER, semilla: SEMILLA_MAXIMA })
    for (const x of [null, 'plano', {}, { ...PANADERIA, estilo: 'acuarela' }, { ...PANADERIA, colores: { ...PANADERIA.colores, a: '#fff' } }, { ...PANADERIA, colores: { ...PANADERIA.colores, c: undefined } },
      { ...PANADERIA, colores: { ...PANADERIA.colores, b: '#f2a541"><script>' } }, { ...PANADERIA, semilla: -1 }, { ...PANADERIA, semilla: 1.5 }, { ...PANADERIA, semilla: SEMILLA_MAXIMA + 1 }, { ...PANADERIA, semilla: '7' }])
      expect(fondoIlustradoValido(x), JSON.stringify(x)).toBeNull()
  })
  it('🔴 cada estilo con su ficha y la fuente de sus pinceles', () => {
    expect(Object.keys(FICHAS_DE_ESTILOS)).toEqual([...ESTILOS_ILUSTRADOS])
    for (const e of ESTILOS_ILUSTRADOS) expect(FICHAS_DE_ESTILOS[e].fuente).toMatch(/huashu-art-motion \(MIT\)/)
  })
})

describe('«súmale todo» 3 · la composición', () => {
  it('🔴 con video, el fondo se ignora: el documento sale idéntico al de siempre', () => {
    expect(htmlDeVideo(pedido({ fondo_ilustrado: PANADERIA }), FUENTES)).toBe(htmlDeVideo(pedido(), FUENTES))
  })
  it('🔴 sin video y sin un fondo válido no se arma (nunca una pieza vacía)', () => {
    expect(() => htmlDeVideo(pedido({ video: '' }), FUENTES)).toThrow(/nombre de video no válido/)
    expect(() => htmlDeVideo(pedido({ video: '', fondo_ilustrado: { ...PANADERIA, estilo: 'acuarela' as never } }), FUENTES)).toThrow(/nombre de video no válido/)
  })
  it('🔴 sin video y con fondo: el lienzo va donde iría el video, sin audio, con línea, y el pintor antes que la línea; el aviso MIT va en la página', () => {
    const h = htmlDeVideo(pedido({ video: '', fondo_ilustrado: PANADERIA }), FUENTES)
    expect(h).toContain('<canvas id="fondo" class="base" width="108" height="192"></canvas>')
    expect(h).not.toContain('<video')
    expect(h).not.toContain('data-has-audio')
    expect(h).not.toContain('data-no-timeline')
    expect(h.indexOf('__zrAlSeek=(window.__zrAlSeek')).toBeGreaterThan(0)
    expect(h.indexOf('__zrAlSeek=(window.__zrAlSeek')).toBeLessThan(h.indexOf('window.__timelines.main=linea'))
    expect(h).toContain('huashu-art-motion (MIT License, Copyright (c) 2026 alchaincyf)')
    expect(h).not.toMatch(/Math\.random|Date\.now|new Date|performance\.|fetch\(|XMLHttpRequest/)
  })
  it('🔴 con una animación de cámara, el lienzo queda dentro del marco que se mueve', () => {
    const h = htmlDeVideo(pedido({ video: '', fondo_ilustrado: TALLER, animaciones: [{ capa: 'camara', propiedad: 'escala', desde: 0, hasta: 6, de: 1, a: 1.045, curva: 'lineal' }] }), FUENTES)
    expect(h).toContain('<div id="camara" class="base"><canvas id="fondo" class="base"')
  })
})

describe.each([['panadería · plano con grano', PANADERIA], ['taller · papel recortado', TALLER]])('«súmale todo» 3 · el pintor · %s', (_n, f) => {
  const h = htmlDeVideo(pedido({ video: '', fondo_ilustrado: f }), FUENTES)
  it('🔴 al cargar ya está pintado (sin esperar al primer seek), con el papel de la marca a pantalla completa', () => {
    const p = pagina(h)
    expect(p.log[0]).toBe(`fondo:rect ${f.colores.fondo} 0,0,108,192`)
    expect(p.log.filter((x) => x.startsWith('fondo:fill')).length).toBe(9)
  })
  it('🔴 determinista: el mismo segundo pinta lo mismo (también en otra página); otro segundo se mueve', () => {
    const p = pagina(h)
    const a = p.cuadro(2)
    expect(p.cuadro(2)).toEqual(a)
    expect(pagina(h).cuadro(2)).toEqual(a)
    expect(p.cuadro(4)).not.toEqual(a)
    expect(htmlDeVideo(pedido({ video: '', fondo_ilustrado: f }), FUENTES)).toBe(h)
  })
  it('🔴 CADA forma se mueve con el tiempo (el círculo, las dos olas y las 6 formas chicas), no solo alguna', () => {
    const p = pagina(h)
    const fills = (t: number) => p.cuadro(t).filter((x) => x.startsWith('fondo:fill'))
    const a = fills(1), b = fills(3)
    expect(a.length).toBe(9)
    a.forEach((x, i) => expect(b[i], `forma ${i}`).not.toBe(x))
  })
  it('🔴 la semilla decide las formas: otra semilla, otro dibujo', () => {
    const otra = pagina(htmlDeVideo(pedido({ video: '', fondo_ilustrado: { ...f, semilla: 8 } }), FUENTES))
    expect(otra.cuadro(2)).not.toEqual(pagina(h).cuadro(2))
  })
  it('🔴 usa los colores de la marca: el círculo con «b», la ola de adelante con «a», la de atrás con «c»', () => {
    const fills = pagina(h).cuadro(1).filter((x) => x.startsWith('fondo:fill')).map((x) => x.split(' ')[1])
    expect(fills.slice(0, 3)).toEqual([f.colores.b, f.colores.a, f.colores.c])
    expect(new Set(fills.slice(3))).toEqual(new Set([f.colores.a, f.colores.b]))
  })
})

describe('«súmale todo» 3 · lo propio de cada estilo', () => {
  it('🔴 plano con grano: el grano se hace UNA vez (con puntos) y se dibuja encima en cada cuadro; sin sombras', () => {
    const p = pagina(htmlDeVideo(pedido({ video: '', fondo_ilustrado: PANADERIA }), FUENTES))
    expect(p.creados()).toBe(1)
    expect(p.log.some((x) => /^grano1:grano [1-9]/.test(x))).toBe(true)
    const c = p.cuadro(3)
    expect(c.at(-1)).toBe('fondo:dibuja grano1')
    p.cuadro(5)
    expect(p.creados()).toBe(1)
    expect(c.some((x) => x.includes('sombra') || x === 'fondo:save')).toBe(false)
  })
  it('🔴 papel recortado: cada forma con su sombra de papel y el borde cortado (más puntos que la forma lisa); sin grano', () => {
    const plano = pagina(htmlDeVideo(pedido({ video: '', fondo_ilustrado: { ...TALLER, estilo: 'plano_con_grano' } }), FUENTES)).cuadro(3).filter((x) => x.startsWith('fondo:fill'))
    const p = pagina(htmlDeVideo(pedido({ video: '', fondo_ilustrado: TALLER }), FUENTES))
    const c = p.cuadro(3)
    const papel = c.filter((x) => x.startsWith('fondo:fill'))
    expect(p.creados()).toBe(0)
    expect(papel.every((x) => x.endsWith(' sombra'))).toBe(true)
    expect(c.filter((x) => x === 'fondo:save').length).toBe(9)
    // el círculo liso tiene 48 puntos; cortado a tijera tiene los que pide su contorno, nunca los mismos
    expect(Number(plano[0].split(' ')[2])).toBe(48)
    expect(Number(papel[0].split(' ')[2])).not.toBe(48)
  })
})
