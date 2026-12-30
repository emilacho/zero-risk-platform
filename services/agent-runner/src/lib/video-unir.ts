/**
 * EL UNIDOR DE VIDEO · 11-nov · GO Lenovo 16:43 (camino B) + OK 16:58 (ffmpeg del sistema en este contenedor, ruta interna con la llave interna).
 * Dos trabajos, genéricos para cualquier cliente y cualquier cantidad de planos:
 *  · ENCUADRAR una foto propia a la proporción de la red (recorte centrado): imagen a video no admite proporción y el clip sale con la forma de la foto.
 *  · UNIR los clips en el orden del guion, cada uno cortado a lo que dura su plano, en un solo mp4. Regla premium de Emilio: que suene como UNA pieza —
 *    el sonido de cada plano se funde con el siguiente (0,4 s, el sonido entra un poco antes que la imagen, como en un montaje), el volumen se empareja
 *    para todo el reel y el final se apaga suave.
 * Lo que entra (fotos y clips) se baja SOLO de nuestro almacén (el anfitrión de SUPABASE_URL, https): son archivos que no escribimos nosotros.
 * Las funciones `argumentosDe…` son puras (se prueban sin ffmpeg); `correr` es lo único que toca disco y procesos.
 */
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type MedidaDelSonido, nivelarLosEfectos, verificarLaMedida } from './efectos-medidos'
import { RANGO_ACEPTABLE_DB } from './sonoridad'

export const MAX_CLIPS = 30
export const MAX_BYTES_POR_ARCHIVO = 60 * 1024 * 1024
export const MAX_SEGUNDOS_POR_CLIP = 30
/** 29-dic · M6 A · lo más que dura el video terminado que recibe el modo «solo sonido» */
export const MAX_SEGUNDOS_SOLO_SONIDO = 180
/** cuánto se funden los sonidos de dos planos seguidos */
export const FUNDIDO_DE_AUDIO_S = 0.4
/** el apagado del sonido al final del reel */
export const APAGADO_FINAL_S = 0.5
export const FPS = 30
/**
 * 22-dic · CC3 · CUADRO EXACTO (opcional; sin él, como hoy). Hoy cada clip se corta (`trim`) y DESPUÉS se lleva a 30 cuadros (`fps`): el tramo
 * cortado pierde su último cuadro, así que la imagen se ADELANTA al sonido un cuadro por cada clip anterior (medido con ffmpeg 7.1: 0,04 s en el
 * plano 2, 0,08 s en el 3, 0,13 s en el 4). Con `cuadro_exacto`, primero los 30 cuadros y después el corte: el cuadro del clip en su segundo cae en
 * el mismo cuadro del video unido. Lenovo (22-dic 00:12Z): va detrás de su propio interruptor, APAGADO; **Emilio decide** si queda siempre encendido.
 * Hallazgo: zr-vault raw/findings/2026-12-22-cc3-unidor-adelanta-un-cuadro-por-clip.md
 */
export interface OpcionesDeUnir {
  cuadro_exacto?: boolean
  /** 29-dic · M6 A · el modo «solo sonido» (ver `validarSoloSonido`); no va con `cuadro_exacto` */
  solo_sonido?: SoloSonido | null
}
/** la imagen de un clip: cortada a su plano y llevada a las medidas de la red y a 30 cuadros (el orden lo decide `cuadro_exacto`) */
export function imagenDelClip(i: number, segundos: number, ancho: number, alto: number, o: OpcionesDeUnir = {}): string {
  const medidas = `scale=${ancho}:${alto}:force_original_aspect_ratio=increase,crop=${ancho}:${alto},setsar=1`
  return o.cuadro_exacto
    ? `[${i}:v]setpts=PTS-STARTPTS,fps=${FPS},trim=duration=${segundos},setpts=PTS-STARTPTS,${medidas},format=yuv420p[v${i}]`
    : `[${i}:v]trim=duration=${segundos},setpts=PTS-STARTPTS,${medidas},fps=${FPS},format=yuv420p[v${i}]`
}
/** volumen parejo para redes (-14 LUFS integrados, techo -1,5 dB) */
export const VOLUMEN = 'loudnorm=I=-14:TP=-1.5:LRA=11'
export const SEGUNDOS_DE_FFMPEG = 300

const RELACION = /^(\d{1,2}):(\d{1,2})$/

/** el ancho × alto de salida: el lado corto es `corto` (par), el largo sale de la relación (par) */
export function medidas(relacion: string, corto: number): { ancho: number; alto: number } | null {
  const m = RELACION.exec(relacion)
  if (!m || !Number.isInteger(corto) || corto < 240 || corto > 2160) return null
  const a = Number(m[1]), b = Number(m[2])
  if (!(a > 0 && b > 0)) return null
  const par = (x: number) => Math.round(x / 2) * 2
  return a >= b ? { ancho: par((corto * a) / b), alto: par(corto) } : { ancho: par(corto), alto: par((corto * b) / a) }
}

/** ¿se puede bajar de aquí? solo https al anfitrión de nuestro almacén (sin usuario/clave en la dirección, sin otro puerto) */
export function direccionPermitida(url: unknown, anfitrionDelAlmacen: string | null): string | null {
  if (!anfitrionDelAlmacen) return 'el servicio no sabe cuál es el almacén (falta SUPABASE_URL)'
  if (typeof url !== 'string' || url.length > 2000) return 'dirección inválida'
  let u: URL
  try { u = new URL(url) } catch { return 'dirección inválida' }
  if (u.protocol !== 'https:') return 'solo https'
  if (u.username || u.password) return 'la dirección no puede llevar usuario ni clave'
  if (u.port && u.port !== '443') return 'puerto no permitido'
  if (u.hostname.toLowerCase() !== anfitrionDelAlmacen.toLowerCase()) return `solo se baja de nuestro almacén (${anfitrionDelAlmacen})`
  return null
}

export interface ClipParaUnir {
  url: string
  /** lo que dura el plano en el guion: el clip se corta a esto */
  segundos: number
  /** 13-dic · Sprint 4 (CC4) · material grabado: el segundo DEL CLIP en que empieza el corte. Con él, el clip se lee por rango desde el almacén
   *  (no se baja entero: los originales del cliente pesan cientos de MB). Sin él, lo de siempre: desde el principio. */
  desde?: number
  /** 22-dic · S4-14 (2) tramo C (CC3) · la voz limpia elegida para esta toma (m4a de nuestro almacén, mismo tiempo que la toma): reemplaza el sonido
   *  del clip, leída desde el mismo `desde` y solo lo que dura. Solo con `desde` (material grabado). Sin ella, el sonido de la toma, como siempre. */
  audio?: string
  /** 22-dic · c) ANIMATIC (CC5 con CC3) · el «clip» es una IMAGEN FIJA (el cuadro del storyboard): se sostiene `segundos` y no trae sonido propio (el sonido es la mezcla) */
  imagen?: true
}

/**
 * 13-dic · Sprint 4 (CC4) · cortes y composición del material grabado (`lista_de_cortes.v1` del montajista):
 *  · ENCIMA: una toma de apoyo SOLO IMAGEN sobre la línea (la comida cuando se nombra, la videollamada muda), a pantalla completa, desde `en_s`
 *    (segundo del video unido) durante `segundos`; el sonido de la línea sigue debajo.
 *  · COLA: segundos que se agregan al final con el último cuadro quieto (ahí va la placa con la marca, que pinta la composición).
 */
