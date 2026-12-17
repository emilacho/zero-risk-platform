/**
 * LECTURA POR CUENTA EN EL PORTERO (encargo 18 · Parte 2 · 30-nov · firma de Emilio) · construida APAGADA: Emilio la enciende.
 *  · Lee los últimos N videos de cada CUENTA REFERENTE (fichas `cuenta_referente`) y guarda métricas por video CON FECHA en
 *    `cerebro_tendencias` (subcategoria `cuenta_referente`): de ahí sale la MEDIANA de la propia cuenta que usa la vara.
 *  · Redes por lo YA instalado (nada nuevo se contrata): TikTok `apidojo~tiktok-scraper` (@cuenta) · Instagram `apify~instagram-scraper`
 *    (perfil directo, el mismo actor de comentarios) · X `apidojo~tweet-scraper` (`from:cuenta`) · YouTube por su API OFICIAL GRATUITA
 *    (`YOUTUBE_API_KEY`; si falta, se DECLARA y se sigue).
 *  · Interruptor `PORTERO_LECTURA_POR_CUENTA` (apagado por omisión ⇒ el paso ni deja renglón, patrón comentarios_industria).
 *  · Cadencia: una cuenta se relee a los 7 días, no antes (como las cuentas de comentarios). Topes de gasto por llamada y por día.
 *  · Tras guardar, la alerta ≥5× de la corrida queda marcada en el cerebro (para la mesa, NO a Emilio). Nunca lanza: todo se DICE.
 */
import { ejecutarEnApify, piezaDe, guardarTendencias, type Pieza } from './tendencias'
import { analizarCuentas } from '../cerebro/portero/vara-de-tendencias'
import { marcarAlertasDeTendencias } from './alertas-de-tendencias'
import { cuentasReferentesVigentes, sincronizarCuentasReferentes, type CuentaVigente, type Db } from './cuentas-referentes'

type Fila = Record<string, unknown>
type Traer = (url: string, init?: RequestInit) => Promise<Response>
const lista = (x: unknown): Fila[] => (Array.isArray(x) ? (x as Fila[]) : [])
const num = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null }

export const PASO_DE_LECTURA_POR_CUENTA = 'lectura_por_cuenta' as const
export const lecturaPorCuentaEncendida = (env: Record<string, string | undefined> = process.env): boolean =>
  String(env.PORTERO_LECTURA_POR_CUENTA ?? '').trim().toLowerCase() === 'on'

/** últimos videos que se piden por cuenta (suficiente para la mediana sin pagar de más) */
export const PIEZAS_POR_CUENTA = 12
export const DIAS_ENTRE_LECTURAS_DE_UNA_CUENTA = 7
/** topes de gasto Apify: medidos el 31-oct (~US$ 0,012 por corrida); el tope frena, no estima */
export const TOPE_DE_UNA_CUENTA_USD = 0.08
export const TOPE_DEL_DIA_USD = 0.5
export const SUBCATEGORIA_DE_CUENTA = 'cuenta_referente'

export const ACTOR_DE_CUENTA: Readonly<Record<string, string>> = {
  tiktok: 'apidojo~tiktok-scraper',
  instagram: 'apify~instagram-scraper', // el MISMO actor ya instalado para publicaciones de un perfil (comentarios-de-redes)
  x: 'apidojo~tweet-scraper',
}

export interface ConsultaDeCuenta { red: 'tiktok' | 'instagram' | 'x'; actor: string; input: Record<string, unknown>; cuenta: CuentaVigente; nivel: 'directa' | 'competencia'; origen: 'competidor' | 'referencia' }

/** capa → nivel/origen de la fila guardada: competencia = cuenta de competidor (directa); mercado = referente del rubro */
const nivelDe = (c: CuentaVigente) => (c.capa === 'competencia' ? ({ nivel: 'directa', origen: 'competidor' } as const) : ({ nivel: 'competencia', origen: 'referencia' } as const))

