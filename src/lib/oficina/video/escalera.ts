/**
 * 22-dic · Sprint 4 · S4-03 (a–e) · LA ESCALERA DE LA HISTORIA en la hoja de planos.
 * Ficha 03, cómo se usa (literal): «acumulativo (cada nivel conserva el anterior); ganchos también en el cuerpo (un desvío y su regreso); lo que está en juego atado
 * a quien mira; arco (tensión) ≠ bucle (pregunta que se abre y se cierra); nivel 5 = revisión hasta entender al 100 %».
 * Mejoras: (a) lista de revisión del guion con los 6 niveles; (b) «lo que está en juego» en la estructura; (c) una pregunta abierta con plano donde abre y donde
 * cierra; (d) un plano rol «giro» en el cuerpo (no 2.º gancho, por firma de Emilio); (e) tensión por plano dibujada como curva.
 *
 * AJUSTE 22-dic 16:25Z (decisión de Emilio 06:53Z, literal): «el director revisa cada guion con los 6 niveles como GUÍA (no reja): decide qué niveles aplica según el
 * largo y el tipo de pieza (corto de producto/oferta: hechos, gancho, en juego, claridad; historia/explicador ≥20 s: los 6; siempre el sello del manual) y lo declara
 * en el guion; la revisión de calidad comprueba solo lo declarado (incl. que la pregunta abierta se cierre)». Un solo gancho al inicio; los desvíos del medio son giros.
 *  · La mesa declara «Niveles: …» (o «los 6») en «## Estructura»; el sello entra siempre.
 *  · El código comprueba en lo exacto SOLO lo declarado: en juego → «En juego:»; arco → «Pregunta:» (abre antes de cerrar, dentro de la pieza) y la tensión de
 *    cada plano (sube y luego se suelta). El giro en el cuerpo, solo con los 6 declarados (Lenovo 16:55Z: «el giro NO va atado a «gancho». Se exige solo cuando
 *    la mesa declara los 6 niveles (historia/explicador ≥20 s)»). Hechos, gancho, claridad y sello los juzga el agente (y la revisión de calidad, 13, CC5).
 *
 * Lección M8 (la «## Estructura» se guardaba y nadie la leía): lo que la mesa escribe aquí lo LEE `guionLegible` (la hoja del guion de la jefatura y la tarjeta del
 * dueño) y la revisión de calidad lee `escalera.niveles` para comprobar solo eso. Solo con `limites.video.escalera_de_la_historia` en `true` exacto. Puro.
 */

export type TensionDelPlano = 'sube' | 'se_mantiene' | 'se_suelta'
/** los 6 niveles de la escalera, en su orden (acumulativo) */
export type NivelDeLaEscalera = 'hechos' | 'gancho' | 'en_juego' | 'arco' | 'claridad' | 'sello'
export const NIVELES_DE_LA_ESCALERA: readonly NivelDeLaEscalera[] = ['hechos', 'gancho', 'en_juego', 'arco', 'claridad', 'sello']
const NOMBRE_DEL_NIVEL: Record<NivelDeLaEscalera, string> = { hechos: 'hechos', gancho: 'gancho', en_juego: 'en juego', arco: 'arco', claridad: 'claridad', sello: 'sello' }
export const nombreDelNivel = (n: NivelDeLaEscalera): string => NOMBRE_DEL_NIVEL[n]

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
  /** los niveles que la mesa declaró (siempre con el sello), en su orden: la revisión de calidad comprueba solo estos */
  niveles: NivelDeLaEscalera[]
  /** solo si declaró «en juego» */
  en_juego?: LoQueEstaEnJuego
  /** solo si declaró «arco» */
  pregunta?: PreguntaDeLaPieza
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

const nivelDe = (p: string): NivelDeLaEscalera | null => {
  if (/^(los )?hechos$/.test(p)) return 'hechos'
  if (/^(el )?ganchos?$/.test(p)) return 'gancho'
  if (/^(lo que esta )?en juego$/.test(p)) return 'en_juego'
  if (/^(el )?arco$/.test(p)) return 'arco'
  if (/^(la )?claridad$/.test(p)) return 'claridad'
  if (/^(el )?sello( del manual)?$/.test(p)) return 'sello'
  return null
}

/**
 * «Niveles: hechos, gancho, en juego, claridad» o «Niveles: los 6» → los niveles en su orden, con el sello siempre (decisión de Emilio). Separados por coma, punto y
 * coma, «·» o «y»; lo que va entre paréntesis es nota. Un nombre que no es nivel, o la línea vacía: `ilegible`.
 */
