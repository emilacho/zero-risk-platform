/**
 * 22-dic · S4-01 (rediseño de #1405 con CC1 y CC3) · LOS MOMENTOS DE LA LÍNEA: dónde cae cada gesto del sujeto, para que el sonido (CC3,
 * S4-01 c) ponga su golpe ahí sin leer la hoja por su lado.
 *  · Un momento = `{ plano, en_s, tipo }`: `plano` es el n de la hoja, `en_s` el segundo DENTRO del plano (como `sonido: [{ papel, en_s }]`),
 *    `tipo` uno de `anticipa | arranca | frena` (nombres fijos: CC3 decide qué golpe le toca a cada uno).
 *  · Solo cuentan los planos donde el sujeto SE DIBUJÓ (`dibujados` de `movimientosDeLaPieza` con `DIBUJO_DEL_SUJETO`): si ganó la cámara,
 *    no hay gesto y no hay golpe.
 *  · Los segundos se miden contra el plano REAL (los cortes): un momento que cae fuera del plano cortado no va.
 *  · No dependen de la luz. Uno de cada tipo por plano, ordenados por plano y por segundo.
 * Puro: mismos planos ⇒ mismos momentos. US$ 0. Agnóstico.
 */

export const TIPOS_DE_MOMENTO = ['anticipa', 'arranca', 'frena'] as const
export type TipoDeMomento = (typeof TIPOS_DE_MOMENTO)[number]
export interface MomentoDeLaLinea { plano: number; en_s: number; tipo: TipoDeMomento }
/** el id con que `movimientosDeLaPieza` anota en `dibujados` el plano donde dibujó al sujeto (lo usa CC1 al sumar `animacionesDelSujeto`) */
export const DIBUJO_DEL_SUJETO = 'movimiento_del_sujeto'

/** lo que hace falta de cada plano: su n, sus segundos reales en la pieza y los 3 momentos del sujeto (la forma de `MovimientoDelSujeto` de #1405) */
export interface PlanoConMomentos {
  n: number
  desde: number
  hasta: number
  sujeto?: { anticipa_s: number; arranca_s: number; frena_s: number }
}

const r4 = (x: number) => Math.round(x * 10000) / 10000
const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function momentosDeLaLinea(planos: readonly PlanoConMomentos[], dibujados: readonly { n: number; id: string }[]): MomentoDeLaLinea[] {
  const conSujeto = new Set(dibujados.filter((d) => d.id === DIBUJO_DEL_SUJETO).map((d) => d.n))
  const salida: MomentoDeLaLinea[] = []
  const vistos = new Set<number>()
  for (const p of planos) {
    if (!conSujeto.has(p.n) || vistos.has(p.n) || !p.sujeto) continue
    vistos.add(p.n)
    const largo = p.hasta - p.desde
    if (!(largo > 0)) continue
    const s = p.sujeto
    const segundos: Record<TipoDeMomento, unknown> = { anticipa: s.anticipa_s, arranca: s.arranca_s, frena: s.frena_s }
    for (const tipo of TIPOS_DE_MOMENTO) {
      const en = segundos[tipo]
      if (finito(en) && en >= 0 && en <= largo) salida.push({ plano: p.n, en_s: r4(en), tipo })
    }
  }
  return salida.sort((a, b) => a.plano - b.plano || a.en_s - b.en_s)
}
