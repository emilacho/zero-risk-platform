/**
 * 30-nov · añadido a M1 (decisión de Emilio 29-nov 16:40Z · REPASO §5, reel 10) · CC1.
 * Cuando un clip lleva un VIDEO de referencia (un ensayo gris, un plano de otra pieza…), el pedido dice:
 *  · para qué sirve y solo para eso (cámara, tiempos, encuadre, puesta en escena, movimiento);
 *  · qué no se dibuja nunca de él;
 *  · qué tramo exacto no se copia.
 * Sin esto, el modelo copia del video lo que no corresponde (sus figuras grises, su arena gris…).
 * Hoy ningún clip lleva video de referencia: el primero que lo use es el ensayo 3D gris (M16 · CC3). Es solo texto, US$ 0.
 */

export type UsoDelVideo = 'camara' | 'tiempos' | 'encuadre' | 'puesta' | 'movimiento'

const USOS: Record<UsoDelVideo, string> = {
  camara: 'the camera path',
  tiempos: 'timing',
  encuadre: 'framing',
  puesta: 'staging',
  movimiento: 'the movement of what moves',
}

export interface VideoDeReferencia {
  /** el número con que el pedido lo nombra («Video 1») · por omisión 1 */
  indice?: number
  /** qué es, en inglés y en pocas palabras («a grey 3D blocking previs») */
  que_es: string
  /** para qué sirve: lo único que se toma de él */
  usos: UsoDelVideo[]
  /** lo que nunca se dibuja de él («its grey figures», «its grey sand») */
  nunca_dibujar: string[]
  /** los tramos que no se copian, con lo que pasa en ellos («the camera sees only the back of the blue figure's head») */
  no_copiar?: Array<{ desde_s: number; hasta_s: number; que: string }>
  /**
   * 21-dic · M1 (4) · decisión de Emilio 21:21Z: «enlace figura de color → personaje» (reel 10: el «Mapa de color a personaje»).
   * Qué figura es quién: el color en inglés, como lo dice el pedido («blue»), y a quién representa («the client»). Colores únicos.
   */
  figuras?: Array<{ color: string; es: string; /** 22-dic · M16 (A) · CC4 · los números de imagen de su lámina o ficha en el mismo pedido («Image 2») · sin ellos, solo el nombre */ imagenes?: number[] }>
  /** 21-dic · M1 (4) · cuánto dura el video: un tramo que no se copia tiene que caer dentro */
  duracion_s?: number
}

/** «a», «a and b», «a, b and c» (sin quitar nada de la lista) */
const lista = (xs: string[]) => xs.map((x, k) => (k === 0 ? x : k === xs.length - 1 ? ` and ${x}` : `, ${x}`)).join('')

/** 8.4 → «0:08.4» (la forma en que se nombra un instante del video) · se redondea a décimas ANTES de partir en minutos: 59.96 → «1:00.0», nunca «0:60.0» (CC6 sobre #1305) */
export function instante(s: number): string {
  const decimas = Math.round(s * 10)
  return `${Math.floor(decimas / 600)}:${((decimas % 600) / 10).toFixed(1).padStart(4, '0')}`
}

/** lo que pasa en un tramo, sin el punto final (la frase lo agrega: nunca «..») */
const sinPuntoFinal = (x: string) => x.trim().replace(/\.+$/, '').trim()

export function textoDelVideoDeReferencia(v: VideoDeReferencia): { ok: true; texto: string } | { ok: false; errores: string[] } {
  const errores: string[] = []
  const i = v.indice ?? 1
  if (!Number.isInteger(i) || i < 1) errores.push('el número del video es un entero desde 1')
  const que = (v.que_es ?? '').trim()
  if (!que) errores.push('falta decir qué es el video')
  const usos = [...new Set(v.usos ?? [])]
  if (!usos.length) errores.push('falta para qué sirve el video (cámara, tiempos, encuadre, puesta o movimiento): sin eso el modelo lo copia entero')
  if (usos.some((u) => !(u in USOS))) errores.push(`uso desconocido: los usos son ${Object.keys(USOS).join(', ')}`)
  const nunca = (v.nunca_dibujar ?? []).map((x) => x.trim()).filter(Boolean)
  if (!nunca.length) errores.push('falta qué no se dibuja nunca del video')
  const tramos = v.no_copiar ?? []
  for (const t of tramos) {
    if (!(Number.isFinite(t.desde_s) && Number.isFinite(t.hasta_s) && t.desde_s >= 0 && t.hasta_s > t.desde_s)) errores.push(`el tramo «${t.que}» va de un segundo a otro mayor`)
    if (!sinPuntoFinal(t.que ?? '')) errores.push('a un tramo que no se copia le falta qué pasa en él')
    if (v.duracion_s !== undefined && Number.isFinite(t.hasta_s) && t.hasta_s > v.duracion_s + 1e-9) errores.push(`el tramo «${t.que}» termina después del video (${v.duracion_s} s)`)
  }
  const figuras = v.figuras ?? []
  for (const f of figuras) {
    if (!(f.color ?? '').trim()) errores.push('a una figura le falta su color')
    if (!sinPuntoFinal(f.es ?? '')) errores.push(`la figura ${f.color || 'sin color'} no dice a quién representa`)
    if ((f.imagenes ?? []).some((k) => !Number.isInteger(k) || k < 1)) errores.push(`la figura ${f.color || 'sin color'} nombra una imagen que no es un entero desde 1`)
  }
  const colores = figuras.map((f) => (f.color ?? '').trim().toLowerCase()).filter(Boolean)
  if (new Set(colores).size !== colores.length) errores.push('dos figuras con el mismo color: el pedido no sabría cuál es cuál')
  if (errores.length) return { ok: false, errores }
  const partes = [
    `Video ${i} is ${que}. Use it only for ${lista(usos.map((u) => USOS[u]))}.`,
    `Never render ${lista(nunca)}.`,
    ...(figuras.length ? [`In Video ${i}, ${lista(figuras.map((f) => `the ${f.color.trim()} figure is ${sinPuntoFinal(f.es)}${f.imagenes?.length ? ` (${f.imagenes.length === 1 ? 'Image' : 'Images'} ${lista(f.imagenes.map(String))})` : ''}`))}.`] : []),
    ...tramos.map((t) => `In Video ${i}, from ${instante(t.desde_s)} to ${instante(t.hasta_s)}, ${sinPuntoFinal(t.que)}. Do not copy that.`),
  ]
  return { ok: true, texto: partes.join(' ') }
}
