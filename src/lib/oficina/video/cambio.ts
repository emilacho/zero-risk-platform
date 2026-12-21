/**
 * M11 · «PEDIR CAMBIOS» POR DENTRO · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5. Parte 1: lo puro.
 * Emilio, 21:33Z (`RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO` :14): «se mantiene «Pedir cambios» en palabras (decisión 01-dic); el agente aplica el cambio
 * por dentro con el rearmar a US$ 0 sobre la línea de tiempo guardada (solo se paga interpretar); vista previa del cambio antes de aplicarlo».
 * Lenovo 22:30Z: generado Y grabado (en el grabado, rearmar = volver a cortar y componer con la lista editada) · tope de interpretar US$ 0,45.
 * El contrato con el tablero es el acordado por CC1 y CC4 el 16-dic (`CambioDelMontajista` / `CambioParaElTablero`, `video/montajista.ts`).
 *
 * Aquí: el pedido al editor (`tareaDelCambio`), la lectura de su respuesta (`leerCambio`) y el «qué cambió», calculado EN CÓDIGO al comparar la línea vieja con
 * la nueva (`queCambioDeLaLinea` y `queCambioDeLaLista`; nunca sale del texto del agente). JUZGA EL AGENTE: el camino y la línea nueva. El código verifica lo
 * exacto aparte (`revisarLineaEditada` / `verificarLista`). Puro: sin red, sin base. Genérico. APAGADO por plantilla (`limites.video.cambios_por_dentro`).
 */
import type { Plantilla } from '../tipos'
import { clipLegible, leerListaDeCortes, type CaminoDelCambio, type ListaDeCortes, type MaterialDelClip } from './montajista'
import type { LineaDeLaPieza } from './motor-composicion'

export const cambiosPorDentroEncendidos = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { cambios_por_dentro?: unknown }).cambios_por_dentro === true

export const ESQUEMA_CAMBIO = 'cambio_montaje.v1'
/** Lenovo 22:30Z resp. 5: regla de Emilio (tope = 2–3× lo estimado); lo real medido el 16-dic fue 0,19 */
export const TOPE_DE_INTERPRETAR_USD = 0.45
export const CAMINOS_DEL_CAMBIO: readonly CaminoDelCambio[] = ['montaje', 'encargo', 'mesa']

/** la línea que el editor devuelve para el generado: solo lo que se puede tocar sin pagar (orden y corte de los clips ya pagados, textos y cierre) */
export interface LineaPropuesta {
  clips: Array<{ n: number; cortar_a_s: number }>
  textos: Array<{ desde: number; hasta: number; texto: string }>
  cierre: { titular: string; desde: number } | null
}

export type CambioLeido =
  | { ok: true; camino: 'montaje'; que_hace: string[]; linea?: LineaPropuesta; lista?: ListaDeCortes }
  | { ok: true; camino: 'encargo'; que_hace: string[]; encargo: { que: string; para_que: string } }
  | { ok: true; camino: 'mesa'; que_hace: string[]; motivo: string }
  | { ok: false; error: string }

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const objetos = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [])
const r2 = (x: number) => Math.round(x * 100) / 100
const seg = (x: number) => String(r2(x)).replace('.', ',')

function leerLinea(v: unknown): LineaPropuesta | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const clips = objetos(o.clips).map((c) => ({ n: num(c.n), cortar_a_s: num(c.cortar_a_s) })).filter((c): c is { n: number; cortar_a_s: number } => c.n !== null && c.cortar_a_s !== null)
  const textos = objetos(o.textos).map((t) => ({ desde: num(t.desde), hasta: num(t.hasta), texto: txt(t.texto) })).filter((t): t is { desde: number; hasta: number; texto: string } => t.desde !== null && t.hasta !== null && !!t.texto)
  const c = o.cierre && typeof o.cierre === 'object' ? (o.cierre as Record<string, unknown>) : null
  const cierre = c && txt(c.titular) && num(c.desde) !== null ? { titular: txt(c.titular), desde: num(c.desde)! } : null
  return { clips, textos, cierre }
}

/**
 * lo que el editor devolvió (ya pasó el esquema) → el cambio. Nada se inventa: cada camino exige lo suyo, o es un error visible (`falla` en el tablero).
 * `tipo` dice qué línea corresponde: `generado` → `linea` · `grabado` → `lista`.
 */
