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
export interface DictamenDelPlano { plano: number; veredicto: VeredictoDelDirector; motivo: string; /** 30-nov · suma de Emilio 17:15Z · solo si el plano proponía un efecto */ efecto?: 'bien' | 'quitar'; motivo_efecto?: string }

/**
 * 30-nov · suma de Emilio (17:15Z): la mesa propone un efecto por plano (catálogo de CC4, `video/efectos.ts`) y el director revisa que esté bien usado.
 * Lo EXACTO lo mide el código de CC4 (`revisarReglasDeEfectos`: uno por plano, nunca encimados, en un corte o palabra clave, el dato es real): esas fichas
 * quitan el efecto sin pasar por el agente. El agente juzga lo demás: si el efecto sirve a lo que cuenta el plano.
 * El efecto se dibuja ENCIMA al componer: un efecto mal usado se QUITA (US$ 0); nunca rehace el clip.
 */
export interface EfectoPropuesto { plano: number; id: string; /** la ficha de uso legible del catálogo (`fichaDeUsoLegible`) */ ficha_de_uso: string }
export interface FichaDeEfecto { plano: number; regla: string; motivo: string }
export interface DictamenDelDirector {
  por_plano: DictamenDelPlano[]
  /** los planos a rehacer: marcados «rehacer» CON motivo */
  rehacer: number[]
  /** los planos cuyo efecto el director pidió quitar, con motivo (los que el código ya quitó no están aquí) */
  quitar_efecto: number[]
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
export function leerDirector(v: Record<string, unknown>, planos: number[], /** los planos cuyo efecto el agente juzgó (propuesto y sin ficha del código) */ conEfecto: number[] = []): DictamenDelDirector {
  const vistos = new Map<number, DictamenDelPlano>()
  for (const x of Array.isArray(v.por_plano) ? v.por_plano : []) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const plano = Number(r.plano)
    const veredicto = r.veredicto === 'aprobado' || r.veredicto === 'rehacer' ? r.veredicto : null
    if (!Number.isInteger(plano) || !planos.includes(plano) || !veredicto || vistos.has(plano)) continue
    const efecto = conEfecto.includes(plano) && (r.efecto === 'bien' || r.efecto === 'quitar') ? r.efecto : undefined
    vistos.set(plano, { plano, veredicto, motivo: txt(r.motivo), ...(efecto ? { efecto, motivo_efecto: txt(r.motivo_efecto) } : {}) })
  }
  const por_plano = planos.filter((n) => vistos.has(n)).map((n) => vistos.get(n)!)
  const rehacer = por_plano.filter((d) => d.veredicto === 'rehacer' && d.motivo).map((d) => d.plano)
  const quitar_efecto = por_plano.filter((d) => d.efecto === 'quitar' && d.motivo_efecto).map((d) => d.plano)
  const sin_veredicto = planos.filter((n) => !vistos.has(n) || (vistos.get(n)!.veredicto === 'rehacer' && !vistos.get(n)!.motivo))
  return { por_plano, rehacer, quitar_efecto, sin_veredicto, para_la_ficha: txt(v.para_la_ficha) }
}

/**
 * los efectos que quedan para componer: los propuestos, menos los que el código quitó por una regla exacta y menos los que el director pidió quitar con motivo.
 * Un «quitar» sin motivo no quita (no se decide a ciegas). Cada quitado lleva su motivo para la ficha. Puro.
 */
export function efectosQueQuedan(propuestos: EfectoPropuesto[], fichas: FichaDeEfecto[], d: DictamenDelDirector): { quedan: EfectoPropuesto[]; quitados: Array<{ plano: number; id: string; por: 'codigo' | 'director'; motivo: string }> } {
  const quitados: Array<{ plano: number; id: string; por: 'codigo' | 'director'; motivo: string }> = []
  const quedan: EfectoPropuesto[] = []
  for (const e of propuestos) {
    const f = fichas.filter((x) => x.plano === e.plano)
    if (f.length) { quitados.push({ plano: e.plano, id: e.id, por: 'codigo', motivo: f.map((x) => x.motivo).join(' · ') }); continue }
    const dd = d.por_plano.find((x) => x.plano === e.plano)
    if (dd && d.quitar_efecto.includes(e.plano)) { quitados.push({ plano: e.plano, id: e.id, por: 'director', motivo: dd.motivo_efecto ?? '' }); continue }
    quedan.push(e)
  }
  return { quedan, quitados }
}

/** los planos cuyo efecto juzga el agente: los que proponen uno y el código no lo quitó ya */
export const planosConEfectoParaElDirector = (propuestos: EfectoPropuesto[], fichas: FichaDeEfecto[]): number[] =>
  propuestos.filter((e) => !fichas.some((f) => f.plano === e.plano)).map((e) => e.plano)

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
  /** 30-nov · los efectos que propuso la mesa y lo que el código ya midió (ausentes = el pedido de siempre) */
  efectos?: EfectoPropuesto[]; fichas_de_efectos?: FichaDeEfecto[]
}): { task: string; images: string[] } {
  const efectos = [...(o.efectos ?? [])].sort((a, b) => a.plano - b.plano)
  const fichas = o.fichas_de_efectos ?? []
  const juzga = planosConEfectoParaElDirector(efectos, fichas)
  const efectosTxt = efectos.map((e) => {
    const f = fichas.filter((x) => x.plano === e.plano)
    return f.length
      ? `- Plano ${e.plano} · efecto «${e.id}»: YA QUITADO por una regla exacta (${f.map((x) => x.motivo).join(' · ')}). No lo juzgues.`
      : `- Plano ${e.plano} · efecto «${e.id}»: ${e.ficha_de_uso}`
  }).join('\n')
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
    ...(efectos.length ? [`## Los efectos que propuso la mesa (se dibujan ENCIMA del clip al componer; no están en los cuadros)\n${efectosTxt}${juzga.length ? `\nEn los planos ${juzga.join(', ')}, decide tú si el efecto está bien usado para lo que cuenta ese plano, según su ficha de uso: responde \`efecto: "bien"\` o \`"quitar"\` con \`motivo_efecto\`. Quitar un efecto NO rehace el clip: el veredicto del clip es aparte.` : ''}`] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
  return { task, images: imagenes }
}

/** lo que la ficha y la jefatura leen: el dictamen por plano, legible */
export function dictamenLegible(d: DictamenDelDirector, vuelta: number): string {
  return [
    `Dictamen del director${vuelta > 0 ? ' (segunda mirada)' : ''}: ${d.rehacer.length ? `rehacer ${d.rehacer.map((n) => `plano ${n}`).join(', ')}` : 'todos los planos aprobados'}.`,
    ...d.por_plano.map((x) => `- plano ${x.plano}: ${x.veredicto}${x.motivo ? ` · ${x.motivo}` : ''}${x.efecto ? ` · efecto: ${x.efecto}${x.motivo_efecto ? ` (${x.motivo_efecto})` : ''}` : ''}`),
    ...(d.sin_veredicto.length ? [`- sin dictamen usable: ${d.sin_veredicto.map((n) => `plano ${n}`).join(', ')}`] : []),
    ...(d.para_la_ficha ? [`Nota del director: ${d.para_la_ficha}`] : []),
  ].join('\n')
}
