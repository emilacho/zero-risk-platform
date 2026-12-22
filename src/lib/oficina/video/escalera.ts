/**
 * 22-dic · Sprint 4 · S4-03 (a–e) · LA ESCALERA DE LA HISTORIA en la hoja de planos.
 * Ficha 03, cómo se usa (literal): «acumulativo (cada nivel conserva el anterior); ganchos también en el cuerpo (un desvío y su regreso); lo que está en juego atado
 * a quien mira; arco (tensión) ≠ bucle (pregunta que se abre y se cierra); nivel 5 = revisión hasta entender al 100 %».
 * Mejoras: (a) lista de revisión del guion con los 6 niveles; (b) «lo que está en juego» en la estructura; (c) una pregunta abierta con plano donde abre y donde
 * cierra; (d) un plano rol «giro» en el cuerpo (no 2.º gancho, por firma de Emilio); (e) tensión por plano dibujada como curva.
 *
 * Lección M8 (la «## Estructura» se guardaba y nadie la leía): lo que la mesa escribe aquí lo LEE `guionLegible` (la hoja del guion de la jefatura y la tarjeta del dueño)
 * y lo comprueba el código en lo exacto (que esté, que la pregunta abra antes de cerrar dentro de la pieza, que el giro caiga en el cuerpo, que la tensión suba y se
 * suelte). Si la pregunta de verdad se cierra lo mira la revisión de calidad (13, CC5). Solo con `limites.video.escalera_de_la_historia` en `true` exacto. Puro.
 */

export type TensionDelPlano = 'sube' | 'se_mantiene' | 'se_suelta'
export interface LoQueEstaEnJuego {
  /** para quién es: quien mira (un caso de uso, un problema o un personaje con el que se conecta) */
  para: string
  /** qué gana o pierde quien mira */
  gana_o_pierde: string
}
export interface PreguntaDeLaPieza {
  texto: string
  abre: number
  cierra: number
}
export interface EscaleraDeLaPieza {
  en_juego: LoQueEstaEnJuego
  pregunta: PreguntaDeLaPieza
}

/** el interruptor de la plantilla: solo `limites.video.escalera_de_la_historia` en `true` exacto */
export const escaleraEncendida = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).escalera_de_la_historia === true
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** «sube» · «se mantiene» · «se suelta» (también «mantiene», «suelta», «baja»); otra cosa: `ilegible` */
export function leerTension(v: string): TensionDelPlano | 'ilegible' {
  const t = sinTildes(v).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
  if (/^sube$/.test(t)) return 'sube'
  if (/^(se )?mantiene$/.test(t)) return 'se_mantiene'
  if (/^(se )?(suelta|baja)$/.test(t)) return 'se_suelta'
  return 'ilegible'
}

/**
 * las líneas de la escalera dentro de «## Estructura»: «En juego: para … · …» y «Pregunta: «…» · abre en plano N · cierra en plano M».
 * Lo que no viene queda sin dato; lo que viene mal escrito, `ilegible`.
 */
export function leerEscalera(lineas: string[]): { en_juego?: LoQueEstaEnJuego | 'ilegible'; pregunta?: PreguntaDeLaPieza | 'ilegible' } {
  const r: { en_juego?: LoQueEstaEnJuego | 'ilegible'; pregunta?: PreguntaDeLaPieza | 'ilegible' } = {}
  for (const raw of lineas) {
    const m = /^\s*(?:[-*•]\s+)?\*{0,2}([^:*]{2,20}?)\*{0,2}\s*:\s*\*{0,2}\s*(.+)$/.exec(raw)
    if (!m) continue
    const k = sinTildes(m[1]).trim()
    const partes = m[2].replace(/\*+$/, '').split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean)
    if (k === 'en juego' && r.en_juego === undefined) {
      const para = /^para\s+(.+)$/i.exec(partes[0] ?? '')
      r.en_juego = partes.length === 2 && para ? { para: para[1].trim(), gana_o_pierde: partes[1] } : 'ilegible'
    } else if (k === 'pregunta' && r.pregunta === undefined) {
      const abre = /^abre en (?:el )?plano (\d+)$/i.exec(partes[1] ?? '')
      const cierra = /^cierra en (?:el )?plano (\d+)$/i.exec(partes[2] ?? '')
      const texto = (partes[0] ?? '').replace(/^[«"“]\s*|\s*[»"”]$/g, '').trim()
      r.pregunta = partes.length === 3 && abre && cierra && texto ? { texto, abre: Number(abre[1]), cierra: Number(cierra[1]) } : 'ilegible'
    }
  }
  return r
}