export function leerCambio(v: Record<string, unknown>, tipo: 'generado' | 'grabado'): CambioLeido {
  const camino = CAMINOS_DEL_CAMBIO.find((c) => c === v.camino)
  if (!camino) return { ok: false, error: 'el editor no dijo cómo atender el cambio (montaje, encargo o mesa)' }
  const que_hace = (Array.isArray(v.que_hace) ? v.que_hace : []).map(txt).filter(Boolean)
  if (!que_hace.length) return { ok: false, error: 'el editor no dijo qué hace' }
  if (camino === 'encargo') {
    const e = v.encargo && typeof v.encargo === 'object' ? (v.encargo as Record<string, unknown>) : {}
    if (!txt(e.que) || !txt(e.para_que)) return { ok: false, error: 'el editor propone un encargo sin decir qué hay que hacer y para qué' }
    return { ok: true, camino, que_hace, encargo: { que: txt(e.que), para_que: txt(e.para_que) } }
  }
  if (camino === 'mesa') {
    if (!txt(v.motivo)) return { ok: false, error: 'el editor pide una mesa sin decir por qué' }
    return { ok: true, camino, que_hace, motivo: txt(v.motivo) }
  }
  if (tipo === 'generado') {
    const linea = leerLinea(v.linea)
    if (!linea) return { ok: false, error: 'el editor dice que lo hace en el montaje pero no devolvió la línea nueva' }
    return { ok: true, camino, que_hace, linea }
  }
  if (!v.lista || typeof v.lista !== 'object') return { ok: false, error: 'el editor dice que lo hace en el montaje pero no devolvió la lista de cortes nueva' }
  return { ok: true, camino, que_hace, lista: leerListaDeCortes(v.lista as Record<string, unknown>) }
}

/** la línea propuesta con las direcciones de los clips pagados (para `revisarLineaEditada`: la dirección la pone el código, nunca el agente) */
export function lineaParaRevisar(original: LineaDeLaPieza, p: LineaPropuesta): Record<string, unknown> {
  const url = new Map(original.clips.map((c) => [c.n, c.url]))
  return { clips: p.clips.map((c) => ({ n: c.n, url: url.get(c.n) ?? null, cortar_a_s: c.cortar_a_s })), textos: p.textos, cierre: p.cierre }
}

const duracionLinea = (l: Pick<LineaDeLaPieza, 'clips'>) => r2(l.clips.reduce((s, c) => s + c.cortar_a_s, 0))

/** «qué cambió» del generado, comparando la línea compuesta con la nueva. Solo hechos: orden, cortes, quitados, textos, cierre y duración */
export function queCambioDeLaLinea(vieja: Pick<LineaDeLaPieza, 'clips' | 'textos' | 'cierre'>, nueva: Pick<LineaDeLaPieza, 'clips' | 'textos' | 'cierre'>): string[] {
  const sale: string[] = []
  const nuevos = new Map(nueva.clips.map((c) => [c.n, c]))
  for (const c of vieja.clips) if (!nuevos.has(c.n)) sale.push(`se quitó el plano ${c.n} (${seg(c.cortar_a_s)} s)`)
  const quedan = vieja.clips.filter((c) => nuevos.has(c.n)).map((c) => c.n)
  const ordenNuevo = nueva.clips.map((c) => c.n)
  if (quedan.join(',') !== ordenNuevo.join(',')) sale.push(`cambió el orden de los planos: ${ordenNuevo.join(', ')}`)
  for (const c of nueva.clips) {
    const antes = vieja.clips.find((x) => x.n === c.n)
    if (antes && r2(antes.cortar_a_s) !== r2(c.cortar_a_s)) sale.push(`plano ${c.n}: de ${seg(antes.cortar_a_s)} s a ${seg(c.cortar_a_s)} s`)
  }
  const textosViejos = new Set(vieja.textos.map((t) => t.texto))
  const textosNuevos = new Set(nueva.textos.map((t) => t.texto))
  for (const t of nueva.textos) if (!textosViejos.has(t.texto)) sale.push(`texto nuevo: «${t.texto}» (${seg(t.desde)}–${seg(t.hasta)} s)`)
  for (const t of vieja.textos) if (!textosNuevos.has(t.texto)) sale.push(`se quitó el texto «${t.texto}»`)
  const tv = vieja.cierre?.titular ?? null
  const tn = nueva.cierre?.titular ?? null
  if (tv !== tn) sale.push(tn === null ? 'se quitó el cierre' : tv === null ? `cierre nuevo: «${tn}»` : `cierre: de «${tv}» a «${tn}»`)
  const dv = duracionLinea(vieja)
  const dn = duracionLinea(nueva)
  if (dv !== dn) sale.push(`duración: de ${seg(dv)} s a ${seg(dn)} s`)
  return sale
}

const llaveDelTramo = (c: { video_id: string; desde: number; hasta: number }) => `${c.video_id}@${r2(c.desde)}-${r2(c.hasta)}`
const duracionLista = (l: Pick<ListaDeCortes, 'linea'>) => r2(l.linea.reduce((s, c) => s + Math.max(0, c.hasta - c.desde), 0))

