/**
 * EL TEXTO QUE SE DIBUJA · Sprint 3 · M4a (CC4 · GO Lenovo 29-nov · US$ 0).
 *
 * La mesa escribe el «Texto en pantalla» de cada plano como lo haría un director para su editor: la palabra y, pegadas, sus notas de diseño
 * («Playa. · Caveat Regular · turquesa #51d4b4 · 56 px · centrado · zona segura Reels»), varias líneas («Línea 1: … / Línea 2: …»),
 * cuándo entra y sale («entra en s7, sale en s9») o «ninguno». La composición dibuja SOLO las palabras:
 *  · «ninguno», «nada», «sin texto»… = el plano no lleva texto;
 *  · «Línea N:» (o saltos de línea) = varias líneas, en ese orden;
 *  · «entra en / sale en» = los segundos del texto DENTRO de su plano (si el número cae dentro del plano en la pieza, se cuenta desde la pieza);
 *  · tipografía, peso, color, tamaño, zona y medidas se DESCARTAN (las pone el manual de la marca) y se avisa una vez por plano.
 * Agnóstico: no sabe de rubros, clientes ni tipografías concretas (reconoce la FORMA de una nota de diseño). Idempotente: limpiar lo limpio no cambia nada.
 */

export interface TextoLeido {
  /** las palabras que se dibujan; varias líneas separadas por «\n» · null = el plano no lleva texto */
  texto: string | null
  /** segundos desde el inicio del plano en que entra y sale el texto (null = todo el plano) */
  entra_s: number | null
  sale_s: number | null
  /** lo que se descartó por ser nota de diseño (para el aviso) */
  descartado: string[]
}

