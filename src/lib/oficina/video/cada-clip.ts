/**
 * REVISIÓN DE CADA CLIP APENAS SALE · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5.
 * Decisión de Emilio (20:26Z, `DOCUMENTO-MAESTRO-PASO3-HUECOS` punto 8): «la mirada del video (`marketing_video_optimization_specialist`) revisa cada clip apenas sale,
 * contra su imagen del storyboard y sus referencias → pasa / se vuelve a generar (con tope de intentos) / revisión humana. Pocos cuadros, centavos por clip.»
 * M9 (21:29Z): «la revisión de cada clip usa estas medidas y SÍ repite lo que falla (no solo avisa)».
 * Respuestas de Lenovo (22:05Z, provisionales, `raw/refs/DECISIONES-NOCHE-LENOVO-2026-12-21.md`): revisa la MIRADA (los efectos siguen con el director) · apenas llega
 * el lote, antes de unir · tope 1 repetición por clip · sin parada nueva: la pieza llega a la bandeja bloqueada con la ficha del clip · referencias: la lámina
 * (y, cuando CC1/CC2 los entreguen, la lámina del kit M2 y el video de referencia M1).
 * Los veredictos usan los nombres de la sección 11 del documento maestro (CC1, `produccion.revision_por_clip`): `pasa` / `volver_a_generar` / `revision_humana`.
 *
 * Parte 1 · las medidas de M9 por clip: `cuadros_de_los_clips` las sacaba con ffmpeg y las TIRABA; con la llave se guardan como DATO para quien revise.
 * Partes 2-4 · aquí, lo puro que sirve sea cual sea el cableado (una llamada por ronda o una por clip, pregunta abierta a Lenovo 22:08Z): el pedido, la lectura y las fichas.
 * JUZGA EL AGENTE, NO EL CÓDIGO: el código no mira píxeles ni convierte medidas en veredicto. Solo cuenta intentos y decide QUÉ clips se vuelven a generar
 * (los marcados con motivo, en la primera ronda) y cuáles quedan para revisión humana. Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro.
 * APAGADO por plantilla (`limites.video.revision_de_cada_clip`): apagado, nada cambia.
 */
import { MAX_IMAGENES } from '../../imagenes-del-pedido'
import type { Plantilla } from '../tipos'
import type { Plano } from './guion'
import { medidasLegibles, type MedidasDelVideo } from './medidas'
import type { ParteDelPlano } from './mirada'

export const revisionDeCadaClipEncendida = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { revision_de_cada_clip?: unknown }).revision_de_cada_clip === true

/** las medidas de un clip, legibles para el pedido de quien revise (vacío si no hay) */
export function medidasDelClipLegibles(n: number, m: MedidasDelVideo | null | undefined): string {
  const t = medidasLegibles(m)
  return t ? `Lo que midió ffmpeg en el clip ${n}:\n${t}` : ''
}

export const ESQUEMA_REVISION_DE_CLIPS = 'revision_clips.v1'
/** el tope de repeticiones por clip (respuesta 3 de Lenovo, 22:05Z: el vigente, 1). Cada repetición es un clip pagado */
export const TOPE_DE_REPETICIONES_POR_CLIP = 1
export const VEREDICTOS_DEL_CLIP = ['pasa', 'volver_a_generar', 'revision_humana'] as const
export type VeredictoDelClip = (typeof VEREDICTOS_DEL_CLIP)[number]

/** un clip para revisar: sus cuadros, su lámina (la imagen del storyboard) y sus medidas */
export interface ClipParaRevisar {
  n: number
  cuadros: Array<{ parte: ParteDelPlano; segundo: number; url: string }>
  lamina: string | null
  medidas?: MedidasDelVideo | null
}

/** lo que se guarda por clip (la forma de `produccion.revision_por_clip` de la sección 11): el veredicto, en qué intento y por qué */
export interface RevisionDelClip { clip: number; veredicto: VeredictoDelClip; intento: number; motivo: string }

