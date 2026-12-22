/**
 * 22-dic · Sprint 4 · S4-01 (a, b, e) · LAS PISTAS DEL PLANO: el movimiento del sujeto aparte de la cámara, un punto de luz por plano, y el clip armado con columnas.
 * Ficha S4-01, cómo se usa (literal): «la skill recibe UNA idea corta, no adjetivos; devuelve 4 pistas con tiempos (movimiento, luz, cámara, sonido). Movimiento con
 * reglas de animación (anticipación, arranque y frenada) atadas a momentos del sujeto; UN punto de luz por pieza/plano; el sonido cae en esos mismos momentos».
 *
 * La mesa escribe en cada plano «Sujeto: <qué hace> · anticipa <s> · arranca <s> · frena <s>» y «Punto de luz: <fuente> · <desde dónde> · <qué ilumina>».
 * La cámara sigue siendo «Movimiento:» (hoy). El código comprueba lo exacto (que estén, sus partes, los momentos en orden y dentro del plano); juzgar si la luz es
 * de verdad una sola o si el texto trae adjetivos es del agente revisor. Solo con `limites.video.pistas_del_plano` en `true` exacto. Puro: sin red, sin base.
 */

export interface MovimientoDelSujeto {
  /** qué hace el sujeto (una acción, no adjetivos) */
  que: string
  /** los momentos, en segundos DENTRO del plano: anticipa < arranca < frena ≤ duración */
  anticipa_s: number
  arranca_s: number
  frena_s: number
}
export interface PuntoDeLuz {
  fuente: string
  desde: string
  ilumina: string
}

/** el interruptor de la plantilla: solo `limites.video.pistas_del_plano` en `true` exacto */
export const pistasDelPlanoEncendidas = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).pistas_del_plano === true
}

const PARTE = /\s*·\s*/
const segundos = (s: string): number => Number(s.replace(',', '.'))

/** «la mano toma la taza · anticipa 0,5 · arranca 1 · frena 2,5» → el movimiento; si le falta algo o no se entiende: `ilegible` */
export function leerSujeto(v: string): MovimientoDelSujeto | 'ilegible' {
  const partes = v.split(PARTE).map((x) => x.trim()).filter(Boolean)
  if (partes.length !== 4) return 'ilegible'
  const que = partes[0]
  const m: Partial<Record<'anticipa' | 'arranca' | 'frena', number>> = {}
  for (const p of partes.slice(1)) {
    const x = /^(anticipa|arranca|frena)\s+(?:en\s+)?(\d+(?:[.,]\d+)?)\s*s?$/i.exec(p)
    if (!x) return 'ilegible'
    const k = x[1].toLowerCase() as 'anticipa' | 'arranca' | 'frena'
    if (m[k] !== undefined) return 'ilegible'
    m[k] = segundos(x[2])
  }
  if (/^(anticipa|arranca|frena)\b/i.test(que) || m.anticipa === undefined || m.arranca === undefined || m.frena === undefined) return 'ilegible'
  return { que, anticipa_s: m.anticipa, arranca_s: m.arranca, frena_s: m.frena }
}

/** «la ventana · desde la izquierda · la cara y la taza» → el punto de luz; sin sus 3 partes: `ilegible` */
export function leerPuntoDeLuz(v: string): PuntoDeLuz | 'ilegible' {
  const partes = v.split(PARTE).map((x) => x.trim()).filter(Boolean)
  if (partes.length !== 3) return 'ilegible'
  return { fuente: partes[0], desde: partes[1], ilumina: partes[2] }
}

/** los momentos del sujeto de un plano: en orden (anticipa < arranca < frena) y dentro del plano (de 0 a su duración); sin sujeto, `sin` */
export function sujetoValido(p: { desde: number; hasta: number; sujeto?: MovimientoDelSujeto }): 'ok' | 'sin' | 'desordenado' | 'fuera' {
  const s = p.sujeto
  if (!s) return 'sin'
  if (!(s.anticipa_s < s.arranca_s && s.arranca_s < s.frena_s)) return 'desordenado'
  if (s.anticipa_s < 0 || s.frena_s > p.hasta - p.desde) return 'fuera'
  return 'ok'
}

