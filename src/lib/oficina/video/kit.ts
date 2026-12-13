/**
 * SPRINT 3 · M2 · EL KIT DE PERSONAJE, PRODUCTO Y LUGAR (29-nov · GO Lenovo a CC2 · informe de mejoras M2 🟢 CC6 · reels 05, 10 y 21).
 * Problema de hoy: un elemento CREADO para la pieza (un personaje sin foto, un producto o un lugar inventados) se dibuja de nuevo en cada imagen clave
 * y no sale igual de un plano a otro (el modelo no ve el plano anterior).
 * Arreglo: antes de las imágenes clave, una LÁMINA por elemento que vuelve en varios planos (vistas, ropa o forma fija, cara, luz) y esa lámina viaja
 * como referencia en cada imagen clave y en cada clip donde sale.
 *  · Lo REAL sale de su foto (regla de la casa): un elemento con fotos propias del cliente NO lleva kit; su foto ya es la verdad.
 *  · «Creación nueva · basada en foto:…»: la foto es base de estilo del kit, no «es este».
 *  · Se enciende con un DATO de la plantilla (`limites.imagen_clave.kit.encendido`): genera imágenes, o sea gasta; sin el «dale» queda apagado y la pieza
 *    sale como hoy. Los rasgos palabra por palabra (A1 de OpenMontage) NO dependen de esto: no gastan.
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de rubros ni de clientes.
 */
import type { PersonajeDeLaHoja, Plano } from './guion'

export type TipoDeElemento = 'personaje' | 'producto' | 'lugar'

/** un elemento lleva kit si sale en al menos esta cantidad de planos (con uno solo no hay nada que mantener igual) */
export const KIT_MIN_PLANOS = 2
/** la lámina va apaisada: caben las vistas una al lado de la otra */
export const TAMANO_DEL_KIT = '1536x1024'

export interface ConfigDelKit {
  encendido: boolean
  min_planos: number
  size: string
}

const esTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0

/** la configuración del kit desde la plantilla (`limites.imagen_clave.kit`): apagado salvo que diga `encendido: true`; lo demás con su valor por omisión */
export function configDelKit(limites: Record<string, unknown> | null | undefined): ConfigDelKit {
  const k = ((limites?.imagen_clave as Record<string, unknown> | undefined)?.kit ?? {}) as Record<string, unknown>
  const min = Number(k.min_planos)
  return {
    encendido: k.encendido === true,
    min_planos: Number.isInteger(min) && min >= 1 ? min : KIT_MIN_PLANOS,
    size: esTexto(k.size) ? k.size.trim() : TAMANO_DEL_KIT,
  }
}

/** el tipo del elemento: el que escribió la mesa; sin dato, personaje (lo de siempre) */
export const tipoDe = (p: Pick<PersonajeDeLaHoja, 'tipo'>): TipoDeElemento => p.tipo ?? 'personaje'

/** la clave de la imagen del kit (va como «foto» de referencia: no es una foto propia del cliente) */
export const idDelKit = (elementoId: string): string => `kit-${elementoId}`

/** en cuántos planos sale cada elemento */
export function planosDelElemento(id: string, planos: Array<Pick<Plano, 'n' | 'personajes'>>): number[] {
  return planos.filter((p) => (p.personajes ?? []).includes(id)).map((p) => p.n).sort((a, b) => a - b)
}

/**
 * los elementos que llevan kit: los que salen en `min_planos` o más y NO tienen foto propia que los muestre como son
 * (`tieneFotoReal(id)`: la foto existe entre las propias). Un «creación nueva» lleva kit aunque traiga fotos: esas son su base de estilo.
 */
export function elementosConKit(o: {
  personajes: PersonajeDeLaHoja[]
  planos: Array<Pick<Plano, 'n' | 'personajes'>>
  tieneFotoReal: (fotoId: string) => boolean
  min_planos?: number
}): PersonajeDeLaHoja[] {
  const min = Math.max(1, o.min_planos ?? KIT_MIN_PLANOS)
  return o.personajes.filter((c) => {
    if (planosDelElemento(c.id, o.planos).length < min) return false
    if (c.creacion_nueva) return true
    return !c.fotos_ids.some((f) => o.tieneFotoReal(f))
  })
}