export interface EncimaParaUnir { url: string; /** segundo del clip en que empieza */ desde: number; segundos: number; /** segundo del video unido en que aparece */ en_s: number }
export interface Grabado { encima: EncimaParaUnir[]; cola_s: number }
export const SIN_GRABADO: Grabado = { encima: [], cola_s: 0 }
/** el corte más corto del material grabado (una toma de apoyo de menos no alcanza a verse) */
export const MIN_SEGUNDOS_DE_UN_CORTE = 0.4
export const MAX_COLA_S = 5
/** el segundo más lejano de un clip desde el que se corta (una hora) */
export const MAX_DESDE_S = 3600
const redondo3 = (x: number): number => Math.round(x * 1000) / 1000

/**
 * 30-nov · Sprint 3 · M6c (CC3) · LA MEZCLA DE 4 PISTAS, opcional: el ambiente de los clips (pista 1, la de siempre) + la voz (M5) + la música + los efectos (kit M6b).
 * Sin mezcla (o vacía) el unidor hace EXACTAMENTE lo de antes. Diseño: zr-vault raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md §4.
 *  · voz: cada tramo entra en su segundo (`en_s`); mientras suena, el ambiente y la música BAJAN solos (ducking por la voz) y vuelven después.
 *  · música: UNA sola vez sobre el video unido (nunca dentro de cada clip: se reiniciaría en cada corte), en bucle si es más corta, debajo de todo.
 *  · efectos: cada uno en su segundo, con su volumen; quien pide ya sumó el adelanto del kit (`offset_ms`) al `en_s`. Mientras habla la voz BAJAN
 *    solos, como el ambiente (13-dic): la llave es la pista de voz o, sin ella, el sonido de los clips en la banda de la voz.
 *  · todo lo baja SOLO de nuestro almacén, como los clips. Después de mezclar: el mismo apagado final y el mismo volumen parejo (-14 LUFS).
 */
export interface TramoParaMezclar { url: string; /** el segundo del video unido en que entra */ en_s: number }
export interface EfectoParaMezclar extends TramoParaMezclar { /** volumen del efecto en dB (0 = como viene) */ volumen_db: number }
export interface MusicaParaMezclar { url: string; /** volumen de la cama musical en dB (por omisión MUSICA_DB) */ volumen_db: number }
/**
 * 16-dic · Emilio rechazó la muestra 2 («las dos partes son idénticas»): con voz, la mezcla bajaba los efectos 8–10 dB y quedaban 15 dB debajo de la voz.
 * `efectos_sin_bajar` (opcional; sin él, como hoy): los efectos NO se bajan mientras suena la voz y se suben `refuerzo_db`. Lo pide la plataforma solo con
 * su interruptor encendido (`limites.video.efectos_nivel`, apagado); el nivel lo elige Emilio de oído (muestra 02b: 0 dB = «sin bajarlos», 6 dB = «+6 dB»).
 */
export interface EfectosSinBajar { refuerzo_db: number }
/**
 * 21-dic · M6 (CC3) · `efectos_medidos` (opcional; sin él, como hoy): el nivel de cada efecto se fija por MEDIDA, `abajo_db` por debajo de la voz
 * (ver `efectos-medidos.ts`), y nada lo baja después. Lo pide la plataforma solo con `limites.video.efectos_medidos` (APAGADO). Si viene junto con
 * `efectos_sin_bajar`, gana la medida (Emilio NO elige a oído).
 */
export interface EfectosMedidos { abajo_db: number }
export interface Mezcla { voz: TramoParaMezclar[]; musica: MusicaParaMezclar | null; efectos: EfectoParaMezclar[]; efectos_sin_bajar?: EfectosSinBajar; efectos_medidos?: EfectosMedidos }
export const SIN_MEZCLA: Mezcla = { voz: [], musica: null, efectos: [] }
export const MAX_TRAMOS_DE_VOZ = MAX_CLIPS
/** 3 efectos por plano como máximo (la hoja, `video/sonido.ts`) × los planos */
export const MAX_EFECTOS = 3 * MAX_CLIPS
/** la cama musical va bastante debajo: el volumen parejo del final la sube con todo lo demás */
export const MUSICA_DB = -14
export const EFECTO_DB = -6
export const VOLUMEN_DB_MIN = -40
export const VOLUMEN_DB_MAX = 6
/** 16-dic · lo más que se suben los efectos sin bajar (el volumen parejo del final y su techo de pico cuidan que no recorte) */
export const REFUERZO_DB_MAX = 12
/** cuánto bajan el ambiente, la música y los efectos mientras habla la voz (compresor con la voz de llave: ~8–10 dB con voz plena) */
export const BAJAR_POR_LA_VOZ = 'sidechaincompress=threshold=0.03:ratio=8:attack=15:release=350:makeup=1'
/**
 * 13-dic · M6d (CC3, condición de Emilio: «los efectos nunca tapan la voz») · sin pista de voz en la mezcla, la voz viene DENTRO del sonido de los clips:
 * la llave de los efectos es ese sonido, quedándose solo con la banda de la voz (lo grave del ambiente y lo agudo no los bajan)
 * 13-dic · CC6 halló que con UN filtro por lado (12 dB por octava) un ruido fuerte fuera de la voz (olas a 100 Hz, siseo a 6000 Hz) igual
 * cruzaba el umbral y bajaba los efectos donde nadie habla: van TRES por lado (36 dB por octava). El ruido que cae DENTRO de la banda de la
 * voz (300–3400 Hz) sí los baja: un filtro no distingue voz de ruido en la misma banda.
 */
export const BANDA_DE_LA_VOZ = 'highpass=f=300,highpass=f=300,highpass=f=300,lowpass=f=3400,lowpass=f=3400,lowpass=f=3400'

const hayMezcla = (m: Mezcla | null | undefined): m is Mezcla => !!m && (m.voz.length > 0 || m.musica !== null || m.efectos.length > 0)

