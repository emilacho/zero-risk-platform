/**
 * 01-dic · Sprint 3 · voz a pedido (CC3) · cliente del servicio `voz-fija` de Railway (`services/voz-fija`: Chatterbox con las 4 voces fijas de la
 * biblioteca, duerme sin pedidos, ≈ US$ 0,05 de máquina por locución).
 *
 * Una locución tarda MINUTOS en ese servicio (arranque en frío + ~2,5 min por 8 s de voz), así que no se espera con la conexión abierta:
 * se pide (`POST /pedir`, idempotente por clave), se pregunta cada tanto (`GET /estado/<clave>`) y se recoge (`GET /audio/<clave>`).
 *  · La clave sale del contenido (`loc-` + sha256 de voz y texto): el mismo texto con la misma voz no se genera dos veces, y si el turno se
 *    acaba a mitad, al volver a armar la pieza se recoge lo que el servicio ya terminó.
 *  · Si el servicio se durmió o reinició y ya no conoce la clave (404), se vuelve a pedir.
 *  · Sin `VOZ_FIJA_URL` + `VOZ_FIJA_KEY` no hay servicio (null). Nada lanza.
 *  · 16-dic (CC3 · GO Lenovo 18:29Z) · DESPERTAR: mientras el servicio arranca (≈1–2 min cargando el modelo), Railway responde 502/503/504
 *    («Application failed to respond») o la llamada se corta. Antes eso cortaba el turno al primer intento; ahora se espera y se vuelve a
 *    pedir (idempotente por clave) mientras quede tiempo. Un 500 (error del propio servicio) sigue cortando enseguida.
 *  · 22-dic · S4-16 (b) · la expresión y el idioma del perfil viajan en el pedido y entran en la clave SOLO si cambian algo (sin ellos, la clave y el
 *    cuerpo de siempre: lo ya generado se sigue recogiendo). Un servicio que no los conoce (versión vieja) no los devuelve en su estado: entonces
 *    no se acepta su audio, porque sería la voz de siempre callada.
 */
import { createHash } from 'node:crypto'
import { duracionDelWav, type ResultadoDeVoz } from './cliente'
import { EXPRESION_DE_SIEMPRE, IDIOMA_DE_SIEMPRE, type ControlesAplicados } from './controles'

export interface ServicioDeVozFija { url: string; llave: string }
type Fetch = typeof fetch

