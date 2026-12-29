/**
 * 29-dic · ORDEN de Emilio (CC3) · M6 A «colocar cada efecto mirando los cuadros del video armado» (decisión de Emilio 21-dic 21:27Z).
 * Diseño v4, 🟢 de CC6 (08:28Z): `zr-vault/raw/evidencia/2026-12-29-m6a-efectos-mirando/DISENO-M6A-EFECTOS-MIRANDO-CC3.md`.
 * Hoy cada efecto suena en el segundo que la mesa IMAGINÓ antes de filmar. Con esto encendido:
 *  · la primera unión va SIN efectos (la composición y los subtítulos, como hoy);
 *  · `tiras_de_efectos` (código) saca del video TERMINADO una tira de cuadros de cada plano con efectos (el plano entero ± 0,25 s, 8 cuadros por segundo,
 *    imágenes de 2 s como máximo) y las agrupa en lotes de hasta 20 imágenes (un plano nunca se parte entre lotes);
 *  · `colocar_efectos_1..3` (agente con visión, UN paso por lote, cada uno solo si su lote existe) JUZGA dónde se VE el golpe de cada efecto: mover, dejar o quitar.
 *    Al construir (29-dic) los lotes dejaron de ser vueltas: la vuelta quedaba DENTRO de la de `mirar_video` y el validador de plantillas prohíbe anidarlas.
 *    Tres pasos fijos (LOTES_MAX) dan lo mismo sin anidar y sin contadores que se acumulan entre pasadas;
 *  · `poner_efectos` (código, US$ 0) junta lo de los lotes y pone los efectos UNA vez sobre el video terminado con el modo «solo sonido» del unidor (la imagen se copia).
 * JUZGA EL AGENTE, NO EL CÓDIGO: aquí no hay reglas de dónde debería sonar nada. El código solo verifica lo exacto (que el cuadro exista en la tira de SU
 * plano, que caiga dentro del video, que no se encime, que «quitar» traiga motivo) y suma el adelanto del kit UNA vez. Lo que no pasa queda en el segundo
 * de la hoja: nunca hay menos efectos que hoy por esta mejora. APAGADO: `limites.video.efectos_mirando === true` (y la plantilla con los pasos). Puro.
 */
import type { Condicion, Paso, Plantilla, ReglaDeIndicacion } from '../tipos'
import type { LockDelKit } from '../../voz/kit'
import { BASE_DE_LOS_EFECTOS_DB, MAX_EFECTOS, VOLUMEN_DB_MAX, VOLUMEN_DB_MIN, type ClipEnOrden, type EfectoParaMezclar, type PlanoConSonido } from './mezcla'
import { PAPELES_DEL_KIT, type PapelDelKit } from './sonido'

export const PASO_TIRAS_DE_EFECTOS = 'tiras_de_efectos'
/** el prefijo de los pasos del agente: `colocar_efectos_1`, `_2`, `_3` (uno por lote) */
export const PASO_COLOCAR_EFECTOS = 'colocar_efectos'
export const PASO_PONER_EFECTOS = 'poner_efectos'
/** el artefacto de la respuesta del agente para el lote k: `colocacion_efectos_k` */
export const ARTEFACTO_COLOCACION = 'colocacion_efectos'
export const ESQUEMA_COLOCACION = 'colocacion_efectos.v1'