/** lo que le falta a las pistas de los planos (una línea por falta, en palabras para la mesa); vacío = completas */
export function faltasDeLasPistas(planos: ReadonlyArray<{ n: number; desde: number; hasta: number; sujeto?: MovimientoDelSujeto; punto_de_luz?: PuntoDeLuz }>, ilegibles: { sujeto: readonly number[]; luz: readonly number[] }): string[] {
  const out: string[] = []
  const lista = (ns: number[]) => `${ns.length === 1 ? 'el plano' : 'los planos'} ${ns.join(', ')}`
  const sinSujeto = planos.filter((p) => !p.sujeto && !ilegibles.sujeto.includes(p.n)).map((p) => p.n)
  if (sinSujeto.length) out.push(`${lista(sinSujeto)} no dice${sinSujeto.length === 1 ? '' : 'n'} «Sujeto:» (qué hace · anticipa <s> · arranca <s> · frena <s>)`)
  if (ilegibles.sujeto.length) out.push(`${lista([...ilegibles.sujeto])} no escribe${ilegibles.sujeto.length === 1 ? '' : 'n'} «Sujeto:» como «qué hace · anticipa <s> · arranca <s> · frena <s>»`)
  for (const p of planos) {
    const v = sujetoValido(p)
    if (v === 'desordenado') out.push(`en el plano ${p.n} los momentos del sujeto no van en orden (anticipa, después arranca, después frena)`)
    else if (v === 'fuera') out.push(`en el plano ${p.n} los momentos del sujeto se salen del plano (de 0 a ${p.hasta - p.desde} s)`)
  }
  const sinLuz = planos.filter((p) => !p.punto_de_luz && !ilegibles.luz.includes(p.n)).map((p) => p.n)
  if (sinLuz.length) out.push(`${lista(sinLuz)} no dice${sinLuz.length === 1 ? '' : 'n'} «Punto de luz:» (fuente · desde dónde · qué ilumina)`)
  if (ilegibles.luz.length) out.push(`${lista([...ilegibles.luz])} no escribe${ilegibles.luz.length === 1 ? '' : 'n'} «Punto de luz:» con sus 3 partes (fuente · desde dónde · qué ilumina)`)
  return out
}

const s = (x: number) => `${x} s`
/** la columna del sujeto, igual en la imagen clave y en el clip */
export const lineaDelSujeto = (m: MovimientoDelSujeto): string =>
  `Subject motion: ${m.que} — anticipation at ${s(m.anticipa_s)}, start at ${s(m.arranca_s)}, stop at ${s(m.frena_s)}.`
/** la columna de la luz: UNA fuente */
export const lineaDelPuntoDeLuz = (l: PuntoDeLuz): string => `Single light source: ${l.fuente}, from ${l.desde}, lighting ${l.ilumina}.`

/**
 * (e) el texto del clip armado con columnas: sujeto, cámara, luz y cómo termina; lo libre de la hoja («Prompt de video») va debajo como detalle.
 * Sin sujeto ni luz (la hoja no las trae o el interruptor está apagado), null: el clip se pide como hoy.
 */
export function columnasDelClip(p: { sujeto?: MovimientoDelSujeto; punto_de_luz?: PuntoDeLuz; movimiento?: string; estado_final?: string; prompt_video?: string }): string | null {
  if (!p.sujeto && !p.punto_de_luz) return null
  const pv = typeof p.prompt_video === 'string' ? p.prompt_video.trim() : ''
  return [
    p.sujeto ? lineaDelSujeto(p.sujeto) : '',
    p.movimiento ? `Camera: ${p.movimiento}.` : '',
    p.punto_de_luz ? lineaDelPuntoDeLuz(p.punto_de_luz) : '',
    p.estado_final ? `Ends on: ${p.estado_final}.` : '',
    pv ? `Detail: ${pv}` : '',
  ].filter(Boolean).join('\n')
}

/** las líneas de la hoja que la mesa recibe con el interruptor encendido (en cada plano) */
export const LINEAS_DE_PISTAS_DE_LA_HOJA = [
  'Sujeto: <qué hace el sujeto, una acción, sin adjetivos> · anticipa <s> · arranca <s> · frena <s>   (los 3 momentos en segundos dentro del plano, en ese orden: el gesto previo, el arranque y la frenada; el sonido cae en esos momentos)',
  'Punto de luz: <UNA fuente> · <desde dónde llega> · <qué ilumina>   (un solo punto de luz por plano; la cámara va en «Movimiento:»)',
]
