/**
 * 13-dic · Sprint 4 «editor de material grabado» (CC4) · CORTES Y COMPOSICIÓN: de la lista de cortes del montajista (`lista_de_cortes.v1`, CC1)
 * a lo que se le pide al unidor y a la composición. Puro: no baja nada, no llama a nadie.
 *
 * Contrato acordado con CC1 (raw/tasks/2026-12-13-PLAN-CC1-sprint4-el-montajista.md, 13-dic):
 *  · `linea`: imagen + su propio sonido, en orden; `desde`/`hasta` en segundos DEL CLIP; cada corte dura de 0,4 a 30 s.
 *  · `encima`: tomas de apoyo SOLO IMAGEN sobre la línea, desde `en_s` (segundo de la línea) durante `hasta − desde`; caen enteras dentro de la
 *    línea y no se pisan entre sí.
 *  · `gancho`: texto en pantalla desde `en_s`. `cierre`: la placa con la marca, que se SUMA después de la línea (PLACA_FINAL_S).
 *  · `dice`: lo que se dice en cada corte; hace de «Locución» para que el agente de E2 corrija los subtítulos.
 * Juzgar es del montajista; aquí solo se verifica lo exacto (que el clip exista, que los tiempos caigan dentro, que nada se pise) y se mueve cada
 * cosa a los segundos de la línea final: las palabras con tiempo (de la transcripción, sin volver a escuchar el reel) y las caras (de la descripción).
 */
import type { OidoDeLaPieza } from './subtitulado'
import type { ClipEnOrden, PlanoConSonido } from './mezcla'
import { efectosDelPlano } from './sonido'

export const VERSION_DE_LA_LISTA_DE_CORTES = 'lista_de_cortes.v1'
/** la placa final con la marca: se agrega después de la línea (el montajista la cuenta en el largo del brief) */
export const PLACA_FINAL_S = 2.5
/** lo más que se queda el gancho en pantalla */
export const GANCHO_S = 3
export const MIN_SEGUNDOS_DE_UN_CORTE = 0.4
export const MAX_SEGUNDOS_DE_UN_CORTE = 30
/** igual que el unidor (MAX_CLIPS): cortes de la línea, y aparte tomas de apoyo */
export const MAX_CORTES = 30
/** holgura al comparar con el largo de un clip (los largos medidos traen redondeo) */
const HOLGURA_S = 0.05

export type Zona = 'arriba' | 'centro' | 'abajo'
export interface TramoConTexto { desde: number; hasta: number; texto: string }
export interface CaraEnPantalla { desde: number; hasta: number; zona: Zona }

/** lo que se sabe de cada clip del material (lo junta quien llama: el almacén, la transcripción de CC3 y la descripción de CC2) */
export interface ClipDelMaterial {
  video_id: string
  /** la dirección del original en nuestro almacén (el unidor la lee por rango) */
  url: string
  duracion_s: number
  tiene_audio: boolean
  /** `palabras` de `transcripcion.v1` (segundos del clip) */
  palabras?: TramoConTexto[]
  /** `caras` de `descripcion.v1` (segundos del clip) */
  caras?: CaraEnPantalla[]
}

/**
 * `sonido` (opcional, 16-dic · lo decidió CC1): los efectos del tramo con el formato de la línea «Sonido» de la hoja; el segundo es DENTRO del tramo.
 * `plano` (opcional, 16-dic · CC4, acordado con CC1 en la DECISIÓN «el editor trabaja con la mesa»): el número del plano del guion que cumple el tramo.
 * Con él, los cuadros de la mirada salen del tiempo REAL del corte (`planosConElTiempoDelCorte`); sin él, del tiempo escrito en el guion, como antes.
 */
