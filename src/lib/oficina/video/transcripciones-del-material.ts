/**
 * EL PASO `leer_transcripciones` DE `video_grabado` · Sprint 4 (CC3 · acordado con CC1 y CC2 el 13-dic). Código, US$ 0.
 * Cada clip se transcribe UNA vez, fuera del encargo (el oído de E2), y queda en el `cerebro` como `derivado_de_clip` tipo
 * `transcripcion` (`transcripcion.v1`, ver `transcripcion-de-clips.ts`). Aquí solo se LEE lo vigente, con el lector único
 * `derivados.leer` de CC2, y se arma el artefacto `transcripciones` que lee el montajista:
 *  · una transcripción vale si es `transcripcion.v1`, es de ESE clip y de ESA versión del original (la huella coincide);
 *  · el clip que no tiene una válida va a `sin_transcribir` con el motivo: el montajista lo recibe «sin transcripción» y no inventa lo que dice.
 * Un clip SIN VOZ sí tiene transcripción válida (listas vacías): no es lo mismo que «sin transcribir».
 * Puro: sin red ni base (el lector se inyecta). Nunca inventa una transcripción. Mismo molde que `descripciones-del-material.ts` (CC2).
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { ResultadoDePaso } from '../motor'
import { VERSION_DE_LA_TRANSCRIPCION, type TramoConTexto, type TranscripcionV1 } from './transcripcion-de-clips'
import { ARTEFACTO_MATERIAL, type ClipDelMaterial } from './descripciones-del-material'

/** la función de código del paso `transcripciones` de `video_grabado` */
export const FUNCION_LEER_TRANSCRIPCIONES = 'leer_transcripciones'
export const ARTEFACTO_TRANSCRIPCIONES = 'transcripciones'

/** una transcripción tal como la guarda el cerebro (o la copia local): el JSON ENTERO en el texto */
export interface TranscripcionGuardada { video_id: string; texto: string }
export type MotivoSinTranscribir = 'no_hay' | 'ilegible' | 'otra_version' | 'otro_clip' | 'sin_lector' | 'sin_huella'
export interface ArtefactoTranscripciones {
  por_clip: Record<string, TranscripcionV1>
  sin_transcribir: Array<{ video_id: string; nombre: string; motivo: MotivoSinTranscribir }>
}

const esTramo = (t: unknown): t is TramoConTexto => {
  const x = t as Partial<TramoConTexto> | null
  return !!x && typeof x === 'object' && typeof x.texto === 'string' && Number.isFinite(x.desde) && Number.isFinite(x.hasta)
}

/** el texto guardado → la transcripción, solo si es `transcripcion.v1` con lo mínimo y tramos bien formados (si no, null: no se adivina) */
export function leerTranscripcionGuardada(texto: string): TranscripcionV1 | null {
  let v: unknown
  try { v = JSON.parse(texto) } catch { return null }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const t = v as Partial<TranscripcionV1>
  if (t.version !== VERSION_DE_LA_TRANSCRIPCION || typeof t.video_id !== 'string' || typeof t.huella_del_original !== 'string') return null
  if (typeof t.duracion_s !== 'number' || typeof t.tiene_audio !== 'boolean') return null
  if (!Array.isArray(t.transcripcion) || !t.transcripcion.every(esTramo)) return null
  if (!Array.isArray(t.palabras) || !t.palabras.every(esTramo)) return null
  return t as TranscripcionV1
}

/**
 * el artefacto `transcripciones`: por cada clip del material, su transcripción vigente o el motivo de que no la haya.
 * Si hay varias guardadas para un clip, vale la que coincide con la huella del original (las viejas son de otra versión).
 */
export function armarTranscripciones(clips: ClipDelMaterial[], guardadas: TranscripcionGuardada[]): ArtefactoTranscripciones {
  const por_clip: Record<string, TranscripcionV1> = {}
  const sin_transcribir: ArtefactoTranscripciones['sin_transcribir'] = []
  for (const c of clips) {
    const suyas = guardadas.filter((g) => g.video_id === c.video_id)
    const sin = (motivo: MotivoSinTranscribir) => sin_transcribir.push({ video_id: c.video_id, nombre: c.nombre, motivo })
    if (!suyas.length) { sin('no_hay'); continue }
    const leidas = suyas.map((g) => leerTranscripcionGuardada(g.texto)).filter((t): t is TranscripcionV1 => t !== null)
    if (!leidas.length) { sin('ilegible'); continue }
    const delClip = leidas.filter((t) => t.video_id === c.video_id)
    if (!delClip.length) { sin('otro_clip'); continue }
    const vigente = delClip.find((t) => t.huella_del_original.toLowerCase() === c.huella_del_original.toLowerCase())
    if (!vigente) { sin('otra_version'); continue }
    por_clip[c.video_id] = vigente
  }
  return { por_clip, sin_transcribir }
}