export function leerNiveles(v: string): NivelDeLaEscalera[] | 'ilegible' {
  const t = sinTildes(v).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9\s,;·]/g, ' ').replace(/\s+/g, ' ').trim()
  if (/^(los )?(6|seis)( niveles)?$|^todos( los niveles)?$/.test(t)) return [...NIVELES_DE_LA_ESCALERA]
  const partes = t.split(/\s*[,;·]\s*|\s+y\s+/).map((x) => x.trim()).filter(Boolean)
  if (!partes.length) return 'ilegible'
  const elegidos = new Set<NivelDeLaEscalera>(['sello'])
  for (const p of partes) {
    const n = nivelDe(p)
    if (!n) return 'ilegible'
    elegidos.add(n)
  }
  return NIVELES_DE_LA_ESCALERA.filter((n) => elegidos.has(n))
}

export interface EscaleraLeida {
  niveles?: NivelDeLaEscalera[] | 'ilegible'
  en_juego?: LoQueEstaEnJuego | 'ilegible'
  pregunta?: PreguntaDeLaPieza | 'ilegible'
}

/**
 * las líneas de la escalera dentro de «## Estructura»: «Niveles: …», «En juego: para … · …» y «Pregunta: «…» · abre en plano N · cierra en plano M».
 * Lo que no viene queda sin dato; lo que viene mal escrito, `ilegible`; con dos, vale la primera.
 */