export interface CorteDeLaLinea { orden: number; video_id: string; desde: number; hasta: number; para_que: string; dice: string | null; sonido?: string; plano?: number }
export interface CorteEncima { video_id: string; desde: number; hasta: number; en_s: number; para_que: string }
export interface ListaDeCortes {
  version: string
  duracion_s: number
  linea: CorteDeLaLinea[]
  encima: CorteEncima[]
  gancho: { en_s: number; texto: string } | null
  cierre: { texto: string } | null
}

/** lo que va al unidor (`POST /video/unir`): `clips` con `desde`, `encima` y `cola_s` */
export interface PedidoDeCortes {
  /** 23-dic · conexión (d) · `audio`: la voz limpia elegida de esa toma (solo con `limites.video.limpiar_voz`); sin ella, el sonido de la toma */
  clips: Array<{ url: string; desde: number; segundos: number; audio?: string }>
  encima: Array<{ url: string; desde: number; segundos: number; en_s: number }>
  cola_s: number
}

export interface ComposicionDelGrabado {
  lista: ListaDeCortes
  pedido: PedidoDeCortes
  /** lo que dura la línea (sin la placa) y el total con la placa */
  linea_s: number
  total_s: number
  /** las palabras con tiempo del reel, movidas desde la transcripción de cada clip: entra a E2 como el oído de la pieza */
  oido: OidoDeLaPieza
  /** lo que dice cada corte, en orden: la referencia con que E2 corrige (null si ningún corte trae `dice`) */
  locucion: string | null
  /** las caras que SE VEN en cada momento del reel (la toma de encima tapa a la de abajo) */
  caras: CaraEnPantalla[]
  /** el gancho como texto de pantalla */
  textos: TramoConTexto[]
  /** la placa: desde el final de la línea */
  cierre: { desde: number; texto: string } | null
}

const r2 = (x: number): number => Math.round(x * 100) / 100
const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : NaN)
const texto = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {})
/** un número de plano del guion: entero desde 1 */
export const esNumeroDePlano = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1

/** lee la lista tal como llega (JSON del agente) · solo forma: los tiempos se verifican en `componerCortes` */
export function leerListaDeCortes(x: unknown): { ok: true; lista: ListaDeCortes } | { ok: false; errores: string[] } {
  const o = obj(x)
  const errores: string[] = []
  if (o.version !== VERSION_DE_LA_LISTA_DE_CORTES) errores.push(`\`version\` debe ser «${VERSION_DE_LA_LISTA_DE_CORTES}»`)
  if (!Array.isArray(o.linea) || !o.linea.length) errores.push('`linea` es una lista con al menos un corte')
  if (o.encima !== undefined && !Array.isArray(o.encima)) errores.push('`encima` es una lista')
  if (errores.length) return { ok: false, errores }
  const linea: CorteDeLaLinea[] = (o.linea as unknown[]).map((c, i) => {
    const k = obj(c)
    const dice = texto(k.dice)
    const sonido = texto(k.sonido)
    const orden = Number.isFinite(num(k.orden)) ? num(k.orden) : i + 1
    // 16-dic · `plano` es opcional; si viene, es un número de plano (entero desde 1): lo que no lo es se nombra, no se adivina
    const tienePlano = k.plano !== undefined && k.plano !== null
    if (tienePlano && !esNumeroDePlano(k.plano)) errores.push(`corte ${orden}: \`plano\` es el número del plano del guion (entero desde 1)`)
    return { orden, video_id: texto(k.video_id), desde: num(k.desde), hasta: num(k.hasta), para_que: texto(k.para_que), dice: dice || null, ...(sonido ? { sonido } : {}), ...(tienePlano && esNumeroDePlano(k.plano) ? { plano: k.plano } : {}) }
  })
  if (errores.length) return { ok: false, errores }
  const encima: CorteEncima[] = ((o.encima as unknown[] | undefined) ?? []).map((c) => {
    const k = obj(c)
    return { video_id: texto(k.video_id), desde: num(k.desde), hasta: num(k.hasta), en_s: num(k.en_s), para_que: texto(k.para_que) }
  })
  const g = obj(o.gancho)
  const gancho = texto(g.texto) ? { en_s: num(g.en_s), texto: texto(g.texto) } : null
  const cierre = texto(obj(o.cierre).texto) ? { texto: texto(obj(o.cierre).texto) } : null
  return { ok: true, lista: { version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: num(o.duracion_s), linea, encima, gancho, cierre } }
}