/** el resultado de una ronda: lo que vio el agente por clip y lo que el código decide hacer con eso */
export interface RondaDeRevision {
  intento: number
  por_clip: RevisionDelClip[]
  /** los clips que se vuelven a generar (solo en el intento 0, solo con motivo) */
  volver_a_generar: number[]
  /** los clips que quedan para una persona (el agente lo pidió, se agotó el tope o no hubo veredicto usable) */
  revision_humana: number[]
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/**
 * el pedido: los clips del lote (o, en el intento 1, solo los que se volvieron a generar), cada uno con su lámina, sus cuadros y sus medidas, en el orden del guion.
 * Imágenes por clip: la lámina primero, después inicio, medio y final. Si no caben en `max`, cada clip conserva su lámina y su primer y último cuadro (se recorta el medio)
 */
export function tareaDeLaRevisionDeClips(o: {
  planos: Plano[]; clips: ClipParaRevisar[]; red: string; formato: string; contrato: string; intento: number; errorDeFormato?: string; max?: number
}): { task: string; images: string[] } {
  const max = Math.max(1, o.max ?? MAX_IMAGENES)
  const clips = [...o.clips].sort((a, b) => a.n - b.n)
  const enteras = clips.reduce((s, c) => s + (c.lamina ? 1 : 0) + c.cuadros.length, 0)
  const recortar = enteras > max
  const images: string[] = []
  const lineas: string[] = []
  const recortados: number[] = []
  const sinImagen: number[] = []
  for (const c of clips) {
    const antes = images.length
    const cuadros = recortar && c.cuadros.length > 2 ? [c.cuadros[0], c.cuadros[c.cuadros.length - 1]] : c.cuadros
    if (cuadros.length < c.cuadros.length) recortados.push(c.n)
    for (const [url, que] of [...(c.lamina ? [[c.lamina, `LÁMINA APROBADA del plano ${c.n} (la imagen del storyboard: lo que el clip tiene que contar)`]] : []), ...cuadros.map((x) => [x.url, `clip del plano ${c.n} (${x.parte}), segundo ${x.segundo} del clip`])] as Array<[string, string]>) {
      if (images.length >= max) break
      images.push(url)
      lineas.push(`- imagen ${images.length}: ${que}`)
    }
    if (images.length === antes) sinImagen.push(c.n)
  }
  if (sinImagen.length) lineas.push(`(no cupo ninguna imagen de los clips ${sinImagen.join(', ')}: no los viste; márcalos \`revision_humana\` con ese motivo)`)
  if (recortados.length) lineas.push(`(el pedido admite ${max} imágenes: en los clips ${recortados.join(', ')} van el inicio y el final, sin el medio)`)
  const nums = new Set(clips.map((c) => c.n))
  const planosTxt = [...o.planos].filter((p) => nums.has(p.n)).sort((a, b) => a.n - b.n)
    .map((p) => `- Clip ${p.n} (plano ${p.n}, ${p.desde}–${p.hasta} s)${p.rol ? ` · rol: ${p.rol}` : ''}${p.dice ? ` · tenía que decir: ${p.dice}` : ''}: ${p.se_ve}${p.movimiento ? ` · cámara: ${p.movimiento}` : ''}`).join('\n')
  const medidas = clips.map((c) => medidasDelClipLegibles(c.n, c.medidas)).filter(Boolean).join('\n\n')
  const task = [
    `## La pieza\nUn video corto para ${o.red} (${o.formato}). Cada plano se generó como un clip suelto y todavía NO se unieron. Revisas cada clip apenas sale, contra su lámina del storyboard.${o.intento > 0 ? ' Esta es la SEGUNDA revisión: estos clips ya se volvieron a generar una vez con tu nota. No queda otra repetición: si alguno todavía no pasa, márcalo `revision_humana`.' : ''}`,
    `## Lo que pide cada clip (el plano del guion)\n${planosTxt || '- (sin planos)'}`,
    `## Las imágenes que te muestro (por clip: su lámina y sus cuadros)\n${lineas.join('\n') || '- (ninguna)'}`,
    ...(medidas ? [`## Lo que midió el código en cada clip (DATO exacto; tú decides si importa)\n${medidas}`] : []),
    `## Tu trabajo\nRevisa los clips EN ORDEN, uno por uno. Para cada uno decide tú si cuenta lo que pide su plano y lo que muestra su lámina (el sujeto, el producto, la acción, el encuadre), y si tiene fallas que se ven: parpadeo, saltos, piel o manos de plástico, texto deformado, un arranque en negro. Por clip, un veredicto:\n- \`pasa\`: sirve tal cual.\n${o.intento === 0 ? '- `volver_a_generar`: falla algo que otro intento puede arreglar. En `motivo` escribe la corrección concreta, para que el pedido nuevo la lleve (sin motivo no se puede repetir).\n' : ''}- \`revision_humana\`: ${o.intento === 0 ? 'otro intento no lo va a arreglar, o necesita una decisión de una persona' : 'todavía falla'}. Di en \`motivo\` qué ves.`,
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
  return { task, images }
}

/**
 * lo que respondió el agente → la ronda. El código no juzga; solo decide:
 *  · intento 0: `volver_a_generar` CON motivo → se vuelve a generar; sin motivo no se puede corregir → `revision_humana`.
 *  · intento ≥ tope: el tope se agotó → todo lo que no `pasa` va a `revision_humana`.
 *  · un clip esperado sin veredicto usable → `revision_humana` (nunca pasa en silencio).
 *  · un veredicto de un clip que no se revisó se ignora.
 */
export function leerRevisionDeClips(v: Record<string, unknown>, esperados: number[], intento: number): RondaDeRevision {
  const crudos = Array.isArray(v.por_clip) ? v.por_clip : []
  const visto = new Map<number, { veredicto: VeredictoDelClip; motivo: string }>()
  for (const x of crudos) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const n = Number(r.clip)
    // los veredictos de clips que no se revisaron no se leen: la ronda recorre solo `esperados`
    if (visto.has(n)) continue
    if (!(VEREDICTOS_DEL_CLIP as readonly unknown[]).includes(r.veredicto)) continue
    visto.set(n, { veredicto: r.veredicto as VeredictoDelClip, motivo: txt(r.motivo) })
  }
  const agotado = intento >= TOPE_DE_REPETICIONES_POR_CLIP
  const por_clip: RevisionDelClip[] = [...esperados].sort((a, b) => a - b).map((n) => {
    const x = visto.get(n)
    if (!x) return { clip: n, veredicto: 'revision_humana', intento, motivo: 'la revisión no dio un veredicto usable para este clip' }
    if (x.veredicto === 'volver_a_generar' && (agotado || !x.motivo)) {
      return { clip: n, veredicto: 'revision_humana', intento, motivo: agotado ? `se agotó el tope de ${TOPE_DE_REPETICIONES_POR_CLIP} repetición${x.motivo ? ` · ${x.motivo}` : ''}` : 'pidió volver a generarlo sin decir qué corregir' }
    }
    return { clip: n, veredicto: x.veredicto, intento, motivo: x.motivo }
  })
  return {
    intento,
    por_clip,
    volver_a_generar: por_clip.filter((x) => x.veredicto === 'volver_a_generar').map((x) => x.clip),
    revision_humana: por_clip.filter((x) => x.veredicto === 'revision_humana').map((x) => x.clip),
  }
}

/** la nota que lleva el pedido nuevo de un clip que se vuelve a generar (lo que el revisor pidió corregir) */
export const notaParaVolverAGenerar = (r: RevisionDelClip): string => `La revisión del clip anterior pidió corregir: ${r.motivo}`

/** una ficha por clip que queda para una persona: la pieza llega a la bandeja bloqueada (respuesta 4 de Lenovo: sin parada nueva) */
export function fichasDeLaRevisionDeClips(r: RondaDeRevision): Array<{ que: string; contra: string; propuesta: string }> {
  return r.por_clip.filter((x) => x.veredicto === 'revision_humana').map((x) => ({
    que: `el clip ${x.clip} necesita revisión humana${x.motivo ? `: ${x.motivo}` : ''}`,
    contra: 'el clip suelto contra su plano del guion y su lámina del storyboard',
    propuesta: `mirar el clip ${x.clip}: aprobarlo igual, pedir cambios o descartar la pieza`,
  }))
}

/** la ronda, legible para la ficha y la jefatura */
export function revisionLegible(r: RondaDeRevision): string {
  return [
    `Revisión de cada clip${r.intento > 0 ? ' (después de volver a generar)' : ''}:`,
    ...r.por_clip.map((x) => `- clip ${x.clip}: ${x.veredicto}${x.motivo ? ` · ${x.motivo}` : ''}`),
  ].join('\n')
}
