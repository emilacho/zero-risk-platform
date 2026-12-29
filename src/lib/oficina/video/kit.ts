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
  /** 21-dic · IMPLEMENTAR M2 · el kit en piezas del reel 21 (cara en gris → cuerpo vestido → hoja de 6 ángulos; placa también del lugar real). Apagado salvo `true` */
  cuatro_piezas: boolean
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
    cuatro_piezas: k.cuatro_piezas === true,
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
  /** 21-dic · IMPLEMENTAR M2 · Emilio: «placa del lugar siempre que un lugar se repite (real o creado)» → un LUGAR con foto real también lleva placa (sale de su foto) */
  lugares_reales?: boolean
}): PersonajeDeLaHoja[] {
  const min = Math.max(1, o.min_planos ?? KIT_MIN_PLANOS)
  return o.personajes.filter((c) => {
    if (planosDelElemento(c.id, o.planos).length < min) return false
    if (c.creacion_nueva) return true
    if (o.lugares_reales && tipoDe(c) === 'lugar') return true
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
  /** 21-dic · IMPLEMENTAR M2 · con `cuatro_piezas`: la cara fijada en gris y el cuerpo vestido de un personaje (`url` es su hoja de 6 ángulos) */
  piezas?: { cara: string; cuerpo: string }
}

/** la lámina vigente de un elemento en una hoja (la de su propuesta en borrador; la de la pieza en final) */
export const kitDe = (kits: KitDelElemento[] | undefined, id: string, propuesta: string | null): KitDelElemento | undefined =>
  (kits ?? []).find((k) => k.id === id && k.propuesta === propuesta && esTexto(k.url))

/** las láminas de UNA hoja listas para el pedido de clips o de imágenes: `{ kits }` si hay alguna; `{}` si no (la huella del clip no cambia) */
export function kitsDeLaHoja(kits: KitDelElemento[] | undefined, propuesta: string | null): { kits?: Array<{ id: string; url: string; cara?: string }> } {
  // 21-dic · M2 · la cara fijada viaja junto a la hoja (reel 21: «4 piezas de referencia que se reusan en cada plano»); sin piezas, igual que antes
  const de = (kits ?? []).filter((k) => k.propuesta === propuesta && esTexto(k.url)).map((k) => ({ id: k.id, url: k.url, ...(esTexto(k.piezas?.cara) ? { cara: k.piezas.cara } : {}) }))
  return de.length ? { kits: de } : {}
}

// ───────────────────────── 21-dic · IMPLEMENTAR M2 · EL KIT EN 4 PIEZAS (decisión de Emilio 21:22Z · reel 21 «cómo se usa»)
/**
 * Emilio (21-dic 21:22Z, literal): «volver a las 4 piezas del video (cara en gris, cuerpo vestido, hoja de 6 ángulos, placa del lugar); placa del lugar
 * siempre que un lugar se repite (real o creado)».
 * Reel 21 (21-ficha.md:67, literal): «primero se fija la cara sobre un fondo gris medio liso, con una camiseta negra base para que nada distraiga. Luego se
 * viste, luego se hace la hoja de 6 ángulos y al final la placa del lugar. Son 4 piezas de referencia que se reusan en cada plano».
 * Por eso las 3 del personaje van ENCADENADAS: el cuerpo se pide con la cara de referencia y la hoja con las dos. La placa es la del lugar (su propio elemento).
 * Gasta (3 imágenes por personaje en vez de 1) → detrás de `limites.imagen_clave.kit.cuatro_piezas`, APAGADO salvo `true`. Puro: el pedido llega inyectado.
 */
export const TAMANO_DE_LA_CARA = '1024x1024'
export const TAMANO_DEL_CUERPO = '1024x1536'

type ElementoDelKit = Pick<PersonajeDeLaHoja, 'nombre' | 'descripcion' | 'creacion_nueva' | 'tipo'>
const SIN_TEXTO = 'No text, labels, letters, numbers, logos or watermarks.'
const GRIS = 'Plain flat medium grey background, even soft studio light, nothing else in the image.'

/** pieza 1 · la cara fijada en gris medio, con camiseta negra base (no es su ropa) */
export function promptDeLaCara(c: ElementoDelKit, o: { con_base_de_estilo: boolean }): string {
  const como = esTexto(c.descripcion) ? `: ${c.descripcion.trim()}` : ''
  return [
    `Face reference of «${c.nombre}», ${c.creacion_nueva ? 'a NEW character created for this piece' : 'a character designed for this piece (not an existing person or brand character)'}${como}.`,
    'A single head-and-shoulders portrait, front view, neutral expression, looking at the camera.',
    'The character wears a plain black crew-neck t-shirt as a neutral base (this is NOT the outfit of the piece), so nothing distracts from the face.',
    'This image only fixes the face: face, hair, skin tone and features must be clear and exact.',
    `${GRIS} ${SIN_TEXTO}${o.con_base_de_estilo ? ' Image 1 is only a STYLE base (look, rendering, palette): design the character from the description, not a copy of image 1.' : ''}`,
  ].join('\n')
}

/** pieza 2 · el cuerpo vestido, con la cara de la pieza 1 de referencia */
export function promptDelCuerpo(c: ElementoDelKit): string {
  const como = esTexto(c.descripcion) ? ` (${c.descripcion.trim()})` : ''
  return [
    `Image 1 is the fixed face of «${c.nombre}». Draw exactly this same character, same face, hair and skin tone as image 1.`,
    `Full body, front view, standing, now dressed in the outfit of this piece${como}.`,
    `${GRIS} ${SIN_TEXTO}`,
  ].join('\n')
}

/** pieza 3 · la hoja de 6 ángulos, con la cara (imagen 1) y el cuerpo vestido (imagen 2) de referencia */
export function promptDeLosAngulos(c: ElementoDelKit): string {
  return [
    `Image 1 is the fixed face of «${c.nombre}» and image 2 is «${c.nombre}» dressed for this piece.`,
    'Character turnaround sheet: one image with six full-body views side by side: front, front three-quarter left, left profile, back, right profile, front three-quarter right.',
    'Exactly the same character in all six views: the face of image 1 and the outfit of image 2, same body, colors and details. Do not redesign anything.',
    `${GRIS} ${SIN_TEXTO}`,
  ].join('\n')
}

/** la placa de un lugar REAL: sale de su foto (la verdad), solo se muestra desde otros ángulos; no se cambia nada */
export function promptDeLaPlacaReal(c: Pick<PersonajeDeLaHoja, 'nombre'>): string {
  return [
    `Image 1 is a real photo of «${c.nombre}», a real place of the client.`,
    'Location reference plate of exactly this place: one image split into three panels: a wide establishing view, a medium view from another angle, and a detail of its characteristic materials.',
    'Do not change the place: same architecture, layout, materials, colors, props and light as in image 1; only show it from other angles. No people.',
    'No text, signs with letters, logos or watermarks.',
  ].join('\n')
}

/** lo que se dice de la cara fijada cuando viaja junto a la hoja */
export const queEsLaCara = (c: Pick<PersonajeDeLaHoja, 'nombre'>): string =>
  `the fixed face of the character «${c.nombre}» (grey background, neutral base t-shirt): keep exactly this face; do not copy the grey background or the t-shirt`

export const idDeLaCara = (elementoId: string): string => `kit-${elementoId}-cara`

type Ref = { id: string; url: string }
export type PedirImagenDelKit = (prompt: string, foto: Ref | null, otras: Ref[] | undefined, size: string) => Promise<
  { ok: true; url: string; costo_usd: number; generation_id: string; referencia?: { usada?: boolean; motivo?: string; otras_usadas?: string[] } } | { ok: false; error: string }
>

/** cómo terminó el armado: la lámina (con sus piezas si es personaje) o en qué pieza se cortó y por qué (gasto ya hecho incluido) */
export type ArmadoDelKit =
  | { ok: true; url: string; costo_usd: number; generation_id: string; piezas?: { cara: string; cuerpo: string } }
  | { ok: false; pieza: 'cara' | 'cuerpo' | 'angulos' | 'placa'; motivo: 'tope' | 'falla' | 'sin_foto_real' | 'sin_referencia'; error?: string; costo_usd: number }

/**
 * Arma el kit en piezas de UN elemento (solo con `cuatro_piezas`):
 *  · personaje → cara en gris → cuerpo vestido (cara de referencia) → hoja de 6 ángulos (cara + cuerpo). Si una pieza no cabe o falla, se corta ahí
 *    (sin kit a medias: la pieza sale como hoy, desde su descripción) y lo ya gastado queda contado.
 *  · lugar con foto real → su placa SALE de la foto; si el generador no usó la foto, la placa no vale (sería un lugar inventado) y no se guarda.
 *  · lugar creado y producto → su lámina de siempre (`promptDelKit`).
 */
export async function armarKitEnPiezas(c: ElementoDelKit & { id: string }, o: {
  pedir: PedirImagenDelKit
  cabe: () => boolean
  /** la foto base de estilo de un «creación nueva» (no es «este es») */
  estilo: Ref | null
  /** la foto real del elemento (solo cuenta para un lugar) */
  fotoReal: Ref | null
  size: string
  /** ensayo en seco: la ruta simulada no informa `otras_usadas`, así que ahí no se exige (sí `usada`) */
  simulado?: boolean
}): Promise<ArmadoDelKit> {
  let costo = 0
  const paso = async (pieza: 'cara' | 'cuerpo' | 'angulos' | 'placa', prompt: string, foto: Ref | null, otras: Ref[] | undefined, size: string) => {
    if (!o.cabe()) return { ok: false as const, corte: { ok: false as const, pieza, motivo: 'tope' as const, costo_usd: +costo.toFixed(6) } }
    const r = await o.pedir(prompt, foto, otras, size)
    if (!r.ok) return { ok: false as const, corte: { ok: false as const, pieza, motivo: 'falla' as const, error: r.error, costo_usd: +costo.toFixed(6) } }
    costo += r.costo_usd
    return { ok: true as const, r }
  }
  const tipo = tipoDe(c)
  if (tipo === 'lugar' && o.fotoReal && !c.creacion_nueva) {
    const p = await paso('placa', promptDeLaPlacaReal(c), o.fotoReal, undefined, o.size)
    if (!p.ok) return p.corte
    if (p.r.referencia?.usada !== true) return { ok: false, pieza: 'placa', motivo: 'sin_foto_real', error: p.r.referencia?.motivo ?? 'el generador no usó la foto', costo_usd: +costo.toFixed(6) }
    return { ok: true, url: p.r.url, costo_usd: +costo.toFixed(6), generation_id: p.r.generation_id }
  }
  if (tipo !== 'personaje') {
    const p = await paso(tipo === 'lugar' ? 'placa' : 'angulos', promptDelKit(c, { con_base_de_estilo: !!o.estilo }), o.estilo, undefined, o.size)
    if (!p.ok) return p.corte
    return { ok: true, url: p.r.url, costo_usd: +costo.toFixed(6), generation_id: p.r.generation_id }
  }
  const cara = await paso('cara', promptDeLaCara(c, { con_base_de_estilo: !!o.estilo }), o.estilo, undefined, TAMANO_DE_LA_CARA)
  if (!cara.ok) return cara.corte
  const refCara = { id: idDeLaCara(c.id), url: cara.r.url }
  // 21-dic · CC6 #1390 (B) · cada pieza que se pide CON otra de referencia comprueba que el generador la usó: si dejó caer la cara (o el cuerpo), saldría otra
  //   persona; se corta ahí, sin kit a medias, con su ficha (igual que la placa del lugar real)
  const sinRef = (pieza: 'cuerpo' | 'angulos', motivo: string) => ({ ok: false as const, pieza, motivo: 'sin_referencia' as const, error: motivo, costo_usd: +costo.toFixed(6) })
  const cuerpo = await paso('cuerpo', promptDelCuerpo(c), refCara, undefined, TAMANO_DEL_CUERPO)
  if (!cuerpo.ok) return cuerpo.corte
  if (cuerpo.r.referencia?.usada !== true) return sinRef('cuerpo', cuerpo.r.referencia?.motivo ?? 'el generador no usó la cara fijada')
  const hoja = await paso('angulos', promptDeLosAngulos(c), refCara, [{ id: `kit-${c.id}-cuerpo`, url: cuerpo.r.url }], o.size)
  if (!hoja.ok) return hoja.corte
  if (hoja.r.referencia?.usada !== true) return sinRef('angulos', hoja.r.referencia?.motivo ?? 'el generador no usó la cara fijada')
  if (!o.simulado && !(hoja.r.referencia.otras_usadas ?? []).includes(cuerpo.r.url)) return sinRef('angulos', 'el generador no usó el cuerpo vestido')
  return { ok: true, url: hoja.r.url, costo_usd: +costo.toFixed(6), generation_id: hoja.r.generation_id, piezas: { cara: cara.r.url, cuerpo: cuerpo.r.url } }
}

// ───────────────────────── 13-dic · ENCENDER EL KIT (DALE de Emilio 09:25Z, vía Lenovo) · CC1 · gemela en código de la migración 202612131200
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