/** un tramo [desde, hasta) del clip, movido a la línea desde `en` y recortado al corte */
function mover<T extends { desde: number; hasta: number }>(cosas: T[] | undefined, desde: number, hasta: number, en: number, entra: (c: T) => boolean): T[] {
  const salida: T[] = []
  for (const c of cosas ?? []) {
    if (!Number.isFinite(c.desde) || !Number.isFinite(c.hasta) || !entra(c)) continue
    const a = Math.max(c.desde, desde), b = Math.min(c.hasta, hasta)
    if (b <= a) continue
    salida.push({ ...c, desde: r2(a - desde + en), hasta: r2(b - desde + en) })
  }
  return salida
}

/** quita de `cosas` lo que cae dentro de [a, b) (una cara tapada por una toma de encima), partiendo las que quedan a los dos lados */
function quitarTramo<T extends { desde: number; hasta: number }>(cosas: T[], a: number, b: number): T[] {
  const salida: T[] = []
  for (const c of cosas) {
    if (c.hasta <= a || c.desde >= b) { salida.push(c); continue }
    if (c.desde < a) salida.push({ ...c, hasta: r2(a) })
    if (c.hasta > b) salida.push({ ...c, desde: r2(b) })
  }
  return salida
}

/**
 * verifica lo exacto y arma el pedido del unidor y lo que necesita la composición.
 * Un error aquí vuelve al montajista (una sola vez, con el motivo); nunca se arregla por código.
 */
