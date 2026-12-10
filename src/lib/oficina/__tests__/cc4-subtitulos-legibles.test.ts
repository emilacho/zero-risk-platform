/**
 * 10-dic · E3 del encargo «subtítulos: los hace el agente» (CC4 · firma de Emilio 17:32Z) · la LETRA de los subtítulos, legible como el hito del reel 2:
 *  · tamaño fijo 74 px a 1080 (proporcional al lado corto), nunca se achica: un bloque largo pasa a dos líneas;
 *  · borde oscuro de 9 px por lado con letra de 74 (trazo CSS del doble, pintado debajo de la letra);
 *  · la palabra que suena con el color de acento de la marca (sin la píldora de antes);
 *  · la familia: la del titular solo si es sans-serif o serif con peso 700 (catálogo de fontsource); si no, Poppins, con aviso.
 * Sin red: el catálogo es un fetch falso.
 */
import { describe, expect, it } from 'vitest'
import { BORDE_DE_SUBTITULO, coloresDeSubtitulo, htmlDeVideo, luminancia, PROPORCION_DE_SUBTITULO, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { FAMILIA_DE_SUBTITULOS_DE_RESERVA, familiaDeSubtitulos } from '../../../../packages/carousel-engine/src/fonts'
import type { DisenoDeAnuncio } from '../../../../packages/carousel-engine/src/anuncio'

const diseno = (o: Partial<DisenoDeAnuncio> = {}): DisenoDeAnuncio => ({
  variante: 'abajo_centro',
  etiqueta: { fondo: '#3D2466', texto: '#ffffff' },
  boton: { fondo: '#51d4b4', texto: '#1a0828' },
  franja: { fondo: '#2d1135', texto: '#ffffff' },
  tipografia: { cuerpo: 'Inter', titular: 'Caveat' },
  ...o,
})
const grupos = [{ desde: 1.8, hasta: 2.74, palabras: [{ texto: 'Oye,', desde: 1.8, hasta: 2.3 }, { texto: '¿y', desde: 2.36, hasta: 2.42 }, { texto: 'cómo', desde: 2.42, hasta: 2.58 }, { texto: 'están', desde: 2.58, hasta: 2.74 }] }]
const ped = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
  ancho: 1080, alto: 1920, segundos: 24, video: 'base.mp4', logo: null, firma: null, diseno: diseno(), textos: [], cierre: null, subtitulos: grupos, ...o,
})
const reglaSub = (h: string) => /\.sub\{[^}]*\}/.exec(h)?.[0] ?? ''

