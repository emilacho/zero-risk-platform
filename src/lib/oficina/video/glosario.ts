/**
 * 22-dic · Sprint 4 · S4-14 «glosario de nombres de la marca al transcribir», LA PARTE QUE FALTABA (CC5 · propuesta 20:43Z, sin respuesta en una vuelta).
 * Ya existía (E2 · 10-dic): el oído recibe el nombre del cliente, su cuenta y sus productos (`vocabularioDeLaMarca`).
 * Aquí se suman, encendido, las dos fuentes que no llegaban:
 *  · el «vocabulario de la marca» del brief (`vocabulario_obligatorio`): las palabras que la pieza TIENE que decir;
 *  · los nombres propios de la Locución (lo que la voz va a leer): nombres de personas y lugares que el 16-dic se oyeron mal aun con vocabulario.
 * Lo de siempre va PRIMERO (nunca lo desplaza lo nuevo) y sin repetidos (sin mayúsculas). Aquí no se recorta nada (G9): el servicio del oído ya
 * limita lo que entra (`services/render-html/src/oido.ts`: 80 palabras, 600 caracteres) respetando el orden, así que lo de siempre entra primero.
 * Detrás de `limites.video.glosario_ampliado` (solo `true`); apagado, el oído recibe lo de hoy. Puro.
 */
import type { Plantilla } from '../tipos'
import { vocabularioDeLaMarca } from './subtitulado'

export const glosarioAmpliadoEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites?.video ?? {}) as { glosario_ampliado?: unknown }).glosario_ampliado === true

const FIN_DE_FRASE = /[.!?…:]["'»)\]]*$/
const BORDES = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu

/** los nombres propios de un texto: palabras con mayúscula inicial que NO abren frase (la primera de cada frase no se sabe si es nombre) */
export function nombresPropios(texto: string | null | undefined): string[] {
  const out: string[] = []
  let abre = true
  for (const crudo of String(texto ?? '').split(/\s+/)) {
    if (!crudo) continue
    const p = crudo.replace(BORDES, '')
    if (p && !abre && /^\p{Lu}/u.test(p)) out.push(p)
    // una palabra que es solo signos («—») no abre ni cierra frase
    if (p) abre = FIN_DE_FRASE.test(crudo)
  }
  return out
}

/** el glosario que va al oído: lo de siempre y, encendido, el vocabulario del brief y los nombres de la Locución · sin repetidos y sin recortar (el tope lo pone el oído, en orden) */
export function glosarioParaElOido(o: {
  F: Parameters<typeof vocabularioDeLaMarca>[0]
  ampliado: boolean
  vocabulario_del_brief?: ReadonlyArray<string> | null
  locucion?: string | null
}): string[] {
  const base = vocabularioDeLaMarca(o.F)
  if (!o.ampliado) return base
  const vistos = new Set(base.map((x) => x.toLowerCase()))
  const out = [...base]
  for (const x of [...(o.vocabulario_del_brief ?? []), ...nombresPropios(o.locucion)]) {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''
    const k = t.toLowerCase()
    if (!t || vistos.has(k)) continue
    vistos.add(k)
    out.push(t)
  }
  return out
}
