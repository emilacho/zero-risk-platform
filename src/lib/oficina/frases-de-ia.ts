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

/**
 * 22-dic · S4-05 (c) · ficha 05 del sprint 4 (literal): «Llevar `frases-de-ia.ts` del video al carrusel y al copy, y que proponga la reescritura
 * (el Humanizer sirve de referencia para esa parte). US$ 0 de API.»
 * Sin modelo, la reescritura que el código puede PROPONER es solo la exacta: quitar la muletilla que no dice nada, quitar la pregunta que se contesta
 * sola y quitar el rótulo de la revelación con dos puntos al inicio de una frase. Lo que pide juicio (un contraste, «desbloquea», la raya,
 * «revoluciona») no se reescribe aquí: el aviso lo nombra y lo decide quien escribe o la jefatura (regla: juzgar = agente, verificar exacto = código).
 * Nada cambia la pieza: la propuesta va en la ficha, que es una sugerencia.
 */
/**
 * muletillas que se pueden quitar sin cambiar lo que dice la frase (subconjunto cerrado de la lista; normalizadas sin tildes). Solo entran las que
 * NUNCA son literales. 22-dic · obs. de CC6 en #1410: «al final del día» puede ser una hora («al final del día cerramos»), «en la era digital» y
 * «en el mundo de hoy» pueden ser parte de lo que se dice («vendemos en la era digital y en la tienda»). Esas el aviso las sigue nombrando, pero
 * no se quitan: saber si son relleno es juicio, y el juicio es del agente.
 */
export const MULETILLAS_QUE_SE_QUITAN: readonly string[] = [
  // sin la forma suelta «vale la pena destacar» / «cabe destacar»: sin «que» son el verbo de la frase (obs. de CC7 en #1410)
  'la verdad es que', 'dejame ser claro', 'vale la pena destacar que', 'cabe destacar que',
  'en conclusion', 'en definitiva', 'sin lugar a dudas',
]
/** preguntas que se contestan solas y se quitan. Sin «la clave» ni «la diferencia» (gemelo de los dos puntos: «¿La clave? abc123 para el wifi»
 * presenta un dato · obs. de CC7 en #1410); el aviso las sigue nombrando */
const ROTULOS_QUE_SE_CONTESTAN = ['el resultado', 'lo mejor', 'el secreto', 'el truco', 'la trampa', 'por que importa', 'por que es importante', 'y lo mejor']
/** rótulos de revelación con dos puntos que se quitan. Sin «la clave» ni «la diferencia»: pueden presentar un dato («La clave: abc123 para el
 * wifi», «La diferencia: 2 dólares menos») y eso es juicio (obs. de CC7 en #1410); el aviso los sigue nombrando */
const ROTULOS_CON_DOS_PUNTOS = ['lo mejor', 'el secreto', 'la verdad', 'una palabra', 'el truco']