/** la consulta Apify de una cuenta (YouTube NO va por Apify: va por la API oficial gratuita) */
export function consultaDeCuenta(c: CuentaVigente, n = PIEZAS_POR_CUENTA): ConsultaDeCuenta | null {
  if (c.red === 'tiktok') return { red: 'tiktok', actor: ACTOR_DE_CUENTA.tiktok, input: { startUrls: [`https://www.tiktok.com/@${c.handle}`], maxItems: n }, cuenta: c, ...nivelDe(c) }
  if (c.red === 'instagram') return { red: 'instagram', actor: ACTOR_DE_CUENTA.instagram, input: { directUrls: [`https://www.instagram.com/${c.handle}/`], resultsType: 'posts', resultsLimit: n }, cuenta: c, ...nivelDe(c) }
  if (c.red === 'x') return { red: 'x', actor: ACTOR_DE_CUENTA.x, input: { searchTerms: [`from:${c.handle}`], maxItems: n, sort: 'Latest' }, cuenta: c, ...nivelDe(c) }
  return null
}

/** qué cuentas tocan hoy: nunca leída, o leída hace ≥7 días (UNA consulta a la base para todas) */
export async function cuentasQueTocanHoy(a: { cuentas: ReadonlyArray<CuentaVigente>; clientId: string; urlDeLaBase: string; llave: string; ahora: Date; fetchImpl?: Traer }): Promise<{ tocan: CuentaVigente[]; en_cadencia: number; error?: string }> {
  if (!a.cuentas.length) return { tocan: [], en_cadencia: 0 }
  const traer: Traer = a.fetchImpl ?? ((u, i) => fetch(u, i))
  const desde = new Date(a.ahora.getTime() - DIAS_ENTRE_LECTURAS_DE_UNA_CUENTA * 86_400_000).toISOString()
  const url = `${a.urlDeLaBase.replace(/\/$/, '')}/rest/v1/cerebro_tendencias?client_id=eq.${encodeURIComponent(a.clientId)}&subcategoria=eq.${SUBCATEGORIA_DE_CUENTA}&observado_en=gte.${encodeURIComponent(desde)}&select=red,consulta&limit=1000`
  const r = await traer(url, { headers: { apikey: a.llave, Authorization: `Bearer ${a.llave}` } })
  if (!r.ok) return { tocan: [], en_cadencia: 0, error: `cerebro_tendencias respondió HTTP ${r.status}: sin cadencia no se raspa (mejor quieto que doble)` }
  const recientes = new Set(lista(await r.json()).map((f) => `${String(f.red)}|${String(f.consulta)}`))
  const tocan = a.cuentas.filter((c) => !recientes.has(`${c.red}|cuenta:@${c.handle}`))
  return { tocan, en_cadencia: a.cuentas.length - tocan.length }
}

