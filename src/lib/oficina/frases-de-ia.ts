/**
 * SPRINT 3 · M9 · FRASES QUE SUENAN A IA (29-nov · GO Lenovo a CC2 · informe de mejoras M9: «se buscan con una lista»).
 * Lo exacto (si la frase o la forma está o no) lo hace el código; si el texto suena falso para ESTA marca lo juzga el agente o la JEFATURA. Por eso solo AVISA
 * (sugerencia) y nunca reescribe ni frena. La lista es del estudio y vale para cualquier cliente; la plantilla puede sumar o quitar frases
 * (`limites.frases_de_ia: { sumar?: string[], quitar?: string[] }`). Puro.
 *
 * Fuente del criterio (GO Lenovo 14:07Z · skill candidata #6 de CC5): `coreyhaines31/marketingskills` · commit `2bf95ed` (v2.14.29) · licencia MIT
 * (Copyright (c) 2025 Corey Haines) · `skills/copywriting/references/ai-tells.md` y `skills/ad-creative/SKILL.md` §«No AI Tells». Se LEYÓ y se adaptó al
 * español: no se instaló nada ni se copió el archivo. Su idea central: «la forma de la frase delata más que cualquier palabra» → además de la lista
 * de frases, `formasDeIA` busca las formas exactas (contraste, lista de negaciones, pregunta que se contesta sola, revelación con dos puntos, raya en
 * el texto corto). Lo que es de juicio (ritmo parejo, «de a tres» por reflejo, sujetos abstractos) queda para el agente que mira y la JEFATURA.
 */

/** muletillas típicas de texto generado (en español; normalizadas sin tildes al comparar) */
export const FRASES_QUE_SUENAN_A_IA: readonly string[] = [
  // aperturas y cierres (ai-tells.md «Openers, Closers, and Setups»)
  'en el mundo de hoy',
  'en la era digital',
  'en un mundo donde',
  'en un mundo cada vez',
  'cuando se trata de',
  'imagina un mundo',
  'alguna vez te has preguntado',
  'la verdad es que',
  'lo que nadie te dice',
  'dejame ser claro',
  'vale la pena destacar',
  'cabe destacar',
  'en conclusion',
  'en definitiva',
  'al final del dia',
  'sin lugar a dudas',
  'y eso lo cambia todo',
  // frases de marketing (ai-tells.md «Marketing Phrases»)
  'dile adios a',
  'di adios a',
  'desbloquea',
  'libera el poder',
  'al siguiente nivel',
  'lleva tu experiencia',
  'transforma la forma',
  'transforma tu vida',
  'revoluciona',
  'reimaginado',
  'reinventado',
  'que te mereces',
  'todo lo que necesitas',
  'todo en uno',
  'sin esfuerzo',
  'en solo unos clics',
  'unete a miles',
  'cambia las reglas del juego',
  // lo que ya traía el estudio
  'sumergete',
  'embarcate',
  'descubre el secreto',
  'descubre la magia',
  'eleva tu',
  'potencia tu',
  'una experiencia unica',
  'experiencia inigualable',
  'sin precedentes',
  'no es solo',
  'mas que un',
  'un viaje de',
  'el aliado perfecto',
  'la combinacion perfecta',
]

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const norm = (s: string) => sinTildes(s).replace(/[¡!¿?.,;:«»"“”()]/g, ' ').replace(/\s+/g, ' ').trim()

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

/** una forma de frase que delata texto generado (ai-tells.md «Structural Patterns»), con el porqué corto que va en el aviso */
export interface FormaDeIA { forma: 'contraste' | 'lista_de_negaciones' | 'pregunta_que_se_contesta' | 'revelacion_con_dos_puntos' | 'raya'; que: string }

/**
 * las FORMAS exactas (no palabras): se buscan por patrón, sin tildes ni mayúsculas. `corto`: el texto es corto (pie, texto en pantalla), donde la raya
 * también delata; en lo hablado no se mira la raya. Lo que no es exacto (si suena falso para la marca) no se busca aquí.
 * Quedan fuera a propósito: una sola ausencia («sin costo de envío»), las preguntas en la voz del cliente («¿Tienes prisa? Pide por WhatsApp»).
 */
export function formasDeIA(texto: string, o: { corto: boolean }): FormaDeIA[] {
  const t = sinTildes(texto)
  const halladas: FormaDeIA[] = []
  // 1 · contraste: «no es X, es Y» · «no porque X, sino porque Y» · «no solo X, sino Y» · «menos X, más Y»
  // 30-nov · obs. de CC6: «si no es hoy, es mañana» es una condición, no un contraste (no cuenta con el «si» delante)
  if (/(?<!\bsi )\bno es\b[^.!?\n]{1,60}?[,.;:]\s*(es|sino)\b/.test(t) || /\bno porque\b[^!?\n]{1,80}?[,.;]\s*(sino )?porque\b/.test(t) || /\bno (solo|solamente)\b[^.!?\n]{1,60}?\bsino\b/.test(t) || /\bmenos\s+\S+[^.!?\n]{0,30}?,\s*mas\s+\S+/.test(t))
    halladas.push({ forma: 'contraste', que: 'arma un contraste («no es X, es Y»): dice lo que no es para revelar lo que es; mejor decir Y directo, con su razón' })
  // 2 · lista de negaciones: tres o más «sin…» / «no…» / «cero…» seguidos
  if (/(?:^|[\s.,;:¡!])(sin|no|cero)\s+[^,.;\n]{1,40}?(?:[,.;]\s*(?:y\s+)?|\s+y\s+)(sin|no|cero)\s+[^,.;\n]{1,40}?(?:[,.;]\s*(?:y\s+)?|\s+y\s+)(sin|no|cero)\s+\S/.test(t))
    halladas.push({ forma: 'lista_de_negaciones', que: 'define por lo que falta («sin X, sin Y, sin Z»): mejor decir lo que sí pasa; una sola ausencia que importe está bien' })
  // 3 · pregunta que rotula lo propio y se contesta sola: «¿El resultado? …» · «¿Lo mejor? …» · «¿Por qué importa? …»
  if (/¿\s*(el resultado|lo mejor|la clave|el secreto|el truco|la trampa|la diferencia|por que importa|por que es importante|y lo mejor)\s*\?\s*\S/.test(t))
    halladas.push({ forma: 'pregunta_que_se_contesta', que: 'hace una pregunta y se la contesta («¿El resultado? …»): mejor quitar la pregunta y dejar la respuesta' })
  // 4 · revelación con dos puntos: «Lo mejor: …» · «El secreto: …» · «Una palabra: …»
  if (/(?:^|[\s.¡!])(lo mejor|el secreto|la clave|la verdad|una palabra|el truco|la diferencia)\s*:\s*\S/.test(t))
    halladas.push({ forma: 'revelacion_con_dos_puntos', que: 'revela con dos puntos («Lo mejor: …»): mejor una frase normal' })
  // 5 · raya en el texto corto (pie, texto en pantalla): ahí se usa punto, coma o dos puntos
  // 30-nov · obs. de CC6: un rango entre números («8 – 17h») no es la raya que delata
  if (o.corto && /\s[—–]\s|—/.test(texto.replace(/\d\s*[—–]\s*\d/g, '')))
    halladas.push({ forma: 'raya', que: 'usa raya (—) en un texto corto: ahí va punto, coma o dos puntos' })
  return halladas
}