/** valida la mezcla del pedido (opcional) contra lo que dura el video · errores vacíos = válida */
export function validarMezcla(m: unknown, total: number, anfitrion: string | null): { mezcla: Mezcla; errores: string[] } {
  const errores: string[] = []
  const mezcla: Mezcla = { voz: [], musica: null, efectos: [] }
  if (m === undefined || m === null) return { mezcla, errores }
  if (typeof m !== 'object' || Array.isArray(m)) return { mezcla, errores: ['`mezcla` es un objeto { voz, musica, efectos }'] }
  const o = m as Record<string, unknown>
  const momento = (v: unknown, donde: string): number | null => {
    const s = Number(v)
    if (typeof v !== 'number' || !Number.isFinite(s) || s < 0 || s >= total) { errores.push(`${donde}: \`en_s\` de 0 a menos de ${total} (lo que dura el video)`); return null }
    return s
  }
  const volumen = (v: unknown, omision: number, donde: string): number | null => {
    if (v === undefined) return omision
    if (typeof v !== 'number' || !Number.isFinite(v) || v < VOLUMEN_DB_MIN || v > VOLUMEN_DB_MAX) { errores.push(`${donde}: \`volumen_db\` de ${VOLUMEN_DB_MIN} a ${VOLUMEN_DB_MAX}`); return null }
    return v
  }
  const lista = (v: unknown, nombre: string, max: number): Array<Record<string, unknown>> => {
    if (v === undefined) return []
    if (!Array.isArray(v) || v.length > max) { errores.push(`\`mezcla.${nombre}\` es una lista de hasta ${max}`); return [] }
    return v.map((x) => (x && typeof x === 'object' ? x : {}) as Record<string, unknown>)
  }
  for (const [i, t] of lista(o.voz, 'voz', MAX_TRAMOS_DE_VOZ).entries()) {
    const donde = `voz ${i + 1}`
    const mal = direccionPermitida(t.url, anfitrion)
    if (mal) errores.push(`${donde}: ${mal}`)
    const en = momento(t.en_s, donde)
    if (!mal && en !== null) mezcla.voz.push({ url: String(t.url), en_s: en })
  }
  if (o.musica !== undefined && o.musica !== null) {
    const mu = (typeof o.musica === 'object' && !Array.isArray(o.musica) ? o.musica : {}) as Record<string, unknown>
    const mal = direccionPermitida(mu.url, anfitrion)
    if (mal) errores.push(`música: ${mal}`)
    const vol = volumen(mu.volumen_db, MUSICA_DB, 'música')
    if (!mal && vol !== null) mezcla.musica = { url: String(mu.url), volumen_db: vol }
  }
  for (const [i, e] of lista(o.efectos, 'efectos', MAX_EFECTOS).entries()) {
    const donde = `efecto ${i + 1}`
    const mal = direccionPermitida(e.url, anfitrion)
    if (mal) errores.push(`${donde}: ${mal}`)
    const en = momento(e.en_s, donde)
    const vol = volumen(e.volumen_db, EFECTO_DB, donde)
    if (!mal && en !== null && vol !== null) mezcla.efectos.push({ url: String(e.url), en_s: en, volumen_db: vol })
  }
  if (o.efectos_sin_bajar !== undefined && o.efectos_sin_bajar !== null) {
    const sb = (typeof o.efectos_sin_bajar === 'object' && !Array.isArray(o.efectos_sin_bajar) ? o.efectos_sin_bajar : {}) as Record<string, unknown>
    const r = sb.refuerzo_db
    if (typeof r !== 'number' || !Number.isFinite(r) || r < 0 || r > REFUERZO_DB_MAX) errores.push(`\`mezcla.efectos_sin_bajar.refuerzo_db\` de 0 a ${REFUERZO_DB_MAX}`)
    else mezcla.efectos_sin_bajar = { refuerzo_db: r }
  }
  if (o.efectos_medidos !== undefined && o.efectos_medidos !== null) {
    const em = (typeof o.efectos_medidos === 'object' && !Array.isArray(o.efectos_medidos) ? o.efectos_medidos : {}) as Record<string, unknown>
    const a = em.abajo_db
    if (typeof a !== 'number' || !Number.isFinite(a) || a < RANGO_ACEPTABLE_DB.min || a > RANGO_ACEPTABLE_DB.max) errores.push(`\`mezcla.efectos_medidos.abajo_db\` de ${RANGO_ACEPTABLE_DB.min} a ${RANGO_ACEPTABLE_DB.max}`)
    else mezcla.efectos_medidos = { abajo_db: a }
  }
  return { mezcla, errores }
}

/** valida el pedido de unir · devuelve los errores (vacío = válido) */
export function validarUnir(b: { clips?: unknown; relacion?: unknown; corto?: unknown; mezcla?: unknown; encima?: unknown; cola_s?: unknown; cuadro_exacto?: unknown; solo_sonido?: unknown; voz_como_llave?: unknown }, anfitrion: string | null): { ok: true; clips: ClipParaUnir[]; ancho: number; alto: number; mezcla: Mezcla; grabado: Grabado; opciones: OpcionesDeUnir } | { ok: false; errores: string[] } {
  const errores: string[] = []
  const clips = Array.isArray(b.clips) ? b.clips : null
  if (!clips || !clips.length || clips.length > MAX_CLIPS) errores.push(`\`clips\` es una lista de 1 a ${MAX_CLIPS}`)
  const med = medidas(typeof b.relacion === 'string' ? b.relacion : '', typeof b.corto === 'number' ? b.corto : 720)
  if (!med) errores.push('`relacion` es «a:b» y `corto` un entero de 240 a 2160')
  const salida: ClipParaUnir[] = []
  for (const [i, c] of (clips ?? []).entries()) {
    const o = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>
    const mal = direccionPermitida(o.url, anfitrion)
    if (mal) errores.push(`clip ${i + 1}: ${mal}`)
    const s = Number(o.segundos)
    const conDesde = o.desde !== undefined
    const d = Number(o.desde)
    const imagen = o.imagen === true
    if (o.imagen !== undefined && !imagen) errores.push(`clip ${i + 1}: \`imagen\` solo puede ser true`)
    if (imagen && conDesde) errores.push(`clip ${i + 1}: una imagen fija no lleva \`desde\``)
    const minimo = conDesde || imagen ? MIN_SEGUNDOS_DE_UN_CORTE : 1
    // 29-dic · M6 A · en «solo sonido» el clip es el video TERMINADO: dura lo que la pieza (hasta MAX_SEGUNDOS_SOLO_SONIDO)
    const maximo = b.solo_sonido === true ? MAX_SEGUNDOS_SOLO_SONIDO : MAX_SEGUNDOS_POR_CLIP
    if (!Number.isFinite(s) || s < minimo || s > maximo) errores.push(`clip ${i + 1}: \`segundos\` de ${minimo} a ${maximo}`)
    if (conDesde && (!Number.isFinite(d) || d < 0 || d > MAX_DESDE_S)) errores.push(`clip ${i + 1}: \`desde\` de 0 a ${MAX_DESDE_S}`)
    const conAudioPropio = o.audio !== undefined
    const malAudio = conAudioPropio ? (conDesde ? direccionPermitida(o.audio, anfitrion) : 'solo con `desde` (material grabado)') : null
    if (malAudio) errores.push(`clip ${i + 1}: \`audio\` ${malAudio}`)
    if (!mal && Number.isFinite(s)) salida.push(conDesde ? { url: String(o.url), segundos: s, desde: d, ...(conAudioPropio && !malAudio ? { audio: String(o.audio) } : {}) } : imagen ? { url: String(o.url), segundos: s, imagen: true } : { url: String(o.url), segundos: s })
  }
  const linea = salida.reduce((s, c) => s + c.segundos, 0)
  const g = validarGrabado(b.encima, b.cola_s, linea, anfitrion)
  errores.push(...g.errores)
  const total = redondo3(linea + g.grabado.cola_s)
  const m = validarMezcla(b.mezcla, total, anfitrion)
  errores.push(...m.errores)
  // 22-dic · cuadro exacto (opcional): solo `true` lo enciende; `false` o ausente, como hoy; otra cosa es un error
  if (b.cuadro_exacto !== undefined && typeof b.cuadro_exacto !== 'boolean') errores.push('`cuadro_exacto` es true o false')
  const solo = validarSoloSonido(b, salida, g.grabado, m.mezcla, (clips ?? []).length)
  errores.push(...solo.errores)
  if (solo.solo && b.cuadro_exacto === true) errores.push('`solo_sonido` copia la imagen tal cual: no va con `cuadro_exacto`')
  // 29-dic · ola 2 (M6 A + M6 B) · la pasada de «solo sonido» no deja las pistas de medida: pedir las dos cosas sería una medida que nunca llega
  if (solo.solo && m.mezcla.efectos_medidos) errores.push('`solo_sonido` todavía no mide los efectos: no va con `mezcla.efectos_medidos`')
  if (errores.length || !med) return { ok: false, errores }
  return { ok: true, clips: salida, ...med, mezcla: m.mezcla, grabado: g.grabado, opciones: { ...(b.cuadro_exacto === true ? { cuadro_exacto: true } : {}), ...(solo.solo ? { solo_sonido: solo.solo } : {}) } }
}

