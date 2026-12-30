/**
 * 1-dic · «súmale todo» parte 1 · la línea de animación de la composición (CC4 · DALE de Emilio 08:07Z · US$ 0).
 *  · sin animaciones la pieza sale IDÉNTICA (huella del documento fijada contra main `f04d1e4`);
 *  · con animaciones, la línea se registra en `window.__timelines.main` y `seek(t)` pone cada capa en su estado del segundo t;
 *  · lo que no cuadra se descarta, los valores se acotan, y nada depende del azar ni del reloj.
 * El motor que corre en la página se ejecuta aquí TAL CUAL (el mismo texto que va en el `<script>`).
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { animacionesValidas, CURVAS_DE_ANIMACION, EXCESO_DE_LAS_CURVAS, MOTOR_DE_LA_LINEA, scriptDeLaLinea, type AnimacionDeCapa } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import type { FontEntry } from '../../../../packages/carousel-engine/src'

const FUENTES: FontEntry[] = [{ name: 'Inter', data: new Uint8Array([1, 2, 3]).buffer, weight: 400, style: 'normal' }]
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const DISENO = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'marca' }, 'semilla-1')
const pedido = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
  ancho: 720, alto: 1280, segundos: 12, video: 'unido.mp4', logo: PIXEL, firma: null, diseno: DISENO,
  textos: [{ desde: 0, hasta: 4, texto: 'Hoy abrimos' }, { desde: 4, hasta: 8, texto: 'Ven temprano' }],
  cierre: { desde: 9.5, titular: 'Te esperamos', bajada: 'Todos los días', boton: 'Reserva', etiqueta: 'Nuevo' },
  subtitulos: [{ desde: 0.5, hasta: 2, palabras: [{ texto: 'hola', desde: 0.5, hasta: 1 }, { texto: 'amigos', desde: 1, hasta: 2 }] }],
  ...o,
})
const huella = (s: string) => createHash('sha256').update(s).digest('hex')
/**
 * la huella del documento de `pedido()` sin animaciones: debe seguir siendo esta con y sin el campo.
 * Fijada contra main `f04d1e4` (antes de la línea) como `45f2745b…de254`; re-fijada el 10-dic (CC4 · E3 «subtítulos legibles») porque `pedido()`
 * trae subtítulos y su estilo cambió a propósito (letra fija con borde, acento sin píldora). Lo que se prueba aquí no cambia: las animaciones
 * vacías o que no cuadran no tocan el documento.
 * Re-fijada otra vez el 10-dic (CC4 · altura de los subtítulos, firma de Emilio): en vertical van al centro. La prueba de abajo muestra que
 * es el ÚNICO cambio: volviendo la regla de lugar a la de antes, la huella es la anterior.
 */
const HUELLA_DE_MAIN = 'e82658c35b9ea7f88ab1933b10f56ea5982907a3634cd41a328e1a959036cb14'
const HUELLA_ANTES_DE_LA_ALTURA = 'e9433ceb06daac258e2f43e7dcdfc8d2618534d61d7cc5d54d3b4ffc4a32373e'

const anim = (o: Partial<AnimacionDeCapa> = {}): AnimacionDeCapa => ({ capa: 'camara', propiedad: 'escala', desde: 0, hasta: 12, de: 1, a: 1.1, curva: 'lineal', ...o })

/** corre el `<script>` de un documento en una página falsa: devuelve la línea registrada y el estilo de cada capa */
function pagina(html: string, ids: string[]) {
  const m = /<script>([\s\S]*)<\/script>/.exec(html)
  if (!m) throw new Error('sin línea')
  const estilos: Record<string, Record<string, string>> = Object.fromEntries(ids.map((id) => [id, {}]))
  const window: { __timelines?: Record<string, { seek: (t?: number) => unknown; duration: () => number; totalDuration: () => number; pause: () => unknown; play: () => unknown }> } = {}
  const document = { getElementById: (id: string) => (estilos[id] ? { style: estilos[id] } : null) }
  new Function('window', 'document', m[1])(window, document)
  return { linea: window.__timelines!.main, estilos }
}

