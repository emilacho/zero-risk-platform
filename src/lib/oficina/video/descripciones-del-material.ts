/**
 * EL PASO `describir_clips` DE `video_grabado` · Sprint 4 (CC2 · acordado con CC1 13-dic 09:47Z/09:48Z). Código, US$ 0.
 * Cada clip se describe UNA vez, fuera del encargo (flujo «Estudio · describir clips», un turno por clip) y queda en el `cerebro` como
 * `derivado_de_clip` tipo `descripcion`. Aquí solo se LEE lo vigente y se arma el artefacto `descripciones` que lee el montajista:
 *  · una descripción vale si es `descripcion.v1`, es de ESE clip y de ESA versión del original (la huella coincide);
 *  · el clip que no tiene una válida va a `sin_describir` con el motivo: el montajista lo recibe como «sin descripción» y no lo usa a ciegas.
 * Puro: sin red ni base (quien lee del cerebro o de las copias locales se inyecta). Nunca inventa una descripción.
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { ResultadoDePaso } from '../motor'
import { VERSION_DESCRIPCION, type DescripcionV1 } from './descripcion-de-clip'

/** la función de código del paso `descripciones` de `video_grabado` */
export const FUNCION_DESCRIBIR_CLIPS = 'describir_clips'
export const ARTEFACTO_DESCRIPCIONES = 'descripciones'
/** el artefacto que arma `leer_material` (CC1): `clips[]` con `{ video_id, nombre, url, duracion_s, tiene_audio, huella_del_original }` */
export const ARTEFACTO_MATERIAL = 'material_grabado'

/** lo que `leer_material` sabe de cada clip */
export interface ClipDelMaterial { video_id: string; nombre: string; huella_del_original: string }
/** una descripción tal como la guarda el cerebro (o la copia local): el texto ENTERO */
export interface DescripcionGuardada { video_id: string; texto: string }

export type MotivoSinDescribir = 'no_hay' | 'ilegible' | 'otra_version' | 'otro_clip' | 'sin_lector' | 'sin_huella'
export interface ArtefactoDescripciones {
  por_clip: Record<string, DescripcionV1>
  sin_describir: Array<{ video_id: string; nombre: string; motivo: MotivoSinDescribir }>
}

/** el texto guardado → la descripción, solo si es `descripcion.v1` con lo mínimo (si no, null: no se adivina) */
export function leerGuardada(texto: string): DescripcionV1 | null {
  let v: unknown
  try { v = JSON.parse(texto) } catch { return null }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const d = v as Partial<DescripcionV1>
  if (d.version !== VERSION_DESCRIPCION || typeof d.video_id !== 'string' || typeof d.huella_del_original !== 'string') return null
  if (!Array.isArray(d.descripcion) || typeof d.duracion_s !== 'number') return null
  return d as DescripcionV1
}

/**
 * el artefacto `descripciones`: por cada clip del material, su descripción vigente o el motivo de que no la haya.
 * Si hay varias guardadas para un clip, vale la que coincide con la huella del original (las viejas son de otra versión).
 */
export function armarDescripciones(clips: ClipDelMaterial[], guardadas: DescripcionGuardada[]): ArtefactoDescripciones {
  const por_clip: Record<string, DescripcionV1> = {}
  const sin_describir: ArtefactoDescripciones['sin_describir'] = []
  for (const c of clips) {
    const suyas = guardadas.filter((g) => g.video_id === c.video_id)
    if (!suyas.length) { sin_describir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'no_hay' }); continue }
    const leidas = suyas.map((g) => leerGuardada(g.texto)).filter((d): d is DescripcionV1 => d !== null)
    if (!leidas.length) { sin_describir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'ilegible' }); continue }
    const delClip = leidas.filter((d) => d.video_id === c.video_id)
    if (!delClip.length) { sin_describir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'otro_clip' }); continue }
    const vigente = delClip.find((d) => d.huella_del_original.toLowerCase() === c.huella_del_original.toLowerCase())
    if (!vigente) { sin_describir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'otra_version' }); continue }
    por_clip[c.video_id] = vigente
  }
  return { por_clip, sin_describir }
}

const MOTIVO_LEGIBLE: Record<MotivoSinDescribir, string> = {
  no_hay: 'todavía no se describió',
  ilegible: 'su descripción guardada no se puede leer',
  otra_version: 'su descripción es de otra versión del clip',
  otro_clip: 'su descripción guardada es de otro clip',
  sin_lector: 'no se pudieron leer las descripciones',
  sin_huella: 'el material no trae la huella del original (sha256): no se puede saber de qué versión es',
}