/**
 * 29-dic · M6 A (CC3 · diseño v4, 🟢 CC6 08:28Z) · EL MODO «SOLO SONIDO»: los efectos se ponen UNA vez sobre el video YA TERMINADO (compuesto, con sus
 * subtítulos quemados). La imagen se COPIA tal cual (`-c:v copy`: sin escala, sin fps, sin recodificar); el sonido del video entra sin un apagado nuevo
 * (ya trae el suyo) y hay un solo volumen parejo, el de esta pasada. Solo con UN clip entero (sin `desde`), sin tomas encima ni cola, sin música
 * y con al menos un efecto. `voz_como_llave`: los tramos de la locución (M5) SOLO marcan cuándo bajan los efectos; nunca se suman (la voz ya está en el video).
 */
export interface SoloSonido { voz_como_llave: boolean }
export function validarSoloSonido(b: { solo_sonido?: unknown; voz_como_llave?: unknown }, clips: ClipParaUnir[], g: Grabado, m: Mezcla, pedidos: number): { solo: SoloSonido | null; errores: string[] } {
  const errores: string[] = []
  if (b.voz_como_llave !== undefined && b.voz_como_llave !== false && b.solo_sonido !== true) errores.push('`voz_como_llave` va solo con `solo_sonido`')
  if (b.solo_sonido === undefined || b.solo_sonido === false) return { solo: null, errores }
  if (b.solo_sonido !== true) return { solo: null, errores: [...errores, '`solo_sonido` es true o no va'] }
  if (b.voz_como_llave !== undefined && typeof b.voz_como_llave !== 'boolean') errores.push('`voz_como_llave` es true o false')
  const llave = b.voz_como_llave === true
  if (pedidos !== 1) errores.push('`solo_sonido` va con UN solo clip: el video terminado')
  if (clips.some((c) => c.desde !== undefined)) errores.push('`solo_sonido` no corta el clip (`desde`): va entero')
  if (g.encima.length || g.cola_s > 0) errores.push('`solo_sonido` no lleva tomas encima ni cola')
  if (m.musica !== null) errores.push('`solo_sonido` no lleva música')
  if (!m.efectos.length) errores.push('`solo_sonido` es para poner efectos: falta al menos uno')
  if (llave && !m.voz.length) errores.push('`voz_como_llave` pide los tramos de la voz en `mezcla.voz`')
  if (!llave && m.voz.length) errores.push('en `solo_sonido` la voz ya está en el video: sus tramos van solo con `voz_como_llave`')
  return { solo: { voz_como_llave: llave }, errores }
}

/**
 * los argumentos del modo «solo sonido» · `conAudio` dice si el video trae sonido (si no, el fondo es silencio). La salida dura lo que el video.
 * Imagen: `-map 0:v -c:v copy` (la misma, byte a byte). Sonido: el del video + los efectos (con su llave) → UN `loudnorm` → recortado al largo.
 */
export function argumentosDeSoloSonido(entrada: string, segundos: number, conAudio: boolean, salida: string, z: { m: Mezcla; voz: string[]; efectos: string[] }, solo: SoloSonido): string[] {
  const total = segundos
  const args: string[] = ['-hide_banner', '-nostdin', '-y', '-i', entrada]
  const f: string[] = []
  let k = 1
  let fondo = '[0:a]'
  if (!conAudio) { args.push('-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=r=48000:cl=stereo'); fondo = `[${k++}:a]` }
  f.push(`${fondo}aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=duration=${total},asetpts=PTS-STARTPTS[fondo]`)
  let llave = ''
  if (!z.m.efectos_sin_bajar) {
    if (solo.voz_como_llave) {
      // la voz SOLO como llave: sus tramos se juntan y van al compresor de los efectos; nunca a la salida
      const tramos: string[] = []
      for (const [i, t] of z.m.voz.entries()) { args.push('-i', z.voz[i]); f.push(`[${k++}:a]${ubicar(t.en_s, total)}[vz${i}]`); tramos.push(`[vz${i}]`) }
      f.push(sumar(tramos, '[llave_fx]'))
      f.push('[fondo]anull[amb]')
    } else {
      f.push('[fondo]asplit=2[amb][llave_video]', `[llave_video]${BANDA_DE_LA_VOZ}[llave_fx]`)
    }
    llave = '[llave_fx]'
  } else f.push('[fondo]anull[amb]')
  const fx: string[] = []
  for (const [i, e] of z.m.efectos.entries()) { args.push('-i', z.efectos[i]); f.push(`[${k++}:a]volume=${e.volumen_db}dB,${ubicar(e.en_s, total)}[fx${i}]`); fx.push(`[fx${i}]`) }
  f.push(sumar(fx, '[efectos_plenos]'))
  if (z.m.efectos_sin_bajar) f.push(`[efectos_plenos]volume=${z.m.efectos_sin_bajar.refuerzo_db}dB[efectos]`)
  else f.push(`[efectos_plenos]${llave}${BAJAR_POR_LA_VOZ}[efectos]`)
  f.push(sumar(['[amb]', '[efectos]'], '[mezcla]', `atrim=duration=${total}`))
  f.push(`[mezcla]${VOLUMEN},atrim=duration=${total}[a]`)
  args.push('-filter_complex', f.join(';'), '-map', '0:v', '-map', '[a]', '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(total), '-movflags', '+faststart', '-threads', '2', salida)
  return args
}

/** 13-dic · las tomas de apoyo y la cola: cada toma cae entera dentro de la línea, ninguna pisa a otra; la cola de 0 a MAX_COLA_S */
export function validarGrabado(encima: unknown, cola: unknown, linea: number, anfitrion: string | null): { grabado: Grabado; errores: string[] } {
  const errores: string[] = []
  const lista = encima === undefined ? [] : Array.isArray(encima) ? encima : null
  if (!lista || lista.length > MAX_CLIPS) errores.push(`\`encima\` es una lista de 0 a ${MAX_CLIPS}`)
  const salida: EncimaParaUnir[] = []
  for (const [i, x] of (lista ?? []).entries()) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const mal = direccionPermitida(o.url, anfitrion)
    if (mal) errores.push(`encima ${i + 1}: ${mal}`)
    const d = Number(o.desde), s = Number(o.segundos), en = Number(o.en_s)
    if (!Number.isFinite(d) || d < 0 || d > MAX_DESDE_S) errores.push(`encima ${i + 1}: \`desde\` de 0 a ${MAX_DESDE_S}`)
    if (!Number.isFinite(s) || s < MIN_SEGUNDOS_DE_UN_CORTE || s > MAX_SEGUNDOS_POR_CLIP) errores.push(`encima ${i + 1}: \`segundos\` de ${MIN_SEGUNDOS_DE_UN_CORTE} a ${MAX_SEGUNDOS_POR_CLIP}`)
    else if (!Number.isFinite(en) || en < 0 || en + s > linea + 0.001) errores.push(`encima ${i + 1}: cae fuera de la línea (de 0 a ${redondo3(linea)} s)`)
    if (!mal && Number.isFinite(d) && Number.isFinite(s) && Number.isFinite(en)) salida.push({ url: String(o.url), desde: d, segundos: s, en_s: en })
  }
  const ordenadas = [...salida].sort((a, b) => a.en_s - b.en_s)
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].en_s < ordenadas[i - 1].en_s + ordenadas[i - 1].segundos - 0.001) errores.push(`encima: la toma que entra en ${ordenadas[i].en_s} s pisa a la que entra en ${ordenadas[i - 1].en_s} s`)
  }
  const c = cola === undefined ? 0 : Number(cola)
  if (!Number.isFinite(c) || c < 0 || c > MAX_COLA_S) errores.push(`\`cola_s\` de 0 a ${MAX_COLA_S}`)
  return { grabado: { encima: ordenadas, cola_s: Number.isFinite(c) && c > 0 && c <= MAX_COLA_S ? c : 0 }, errores }
}

