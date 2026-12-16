/**
 * 30-nov · Sprint 3 · M6 «sonido» (CC3) · tramo 1 (M6a): los EFECTOS de cada plano, escritos en la hoja de planos.
 * La mesa (un agente) traduce la intención («whoosh corto cuando entra el logo») a un PAPEL del kit sonoro del cliente, de una lista cerrada,
 * y dice en qué segundo del plano cae. El código solo VERIFICA: que el papel exista, que el momento caiga dentro del plano y que dos efectos
 * no se encimen. Lo que no pasa se avisa y no se usa; nunca se adivina otro papel.
 * Nada consume esto todavía: el kit lo fabrica earshot en el servicio de voz (M6b) y la mezcla va en el unidor (M6c).
 * Diseño: raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md
 */

/**
 * Los papeles del kit (los del preset `launch` de earshot v1.0.0 `7a7f7c5`, sin `suck`, que el preset deja apagado) + `logo`, el logo sonoro del cliente.
 * Cada papel es UN sonido fijo del kit del cliente; la guía en español va en la hoja para que la mesa elija bien.
 */
export const PAPELES_DEL_KIT = {
  'whoosh.short': 'paso rápido de aire, para un corte o algo que entra veloz',
  'whoosh.long': 'paso de aire grande, para una revelación o un cambio fuerte',
  riser: 'subida que crece hasta un momento',
  swell: 'oleada suave que abre o cierra',
  drop: 'caída grave después de una subida',
  hit: 'golpe seco en un corte',
  land: 'algo que aterriza o se apoya con peso',
  'land.light': 'toque suave al apoyarse',
  pop: 'aparece algo pequeño (un icono, un precio)',
  tick: 'tic fino, en series',
  'tick.crisp': 'tic brillante',
  tock: 'toc de madera',
  click: 'clic de interfaz',
  'click.confirm': 'clic que confirma',
  snap: 'chasquido de interruptor',
  key: 'tecla',
  'key.space': 'barra espaciadora',
  'key.return': 'tecla de enter',
  bell: 'campanita afinada',
  text: 'nota corta cuando aparece un texto',
  logo: 'el logo sonoro del cliente (1–2 s), una vez, al cierre',
} as const
export type PapelDelKit = keyof typeof PAPELES_DEL_KIT

/** dos efectos del mismo plano más cerca que esto se enciman: el segundo no entra */
export const SEPARACION_MINIMA_S = 0.25
/** más efectos que esto en un plano es ruido: los de más no entran */
export const MAX_EFECTOS_POR_PLANO = 3

export interface EfectoDelPlano {
  papel: PapelDelKit
  /** segundo DENTRO del plano en que cae el efecto (0 = el corte de entrada) */
  en_s: number
  /** para qué es, como lo escribió la mesa (guía para la mezcla; no se oye) */
  para?: string
}

/** lo que se dice que el plano NO lleva efectos */
const SIN_EFECTOS = /^(ningun[oa]?|no|nada|sin efectos?|sin sonido|-+|—|–|n\/a)$/

/** «whoosh short», «Whoosh_Short», «whoosh.short» → `whoosh.short` si es un papel del kit; si no, null */
export function papelDelKit(t: string): PapelDelKit | null {
  const k = t.trim().toLowerCase().replace(/[\s_]+/g, '.').replace(/\.{2,}/g, '.')
  return Object.prototype.hasOwnProperty.call(PAPELES_DEL_KIT, k) ? (k as PapelDelKit) : null
}

/** el momento: «en 1,5 s», «a los 2 s», «2s», «al final» (la duración del plano). Sin momento (o «al corte», «al inicio») = 0, el corte de entrada */
function momento(t: string, dura: number): number | null {
  const s = t.toLowerCase()
  if (/\bal (final|cierre|terminar)\b/.test(s)) return dura
  const m = /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*s(?:eg(?:undos?)?)?\b/.exec(s)
  return m ? Number(m[1].replace(',', '.')) : null
}

/**
 * los efectos de un plano, desde el texto YA limpio del campo «Sonido» (varios separados por «;» o por renglón):
 * «whoosh.short en 0,2 s · entra el logo; pop en 2 s · aparece el precio».
 * `dura` = lo que dura el plano (para verificar el momento). Devuelve los efectos válidos y un aviso por cada uno que no entra.
 */
export function efectosDelPlano(v: string, dura: number, n: number): { efectos: EfectoDelPlano[]; avisos: string[] } {
  const efectos: EfectoDelPlano[] = []
  const avisos: string[] = []
  const t = v.trim()
  if (!t || SIN_EFECTOS.test(t.toLowerCase().replace(/[.()]/g, '').trim())) return { efectos, avisos }
  for (const crudo of t.split(/\s*[;\n]\s*/)) {
    const x = crudo.trim()
    if (!x) continue
    const [cabeza, ...resto] = x.split(/\s+[·—–-]\s+/)
    const m = /^([a-z][a-z._ ]*?)(?=\s+(?:en|a los|al|desde)\b|\s+\d|\s*$)/i.exec(cabeza.trim())
    const papel = m ? papelDelKit(m[1]) : null
    if (!papel) { avisos.push(`plano ${n}: el sonido «${x}» no nombra un papel del kit y no se usa`); continue }
    const en = momento(cabeza, dura) ?? 0
    if (!(en >= 0 && en <= dura)) { avisos.push(`plano ${n}: el sonido «${x}» cae en ${en} s, fuera del plano (dura ${dura} s), y no se usa`); continue }
    if (efectos.length >= MAX_EFECTOS_POR_PLANO) { avisos.push(`plano ${n}: más de ${MAX_EFECTOS_POR_PLANO} efectos; «${x}» no se usa`); continue }
    const choca = efectos.find((e) => Math.abs(e.en_s - en) < SEPARACION_MINIMA_S)
    if (choca) { avisos.push(`plano ${n}: el sonido «${x}» se encima con «${choca.papel}» (menos de ${SEPARACION_MINIMA_S} s) y no se usa`); continue }
    const para = resto.join(' · ').trim()
    efectos.push({ papel, en_s: en, ...(para ? { para } : {}) })
  }
  efectos.sort((a, b) => a.en_s - b.en_s)
  return { efectos, avisos }
}

/**
 * 13-dic · criterio de Emilio: la mesa decide PLANO POR PLANO y pone efectos SOLO DONDE SUMAN (un criterio, no una regla: como el ensayo 3D)
 * Lo que la hoja le dice a la mesa sobre el sonido del plano.
 */
export const CRITERIO_DEL_SONIDO = 'decide tú plano por plano: un efecto va solo donde suma (un corte, algo que entra o aparece, el cierre con el logo); la mayoría de los planos no lleva ninguno, y un efecto de más estorba'

/** la línea de la hoja que pide los efectos (con el criterio, la lista cerrada de papeles y su guía) */
export function lineaDeSonidoDeLaHoja(): string {
  const lista = (Object.entries(PAPELES_DEL_KIT) as Array<[string, string]>).map(([k, g]) => `${k} (${g})`).join(', ')
  return `Sonido: ninguno | <papel> en <N> s · <para qué>; … (${CRITERIO_DEL_SONIDO}. Hasta ${MAX_EFECTOS_POR_PLANO} efectos del plano, N = segundo dentro del plano; papeles: ${lista}; ninguno si el plano no lleva efectos)`
}
