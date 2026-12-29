/**
 * 22-dic · Sprint 3 · M10 (a) · VARIOS PLANOS EN UNA SOLA CORRIDA cuando la escena sigue.
 * Respuesta de Lenovo (ORDEN 22-dic 07:22Z, pregunta 2, literal): «la plantilla (`limites.video.corrida_unica`, apagado) con la mesa marcando qué planos continúan».
 *
 *  · La mesa marca en la hoja «Continúa: sí» (la misma línea de M10 c). Con `limites.video.corrida_unica` en `true` exacto, los planos SEGUIDOS que continúan se piden
 *    al proveedor en UN solo clip, con un tramo por plano (`[0–3 s] … [3–7 s] …`): una sola toma, sin corte, así la escena no salta entre planos.
 *  · La corrida se corta cuando la suma pasaría lo que el modelo admite por clip (la ficha del catálogo): el plano que no cabe abre la corrida siguiente
 *    (y si M10 c está encendido, arranca del último cuadro real de la anterior).
 *  · Un plano con ensayo 3D no entra en una corrida (su video de referencia es de ese plano): abre la suya.
 *  · Al unir, el clip de la corrida se corta a lo que suman sus planos (como cualquier clip): nada nuevo en la unión.
 *
 * Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro.
 */
import { lineaDeAudio } from './audio-del-clip'

/** el interruptor de la plantilla: solo `limites.video.corrida_unica` en `true` exacto */
export const corridaUnicaEncendida = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).corrida_unica === true
}

type PlanoDeLaCorrida = { n: number; desde: number; hasta: number; continua?: true }
/** cuánto dura un plano en el guion (entero ≥ 1) · la MISMA cuenta para armar la corrida y para medirla (CC6 a9: un plano de 0,4 s cuenta 1 en los dos lados) */
export const duracionDelPlano = (p: Pick<PlanoDeLaCorrida, 'desde' | 'hasta'>): number => Math.max(1, Math.round(p.hasta - p.desde))
const dura = duracionDelPlano

/**
 * las corridas de la hoja: grupos de planos seguidos (en el orden del guion) donde cada uno después del primero dice «Continúa» y la suma de lo que duran
 * no pasa `segundosMax`. Solo devuelve los grupos de 2 o más (un plano solo es un clip como hoy). `aparte` = los planos que nunca entran (ensayo 3D). Puro.
 */
export function corridasDeLaHoja(planos: ReadonlyArray<PlanoDeLaCorrida>, segundosMax: number, aparte: ReadonlySet<number> = new Set()): number[][] {
  const orden = [...planos].sort((a, b) => a.n - b.n || a.desde - b.desde)
  const grupos: PlanoDeLaCorrida[][] = []
  for (const p of orden) {
    const g = grupos.at(-1)
    const suma = g ? g.reduce((s, x) => s + dura(x), 0) : 0
    const entra = !!g && p.continua === true && !aparte.has(p.n) && !aparte.has(g[0].n) && suma + dura(p) <= segundosMax
    if (entra) g!.push(p)
    else grupos.push([p])
  }
  return grupos.filter((g) => g.length > 1).map((g) => g.map((p) => p.n))
}

/** el número de segundos con una cifra decimal como mucho (3, 3.5) */
const s = (x: number) => String(Math.round(x * 10) / 10)

/**
 * el texto del clip de una corrida: una toma continua, sin cortes, con un tramo por plano (los segundos van desde el inicio del clip) y el audio una sola vez.
 * Cada tramo lleva lo que se ve, la cámara y cómo termina (el comienzo del tramo siguiente). Puro.
 */
export function textoDeLaCorrida(planos: ReadonlyArray<{ n: number; desde: number; hasta: number; se_ve: string; movimiento?: string; estado_final?: string }>, audio: string, musicaPropia = false): string {
  let t = 0
  const tramos = planos.map((p) => {
    const a = t
    t += dura(p)
    return [`[${s(a)}–${s(t)} s] ${p.se_ve.trim()}`, p.movimiento ? `Cámara: ${p.movimiento}.` : '', p.estado_final ? `Termina en: ${p.estado_final}.` : ''].filter(Boolean).join(' ')
  })
  return [`Una sola toma continua, SIN cortes, en ${planos.length} tramos (cada uno sigue del anterior):`, ...tramos, lineaDeAudio(audio, musicaPropia)].join('\n')
}

/** el aviso de un plano que va dentro de una corrida y traía su propia imagen (imagen clave o foto): no abre ningún clip (lo abre el primer plano de la corrida) */
export const avisoDeImagenDentroDeLaCorrida = (n: number, cabeza: number) =>
  `plano ${n}: va en la misma corrida que el plano ${cabeza} (la escena sigue sin corte), así que su imagen no abre ningún clip; la corrida arranca del cuadro del plano ${cabeza}`

/**
 * la línea de tiempo POR PLANO de los clips ya unidos: el clip de una corrida (un archivo) se reparte en sus planos con lo que dura cada uno en el guion, y el último
 * se lleva lo que sobra hasta el corte real (así la suma es la del clip). Lo leen la composición (el texto de cada plano en sus segundos) y la mezcla de efectos.
 * Sin corridas, devuelve los mismos clips. Puro.
 */
export function tramosDeLosClips<C extends { n: number; cortar_a_s: number }>(clips: ReadonlyArray<C>, pedidos: ReadonlyArray<{ n: number; corrida?: number[] }>, planos: ReadonlyArray<{ n: number; desde: number; hasta: number }>): Array<{ n: number; cortar_a_s: number }> {
  const deLaCorrida = new Map(pedidos.filter((p) => Array.isArray(p.corrida) && p.corrida.length > 1).map((p) => [p.n, p.corrida!]))
  return clips.flatMap((c) => {
    const miembros = deLaCorrida.get(c.n)
    if (!miembros) return [{ n: c.n, cortar_a_s: c.cortar_a_s }]
    const out: Array<{ n: number; cortar_a_s: number }> = []
    let queda = c.cortar_a_s
    for (const [i, n] of miembros.entries()) {
      const p = planos.find((x) => x.n === n)
      const s0 = i === miembros.length - 1 || !p ? queda : Math.min(queda, dura(p))
      if (s0 > 0) out.push({ n, cortar_a_s: Math.round(s0 * 1000) / 1000 })
      queda -= s0
    }
    return out
  })
}