export function componerCortes(lista: ListaDeCortes, material: ReadonlyMap<string, ClipDelMaterial>): { ok: true; composicion: ComposicionDelGrabado } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (lista.linea.length > MAX_CORTES) errores.push(`la línea tiene ${lista.linea.length} cortes; el máximo es ${MAX_CORTES}`)
  if (lista.encima.length > MAX_CORTES) errores.push(`hay ${lista.encima.length} tomas encima; el máximo es ${MAX_CORTES}`)
  const tramo = (quien: string, video_id: string, desde: number, hasta: number): ClipDelMaterial | null => {
    const clip = material.get(video_id)
    if (!clip) { errores.push(`${quien}: el clip «${video_id}» no está en el material`); return null }
    if (!Number.isFinite(desde) || !Number.isFinite(hasta)) { errores.push(`${quien}: \`desde\` y \`hasta\` son números`); return null }
    if (desde < 0 || hasta > clip.duracion_s + HOLGURA_S) { errores.push(`${quien}: ${desde}–${hasta} s cae fuera del clip «${video_id}» (dura ${clip.duracion_s} s)`); return null }
    const largo = r2(hasta - desde)
    if (largo < MIN_SEGUNDOS_DE_UN_CORTE || largo > MAX_SEGUNDOS_DE_UN_CORTE) { errores.push(`${quien}: dura ${largo} s; cada corte dura de ${MIN_SEGUNDOS_DE_UN_CORTE} a ${MAX_SEGUNDOS_DE_UN_CORTE} s`); return null }
    return clip
  }

  const linea = [...lista.linea].sort((a, b) => a.orden - b.orden)
  const clips: PedidoDeCortes['clips'] = []
  const palabras: TramoConTexto[] = []
  let caras: CaraEnPantalla[] = []
  const dice: string[] = []
  let t = 0
  for (const c of linea) {
    const clip = tramo(`corte ${c.orden}`, c.video_id, c.desde, c.hasta)
    if (!clip) continue
    const largo = r2(c.hasta - c.desde)
    clips.push({ url: clip.url, desde: r2(c.desde), segundos: largo })
    // una palabra entra si su mitad cae dentro del corte (una palabra partida por el corte no se pierde ni se duplica)
    palabras.push(...mover(clip.palabras, c.desde, c.hasta, t, (p) => { const m = (p.desde + p.hasta) / 2; return m >= c.desde && m < c.hasta && texto(p.texto) !== '' }))
    caras.push(...mover(clip.caras, c.desde, c.hasta, t, () => true))
    if (c.dice) dice.push(c.dice)
    t = r2(t + largo)
  }
  const lineaS = t

  const encima: PedidoDeCortes['encima'] = []
  for (const [i, e] of [...lista.encima].sort((a, b) => a.en_s - b.en_s).entries()) {
    const clip = tramo(`toma encima ${i + 1}`, e.video_id, e.desde, e.hasta)
    if (!clip) continue
    const largo = r2(e.hasta - e.desde)
    if (!Number.isFinite(e.en_s) || e.en_s < 0 || e.en_s + largo > lineaS + 0.001) { errores.push(`toma encima ${i + 1}: de ${e.en_s} a ${r2(e.en_s + largo)} s cae fuera de la línea (dura ${lineaS} s)`); continue }
    const previa = encima[encima.length - 1]
    if (previa && e.en_s < previa.en_s + previa.segundos - 0.001) { errores.push(`toma encima ${i + 1}: entra en ${e.en_s} s y pisa a la anterior (termina en ${r2(previa.en_s + previa.segundos)} s)`); continue }
    encima.push({ url: clip.url, desde: r2(e.desde), segundos: largo, en_s: r2(e.en_s) })
    // lo que se ve mientras está encima: sus caras, no las de abajo
    caras = quitarTramo(caras, e.en_s, e.en_s + largo)
    caras.push(...mover(clip.caras, e.desde, e.hasta, e.en_s, () => true))
  }

  if (lista.gancho && (!Number.isFinite(lista.gancho.en_s) || lista.gancho.en_s < 0 || lista.gancho.en_s >= lineaS)) errores.push(`el gancho entra en ${lista.gancho.en_s} s, fuera de la línea (dura ${lineaS} s)`)
  if (errores.length) return { ok: false, errores }

  const cola = lista.cierre ? PLACA_FINAL_S : 0
  const textos = lista.gancho ? [{ desde: r2(lista.gancho.en_s), hasta: r2(Math.min(lista.gancho.en_s + GANCHO_S, lineaS)), texto: lista.gancho.texto }] : []
  return {
    ok: true,
    composicion: {
      lista,
      pedido: { clips, encima, cola_s: cola },
      linea_s: lineaS,
      total_s: r2(lineaS + cola),
      oido: { palabras, texto_oido: palabras.length ? palabras.map((p) => p.texto).join(' ') : null, inicio_de_voz: palabras.length ? palabras[0].desde : null },
      locucion: dice.length ? dice.join(' ') : null,
      caras: caras.sort((a, b) => a.desde - b.desde),
      textos,
      cierre: lista.cierre ? { desde: lineaS, texto: lista.cierre.texto } : null,
    },
  }
}

/**
 * 13-dic · SUBTÍTULOS QUE NO TAPEN CARAS (lección de los reels hechos a mano): cada grupo va al centro (el lugar del hito), salvo que en sus segundos
 * se vea una cara en el centro; entonces baja, y si abajo también hay cara, sube. Si las tres alturas tienen cara, se queda al centro: no hay lugar
 * libre y no se inventa uno. Las caras salen de la descripción de cada clip (CC2), movidas a la línea por `componerCortes`.
 * 16-dic · los `textos` en pantalla (el gancho) ocupan `abajo` mientras se ven: con cara al centro, el subtítulo sube.
 */