/** 8 cuadros por segundo: 0,125 s entre cuadros, por debajo de la separación mínima entre efectos (0,25 s) */
export const CUADROS_POR_SEGUNDO = 8
/** una imagen = 2 s como máximo (16 cuadros en una grilla de 4 × 4) */
export const SEGUNDOS_POR_IMAGEN = 2
export const COLUMNAS_DE_LA_GRILLA = 4
/** la tira cubre el plano entero y un poco antes y después del corte */
export const MARGEN_DE_LA_TIRA_S = 0.25
/** imágenes por pedido (el mismo `MAX_IMAGENES` de los pedidos) */
export const IMAGENES_POR_LOTE = 20
/** cuántos lotes por pasada (60 imágenes ≈ 120 s de planos con efectos) = cuántos pasos del agente */
export const LOTES_MAX = 3
/** el paso del agente y su artefacto para el lote k (0, 1, 2) */
export const pasoDeColocar = (k: number): string => `${PASO_COLOCAR_EFECTOS}_${k + 1}`
export const artefactoDeColocar = (k: number): string => `${ARTEFACTO_COLOCACION}_${k + 1}`
/** el lote (0, 1, 2) de un paso del agente que coloca, o null si el paso no es uno de ellos */
export function loteDelPaso(clave: string): number | null {
  for (let k = 0; k < LOTES_MAX; k++) if (clave === pasoDeColocar(k)) return k
  return null
}
export const esPasoDeColocar = (clave: string): boolean => loteDelPaso(clave) !== null
/** lo más cerca del final en que puede sonar un efecto (como la mezcla de hoy) */
export const ANTES_DEL_FINAL_S = 0.05
/** el quién por omisión (Lenovo lo puede cambiar: es un dato del paso): en `video_mesa` el director de la mesa (D9: decide el director) */
export const AGENTE_QUE_COLOCA_EN_LA_MESA = 'creative-director-mesa'
/** en `video_grabado`, el editor que montó (la mirada ya le vuelve a él) */
export const AGENTE_QUE_COLOCA_EN_EL_GRABADO = 'video-editor'

/** se enciende por dato (`limites.video.efectos_mirando: true`, exacto); cualquier otra cosa = apagado */
export const efectosMirandoEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { efectos_mirando?: unknown }).efectos_mirando === true

/** los efectos van AL FINAL (sobre el video terminado) solo si: los efectos están encendidos, la colocación está encendida y la plantilla trae el paso que los pone.
 *  Si falta cualquiera, la primera unión los lleva como hoy: nunca se queda una pieza sin efectos por una llave a medias */
export const efectosVanDespues = (pl: Pick<Plantilla, 'limites' | 'pasos'> | null | undefined, sonidoEncendido: boolean): boolean =>
  !!pl && sonidoEncendido && efectosMirandoEncendido(pl) && pl.pasos.some((p) => p.clave === PASO_PONER_EFECTOS)

/** el paso del lote k corre solo si las tiras de ESTA pasada traen ese lote (`lote_<k+1>: true`) */
const hayLote = (k: number): Condicion => ({ tipo: 'si_artefacto', artefacto: PASO_TIRAS_DE_EFECTOS, campo: `lote_${k + 1}`, igual: true })

/**
 * los 5 pasos, que van justo ANTES de `cuadros_video` (después de la unión y de los subtítulos: el video ya es el final). Tope 0 en el agente: APAGADO,
 * la cuenta del motor es la de hoy. Encenderlo es otra decisión de Emilio, con su costo: esa migración pone la llave y el tope del agente.
 */
export function pasosDeEfectosMirando(quien: string): Paso[] {
  return [
    { clave: PASO_TIRAS_DE_EFECTOS, tipo: 'codigo', quien: 'sala', funcion: PASO_TIRAS_DE_EFECTOS, condicion: { tipo: 'siempre' }, entrada: ['video', 'guion'], salida_artefacto: PASO_TIRAS_DE_EFECTOS, tope_usd: 0 },
    ...Array.from({ length: LOTES_MAX }, (_, k): Paso => ({ clave: pasoDeColocar(k), tipo: 'agente', quien, condicion: hayLote(k), entrada: [PASO_TIRAS_DE_EFECTOS], salida_artefacto: artefactoDeColocar(k), tope_usd: 0, salida: { esquema: ESQUEMA_COLOCACION, reintento_formato: 1 } })),
    { clave: PASO_PONER_EFECTOS, tipo: 'codigo', quien: 'sala', funcion: PASO_PONER_EFECTOS, condicion: { tipo: 'siempre' }, entrada: ['video', PASO_TIRAS_DE_EFECTOS], salida_artefacto: 'video', tope_usd: 0 },
  ]
}

/** la indicación de quien coloca (va SOLO con su pedido): qué juzga él y qué verifica el código; no le dice dónde debería sonar nada */
export const INDICACION_DE_LA_COLOCACION: ReglaDeIndicacion[] = [
  { regla: 'Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.', aplica: 'guia' },
  { regla: 'Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.', aplica: 'jefe' },
]

