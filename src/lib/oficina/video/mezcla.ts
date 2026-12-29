/**
 * 10-dic · Sprint 3 · M6d «sonido» (CC3) · LA MEZCLA que se le pide al unidor (`POST /video/unir`, `mezcla`, M6c): los efectos de la hoja, con las tomas del kit.
 * Puro: sin red ni base. Recibe los planos del guion (con sus efectos ya verificados por `efectosDelPlano`), los clips EN EL ORDEN en que se unen y el kit.
 *  · cada efecto cae en el segundo del VIDEO UNIDO: el inicio de su plano (la suma de los clips anteriores) + su segundo dentro del plano + el adelanto del kit (`offset_ms`);
 *  · la toma: la del papel, rotando por plano para que dos planos con el mismo papel no suenen idénticos (fijo: misma pieza = mismas tomas);
 *  · el volumen: el del papel en el kit (`level_db`) sobre la base de los efectos, dentro de lo que el unidor acepta;
 *  · dos efectos más cerca que la distancia mínima del papel (`min_gap_ms`) se enciman: el segundo no entra, y se avisa;
 *  · un papel que el kit no trae, o un plano que no está en el video unido, no entra, y se avisa. Nunca se adivina otro papel.
 * La música propia NO va todavía: no hay biblioteca de música (la fuente la decide Emilio, diseño M6 §6). Sin música, la pieza conserva la del clip.
 * Diseño: zr-vault raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md §4
 */
import type { Plantilla } from '../tipos'
import type { EfectoDelPlano } from './sonido'
import type { LockDelKit } from '../../voz/kit'
import { HOLGURA_DEL_TRAMO_S } from './locucion'

/** lo que espera el unidor (services/agent-runner/src/lib/video-unir.ts · `Mezcla`) */
export interface EfectoParaMezclar { url: string; en_s: number; volumen_db: number }
export interface MezclaDelUnidor { voz: Array<{ url: string; en_s: number }>; musica: { url: string; volumen_db: number } | null; efectos: EfectoParaMezclar[]; efectos_sin_bajar?: { refuerzo_db: number }; /** 21-dic · M6 · ver `efectosMedidosEncendido` */ efectos_medidos?: { abajo_db: number } }

/** la base de los efectos: debajo del ambiente y de la voz (el volumen parejo del final sube todo junto) · la misma `EFECTO_DB` del unidor */
export const BASE_DE_LOS_EFECTOS_DB = -6
/** lo que acepta el unidor (`VOLUMEN_DB_MIN` / `VOLUMEN_DB_MAX`) */
export const VOLUMEN_DB_MIN = -40
export const VOLUMEN_DB_MAX = 6
/** lo que acepta el unidor: 3 por plano × 30 planos */
export const MAX_EFECTOS = 90

/** la plantilla enciende los efectos (`limites.video.sonido: true`; solo `true` de verdad) */
export const sonidoEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { sonido?: unknown }).sonido === true

/**
 * 13-dic · DALE de Emilio con verificación (CC3) · la GEMELA en código de la migración 202612131000: enciende los efectos en una plantilla
 * (`limites.video.sonido = true`). No toca nada más: ni los pasos, ni `musica_propia` (sigue apagada), ni las demás llaves de `limites.video`.
 */
export function conSonidoEncendido<T extends Pick<Plantilla, 'limites'>>(pl: T): T {
  return { ...pl, limites: { ...pl.limites, video: { ...((pl.limites.video ?? {}) as Record<string, unknown>), sonido: true } } }
}

/**
 * 16-dic · el NIVEL de los efectos (Emilio rechazó la muestra 2: con voz, la mezcla los bajaba hasta no oírse) · interruptor APAGADO:
 * `limites.video.efectos_nivel` ausente o desconocido = como hoy (se bajan con la voz). Con un nivel, el unidor NO los baja y los sube `refuerzo_db`.
 * Los niveles son las opciones 3 y 4 de la muestra 02b (zr-vault raw/evidencia/2026-12-16-cc3-muestras/): elegir uno y encenderlo es decisión de Emilio.
 */