describe('«súmale todo» parte 1 · sin animaciones la pieza sale idéntica', () => {
  it('🔴 la huella del documento es la de main, con y sin el campo, con lista vacía o con animaciones que no cuadran', () => {
    expect(huella(htmlDeVideo(pedido(), FUENTES))).toBe(HUELLA_DE_MAIN)
    expect(huella(htmlDeVideo(pedido(), FUENTES).replace(`top:${Math.round(1280 * 878 / 1920)}px;translate:0 -50%;`, `bottom:${Math.round(1280 * 0.34)}px;`))).toBe(HUELLA_ANTES_DE_LA_ALTURA)
    for (const animaciones of [[], [anim({ capa: 'texto-9' })], [anim({ capa: 'base' })], [anim({ propiedad: 'saltar' as never })], [anim({ desde: 5, hasta: 5 })]])
      expect(huella(htmlDeVideo(pedido({ animaciones }), FUENTES)), JSON.stringify(animaciones)).toBe(HUELLA_DE_MAIN)
  })
  it('🔴 sin animaciones: sigue declarada sin línea, sin script y sin marco de cámara', () => {
    const h = htmlDeVideo(pedido(), FUENTES)
    expect(h).toContain(' data-no-timeline>')
    expect(h).not.toContain('<script')
    expect(h).not.toContain('id="camara"')
  })
})

