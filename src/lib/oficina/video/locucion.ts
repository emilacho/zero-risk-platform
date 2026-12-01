/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · el paso `locucion`: la voz en off de la pieza, con la voz APROBADA del cliente, una vez por plano. US$ 0 por audio.
 *
 * Lee la «Locución» de cada plano del guion vigente (la propuesta aprobada, si hubo), pide cada tramo al servicio de voz con el perfil del cliente
 * (`oficina_perfiles_de_voz`, fuera del cerebro) y guarda los audios en el almacén de la oficina.
 *  · NUNCA frena la pieza: si algo falta (perfil, servicio, un tramo), la pieza sigue SIN locución y queda una ficha de sugerencia que lo dice.
 *  · Todo o nada: si un tramo falla, no hay locución (una voz que se corta en un plano se oye peor que ninguna).
 *  · Sin perfil aprobado NO se elige una voz por el cliente: la voz es de la marca y la aprueba alguien con nombre.
 *  · Si un tramo dura más que su plano, se avisa; no se recortan palabras ni se acelera la voz.
 *  · En seco no se llama al servicio.
 *  · 01-dic · voz a pedido (DALE de Emilio 11:11Z y 12:16Z): el motor del perfil elige el servicio — Kokoro y Chatterbox (`voz-fija`) son
 *    nuestros (US$ 0 por audio); OpenAI es de pago POR USO y su costo entra en el `costo_usd` del paso (también si después falla, porque ya se gastó).
 *    La voz fija tarda minutos: se le piden todos los tramos de una vez y se recogen dentro de `PRESUPUESTO_DE_LA_LOCUCION_MS`.
 * Todavía no está en ninguna plantilla: la mezcla en la unión llega en otra entrega, y sin ella estos audios no suenan en la pieza.
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { Ficha } from '../tipos'
import type { Plano } from './guion'

export const FUNCION_LOCUCION = 'locucion'
export const ARTEFACTO_LOCUCION = 'locucion'
/** lo que una voz puede pasarse de su plano sin aviso (una respiración) */
export const HOLGURA_DEL_TRAMO_S = 0.3
/** 01-dic · voz a pedido · cuánto del turno (800 s) se puede ir en recoger la voz: lo que no alcance, se recoge al volver a armar la pieza */
export const PRESUPUESTO_DE_LA_LOCUCION_MS = 690_000

/** la voz aprobada del cliente (una fila activa de `oficina_perfiles_de_voz`) */
export interface PerfilDeVoz { motor: import('../../voz/biblioteca').MotorDeVoz; voz: string; velocidad: number; aprobado_por: string; aprobado_en: string }
export interface TramoDeLocucion { plano: number; desde: number; hasta: number; texto: string }
export interface TramoGrabado extends TramoDeLocucion { url: string; duracion_s: number; cabe: boolean }
export interface Locucion {
  hay_locucion: boolean
  tramos: TramoGrabado[]
  voz?: Pick<PerfilDeVoz, 'motor' | 'voz' | 'velocidad' | 'aprobado_por'>
  /** por qué no hay locución (vacío si la hay) */
  causa?: string
  avisos: string[]
  simulado?: boolean
}

/** los planos que llevan voz, en orden (sin locución = el plano no lleva voz) */
export function tramosDeLocucion(planos: Array<Pick<Plano, 'n' | 'desde' | 'hasta' | 'locucion'>>): TramoDeLocucion[] {
  return planos.filter((p) => typeof p.locucion === 'string' && p.locucion.trim()).map((p) => ({ plano: p.n, desde: p.desde, hasta: p.hasta, texto: (p.locucion as string).trim() }))
}

/** ¿cabe la voz en su plano? (con la holgura de una respiración) */
export const cabeEnSuPlano = (t: Pick<TramoDeLocucion, 'desde' | 'hasta'>, duracion_s: number): boolean => duracion_s <= t.hasta - t.desde + HOLGURA_DEL_TRAMO_S

const nombreDelTramo = (plano: number) => `locucion-plano-${plano}.wav`

type Salida = { res: { costo_usd: number; artefacto: Record<string, unknown>; fichas?: Ficha[]; reemplazar_fichas?: { origen: 'chequeo'; donde: string } } }