export const NIVELES_DE_LOS_EFECTOS = { sin_bajar: 0, sin_bajar_mas6: 6 } as const
export type NivelDeLosEfectos = keyof typeof NIVELES_DE_LOS_EFECTOS
export function refuerzoDeLosEfectos(pl: Pick<Plantilla, 'limites'> | null | undefined): number | null {
  const v = pl ? ((pl.limites.video ?? {}) as { efectos_nivel?: unknown }).efectos_nivel : undefined
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(NIVELES_DE_LOS_EFECTOS, v) ? NIVELES_DE_LOS_EFECTOS[v as NivelDeLosEfectos] : null
}

/**
 * 21-dic · M6 (CC3) · EL NIVEL DE LOS EFECTOS POR MEDIDA · interruptor APAGADO: `limites.video.efectos_medidos` (solo `true`).
 * Emilio (21:27Z): «nivel de efectos fijado por medida estándar (unos dB bajo la voz, audibles) y medido en cada pieza — Emilio NO elige a oído».
 * Lenovo (22:55Z): P2 ✅ 6 dB bajo la voz, aceptable 3–9, momentánea (400 ms) · P3 ✅ a Riesgos solo lo que queda fuera de rango; todo al artefacto.
 * Encendido, el unidor mide cada toma y la voz, fija la ganancia y devuelve la medida (`MedidaDelSonido`). Reemplaza a `efectos_nivel` (de oído):
 * si están los dos, gana la medida y se avisa.
 */
export const ABAJO_DE_LA_VOZ_DB = 6
export const RANGO_ACEPTABLE_DB = { min: 3, max: 9 } as const
export const efectosMedidosEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { efectos_medidos?: unknown }).efectos_medidos === true
export const AVISO_GANA_LA_MEDIDA = 'el nivel de los efectos va por medida (6 dB bajo la voz); el nivel elegido de oído (`efectos_nivel`) no se usa'
/** lo que devuelve el unidor (services/agent-runner/src/lib/efectos-medidos.ts · `MedidaDelSonido`), tal cual */
export interface EfectoMedido { i: number; en_s: number; toma_lufs: number | null; referencia: { lufs: number; de: 'voz' | 'video' } | null; ganancia_db: number; alcanza: boolean; causa?: string; medido: { efecto_lufs: number | null; referencia_lufs: number | null; debajo_db: number | null; en_rango: boolean } }
export interface MedidaDelSonido { abajo_db: number; video_lufs: number | null; efectos: EfectoMedido[] }
const fmt = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',')
/** la cabecera con que vuelve la medida (la misma `CABECERA_DE_LA_MEDIDA` del unidor) */
export const CABECERA_DE_LA_MEDIDA = 'X-Medida-Del-Sonido'
/** lee la cabecera (JSON codificado). Si falta o no se entiende, null: el video sale igual, sin medida. Nunca lanza */
export function leerMedidaDelSonido(h: string | null | undefined): MedidaDelSonido | null {
  if (!h) return null
  try {
    const m = JSON.parse(decodeURIComponent(h)) as MedidaDelSonido
    return m && typeof m === 'object' && typeof m.abajo_db === 'number' && Array.isArray(m.efectos) ? m : null
  } catch { return null }
}
/** P3 · a Riesgos SOLO lo que quedó fuera de rango (o no se pudo medir): una línea por efecto, con lo medido. Lo demás vive en el artefacto */
export function avisosDeLaMedida(m: MedidaDelSonido | null | undefined): string[] {
  if (!m || !Array.isArray(m.efectos)) return []
  const r: string[] = []
  for (const e of m.efectos) {
    if (e?.medido?.en_rango === true) continue
    const donde = `el efecto del segundo ${fmt(Number(e?.en_s))}`
    const contra = e?.referencia?.de === 'video' ? 'el sonido del video' : 'la voz'
    const d = e?.medido?.debajo_db
    if (typeof d === 'number') r.push(`${donde} quedó ${fmt(d)} dB bajo ${contra} (lo aceptable es de ${RANGO_ACEPTABLE_DB.min} a ${RANGO_ACEPTABLE_DB.max})${d < RANGO_ACEPTABLE_DB.min ? ': puede tapar la voz' : ': puede no oírse'}`)
    else r.push(`${donde} no se pudo medir${e?.causa ? ` (${e.causa})` : ''}`)
  }
  return r
}

