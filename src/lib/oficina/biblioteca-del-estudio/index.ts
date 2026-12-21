/**
 * SPRINT 3 · M17 · la biblioteca del estudio entera: las fichas propias (`fichas.ts`) y las que se leen de otros catálogos (`de-otros-catalogos.ts`: hoy
 * los estilos M3; los efectos M4c cuando estén publicados). Puro.
 */
import { CLASES_DE_FICHA, NOMBRE_DE_LA_CLASE, fichaLegible, lineaDelIndice, problemasDeLaBiblioteca, type ClaseDeFicha, type FichaDelEstudio } from './ficha'
import { FICHAS_DEL_ESTUDIO } from './fichas'
import { fichasDeOtrosCatalogos } from './de-otros-catalogos'
import type { EstiloDelCatalogo } from '../video/estilos'
import { FICHAS_DE_GANCHO } from './ganchos'
import { FICHAS_DE_MOTION } from './motion'
import { FICHAS_DE_CAMARA } from './camara'
import { FICHAS_DE_TRANSICION_Y_CIERRE } from './transiciones-y-cierres'

export * from './ficha'
export { FICHAS_DEL_ESTUDIO } from './fichas'
export { FICHAS_DE_GANCHO } from './ganchos'
export { FICHAS_DE_MOTION } from './motion'
export { FICHAS_DE_CAMARA } from './camara'
export { FICHAS_DE_TRANSICION_Y_CIERRE } from './transiciones-y-cierres'
export { fichaDeEstilo, fichasDeOtrosCatalogos } from './de-otros-catalogos'
export { fichaDeVoz, fichasDeVoces, idDeLaFichaDeVoz } from './voces'

/** todas las fichas de la biblioteca (las propias, las de otros catálogos y las extra), en el orden de sus clases.
 *  `estilos`: el catálogo de estilos de la plantilla (`limites.video.estilos`, el mismo que lee el traductor); sin él, el del estudio (🟡 de CC6 21:53Z) */
export function bibliotecaDelEstudio(extra: readonly FichaDelEstudio[] = [], estilos?: readonly EstiloDelCatalogo[]): FichaDelEstudio[] {
  const todas = [...FICHAS_DEL_ESTUDIO, ...FICHAS_DE_GANCHO, ...FICHAS_DE_MOTION, ...FICHAS_DE_CAMARA, ...FICHAS_DE_TRANSICION_Y_CIERRE, ...fichasDeOtrosCatalogos(estilos), ...extra]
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

/** M17e · visto de Emilio (Lenovo 30-nov 22:20Z): las clases que la mesa recibe SIEMPRE en el turno; las demás las pide con `pedir_estudio` cuando las necesita */
export const CLASES_SIEMPRE: readonly ClaseDeFicha[] = ['tipo_de_pieza', 'estructura', 'gancho']
const esDeSiempre = (f: FichaDelEstudio) => CLASES_SIEMPRE.includes(f.clase)

/** cómo se pide el resto de la paleta (la herramienta del tablero `pedir_estudio`) */
export const COMO_SE_PIDE_EL_RESTO =
  'El resto de la paleta se pide cuando lo necesites, con la herramienta `pedir_estudio`: por clase (`clases: ["estilo"]`) te trae el índice de esa clase; por id (`ids: ["cinemagraph"]`) te trae la ficha entera. No cuesta y no se anota en el tablero.'

/** la sección de la biblioteca para un turno de la mesa de video: el índice de las clases de siempre y, del resto, cuántas fichas hay por clase
 *  (las enteras van al director, solo las citadas; la mesa las pide con `pedir_estudio`). Vacía sin fichas */
export function seccionDeLaBibliotecaDelEstudio(fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): string {
  if (!fichas.length) return ''
  const indice = indiceDeLaBiblioteca(fichas.filter(esDeSiempre))
  const resto = CLASES_DE_FICHA.filter((c) => !CLASES_SIEMPRE.includes(c))
    .map((c) => ({ c, n: fichas.filter((f) => f.clase === c).length }))
    .filter((x) => x.n > 0)
    .map((x) => `- \`${x.c}\` · ${NOMBRE_DE_LA_CLASE[x.c]}: ${x.n} ${x.n === 1 ? 'ficha' : 'fichas'}`)
  return [
    '## Biblioteca del estudio (paleta, no menú)', COMO_SE_USA_LA_BIBLIOTECA,
    ...(indice ? ['', indice] : []),
    ...(resto.length ? ['', '### A pedido', COMO_SE_PIDE_EL_RESTO, ...resto] : []),
  ].join('\n')
}

/** máximo de clases y de ids por llamada a `pedir_estudio` (lo demás se pide en otra llamada) */
export const MAX_DEL_PEDIDO_AL_ESTUDIO = 12
const lista = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string').map((v) => v.trim().toLowerCase()).filter(Boolean) : [])

/** lo que la mesa lee al usar `pedir_estudio`: el índice de cada clase pedida y la ficha entera de cada id; lo que no está dice «no consta». Puro */
export function respuestaDelEstudio(pedido: { clases?: unknown; ids?: unknown }, fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): { ok: true; texto: string } | { ok: false; motivo: string } {
  const clases = [...new Set(lista(pedido.clases))], ids = [...new Set(lista(pedido.ids))]
  if (!clases.length && !ids.length) return { ok: false, motivo: `di qué clases (por ejemplo ["estilo"]) o qué ids quieres leer; las clases son: ${CLASES_DE_FICHA.join(', ')}` }
  if (clases.length > MAX_DEL_PEDIDO_AL_ESTUDIO || ids.length > MAX_DEL_PEDIDO_AL_ESTUDIO) return { ok: false, motivo: `pide como máximo ${MAX_DEL_PEDIDO_AL_ESTUDIO} clases y ${MAX_DEL_PEDIDO_AL_ESTUDIO} ids por vez` }
  const partes: string[] = []
  for (const c of clases) {
    const de = fichas.filter((f) => f.clase === c)
    if (!(CLASES_DE_FICHA as readonly string[]).includes(c)) partes.push(`La clase «${c}» no consta. Las clases son: ${CLASES_DE_FICHA.join(', ')}.`)
    else partes.push(de.length ? indiceDeLaBiblioteca(de) : `La clase «${c}» no tiene fichas.`)
  }
  for (const id of ids) {
    const f = fichas.find((x) => x.id === id)
    partes.push(f ? fichaLegible(f) : `\`${id}\`: no consta en la biblioteca.`)
  }
  return { ok: true, texto: partes.join('\n\n') }
}

export { problemasDeLaBiblioteca }
