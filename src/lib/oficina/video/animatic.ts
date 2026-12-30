/**
 * 22-dic · SPRINT IMPLEMENTAR · c) ANIMATIC (CC5 con CC3) · el video de IMÁGENES FIJAS de cada propuesta, con los tiempos de la voz.
 * Reparto acordado (Lenovo 22-dic 01:15Z, CC3 00:11Z): CC3 deja por propuesta `animatic_sonido` = { id, segundos, planos: [{ n, desde, hasta }], mezcla }
 * (los tiempos los manda la voz; la mezcla es la que acepta el unidor). Aquí: cada plano muestra SU imagen clave del borrador durante su tramo, y
 * el pedido al unidor lleva esa misma mezcla (una sola pasada, US$ 0).
 * Puro: sin red, sin base. Nada se adivina: un plano sin imagen, tiempos que no encadenan o una duración que no cuadra NO arman animatic (se dice por qué).
 */
import type { ImagenesClaveDeLaPropuesta } from './imagen-clave'
import type { MezclaDelUnidor } from './mezcla'

/** el artefacto que deja el paso de CC3 (contrato CC3 22-dic 00:11Z) */
export const ARTEFACTO_ANIMATIC_SONIDO = 'animatic_sonido'
export interface TramoDelAnimatic { n: number; desde: number; hasta: number }
export interface SonidoDelAnimatic { id: string; segundos: number; planos: TramoDelAnimatic[]; mezcla: MezclaDelUnidor }

/** lo que acepta el unidor para una imagen fija (`MIN_SEGUNDOS_DE_UN_CORTE` y `MAX_CLIPS` de services/agent-runner/src/lib/video-unir.ts) */
export const MIN_SEGUNDOS_DE_UN_CUADRO = 0.4
export const MAX_CUADROS = 30
/** la holgura entre tramos y con la duración total (redondeos de la voz medida) */
export const HOLGURA_S = 0.05

export interface CuadroDelAnimatic { url: string; segundos: number; imagen: true; n: number }
export type AnimaticArmado = { ok: true; id: string; clips: CuadroDelAnimatic[]; segundos: number; mezcla: MezclaDelUnidor } | { ok: false; id: string; errores: string[] }

const r3 = (x: number) => Math.round(x * 1000) / 1000
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)

/**
 * Los cuadros de UNA propuesta: los tramos en orden (empiezan en 0 y cada uno donde terminó el anterior), cada uno con la imagen de su plano.
 * Un plano con dos cuadros (arranque y cierre) parte su tramo a la mitad, si cada mitad llega al mínimo; si no, solo el arranque.
 */
export function armarAnimatic(imagenes: Pick<ImagenesClaveDeLaPropuesta, 'id' | 'planos'>, sonido: SonidoDelAnimatic): AnimaticArmado {
  const id = sonido.id
  const errores: string[] = []
  if (imagenes.id !== sonido.id) return { ok: false, id, errores: [`las imágenes son de la propuesta ${imagenes.id} y el sonido de la ${sonido.id}`] }
  const tramos = Array.isArray(sonido.planos) ? [...sonido.planos].sort((a, b) => Number(a.desde) - Number(b.desde)) : []
  if (!tramos.length) return { ok: false, id, errores: ['el sonido no trae tramos'] }
  const porPlano = new Map(imagenes.planos.map((p) => [p.n, p]))
  const clips: CuadroDelAnimatic[] = []
  let fin = 0
  for (const t of tramos) {
    const desde = num(t.desde), hasta = num(t.hasta)
    // sin números no hay cadena que medir: lo que sigue sería ruido
    if (desde === null || hasta === null) return { ok: false, id, errores: [...errores, `plano ${t.n}: tiempos que no son números`] }
    if (Math.abs(desde - fin) > HOLGURA_S) errores.push(`plano ${t.n}: empieza en ${desde} s y el anterior termina en ${r3(fin)} s`)
    const largo = r3(hasta - desde)
    fin = hasta
    if (largo < MIN_SEGUNDOS_DE_UN_CUADRO) { errores.push(`plano ${t.n}: dura ${largo} s (mínimo ${MIN_SEGUNDOS_DE_UN_CUADRO} s)`); continue }
    const img = porPlano.get(t.n)
    const cuadros = img ? (img.imagenes?.length ? img.imagenes : [img.url]).filter((u) => typeof u === 'string' && u.length > 0) : []
    if (!cuadros.length) { errores.push(`plano ${t.n}: no tiene imagen clave`); continue }
    if (cuadros.length >= 2 && largo / 2 >= MIN_SEGUNDOS_DE_UN_CUADRO) {
      const mitad = r3(largo / 2)
      clips.push({ url: cuadros[0], segundos: mitad, imagen: true, n: t.n }, { url: cuadros[1], segundos: r3(largo - mitad), imagen: true, n: t.n })
    } else clips.push({ url: cuadros[0], segundos: largo, imagen: true, n: t.n })
  }
  const total = r3(clips.reduce((s, c) => s + c.segundos, 0))
  if (Math.abs(fin - Number(sonido.segundos)) > HOLGURA_S) errores.push(`los tramos terminan en ${r3(fin)} s y el sonido dura ${sonido.segundos} s`)
  if (clips.length > MAX_CUADROS) errores.push(`son ${clips.length} cuadros (el unidor acepta hasta ${MAX_CUADROS})`)
  if (errores.length) return { ok: false, id, errores }
  return { ok: true, id, clips, segundos: total, mezcla: sonido.mezcla }
}

/** el pedido al unidor (puerto `unir`): los cuadros sin su número de plano, la proporción de la red y la mezcla de CC3 */
export function pedidoDelAnimatic(a: Extract<AnimaticArmado, { ok: true }>, o: { relacion: string; resolucion: string }) {
  return { clips: a.clips.map(({ url, segundos, imagen }) => ({ url, segundos, imagen })), relacion: o.relacion, resolucion: o.resolucion, mezcla: a.mezcla }
}