export interface PlanoConSonido { n: number; sonido?: EfectoDelPlano[] }
export interface ClipEnOrden { n: number; cortar_a_s: number }

const redondear = (x: number) => Math.round(x * 1000) / 1000

/**
 * los efectos de la pieza, ubicados en el video unido · `urlDeToma(archivo)` = la dirección de la toma en NUESTRO almacén (el unidor solo baja de ahí).
 * Devuelve la mezcla (vacía si no hay efectos) y un aviso por cada efecto que no entró.
 */
export function mezclaDeLosEfectos(planos: PlanoConSonido[], clips: ClipEnOrden[], lock: LockDelKit, urlDeToma: (archivo: string) => string): { mezcla: MezclaDelUnidor; avisos: string[] } {
  const avisos: string[] = []
  const total = clips.reduce((s, c) => s + c.cortar_a_s, 0)
  const inicio = new Map<number, number>()
  let t = 0
  for (const c of clips) { if (!inicio.has(c.n)) inicio.set(c.n, t); t += c.cortar_a_s }
  const candidatos: Array<EfectoParaMezclar & { papel: string; gap_s: number; plano: number }> = []
  for (const p of planos) {
    const efectos = p.sonido ?? []
    if (!efectos.length) continue
    const desde = inicio.get(p.n)
    if (desde === undefined) { avisos.push(`plano ${p.n}: no está en el video unido; sus efectos no se usan`); continue }
    const dura = clips.find((c) => c.n === p.n)!.cortar_a_s
    for (const [i, e] of efectos.entries()) {
      const papel = lock[e.papel]
      if (!papel) { avisos.push(`plano ${p.n}: el kit del cliente no trae «${e.papel}»; el efecto no se usa`); continue }
      if (e.en_s > dura) { avisos.push(`plano ${p.n}: «${e.papel}» cae en ${e.en_s} s y el plano se corta en ${dura} s; no se usa`); continue }
      const en = redondear(Math.min(Math.max(0, desde + e.en_s + papel.offset_ms / 1000), Math.max(0, total - 0.05)))
      const toma = papel.tomas[(p.n - 1 + i) % papel.tomas.length]
      const volumen_db = Math.min(VOLUMEN_DB_MAX, Math.max(VOLUMEN_DB_MIN, BASE_DE_LOS_EFECTOS_DB + papel.level_db))
      candidatos.push({ url: urlDeToma(toma), en_s: en, volumen_db, papel: e.papel, gap_s: papel.min_gap_ms / 1000, plano: p.n })
    }
  }
  candidatos.sort((a, b) => a.en_s - b.en_s || a.plano - b.plano)
  const efectos: EfectoParaMezclar[] = []
  let previo: (typeof candidatos)[number] | null = null
  for (const c of candidatos) {
    if (efectos.length >= MAX_EFECTOS) { avisos.push(`más de ${MAX_EFECTOS} efectos en la pieza; «${c.papel}» del plano ${c.plano} no se usa`); continue }
    if (previo && c.en_s - previo.en_s < Math.max(previo.gap_s, c.gap_s)) { avisos.push(`plano ${c.plano}: «${c.papel}» se encima con «${previo.papel}» del plano ${previo.plano}; no se usa`); continue }
    efectos.push({ url: c.url, en_s: c.en_s, volumen_db: c.volumen_db })
    previo = c
  }
  return { mezcla: { voz: [], musica: null, efectos }, avisos }
}

