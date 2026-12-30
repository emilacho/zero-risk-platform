/**
 * 21-dic · SPRINT IMPLEMENTAR · M3 · LA PRUEBA DE ESTILOS (CC2).
 * Emilio 21:23Z (literal): «volver a la prueba de estilos del video (mismo plano en 2–3 estilos, centavos, Emilio elige en las propuestas)».
 * Reel 24 (literal, `24-ficha.md:28`): «la descripción de la escena (quién, dónde, qué hace, encuadre) queda igual y solo cambia la capa de estilo».
 *
 * Una sola prueba por encargo, en el BORRADOR (las propuestas), DESPUÉS del storyboard (no le quita tope):
 *  · el plano: el primero de la primera propuesta que tenga planos;
 *  · los estilos: el de cada propuesta (la mesa ya pone uno distinto por propuesta), sin repetir y solo los del catálogo; si son menos de 2, se completa
 *    con los siguientes del catálogo, hasta `cuantos` (2 o 3);
 *  · el prompt: la ESCENA del plano (qué se ve, intención, encuadre: nunca el «Prompt de imagen» de la mesa, que ya trae su estilo destilado, ni la luz,
 *    que es parte del estilo) + la CAPA DE ESTILO de la receta del catálogo. Lo funcional del cuadro va igual que en la imagen clave.
 * Todo detrás de `limites.imagen_clave.prueba_de_estilos.encendido` (APAGADO salvo `true`). Puro: sin red, sin base, sin modelo.
 */
import type { PlanoDeLaHoja } from './imagen-clave'
import { ESTILO_DEL_MANUAL, type EstiloDelCatalogo } from './estilos'

export const ESTILOS_DE_LA_PRUEBA_POR_OMISION = 3
export const MIN_ESTILOS_DE_LA_PRUEBA = 2

export interface ConfigDeLaPruebaDeEstilos {
  encendido: boolean
  /** cuántos estilos se dibujan (2 o 3) */
  cuantos: number
}

/** `limites.imagen_clave.prueba_de_estilos`: apagada salvo `encendido: true`; `cuantos` 2 o 3 (otro valor, 3) */
export function configDeLaPruebaDeEstilos(limites: Record<string, unknown> | null | undefined): ConfigDeLaPruebaDeEstilos {
  const ic = limites?.imagen_clave
  const pe = ic && typeof ic === 'object' ? (ic as Record<string, unknown>).prueba_de_estilos : undefined
  const o = pe && typeof pe === 'object' && !Array.isArray(pe) ? (pe as Record<string, unknown>) : {}
  const cuantos = o.cuantos === 2 || o.cuantos === 3 ? o.cuantos : ESTILOS_DE_LA_PRUEBA_POR_OMISION
  return { encendido: o.encendido === true, cuantos }
}

/** un estilo de la prueba: de qué propuesta viene (null = lo completó el catálogo) */
export interface EstiloDeLaPrueba {
  clave: string
  nombre: string
  propuesta: string | null
  receta: string
  ancla: string
}

/**
 * los estilos que se prueban: el de cada propuesta, en su orden, sin repetir y solo si están en el catálogo («manual» no tiene receta aquí: no se
 * inventa); si quedan menos de 2, se completan con el catálogo en su orden. Nunca más de `cuantos`. Menos de 2 en total (catálogo vacío) → [] (no hay prueba).
 */
export function estilosDeLaPrueba(propuestas: Array<{ id: string; estilo?: { clave?: string } | null }>, catalogo: readonly EstiloDelCatalogo[], cuantos: number): EstiloDeLaPrueba[] {
  const max = Math.max(MIN_ESTILOS_DE_LA_PRUEBA, Math.min(3, cuantos))
  const de = (e: EstiloDelCatalogo, propuesta: string | null): EstiloDeLaPrueba => ({ clave: e.clave, nombre: e.nombre, propuesta, receta: e.receta, ancla: e.ancla })
  const out: EstiloDeLaPrueba[] = []
  for (const p of propuestas) {
    const clave = p.estilo?.clave
    if (!clave || clave === ESTILO_DEL_MANUAL || out.some((x) => x.clave === clave)) continue
    const e = catalogo.find((x) => x.clave === clave)
    if (e && out.length < max) out.push(de(e, p.id))
  }
  for (const e of catalogo) {
    if (out.length >= MIN_ESTILOS_DE_LA_PRUEBA) break
    if (!out.some((x) => x.clave === e.clave)) out.push(de(e, null))
  }
  return out.length >= MIN_ESTILOS_DE_LA_PRUEBA ? out : []
}

const esTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0

/**
 * el prompt de UNA versión de la prueba: la escena del plano igual en todas y solo la capa de estilo distinta (reel 24).
 * Sin `se_ve` no hay escena que comparar → null (ese plano no sirve para la prueba).
 */
export function promptDeLaPrueba(p: Pick<PlanoDeLaHoja, 'n' | 'se_ve' | 'intencion' | 'lente' | 'rol'>, estilo: Pick<EstiloDeLaPrueba, 'receta' | 'ancla'>, o: { proporcion: string }): string | null {
  if (!esTexto(p.se_ve)) return null
  return [
    `Style test frame (${o.proporcion}): the SAME scene is drawn in several styles so the owner can compare them. Keep the scene exactly as described; only the style layer changes.${esTexto(p.rol) ? ` Narrative role of the shot: ${p.rol.trim()}.` : ''}`,
    `Scene: ${p.se_ve.trim()}`,
    esTexto(p.intencion) ? `Intention: ${p.intencion.trim()}` : '',
    esTexto(p.lente) ? `Lens / shot size: ${p.lente.trim()}` : '',
    `Style layer: ${estilo.receta.trim()}`,
    `Quality anchor: ${estilo.ancla.trim()}`,
    'A pose or moment that can continue in motion.',
    'No text, letters, captions, logos or watermarks in the image: any text is added later in editing.',
  ].filter(Boolean).join('\n')
}

/** el plano de la prueba: el primero (con escena) de la primera propuesta que tenga planos · null si ninguna sirve */
export function planoDeLaPrueba<T extends { id: string | null; planos: PlanoDeLaHoja[] }>(hojas: T[]): { hoja: T; plano: PlanoDeLaHoja } | null {
  for (const h of hojas) {
    const plano = h.planos.find((p) => esTexto(p.se_ve))
    if (plano) return { hoja: h, plano }
  }
  return null
}

/** una versión dibujada (o la que no salió, sin `url`) */
export interface VersionDeLaPrueba {
  clave: string
  nombre: string
  propuesta: string | null
  url: string | null
  costo_usd: number
  generation_id?: string
  /** la foto del plano viajó (si el plano llevaba una) */
  referencia_usada?: boolean
}

/** lo que deja la prueba en el artefacto `imagenes_clave` (lo lee la tarjeta de propuestas: `decisiones-propuestas.ts`) */
export interface PruebaDeEstilos {
  propuesta: string
  plano: number
  versiones: VersionDeLaPrueba[]
  costo_usd: number
}
