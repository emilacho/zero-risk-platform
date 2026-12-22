/**
 * 22-dic · Sprint 4 · S4-14 (f) · «MIRAR EN EL CELULAR» DENTRO DE LA REVISIÓN DE CALIDAD (13), sin parada nueva (CC5).
 * Decisión de Emilio 15:02Z (literal): «"mirar en el celular" dentro de la revisión de calidad (13), sin parada nueva».
 * Regla del sprint: juzgar es del agente, verificar lo exacto es del código.
 *  · JUZGA EL AGENTE que ya mira el video (`mirada.ts`): una sección más en su tarea, la de verlo como quien lo recibe en un teléfono.
 *  · MIDE EL CÓDIGO lo exacto: cuánto dura cada texto en pantalla contra cuántas palabras tiene (el tiempo de leerlo).
 *    Ficha de SUGERENCIA en el paso de cuadros, como las demás medidas: nunca frena.
 * El tamaño mínimo del texto y la franja segura de abajo ya los pone el motor al dibujar (`video-html.ts`): aquí no se repiten.
 * Detrás de `limites.video.mirar_en_el_celular` (solo `true`); apagado, la tarea y las fichas quedan como hoy. Puro.
 */
import type { TextoDelPlano } from '../../../../packages/carousel-engine/src/video-html'
import type { Plantilla } from '../tipos'
import type { FichaDeMedida } from './medidas'

/** cuántas palabras por segundo se alcanzan a leer en un texto que pasa (≈ 180 por minuto) */
export const PALABRAS_POR_SEGUNDO_DE_LECTURA = 3
/** debajo de esto un texto no se alcanza a leer aunque sea de una palabra (s) */
export const SEGUNDOS_MINIMOS_DE_UN_TEXTO = 1

export const mirarEnElCelularEncendido = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { mirar_en_el_celular?: unknown }).mirar_en_el_celular === true

/** la sección que se suma a la tarea del agente que mira (solo encendido) */
export function seccionDelCelular(o: { red: string; formato: string }): string {
  return [
    '## Míralo en el celular',
    `Los cuadros son lo que verá en un teléfono quien recibe este ${o.formato} en ${o.red}, en una pantalla chica y de pasada. Juzga como esa persona, sin agrandar la imagen:`,
    '- ¿cada texto se lee de un vistazo a ese tamaño, contra lo que tiene detrás?',
    '- ¿algo importante (una cara, el producto, un texto) queda arriba, donde va la cabecera de la app, o en el borde de abajo y la columna de la derecha, donde van los botones y el pie?',
    '- ¿algún detalle del que depende la historia se pierde en una pantalla chica (algo muy pequeño, muy lejos o muy rápido)?',
    'Si algo falla, dilo en el plano donde se ve, como cualquier otra falta.',
  ].join('\n')
}

const palabras = (t: string): number => t.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length
const r1 = (x: number) => Math.round(x * 10) / 10

/** lo exacto: cada texto dibujado, ¿dura lo que hace falta para leerlo? (palabras ÷ PALABRAS_POR_SEGUNDO, nunca menos de SEGUNDOS_MINIMOS) */
export function fichasDelCelular(textos: ReadonlyArray<TextoDelPlano> | null | undefined): FichaDeMedida[] {
  const out: FichaDeMedida[] = []
  for (const t of textos ?? []) {
    if (!t || typeof t.desde !== 'number' || typeof t.hasta !== 'number' || !Number.isFinite(t.desde) || !Number.isFinite(t.hasta)) continue
    const txt = String(t.texto ?? '').trim()
    const n = palabras(txt)
    if (!n) continue
    const dura = r1(t.hasta - t.desde)
    const hace_falta = r1(Math.max(SEGUNDOS_MINIMOS_DE_UN_TEXTO, n / PALABRAS_POR_SEGUNDO_DE_LECTURA))
    if (dura >= hace_falta) continue
    out.push({
      que: `el texto «${txt}» tiene ${n} ${n === 1 ? 'palabra' : 'palabras'} y está ${dura} s en pantalla: en el celular no alcanza a leerse (hacen falta ${hace_falta} s)`,
      contra: `lectura en el celular: ${PALABRAS_POR_SEGUNDO_DE_LECTURA} palabras por segundo, nunca menos de ${SEGUNDOS_MINIMOS_DE_UN_TEXTO} s`,
      propuesta: 'acortar el texto o dejarlo más tiempo en pantalla',
    })
  }
  return out
}