export function leerEscalera(lineas: string[]): EscaleraLeida {
  const r: EscaleraLeida = {}
  for (const raw of lineas) {
    const m = /^\s*(?:[-*•]\s+)?\*{0,2}([^:*]{2,20}?)\*{0,2}\s*:\s*\*{0,2}\s*(.+)$/.exec(raw)
    if (!m) continue
    const k = sinTildes(m[1]).trim()
    const valor = m[2].replace(/\*+$/, '')
    const partes = valor.split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean)
    if (k === 'niveles' && r.niveles === undefined) r.niveles = leerNiveles(valor)
    else if (k === 'en juego' && r.en_juego === undefined) {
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

/** lo que le falta a la escalera (una línea por falta, para la mesa); vacío = completa. Solo se comprueba lo que la mesa declaró en «Niveles:». */
export function faltasDeLaEscalera(o: {
  escalera: EscaleraLeida
  planos: ReadonlyArray<{ n: number; rol?: string; tension?: TensionDelPlano }>
  tensionesIlegibles: readonly number[]
}): string[] {
  const nv = o.escalera.niveles
  if (nv === undefined) return ['«## Estructura» no dice «Niveles:» (qué niveles de la escalera aplica la pieza: hechos, gancho, en juego, arco, claridad, sello; o «los 6»)']
  if (nv === 'ilegible') return ['«Niveles:» va como una lista de hechos, gancho, en juego, arco, claridad y sello (o «los 6»)']
  const out: string[] = []
  const n = o.planos.length
  if (nv.includes('en_juego')) {
    const ej = o.escalera.en_juego
    if (ej === undefined) out.push('«## Estructura» no dice «En juego:» (para quién mira · qué gana o pierde)')
    else if (ej === 'ilegible') out.push('«En juego:» va como «para <quién mira> · <qué gana o pierde>»')
  }
  if (nv.includes('arco')) {
    const pr = o.escalera.pregunta
    if (pr === undefined) out.push('«## Estructura» no dice «Pregunta:» (la pregunta que abre la pieza, dónde abre y dónde cierra)')
    else if (pr === 'ilegible') out.push('«Pregunta:» va como «la pregunta · abre en plano N · cierra en plano M»')
    else if (!(pr.abre >= 1 && pr.abre < pr.cierra && pr.cierra <= n)) out.push(`la pregunta abre en el plano ${pr.abre} y cierra en el ${pr.cierra}: tiene que abrir antes de cerrar y cerrarse dentro de la pieza (planos 1 a ${n})`)
  }
  // (d) con los 6 niveles (historia o explicador): un giro EN EL CUERPO: ni el primero (el gancho, uno solo por firma de Emilio) ni el último; con menos de 3
  //     planos no hay cuerpo. Lenovo 16:55Z: no va atado a «gancho»; en un corto de producto u oferta no se pide
  const losSeis = NIVELES_DE_LA_ESCALERA.every((x) => nv.includes(x))
  if (losSeis && n >= 3 && !o.planos.some((p, i) => p.rol === 'giro' && i > 0 && i < n - 1)) out.push('ningún plano del cuerpo (ni el primero ni el último) tiene «Rol: giro» (un desvío y su regreso; no es un 2.º gancho)')
  if (nv.includes('arco')) {
    const sin = o.planos.filter((p) => !p.tension && !o.tensionesIlegibles.includes(p.n)).map((p) => p.n)
    if (sin.length) out.push(`${sin.length === 1 ? 'el plano' : 'los planos'} ${sin.join(', ')} no dice${sin.length === 1 ? '' : 'n'} «Tensión:» (sube | se mantiene | se suelta)`)
    if (o.tensionesIlegibles.length) out.push(`${o.tensionesIlegibles.length === 1 ? 'el plano' : 'los planos'} ${o.tensionesIlegibles.join(', ')} no escribe${o.tensionesIlegibles.length === 1 ? '' : 'n'} «Tensión:» como sube, se mantiene o se suelta`)
    if (!sin.length && !o.tensionesIlegibles.length) {
      const primeraSube = o.planos.findIndex((p) => p.tension === 'sube')
      if (primeraSube < 0 || !o.planos.some((p, i) => i > primeraSube && p.tension === 'se_suelta')) out.push('la tensión tiene que subir en algún plano y soltarse en uno posterior (el arco)')
    }
  }
  return out
}

/** la escalera que se guarda (completa): los niveles declarados y solo los datos de esos niveles; `null` si la leída no está completa */
export function escaleraDeclarada(e: EscaleraLeida): EscaleraDeLaPieza | null {
  if (!Array.isArray(e.niveles)) return null
  const ej = e.niveles.includes('en_juego') ? e.en_juego : undefined
  const pr = e.niveles.includes('arco') ? e.pregunta : undefined
  if (ej === 'ilegible' || pr === 'ilegible') return null
  return { niveles: e.niveles, ...(ej ? { en_juego: ej } : {}), ...(pr ? { pregunta: pr } : {}) }
}

const FLECHA: Record<TensionDelPlano, string> = { sube: '↑', se_mantiene: '→', se_suelta: '↓' }
/** (e) la curva de tensión en una línea («1 ↑ · 2 → · 3 ↓»), para quien revisa o aprueba */
export const curvaDeTension = (planos: ReadonlyArray<{ n: number; tension?: TensionDelPlano }>): string =>
  planos.filter((p) => p.tension).map((p) => `${p.n} ${FLECHA[p.tension!]}`).join(' · ')

/** las líneas que `guionLegible` suma arriba de los planos (la jefatura y la tarjeta del dueño las leen): los niveles declarados y lo de cada uno */
export function lineasDeLaEscalera(e: EscaleraDeLaPieza, planos: ReadonlyArray<{ n: number; tension?: TensionDelPlano }>): string[] {
  return [
    `Niveles de la escalera: ${e.niveles.map(nombreDelNivel).join(', ')}`,
    ...(e.en_juego ? [`En juego: para ${e.en_juego.para} · ${e.en_juego.gana_o_pierde}`] : []),
    ...(e.pregunta ? [`Pregunta: «${e.pregunta.texto}» (abre en el plano ${e.pregunta.abre}, se cierra en el plano ${e.pregunta.cierra})`] : []),
    ...(e.niveles.includes('arco') ? [`Curva de tensión: ${curvaDeTension(planos)}`] : []),
  ]
}

/** (a) la lista de revisión del guion por capas: GUÍA, no reja. La mesa aplica los niveles que declaró y la recorre antes de entregar (acumulativa) */
export const LISTA_DE_REVISION_DEL_GUION = 'Antes de entregar, revisa el guion por capas con los niveles que declaraste en «Niveles:» (es una guía, no una reja; cada capa conserva la anterior): 1) hechos: van en un orden que se sigue; 2) gancho: uno solo al inicio; con los 6 niveles, además, en el cuerpo un desvío y su regreso (el plano «giro»); 3) en juego: está claro qué gana o pierde quien mira; 4) arco: la tensión sube y se suelta, y la pregunta que se abre se cierra dentro de la pieza; 5) claridad: quien mira lo entiende al 100 % (si no, reformula); 6) sello: la pieza tiene el sello del manual (siempre).'

/** lo que la mesa recibe con el interruptor encendido: la línea de los niveles y las de cada nivel dentro de «## Estructura», y la tensión de cada plano */
export const ESCALERA_DE_LA_PIEZA = [
  'Niveles: <los que aplica esta pieza, de: hechos, gancho, en juego, arco, claridad, sello; o «los 6»>   (guía, no reja: corto de producto u oferta → hechos, gancho, en juego, claridad; historia o explicador de 20 s o más → los 6; el sello va siempre)',
  '(si declaras «en juego») En juego: para <quién mira: un caso de uso, un problema o un personaje con el que se conecta> · <qué gana o pierde>',
  '(si declaras «arco») Pregunta: «<la pregunta que la pieza abre>» · abre en plano <N> · cierra en plano <M>   (una sola; se cierra dentro de la pieza)',
  '(si declaras «arco», en cada plano: «Tensión: sube | se mantiene | se suelta»; en algún plano sube y en uno posterior se suelta)',
  '(si declaras «los 6»: en el cuerpo, ni el primero ni el último, al menos UN plano con «Rol: giro»: un desvío y su regreso; NO es un 2.º gancho)',
]
