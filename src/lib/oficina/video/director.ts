/**
 * M14 · EL DIRECTOR QUE REVISA ESCENA POR ESCENA · GO Lenovo (Emilio aprobó 29-nov 16:45Z; sale de los reels 18 y 20) · CC1.
 * Antes de unir, un agente con rol de director mira CADA clip suelto (sus cuadros de inicio, medio y final) contra su plano del guion y su lámina
 * aprobada (la imagen clave), en el orden del guion, y responde por plano «aprobado» o «rehacer» con el motivo.
 * JUZGA EL AGENTE, NO EL CÓDIGO: aquí no hay listas, reglas por rubro ni frases fijas. El código arma el pedido, lee el dictamen y decide QUÉ planos
 * se rehacen (solo los marcados, con motivo, y solo en la primera vuelta). Puro: sin red, sin base, sin ffmpeg. Genérico: cualquier cliente, cualquier rubro.
 */
import { MAX_IMAGENES } from '../../imagenes-del-pedido'
import type { Plano } from './guion'
import { elegirImagenes, instantesPorPlano, type CuadroDelVideo, type ParteDelPlano } from './mirada'

export const ESQUEMA_DIRECTOR = 'director_planos.v1'
/** el paso de la plantilla que dirige (una sola clave: la conocen el orquestador y la plantilla) */
export const PASO_DIRIGIR_PLANOS = 'dirigir_planos'
/** cuántas veces se rehace un plano marcado: una (tope central v1 de la Jefatura). A la segunda, se une el mejor clip y la ficha lo dice */
export const VUELTAS_DEL_DIRECTOR = 1

export type VeredictoDelDirector = 'aprobado' | 'rehacer'
export interface ClipParaElDirector {
  n: number
  /** los cuadros del clip suelto, en su orden */
  cuadros: Array<{ parte: ParteDelPlano; segundo: number; url: string }>
  /** la lámina aprobada del plano (su imagen clave); null si el plano salió desde su texto */
  lamina: string | null
}
export interface DictamenDelPlano { plano: number; veredicto: VeredictoDelDirector; motivo: string }
export interface DictamenDelDirector {
  por_plano: DictamenDelPlano[]
  /** los planos a rehacer: marcados «rehacer» CON motivo */
  rehacer: number[]
  /** los planos del guion sin un dictamen que se pueda usar (sin veredicto, o «rehacer» sin motivo): no se rehacen a ciegas; la ficha los muestra */
  sin_veredicto: number[]
  para_la_ficha: string
}

/** los instantes de un clip suelto (de 0 a lo que dura): inicio y final un poco hacia adentro y el medio, con la misma regla que la mirada */
export function instantesDelClip(n: number, dura_s: number): Array<{ parte: ParteDelPlano; segundo: number }> {
  return instantesPorPlano([{ n, desde: 0, hasta: dura_s } as Plano], dura_s).map((x) => ({ parte: x.parte, segundo: x.segundo }))
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** lo que el agente devolvió (ya pasó el esquema) → el dictamen. Nada se inventa: un plano sin dictamen usable no se rehace */
export function leerDirector(v: Record<string, unknown>, planos: number[]): DictamenDelDirector {
  const vistos = new Map<number, DictamenDelPlano>()
  for (const x of Array.isArray(v.por_plano) ? v.por_plano : []) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const plano = Number(r.plano)
    const veredicto = r.veredicto === 'aprobado' || r.veredicto === 'rehacer' ? r.veredicto : null
    if (!Number.isInteger(plano) || !planos.includes(plano) || !veredicto || vistos.has(plano)) continue
    vistos.set(plano, { plano, veredicto, motivo: txt(r.motivo) })
  }
  const por_plano = planos.filter((n) => vistos.has(n)).map((n) => vistos.get(n)!)
  const rehacer = por_plano.filter((d) => d.veredicto === 'rehacer' && d.motivo).map((d) => d.plano)
  const sin_veredicto = planos.filter((n) => !vistos.has(n) || (vistos.get(n)!.veredicto === 'rehacer' && !vistos.get(n)!.motivo))
  return { por_plano, rehacer, sin_veredicto, para_la_ficha: txt(v.para_la_ficha) }
}

/** los planos que se rehacen en esta vuelta (0 = la primera): solo los marcados con motivo, y nunca después del tope */
export const planosARehacer = (d: DictamenDelDirector, vuelta: number): number[] => (vuelta < VUELTAS_DEL_DIRECTOR ? [...d.rehacer] : [])

