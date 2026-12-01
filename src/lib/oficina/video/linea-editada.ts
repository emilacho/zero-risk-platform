/**
 * LA LÍNEA EDITADA · Sprint 3 · M11a (CC4 · OK de Emilio al boceto 29-nov 14:07Z · US$ 0).
 *
 * El dueño corrige la pieza ya filmada en la línea de tiempo y pide «Rearmar». Antes de volver a unir y componer, la línea que mandó se revisa contra la
 * ORIGINAL (la que guardó la composición, `LineaDeLaPieza`). Rearmar es gratis SOLO si no pide nada que haya que pagar:
 *  · los clips son los YA PAGADOS (por su número y su dirección): se pueden reordenar, acortar o quitar, nunca agregar uno nuevo ni alargarlo más allá de
 *    su corte original (filmar más = otro encargo, con su cotización);
 *  · cada clip dura al menos `SEGUNDOS_MINIMOS_DEL_CLIP` y queda al menos uno;
 *  · los textos van dentro de la pieza nueva (desde < hasta, sin pasar del final) y no vienen vacíos; el cierre empieza antes del final;
 *  · si cambió el orden o algún corte, los subtítulos viejos ya no calzan con la voz: se vuelven a transcribir (en nuestro servicio, gratis) y se avisa.
 * Pura: no llama a nadie. Dice qué está mal con todas las razones juntas, o devuelve la línea lista para rearmar.
 */
import type { LineaDeLaPieza } from './motor-composicion'

export const SEGUNDOS_MINIMOS_DEL_CLIP = 1
/** el artefacto de la versión rearmada: `{ linea: LineaDeLaPieza, desde_encargo }` · con él, el paso `video` no llama al proveedor (todo es reutilizado, US$ 0) y el motor salta agentes y jefatura */
export { ARTEFACTO_REARMADO } from '../tipos'

export type LineaRevisada =
  | { ok: true; linea: LineaDeLaPieza; segundos: number; cambian_los_clips: boolean; avisos: string[] }
  | { ok: false; errores: string[] }

const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const redondo = (x: number) => Math.round(x * 1000) / 1000

/** revisa la línea que mandó el dueño contra la que se compuso */
export function revisarLineaEditada(original: LineaDeLaPieza, editada: unknown): LineaRevisada {
  const e = (editada && typeof editada === 'object' ? editada : {}) as Partial<Record<keyof LineaDeLaPieza, unknown>>
  const errores: string[] = []
  const pagados = new Map(original.clips.map((c) => [c.n, c]))

  // ── los clips: solo los pagados, sin repetir, sin alargar
  const clipsCrudos = Array.isArray(e.clips) ? e.clips : []
  if (!clipsCrudos.length) errores.push('la pieza tiene que quedar con al menos un clip')
  const vistos = new Set<number>()
  const clips: LineaDeLaPieza['clips'] = []
  for (const [i, x] of clipsCrudos.entries()) {
    const c = (x && typeof x === 'object' ? x : {}) as { n?: unknown; url?: unknown; cortar_a_s?: unknown }
    const pagado = numero(c.n) ? pagados.get(c.n) : undefined
    if (!pagado) { errores.push(`el clip ${i + 1} no es uno de los ya filmados: para un plano nuevo hace falta filmarlo (con su cotización)`); continue }
    if (vistos.has(pagado.n)) { errores.push(`el plano ${pagado.n} aparece dos veces: cada clip pagado va una sola vez`); continue }
    vistos.add(pagado.n)
    if (c.url !== undefined && c.url !== pagado.url) { errores.push(`el plano ${pagado.n} no trae la dirección de su clip pagado`); continue }
    if (!pagado.url) { errores.push(`el plano ${pagado.n} no tiene guardada la dirección de su clip: no se puede volver a unir`); continue }
    if (!numero(c.cortar_a_s)) { errores.push(`el plano ${pagado.n} no dice cuántos segundos dura`); continue }
    if (c.cortar_a_s < SEGUNDOS_MINIMOS_DEL_CLIP) { errores.push(`el plano ${pagado.n} queda en ${c.cortar_a_s} s: el mínimo es ${SEGUNDOS_MINIMOS_DEL_CLIP} s`); continue }
    if (c.cortar_a_s > pagado.cortar_a_s + 1e-9) { errores.push(`el plano ${pagado.n} pide ${c.cortar_a_s} s y su clip pagado da ${pagado.cortar_a_s} s: alargarlo es filmar de nuevo`); continue }
    clips.push({ n: pagado.n, url: pagado.url, cortar_a_s: redondo(c.cortar_a_s) })
  }
  const segundos = redondo(clips.reduce((s, c) => s + c.cortar_a_s, 0))
  // con un clip mal, el largo de la pieza no se sabe todavía: no se miden textos ni cierre contra él (sería una razón falsa encima de la verdadera)
  const largoSabido = errores.length === 0

  // ── los textos: dentro de la pieza nueva y con palabras
  const textos: LineaDeLaPieza['textos'] = []
  for (const [i, x] of (Array.isArray(e.textos) ? e.textos : []).entries()) {
    const t = (x && typeof x === 'object' ? x : {}) as { desde?: unknown; hasta?: unknown; texto?: unknown }
    const texto = typeof t.texto === 'string' ? t.texto.trim() : ''
    if (!texto) { errores.push(`el texto ${i + 1} está vacío: si no va, se quita`); continue }
    if (!numero(t.desde) || !numero(t.hasta) || t.desde < 0 || t.hasta <= t.desde) { errores.push(`el texto ${i + 1} («${texto}») no tiene un tramo válido (desde antes que hasta)`); continue }
    if (largoSabido && t.hasta > segundos + 1e-9) { errores.push(`el texto ${i + 1} («${texto}») termina en ${t.hasta} s y la pieza dura ${segundos} s`); continue }
    textos.push({ desde: redondo(t.desde), hasta: redondo(t.hasta), texto })
  }

  // ── el cierre: el de la marca, editable en sus palabras, empezando antes del final
  let cierre: LineaDeLaPieza['cierre'] = null
  if (e.cierre !== null && e.cierre !== undefined) {
    const c = (typeof e.cierre === 'object' ? e.cierre : {}) as Record<string, unknown>
    const titular = typeof c.titular === 'string' ? c.titular.trim() : ''
    if (!titular) errores.push('el cierre no tiene titular: si no va, se quita el cierre')
    else if (!numero(c.desde) || c.desde < 0 || (largoSabido && c.desde >= segundos)) errores.push(`el cierre empieza en ${String(c.desde)} s y la pieza dura ${segundos} s`)
    else cierre = { ...(original.cierre ?? {}), ...(c as object), titular, desde: redondo(c.desde) } as LineaDeLaPieza['cierre']
  }

  if (errores.length) return { ok: false, errores }

  const cambian_los_clips = clips.length !== original.clips.length || clips.some((c, i) => c.n !== original.clips[i].n || c.cortar_a_s !== original.clips[i].cortar_a_s)
  const avisos: string[] = []
  let subtitulos = original.subtitulos
  if (cambian_los_clips && subtitulos) {
    subtitulos = null
    avisos.push('cambió el orden o el largo de los clips: los subtítulos se vuelven a sacar de la voz del video rearmado')
  }
  return { ok: true, linea: { version: 1, relacion: original.relacion, resolucion: original.resolucion, clips, textos, cierre, subtitulos }, segundos, cambian_los_clips, avisos }
}