/**
 * la plantilla con los 5 pasos justo antes de `cuadros_video` (sin él, o si ya los tiene, igual). El margen baja en 5: el tope de pasos queda IGUAL.
 * La indicación de quien coloca se SUMA a las suyas (en el grabado es el mismo `video-editor` que monta: una sola llave, como el subtitulado).
 */
export function conEfectosMirando(pl: Plantilla, quien: string): Plantilla {
  if (!pl.pasos.some((p) => p.clave === 'cuadros_video') || pl.pasos.some((p) => p.clave === PASO_TIRAS_DE_EFECTOS)) return pl
  const nuevos = pasosDeEfectosMirando(quien)
  const suyas = pl.indicaciones?.[quien] ?? []
  const indicaciones = { ...(pl.indicaciones ?? {}), [quien]: [...suyas, ...structuredClone(INDICACION_DE_LA_COLOCACION).filter((r) => !suyas.some((x) => x.regla === r.regla))] }
  return { ...pl, pasos: pl.pasos.flatMap((p) => (p.clave === 'cuadros_video' ? [...nuevos, p] : [p])), limites: { ...pl.limites, margen: pl.limites.margen - nuevos.length }, indicaciones }
}

const r3 = (x: number) => Math.round(x * 1000) / 1000

// ───────────────────────── qué efectos hay y dónde se VEN hoy
export interface EfectoAColocar {
  /** «p<plano>-<i>»: el i-ésimo efecto del plano en la hoja */
  id: string
  plano: number
  i: number
  papel: PapelDelKit
  /** el segundo del video en que se VE hoy (el de la hoja: inicio del plano + su segundo; SIN el adelanto del kit) */
  visto_s: number
  para?: string
}
export interface VentanaDelPlano { plano: number; desde: number; hasta: number }

/**
 * los efectos de la hoja con el segundo del video en que se VEN hoy, y la ventana de cada plano con efectos (el plano ± el margen, sin salir del video).
 * El inicio de cada plano es la suma de los clips anteriores, con la MISMA regla que la mezcla (`mezclaDeLosEfectos`): un plano que no está en el video,
 * o un efecto que cae después de su plano, no se coloca (la mezcla tampoco lo usaría).
 */
export function efectosAColocar(planos: PlanoConSonido[], clips: ClipEnOrden[], total: number): { efectos: EfectoAColocar[]; ventanas: VentanaDelPlano[] } {
  const inicio = new Map<number, number>()
  let t = 0
  for (const c of clips) { if (!inicio.has(c.n)) inicio.set(c.n, t); t += c.cortar_a_s }
  const efectos: EfectoAColocar[] = []
  const ventanas: VentanaDelPlano[] = []
  for (const p of [...planos].sort((a, b) => a.n - b.n)) {
    const desde = inicio.get(p.n)
    const sonido = p.sonido ?? []
    if (desde === undefined || !sonido.length) continue
    const dura = clips.find((c) => c.n === p.n)!.cortar_a_s
    const suyos = sonido.map((e, i) => ({ e, i })).filter(({ e }) => e.en_s <= dura)
    if (!suyos.length) continue
    for (const { e, i } of suyos) efectos.push({ id: `p${p.n}-${i}`, plano: p.n, i, papel: e.papel, visto_s: r3(desde + e.en_s), ...(e.para ? { para: e.para } : {}) })
    ventanas.push({ plano: p.n, desde: r3(Math.max(0, desde - MARGEN_DE_LA_TIRA_S)), hasta: r3(Math.min(total, desde + dura + MARGEN_DE_LA_TIRA_S)) })
  }
  return { efectos, ventanas }
}

// ───────────────────────── las tiras (imágenes de hasta 2 s) y los lotes
export interface CuadroDeLaTira { id: string; segundo: number }
export interface ImagenDeLaTira { plano: number; k: number; de: number; desde: number; hasta: number; cuadros: CuadroDeLaTira[] }