/** la nota que se suma al pedido del clip que se rehace: corrige lo que dijo el director y conserva lo demás */
export const notaDelDirector = (motivo: string): string => `Director's note for this retake (fix this and keep everything else as asked): ${motivo.trim()}`

/**
 * el pedido al director: por plano, en el orden del guion, su lámina aprobada y los cuadros del clip suelto; el plano del guion con su rol.
 * El agente decide; el pedido no le da reglas de rubro.
 */
export function tareaDelDirector(o: {
  planos: Plano[]; clips: ClipParaElDirector[]; red: string; formato: string; contrato: string; vuelta: number; errorDeFormato?: string; max?: number
}): { task: string; images: string[] } {
  const orden = [...o.planos].sort((a, b) => a.n - b.n)
  const cuadros: CuadroDelVideo[] = o.clips.flatMap((c) => c.cuadros.map((x) => ({ plano: c.n, segundo: x.segundo, url: x.url, parte: x.parte })))
  const claveDe = new Map(o.clips.filter((c) => c.lamina).map((c) => [c.n, c.lamina as string]))
  const max = Math.max(1, o.max ?? MAX_IMAGENES)
  const { planos: elegidos, recortados } = elegirImagenes(cuadros, claveDe, max)
  const imagenes: string[] = []
  const lineas: string[] = []
  for (const e of [...elegidos].sort((a, b) => a.n - b.n)) {
    if (e.clave) { imagenes.push(e.clave); lineas.push(`- imagen ${imagenes.length}: LÁMINA APROBADA del plano ${e.n} (lo que el clip tiene que contar)`) }
    for (const c of e.cuadros) { imagenes.push(c.url); lineas.push(`- imagen ${imagenes.length}: clip del plano ${c.plano}${c.parte ? ` (${c.parte})` : ''}, segundo ${c.segundo} del clip`) }
  }
  if (recortados.length) lineas.push(`(el pedido admite ${max} imágenes: en los planos ${recortados.join(', ')} no van todas las suyas; juzga lo que ves)`)
  const planosTxt = orden.map((p) => `- Plano ${p.n} (${p.desde}–${p.hasta} s)${p.rol ? ` · rol: ${p.rol}` : ''}${p.dice ? ` · tenía que decir: ${p.dice}` : ''}: ${p.se_ve}${p.movimiento ? ` · cámara: ${p.movimiento}` : ''}`).join('\n')
  const task = [
    `## La pieza\nUn video corto para ${o.red} (${o.formato}). Cada plano ya se filmó como un clip suelto; todavía NO se unieron. Eres el director: nada se une sin tu dictamen.${o.vuelta > 0 ? ' Esta es la segunda mirada: los planos que pediste rehacer ya se rehicieron con tu nota.' : ''}`,
    `## Los planos del guion (en orden)\n${planosTxt || '- (sin planos)'}`,
    `## Las imágenes que te muestro (por plano: su lámina aprobada si la hubo y los cuadros de inicio, medio y final de su clip)\n${lineas.join('\n') || '- (ninguna)'}`,
    '## Tu trabajo\nRevisa los planos EN ORDEN, uno por uno, como un director antes del montaje: termina el plano 1 antes de mirar el 2. Para cada uno decide tú si el clip cuenta lo que pide su plano y lo que muestra su lámina (el sujeto, el producto, el encuadre, la acción y cómo termina), y si deja al siguiente donde lo necesita. Responde «aprobado», o «rehacer» con el motivo concreto que el creador pueda corregir en el pedido del clip (qué está mal y cómo debe verse). Un plano que ya cuenta lo suyo se aprueba aunque se pudiera pulir: no pidas rehacer por gusto.',
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
  return { task, images: imagenes }
}

/** lo que la ficha y la jefatura leen: el dictamen por plano, legible */
export function dictamenLegible(d: DictamenDelDirector, vuelta: number): string {
  return [
    `Dictamen del director${vuelta > 0 ? ' (segunda mirada)' : ''}: ${d.rehacer.length ? `rehacer ${d.rehacer.map((n) => `plano ${n}`).join(', ')}` : 'todos los planos aprobados'}.`,
    ...d.por_plano.map((x) => `- plano ${x.plano}: ${x.veredicto}${x.motivo ? ` · ${x.motivo}` : ''}`),
    ...(d.sin_veredicto.length ? [`- sin dictamen usable: ${d.sin_veredicto.map((n) => `plano ${n}`).join(', ')}`] : []),
    ...(d.para_la_ficha ? [`Nota del director: ${d.para_la_ficha}`] : []),
  ].join('\n')
}
