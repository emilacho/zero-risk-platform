/**
 * 22-dic · Sprint 4 · S4-09 (a) · LAS REFERENCIAS DE ESTILO DE LA PIEZA, base de cada lámina y de cada imagen clave.
 * Ficha S4-09 (reel 09), «cómo se usa» (literal): «referencias de estilo externas → imágenes con referencia de estilo al 50 % → una hoja por personaje → …
 * Las MISMAS referencias de estilo alimentan TODAS las hojas».
 * Decisión de Emilio (22-dic 07:25Z, literal): «2–5 imágenes de referencia de estilo por pieza SOLO para piezas ilustradas/animadas, base de todas las
 * láminas e imágenes clave (del cliente, nuestras o con licencia; nunca de otras cuentas)».
 *
 *  · Interruptor `limites.imagen_clave.referencias_de_estilo` (true exacto). Apagado, nada cambia.
 *  · La mesa las nombra en «## Estilo» (`Referencias de estilo: <id>, <id>`): fotos PROPIAS del cliente. Lo que no es propio no se resuelve, así que nunca entra
 *    algo de otra cuenta. Hoy no hay biblioteca del estudio ni con licencia: queda dicho como desvío.
 *  · Solo con un estilo ilustrado o animado del catálogo (`ilustrado`). Con un estilo de foto, se ignoran con aviso.
 *  · Menos de 2: no se usan (aviso). Más de 5: van las 5 primeras (aviso con las que quedan fuera).
 *  · Van DETRÁS de las imágenes propias del pedido, y el prompt dice cuáles son y que solo marcan el aspecto, no el contenido.
 *  · 30-dic · nunca pasan el máximo de fotos del generador (`MAX_FOTOS_POR_IMAGEN`, con las del plano): entran las que caben y las otras vuelven en `fuera`
 *    para que quien pide deje su ficha (antes el adaptador las cortaba en silencio y el prompt igual las nombraba).
 *
 * Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro.
 */
import { MAX_FOTOS_POR_IMAGEN } from '../../imagen-sobre-foto'
import type { EstiloDelCatalogo, EstiloDeLaHoja } from './estilos'

export const MIN_REFERENCIAS_DE_ESTILO = 2
export const MAX_REFERENCIAS_DE_ESTILO = 5

/** el interruptor de la plantilla: solo `limites.imagen_clave.referencias_de_estilo` en `true` exacto */
export const referenciasDeEstiloEncendidas = (limites: unknown): boolean => {
  const ic = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).imagen_clave : undefined
  return !!ic && typeof ic === 'object' && (ic as Record<string, unknown>).referencias_de_estilo === true
}

/** la línea que la hoja de la mesa ofrece en «## Estilo» con el interruptor encendido */
export const LINEA_DE_REFERENCIAS_DE_LA_HOJA = `Referencias de estilo: <id de foto propia>, <id>…   (solo si el estilo es ilustrado o animado: de ${MIN_REFERENCIAS_DE_ESTILO} a ${MAX_REFERENCIAS_DE_ESTILO} fotos propias del cliente que muestran el aspecto que buscas; son la base de estilo de cada lámina e imagen clave; nunca imágenes de otras cuentas)`

type Foto = { id: string; url: string }

/**
 * las referencias que valen para la pieza (en el orden de la hoja) y lo que hay que avisar. `buscar` resuelve el id que escribió la mesa a una foto propia
 * con dirección (el mismo buscador de las fotos de la hoja); lo que no resuelve no entra. Puro.
 */