/** las imágenes de la tira de un plano: trozos de hasta 2 s; en cada una, un cuadro cada 1/8 s. El cuadro «P<plano>-I<k>-C<j>» (k y j desde 1, en orden de lectura) */
export function imagenesDeLaVentana(v: VentanaDelPlano): ImagenDeLaTira[] {
  const largo = Math.max(0, v.hasta - v.desde)
  const de = Math.max(1, Math.ceil(r3(largo / SEGUNDOS_POR_IMAGEN)))
  const imgs: ImagenDeLaTira[] = []
  for (let k = 0; k < de; k++) {
    const desde = r3(v.desde + k * SEGUNDOS_POR_IMAGEN)
    const hasta = r3(Math.min(v.hasta, desde + SEGUNDOS_POR_IMAGEN))
    const cuadros: CuadroDeLaTira[] = []
    for (let j = 0; ; j++) {
      const segundo = r3(desde + j / CUADROS_POR_SEGUNDO)
      if (segundo >= hasta - 1e-6 && j > 0) break
      cuadros.push({ id: `P${v.plano}-I${k + 1}-C${j + 1}`, segundo })
      if (j + 1 >= SEGUNDOS_POR_IMAGEN * CUADROS_POR_SEGUNDO) break
    }
    imgs.push({ plano: v.plano, k: k + 1, de, desde, hasta, cuadros })
  }
  return imgs
}

export interface LoteDeLaTira { planos: number[]; imagenes: ImagenDeLaTira[] }
/**
 * los lotes: planos ENTEROS, en orden, hasta 20 imágenes por lote y LOTES_MAX lotes. Un plano que solo no cabe en un lote (más de 40 s), o lo que sobra
 * después del último lote, no se coloca: sus efectos quedan en el segundo de la hoja y el aviso lo dice (nunca se parte en silencio).
 */
export function lotesDeLasTiras(ventanas: VentanaDelPlano[]): { lotes: LoteDeLaTira[]; avisos: string[]; fuera: number[] } {
  const lotes: LoteDeLaTira[] = []
  const avisos: string[] = []
  const fuera: number[] = []
  for (const v of ventanas) {
    const imgs = imagenesDeLaVentana(v)
    if (imgs.length > IMAGENES_POR_LOTE) { avisos.push(`plano ${v.plano}: dura más de ${IMAGENES_POR_LOTE * SEGUNDOS_POR_IMAGEN} s y su tira no cabe en un pedido; sus efectos quedan en el segundo de la hoja`); fuera.push(v.plano); continue }
    const ult = lotes[lotes.length - 1]
    if (ult && ult.imagenes.length + imgs.length <= IMAGENES_POR_LOTE) { ult.planos.push(v.plano); ult.imagenes.push(...imgs); continue }
    if (lotes.length >= LOTES_MAX) { avisos.push(`plano ${v.plano}: no cabe en los ${LOTES_MAX} pedidos de la pasada; sus efectos quedan en el segundo de la hoja`); fuera.push(v.plano); continue }
    lotes.push({ planos: [v.plano], imagenes: [...imgs] })
  }
  return { lotes, avisos, fuera }
}