const MOTIVO_LEGIBLE: Record<MotivoSinTranscribir, string> = {
  no_hay: 'todavía no se transcribió',
  ilegible: 'su transcripción guardada no se puede leer',
  otra_version: 'su transcripción es de otra versión del clip',
  otro_clip: 'su transcripción guardada es de otro clip',
  sin_lector: 'no se pudieron leer las transcripciones',
  sin_huella: 'el material no trae la huella del original (sha256): no se puede saber de qué versión es',
}

/** los clips de `material_grabado` con lo mínimo para buscar su transcripción (sin video_id no entran; sin huella válida, quedan sin transcribir) */
function clipsDelMaterial(v: unknown): Array<ClipDelMaterial & { valido: boolean }> {
  const clips = Array.isArray((v as { clips?: unknown } | undefined)?.clips) ? ((v as { clips: unknown[] }).clips) : []
  return clips.filter((c): c is Record<string, unknown> => !!c && typeof c === 'object').map((c) => {
    const video_id = typeof c.video_id === 'string' ? c.video_id : ''
    const huella_del_original = typeof c.huella_del_original === 'string' ? c.huella_del_original : ''
    return { video_id, nombre: typeof c.nombre === 'string' ? c.nombre : video_id, huella_del_original, valido: !!video_id && /^[0-9a-f]{64}$/i.test(huella_del_original) }
  }).filter((c) => c.video_id)
}

/**
 * EL PASO `leer_transcripciones` · lee las transcripciones vigentes de los clips del material y deja el artefacto `transcripciones`.
 * US$ 0, también en ensayo (solo lee). Nunca frena el encargo: los clips sin transcripción salen nombrados, con una ficha de sugerencia.
 */
export async function pasoLeerTranscripciones(P: Pick<Puertos, 'derivados'>, enc: Pick<Encargo, 'client_id' | 'estado_del_motor'>): Promise<{ res: ResultadoDePaso }> {
  const e = enc.estado_del_motor
  const clips = clipsDelMaterial(datos(e, ARTEFACTO_MATERIAL))
  const buscables = clips.filter((c) => c.valido)
  let guardadas: TranscripcionGuardada[] = []
  let sinLector: string | null = null
  if (buscables.length) {
    if (!P.derivados) sinLector = 'el lector de lo derivado de los clips no está conectado en este entorno'
    else {
      const r = await P.derivados.leer({ client_id: enc.client_id, video_ids: buscables.map((c) => c.video_id), tipo: 'transcripcion' }).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }))
      if (r.ok) guardadas = r.derivados
      else sinLector = r.error
    }
  }
  const armado: ArtefactoTranscripciones = sinLector
    ? { por_clip: {}, sin_transcribir: buscables.map((c) => ({ video_id: c.video_id, nombre: c.nombre, motivo: 'sin_lector' as const })) }
    : armarTranscripciones(buscables, guardadas)
  // un clip sin huella válida no se puede buscar: queda sin transcribir (nunca se le atribuye la transcripción de otro)
  for (const c of clips.filter((x) => !x.valido)) armado.sin_transcribir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'sin_huella' })
  const n = armado.sin_transcribir.length
  const fichas = n
    ? [fichaNueva(`clips-sin-transcribir-${e.pasos_ejecutados}`, 'chequeo', ARTEFACTO_TRANSCRIPCIONES, 'sugerencia',
      `${n === 1 ? 'un clip sale' : `${n} clips salen`} sin transcripción de lo que se dice: ${armado.sin_transcribir.map((s) => `${s.nombre} (${MOTIVO_LEGIBLE[s.motivo]})`).join('; ')}${sinLector ? ` · ${sinLector}` : ''}`,
      'las transcripciones de los clips', 'transcribirlos con el oído (una vez por clip) y volver a correr este paso')]
    : []
  return { res: { costo_usd: 0, artefacto: armado as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: ARTEFACTO_TRANSCRIPCIONES }, ...(fichas.length ? { fichas } : {}) } }
}

/** lo que el montajista recibe de cada clip (los campos acordados de `transcripcion.v1`); sin transcripción = listas vacías, nunca inventadas */
export function transcripcionParaElMontajista(a: ArtefactoTranscripciones, video_id: string): { transcripcion: TramoConTexto[]; palabras: TramoConTexto[]; texto_oido: string | null; inicio_de_voz: number | null; duracion_s?: number; tiene_audio?: boolean } {
  const t = a.por_clip[video_id]
  if (!t) return { transcripcion: [], palabras: [], texto_oido: null, inicio_de_voz: null }
  return { transcripcion: t.transcripcion, palabras: t.palabras, texto_oido: t.texto_oido, inicio_de_voz: t.inicio_de_voz, duracion_s: t.duracion_s, tiene_audio: t.tiene_audio }
}