/** el servicio, si está configurado entero (dirección + llave) */
export function servicioDeVozFija(env: { VOZ_FIJA_URL?: string; VOZ_FIJA_KEY?: string }): ServicioDeVozFija | null {
  const url = (env.VOZ_FIJA_URL ?? '').trim().replace(/\/+$/, '')
  const llave = (env.VOZ_FIJA_KEY ?? '').trim()
  if (!url || !llave || !/^https?:\/\//.test(url)) return null
  return { url, llave }
}

/** la clave del pedido: sale del contenido, así es la misma en cada turno que pida esa locución */
export const claveDeLocucion = (voz: string, texto: string, c: ControlesAplicados = {}): string =>
  `loc-${createHash('sha256').update(JSON.stringify(c.idioma || c.expresion || c.ritmo !== undefined ? [voz, texto, c.idioma ?? IDIOMA_DE_SIEMPRE, c.expresion ?? EXPRESION_DE_SIEMPRE, ...(c.ritmo !== undefined ? [c.ritmo] : [])] : [voz, texto])).digest('hex')}`
/** el cuerpo del pedido: los controles solo si cambian algo */
const cuerpoDelPedido = (p: PedidoDeVozFija) => JSON.stringify({ clave: claveDeLocucion(p.voz, p.texto, p.controles), texto: p.texto, voz: p.voz, ...(p.controles?.idioma ? { idioma: p.controles.idioma } : {}), ...(p.controles?.expresion ? { expresion: p.controles.expresion } : {}), ...(p.controles?.ritmo !== undefined ? { ritmo: p.controles.ritmo } : {}) })
export interface PedidoDeVozFija { texto: string; voz: string; /** 22-dic · S4-16 (b) */ controles?: ControlesAplicados }

/** cada cuánto se pregunta y cuánto espera cada llamada */
export const SONDEO_DE_LA_VOZ_FIJA = { intervaloMs: 10_000, llamadaMs: 30_000 } as const
/** 16-dic · lo que responde el frente de Railway mientras el servicio despierta (no el servicio): se espera, no se corta */
export const DESPERTANDO = new Set([502, 503, 504])

type Estado = { estado?: string; error?: string; idioma?: string; expresion?: string; ritmo?: number }
type Opciones = { limiteMs: number; esperar?: (ms: number) => Promise<void>; ahora?: () => number }

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function pedirJson(s: ServicioDeVozFija, f: Fetch, ruta: string, init: RequestInit = {}): Promise<{ status: number; cuerpo: Estado } | { red: string }> {
  try {
    const r = await f(`${s.url}${ruta}`, { ...init, headers: { 'content-type': 'application/json', 'x-voz-key': s.llave }, signal: AbortSignal.timeout(SONDEO_DE_LA_VOZ_FIJA.llamadaMs) })
    let cuerpo: Estado = {}
    try { cuerpo = (await r.json()) as Estado } catch { /* sin cuerpo legible */ }
    return { status: r.status, cuerpo }
  } catch (e) {
    return { red: e instanceof Error ? e.message : String(e) }
  }
}

/** pide la locución sin esperarla (lo usa el paso para que el servicio vaya adelantando los tramos siguientes); true si quedó pedida */
export async function encargarVozFija(s: ServicioDeVozFija, p: PedidoDeVozFija, f: Fetch = fetch): Promise<boolean> {
  const r = await pedirJson(s, f, '/pedir', { method: 'POST', body: cuerpoDelPedido(p) })
  return 'status' in r && r.status === 202
}

/** una locución: pide, pregunta hasta que esté lista (o se acabe `limiteMs`) y trae el wav */
export async function hablarConVozFija(s: ServicioDeVozFija, p: PedidoDeVozFija, f: Fetch = fetch, o: Opciones): Promise<ResultadoDeVoz> {
  const esperar = o.esperar ?? dormir
  const ahora = o.ahora ?? Date.now
  const fin = ahora() + o.limiteMs
  const clave = claveDeLocucion(p.voz, p.texto, p.controles)
  const pedir = () => pedirJson(s, f, '/pedir', { method: 'POST', body: cuerpoDelPedido(p) })
  let r = await pedir()
  for (;;) {
    // 16-dic · despertando (o sin respuesta mientras arranca): se espera y se vuelve a PEDIR, que es idempotente por clave
    if ('red' in r || DESPERTANDO.has(r.status)) {
      const que = 'red' in r ? `sin respuesta: ${r.red}` : `${r.status} (despertando)`
      if (ahora() + SONDEO_DE_LA_VOZ_FIJA.intervaloMs > fin) return { ok: false, error: `servicio de voz fija ${que}: no despertó a tiempo`, reintentar: true }
      await esperar(SONDEO_DE_LA_VOZ_FIJA.intervaloMs)
      r = await pedir()
      continue
    }
    if (r.status === 404) {
      // el servicio se durmió o reinició y olvidó la clave: se vuelve a pedir. Si responde «despertando», vuelve arriba, donde SE ESPERA
      // (este `continue` vive dentro del 404 a propósito: fuera de él, un despertar no atendido arriba giraba sin esperar · 🟡 CC6 a #1373)
      r = await pedir()
      if ('red' in r || DESPERTANDO.has(r.status)) continue
    }
    if (r.status !== 200 && r.status !== 202) {
      const detalle = typeof r.cuerpo.error === 'string' ? `: ${r.cuerpo.error}` : ''
      return { ok: false, error: `servicio de voz fija ${r.status}${detalle}`, reintentar: r.status === 429 || r.status >= 500 }
    }
    if (r.cuerpo.estado === 'fallo') return { ok: false, error: `el servicio de voz fija no pudo hablar${r.cuerpo.error ? ` (${r.cuerpo.error})` : ''}`, reintentar: true }
    if (r.cuerpo.estado === 'listo') {
      // 22-dic · S4-16 (b) · con controles, el servicio tiene que devolverlos tal cual: uno viejo los ignora y leería con la voz de siempre
      const pidio = p.controles ?? {}
      if ((pidio.idioma || pidio.expresion || pidio.ritmo !== undefined) && ((r.cuerpo.idioma ?? '') !== (pidio.idioma ?? IDIOMA_DE_SIEMPRE) || (r.cuerpo.expresion ?? '') !== (pidio.expresion ?? EXPRESION_DE_SIEMPRE) || (pidio.ritmo !== undefined && r.cuerpo.ritmo !== pidio.ritmo))) {
        return { ok: false, error: 'el servicio de voz fija no aplicó la expresión, el idioma o el ritmo del perfil (¿versión vieja?)', reintentar: false }
      }
      break
    }
    if (ahora() + SONDEO_DE_LA_VOZ_FIJA.intervaloMs > fin) return { ok: false, error: 'la voz fija no estuvo lista a tiempo (el servicio sigue trabajando: al volver a armar la pieza se recoge)', reintentar: true }
    await esperar(SONDEO_DE_LA_VOZ_FIJA.intervaloMs)
    r = await pedirJson(s, f, `/estado/${encodeURIComponent(clave)}`)
  }
  try {
    const a = await f(`${s.url}/audio/${encodeURIComponent(clave)}`, { headers: { 'x-voz-key': s.llave }, signal: AbortSignal.timeout(SONDEO_DE_LA_VOZ_FIJA.llamadaMs) })
    if (!a.ok) return { ok: false, error: `servicio de voz fija ${a.status} al recoger el audio`, reintentar: a.status === 404 || a.status === 409 || a.status >= 500 }
    const wav = Buffer.from(await a.arrayBuffer())
    const duracion_s = duracionDelWav(wav)
    if (duracion_s === null || duracion_s <= 0) return { ok: false, error: 'el servicio de voz fija no devolvió un wav con audio', reintentar: false }
    return { ok: true, wav, duracion_s: Math.round(duracion_s * 1000) / 1000 }
  } catch (e) {
    return { ok: false, error: `servicio de voz fija sin respuesta: ${e instanceof Error ? e.message : String(e)}`, reintentar: true }
  }
}