/**
 * los argumentos de ffmpeg para unir · `conAudio[i]` dice si el clip i trae sonido (si no, se pone silencio de su largo).
 * Imagen: cada clip se corta a su plano, se lleva a ancho × alto (llena y recorta al centro), 30 cuadros, y se encadenan con corte limpio.
 * Sonido: cada plano (salvo el último) se toma con 0,4 s de cola y se funde con el siguiente: el total vuelve a ser la suma de los planos, en sincronía.
 */
export function argumentosDeUnir(entradas: string[], clips: ClipParaUnir[], conAudio: boolean[], ancho: number, alto: number, salida: string, mezcla?: PistasDeLaMezcla, grabado?: { g: Grabado; encima: string[] }, o: OpcionesDeUnir = {}): string[] {
  const n = clips.length
  const D = FUNDIDO_DE_AUDIO_S
  const linea = clips.reduce((s, c) => s + c.segundos, 0)
  const cola = grabado?.g.cola_s ?? 0
  const total = cola > 0 ? redondo3(linea + cola) : linea
  const args: string[] = ['-hide_banner', '-nostdin', '-y']
  // un corte del material grabado se lee desde su segundo y solo lo que dura (con la cola del fundido): ffmpeg pide ese rango al almacén
  for (const [i, e] of entradas.entries()) {
    const d = clips[i]?.desde
    if (d !== undefined) args.push('-ss', String(d), '-t', String(redondo3(i < n - 1 ? clips[i].segundos + D : clips[i].segundos)))
    // animatic · la imagen fija se repite a FPS cuadros por segundo durante su plano (sin bucle, ffmpeg la lee como un video de UN cuadro)
    else if (clips[i]?.imagen) args.push('-loop', '1', '-framerate', String(FPS), '-t', String(redondo3(i < n - 1 ? clips[i].segundos + D : clips[i].segundos)))
    args.push('-i', e)
  }
  const f: string[] = []
  let extra = n
  const fuenteDeAudio: string[] = []
  for (let i = 0; i < n; i++) {
    const largo = i < n - 1 ? clips[i].segundos + D : clips[i].segundos
    // 22-dic · tramo C · la voz limpia elegida: su rango (el mismo `desde`), en lugar del sonido de la toma
    const propio = clips[i].audio
    if (propio !== undefined && clips[i].desde !== undefined) { args.push('-ss', String(clips[i].desde), '-t', String(redondo3(largo)), '-i', propio); fuenteDeAudio.push(`[${extra++}:a]`) }
    else if (conAudio[i]) fuenteDeAudio.push(`[${i}:a]`)
    else { args.push('-f', 'lavfi', '-t', String(largo), '-i', 'anullsrc=r=48000:cl=stereo'); fuenteDeAudio.push(`[${extra++}:a]`) }
    f.push(imagenDelClip(i, clips[i].segundos, ancho, alto, o))
    f.push(audioDelClip(fuenteDeAudio[i], largo, i))
  }
  const vestir = !!grabado && (grabado.g.encima.length > 0 || cola > 0)
  f.push(`${Array.from({ length: n }, (_, i) => `[v${i}]`).join('')}concat=n=${n}:v=1:a=0${vestir ? '[base]' : '[v]'}`)
  if (vestir && grabado) extra = vestirLaLinea(args, f, extra, grabado, total, ancho, alto)
  let actual = '[a0]'
  for (let i = 1; i < n; i++) { f.push(`${actual}[a${i}]acrossfade=d=${D}:c1=tri:c2=tri[x${i}]`); actual = `[x${i}]` }
  if (mezcla && hayMezcla(mezcla.m)) actual = mezclar(args, f, actual, extra, total, mezcla)
  // con cola, el sonido de la línea se apaga donde termina la línea y la placa queda en silencio (o con la música, si hay mezcla)
  const fin = cola > 0 ? linea : total
  const apagado = Math.min(APAGADO_FINAL_S, fin / 2)
  f.push(`${actual}afade=t=out:st=${Math.max(0, +(fin - apagado).toFixed(3))}:d=${apagado},${cola > 0 ? 'apad,' : ''}${VOLUMEN},atrim=duration=${total}[a]`)
  args.push('-filter_complex', f.join(';'), '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', String(total), '-movflags', '+faststart', '-threads', '2', salida)
  // 21-dic · M6 · las dos pistas de medida, en la MISMA pasada (sin unir dos veces): los efectos con su ganancia y la voz
  if (mezcla?.medir && mezcla.m.efectos_medidos && mezcla.m.efectos.length) args.push('-map', '[fx_med]', '-c:a', 'pcm_s16le', '-ar', '48000', mezcla.medir.fx, '-map', '[ref_med]', '-c:a', 'pcm_s16le', '-ar', '48000', mezcla.medir.ref)
  return args
}

/** las pistas de la mezcla ya bajadas a disco (en el orden de la mezcla) · `medir`: dónde dejar las dos pistas de medida (M6) */
export interface PistasDeLaMezcla { m: Mezcla; voz: string[]; musica: string | null; efectos: string[]; medir?: { fx: string; ref: string } }

/** el sonido de un clip, llevado a 48 kHz estéreo y a su largo (el mismo en la unión y en la pasada de referencia) */
const audioDelClip = (fuente: string, largo: number, i: number) => `${fuente}aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration=${largo},asetpts=PTS-STARTPTS,apad,atrim=duration=${largo},asetpts=PTS-STARTPTS[a${i}]`

/**
 * 21-dic · M6 (CC3) · la pasada de REFERENCIA, solo sonido (sin imagen: rápida), ANTES de unir: deja `ref` (la voz: la pista de locución si hay;
 * si no, el sonido de los clips en la banda de la voz) y `lecho` (todo el sonido sin efectos ni compresor, para la sonoridad del video entero).
 * Los clips se encadenan igual que al unir (cada uno a su largo, fundidos), así que los segundos coinciden con los del video.
 */
export function argumentosDeLaReferencia(entradas: string[], clips: ClipParaUnir[], conAudio: boolean[], z: PistasDeLaMezcla, ref: string, lecho: string): string[] {
  const n = clips.length
  const D = FUNDIDO_DE_AUDIO_S
  const total = clips.reduce((s, c) => s + c.segundos, 0)
  const args: string[] = ['-hide_banner', '-nostdin', '-y']
  for (const [i, e] of entradas.entries()) {
    const d = clips[i]?.desde
    if (d !== undefined) args.push('-ss', String(d), '-t', String(redondo3(i < n - 1 ? clips[i].segundos + D : clips[i].segundos)))
    args.push('-i', e)
  }
  const f: string[] = []
  let k = n
  for (let i = 0; i < n; i++) {
    const largo = i < n - 1 ? clips[i].segundos + D : clips[i].segundos
    let fuente = `[${i}:a]`
    if (!conAudio[i]) { args.push('-f', 'lavfi', '-t', String(largo), '-i', 'anullsrc=r=48000:cl=stereo'); fuente = `[${k++}:a]` }
    f.push(audioDelClip(fuente, largo, i))
  }
  let actual = '[a0]'
  for (let i = 1; i < n; i++) { f.push(`${actual}[a${i}]acrossfade=d=${D}:c1=tri:c2=tri[x${i}]`); actual = `[x${i}]` }
  const lechos: string[] = []
  if (z.m.voz.length) {
    const tramos: string[] = []
    for (const [i, t] of z.m.voz.entries()) { args.push('-i', z.voz[i]); f.push(`[${k++}:a]${ubicar(t.en_s, total)}[vz${i}]`); tramos.push(`[vz${i}]`) }
    f.push(sumar(tramos, '[voz]'))
    f.push('[voz]asplit=2[ref][voz_l]')
    f.push(`${actual}anull[amb_l]`)
    lechos.push('[amb_l]', '[voz_l]')
  } else {
    f.push(`${actual}asplit=2[amb_r][amb_l]`)
    f.push(`[amb_r]${BANDA_DE_LA_VOZ}[ref]`)
    lechos.push('[amb_l]')
  }
  if (z.m.musica && z.musica) {
    args.push('-stream_loop', '-1', '-i', z.musica)
    f.push(`[${k++}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration=${total},asetpts=PTS-STARTPTS,volume=${z.m.musica.volumen_db}dB[mus_l]`)
    lechos.push('[mus_l]')
  }
  f.push(sumar(lechos, '[lecho]', `atrim=duration=${total}`))
  args.push('-filter_complex', f.join(';'), '-map', '[ref]', '-c:a', 'pcm_s16le', '-ar', '48000', ref, '-map', '[lecho]', '-c:a', 'pcm_s16le', '-ar', '48000', lecho)
  return args
}