/** los clips de `material_grabado` con lo mínimo para buscar su descripción (sin video_id o sin huella no se puede: quedan fuera de la búsqueda, y sin describir) */
function clipsDelMaterial(v: unknown): Array<ClipDelMaterial & { valido: boolean }> {
  const clips = Array.isArray((v as { clips?: unknown } | undefined)?.clips) ? ((v as { clips: unknown[] }).clips) : []
  return clips.filter((c): c is Record<string, unknown> => !!c && typeof c === 'object').map((c) => {
    const video_id = typeof c.video_id === 'string' ? c.video_id : ''
    const huella_del_original = typeof c.huella_del_original === 'string' ? c.huella_del_original : ''
    return { video_id, nombre: typeof c.nombre === 'string' ? c.nombre : video_id, huella_del_original, valido: !!video_id && /^[0-9a-f]{64}$/i.test(huella_del_original) }
  }).filter((c) => c.video_id)
}

/**
 * EL PASO `describir_clips` · lee las descripciones vigentes de los clips del material y deja el artefacto `descripciones`.
 * US$ 0, también en ensayo (solo lee). Nunca frena el encargo: los clips sin descripción salen nombrados, con una ficha de sugerencia.
 */
export async function pasoDescribirClips(P: Pick<Puertos, 'derivados'>, enc: Pick<Encargo, 'client_id' | 'estado_del_motor'>): Promise<{ res: ResultadoDePaso }> {
  const e = enc.estado_del_motor
  const clips = clipsDelMaterial(datos(e, ARTEFACTO_MATERIAL))
  const buscables = clips.filter((c) => c.valido)
  let guardadas: DescripcionGuardada[] = []
  let sinLector: string | null = null
  if (buscables.length) {
    if (!P.derivados) sinLector = 'el lector de lo derivado de los clips no está conectado en este entorno'
    else {
      const r = await P.derivados.leer({ client_id: enc.client_id, video_ids: buscables.map((c) => c.video_id), tipo: 'descripcion' }).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : String(err) }))
      if (r.ok) guardadas = r.derivados
      else sinLector = r.error
    }
  }
  const armado = sinLector
    ? { por_clip: {}, sin_describir: buscables.map((c) => ({ video_id: c.video_id, nombre: c.nombre, motivo: 'sin_lector' as const })) }
    : armarDescripciones(buscables, guardadas)
  // un clip sin video_id válido o sin huella no se puede buscar: queda sin describir (nunca se le atribuye la descripción de otro)
  for (const c of clips.filter((x) => !x.valido)) armado.sin_describir.push({ video_id: c.video_id, nombre: c.nombre, motivo: 'sin_huella' })
  const n = armado.sin_describir.length
  const fichas = n
    ? [fichaNueva(`clips-sin-describir-${e.pasos_ejecutados}`, 'chequeo', ARTEFACTO_DESCRIPCIONES, 'sugerencia',
      `${n === 1 ? 'un clip sale' : `${n} clips salen`} sin descripción de lo que se ve: ${armado.sin_describir.map((s) => `${s.nombre} (${MOTIVO_LEGIBLE[s.motivo]})`).join('; ')}${sinLector ? ` · ${sinLector}` : ''}`,
      'las descripciones de los clips', 'describirlos con el flujo «Estudio · describir clips» (una vez por clip) y volver a correr este paso')]
    : []
  return { res: { costo_usd: 0, artefacto: armado as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: ARTEFACTO_DESCRIPCIONES }, ...(fichas.length ? { fichas } : {}) } }
}

/** lo que el montajista recibe de cada clip (los campos de CC2 en `MaterialDelClip`); sin descripción = tramos vacíos, nunca inventados */
export function paraElMontajista(a: ArtefactoDescripciones, video_id: string): { descripcion: Array<{ desde: number; hasta: number; texto: string }>; resumen?: string; etiquetas?: string[]; calidad?: Array<{ desde: number; hasta: number; nota: string }> } {
  const d = a.por_clip[video_id]
  if (!d) return { descripcion: [] }
  return { descripcion: d.descripcion, resumen: d.resumen, etiquetas: d.etiquetas, calidad: d.calidad }
}