// ───────────────────────── el pedido al agente
const seg = (s: number) => `${s.toFixed(3).replace(/\.?0+$/, '')} s`
export function tareaDeLaColocacion(o: {
  lote: LoteDeLaTira; n_lote: number; de_lotes: number; efectos: EfectoAColocar[]; red: string; formato: string; contrato: string; segundos: number
  /** la ficha de uso de cada papel en la biblioteca (si la hay); si no, la guía corta del kit */
  fichaDelPapel?: (papel: PapelDelKit) => string | null
  errorDeFormato?: string
}): string {
  const suyos = o.efectos.filter((e) => o.lote.planos.includes(e.plano))
  const imagenes = o.lote.imagenes.map((im, x) => `- Imagen ${x + 1}: plano ${im.plano} (${im.k} de ${im.de}), de ${seg(im.desde)} a ${seg(im.hasta)} del video. ${im.cuadros.length} cuadros en grilla de ${COLUMNAS_DE_LA_GRILLA} columnas, en orden de lectura: ${im.cuadros.map((c) => `${c.id} = ${seg(c.segundo)}`).join(' · ')}`)
  const efectos = suyos.map((e) => `- ${e.id} · plano ${e.plano} · papel «${e.papel}»: ${o.fichaDelPapel?.(e.papel) ?? PAPELES_DEL_KIT[e.papel]}${e.para ? ` · para qué lo pidió la mesa: «${e.para}»` : ''} · hoy se ve en ${seg(e.visto_s)}`)
  return [
    `## La pieza\nUn video terminado de ${seg(o.segundos)} para ${o.red} (${o.formato}). Sus efectos de sonido se pusieron en el segundo que la hoja imaginó antes de filmar. Este es el pedido ${o.n_lote} de ${o.de_lotes}: solo los planos ${o.lote.planos.join(', ')}.`,
    `## Las tiras (una imagen por cada trozo de hasta 2 s del plano; cada cuadro con su nombre y su segundo del video)\n${imagenes.join('\n')}`,
    `## Los efectos de estos planos\n${efectos.join('\n')}`,
    `## Tu trabajo\nMira las tiras. Para cada efecto decide tú dónde se VE el momento al que pertenece (el golpe, la entrada, el cierre) y elige ese cuadro. Si ya está bien, «dejar». Si el momento está en otro cuadro, «mover» con el cuadro y su segundo. Si el efecto no tiene un momento que lo justifique en estos planos, «quitar» con su motivo. El segundo es el de lo que se VE: el adelanto propio de cada sonido lo suma la sala.`,
    ...(o.errorDeFormato ? [`## Tu respuesta anterior no se pudo leer\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON, con todos los efectos de la lista:\n${o.contrato}`,
  ].join('\n\n')
}
export const CONTRATO_DE_LA_COLOCACION = '{ "efectos": [ { "id": "p2-0", "accion": "mover", "cuadro": "P2-I1-C7", "golpe_s": 2.75, "motivo": "el cuchillo toca la tabla en este cuadro" } ] }'

// ───────────────────────── la respuesta
export interface DecisionDeColocacion { id: string; accion: 'mover' | 'dejar' | 'quitar'; golpe_s?: number; cuadro?: string; motivo: string }
export interface RechazoDeColocacion { id: string; motivo: string }
const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/**
 * lo que el agente devolvió para UN lote → las decisiones que valen y los rechazos (lo que no pasa queda en la hoja). Exacto, sin juzgar:
 *  · el id es de un efecto de ESTE lote (el primero gana si se repite);
 *  · «mover»: el cuadro existe en la tira de SU plano; el segundo es el del cuadro (si el agente manda `golpe_s`, tiene que coincidir con el del cuadro ± medio cuadro);
 *    dentro del video (hasta lo que dura menos 0,05 s);
 *  · «quitar» con motivo (sin motivo no se quita);
 *  · un efecto que el agente no nombró queda como estaba. Nunca lanza.
 */
export function leerColocacion(v: unknown, lote: LoteDeLaTira, efectos: EfectoAColocar[], total: number): { decisiones: DecisionDeColocacion[]; rechazados: RechazoDeColocacion[] } {
  const decisiones: DecisionDeColocacion[] = []
  const rechazados: RechazoDeColocacion[] = []
  const lista = v && typeof v === 'object' && Array.isArray((v as { efectos?: unknown }).efectos) ? (v as { efectos: unknown[] }).efectos : []
  const vistos = new Set<string>()
  for (const x of lista) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const id = txt(r.id)
    const ef = efectos.find((e) => e.id === id && lote.planos.includes(e.plano))
    if (!ef || vistos.has(id)) continue
    vistos.add(id)
    const accion = r.accion === 'mover' || r.accion === 'dejar' || r.accion === 'quitar' ? r.accion : null
    const motivo = txt(r.motivo)
    if (!accion) { rechazados.push({ id, motivo: 'la acción no es mover, dejar ni quitar' }); continue }
    if (accion === 'dejar') { decisiones.push({ id, accion, motivo }); continue }
    if (accion === 'quitar') { if (!motivo) rechazados.push({ id, motivo: '«quitar» sin motivo: no se quita' }); else decisiones.push({ id, accion, motivo }); continue }
    const cuadro = txt(r.cuadro)
    const c = lote.imagenes.filter((im) => im.plano === ef.plano).flatMap((im) => im.cuadros).find((q) => q.id === cuadro)
    if (!c) { rechazados.push({ id, motivo: `el cuadro «${cuadro}» no está en la tira del plano ${ef.plano}` }); continue }
    if (r.golpe_s !== undefined && r.golpe_s !== null && !(Number.isFinite(Number(r.golpe_s)) && Math.abs(Number(r.golpe_s) - c.segundo) <= 0.5 / CUADROS_POR_SEGUNDO + 1e-6)) {
      rechazados.push({ id, motivo: `el segundo ${String(r.golpe_s)} no es el del cuadro ${c.id} (${c.segundo} s)` }); continue
    }
    if (c.segundo < 0 || c.segundo > total - ANTES_DEL_FINAL_S) { rechazados.push({ id, motivo: `el cuadro ${c.id} (${c.segundo} s) cae fuera del video` }); continue }
    decisiones.push({ id, accion, golpe_s: c.segundo, cuadro: c.id, motivo })
  }
  return { decisiones, rechazados }
}

/** lo juntado de los lotes de la pasada (lo arma `poner_efectos` con las respuestas de `colocar_efectos_1..3`) */
export interface ColocacionJunta {
  decisiones: DecisionDeColocacion[]
  rechazados: RechazoDeColocacion[]
  /** los lotes cuya respuesta no se pudo usar (sin respuesta, ilegible): sus efectos quedan en la hoja */
  fallidos: Array<{ lote: number; motivo: string }>
}

// ───────────────────────── dónde suena cada efecto, al final
export interface EfectoColocado { id: string; plano: number; i: number; papel: PapelDelKit; visto_s: number; suena_s: number; movido_de?: number }
/**
 * dónde suena cada efecto: el segundo que se VE (el elegido o el de la hoja) + el adelanto del kit UNA vez, sin pasar del final.
 * Un efecto movido que se encima con otro (la separación de su papel, `min_gap_ms`) vuelve al segundo de la hoja con su aviso.
 * Un papel que el kit no trae no se pone (aviso; nunca se adivina otro). «quitar» con motivo sale de la lista.
 */
export function efectosQueSuenan(efectos: EfectoAColocar[], decisiones: DecisionDeColocacion[], lock: LockDelKit, total: number): { colocados: EfectoColocado[]; quitados: Array<{ id: string; motivo: string }>; avisos: string[] } {
  const avisos: string[] = []
  const quitados: Array<{ id: string; motivo: string }> = []
  const tope = Math.max(0, total - ANTES_DEL_FINAL_S)
  const suena = (visto: number, papel: PapelDelKit) => r3(Math.min(Math.max(0, visto + lock[papel].offset_ms / 1000), tope))
  const base: EfectoColocado[] = []
  const movidos: Array<{ e: EfectoAColocar; a: number }> = []
  for (const e of efectos) {
    if (!lock[e.papel]) { avisos.push(`plano ${e.plano}: el kit del cliente no trae «${e.papel}»; el efecto no se usa`); continue }
    const d = decisiones.find((x) => x.id === e.id)
    if (d?.accion === 'quitar') { quitados.push({ id: e.id, motivo: d.motivo }); continue }
    if (d?.accion === 'mover' && typeof d.golpe_s === 'number' && Math.abs(d.golpe_s - e.visto_s) > 1e-6) { movidos.push({ e, a: d.golpe_s }); continue }
    base.push({ id: e.id, plano: e.plano, i: e.i, papel: e.papel, visto_s: e.visto_s, suena_s: suena(e.visto_s, e.papel) })
  }
  const separados = (a: EfectoColocado, b: EfectoColocado) => Math.abs(a.suena_s - b.suena_s) >= Math.max(lock[a.papel].min_gap_ms, lock[b.papel].min_gap_ms) / 1000
  const colocados = [...base]
  for (const { e, a } of [...movidos].sort((x, y) => x.a - y.a)) {
    const nuevo: EfectoColocado = { id: e.id, plano: e.plano, i: e.i, papel: e.papel, visto_s: a, suena_s: suena(a, e.papel), movido_de: e.visto_s }
    if (colocados.every((o) => separados(o, nuevo))) { colocados.push(nuevo); continue }
    avisos.push(`${e.id}: en ${a} s se encima con otro efecto; queda en el segundo de la hoja (${e.visto_s} s)`)
    colocados.push({ id: e.id, plano: e.plano, i: e.i, papel: e.papel, visto_s: e.visto_s, suena_s: suena(e.visto_s, e.papel) })
  }
  return { colocados: colocados.sort((x, y) => x.suena_s - y.suena_s || x.plano - y.plano), quitados, avisos }
}

/**
 * lo que va al unidor: cada efecto colocado con su toma y su volumen, con las MISMAS reglas que la mezcla de hoy (`mezclaDeLosEfectos`):
 * la toma del papel rota por plano, el volumen es la base + el nivel del papel dentro de lo que el unidor acepta, dos que se enciman no entran
 * (el segundo, con aviso) y no pasan de MAX_EFECTOS. Sin ningún efecto movido, sale EXACTAMENTE lo de hoy (lo mide la prueba).
 */
export function mezclaDeLosColocados(colocados: EfectoColocado[], lock: LockDelKit, urlDeToma: (archivo: string) => string): { efectos: EfectoParaMezclar[]; avisos: string[] } {
  const avisos: string[] = []
  const efectos: EfectoParaMezclar[] = []
  let previo: EfectoColocado | null = null
  for (const c of [...colocados].sort((a, b) => a.suena_s - b.suena_s || a.plano - b.plano)) {
    const papel = lock[c.papel]
    if (efectos.length >= MAX_EFECTOS) { avisos.push(`más de ${MAX_EFECTOS} efectos en la pieza; «${c.papel}» del plano ${c.plano} no se usa`); continue }
    if (previo && c.suena_s - previo.suena_s < Math.max(lock[previo.papel].min_gap_ms, papel.min_gap_ms) / 1000) { avisos.push(`plano ${c.plano}: «${c.papel}» se encima con «${previo.papel}» del plano ${previo.plano}; no se usa`); continue }
    const toma = papel.tomas[(c.plano - 1 + c.i) % papel.tomas.length]
    efectos.push({ url: urlDeToma(toma), en_s: c.suena_s, volumen_db: Math.min(VOLUMEN_DB_MAX, Math.max(VOLUMEN_DB_MIN, BASE_DE_LOS_EFECTOS_DB + papel.level_db)) })
    previo = c
  }
  return { efectos, avisos }
}

/** dónde quedó cada efecto, legible (para la ficha de sugerencia y la jefatura) */
export function colocacionLegible(o: { colocados: EfectoColocado[]; quitados: Array<{ id: string; motivo: string }>; avisos: string[]; rechazados: RechazoDeColocacion[]; fallidos: Array<{ lote: number; motivo: string }>; llave: 'voz' | 'video' | 'sin_bajar' }): string {
  const movidos = o.colocados.filter((c) => c.movido_de !== undefined)
  return [
    `Los efectos de sonido se colocaron mirando el video terminado: ${movidos.length} movido(s), ${o.colocados.length - movidos.length} en el segundo de la hoja, ${o.quitados.length} quitado(s).`,
    ...movidos.map((c) => `- ${c.id} («${c.papel}»): de ${c.movido_de} s a ${c.visto_s} s (suena en ${c.suena_s} s)`),
    ...o.quitados.map((q) => `- ${q.id}: quitado · ${q.motivo}`),
    ...o.rechazados.map((r) => `- ${r.id}: queda en la hoja · ${r.motivo}`),
    ...o.fallidos.map((f) => `- pedido ${f.lote}: no se pudo usar (${f.motivo}); sus efectos quedan en la hoja`),
    ...o.avisos.map((a) => `- ${a}`),
    ...(o.llave === 'video' ? ['Dato: sin locución, los efectos bajan con el sonido del video en la banda de la voz; también bajan bajo la música del video.'] : []),
  ].join('\n')
}