/** YouTube por la vía oficial GRATUITA (3 llamadas por cuenta: canal → subidas → estadísticas); sin llave, declarado */
export async function videosDeYouTube(a: { cuenta: CuentaVigente; llave: string; n?: number; fetchImpl?: Traer }): Promise<{ piezas: Pieza[]; error?: string }> {
  if (!a.llave) return { piezas: [], error: 'sin YOUTUBE_API_KEY: YouTube no se lee (la vía oficial es gratuita; Emilio decide crearla)' }
  const traer: Traer = a.fetchImpl ?? ((u, i) => fetch(u, i))
  const n = Math.min(a.n ?? PIEZAS_POR_CUENTA, 50)
  const base = 'https://www.googleapis.com/youtube/v3'
  const { nivel, origen } = nivelDe(a.cuenta)
  try {
    const ch = await traer(`${base}/channels?part=contentDetails&forHandle=${encodeURIComponent('@' + a.cuenta.handle)}&key=${encodeURIComponent(a.llave)}`)
    if (!ch.ok) return { piezas: [], error: `youtube channels HTTP ${ch.status}` }
    const canal = lista(((await ch.json()) as Fila).items)[0] as Fila | undefined
    const subidas = String((((canal?.contentDetails as Fila | undefined)?.relatedPlaylists as Fila | undefined)?.uploads ?? '') || '')
    if (!subidas) return { piezas: [], error: `youtube: el canal @${a.cuenta.handle} no aparece por su manejo` }
    const pl = await traer(`${base}/playlistItems?part=contentDetails&playlistId=${encodeURIComponent(subidas)}&maxResults=${n}&key=${encodeURIComponent(a.llave)}`)
    if (!pl.ok) return { piezas: [], error: `youtube playlistItems HTTP ${pl.status}` }
    const ids = lista(((await pl.json()) as Fila).items).map((x) => String(((x.contentDetails as Fila | undefined)?.videoId ?? '') || '')).filter(Boolean)
    if (!ids.length) return { piezas: [] }
    const vs = await traer(`${base}/videos?part=statistics,snippet&id=${ids.join(',')}&key=${encodeURIComponent(a.llave)}`)
    if (!vs.ok) return { piezas: [], error: `youtube videos HTTP ${vs.status}` }
    const piezas: Pieza[] = []
    for (const v of lista(((await vs.json()) as Fila).items)) {
      const st = (v.statistics ?? {}) as Fila
      const sn = (v.snippet ?? {}) as Fila
      const id = String(v.id ?? '')
      if (!id) continue
      piezas.push({
        red: 'youtube' as never, nivel, origen, consulta: `cuenta:@${a.cuenta.handle}`, pais: null,
        post_ref: id, url: `https://www.youtube.com/watch?v=${id}`, autor: a.cuenta.handle,
        texto: typeof sn.title === 'string' ? sn.title : null, tipo: 'video', media_url: null, video_id: null,
        vistas: num(st.viewCount), me_gusta: num(st.likeCount), compartidos: null, comentarios: num(st.commentCount),
        publicado_en: typeof sn.publishedAt === 'string' ? sn.publishedAt : null,
      } as unknown as Pieza)
    }
    return { piezas }
  } catch (e) {
    return { piezas: [], error: `youtube: ${e instanceof Error ? e.message : String(e)}` }
  }
}

export interface ResultadoDeLectura {
  estado: 'apagado' | 'corrida' | 'sin_base' | 'sin_token'
  sincronizacion?: { altas: number; bajas: number; total: number }
  cuentas?: { vigentes: number; tocaban: number; leidas: number; en_cadencia: number; sin_presupuesto: number }
  guardadas?: number
  alertas?: { halladas: number; marcadas: number }
  gasto_usd: number
  errores: string[]
}

/**
 * El paso completo de UN cliente: sincroniza la lista, lee las cuentas que tocan (hasta el tope del día), guarda con fecha y marca alertas.
 * `ejecutar` inyectable para pruebas; sin él, Apify real con su tope por corrida.
 */