/** lo que le falta a la escalera (una línea por falta, para la mesa); vacío = completa */
export function faltasDeLaEscalera(o: {
  escalera: ReturnType<typeof leerEscalera>
  planos: ReadonlyArray<{ n: number; rol?: string; tension?: TensionDelPlano }>
  tensionesIlegibles: readonly number[]
}): string[] {
  const out: string[] = []
  const n = o.planos.length
  const ej = o.escalera.en_juego
  if (ej === undefined) out.push('«## Estructura» no dice «En juego:» (para quién mira · qué gana o pierde)')
  else if (ej === 'ilegible') out.push('«En juego:» va como «para <quién mira> · <qué gana o pierde>»')
  const pr = o.escalera.pregunta
  if (pr === undefined) out.push('«## Estructura» no dice «Pregunta:» (la pregunta que abre la pieza, dónde abre y dónde cierra)')
  else if (pr === 'ilegible') out.push('«Pregunta:» va como «la pregunta · abre en plano N · cierra en plano M»')
  else if (!(pr.abre >= 1 && pr.abre < pr.cierra && pr.cierra <= n)) out.push(`la pregunta abre en el plano ${pr.abre} y cierra en el ${pr.cierra}: tiene que abrir antes de cerrar y cerrarse dentro de la pieza (planos 1 a ${n})`)
  // (d) un giro EN EL CUERPO: ni el primero (el gancho, uno solo por firma de Emilio) ni el último; con menos de 3 planos no hay cuerpo
  if (n >= 3 && !o.planos.some((p, i) => p.rol === 'giro' && i > 0 && i < n - 1)) out.push('ningún plano del cuerpo (ni el primero ni el último) tiene «Rol: giro» (un desvío y su regreso; no es un 2.º gancho)')
  const sin = o.planos.filter((p) => !p.tension && !o.tensionesIlegibles.includes(p.n)).map((p) => p.n)
  if (sin.length) out.push(`${sin.length === 1 ? 'el plano' : 'los planos'} ${sin.join(', ')} no dice${sin.length === 1 ? '' : 'n'} «Tensión:» (sube | se mantiene | se suelta)`)
  if (o.tensionesIlegibles.length) out.push(`${o.tensionesIlegibles.length === 1 ? 'el plano' : 'los planos'} ${o.tensionesIlegibles.join(', ')} no escribe${o.tensionesIlegibles.length === 1 ? '' : 'n'} «Tensión:» como sube, se mantiene o se suelta`)
  if (!sin.length && !o.tensionesIlegibles.length) {
    const primeraSube = o.planos.findIndex((p) => p.tension === 'sube')
    if (primeraSube < 0 || !o.planos.some((p, i) => i > primeraSube && p.tension === 'se_suelta')) out.push('la tensión tiene que subir en algún plano y soltarse en uno posterior (el arco)')
  }
  return out
}

const FLECHA: Record<TensionDelPlano, string> = { sube: '↑', se_mantiene: '→', se_suelta: '↓' }
/** (e) la curva de tensión en una línea («1 ↑ · 2 → · 3 ↓»), para quien revisa o aprueba */
export const curvaDeTension = (planos: ReadonlyArray<{ n: number; tension?: TensionDelPlano }>): string =>
  planos.filter((p) => p.tension).map((p) => `${p.n} ${FLECHA[p.tension!]}`).join(' · ')

/** las líneas que `guionLegible` suma arriba de los planos (la jefatura y la tarjeta del dueño las leen) */
export function lineasDeLaEscalera(e: EscaleraDeLaPieza, planos: ReadonlyArray<{ n: number; tension?: TensionDelPlano }>): string[] {
  return [
    `En juego: para ${e.en_juego.para} · ${e.en_juego.gana_o_pierde}`,
    `Pregunta: «${e.pregunta.texto}» (abre en el plano ${e.pregunta.abre}, se cierra en el plano ${e.pregunta.cierra})`,
    `Curva de tensión: ${curvaDeTension(planos)}`,
  ]
}

/** (a) la lista de revisión del guion por capas: la mesa la recorre antes de entregar (acumulativa: cada capa conserva la anterior) */
export const LISTA_DE_REVISION_DEL_GUION = 'Antes de entregar, revisa el guion por capas; cada capa conserva la anterior: 1) los hechos van en un orden que se sigue; 2) hay un desvío en el cuerpo y su regreso (el plano «giro»); 3) está claro qué gana o pierde quien mira; 4) la tensión sube y se suelta, y la pregunta que se abre se cierra dentro de la pieza; 5) quien mira lo entiende al 100 % (si no, reformula); 6) la pieza tiene su sello.'

/** lo que la mesa recibe con el interruptor encendido: las líneas de la escalera dentro de «## Estructura» y la tensión de cada plano */
export const ESCALERA_DE_LA_PIEZA = [
  'En juego: para <quién mira: un caso de uso, un problema o un personaje con el que se conecta> · <qué gana o pierde>',
  'Pregunta: «<la pregunta que la pieza abre>» · abre en plano <N> · cierra en plano <M>   (una sola; se cierra dentro de la pieza)',
  '(en el cuerpo, ni el primero ni el último, al menos UN plano con «Rol: giro»: un desvío y su regreso; NO es un 2.º gancho)',
  '(y en cada plano: «Tensión: sube | se mantiene | se suelta»; en algún plano sube y en uno posterior se suelta)',
]
