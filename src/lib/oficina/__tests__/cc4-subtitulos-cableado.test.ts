/**
 * 10-dic · E3 (CC4) · 🟡 de CC6 18:13Z: el CABLEADO de la letra de los subtítulos, por donde corre de verdad.
 *  · el puerto `puertoDeComposicionDeVideo().rendir`: con subtítulos consulta el catálogo, carga la familia elegida, la pone en el documento y
 *    devuelve el aviso cuando no es la del titular; sin subtítulos no consulta nada (d1–d5);
 *  · el motor: el aviso del puerto llega a los avisos de la composición (m1).
 * Sin red: `fetch` falso (catálogo de fontsource, archivos de letra y el servicio de render).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { puertoDeComposicionDeVideo } from '../adaptadores'
import { disenoDeAnuncio } from '../composicion'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { empezarRearmado, pasoDeComposicion, type ContextoDeComposicion, type LineaDeLaPieza, type VideoUnido } from '../video/motor-composicion'
import { clearFontCache } from '../../../../packages/carousel-engine/src/fonts'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'

const CATALOGO: Record<string, { category: string; weights: number[] }> = {
  caveat: { category: 'handwriting', weights: [400, 700] },
  montserrat: { category: 'sans-serif', weights: [400, 700] },
}
function redFalsa() {
  const urls: string[] = []
  const cuerpos: Array<{ html: string }> = []
  const f = (async (entrada: string | URL | Request, init?: RequestInit) => {
    const u = String(entrada instanceof Request ? entrada.url : entrada)
    urls.push(u)
    const cat = /api\.fontsource\.org\/v1\/fonts\/([a-z0-9-]+)$/.exec(u)
    if (cat) return CATALOGO[cat[1]] ? new Response(JSON.stringify(CATALOGO[cat[1]]), { status: 200 }) : new Response('{}', { status: 404 })
    if (u.includes('cdn.jsdelivr.net/fontsource/fonts/')) return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    if (u.endsWith('/video') && init?.method === 'POST') { cuerpos.push(JSON.parse(String(init.body))); return new Response(JSON.stringify({ id: 'r-1' }), { status: 202 }) }
    return new Response('', { status: 404 })
  }) as typeof fetch
  return { f, urls, cuerpos }
}
const SERVICIO = { url: 'https://render.test', llave: 'k' }
const pedido = (titular: string, conSubtitulos: boolean): PedidoDeVideoCompuesto => ({
  ancho: 1080, alto: 1920, segundos: 6, video: 'video-unido.mp4', logo: null, firma: null, textos: [], cierre: null,
  diseno: { ...disenoDeAnuncio({ colors: { primary: '#1a0828', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: titular } }, 's'), tipografia: { cuerpo: 'Inter', titular } },
  ...(conSubtitulos ? { subtitulos: [{ desde: 1.8, hasta: 2.4, palabras: [{ texto: 'Oye,', desde: 1.8, hasta: 2.4 }] }] } : {}),
})
const reglaSub = (html: string) => /\.sub\{[^}]*\}/.exec(html)?.[0] ?? ''

let red: ReturnType<typeof redFalsa>
beforeEach(() => { clearFontCache(); red = redFalsa(); vi.stubGlobal('fetch', red.f) })
afterEach(() => { vi.unstubAllGlobals(); clearFontCache() })

describe('10-dic · E3 · el puerto pide la letra legible (d1–d5 de CC6)', () => {
  it('titular manuscrito con subtítulos: el documento va con Poppins, se bajan sus letras y sale el aviso con el porqué', async () => {
    const r = await puertoDeComposicionDeVideo(SERVICIO, red.f).rendir({ pedido: pedido('Caveat', true), archivos: [] })
    expect(r).toMatchObject({ ok: true, id: 'r-1', aviso_fuente: 'subtítulos con Poppins: «Caveat» es de clase handwriting: no se lee bien en subtítulos' })
    expect(red.cuerpos).toHaveLength(1)
    expect(reglaSub(red.cuerpos[0].html)).toContain("font-family:'Poppins',sans-serif")
    expect(red.urls.some((u) => u.includes('/fontsource/fonts/poppins@'))).toBe(true)
    expect(red.cuerpos[0].html).toContain("font-family:'Poppins'")
    expect(red.urls).toContain('https://api.fontsource.org/v1/fonts/caveat')
    expect(r.ok && r.fonts_faltantes).toEqual([])
  })
  it('titular legible con subtítulos: los subtítulos van con la letra de la marca y no hay aviso', async () => {
    const r = await puertoDeComposicionDeVideo(SERVICIO, red.f).rendir({ pedido: pedido('Montserrat', true), archivos: [] })
    expect(r.ok).toBe(true)
    expect(r).not.toHaveProperty('aviso_fuente')
    expect(reglaSub(red.cuerpos[0].html)).toContain("font-family:'Montserrat',sans-serif")
    expect(red.urls.some((u) => u.includes('/fontsource/fonts/poppins@'))).toBe(false)
  })
  it('sin subtítulos: no consulta el catálogo, no baja Poppins, no hay aviso ni estilo de subtítulos', async () => {
    const r = await puertoDeComposicionDeVideo(SERVICIO, red.f).rendir({ pedido: pedido('Caveat', false), archivos: [] })
    expect(r.ok).toBe(true)
    expect(r).not.toHaveProperty('aviso_fuente')
    expect(red.urls.some((u) => u.includes('api.fontsource.org'))).toBe(false)
    expect(red.urls.some((u) => u.includes('/fontsource/fonts/poppins@'))).toBe(false)
    expect(reglaSub(red.cuerpos[0].html)).toBe('')
  })
})

// ── el motor (m1): lo mínimo para llegar al render con subtítulos ya hechos (un rearmado que conserva los clips)
const U = (n: number) => `https://almacen.test/videos/req-${n}.mp4`
const LINEA: LineaDeLaPieza = {
  version: 1, relacion: '9:16', resolucion: '720p', clips: [1, 2].map((n) => ({ n, url: U(n), cortar_a_s: 3 })), textos: [], cierre: null,
  subtitulos: [{ desde: 1.8, hasta: 2.4, palabras: [{ texto: 'Oye,', desde: 1.8, hasta: 2.4 }] }],
}
const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://almacen.test/u.mp4', url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: null, planos: LINEA.clips.map((c) => ({ n: c.n, request_id: `req-${c.n}`, costo_usd: 0, video_url: c.url! })) }
const CTX: ContextoDeComposicion = {
  planos: [{ n: 1, texto_en_pantalla: '', rol: 'gancho' }], relacion: '9:16', resolucion: '720p', subtitulos: 'conversacion', idioma: 'es',
  async marca() { return { logo: null, firma: null, diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), avisos: [] } },
}
const AHORA = new Date('2026-12-10T19:00:00Z')

describe('10-dic · E3 · el aviso de la letra llega a la composición (m1 de CC6)', () => {
  it('el aviso del puerto queda en los avisos de la composición', async () => {
    const S: PuertoDeComposicionDeVideo = {
      async analizar() { return { ok: true, id: 'an' } },
      async analisis() { return { ok: true, estado: 'en_fila', error: null, resultado: null } },
      async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [], aviso_fuente: 'subtítulos con Poppins: «Caveat» es de clase handwriting' } },
      async render() { return { ok: true, estado: 'en_fila', error: null, segundos_de_render: null } },
      async bajar() { return { ok: true, mp4: Buffer.from('mp4') } },
    }
    const P = { componerVideo: S, async guardarArchivos() { return { ok: true as const, urls: {} } } }
    const p = await pasoDeComposicion(P, { id: 'enc', client_id: 'cli' }, empezarRearmado(UNIDO, LINEA, true, AHORA), CTX, AHORA)
    if (!('sigue' in p)) throw new Error('debía pedir el render')
    expect(p.sigue.avisos).toContain('subtítulos con Poppins: «Caveat» es de clase handwriting')
  })
})
