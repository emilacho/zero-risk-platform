/**
 * SPRINT 3 · M9 · FRASES QUE SUENAN A IA (29-nov · GO Lenovo a CC2 · informe de mejoras M9: «se buscan con una lista»).
 * Lo exacto (si la frase está o no) lo hace el código; si el texto suena falso para ESTA marca lo juzga el agente o la JEFATURA. Por eso solo AVISA
 * (sugerencia) y nunca reescribe ni frena. La lista es del estudio y vale para cualquier cliente; la plantilla puede sumar o quitar frases
 * (`limites.frases_de_ia: { sumar?: string[], quitar?: string[] }`). Puro.
 */

/** muletillas típicas de texto generado (en español; normalizadas sin tildes al comparar) */
export const FRASES_QUE_SUENAN_A_IA: readonly string[] = [
  'en el mundo de hoy',
  'en la era digital',
  'en un mundo donde',
  'sumérgete',
  'descubre el secreto',
  'descubre la magia',
  'eleva tu',
  'al siguiente nivel',
  'lleva tu experiencia',
  'desbloquea',
  'una experiencia unica',
  'experiencia inigualable',
  'sin precedentes',
  'revoluciona',
  'transforma tu vida',
  'imagina un mundo',
  'alguna vez te has preguntado',
  'no es solo',
  'mas que un',
  'un viaje de',
  'embarcate',
  'cabe destacar',
  'en definitiva',
  'sin lugar a dudas',
  'el aliado perfecto',
  'la combinacion perfecta',
  'potencia tu',
]

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[¡!¿?.,;:«»"“”()]/g, ' ').replace(/\s+/g, ' ').trim()

/** la lista vigente: la del estudio + lo que sume la plantilla − lo que quite (normalizada, sin repetir) */
export function frasesDeIA(limites: Record<string, unknown> | null | undefined): string[] {
  const d = (limites?.frases_de_ia ?? {}) as { sumar?: unknown; quitar?: unknown }
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string' && y.trim() !== '').map(norm) : [])
  const quitar = new Set(lista(d.quitar))
  return [...new Set([...FRASES_QUE_SUENAN_A_IA.map(norm), ...lista(d.sumar)])].filter((f) => f && !quitar.has(f))
}

/** las frases de la lista que aparecen en el texto (palabra completa, sin tildes ni mayúsculas) */
export function frasesEncontradas(texto: string, lista: readonly string[]): string[] {
  const t = ` ${norm(texto)} `
  return lista.filter((f) => t.includes(` ${f} `))
}