/**
 * 13-dic · la línea vestida: la cola (el último cuadro quieto) y las tomas de apoyo encima, cada una en su segundo y SOLO mientras dura.
 * Agrega las entradas de las tomas a `args` (leídas por rango, sin sonido) y sus filtros a `f`; deja la imagen en `[v]`. Devuelve el próximo índice libre.
 */
function vestirLaLinea(args: string[], f: string[], primera: number, z: { g: Grabado; encima: string[] }, total: number, ancho: number, alto: number): number {
  let k = primera
  let actual = '[base]'
  // la cola: la línea sobre un fondo del largo total; al terminar la línea, `overlay` repite su último cuadro (tpad no alarga en el ffmpeg 4 de las pruebas)
  if (z.g.cola_s > 0) { f.push(`color=c=black:s=${ancho}x${alto}:r=${FPS}:d=${total},format=yuv420p[fondo]`, `[fondo][base]overlay=0:0:eof_action=repeat[conCola]`); actual = '[conCola]' }
  for (const [i, e] of z.g.encima.entries()) {
    args.push('-ss', String(e.desde), '-t', String(e.segundos), '-an', '-i', z.encima[i])
    f.push(`[${k++}:v]trim=duration=${e.segundos},setpts=PTS-STARTPTS+${e.en_s}/TB,scale=${ancho}:${alto}:force_original_aspect_ratio=increase,crop=${ancho}:${alto},setsar=1,fps=${FPS},format=yuv420p[en${i}]`)
    const fin = redondo3(e.en_s + e.segundos)
    f.push(`${actual}[en${i}]overlay=0:0:enable='between(t,${e.en_s},${fin})':eof_action=pass[ve${i}]`)
    actual = `[ve${i}]`
  }
  f.push(`${actual}null[v]`)
  return k
}

/** los argumentos para encuadrar una foto a ancho × alto (llena y recorta al centro) en un jpg de calidad alta */
/** a 48 kHz estéreo, desde el segundo `en_s` del video (con silencio antes), del largo del video · el retraso va por canal (`ms|ms`): `all=1` no existe en ffmpeg 4 */
const ubicar = (en_s: number, total: number): string => {
  const ms = Math.round(en_s * 1000)
  return `aformat=sample_rates=48000:channel_layouts=stereo,adelay=${ms}|${ms},apad,atrim=duration=${total},asetpts=PTS-STARTPTS`
}

/**
 * suma pistas del MISMO largo (todas van rellenas y recortadas al video) sin achicarlas: `amix` las divide por la cantidad y `volume` lo devuelve.
 * (`normalize=0` haría lo mismo, pero no existe en el ffmpeg 4 de las pruebas; el del contenedor es el 5 de Debian.) Una sola pista: pasa tal cual.
 */
const sumar = (entradas: string[], salida: string, despues = ''): string => {
  const cola = despues ? `,${despues}` : ''
  return entradas.length > 1 ? `${entradas.join('')}amix=inputs=${entradas.length}:duration=first,volume=${entradas.length}${cola}${salida}` : `${entradas[0]}anull${cola}${salida}`
}

/** las pistas 2–4 sobre el ambiente ya fundido (`ambiente`): agrega sus entradas a `args` y sus filtros a `f`; devuelve la etiqueta del sonido mezclado */
function mezclar(args: string[], f: string[], ambiente: string, primera: number, total: number, z: PistasDeLaMezcla): string {
  let k = primera
  const pistas: string[] = []
  // voz: los tramos juntos en una pista; si hay voz, es la llave que baja al ambiente, a la música y a los efectos
  // 13-dic · sin pista de voz pero con efectos, la llave de los efectos es el sonido de los clips en la banda de la voz (la voz viene ahí dentro)
  const hayEfectos = z.m.efectos.length > 0
  // 16-dic · con `efectos_sin_bajar`, los efectos no llevan llave: nada los baja · 21-dic · M6 · con `efectos_medidos`, tampoco (su nivel ya es medido)
  const efectosConLlave = hayEfectos && !z.m.efectos_sin_bajar && !z.m.efectos_medidos
  // 21-dic · M6 · las dos pistas de medida (la voz y los efectos), solo con `efectos_medidos` y cuando el unidor pide medir
  const medir = hayEfectos && !!z.m.efectos_medidos && !!z.medir
  let llaves: string[] = []
  let llaveDeLosEfectos = ''
  if (z.m.voz.length) {
    const tramos: string[] = []
    for (const [i, t] of z.m.voz.entries()) { args.push('-i', z.voz[i]); f.push(`[${k++}:a]${ubicar(t.en_s, total)}[vz${i}]`); tramos.push(`[vz${i}]`) }
    f.push(sumar(tramos, '[voz]'))
    const ramas = ['[voz_a]', '[llave_amb]', '[llave_mus]', ...(efectosConLlave ? ['[llave_fx]'] : []), ...(medir ? ['[ref_med]'] : [])]
    f.push(`[voz]asplit=${ramas.length}${ramas.join('')}`)
    llaves = ['[llave_amb]', '[llave_mus]']
    if (efectosConLlave) llaveDeLosEfectos = '[llave_fx]'
    f.push(`${ambiente}${llaves[0]}${BAJAR_POR_LA_VOZ}[amb]`)
  } else if (efectosConLlave || medir) {
    // sin pista de voz, la voz viene dentro de los clips: la llave de los efectos y la referencia de la medida son ese sonido en la banda de la voz
    const ramas = ['[amb]', ...(efectosConLlave ? ['[llave_clips]'] : []), ...(medir ? ['[ref_clips]'] : [])]
    f.push(`${ambiente}asplit=${ramas.length}${ramas.join('')}`)
    if (efectosConLlave) { f.push(`[llave_clips]${BANDA_DE_LA_VOZ}[llave_fx]`); llaveDeLosEfectos = '[llave_fx]' }
    if (medir) f.push(`[ref_clips]${BANDA_DE_LA_VOZ}[ref_med]`)
  } else f.push(`${ambiente}anull[amb]`)
  pistas.push('[amb]')
  if (z.m.voz.length) pistas.push('[voz_a]')
  if (z.m.musica && z.musica) {
    args.push('-stream_loop', '-1', '-i', z.musica)
    f.push(`[${k++}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration=${total},asetpts=PTS-STARTPTS,volume=${z.m.musica.volumen_db}dB[cama]`)
    if (llaves.length) f.push(`[cama]${llaves[1]}${BAJAR_POR_LA_VOZ}[mus]`)
    else f.push(`[cama]anull[mus]`)
    pistas.push('[mus]')
  } else if (llaves.length) f.push(`${llaves[1]}anullsink`) // la llave de la música sin música: se descarta
  if (z.m.efectos.length) {
    const fx: string[] = []
    for (const [i, e] of z.m.efectos.entries()) { args.push('-i', z.efectos[i]); f.push(`[${k++}:a]volume=${e.volumen_db}dB,${ubicar(e.en_s, total)}[fx${i}]`); fx.push(`[fx${i}]`) }
    f.push(sumar(fx, '[efectos_plenos]'))
    // los efectos nunca tapan la voz: mientras suena, bajan solos (y vuelven después) · 16-dic · salvo `efectos_sin_bajar`: se suben y no se bajan
    // 21-dic · M6 · medidos: cada uno ya entra con su ganancia medida; nada lo baja ni lo sube (gana sobre `efectos_sin_bajar`)
    if (z.m.efectos_medidos) f.push(medir ? '[efectos_plenos]asplit=2[efectos][fx_med]' : '[efectos_plenos]anull[efectos]')
    else if (z.m.efectos_sin_bajar) f.push(`[efectos_plenos]volume=${z.m.efectos_sin_bajar.refuerzo_db}dB[efectos]`)
    else f.push(`[efectos_plenos]${llaveDeLosEfectos}${BAJAR_POR_LA_VOZ}[efectos]`)
    pistas.push('[efectos]')
  }
  f.push(sumar(pistas, '[mezcla]', `atrim=duration=${total}`))
  return '[mezcla]'
}