const SIN_TEXTO = /^(?:ninguno|ninguna|nada|sin texto|no lleva(?: texto)?|no|n\/a|none|—|–|-)\.?$/i
const ROTULO_DE_LINEA = /^\s*l[ií]nea\s*\d+\s*[:.\-–—]\s*/i
const PESOS = /\b(?:regular|bold|semi\s*-?\s*bold|extra\s*-?\s*bold|black|light|thin|medium|italic|it[aá]lica|negrita|cursiva|condensed)\b/i
const COLOR_HEX = /#[0-9a-f]{3,8}\b/i
const MEDIDA = /\b\d+(?:[.,]\d+)?\s*(?:px|pt|%|rem|em)\b|\b\d{3,4}\s*[×x]\s*\d{3,4}\b/i
const LUGAR = /\b(?:zona|centrad[oa]s?|alinead[oa]|alineaci[oó]n|margen|canvas|lienzo|safe\s*area|encuadre del texto|tercio (?:superior|inferior|medio))\b|\b(?:arriba|abajo|al centro|bajo la l[ií]nea|sobre la l[ií]nea)\b/i
const TIEMPO = /\b(?:entra|sale|aparece|desaparece)\b[^·]*\bs?\d/i
const SOLO_COLOR = /^(?:blanco|negro|gris|rojo|azul|verde|amarillo|naranja|turquesa|dorado|plateado|rosa|morado|violeta|beige|crema|white|black|gr[ae]y|red|blue|green|yellow|orange|gold)(?:\s+(?:claro|oscuro|puro|light|dark))?(?:\s+#[0-9a-f]{3,8})?$/i
const PARENTESIS_DE_DISENO = /\s*\([^()]*(?:\bpx\b|\bs\d|\bzona\b|\bcontroles\b|\bclip\b|\bpieza\b)[^()]*\)/gi

/** ¿este tramo (entre « · ») es una nota de diseño y no texto? */
export function esNotaDeDiseno(tramo: string): boolean {
  const t = tramo.trim()
  if (!t) return true
  return PESOS.test(t) || COLOR_HEX.test(t) || MEDIDA.test(t) || LUGAR.test(t) || TIEMPO.test(t) || SOLO_COLOR.test(t)
}

const numero = (s: string) => Number(s.replace(',', '.'))

/** los segundos de entrada y salida, contados desde el inicio del plano · `plano` = sus segundos en la pieza según el guion */
function leerTiempos(crudo: string, plano: { desde: number; hasta: number } | null): { entra_s: number | null; sale_s: number | null } {
  const dura = plano && plano.hasta > plano.desde ? plano.hasta - plano.desde : null
  const uno = (verbo: string): number | null => {
    const m = new RegExp(`\\b${verbo}\\s+(?:en\\s+)?(?:el\\s+)?(?:segundo\\s+)?s?(\\d+(?:[.,]\\d+)?)\\s*s?\\b(?:[^()·,]*?\\(\\s*s?(\\d+(?:[.,]\\d+)?)\\s*(?:s\\s*)?de este clip\\s*\\))?`, 'i').exec(crudo)
    if (!m) return null
    if (m[2] !== undefined) return numero(m[2])
    const v = numero(m[1])
    if (!Number.isFinite(v)) return null
    const deEsteClip = new RegExp(`\\b${verbo}\\b[^·,]*de este clip`, 'i').test(crudo)
    if (deEsteClip) return v
    // el número cae dentro del plano en la pieza → se cuenta desde la pieza; si no, desde el plano
    if (plano && v >= plano.desde && v <= plano.hasta) return v - plano.desde
    if (dura !== null && v <= dura) return v
    return null
  }
  let entra = uno('(?:entra|aparece)')
  let sale = uno('(?:sale|desaparece)')
  if (entra !== null && dura !== null) entra = Math.min(Math.max(0, entra), dura)
  if (sale !== null && dura !== null) sale = Math.min(Math.max(0, sale), dura)
  if (entra !== null && sale !== null && sale <= entra) sale = null
  return { entra_s: entra, sale_s: sale }
}

/** lee el «Texto en pantalla» de un plano: las palabras que se dibujan, sus tiempos dentro del plano y lo descartado */
export function leerTextoEnPantalla(crudo: string | null | undefined, plano: { desde: number; hasta: number } | null = null): TextoLeido {
  const v = String(crudo ?? '').trim()
  const vacio: TextoLeido = { texto: null, entra_s: null, sale_s: null, descartado: [] }
  if (!v || SIN_TEXTO.test(v)) return vacio
  const { entra_s, sale_s } = leerTiempos(v, plano)
  const sinParentesis = v.replace(PARENTESIS_DE_DISENO, '')
  // varias líneas: saltos de línea, o « / » cuando el director rotula «Línea N:»
  const crudas = /\n/.test(sinParentesis) ? sinParentesis.split(/\n+/) : ROTULO_DE_LINEA.test(sinParentesis) ? sinParentesis.split(/\s+\/\s+(?=l[ií]nea\s*\d)/i) : [sinParentesis]
  const descartado: string[] = []
  const lineas: string[] = []
  for (const cruda of crudas) {
    const tramos = cruda.replace(ROTULO_DE_LINEA, '').split(/\s+·\s+/)
    const quedan: string[] = []
    for (const t of tramos) {
      const x = t.trim()
      if (!x) continue
      if (esNotaDeDiseno(x)) descartado.push(x)
      else quedan.push(x)
    }
    const linea = quedan.join(' · ').replace(/\s+/g, ' ').trim()
    if (linea && !SIN_TEXTO.test(linea)) lineas.push(linea)
  }
  return { texto: lineas.length ? lineas.join('\n') : null, entra_s, sale_s, descartado }
}

/** el aviso de un plano cuyo texto traía notas de diseño (null = no traía) */
export function avisoDeDiseno(n: number, l: TextoLeido): string | null {
  if (!l.descartado.length) return null
  const muestra = l.descartado.slice(0, 3).join(' · ').slice(0, 120)
  return `plano ${n}: el texto en pantalla traía indicaciones de diseño («${muestra}${l.descartado.length > 3 ? ' · …' : ''}») que no se dibujan: tipografía, color y lugar los pone el manual de la marca`
}