/**
 * 21-dic · M5 «una sola locución por pieza» (CC3, decisión de Emilio 21:25Z: «construir la mezcla (voz + música + efectos) para que suene en el video») ·
 * interruptor APAGADO: `limites.video.locucion` ausente o distinto de `true` = como hoy (la pieza sale con la voz que trae cada clip).
 * Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
 */
export const locucionEncendida = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { locucion?: unknown }).locucion === true

export interface TramoDeVozParaMezclar { url: string; en_s: number }
/** lo que se lee del artefacto `locucion` (`Locucion` de `./locucion`): solo lo que la mezcla necesita */
interface TramoLeido { plano: number; url: string; duracion_s: number }

/**
 * 21-dic · M5 · la VOZ de la pieza, ubicada en el video unido: cada tramo entra al inicio de su plano (la suma de los clips anteriores).
 * Puro. Todo o nada, como la locución (`locucion.ts:7`): si un tramo no se puede ubicar, la pieza sale sin locución y lo dice (una narración
 * con un hueco se oye peor que ninguna). Un tramo más largo que su plano entra igual (no se recorta la voz) y se avisa: pisaría al plano siguiente.
 */
export function vozDeLaPieza(locucion: unknown, clips: ClipEnOrden[]): { voz: TramoDeVozParaMezclar[]; aviso?: string; avisos: string[] } {
  const l = (locucion && typeof locucion === 'object' ? locucion : {}) as { hay_locucion?: unknown; tramos?: unknown }
  if (l.hay_locucion !== true || !Array.isArray(l.tramos) || !l.tramos.length) return { voz: [], avisos: [] }
  const tramos: TramoLeido[] = []
  for (const x of l.tramos as unknown[]) {
    const t = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const plano = Number(t.plano), duracion_s = Number(t.duracion_s)
    if (!Number.isInteger(plano) || typeof t.url !== 'string' || !t.url || !Number.isFinite(duracion_s) || duracion_s <= 0) {
      return { voz: [], aviso: 'la pieza sale sin locución: un tramo de la voz llegó incompleto', avisos: [] }
    }
    tramos.push({ plano, url: t.url, duracion_s })
  }
  const inicio = new Map<number, { en: number; dura: number }>()
  let t = 0
  for (const c of clips) { if (!inicio.has(c.n)) inicio.set(c.n, { en: t, dura: c.cortar_a_s }); t += c.cortar_a_s }
  const faltan = tramos.filter((x) => !inicio.has(x.plano)).map((x) => x.plano)
  if (faltan.length) return { voz: [], aviso: `la pieza sale sin locución: ${faltan.length === 1 ? 'el plano' : 'los planos'} ${faltan.join(', ')} no ${faltan.length === 1 ? 'está' : 'están'} en el video unido`, avisos: [] }
  const avisos: string[] = []
  const voz = tramos.map((x) => {
    const p = inicio.get(x.plano)!
    if (x.duracion_s > p.dura + HOLGURA_DE_LA_VOZ_S) avisos.push(`plano ${x.plano}: la voz dura ${x.duracion_s.toFixed(1)} s y el plano ${p.dura.toFixed(1)} s; pisa al plano siguiente`)
    return { url: x.url, en_s: redondear(p.en) }
  }).sort((a, b) => a.en_s - b.en_s)
  return { voz, avisos }
}
/** 🟡 de CC6 · la locución está encendida pero la pieza no trae su artefacto (el paso no corrió): los clips se pidieron sin voz, así que se avisa */
export const AVISO_LOCUCION_SIN_ARTEFACTO = 'la locución está encendida, pero la pieza no trajo locución: los clips se pidieron sin voz y la pieza sale sin narración'
/** lo que una voz puede pasarse de su plano sin aviso (una respiración) · la MISMA de `./locucion` (🟡 de CC7: importada, no copiada) */
export const HOLGURA_DE_LA_VOZ_S = HOLGURA_DEL_TRAMO_S