export async function lecturaPorCuenta(a: {
  db: Db; cliente: { config?: unknown } | null; clientId: string
  urlDeLaBase: string; llave: string; token: string; ahora: Date
  env?: Record<string, string | undefined>
  ejecutar?: (actor: string, input: Record<string, unknown>, topeUsd: number) => Promise<{ items: unknown[]; costo_usd: number }>
  fetchImpl?: Traer
  nuevoId?: () => string
}): Promise<ResultadoDeLectura> {
  const env = a.env ?? process.env
  const errores: string[] = []
  if (!lecturaPorCuentaEncendida(env)) return { estado: 'apagado', gasto_usd: 0, errores: [] }
  if (!a.urlDeLaBase || !a.llave) return { estado: 'sin_base', gasto_usd: 0, errores: ['la base no está configurada en el servidor'] }
  const nuevoId = a.nuevoId ?? (() => crypto.randomUUID())

  // 1 · la lista entra y sale sola: propuesta desde el alta + lo que ya rinde en tendencias (US$ 0, solo la base)
  const td = await a.db.from('cerebro_tendencias').select('red, autor, origen, vistas, me_gusta').eq('client_id', a.clientId).order('observado_en', { ascending: false }).limit(1000)
  const sinc = await sincronizarCuentasReferentes({ db: a.db, clientId: a.clientId, cliente: a.cliente, tendencias: (td.error ? [] : lista(td.data)) as never, ahora: a.ahora, nuevoId })
  if (td.error) errores.push(`cerebro_tendencias (propuesta): ${String(td.error.message ?? td.error)}`)
  sinc.errores.forEach((x) => errores.push(x))

  const vig = await cuentasReferentesVigentes(a.db, a.clientId)
  if (vig.error) errores.push(vig.error)
  const cad = await cuentasQueTocanHoy({ cuentas: vig.cuentas, clientId: a.clientId, urlDeLaBase: a.urlDeLaBase, llave: a.llave, ahora: a.ahora, fetchImpl: a.fetchImpl })
  if (cad.error) errores.push(cad.error)

  // 2 · leer lo que toca, hasta el tope del día (YouTube gratis va aparte y no consume el tope de Apify)
  const deApify = cad.tocan.filter((c) => c.red !== 'youtube')
  const deYouTube = cad.tocan.filter((c) => c.red === 'youtube')
  if (deApify.length && !a.token && !a.ejecutar) return { estado: 'sin_token', sincronizacion: sinc, gasto_usd: 0, errores: [...errores, 'sin llave de Apify: las cuentas de TikTok/Instagram/X no se leen'] }
  const ejecutar = a.ejecutar ?? ejecutarEnApify({ token: a.token, fetchImpl: a.fetchImpl })
  let gasto = 0
  let sinPresupuesto = 0
  let leidas = 0
  const piezas: Pieza[] = []
  for (const c of deApify) {
    if (gasto >= TOPE_DEL_DIA_USD) { sinPresupuesto++; continue }
    const q = consultaDeCuenta(c)
    if (!q) continue
    try {
      const r = await ejecutar(q.actor, q.input, Math.min(TOPE_DE_UNA_CUENTA_USD, TOPE_DEL_DIA_USD - gasto))
      gasto += r.costo_usd
      leidas++
      for (const item of r.items) {
        const p = piezaDe(q.red, item, { nivel: q.nivel, origen: q.origen, consulta: `cuenta:@${c.handle}`, pais: null })
        if (p) piezas.push(p)
      }
    } catch (e) { errores.push(`@${c.handle} (${c.red}): ${e instanceof Error ? e.message : String(e)}`) }
  }
  for (const c of deYouTube) {
    const yt = await videosDeYouTube({ cuenta: c, llave: String(env.YOUTUBE_API_KEY ?? ''), fetchImpl: a.fetchImpl })
    if (yt.error) errores.push(`@${c.handle} (youtube): ${yt.error}`)
    else leidas++
    piezas.push(...yt.piezas)
  }

  // 3 · guardar con fecha (la mediana de la vara sale de aquí) y marcar la alerta ≥5× de la corrida (para la mesa, NO a Emilio)
  const g = piezas.length ? await guardarTendencias({ clientId: a.clientId, piezas, urlDeLaBase: a.urlDeLaBase, llave: a.llave, ahora: a.ahora, fetchImpl: a.fetchImpl, subcategoria: SUBCATEGORIA_DE_CUENTA }) : { guardadas: 0 as number, error: undefined as string | undefined }
  if (g.error) errores.push(g.error)
  const alertas = g.error ? [] : analizarCuentas(piezas).alertas
  const marca = alertas.length ? await marcarAlertasDeTendencias({ clientId: a.clientId, alertas, urlDeLaBase: a.urlDeLaBase, llave: a.llave, ahora: a.ahora, fetchImpl: a.fetchImpl }) : { marcadas: 0, errores: [] }
  marca.errores.forEach((x) => errores.push(x))

  return {
    estado: 'corrida',
    sincronizacion: { altas: sinc.altas, bajas: sinc.bajas, total: sinc.total },
    cuentas: { vigentes: vig.cuentas.length, tocaban: cad.tocan.length, leidas, en_cadencia: cad.en_cadencia, sin_presupuesto: sinPresupuesto },
    guardadas: g.guardadas, alertas: { halladas: alertas.length, marcadas: marca.marcadas }, gasto_usd: gasto, errores,
  }
}
