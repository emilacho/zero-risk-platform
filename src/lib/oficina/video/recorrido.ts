/**
 * 22-dic · Sprint 4 · S4-02 (a, b) · LA PIEZA-RECORRIDO: una lista contada como UN mundo que recorre UN personaje; cada punto es un lugar de ese mundo
 * con una metáfora física atada a la frase de la voz.
 * Ficha 02, cómo se usa (literal): «1. se elige UN mundo y UN personaje que lo recorre; 2. cada punto de la lista es un lugar de ese mundo; 3. cada problema o solución
 * tiene un objeto físico que lo cuenta (peaje, mapa, cambio de vía); 4. la cámara viaja de un lugar al siguiente sin salir del mundo». Y: «el MISMO mundo y el
 * MISMO personaje en todos los planos: si cada plano inventa su escena, se pierde la continuidad; que cada metáfora sea un objeto concreto atado a una frase de la voz».
 *
 * La mesa decide si la pieza es un recorrido (herramienta, no obligación). El código comprueba lo exacto: mundo, personaje declarado, puntos 1..N en orden, cada
 * punto con lugar, metáfora y frase, y la frase dentro de la locución del plano cuando el plano la trae. Se usa completo o no se usa.
 * Lo que lee: el mundo y el personaje van a «lo que no cambia» y el personaje a TODOS los planos (su ficha viaja con cada imagen y cada clip); el punto va en la
 * imagen clave y en el clip de su plano. Solo con `limites.video.pieza_recorrido` en `true` exacto. Puro: sin red, sin base.
 */

export interface RecorridoDeLaPieza {
  /** el único lugar de la pieza: cada punto es un sitio de este mundo */
  mundo: string
  /** el personaje que recorre todos los planos, tal como lo escribió la mesa (se resuelve contra «## Personajes») */
  personaje: string
}
export interface PuntoDelRecorrido {
  k: number
  de: number
  /** el sitio del mundo donde cae este punto */
  lugar: string
  /** el objeto físico que cuenta el punto */
  metafora: string
  /** las palabras de la voz a las que se ata la metáfora */
  frase: string
}

