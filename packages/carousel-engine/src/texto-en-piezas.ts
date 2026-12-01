/**
 * EL TEXTO DE UN PLANO EN PIEZAS · «súmale todo» parte 2b (CC4 · DALE de Emilio 1-dic 08:07Z · US$ 0). Puro.
 *
 * Las recetas de texto de Bang Motion (letra por letra, tipeo, resaltar la palabra, contador) mueven partes del texto, no el texto entero.
 * Para eso la capa `texto-N` se parte en piezas con su propio id, que la línea de animación puede mover:
 *  · por letras: `texto-N-l-K` (K = la letra K del texto, sin contar espacios ni saltos, desde 1);
 *  · por palabras: `texto-N-p-K` (K = la palabra K, desde 1).
 * Un texto se parte SOLO si alguna animación lo pide; sin eso sale como siempre (la huella de la parte 1 no cambia).
 * Las letras de una palabra van juntas en un grupo que no se corta al final de la línea (una palabra nunca se parte en dos renglones).
 *
 * La cifra: «contador» sube un número desde 0 hasta el que dice el texto. Solo se cuenta una cifra que se puede volver a escribir IGUAL
 * (mismo separador de miles, mismos decimales, mismo antes y después): al terminar, la pantalla dice exactamente lo que decía el guion.
 * «1.200» y «1,200» son mil doscientos (tres cifras detrás de un solo separador = miles); «1,5» y «1.5» llevan decimal.
 */
import { escaparHtml } from './anuncio-html'

export type ModoDePiezas = 'letras' | 'palabras'

/** las palabras de un texto, línea por línea (los espacios no cuentan) */
export function palabrasDelTexto(texto: string): string[][] {
  return texto.split('\n').map((l) => l.split(/\s+/).filter(Boolean))
}

/** cuántas piezas tiene el texto en ese modo */
export function cuantasPiezas(texto: string, modo: ModoDePiezas): number {
  const ps = palabrasDelTexto(texto).flat()
  return modo === 'palabras' ? ps.length : ps.reduce((n, p) => n + Array.from(p).length, 0)
}

/** el id de la pieza K (desde 1) de la capa */
export const idDePieza = (capa: string, modo: ModoDePiezas, k: number): string => `${capa}-${modo === 'letras' ? 'l' : 'p'}-${k}`

/** cómo se escribe una cifra (para volver a escribirla igual mientras sube) */
export interface FormatoDeCifra { pre: string; post: string; miles: string; decimal: string; decimales: number }
/** la cifra más alta que se cuenta (más arriba no se sube: se avisa) */
export const CIFRA_MAXIMA = 1e12

/** el número escrito con su formato (el mismo cálculo que hace el motor en la página) */
export function escribirCifra(v: number, f: FormatoDeCifra): string {
  const [ent, dec] = Math.abs(v).toFixed(f.decimales).split('.')
  const conMiles = f.miles ? ent.replace(/\B(?=(\d{3})+(?!\d))/g, f.miles) : ent
  return `${f.pre}${v < 0 ? '-' : ''}${conMiles}${f.decimales ? f.decimal + dec : ''}${f.post}`
}

/** la cifra de una palabra: su valor y su formato · null = no hay cifra, o no se podría volver a escribir igual */
export function cifraDeLaPalabra(palabra: string): { valor: number; formato: FormatoDeCifra } | null {
  const m = /^(\D*)(\d[\d.,]*\d|\d)(\D*)$/.exec(palabra)
  if (!m) return null
  const [, pre, num, post] = m
  const seps = num.replace(/\d/g, '')
  let miles = ''
  let decimal = ''
  if (seps.length) {
    const tipos = new Set(seps)
    if (tipos.size > 1) { decimal = seps[seps.length - 1]; miles = decimal === '.' ? ',' : '.' }
    else if (seps.length > 1 || num.length - num.lastIndexOf(seps) - 1 === 3) miles = seps[0]
    else decimal = seps[0]
  }
  // la parte entera y la decimal (un decimal que se repite no es cifra)
  const partes = decimal ? num.split(decimal) : [num]
  if (partes.length > 2) return null
  const [conSep, dec = ''] = partes
  const entero = miles ? conSep.split(miles).join('') : conSep
  if (!/^\d+$/.test(entero) || (decimal && !/^\d+$/.test(dec)) || dec.length > 4) return null
  const valor = Number(`${entero}${dec ? '.' + dec : ''}`)
  if (!Number.isFinite(valor) || valor > CIFRA_MAXIMA) return null
  const formato: FormatoDeCifra = { pre, post, miles, decimal, decimales: dec.length }
  return escribirCifra(valor, formato) === palabra ? { valor, formato } : null
}

/**
 * el HTML del texto partido en piezas, cada una con su id. Las letras van dentro de un grupo por palabra que no se corta; las palabras con cifra
 * llevan su formato (`data-cifra`) para que el contador la escriba igual. Los saltos de línea se conservan.
 */
export function htmlEnPiezas(capa: string, texto: string, modo: ModoDePiezas): string {
  let k = 0
  return palabrasDelTexto(texto).map((linea) => linea.map((p) => {
    if (modo === 'palabras') {
      const c = cifraDeLaPalabra(p)
      const dato = c ? ` data-cifra="${escaparHtml(JSON.stringify(c.formato))}"` : ''
      return `<span id="${idDePieza(capa, modo, ++k)}" class="pz"${dato}>${escaparHtml(p)}</span>`
    }
    return `<span class="grupo">${Array.from(p).map((l) => `<span id="${idDePieza(capa, modo, ++k)}" class="pz">${escaparHtml(l)}</span>`).join('')}</span>`
  }).join(' ')).join('<br>')
}

/** los ids de las piezas con cifra (las únicas que el contador puede mover) */
export function piezasConCifra(capa: string, texto: string): string[] {
  return palabrasDelTexto(texto).flat().flatMap((p, i) => (cifraDeLaPalabra(p) ? [idDePieza(capa, 'palabras', i + 1)] : []))
}
