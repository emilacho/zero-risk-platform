/**
 * SPRINT 3 · M17 · la biblioteca del estudio entera: las fichas propias (`fichas.ts`) y las que se leen de otros catálogos (`de-otros-catalogos.ts`: hoy
 * los estilos M3; los efectos M4c cuando estén publicados). Puro.
 */
import { CLASES_DE_FICHA, NOMBRE_DE_LA_CLASE, fichaLegible, lineaDelIndice, problemasDeLaBiblioteca, type FichaDelEstudio } from './ficha'
import { FICHAS_DEL_ESTUDIO } from './fichas'
import { fichasDeOtrosCatalogos } from './de-otros-catalogos'
import type { EstiloDelCatalogo } from '../video/estilos'
import { FICHAS_DE_GANCHO } from './ganchos'
import { FICHAS_DE_MOTION } from './motion'

export * from './ficha'
export { FICHAS_DEL_ESTUDIO } from './fichas'
export { FICHAS_DE_GANCHO } from './ganchos'
export { FICHAS_DE_MOTION } from './motion'
export { fichaDeEstilo, fichasDeOtrosCatalogos } from './de-otros-catalogos'

/** todas las fichas de la biblioteca (las propias, las de otros catálogos y las extra), en el orden de sus clases.
 *  `estilos`: el catálogo de estilos de la plantilla (`limites.video.estilos`, el mismo que lee el traductor); sin él, el del estudio (🟡 de CC6 21:53Z) */
export function bibliotecaDelEstudio(extra: readonly FichaDelEstudio[] = [], estilos?: readonly EstiloDelCatalogo[]): FichaDelEstudio[] {
  const todas = [...FICHAS_DEL_ESTUDIO, ...FICHAS_DE_GANCHO, ...FICHAS_DE_MOTION, ...fichasDeOtrosCatalogos(estilos), ...extra]
  return CLASES_DE_FICHA.flatMap((c) => todas.filter((f) => f.clase === c))
}

/** el índice legible (una línea por ficha, agrupado por clase): lo que recibe la mesa como paleta y lo que ve Emilio. Vacío si no hay fichas */
export function indiceDeLaBiblioteca(fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string {
  return CLASES_DE_FICHA.map((c) => {
    const de = fichas.filter((f) => f.clase === c)
    return de.length ? [`### ${NOMBRE_DE_LA_CLASE[c][0].toUpperCase()}${NOMBRE_DE_LA_CLASE[c].slice(1)}`, ...de.map(lineaDelIndice)].join('\n') : ''
  }).filter(Boolean).join('\n\n')
}

/** la ficha entera de un id que la mesa citó en su «Por qué» (para el director, M14 · pedido de CC1 21:12Z); null si el id no está en la biblioteca
 *  (algo que la mesa propuso fuera de la paleta: lo juzga el director por el «Por qué», sin ficha). Puro */
export function fichaLegiblePorId(id: string, fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string | null {
  const f = fichas.find((x) => x.id === id.trim())
  return f ? fichaLegible(f) : null
}

/** los ids de la biblioteca que un texto nombra (el «Por qué» de una propuesta), en el orden en que aparecen y sin repetir. Un id cuenta entero: `historia`
 *  no se lee dentro de `historias` ni de `mi_historia`. Puro */
export function fichasCitadas(texto: string, fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string[] {
  const hallados: Array<{ id: string; en: number }> = []
  for (const f of fichas) {
    const m = new RegExp(`(?<![a-z0-9_])${f.id}(?![a-z0-9_])`).exec(texto.toLowerCase())
    if (m) hallados.push({ id: f.id, en: m.index })
  }
  return [...new Set(hallados.sort((a, b) => a.en - b.en).map((h) => h.id))]
}

/** cómo se usa la biblioteca: una paleta para crear, no un menú (Emilio 30-nov 17:30Z) */
export const COMO_SE_USA_LA_BIBLIOTECA =
  'Es una paleta para crear, no un menú ni un reglamento: combina fichas, adáptalas o propone algo que no esté aquí. Elige por lo que pide esta pieza (el brief, el manual, el material del cliente). Solo los ⛔ son límites: lo que no se puede hacer sin ese material real y la regla de no inventar. Lo que el manual del cliente o la guía de la campaña dejan fijo manda sobre la paleta. Los ganchos son fórmulas para el gancho único de la pieza: tómalos, mézclalos o inventa otro. Si usas una ficha, nómbrala por su id en el «Por qué» y di por qué sirve aquí; quien revisa lee esa ficha entera.'

/** la sección de la biblioteca para un turno de la mesa de video: el índice, no las fichas enteras (las enteras van al director, solo las citadas). Vacía sin fichas */
export function seccionDeLaBibliotecaDelEstudio(fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string {
  const indice = indiceDeLaBiblioteca(fichas)
  return indice ? ['## Biblioteca del estudio (paleta, no menú)', COMO_SE_USA_LA_BIBLIOTECA, '', indice].join('\n') : ''
}

export { problemasDeLaBiblioteca }