describe('10-dic · E3 · tamaño y borde como el hito', () => {
  it('74 px a 1080 de ancho en vertical, 74 a 1080 de alto en horizontal; borde 9 por lado (trazo 18) pintado debajo', () => {
    expect(Math.round(1080 * PROPORCION_DE_SUBTITULO)).toBe(74)
    const r = reglaSub(htmlDeVideo(ped(), []))
    expect(r).toContain('font-size:74px')
    expect(r).toContain('font-weight:700')
    expect(r).toContain('-webkit-text-stroke:18px #1a0828')
    expect(r).toContain('paint-order:stroke fill')
    expect(reglaSub(htmlDeVideo(ped({ ancho: 1920, alto: 1080 }), []))).toContain('font-size:74px')
    expect(reglaSub(htmlDeVideo(ped({ ancho: 720, alto: 1280 }), []))).toContain(`font-size:${Math.round(720 * PROPORCION_DE_SUBTITULO)}px`)
    expect(Math.round(74 * BORDE_DE_SUBTITULO)).toBe(9)
  })
  it('el tamaño NO depende del largo del bloque (antes se achicaba): un bloque largo parte línea entre palabras, nunca dentro de una', () => {
    const largo = [{ desde: 1, hasta: 3, palabras: ['y', 'te', 'llega', 'directamente'].map((t, i) => ({ texto: t, desde: 1 + i * 0.5, hasta: 1.5 + i * 0.5 })) }]
    const h = htmlDeVideo(ped({ subtitulos: largo }), [])
    expect(reglaSub(h)).toContain('font-size:74px')
    expect(reglaSub(h)).toContain('overflow-wrap:normal')
    expect(h).not.toMatch(/class="clip sub"[^>]*style="font-size/)
  })
  it('la palabra que suena cambia de COLOR (el acento), sin la píldora de fondo de antes', () => {
    const h = htmlDeVideo(ped(), [])
    expect(h).toContain('.sub .ya{color:#51d4b4}')
    expect(h).not.toMatch(/\.sub \.ya\{background/)
    expect(h).not.toContain('.sub .p{')
    expect(h).toContain('<span class="p ya">Oye,</span> <span class="p">¿y</span>')
  })
  it('la familia: la de los subtítulos si viene; si no, la del titular', () => {
    expect(reglaSub(htmlDeVideo(ped({ fuente_subtitulos: 'Poppins' }), []))).toContain("font-family:'Poppins',sans-serif")
    expect(reglaSub(htmlDeVideo(ped(), []))).toContain("font-family:'Caveat',sans-serif")
  })
})

describe('10-dic · E3 · colores de la marca', () => {
  it('luminancia WCAG de #hex de 3 o 6 cifras; lo demás null', () => {
    expect(luminancia('#ffffff')).toBe(1)
    expect(luminancia('#000')).toBe(0)
    expect(luminancia('#51d4b4')).toBeGreaterThan(0.2)
    expect(luminancia('rojo')).toBeNull()
    expect(luminancia('#12345')).toBeNull()
  })
  it('acento: el primero que se ve sobre el borde y no es blanco (0,2–0,85), en orden botón → etiqueta → franja', () => {
    expect(coloresDeSubtitulo(diseno()).acento).toBe('#51d4b4')
    // botón oscuro: pasa al siguiente que sirve
    expect(coloresDeSubtitulo(diseno({ boton: { fondo: '#111111', texto: '#ffffff' }, etiqueta: { fondo: '#e8a33d', texto: '#000000' } })).acento).toBe('#e8a33d')
    // un botón casi blanco no es acento (no se distingue del blanco de las demás): pasa a la etiqueta (v10 de CC6)
    expect(coloresDeSubtitulo(diseno({ boton: { fondo: '#f5f5f5', texto: '#111111' }, etiqueta: { fondo: '#e8a33d', texto: '#000000' } })).acento).toBe('#e8a33d')
    // botón y etiqueta válidos a la vez: gana el botón (v11 de CC6)
    expect(coloresDeSubtitulo(diseno({ boton: { fondo: '#51d4b4', texto: '#111111' }, etiqueta: { fondo: '#e8a33d', texto: '#000000' } })).acento).toBe('#51d4b4')
    // todo negro o blanco: blanco
    expect(coloresDeSubtitulo(diseno({ boton: { fondo: '#000000', texto: '#ffffff' }, etiqueta: { fondo: '#000000', texto: '#ffffff' }, franja: { fondo: '#111111', texto: '#ffffff' } })).acento).toBe('#ffffff')
  })
  it('borde: el color más oscuro de la marca si es casi negro (≤ 0,05); si no, #111111', () => {
    expect(coloresDeSubtitulo(diseno()).borde).toBe('#1a0828')
    expect(coloresDeSubtitulo(diseno({ boton: { fondo: '#51d4b4', texto: '#ffffff' }, etiqueta: { fondo: '#e8a33d', texto: '#ffffff' }, franja: { fondo: '#7a7a7a', texto: '#ffffff' } })).borde).toBe('#111111')
  })
})

describe('10-dic · E3 · la familia legible (catálogo de fontsource)', () => {
  const catalogo = (filas: Record<string, { category: string; weights: number[] } | number>) => ({
    fetchImpl: async (url: string) => {
      const slug = url.split('/').pop() ?? ''
      const f = filas[slug]
      if (f === undefined || typeof f === 'number') return { ok: false, status: typeof f === 'number' ? f : 404, arrayBuffer: async () => new ArrayBuffer(0) }
      return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(f)).buffer as ArrayBuffer }
    },
  })
  const filas = {
    caveat: { category: 'handwriting', weights: [400, 700] },
    montserrat: { category: 'sans-serif', weights: [400, 700, 900] },
    'playfair-display': { category: 'serif', weights: [400, 700] },
    lobster: { category: 'display', weights: [400] },
    'bebas-neue': { category: 'sans-serif', weights: [400] },
    caida: 503,
  }
  it('sans-serif o serif con 700: la de la marca', async () => {
    expect(await familiaDeSubtitulos('Montserrat', catalogo(filas))).toEqual({ familia: 'Montserrat', motivo: 'la letra de la marca' })
    expect((await familiaDeSubtitulos('Playfair Display', catalogo(filas))).familia).toBe('Playfair Display')
  })
  it('manuscrita, decorativa, sin 700, desconocida o el catálogo caído: Poppins, con el porqué', async () => {
    expect(FAMILIA_DE_SUBTITULOS_DE_RESERVA).toBe('Poppins')
    expect(await familiaDeSubtitulos('Caveat', catalogo(filas))).toEqual({ familia: 'Poppins', motivo: '«Caveat» es de clase handwriting: no se lee bien en subtítulos' })
    expect((await familiaDeSubtitulos('Lobster', catalogo(filas))).motivo).toContain('clase display')
    expect((await familiaDeSubtitulos('Bebas Neue', catalogo(filas))).motivo).toContain('no tiene peso 700')
    expect((await familiaDeSubtitulos('Inventada', catalogo(filas))).motivo).toContain('HTTP 404')
    expect((await familiaDeSubtitulos('Caida', catalogo(filas))).motivo).toContain('HTTP 503')
    expect((await familiaDeSubtitulos('', catalogo(filas))).familia).toBe('Poppins')
    const roto = { fetchImpl: async () => { throw new Error('sin red') } }
    expect(await familiaDeSubtitulos('Montserrat', roto)).toEqual({ familia: 'Poppins', motivo: 'no se pudo consultar el catálogo: sin red' })
  })
  it('Poppins como marca: sin consultar el catálogo', async () => {
    let llamadas = 0
    expect(await familiaDeSubtitulos('Poppins', { fetchImpl: async () => { llamadas++; throw new Error('no') } })).toEqual({ familia: 'Poppins', motivo: 'la letra de la marca' })
    expect(llamadas).toBe(0)
  })
})