describe('«súmale todo» parte 1 · con animaciones', () => {
  it('🔴 la composición deja de declararse sin línea y lleva el script al final; la cámara mete el video en un marco', () => {
    const h = htmlDeVideo(pedido({ animaciones: [anim()] }), FUENTES)
    expect(h).not.toContain('data-no-timeline')
    expect(h).toContain('<div id="camara" class="base"><video id="base" class="clip base" src="unido.mp4"')
    expect(h.endsWith('</script></body></html>')).toBe(true)
    const solo = htmlDeVideo(pedido({ animaciones: [anim({ capa: 'texto-1', propiedad: 'opacidad', de: 0, a: 1, desde: 0, hasta: 1 })] }), FUENTES)
    expect(solo).not.toContain('id="camara"')
    expect(solo).toContain('<video id="base" class="clip base"')
  })
  it('🔴 las capas que se pueden animar: camara, cada texto, cada subtítulo y el cierre (si lo hay)', () => {
    const ids = ['camara', 'texto-1', 'texto-2', 'sub-1', 'cierre']
    const h = htmlDeVideo(pedido({ animaciones: ids.map((capa) => anim({ capa })) }), FUENTES)
    expect(pagina(h, ids).linea).toBeTruthy()
    expect(ids.every((id) => h.includes(`"id":"${id}"`))).toBe(true)
    const sinCierre = htmlDeVideo(pedido({ cierre: null, logo: null, animaciones: [anim({ capa: 'cierre' })] }), FUENTES)
    expect(sinCierre).not.toContain('<script')
  })
  it('🔴 🟡 de CC6 (a10) · al cargar, ANTES del primer seek, cada capa ya está en su estado del segundo 0 (sin destello en el primer cuadro)', () => {
    const h = htmlDeVideo(pedido({ animaciones: [anim({ capa: 'texto-1', propiedad: 'opacidad', desde: 0, hasta: 1, de: 0, a: 1 }), anim({ capa: 'camara', propiedad: 'escala', desde: 0, hasta: 2, de: 1.2, a: 1 })] }), FUENTES)
    const { linea, estilos } = pagina(h, ['texto-1', 'camara'])
    expect(estilos['texto-1'].opacity).toBe('0')
    expect(estilos.camara.transform).toBe('translate(0px,0px) scale(1.2) rotate(0deg)')
    expect(linea.seek()).toBe(0)
  })
  it('🔴 seek(t): antes del tramo el valor inicial, adentro la curva, después el final; entre dos tramos se sostiene', () => {
    const h = htmlDeVideo(pedido({ animaciones: [anim({ propiedad: 'opacidad', desde: 2, hasta: 4, de: 0, a: 1 }), anim({ propiedad: 'opacidad', desde: 6, hasta: 8, de: 1, a: 0.5 })] }), FUENTES)
    const { linea, estilos } = pagina(h, ['camara'])
    const op = (t: number) => { linea.seek(t); return estilos.camara.opacity }
    expect([0, 2, 3, 4, 5, 7, 8, 12].map(op)).toEqual(['0', '0', '0.5', '1', '1', '0.75', '0.5', '0.5'])
  })
  it('🔴 las curvas, a mitad del tramo: lineal 0,5 · suave 0,5 · entra 0,125 · sale 0,875 (y a un cuarto, suave 0,0625)', () => {
    const a = (curva: AnimacionDeCapa['curva']) => anim({ capa: 'texto-1', propiedad: 'opacidad', desde: 0, hasta: 4, de: 0, a: 1, curva })
    const mitad = (curva: AnimacionDeCapa['curva'], t = 2) => { const { linea, estilos } = pagina(htmlDeVideo(pedido({ animaciones: [a(curva)] }), FUENTES), ['texto-1']); linea.seek(t); return estilos['texto-1'].opacity }
    expect([mitad('lineal'), mitad('suave'), mitad('entra'), mitad('sale'), mitad('suave', 1)]).toEqual(['0.5', '0.5', '0.125', '0.875', '0.0625'])
  })
  it('🔴 22-dic (S4-06 b) · anticipa retrocede antes de salir y rebota se pasa antes de volver; las dos terminan exactas en sus extremos', () => {
    const a = (curva: AnimacionDeCapa['curva']) => anim({ capa: 'texto-1', propiedad: 'opacidad', desde: 0, hasta: 4, de: 0, a: 1, curva })
    const en = (curva: AnimacionDeCapa['curva'], t: number) => { const { linea, estilos } = pagina(htmlDeVideo(pedido({ animaciones: [a(curva)] }), FUENTES), ['texto-1']); linea.seek(t); return Number(estilos['texto-1'].opacity) }
    expect([en('anticipa', 2), en('rebota', 2)]).toEqual([-0.0877, 1.0877])
    expect([en('anticipa', 1), en('rebota', 3)]).toEqual([-0.0641, 1.0641])
    expect([en('anticipa', 0), en('anticipa', 4), en('rebota', 0), en('rebota', 4)]).toEqual([0, 1, 0, 1])
    expect(EXCESO_DE_LAS_CURVAS).toBe(1.70158)
    expect(CURVAS_DE_ANIMACION).toEqual(['lineal', 'suave', 'entra', 'sale', 'anticipa', 'rebota'])
  })
  it('🔴 22-dic · anticipa y rebota pasan el filtro (las demás curvas raras siguen fuera)', () => {
    expect(animacionesValidas([anim({ curva: 'anticipa', hasta: 2 }), anim({ curva: 'rebota', desde: 2, hasta: 4 })], new Set(['camara']), 12).map((x) => x.curva)).toEqual(['anticipa', 'rebota'])
    expect(animacionesValidas([anim({ curva: 'back' as never }), anim({ curva: 'Rebota' as never })], new Set(['camara']), 12)).toEqual([])
  })
  it('🔴 el movimiento: mover en fracción del ancho/alto del video, escala y giro en un solo transform', () => {
    const h = htmlDeVideo(pedido({ animaciones: [anim({ propiedad: 'mover_x', de: 0, a: 0.1, desde: 0, hasta: 2 }), anim({ propiedad: 'mover_y', de: 0, a: -0.05, desde: 0, hasta: 2 }), anim({ propiedad: 'escala', de: 1, a: 1.2, desde: 0, hasta: 2 }), anim({ propiedad: 'girar', de: 0, a: 10, desde: 0, hasta: 2 })] }), FUENTES)
    const { linea, estilos } = pagina(h, ['camara'])
    linea.seek(1)
    expect(estilos.camara.transform).toBe('translate(36px,-32px) scale(1.1) rotate(5deg)')
    expect(estilos.camara.opacity).toBeUndefined()
    linea.seek(0)
    expect(estilos.camara.transform).toBe('translate(0px,0px) scale(1) rotate(0deg)')
  })
  it('🔴 el contrato del render: seek() sin argumento devuelve el segundo actual; se acota a la pieza; duración = la pieza', () => {
    const { linea } = pagina(htmlDeVideo(pedido({ animaciones: [anim()] }), FUENTES), ['camara'])
    expect(linea.seek()).toBe(0)
    linea.seek(3.25)
    expect(linea.seek()).toBe(3.25)
    linea.seek(99)
    expect(linea.seek()).toBe(12)
    linea.seek(-2)
    expect(linea.seek()).toBe(0)
    expect([linea.duration(), linea.totalDuration()]).toEqual([12, 12])
    expect(linea.pause()).toBe(linea)
  })
  it('🔴 determinista: el mismo segundo da el mismo estado, venga de donde venga; el motor no usa azar ni reloj', () => {
    const { linea, estilos } = pagina(htmlDeVideo(pedido({ animaciones: [anim({ curva: 'suave' })] }), FUENTES), ['camara'])
    linea.seek(5); const a = estilos.camara.transform
    linea.seek(11); linea.seek(1); linea.seek(5)
    expect(estilos.camara.transform).toBe(a)
    expect(MOTOR_DE_LA_LINEA).not.toMatch(/Math\.random|Date|performance|setTimeout|setInterval|requestAnimationFrame|fetch/)
  })
  it('🔴 el texto de los datos nunca cierra la etiqueta del script', () => {
    const s = scriptDeLaLinea([anim({ capa: '</script><img src=x onerror=alert(1)>' })], 12, 720, 1280)
    expect(s.match(/<\/script>/g)).toHaveLength(1)
    expect(s).toContain('\\u003c/script>\\u003cimg')
  })
})

