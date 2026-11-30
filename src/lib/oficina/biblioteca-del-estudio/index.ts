/**
 * SPRINT 3 · M17 · la biblioteca del estudio entera: las fichas propias (`fichas.ts`) y, desde M17b, las que se leen de sus catálogos
 * (estilos M3, guía M15, efectos M4c, voz M5, sonido M6). Puro.
 */
import { CLASES_DE_FICHA, NOMBRE_DE_LA_CLASE, lineaDelIndice, problemasDeLaBiblioteca, type FichaDelEstudio } from './ficha'
import { FICHAS_DEL_ESTUDIO } from './fichas'

export * from './ficha'
export { FICHAS_DEL_ESTUDIO } from './fichas'

/** todas las fichas de la biblioteca, en el orden de sus clases */
export function bibliotecaDelEstudio(extra: readonly FichaDelEstudio[] = []): FichaDelEstudio[] {
  const todas = [...FICHAS_DEL_ESTUDIO, ...extra]
  return CLASES_DE_FICHA.flatMap((c) => todas.filter((f) => f.clase === c))
}

/** el índice legible (una línea por ficha, agrupado por clase): lo que recibe la mesa como paleta y lo que ve Emilio. Vacío si no hay fichas */
export function indiceDeLaBiblioteca(fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string {
  return CLASES_DE_FICHA.map((c) => {
    const de = fichas.filter((f) => f.clase === c)
    return de.length ? [`### ${NOMBRE_DE_LA_CLASE[c][0].toUpperCase()}${NOMBRE_DE_LA_CLASE[c].slice(1)}`, ...de.map(lineaDelIndice)].join('\n') : ''
  }).filter(Boolean).join('\n\n')
}

export { problemasDeLaBiblioteca }