/** el texto sin tildes ni mayúsculas, con el índice del carácter ORIGINAL de cada carácter plano (para cortar el original donde se halló) */
function aPlano(texto: string): { plano: string; mapa: number[] } {
  const mapa: number[] = []
  let plano = ''
  for (let i = 0; i < texto.length; i++) {
    for (const ch of texto[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()) { plano += ch; mapa.push(i) }
  }
  return { plano, mapa }
}

/** quita del texto ORIGINAL cada coincidencia de `re` (buscada sin tildes ni mayúsculas), dejando el grupo 1 si `conservarGrupo1` */
function quitarSinTildes(texto: string, re: RegExp, conservarGrupo1 = false): string {
  let t = texto
  for (let guarda = 0; guarda < 10; guarda++) {
    const { plano, mapa } = aPlano(t)
    const m = re.exec(plano)
    if (!m || m[0].length === 0) break
    const desde = m.index + (conservarGrupo1 ? (m[1] ?? '').length : 0)
    const hasta = m.index + m[0].length
    if (hasta <= desde) break
    const ini = mapa[desde]
    const fin = mapa[hasta - 1] + 1
    // corte: no recorta por largo; saca del texto propuesto solo la muletilla o el rótulo hallado (la pieza no cambia: va en la ficha) · firma CC2 2026-12-22
    const [a, d] = coser(t.slice(0, ini), t.slice(fin))
    // 22-dic · obs. de CC7 en #1410: la mayúscula va SOLO en la letra que quedó al inicio de frase por este corte; el resto del texto no se toca
    t = a + (INICIO_DE_FRASE.test(a) ? d.replace(/^[a-záéíóúñ]/, (c) => c.toUpperCase()) : d)
  }
  return t
}

/**
 * cose los dos lados de UN corte, mirando solo la juntura (22-dic · obs. de CC6 en #1410: limpiar sobre todo el texto borraba comas y espacios
 * del AUTOR, lejos de la frase quitada, y proponía cambios en textos limpios). En la juntura: sin espacio antes de un signo, sin coma colgando
 * antes del cierre de la frase o del salto de línea, sin dos comas seguidas, sin dos espacios, y sin coma ni espacio al comienzo del texto.
 */
function coser(antes: string, despues: string): [string, string] {
  let a = antes, d = despues
  if (!a.trim()) return ['', d.replace(/^[\s,]+/, '')]
  if (/^[ \t]*(?:[,.;:!?\n]|$)/.test(d)) a = a.replace(/[ \t]+$/, '')
  if (/,[ \t]*$/.test(a)) {
    if (/^[ \t]*(?:[.;:!?\n]|$)/.test(d)) a = a.replace(/,[ \t]*$/, '')
    else if (/^[ \t]*,/.test(d)) d = d.replace(/^[ \t]*,/, '')
  }
  if (/[ \t]$/.test(a)) d = d.replace(/^[ \t]+/, '')
  return [a, d]
}
/** lo que queda antes del corte termina donde empieza una frase: el inicio, tras punto, signo de cierre o salto de línea, o tras «¡» o «¿» */
const INICIO_DE_FRASE = /(^|[.!?]\s+|\n\s*|[¡¿])$/

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')

/**
 * la reescritura EXACTA que el código puede proponer (sin modelo). Devuelve null si no hay nada exacto que cambiar.
 * La raya NO se reescribe (22-dic · obs. de CC6 en #1410): «Lunes – viernes» o «Abierto lunes – viernes de 8 a 5» son un rango, y con coma
 * dirían «lunes y viernes». Saber si la raya separa dos frases o une un rango es juicio: el aviso la sigue nombrando en el texto corto.
 */
export function reescrituraPropuesta(texto: string): string | null {
  let t = texto
  // 1 · muletillas: entre dos comas a media frase se quitan con las dos comas («Es, sin lugar a dudas, el» → «Es el»); si no, la frase
  // (palabra completa) y la coma o los espacios que la siguen
  for (const m of MULETILLAS_QUE_SE_QUITAN) {
    t = quitarSinTildes(t, new RegExp(`,\\s*${escapar(m)}\\s*,(?=\\s)`, 'u'))
    // lo que se lleva detrás son comas, espacios y tabuladores, nunca el salto de línea (si no, «…en conclusión\nVen.» quedaba «…, Ven.»)
    t = quitarSinTildes(t, new RegExp(`(?<![\\p{L}\\p{N}])${escapar(m)}(?![\\p{L}\\p{N}])[ \\t,]*`, 'u'))
  }
  // 2 · pregunta que se contesta sola: «¿El resultado? X» → «X»
  //     si la respuesta empieza con «porque», sin la pregunta queda una subordinada suelta («Porque abrimos…»): no se quita (obs. de CC7 en #1410)
  for (const rot of ROTULOS_QUE_SE_CONTESTAN) t = quitarSinTildes(t, new RegExp(`¿\\s*${escapar(rot)}\\s*\\?(?!\\s*porque(?![\\p{L}\\p{N}]))\\s*`, 'u'))
  // 3 · revelación con dos puntos: «Lo mejor: X» → «X» (se conserva lo que había antes del rótulo)
  //     solo al INICIO de una frase (obs. de CC7 en #1410: «Este es el secreto: harina…» o «Mira lo mejor: el pan» no se tocan)
  for (const rot of ROTULOS_CON_DOS_PUNTOS) t = quitarSinTildes(t, new RegExp(`(^|[.!?]\\s+|\\n\\s*|¡\\s*)${escapar(rot)}\\s*:\\s*`, 'u'), true)
  // la limpieza de comas y espacios la hace `coser` en cada juntura; aquí ya no se toca nada del resto del texto
  t = t.trim()
  return t && t !== texto.trim() ? t : null
}

/** el aviso de frases y formas de IA para un texto fuera del video (carrusel, copy): lo mismo que avisa el video + la reescritura exacta si la hay */
export interface AvisoDeFrasesDeIA { que: string; contra_que: string; propuesta: string }
export function avisosDeFrasesDeIA(donde: string, texto: string, lista: readonly string[], o: { corto: boolean }): AvisoDeFrasesDeIA[] {
  if (!texto.trim()) return []
  const out: AvisoDeFrasesDeIA[] = []
  const propuesta = reescrituraPropuesta(texto)
  const conPropuesta = (base: string) => (propuesta ? `${base} · propuesta exacta (sin modelo): «${propuesta}»` : base)
  const halladas = frasesEncontradas(texto, lista)
  if (halladas.length) out.push({ que: `${donde} trae frases que suenan a texto generado: ${halladas.map((x) => `«${x}»`).join(', ')}`, contra_que: 'lista de frases que suenan a IA', propuesta: conPropuesta('decirlo con las palabras de la marca (lo concreto que se ve o se ofrece)') })
  const formas = formasDeIA(texto, o)
  if (formas.length) out.push({ que: `${donde} ${formas.map((f) => f.que).join('; ')}`, contra_que: 'formas de frase que suenan a IA', propuesta: conPropuesta('reescribirlo desde el dato concreto, no con sinónimos') })
  return out
}

/**
 * el interruptor de S4-05 (c), APAGADO por omisión: `limites.frases_de_ia.fuera_del_video === true` en la plantilla del carrusel o del post.
 * Encendido devuelve la lista vigente (la del estudio + sumar − quitar); apagado, null y el chequeo no corre (todo sigue como hoy).
 */
export function frasesDeIAFueraDelVideo(limites: Record<string, unknown> | null | undefined): string[] | null {
  const d = limites?.frases_de_ia as { fuera_del_video?: unknown } | undefined
  return d && typeof d === 'object' && d.fuera_del_video === true ? frasesDeIA(limites) : null
}
