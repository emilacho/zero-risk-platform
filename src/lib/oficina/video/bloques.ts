/**
 * M8 · LOS BLOQUES CON TIEMPO MANDAN EN LA REVISIÓN DE CALIDAD · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5.
 * Decisión de Emilio (21-dic 21:28Z, `RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO`): «se mantiene un solo gancho; los bloques con tiempo deben mandar: la revisión
 * de calidad comprueba cada bloque en su tiempo y el animatic los muestra».
 * Lo que enseñaba el video (reel 26, literal): «0–3 s Hook…», «3–12 s Problema…», «12–25 s Solución + prueba», «25–30 s CTA».
 * Hasta hoy la «## Estructura» se guardaba en el guion y nadie la leía después de la mesa (CC6, obs. 1 de #1299). Aquí la lee la mirada del video terminado
 * (la revisión de calidad, sección 13 del documento maestro): el agente dice, bloque por bloque, si se cumple EN SU TIEMPO.
 * JUZGA EL AGENTE, NO EL CÓDIGO: el código no parte los bloques ni mide si «el problema» se ve. Solo pasa la estructura tal cual la escribió la mesa, lee la respuesta
 * y convierte en ficha lo que el agente marcó que no se cumple. Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro.
 * APAGADO por plantilla (`limites.video.bloques_en_la_revision`): apagado, el pedido, el contrato y las fichas son los de siempre.
 */
import type { Plantilla } from '../tipos'

/** se enciende por dato de la plantilla; apagado ⇒ la mirada no recibe los bloques y nada cambia */
export const bloquesEnLaRevisionEncendido = (pl: Pick<Plantilla, 'limites'>): boolean =>
  ((pl.limites.video ?? {}) as { bloques_en_la_revision?: unknown }).bloques_en_la_revision === true

/** lo que el agente dijo de UN bloque: el nombre y los segundos como los escribió la mesa, si se cumple en ese tiempo y por qué */
export interface BloqueRevisado { bloque: string; desde: number | null; hasta: number | null; cumple: boolean; motivo: string }

/** la estructura que va al agente: la de la mesa, recortada a lo que cabe en el pedido (nunca se inventa una si la mesa no la escribió) */
export const TOPE_DE_LA_ESTRUCTURA = 1500
export const estructuraParaLaRevision = (estructura: unknown): string | null => {
  const t = typeof estructura === 'string' ? estructura.trim() : ''
  return t ? t.slice(0, TOPE_DE_LA_ESTRUCTURA) : null
}

/** la sección del pedido que le pide al agente revisar cada bloque en su tiempo. El formato de `por_bloque` va aquí (el contrato de siempre no lo nombra) */
export function seccionDeLosBloques(estructura: string): string {
  return [
    '## Los bloques del guion (cada uno tiene que cumplirse EN SU TIEMPO)',
    'La mesa escribió así el arco de la pieza, con los segundos de cada bloque:',
    '<estructura>',
    estructura,
    '</estructura>',
    'Para CADA bloque que nombra la línea «Bloques», di si en esos segundos del video pasa lo que el bloque promete (por ejemplo: en el gancho, algo frena el dedo; en el llamado, se pide la acción). Un bloque que pasa en otro tiempo, o que no pasa, NO se cumple. Si un bloque no se cumple, el video tampoco coincide: súmalo también a `faltantes`.',
    'Agrega a tu JSON el campo `por_bloque`: [{"bloque": "Gancho", "desde": 0, "hasta": 3, "cumple": true, "motivo": "…"}] (uno por bloque, en orden; «desde» y «hasta» son los segundos que escribió la mesa; «motivo» dice qué ves en esos segundos).',
  ].join('\n')
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const seg = (v: unknown): number | null => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

/** lo que el agente devolvió en `por_bloque` (ya pasó el esquema) → los bloques revisados. Sin nombre o sin `cumple` no cuenta: nada se inventa */
export function leerPorBloque(v: unknown): BloqueRevisado[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .filter((x) => typeof x.cumple === 'boolean' && !!txt(x.bloque))
    .map((x) => ({ bloque: txt(x.bloque), desde: seg(x.desde), hasta: seg(x.hasta), cumple: x.cumple as boolean, motivo: txt(x.motivo) }))
}

const tramo = (b: Pick<BloqueRevisado, 'desde' | 'hasta'>): string => (b.desde !== null && b.hasta !== null ? ` (${b.desde}–${b.hasta} s)` : '')

/** la línea legible de un bloque que no se cumple (para la ficha, el aviso a la mesa y la jefatura) */
export const lineaDelBloque = (b: BloqueRevisado): string => `- bloque «${b.bloque}»${tramo(b)}: no se cumple en su tiempo${b.motivo ? ` · ${b.motivo}` : ''}`

/**
 * lo que el código hace con la respuesta (no juzga: solo cuenta lo que el agente dijo):
 *  · cada bloque que el agente marcó «no se cumple» → una ficha que BLOQUEA (los bloques mandan: decisión de Emilio 21:28Z).
 *  · se le pidió revisar los bloques y no devolvió ninguno usable → una ficha de SUGERENCIA (nadie comprobó los bloques; no se da por bueno en silencio).
 */
export function fichasDeLosBloques(bloques: BloqueRevisado[], se_pidio: boolean): Array<{ gravedad: 'bloquea' | 'sugerencia'; que: string; contra: string; propuesta: string }> {
  if (!se_pidio) return []
  if (!bloques.length) return [{ gravedad: 'sugerencia', que: 'la revisión del video no comprobó los bloques del guion: el agente no devolvió ningún bloque', contra: 'la «## Estructura» del guion, bloque por bloque', propuesta: 'revisar a mano que cada bloque pase en sus segundos' }]
  return bloques.filter((b) => !b.cumple).map((b) => ({
    gravedad: 'bloquea' as const,
    que: `el bloque «${b.bloque}»${tramo(b)} no se cumple en su tiempo${b.motivo ? `: ${b.motivo}` : ''}`.slice(0, 700),
    contra: 'la «## Estructura» del guion, bloque por bloque',
    propuesta: `que el bloque «${b.bloque}» pase en sus segundos${tramo(b)}`,
  }))
}

/** los bloques, legibles para la jefatura (vacío si no se revisaron) */
export function bloquesLegibles(bloques: BloqueRevisado[]): string {
  if (!bloques.length) return ''
  return ['Los bloques del guion, en su tiempo:', ...bloques.map((b) => `- «${b.bloque}»${tramo(b)}: ${b.cumple ? 'se cumple' : 'NO se cumple'}${b.motivo ? ` · ${b.motivo}` : ''}`)].join('\n')
}