export function argumentosDeEncuadrar(entrada: string, ancho: number, alto: number, salida: string): string[] {
  return ['-hide_banner', '-nostdin', '-y', '-i', entrada, '-frames:v', '1', '-vf', `scale=${ancho}:${alto}:force_original_aspect_ratio=increase,crop=${ancho}:${alto},setsar=1`, '-q:v', '2', salida]
}

// ───────────────────────── lo que toca disco y procesos

/** uno a la vez: el contenedor también corre agentes */
let cola: Promise<unknown> = Promise.resolve()
export function enFila<T>(trabajo: () => Promise<T>): Promise<T> {
  const p = cola.then(trabajo, trabajo)
  cola = p.catch(() => undefined)
  return p
}

export function ejecutar(bin: string, args: string[], segundos = SEGUNDOS_DE_FFMPEG): Promise<{ codigo: number | null; err: string; out: string }> {
  return new Promise((resolve) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let err = ''
    let out = ''
    p.stdout.on('data', (d) => { out = (out + d).slice(-4000) })
    p.stderr.on('data', (d) => { err = (err + d).slice(-4000) })
    const t = setTimeout(() => p.kill('SIGKILL'), segundos * 1000)
    p.on('error', (e) => { clearTimeout(t); resolve({ codigo: -1, err: String(e.message), out }) })
    p.on('close', (codigo) => { clearTimeout(t); resolve({ codigo, err, out }) })
  })
}

/** baja un archivo de nuestro almacén con tope de tamaño */
export async function bajar(url: string, f: typeof fetch = fetch): Promise<Buffer> {
  const r = await f(url, { redirect: 'error', signal: AbortSignal.timeout(60_000) })
  if (!r.ok) throw new Error(`no se pudo bajar (${r.status})`)
  const largo = Number(r.headers.get('content-length') ?? 0)
  if (largo > MAX_BYTES_POR_ARCHIVO) throw new Error(`el archivo pesa más de ${MAX_BYTES_POR_ARCHIVO / 1048576} MB`)
  const bytes = Buffer.from(await r.arrayBuffer())
  if (!bytes.length) throw new Error('archivo vacío')
  if (bytes.length > MAX_BYTES_POR_ARCHIVO) throw new Error(`el archivo pesa más de ${MAX_BYTES_POR_ARCHIVO / 1048576} MB`)
  return bytes
}

/**
 * 13-dic · antes de que ffmpeg lea un original por rango: la dirección responde sin redirigir (ffmpeg seguiría una redirección a otro anfitrión)
 * y el almacén acepta pedidos por rango (si no, ffmpeg bajaría el archivo entero para buscar el segundo).
 */
export async function comprobarLecturaPorRango(url: string, f: typeof fetch = fetch): Promise<void> {
  const r = await f(url, { method: 'GET', headers: { Range: 'bytes=0-0' }, redirect: 'error', signal: AbortSignal.timeout(30_000) })
  try { await r.body?.cancel() } catch { /* nada que cerrar */ }
  if (r.status !== 206) throw new Error(`el original no se puede leer por rango (${r.status})`)
}

/** el ejecutable de ffmpeg: el del sistema (el contenedor lo trae) salvo que `FFMPEG_BIN` diga otro */
export const binarioDeFfmpeg = (env: NodeJS.ProcessEnv = process.env): string => (env.FFMPEG_BIN ?? '').trim() || 'ffmpeg'

/** lo que ffmpeg dice de un archivo (sin ffprobe: basta el mismo ffmpeg) · ¿trae sonido?, medidas del video, duración */
export function leerInforme(stderr: string): { audio: boolean; ancho: number | null; alto: number | null; segundos: number | null } {
  const audio = /Stream #\d+:\d+[^\n]*: Audio:/.test(stderr)
  const v = /Stream #\d+:\d+[^\n]*: Video:[^\n]*?\b(\d{2,5})x(\d{2,5})\b/.exec(stderr)
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr)
  return { audio, ancho: v ? Number(v[1]) : null, alto: v ? Number(v[2]) : null, segundos: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null }
}

/** ¿el clip trae sonido? (`ffmpeg -i` sin salida termina con error, pero describe las pistas) */
async function informeDe(ruta: string, correr: typeof ejecutar = ejecutar): Promise<ReturnType<typeof leerInforme>> {
  const r = await correr(binarioDeFfmpeg(), ['-hide_banner', '-nostdin', '-i', ruta], 30)
  return leerInforme(r.err)
}

/**
 * 29-dic · M6 A (🟡 CC6 09:07Z) · en «solo sonido» la salida dura lo que dura el VIDEO, medido: quien pide puede no saber el largo exacto (la placa final
 * del grabado se suma después de la línea) y un `-t` más corto la cortaría. Sin medida, lo pedido.
 */
export const largoDeSoloSonido = (medido: number | null, pedido: number): number => (medido !== null && Number.isFinite(medido) && medido > 0 ? redondo3(medido) : pedido)

/** una carpeta temporal que se borra al terminar (también la usa la limpieza de voz) */
export async function enCarpeta<T>(trabajo: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), 'unir-'))
  try { return await trabajo(dir) } finally { await rm(dir, { recursive: true, force: true }) }
}

/** baja cada pista de la mezcla con `guardar(url, nombre)` y devuelve sus archivos EN EL MISMO ORDEN que la mezcla (el tramo i de voz ↔ su archivo i) */
export async function bajarPistas(mezcla: Mezcla, guardar: (url: string, nombre: string) => Promise<string>): Promise<PistasDeLaMezcla> {
  return {
    m: mezcla,
    voz: await Promise.all(mezcla.voz.map((t, i) => guardar(t.url, `voz${i}`))),
    musica: mezcla.musica ? await guardar(mezcla.musica.url, 'musica') : null,
    efectos: await Promise.all(mezcla.efectos.map((e, i) => guardar(e.url, `fx${i}`))),
  }
}

