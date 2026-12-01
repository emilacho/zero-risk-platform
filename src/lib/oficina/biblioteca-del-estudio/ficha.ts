/**
 * SPRINT 3 · M17a · LA BIBLIOTECA DEL ESTUDIO: UNA FICHA POR RECURSO, CON UNA SOLA FORMA (30-nov · GO Lenovo a CC2 · Emilio 17:26Z y su corrección de 17:30Z).
 *
 * La biblioteca es una PALETA PARA CREAR, no un menú ni un reglamento:
 *  - la ficha DESCRIBE, no ordena: qué es, qué logra en quien lo ve, cómo se ve, qué pide, qué riesgos tiene y ejemplos que son INSPIRACIÓN, no condiciones;
 *  - no hay campo «cuándo sí / cuándo no» ni elección por reglas: el agente lee el pedido y el manual, mira la paleta y razona libre
 *    (puede combinar, adaptar o proponer algo que no esté aquí) y lo justifica en su «Por qué»;
 *  - solo dos límites duros (⛔, en `pide.duro`): lo físicamente necesario (sin producto o sin cifra real no se puede) y la regla de la casa de no inventar.
 *
 * Una sola forma para todo: tipos de pieza, estructuras, ganchos (M17c), recursos, estilos (M3), cámara y lente (M17f), la guía de la campaña (M15), efectos (M4c, CC4), transiciones, voz (M5),
 * sonido (M6) e insumos de campaña. Lo que ya vive en otro catálogo no se copia: se muestra con esta forma. Puro: sin base, sin red, sin modelo. US$ 0.
 */

export const CLASES_DE_FICHA = ['tipo_de_pieza', 'estructura', 'gancho', 'recurso', 'estilo', 'camara', 'efecto', 'transicion', 'voz', 'sonido', 'insumo'] as const
export type ClaseDeFicha = (typeof CLASES_DE_FICHA)[number]

/** el nombre legible de cada clase (lo que lee el agente y Emilio) */
export const NOMBRE_DE_LA_CLASE: Record<ClaseDeFicha, string> = {
  tipo_de_pieza: 'tipo de pieza',
  estructura: 'estructura',
  gancho: 'gancho',
  recurso: 'recurso',
  estilo: 'estilo',
  camara: 'cámara y lente',
  efecto: 'efecto',
  transicion: 'transición',
  voz: 'voz',
  sonido: 'sonido',
  insumo: 'insumo de campaña',
}

export interface FichaDelEstudio {
  /** único en toda la biblioteca, en minúsculas y con guion bajo (el mismo id del catálogo de origen cuando lo hay: `billete`, `foto_natural`) */
  id: string
  nombre: string
  clase: ClaseDeFicha
  que_es: string
  /** qué logra en quien lo ve: sensación, efecto, ritmo */
  que_logra: string[]
  /** el ritmo que pide, si lo tiene (opcional) */
  ritmo?: string
  como_se_ve: string[]
  pide: {
    /** ⛔ límites duros: SOLO lo físicamente necesario o la regla de no inventar */
    duro: string[]
    /** materia que ayuda, nunca condición */
    ayuda: string[]
  }
  /** qué pasa si se usa mal */
  riesgos: string[]
  /** inspiración, no condiciones */
  ejemplos: string[]
  /** de dónde sale (reel, documento, catálogo) */
  fuente: string
  /** ids de fichas cercanas (opcional) */
  parientes?: string[]
}

const RE_ID = /^[a-z0-9]+(?:_[a-z0-9]+)*$/
/** palabras de reglamento que una ficha no lleva («cuándo sí:» / «cuándo no:» como rótulo; el «cuando no hay…» de una frase sí entra): la ficha describe, no ordena (corrección de Emilio 17:30Z) */
const RE_REGLAMENTO = /(?<!\p{L})cu[aá]ndo (?:s[ií]|no)\s*[:/]|(?<!\p{L})(s[oó]lo se usa|se usa cuando|obligatori[oa]s?)(?!\p{L})/iu