/** 10-dic · M6d · lo que la música propia NO puede hacer todavía (regla de Lenovo: ningún reel sin música) */
export const AVISO_SIN_MUSICA = 'la música propia está encendida, pero todavía no hay biblioteca de música: los clips se pidieron sin música y la pieza sale sin ella (apagar `limites.video.musica_propia` hasta tener la biblioteca)'

/**
 * la mezcla de UNA pieza: los efectos de su hoja con el kit del cliente · el kit se pide SOLO si algún plano trae efectos (no se fabrica para nada).
 * `aviso` = lo que el dueño debe saber (la pieza sale con el sonido de los clips); `avisos` = los efectos sueltos que no entraron. Nunca lanza.
 */
export async function mezclaDeLaPieza(o: Parameters<typeof efectosDeLaPieza>[0] & {
  /** 21-dic · M5 · la voz ya ubicada (`vozDeLaPieza`); vacía o ausente = como hoy */
  voz?: TramoDeVozParaMezclar[]
}): Promise<{ mezcla?: MezclaDelUnidor; aviso?: string; avisos: string[] }> {
  const r = await efectosDeLaPieza(o)
  if (!o.voz?.length) return r
  return { ...r, mezcla: { ...(r.mezcla ?? { voz: [], musica: null, efectos: [] }), voz: o.voz.map((v) => ({ url: v.url, en_s: v.en_s })) } }
}

async function efectosDeLaPieza(o: {
  encendido: boolean
  musicaPropia: boolean
  /** 16-dic · `refuerzoDeLosEfectos(plantilla)`: null o ausente = como hoy */
  refuerzo?: number | null
  /** 21-dic · M6 · `efectosMedidosEncendido(plantilla)`: gana sobre `refuerzo` */
  medidos?: boolean
  /** 29-dic · M6 A · `efectosVanDespues(pl)`: los efectos se ponen al final, sobre el video terminado (`poner_efectos`); la primera unión va sin ellos */
  efectos_despues?: boolean
  planos: PlanoConSonido[]
  clips: ClipEnOrden[]
  kit?: () => Promise<{ ok: true; lock: LockDelKit; urls: Record<string, string> } | { ok: false; error: string }>
}): Promise<{ mezcla?: MezclaDelUnidor; aviso?: string; avisos: string[] }> {
  const sinMusica = o.musicaPropia ? { aviso: AVISO_SIN_MUSICA } : {}
  if (!o.encendido || o.efectos_despues === true) return { ...sinMusica, avisos: [] }
  if (!o.planos.some((p) => (p.sonido ?? []).length)) return { ...sinMusica, avisos: [] }
  const juntar = (a?: string) => [a, sinMusica.aviso].filter(Boolean).join(' · ') || undefined
  if (!o.kit) return { aviso: juntar('el video sale con el sonido de los clips, sin los efectos: la biblioteca de efectos sonoros no está conectada'), avisos: [] }
  let k: Awaited<ReturnType<NonNullable<typeof o.kit>>>
  try { k = await o.kit() } catch (e) { k = { ok: false, error: e instanceof Error ? e.message : String(e) } }
  if (!k.ok) return { aviso: juntar(`el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (${k.error})`), avisos: [] }
  const urls = k.urls
  const r = mezclaDeLosEfectos(o.planos, o.clips, k.lock, (archivo) => urls[archivo])
  if (!r.mezcla.efectos.length) return { aviso: juntar('el video sale con el sonido de los clips: ningún efecto de la hoja entró en la mezcla'), avisos: r.avisos }
  const gana = o.medidos && typeof o.refuerzo === 'number' ? AVISO_GANA_LA_MEDIDA : undefined
  const a = juntar(gana)
  if (o.medidos) r.mezcla.efectos_medidos = { abajo_db: ABAJO_DE_LA_VOZ_DB }
  else if (typeof o.refuerzo === 'number') r.mezcla.efectos_sin_bajar = { refuerzo_db: o.refuerzo }
  return { mezcla: r.mezcla, ...(a ? { aviso: a } : {}), avisos: r.avisos }
}