/** el interruptor de la plantilla: solo `limites.video.pieza_recorrido` en `true` exacto */
export const piezaRecorridoEncendida = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).pieza_recorrido === true
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** para comparar la frase con la locución: sin tildes, comillas, signos ni espacios de más */
export const normalDeLaFrase = (s: string): string => sinTildes(s).replace(/[«»"“”'‘’`¿?¡!.,;:…—–-]/g, ' ').replace(/\s+/g, ' ').trim()

/** «## Recorrido» (título de la sección) */
export const esRecorrido = (titulo: string): boolean => /^recorrido\b/.test(sinTildes(titulo).replace(/^[\s#*]+/, '').trim())

/** las líneas de «## Recorrido»: «Mundo: …» y «Personaje: …» (viñetas y negrita admitidas) */
export function leerRecorrido(lineas: string[]): Partial<RecorridoDeLaPieza> {
  const r: Partial<RecorridoDeLaPieza> = {}
  for (const raw of lineas) {
    const m = /^\s*(?:[-*•]\s+)?\*{0,2}([^:*]{2,30}?)\*{0,2}\s*:\s*\*{0,2}\s*(.+)$/.exec(raw)
    if (!m) continue
    const k = sinTildes(m[1]).trim()
    const v = m[2].replace(/\*+$/, '').trim()
    if (!v) continue
    if (k === 'mundo' && !r.mundo) r.mundo = v
    else if (k === 'personaje' && !r.personaje) r.personaje = v
  }
  return r
}

/** «Punto: 2 de 4 · lugar: el túnel · metáfora: un peaje · frase: «lo pagas dos veces»» → el punto; mal escrito: `ilegible` */
export function leerPunto(v: string): PuntoDelRecorrido | 'ilegible' {
  const partes = v.split(/\s*·\s*/).map((x) => x.trim()).filter(Boolean)
  const kn = /^(\d+)\s*(?:de|\/)\s*(\d+)$/i.exec(partes[0] ?? '')
  if (!kn) return 'ilegible'
  const p: Partial<PuntoDelRecorrido> = { k: Number(kn[1]), de: Number(kn[2]) }
  for (const x of partes.slice(1)) {
    const m = /^([^:]{3,12}):\s*(.+)$/.exec(x)
    if (!m) return 'ilegible'
    const k = sinTildes(m[1]).trim()
    const val = m[2].trim().replace(/^[«"“]\s*|\s*[»"”]$/g, '')
    if (k === 'lugar') p.lugar = val
    else if (k === 'metafora') p.metafora = val
    else if (k === 'frase') p.frase = val
    else return 'ilegible'
  }
  return { k: p.k!, de: p.de!, lugar: p.lugar ?? '', metafora: p.metafora ?? '', frase: p.frase ?? '' }
}

/** lo que le falta a un recorrido (una línea por falta, para la mesa); vacío = completo o sin recorrido */
export function faltasDelRecorrido(o: {
  recorrido: Partial<RecorridoDeLaPieza> | null
  /** el personaje resuelto contra «## Personajes» (null si no está) */
  personajeId: string | null
  planos: ReadonlyArray<{ n: number; punto?: PuntoDelRecorrido; locucion?: string }>
  ilegibles: readonly number[]
}): string[] {
  const con = o.planos.filter((p) => p.punto)
  if (!o.recorrido && !con.length && !o.ilegibles.length) return []
  const out: string[] = []
  if (!o.recorrido) { out.push('los planos dicen «Punto:» pero falta la sección «## Recorrido» (Mundo y Personaje)'); return out }
  if (!o.recorrido.mundo) out.push('falta «Mundo:» (el único lugar de la pieza)')
  if (!o.recorrido.personaje) out.push('falta «Personaje:» (quien recorre todos los planos)')
  else if (!o.personajeId) out.push(`«${o.recorrido.personaje}» no está en «## Personajes»: el personaje del recorrido necesita su ficha`)
  for (const n of o.ilegibles) out.push(`el plano ${n} no escribe «Punto:» como «k de N · lugar: … · metáfora: … · frase: «…»»`)
  if (con.length < 2) { out.push('un recorrido necesita al menos 2 puntos («Punto:» en 2 planos o más)'); return out }
  const totales = new Set(con.map((p) => p.punto!.de))
  if (totales.size > 1) out.push('los puntos no dicen el mismo total («k de N»)')
  else if ([...totales][0] !== con.length) out.push(`los puntos dicen ${[...totales][0]} y hay ${con.length} planos con «Punto:»`)
  if (con.some((p, i) => p.punto!.k !== i + 1)) out.push('los puntos van del 1 al último en el orden de los planos')
  for (const p of con) {
    const sin = [!p.punto!.lugar ? 'lugar' : '', !p.punto!.metafora ? 'metáfora' : '', !p.punto!.frase ? 'frase' : ''].filter(Boolean)
    if (sin.length) out.push(`el punto del plano ${p.n} no dice ${sin.join(', ')}`)
    else if (typeof p.locucion === 'string' && p.locucion.trim() && !normalDeLaFrase(p.locucion).includes(normalDeLaFrase(p.punto!.frase))) {
      out.push(`la frase del punto del plano ${p.n} («${p.punto!.frase}») no está en su locución: la metáfora se ata a lo que dice la voz`)
    }
  }
  return out
}

/** la línea del mundo y del personaje que se suma a «lo que no cambia» (va igual en cada imagen y cada clip) */
export const lineaDelMundo = (r: RecorridoDeLaPieza): string =>
  `One world for the whole piece: ${r.mundo}. Every shot is a place in this same world (never a new scene); the camera travels from one place to the next without leaving it. The same guide character, «${r.personaje}», appears in every shot.`

/** la línea del punto, en la imagen clave y en el clip de su plano */
export const lineaDelPunto = (p: PuntoDelRecorrido): string =>
  `Point ${p.k} of ${p.de} of the journey: the place in the world is ${p.lugar}; the physical metaphor in frame is ${p.metafora}, told by the voice line «${p.frase}».`

/** la sección que la mesa recibe con el interruptor encendido (opcional: la mesa decide si la pieza es un recorrido) */
export const RECORRIDO_DE_LA_PIEZA = [
  '## Recorrido   (OPCIONAL: solo si la pieza es una lista contada como UN mundo que recorre UN personaje; si no, no escribas esta sección)',
  'Mundo: <el único lugar de la pieza: cada punto de la lista es un sitio de este mundo>',
  'Personaje: <un nombre de «## Personajes»: sale en TODOS los planos>',
  '(y en cada plano que cuenta un punto: «Punto: k de N · lugar: <el sitio del mundo> · metáfora: <el objeto físico que lo cuenta> · frase: «<las palabras de la voz a las que se ata>»»)',
]