/** «qué cambió» del grabado, comparando la lista de cortes con la nueva: tramos quitados y nuevos, orden, gancho, cierre y duración */
export function queCambioDeLaLista(vieja: Pick<ListaDeCortes, 'linea' | 'gancho' | 'cierre'>, nueva: Pick<ListaDeCortes, 'linea' | 'gancho' | 'cierre'>): string[] {
  const sale: string[] = []
  const kv = vieja.linea.map(llaveDelTramo)
  const kn = nueva.linea.map(llaveDelTramo)
  for (const [i, c] of vieja.linea.entries()) if (!kn.includes(kv[i])) sale.push(`se quitó el tramo ${c.orden} (${c.video_id}, ${seg(c.desde)}–${seg(c.hasta)} s)${c.dice ? `: «${c.dice}»` : ''}`)
  for (const [i, c] of nueva.linea.entries()) if (!kv.includes(kn[i])) sale.push(`tramo nuevo ${c.orden} (${c.video_id}, ${seg(c.desde)}–${seg(c.hasta)} s)${c.dice ? `: «${c.dice}»` : ''}`)
  const comunesViejos = kv.filter((k) => kn.includes(k))
  const comunesNuevos = kn.filter((k) => kv.includes(k))
  if (comunesViejos.join('|') !== comunesNuevos.join('|')) sale.push('cambió el orden de los tramos que se quedan')
  const gv = vieja.gancho?.texto ?? null
  const gn = nueva.gancho?.texto ?? null
  if (gv !== gn) sale.push(gn === null ? 'se quitó el gancho' : gv === null ? `gancho nuevo: «${gn}»` : `gancho: de «${gv}» a «${gn}»`)
  const cv = vieja.cierre?.texto ?? null
  const cn = nueva.cierre?.texto ?? null
  if (cv !== cn) sale.push(cn === null ? 'se quitó el cierre' : cv === null ? `cierre nuevo: «${cn}»` : `cierre: de «${cv}» a «${cn}»`)
  const dv = duracionLista(vieja)
  const dn = duracionLista(nueva)
  if (dv !== dn) sale.push(`duración: de ${seg(dv)} s a ${seg(dn)} s`)
  return sale
}

const lineaLegible = (l: LineaDeLaPieza): string => [
  `- Clips ya pagados, en su orden (plano · segundos): ${l.clips.map((c) => `${c.n} · ${seg(c.cortar_a_s)} s`).join(' → ')} (total ${seg(duracionLinea(l))} s)`,
  l.textos.length ? `- Textos: ${l.textos.map((t) => `«${t.texto}» ${seg(t.desde)}–${seg(t.hasta)} s`).join(' · ')}` : '- Textos: ninguno',
  l.cierre ? `- Cierre: «${l.cierre.titular}» desde ${seg(l.cierre.desde)} s` : '- Cierre: ninguno',
].join('\n')

/**
 * el pedido al editor: el comentario de Emilio TAL CUAL, la línea vigente y (grabado) el material. Los caminos, sus límites y el formato.
 * Las reglas del oficio viven en su identidad (`video-editor.md`, «Cómo atiendes «Pedir cambios»»); aquí solo va lo de esta pieza.
 */
export function tareaDelCambio(o: {
  pedido: string; red: string; formato: string; contrato: string
  linea?: LineaDeLaPieza; lista?: ListaDeCortes; material?: MaterialDelClip[]; devolucion?: string; errorDeFormato?: string
}): string {
  const grabado = !!o.lista
  return [
    `## Lo que pidió el dueño (tal cual)\n«${o.pedido.trim()}»`,
    `## La pieza de hoy\nUn ${o.formato} para ${o.red}.`,
    grabado
      ? `## La lista de cortes vigente\n${JSON.stringify(o.lista)}`
      : `## La línea de tiempo vigente\n${o.linea ? lineaLegible(o.linea) : '(no hay línea guardada)'}`,
    ...(grabado && o.material?.length ? [`## El material grabado (${o.material.length} clips)\n${o.material.map((m) => clipLegible(m)).join('\n\n')}`] : []),
    [
      '## Tu trabajo',
      'Decide cómo atender el pedido y responde con UNO de estos caminos:',
      grabado
        ? '- `montaje`: lo resuelves con el material que ya existe. Devuelve la lista de cortes NUEVA y entera en `lista` (mismo formato que la vigente). Cuesta US$ 0: no se genera nada.'
        : '- `montaje`: lo resuelves con los clips ya pagados (reordenar, acortar o quitar; nunca alargar ni agregar uno nuevo) y con los textos y el cierre. Devuelve la línea NUEVA y entera en `linea`. Cuesta US$ 0.',
      '- `encargo`: hace falta algo que no existe (una toma, un plano). Di qué y para qué en `encargo`; se cotiza y el dueño decide antes de gastar.',
      '- `mesa`: el pedido cambia la idea de la pieza. Di por qué en `motivo`; se cotiza y el dueño decide antes de gastar.',
      'En `que_hace`, una línea por cosa que haces o propones. No pongas costos: los pone el sistema.',
    ].join('\n'),
    ...(o.devolucion ? [o.devolucion] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
}