export function referenciasDeLaPieza(o: { encendido: boolean; estilo: EstiloDeLaHoja | null | undefined; catalogo: readonly EstiloDelCatalogo[]; buscar: (id: string) => Foto | null; deLa?: string }): { fotos: Foto[]; avisos: string[] } {
  const ids = o.estilo?.referencias ?? []
  if (!o.encendido || !ids.length) return { fotos: [], avisos: [] }
  const de = o.deLa ?? ''
  const est = o.catalogo.find((e) => e.clave === o.estilo!.clave)
  if (est?.ilustrado !== true) return { fotos: [], avisos: [`la hoja${de} trae referencias de estilo, pero el estilo «${o.estilo!.clave}» no es ilustrado ni animado: no se usan (solo valen para piezas ilustradas o animadas)`] }
  const avisos: string[] = []
  const halladas: Foto[] = []
  const noHalladas: string[] = []
  for (const id of ids) {
    const f = o.buscar(id)
    if (f && !halladas.some((x) => x.url === f.url)) halladas.push(f)
    else if (!f) noHalladas.push(id)
  }
  if (noHalladas.length) avisos.push(`referencias de estilo${de} que no son fotos propias del cliente y no se usan: ${noHalladas.join(', ')}`)
  if (halladas.length < MIN_REFERENCIAS_DE_ESTILO) {
    avisos.push(`la hoja${de} tiene ${halladas.length} referencia${halladas.length === 1 ? '' : 's'} de estilo válida${halladas.length === 1 ? '' : 's'} y hacen falta de ${MIN_REFERENCIAS_DE_ESTILO} a ${MAX_REFERENCIAS_DE_ESTILO}: las láminas e imágenes clave salen sin ellas`)
    return { fotos: [], avisos }
  }
  const fotos = halladas.filter((_, i) => i < MAX_REFERENCIAS_DE_ESTILO)
  if (halladas.length > fotos.length) avisos.push(`la hoja${de} trae ${halladas.length} referencias de estilo y el máximo es ${MAX_REFERENCIAS_DE_ESTILO}: van las ${MAX_REFERENCIAS_DE_ESTILO} primeras (quedan fuera ${halladas.filter((_, i) => i >= MAX_REFERENCIAS_DE_ESTILO).map((f) => f.id).join(', ')})`)
  return { fotos, avisos }
}

/**
 * el pedido de imagen con las referencias de estilo DETRÁS de las suyas: la primera imagen sigue siendo la suya (o la primera referencia si no tenía ninguna),
 * y el prompt suma qué imágenes son de estilo. Sin referencias, el pedido queda igual. Puro.
 */
export function conReferenciasDeEstilo<F extends Foto>(prompt: string, foto: F | null, otras: F[] | undefined, estilo: F[]): { prompt: string; foto: F | null; otras: F[] | undefined; fuera?: F[] } {
  if (!estilo.length) return { prompt, foto, otras }
  const propias = [...(foto ? [foto] : []), ...(foto ? otras ?? [] : [])]
  const lugar = Math.max(0, MAX_FOTOS_POR_IMAGEN - propias.length)
  const entran = estilo.filter((_, i) => i < lugar)
  const fuera = estilo.filter((_, i) => i >= lugar)
  if (!entran.length) return { prompt, foto, otras, fuera }
  const todas = [...propias, ...entran]
  const desde = propias.length + 1
  const hasta = todas.length
  const cuales = desde === hasta ? `Image ${desde} is` : `Images ${desde} to ${hasta} are`
  const linea = `${cuales} only STYLE references of this piece (look, rendering, palette, texture): match that style, but do not copy their content, people, objects or composition.`
  return { prompt: `${prompt} ${linea}`, foto: todas[0], otras: todas.slice(1), ...(fuera.length ? { fuera } : {}) }
}

/** el texto de la ficha cuando las referencias no caben en un pedido */
export const textoSinLugarParaElEstilo = (que: string, fuera: Foto[]): string =>
  `${que} va sin ${fuera.length === 1 ? 'la referencia' : 'las referencias'} de estilo ${fuera.map((f) => `«${f.id}»`).join(', ')}: con las fotos del pedido ya llega al máximo de ${MAX_FOTOS_POR_IMAGEN} imágenes del generador`