/** el pedido de la lámina, según el tipo. Sin texto en la imagen y sin adjetivos de marca: solo lo que fija cómo es (el estilo lo pone la hoja) */
export function promptDelKit(c: Pick<PersonajeDeLaHoja, 'nombre' | 'descripcion' | 'creacion_nueva' | 'tipo'>, o: { con_base_de_estilo: boolean }): string {
  const como = esTexto(c.descripcion) ? `: ${c.descripcion.trim()}` : ''
  const estilo = o.con_base_de_estilo ? ' Image 1 is only a STYLE base (look, rendering, palette): design the element from the description, not a copy of image 1.' : ''
  const comun = 'Plain neutral grey background, even soft light, nothing else in the image. No text, labels, letters, numbers, logos or watermarks.'
  switch (tipoDe(c)) {
    case 'producto':
      return [
        `Product reference sheet of «${c.nombre}», a product created for this piece${como}.`,
        'One image with, side by side: front view, side view, back view, three-quarter view from above, and a close-up of its most distinctive detail.',
        'Exactly the same object in every view: same silhouette, proportions, colors, materials, finish and label layout (labels as plain shapes, without readable text).',
        comun + estilo,
      ].join('\n')
    case 'lugar':
      return [
        `Location reference plate of «${c.nombre}», a place created for this piece${como}.`,
        'One image split into three panels of the same place: a wide establishing view, a medium view from another angle, and a detail of its characteristic materials.',
        'Exactly the same place in every panel: same architecture, layout, materials, colors, props and the same light and time of day. No people.',
        'No text, signs with letters, logos or watermarks.' + estilo,
      ].join('\n')
    default:
      return [
        `Character reference sheet of «${c.nombre}», ${c.creacion_nueva ? 'a NEW character created for this piece' : 'a character designed for this piece (not an existing person or brand character)'}${como}.`,
        'One image with, side by side: full body front view, three-quarter view, side profile and back view, plus two head close-ups (neutral expression and a strong emotion).',
        'Exactly the same character in every view: same face, hair, body, skin tone, clothing, colors and details.',
        comun + estilo,
      ].join('\n')
  }
}

/** la misma lámina a calidad final: se redibuja SOBRE la que el dueño vio en el borrador (no es otro personaje) */
export const promptDelKitFinal = (c: Pick<PersonajeDeLaHoja, 'nombre' | 'descripcion' | 'creacion_nueva' | 'tipo'>): string =>
  `Image 1 is the approved draft of this reference sheet. Redraw it at full quality: keep the same element, the same views and the same design; only improve detail and finish.\n${promptDelKit(c, { con_base_de_estilo: false })}`

/** lo que se dice de la lámina cuando viaja como referencia de una imagen clave o de un clip */
export function queEsElKit(c: Pick<PersonajeDeLaHoja, 'nombre' | 'tipo'>): string {
  switch (tipoDe(c)) {
    case 'producto': return `the reference sheet of the product «${c.nombre}» (several views of the same object): show exactly this object, with the same silhouette, colors and details; do not copy the sheet layout or its grey background`
    case 'lugar': return `the reference plate of the place «${c.nombre}» (several views of the same place): use exactly this place, materials, colors and light; do not copy the panel layout`
    default: return `the reference sheet of the character «${c.nombre}» (several views of the same character): draw exactly this character, same face, hair, body and clothing; do not copy the sheet layout or its grey background`
  }
}

/** la lámina hecha de un elemento (queda en el artefacto de las imágenes clave) */
export interface KitDelElemento {
  /** el id del elemento en la hoja (`PersonajeDeLaHoja.id`) */
  id: string
  nombre: string
  tipo: TipoDeElemento
  url: string
  /** la propuesta a la que pertenece (borrador) · null en final */
  propuesta: string | null
  costo_usd: number
  generation_id: string
}

/** la lámina vigente de un elemento en una hoja (la de su propuesta en borrador; la de la pieza en final) */
export const kitDe = (kits: KitDelElemento[] | undefined, id: string, propuesta: string | null): KitDelElemento | undefined =>
  (kits ?? []).find((k) => k.id === id && k.propuesta === propuesta && esTexto(k.url))

/** las láminas de UNA hoja listas para el pedido de clips o de imágenes: `{ kits }` si hay alguna; `{}` si no (la huella del clip no cambia) */
export function kitsDeLaHoja(kits: KitDelElemento[] | undefined, propuesta: string | null): { kits?: Array<{ id: string; url: string }> } {
  const de = (kits ?? []).filter((k) => k.propuesta === propuesta && esTexto(k.url)).map((k) => ({ id: k.id, url: k.url }))
  return de.length ? { kits: de } : {}
}

// ───────────────────────── 13-dic · ENCENDER EL KIT (DALE de Emilio 09:25Z, vía Lenovo) · CC1 · gemela en código de la migración 202612130900
/**
 * la plantilla con el kit encendido: agrega `limites.imagen_clave.kit = { encendido: true }` y NADA más (ni pasos, ni margen, ni topes: la lámina se pide
 * dentro del tope del paso de imagen clave, que ya existe; si no cabe, queda una ficha). Se niega si `limites.imagen_clave` no es un objeto o si ya trae
 * la llave `kit` (no se pisa una configuración que alguien puso a mano). La versión la sube la migración.
 */
export function conKitEncendido<T extends { limites: object }>(pl: T): T {
  const lim = pl.limites as Record<string, unknown>
  const ic = lim.imagen_clave
  if (!ic || typeof ic !== 'object' || Array.isArray(ic)) throw new Error('la plantilla no tiene limites.imagen_clave como objeto: no hay dónde encender el kit')
  if ('kit' in ic) throw new Error('la plantilla ya tiene limites.imagen_clave.kit: no se pisa')
  return { ...pl, limites: { ...lim, imagen_clave: { ...(ic as Record<string, unknown>), kit: { encendido: true } } } }
}