export async function pasoDeLocucion(P: Puertos, enc: Encargo, reloj: () => number = Date.now): Promise<Salida> {
  const e = enc.estado_del_motor
  const g = datos(e, 'guion') as unknown as { planos?: Plano[] } | undefined
  const tramos = tramosDeLocucion(Array.isArray(g?.planos) ? g.planos : [])
  const fin = (l: Locucion, fichas: Ficha[] = [], costo_usd = 0): Salida => ({ res: { costo_usd: Math.round(costo_usd * 1e6) / 1e6, artefacto: l as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: 'locucion' }, ...(fichas.length ? { fichas } : {}) } })
  // la ficha dice que la pieza sale sin la voz que pidió la hoja; no frena (sugerencia)
  const sinVoz = (causa: string, costo_usd = 0): Salida => fin({ hay_locucion: false, tramos: [], causa, avisos: [] }, [fichaNueva(`locucion-sin-voz-${e.pasos_ejecutados}`, 'chequeo', 'locucion', 'sugerencia', `la pieza sale sin locución: ${causa}`, 'la locución de la hoja de planos', 'revisar la voz del cliente y el servicio de voz')], costo_usd)
  if (!tramos.length) return fin({ hay_locucion: false, tramos: [], causa: 'ningún plano trae locución', avisos: [] })
  if (enc.dry_run) return fin({ hay_locucion: false, tramos: [], causa: 'en seco no se graba la voz', avisos: [], simulado: true })
  if (!P.perfilDeVoz) return sinVoz('la lectura de la voz del cliente no está conectada en este entorno')
  const perfil = await P.perfilDeVoz(enc.client_id)
  if (perfil && 'error' in perfil) return sinVoz(`no se pudo leer la voz del cliente: ${perfil.error}`)
  if (!perfil) return sinVoz('el cliente no tiene una voz aprobada')
  if (!P.hablar) return sinVoz('el servicio de voz no está conectado en este entorno')
  // 01-dic · voz a pedido: la voz fija tarda minutos por tramo; se le piden todos de una vez y se recogen dentro del tiempo del turno
  const hasta = reloj() + PRESUPUESTO_DE_LA_LOCUCION_MS
  if (P.adelantarVoz) {
    try { await P.adelantarVoz({ motor: perfil.motor, voz: perfil.voz, textos: tramos.map((t) => t.texto) }) } catch { /* sin respuesta: cada tramo se pide igual al recogerlo */ }
  }
  const grabados: Array<TramoDeLocucion & { wav: Buffer; duracion_s: number }> = []
  let costo = 0
  for (const t of tramos) {
    const limite_ms = hasta - reloj()
    if (limite_ms <= 0) return sinVoz(`se acabó el tiempo del turno antes del plano ${t.plano} (el servicio sigue trabajando: al volver a armar la pieza se recoge)`, costo)
    const r = await P.hablar({ texto: t.texto, voz: perfil.voz, velocidad: perfil.velocidad, motor: perfil.motor, limite_ms })
    costo += r.ok ? (r.costo_usd ?? 0) : 0
    if (!r.ok) return sinVoz(`el plano ${t.plano} no se pudo grabar (${r.error})`, costo)
    grabados.push({ ...t, wav: r.wav, duracion_s: r.duracion_s })
  }
  const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/locucion-${e.pasos_ejecutados}`, grabados.map((x) => ({ nombre: nombreDelTramo(x.plano), bytes: x.wav, tipo: 'audio/wav' })))
  if (!gu.ok) return sinVoz(`no se pudieron guardar los audios: ${gu.error}`, costo)
  const faltan = grabados.filter((x) => !gu.urls[nombreDelTramo(x.plano)]).map((x) => x.plano)
  if (faltan.length) return sinVoz(`el almacén no devolvió la dirección del audio de ${faltan.length === 1 ? 'el plano' : 'los planos'} ${faltan.join(', ')}`, costo)
  const listos: TramoGrabado[] = grabados.map(({ wav: _wav, ...x }) => ({ ...x, url: gu.urls[nombreDelTramo(x.plano)], cabe: cabeEnSuPlano(x, x.duracion_s) }))
  const avisos = listos.filter((x) => !x.cabe).map((x) => `plano ${x.plano}: la voz dura ${x.duracion_s.toFixed(1)} s y el plano ${(x.hasta - x.desde).toFixed(1)} s`)
  const fichas = avisos.length ? [fichaNueva(`locucion-larga-${e.pasos_ejecutados}`, 'chequeo', 'locucion', 'sugerencia', `la voz no cabe en su plano: ${avisos.join('; ')}`, 'la duración de cada plano', 'acortar la locución de esos planos o alargarlos')] : []
  return fin({ hay_locucion: true, tramos: listos, voz: { motor: perfil.motor, voz: perfil.voz, velocidad: perfil.velocidad, aprobado_por: perfil.aprobado_por }, avisos }, fichas, costo)
}
