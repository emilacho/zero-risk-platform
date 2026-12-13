/**
 * EL PASO `describir_clips` DE `video_grabado` · Sprint 4 (CC2 · acordado con CC1 13-dic 09:47Z/09:48Z). Código, US$ 0.
 * Cada clip se describe UNA vez, fuera del encargo (flujo «Estudio · describir clips», un turno por clip) y queda en el `cerebro` como
 * `derivado_de_clip` tipo `descripcion`. Aquí solo se LEE lo vigente y se arma el artefacto `descripciones` que lee el montajista:
 *  · una descripción vale si es `descripcion.v1`, es de ESE clip y de ESA versión del original (la huella coincide);
 *  · el clip que no tiene una válida va a `sin_describir` con el motivo: el montajista lo recibe como «sin descripción» y no lo usa a ciegas.
 * Puro: sin red ni base (quien lee del cerebro o de las copias locales se inyecta). Nunca inventa una descripción.
 */
import { VERSION_DESCRIPCION, type DescripcionV1 } from './descripcion-de-clip'

export const PASO_DESCRIBIR_CLIPS = 'describir_clips'
export const ARTEFACTO_DESCRIPCIONES = 'descripciones'

/** lo que `leer_material` sabe de cada clip */
export interface ClipDelMaterial { video_id: string; nombre: string; huella_del_original: string }
/** una descripción tal como la guarda el cerebro (o la copia local): el texto ENTERO */
export interface DescripcionGuardada { video_id: string; texto: string }

export type MotivoSinDescribir = 'no_hay' | 'ilegible' | 'otra_version' | 'otro_clip'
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

/** lo que el montajista recibe de cada clip (los campos de CC2 en `MaterialDelClip`); sin descripción = tramos vacíos, nunca inventados */
export function paraElMontajista(a: ArtefactoDescripciones, video_id: string): { descripcion: Array<{ desde: number; hasta: number; texto: string }>; resumen?: string; etiquetas?: string[]; calidad?: Array<{ desde: number; hasta: number; nota: string }> } {
  const d = a.por_clip[video_id]
  if (!d) return { descripcion: [] }
  return { descripcion: d.descripcion, resumen: d.resumen, etiquetas: d.etiquetas, calidad: d.calidad }
}