describe('«súmale todo» parte 1 · lo que no cuadra se descarta', () => {
  const CAPAS = new Set(['camara', 'texto-1'])
  it('🔴 capa desconocida, propiedad o curva fuera del catálogo, números no finitos o tramo vacío: fuera', () => {
    const malas = [anim({ capa: 'otra' }), anim({ propiedad: 'x' as never }), anim({ curva: 'rebote' as never }), anim({ de: Number.NaN }), anim({ a: Infinity }), anim({ desde: '1' as never }), anim({ desde: 3, hasta: 3 }), anim({ desde: 3, hasta: 2 }), null, 'camara', 7]
    expect(animacionesValidas(malas, CAPAS, 12)).toEqual([])
    for (const x of [undefined, null, {}, 'x']) expect(animacionesValidas(x, CAPAS, 12)).toEqual([])
    for (const seg of [0, -5, Number.NaN]) expect(animacionesValidas([anim()], CAPAS, seg), String(seg)).toEqual([])
  })
  it('🔴 los segundos se recortan a la pieza y los valores a sus topes', () => {
    expect(animacionesValidas([anim({ desde: -3, hasta: 40, de: 0, a: 99 })], CAPAS, 12)).toEqual([anim({ desde: 0, hasta: 12, de: 0.05, a: 20 })])
    expect(animacionesValidas([anim({ propiedad: 'opacidad', de: -1, a: 3 }), anim({ propiedad: 'girar', de: -5000, a: 5000 }), anim({ propiedad: 'mover_x', de: -9, a: 9 })], CAPAS, 12).map((a) => [a.de, a.a]))
      .toEqual([[-2, 2], [-720, 720], [0, 1]])
  })
  it('🔴 orden por capa, propiedad y segundo; un tramo que se encima con el anterior de la misma capa y propiedad se descarta', () => {
    const r = animacionesValidas([anim({ desde: 6, hasta: 9 }), anim({ capa: 'texto-1', propiedad: 'opacidad', desde: 0, hasta: 1 }), anim({ desde: 0, hasta: 4 }), anim({ desde: 3, hasta: 5 }), anim({ propiedad: 'girar', desde: 3, hasta: 5 })], CAPAS, 12)
    expect(r.map((a) => `${a.capa}:${a.propiedad}:${a.desde}-${a.hasta}`)).toEqual(['camara:escala:0-4', 'camara:escala:6-9', 'camara:girar:3-5', 'texto-1:opacidad:0-1'])
  })
  it('🔴 sin recortes: todas las que cuadran pasan, aunque sean muchas', () => {
    const muchas = Array.from({ length: 450 }, (_, i) => anim({ desde: i * 0.02, hasta: i * 0.02 + 0.02 }))
    expect(animacionesValidas(muchas, CAPAS, 12)).toHaveLength(450)
  })
})