export function ponerZonas<G extends { desde: number; hasta: number }>(grupos: G[], caras: CaraEnPantalla[], textos: Array<{ desde: number; hasta: number }> = []): Array<G & { zona?: Exclude<Zona, 'centro'> }> {
  return grupos.map((g) => {
    const ocupadas = new Set(caras.filter((c) => c.desde < g.hasta && c.hasta > g.desde).map((c) => c.zona))
    // 16-dic · el texto en pantalla (el gancho) va abajo: mientras se ve, `abajo` está ocupado y el subtítulo que baja por una cara lo tapaba (prueba de «Pedir cambios», segundo 1)
    if (textos.some((t) => t.desde < g.hasta && t.hasta > g.desde)) ocupadas.add('abajo')
    if (!ocupadas.has('centro')) return g
    if (!ocupadas.has('abajo')) return { ...g, zona: 'abajo' as const }
    if (!ocupadas.has('arriba')) return { ...g, zona: 'arriba' as const }
    return g
  })
}

/**
 * 13-dic · el material para `componerCortes`, desde los artefactos de `video_grabado` (nombres fijados con CC1 en su PLAN, 09:53Z):
 *  · `material_grabado` (leer_material): `{ clips: [{ video_id, nombre, url, duracion_s, tiene_audio }] }`
 *  · `transcripciones` (CC3, PLAN 10:10Z): `{ por_clip: { [video_id]: transcripcion.v1 }, sin_transcribir }` · se usan sus `palabras`
 *  · `descripciones` (CC2): `{ por_clip: { [video_id]: descripcion.v1 }, sin_describir }` · se usan sus `caras`
 * Lo que falta o viene mal no se inventa: un clip sin transcripción va sin palabras, sin descripción va sin caras; un clip sin dirección o sin
 * largo válido no entra (y si la lista lo usa, `componerCortes` lo marca como «no está en el material»).
 */
export function materialDeLosArtefactos(materialGrabado: unknown, transcripciones: unknown, descripciones: unknown): Map<string, ClipDelMaterial> {
  const clips = Array.isArray(obj(materialGrabado).clips) ? (obj(materialGrabado).clips as unknown[]) : []
  const tr = obj(obj(transcripciones).por_clip)
  const de = obj(obj(descripciones).por_clip)
  const tramos = <T>(x: unknown, leer: (o: Record<string, unknown>) => T | null): T[] => (Array.isArray(x) ? x.map((y) => leer(obj(y))).filter((y): y is T => y !== null) : [])
  const zona = (z: unknown): Zona | null => (z === 'arriba' || z === 'centro' || z === 'abajo' ? z : null)
  const salida = new Map<string, ClipDelMaterial>()
  for (const c of clips) {
    const o = obj(c)
    const id = texto(o.video_id), url = texto(o.url), dura = num(o.duracion_s)
    if (!id || !url || !(dura > 0)) continue
    const palabras = tramos(obj(tr[id]).palabras, (p) => (Number.isFinite(num(p.desde)) && Number.isFinite(num(p.hasta)) && texto(p.texto) ? { desde: num(p.desde), hasta: num(p.hasta), texto: texto(p.texto) } : null))
    const caras = tramos(obj(de[id]).caras, (p) => { const z = zona(p.zona); return z && Number.isFinite(num(p.desde)) && Number.isFinite(num(p.hasta)) ? { desde: num(p.desde), hasta: num(p.hasta), zona: z } : null })
    salida.set(id, { video_id: id, url, duracion_s: dura, tiene_audio: o.tiene_audio === true, palabras, caras })
  }
  return salida
}

/**
 * 16-dic · el sonido del grabado (M6d, reparo c10 de CC5 a #1364): cada corte de la línea es un «plano» para la mezcla, con `n` = su orden y lo que dura.
 * Las duraciones con el mismo redondeo que los cortes (`r2`). Los efectos se verifican con `efectosDelPlano` (papel del kit, momento dentro del corte, sin encimarse, máximo 3); lo que no entra vuelve como aviso.
 */