export type RespuestaDeUnir =
  | { codigo: 200; bytes: Buffer; cabeceras: Record<string, string> }
  | { codigo: 400; json: Record<string, unknown> }

/** lo que hace la ruta POST /video/unir (la llave la mira la ruta): valida, une (con la mezcla, si vino) y arma la respuesta.
 *  Si el unidor falla, el error SUBE: la ruta responde el 502 (con su recorte de siempre del detalle). */
export async function atenderUnir(cuerpo: unknown, anfitrion: string | null, hacer: typeof unir = unir): Promise<RespuestaDeUnir> {
  const v = validarUnir((cuerpo && typeof cuerpo === 'object' ? cuerpo : {}) as Record<string, unknown>, anfitrion)
  if (!v.ok) return { codigo: 400, json: { error: 'pedido_invalido', errores: v.errores } }
  let medida: MedidaDelSonido | null = null
  const bytes = await hacer(v.clips, v.ancho, v.alto, fetch, v.mezcla, v.grabado, v.opciones, undefined, (m) => { medida = m })
  const linea = v.clips.reduce((s, c) => s + c.segundos, 0)
  // 21-dic · M6 · la medida del sonido viaja en una cabecera (JSON codificado): el cuerpo sigue siendo el mp4
  const conMedida: Record<string, string> = medida ? { [CABECERA_DE_LA_MEDIDA]: encodeURIComponent(JSON.stringify(medida)) } : {}
  return { codigo: 200, bytes, cabeceras: { 'Content-Type': 'video/mp4', 'X-Ancho': String(v.ancho), 'X-Alto': String(v.alto), 'X-Segundos': String(v.grabado.cola_s > 0 ? redondo3(linea + v.grabado.cola_s) : linea), ...conMedida } }
}

/** 21-dic · M6 · la cabecera de la respuesta con la medida del sonido (solo con `efectos_medidos`) */
export const CABECERA_DE_LA_MEDIDA = 'X-Medida-Del-Sonido'

export async function unir(clips: ClipParaUnir[], ancho: number, alto: number, f: typeof fetch = fetch, mezcla: Mezcla = SIN_MEZCLA, grabado: Grabado = SIN_GRABADO, o: OpcionesDeUnir = {},
  /** el que corre ffmpeg (las pruebas sin ffmpeg pasan uno falso para ver la llamada; mismo patrón que #1424) */ correr: typeof ejecutar = ejecutar, /** M6 · recibe la medida del sonido */ alMedir?: (m: MedidaDelSonido) => void): Promise<Buffer> {
  return enFila(() => enCarpeta(async (dir) => {
    const entradas: string[] = []
    for (const [i, c] of clips.entries()) {
      // un corte del material grabado no se baja: ffmpeg lee su rango del almacén (antes se confirma que la dirección no redirige a otro lado)
      if (c.desde !== undefined) { await comprobarLecturaPorRango(c.url, f); entradas.push(c.url); continue }
      // animatic · una imagen fija se guarda con el mismo nombre: ffmpeg la reconoce por su contenido (medido con png y jpg en la unión real)
      const ruta = join(dir, `c${i}.mp4`); await writeFile(ruta, await bajar(c.url, f)); entradas.push(ruta)
    }
    for (const e of grabado.encima) await comprobarLecturaPorRango(e.url, f)
    // 22-dic · tramo C · la voz limpia elegida también se lee por rango (antes se confirma que no redirige)
    for (const c of clips) if (c.audio !== undefined) await comprobarLecturaPorRango(c.audio, f)
    const informes: Array<ReturnType<typeof leerInforme>> = []
    for (const e of entradas) informes.push(await informeDe(e, correr))
    const conAudio = informes.map((x) => x.audio)
    const guardar = async (url: string, nombre: string): Promise<string> => { const ruta = join(dir, nombre); await writeFile(ruta, await bajar(url, f)); return ruta }
    let pistas = hayMezcla(mezcla) ? await bajarPistas(mezcla, guardar) : undefined
    // 21-dic · M6 · efectos medidos: la pasada de referencia (solo sonido) y la ganancia de cada efecto ANTES de unir
    const em = pistas && mezcla.efectos_medidos && mezcla.efectos.length ? mezcla.efectos_medidos : null
    let nivel: Awaited<ReturnType<typeof nivelarLosEfectos>> | null = null
    if (pistas && em) {
      const ref = join(dir, 'ref.wav'); const lecho = join(dir, 'lecho.wav')
      const ra = await ejecutar(binarioDeFfmpeg(), argumentosDeLaReferencia(entradas, clips, conAudio, pistas, ref, lecho))
      nivel = await nivelarLosEfectos({ bin: binarioDeFfmpeg(), tomas: pistas.efectos, efectos: mezcla.efectos, abajo_db: em.abajo_db, ref: ra.codigo === 0 ? ref : null, lecho: ra.codigo === 0 ? lecho : null, ...(ra.codigo === 0 ? {} : { causa: `la pasada de referencia falló (${ra.codigo})` }) })
      const niveles = nivel.niveles
      pistas = { ...pistas, m: { ...mezcla, efectos: mezcla.efectos.map((e, i) => ({ ...e, volumen_db: niveles[i].ganancia_db })) }, medir: { fx: join(dir, 'fx-med.wav'), ref: join(dir, 'ref-med.wav') } }
    }
    const salida = join(dir, 'unido.mp4')
    const vestido = grabado.encima.length > 0 || grabado.cola_s > 0 ? { g: grabado, encima: grabado.encima.map((e) => e.url) } : undefined
    // 29-dic · M6 A · solo sonido: la imagen del video terminado se copia; solo se ponen los efectos
    const solo = o.solo_sonido ?? null
    const args = solo && pistas ? argumentosDeSoloSonido(entradas[0], largoDeSoloSonido(informes[0].segundos, clips[0].segundos), conAudio[0], salida, pistas, solo) : argumentosDeUnir(entradas, clips, conAudio, ancho, alto, salida, pistas, vestido, o)
    const r = await correr(binarioDeFfmpeg(), args)
    if (r.codigo !== 0) throw new Error(`ffmpeg no pudo unir (${r.codigo}): ${r.err.slice(-600)}`)
    // 21-dic · M6 · medido en cada pieza: cada efecto, en su ventana, contra la voz de la misma pasada
    if (em && nivel && pistas?.medir && alMedir) alMedir(await verificarLaMedida({ bin: binarioDeFfmpeg(), fx: pistas.medir.fx, ref: pistas.medir.ref, niveles: nivel.niveles, video_lufs: nivel.video_lufs, abajo_db: em.abajo_db }))
    return readFile(salida)
  }))
}

export async function encuadrar(url: string, ancho: number, alto: number, f: typeof fetch = fetch): Promise<Buffer> {
  return enFila(() => enCarpeta(async (dir) => {
    const entrada = join(dir, 'foto')
    await writeFile(entrada, await bajar(url, f))
    const salida = join(dir, 'encuadrada.jpg')
    const r = await ejecutar(binarioDeFfmpeg(), argumentosDeEncuadrar(entrada, ancho, alto, salida), 60)
    if (r.codigo !== 0) throw new Error(`ffmpeg no pudo encuadrar (${r.codigo}): ${r.err.slice(-600)}`)
    return readFile(salida)
  }))
}

/** el anfitrión de nuestro almacén, de SUPABASE_URL o, si falta, de NEXT_PUBLIC_SUPABASE_URL (el nombre que tiene el servicio de Railway, como lee `supabase.ts`) */
export function anfitrionDelAlmacen(env: NodeJS.ProcessEnv = process.env): string | null {
  try { return new URL(String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '')).hostname || null } catch { return null }
}