/** lo que le falta o le sobra a una ficha para entrar a la biblioteca (vacío = entra). Puro */
export function problemasDeLaFicha(f: FichaDelEstudio): string[] {
  const p: string[] = []
  const nombre = f.nombre?.trim() || f.id || '(sin nombre)'
  if (!RE_ID.test(f.id ?? '')) p.push(`«${nombre}»: el id va en minúsculas con guion bajo`)
  if (!f.nombre?.trim()) p.push(`«${nombre}»: falta el nombre`)
  if (!(CLASES_DE_FICHA as readonly string[]).includes(f.clase)) p.push(`«${nombre}»: la clase «${String(f.clase)}» no existe`)
  if (!f.que_es?.trim()) p.push(`«${nombre}»: falta qué es`)
  for (const [campo, lista] of [['qué logra', f.que_logra], ['cómo se ve', f.como_se_ve], ['riesgos', f.riesgos], ['ejemplos', f.ejemplos]] as const)
    if (!Array.isArray(lista) || !lista.some((x) => typeof x === 'string' && x.trim())) p.push(`«${nombre}»: falta ${campo}`)
  if (!f.pide || !Array.isArray(f.pide.duro) || !Array.isArray(f.pide.ayuda)) p.push(`«${nombre}»: «qué pide» va con duro y ayuda (pueden ir vacíos)`)
  if (!f.fuente?.trim()) p.push(`«${nombre}»: falta la fuente`)
  const texto = [f.que_es, ...(f.que_logra ?? []), f.ritmo ?? '', ...(f.como_se_ve ?? []), ...(f.pide?.duro ?? []), ...(f.pide?.ayuda ?? []), ...(f.riesgos ?? []), ...(f.ejemplos ?? [])].join('\n')
  if (RE_REGLAMENTO.test(texto)) p.push(`«${nombre}»: habla como reglamento («cuándo sí / cuándo no», «solo se usa», «obligatorio»); la ficha describe, no ordena`)
  return p
}

/** los problemas de toda la biblioteca: los de cada ficha, los ids repetidos y los parientes que no existen. Puro */
export function problemasDeLaBiblioteca(fichas: readonly FichaDelEstudio[]): string[] {
  const p = fichas.flatMap(problemasDeLaFicha)
  const vistos = new Set<string>()
  for (const f of fichas) {
    if (vistos.has(f.id)) p.push(`el id «${f.id}» está repetido`)
    vistos.add(f.id)
  }
  for (const f of fichas) for (const q of f.parientes ?? []) if (!vistos.has(q)) p.push(`«${f.nombre}»: el pariente «${q}» no está en la biblioteca`)
  return p
}

const vinetas = (xs: readonly string[], sangria = '  ') => xs.filter((x) => x.trim()).map((x) => `${sangria}- ${x.trim()}`)

/** la ficha entera, legible (para el agente que la usa, para el director y para Emilio). Puro */
export function fichaLegible(f: FichaDelEstudio): string {
  return [
    `**FICHA · ${f.nombre}** · ${NOMBRE_DE_LA_CLASE[f.clase]} (\`${f.id}\`)`,
    `- **Qué es:** ${f.que_es.trim()}`,
    '- **Qué logra:**', ...vinetas(f.que_logra),
    ...(f.ritmo?.trim() ? [`- **Ritmo:** ${f.ritmo.trim()}`] : []),
    '- **Cómo se ve:**', ...vinetas(f.como_se_ve),
    '- **Qué pide:**', ...vinetas(f.pide.duro.map((x) => `⛔ ${x}`)), ...vinetas(f.pide.ayuda.map((x) => `ayuda: ${x}`)),
    ...(f.pide.duro.length || f.pide.ayuda.length ? [] : ['  - nada en particular']),
    '- **Riesgos si se usa mal:**', ...vinetas(f.riesgos),
    '- **Ejemplos (inspiración, no condiciones):**', ...vinetas(f.ejemplos),
    `- **Fuente:** ${f.fuente.trim()}`,
    ...(f.parientes?.length ? [`- **Parientes:** ${f.parientes.map((x) => `\`${x}\``).join(', ')}`] : []),
  ].join('\n')
}

/** una línea por ficha para el índice: nombre, clase, lo primero que logra y sus ⛔ (lo que la mesa recibe como paleta). Puro */
export function lineaDelIndice(f: FichaDelEstudio): string {
  const duro = f.pide.duro.length ? ` · ⛔ ${f.pide.duro.join(' · ⛔ ')}` : ''
  return `- \`${f.id}\` · ${f.nombre} (${NOMBRE_DE_LA_CLASE[f.clase]}): ${f.que_logra[0]?.trim() ?? ''}${duro}`
}