export function sonidoDeLaLista(lista: Pick<ListaDeCortes, 'linea'>): { planos: PlanoConSonido[]; clips: ClipEnOrden[]; avisos: string[] } {
  const linea = [...lista.linea].sort((a, b) => a.orden - b.orden)
  const avisos: string[] = []
  const planos = linea.map((c) => {
    const dura = r2(c.hasta - c.desde)
    if (!c.sonido) return { n: c.orden }
    const r = efectosDelPlano(c.sonido, dura, c.orden)
    avisos.push(...r.avisos)
    return { n: c.orden, sonido: r.efectos }
  })
  return { planos, clips: linea.map((c) => ({ n: c.orden, cortar_a_s: r2(c.hasta - c.desde) })), avisos }
}

/**
 * 16-dic · CC4 (acordado con CC1 en la DECISIÓN de Emilio «el editor trabaja con los documentos de la mesa») · los planos del guion con el tiempo REAL
 * que les dio el editor. En el material grabado el guion escribe los segundos de cada plano, pero el editor monta con las frases reales: el plano 2
 * puede durar 6,1 s y no 4. Con `plano` en los tramos de la línea, cada plano del guion va de donde empieza su primer tramo a donde termina el último
 * (en segundos del reel, en el orden de la línea, igual que `componerCortes`). Así los cuadros de la mirada caen dentro del plano de verdad.
 *  · Ningún tramo con `plano` → los MISMOS planos (el mismo arreglo): todo como antes.
 *  · Un plano del guion que ningún tramo nombra → queda con su tiempo del guion.
 *  · Un número que el guion no tiene → no mueve nada y se devuelve en `fuera_del_guion` (lo nombra el que llama; no se adivina).
 * Los tramos sin tiempos legibles no cuentan (la lista ya pasó la verificación; esto solo evita inventar segundos). Puro.
 */
export function planosConElTiempoDelCorte<P extends { n: number; desde: number; hasta: number }>(planos: P[], lista: Pick<ListaDeCortes, 'linea'>): { planos: P[]; movidos: number[]; fuera_del_guion: number[] } {
  if (!lista.linea.some((c) => esNumeroDePlano(c.plano))) return { planos, movidos: [], fuera_del_guion: [] }
  const delGuion = new Set(planos.map((p) => p.n))
  const tiempo = new Map<number, { desde: number; hasta: number }>()
  const fuera = new Set<number>()
  let t = 0
  for (const c of [...lista.linea].sort((a, b) => a.orden - b.orden)) {
    if (!Number.isFinite(c.desde) || !Number.isFinite(c.hasta) || c.hasta <= c.desde) continue
    const desde = t
    t = r2(t + r2(c.hasta - c.desde))
    if (!esNumeroDePlano(c.plano)) continue
    if (!delGuion.has(c.plano)) { fuera.add(c.plano); continue }
    const y = tiempo.get(c.plano)
    tiempo.set(c.plano, y ? { desde: Math.min(y.desde, desde), hasta: Math.max(y.hasta, t) } : { desde, hasta: t })
  }
  const movidos: number[] = []
  const salida = planos.map((p) => {
    const x = tiempo.get(p.n)
    if (!x) return p
    movidos.push(p.n)
    return { ...p, desde: x.desde, hasta: x.hasta }
  })
  return { planos: salida, movidos, fuera_del_guion: [...fuera].sort((a, b) => a - b) }
}

/** los planos para sacar los cuadros de la mirada: con la lista de cortes guardada (sin `version`: es la v1, como en `cortar_y_componer`), su tiempo real; si no se puede leer, los del guion */
export function planosParaLosCuadros<P extends { n: number; desde: number; hasta: number }>(planos: P[], listaGuardada: unknown): { planos: P[]; movidos: number[]; fuera_del_guion: number[] } {
  if (!listaGuardada || typeof listaGuardada !== 'object') return { planos, movidos: [], fuera_del_guion: [] }
  const l = leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, ...(listaGuardada as Record<string, unknown>) })
  return l.ok ? planosConElTiempoDelCorte(planos, l.lista) : { planos, movidos: [], fuera_del_guion: [] }
}
