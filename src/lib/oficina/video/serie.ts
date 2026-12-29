/**
 * 22-dic · Sprint IMPLEMENTAR · M10 (b) · LA SERIE POR ETAPAS con imagen guía y encuadre/luz fijos.
 * Emilio 21:30Z (M10): «series por etapas con imagen guía y encuadre/luz fijos» (la prueba pagada, NO todavía).
 * Cómo se usa en el video (reel 27, REPASO §9): «la primera imagen es el contorno de la casa terminada, en alambre… en las 12 etapas no cambian ni el encuadre
 * ni la luz»; «consistencia del objeto entre generaciones — la misma casa en 4 etapas distintas, misma geometría y paleta».
 *
 * La mesa escribe UNA serie por hoja (sección «## Serie por etapas»: imagen guía, encuadre y luz) y cada plano de la serie dice «Etapa: k de N · lo que cambia».
 * El código: la imagen guía viaja de referencia en la imagen clave de cada etapa, y el encuadre y la luz van PALABRA POR PALABRA en cada imagen clave y cada clip.
 * Solo con el interruptor `limites.video.serie_por_etapas` en `true` exacto: apagado, la hoja se lee y se pide igual que hoy. Puro: sin red, sin base, sin modelo.
 */
import type { FotoDeReferencia } from '../foto-de-referencia'

export interface ImagenGuiaDeLaSerie {
  /** una foto propia del cliente (como la escribe la mesa: puede venir acortada; el orquestador la resuelve) */
  foto_id?: string
  /** o qué dibujar: el resultado terminado (contorno, boceto) que guía todas las etapas; se genera una vez, antes de las imágenes clave */
  generar?: string
}
export interface SerieDeEtapas {
  guia: ImagenGuiaDeLaSerie
  encuadre: string
  luz: string
}
export interface EtapaDelPlano {
  n: number
  de: number
  /** lo que cambia en esta etapa (lo demás no cambia) */
  cambia: string
}

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const linea = (l: string) => l.replace(/^\s*[-*•]\s+/, '').replace(/\*\*/g, '').trim()

/** el interruptor de la plantilla: solo `limites.video.serie_por_etapas` en `true` exacto */
export const seriePorEtapasEncendida = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).serie_por_etapas === true
}

/** la imagen guía GENERADA de una serie (la de una foto propia no se guarda: es la foto) */
export interface GuiaDeLaSerieGenerada { propuesta: string | null; url: string; costo_usd: number; generation_id?: string }

/** el título de la sección: «Serie por etapas» (o «Serie») */
export const esSerie = (titulo: string): boolean => /^serie( por etapas)?\b/.test(normal(titulo).trim())

/** la sección «## Serie por etapas»: lo que dice, aunque falte algo (lo que falta lo dice `faltasDeLaSerie`) */
export function leerSerie(lineas: readonly string[]): SerieDeEtapas {
  const s: SerieDeEtapas = { guia: {}, encuadre: '', luz: '' }
  for (const raw of lineas) {
    const m = /^([^:]{2,30}?)\s*:\s*(.*)$/.exec(linea(raw))
    if (!m) continue
    const k = normal(m[1]).replace(/\([^)]*\)/g, '').trim()
    const v = m[2].replace(/`/g, '').trim()
    if (/^(imagen guia|guia|imagen de guia)$/.test(k)) {
      const foto = /^foto\s*:\s*(\S+)/i.exec(v)
      const gen = /^generar\s*:\s*(.+)$/i.exec(v)
      if (foto) s.guia = { foto_id: foto[1] }
      else if (gen && gen[1].trim()) s.guia = { generar: gen[1].trim() }
    } else if (k === 'encuadre') s.encuadre = v
    else if (k === 'luz' || k === 'iluminacion') s.luz = v
  }
  return s
}

/** «Etapa: 2 de 4 · lo que cambia» en su propia línea del plano · null = el plano no la dice · `ilegible` = la dice pero no se entiende */
export function leerEtapa(lineas: readonly string[]): EtapaDelPlano | 'ilegible' | null {
  for (const raw of lineas) {
    const m = /^etapa\s*:\s*(.*)$/i.exec(linea(raw))
    if (!m) continue
    const e = /^(\d+)\s*(?:de|\/)\s*(\d+)\s*(?:[·:\-–—]\s*(.*))?$/i.exec(m[1].trim())
    if (!e) return 'ilegible'
    return { n: Number(e[1]), de: Number(e[2]), cambia: (e[3] ?? '').trim() }
  }
  return null
}

/** lo que le falta a la serie para usarse; vacío = completa (o no hay serie). Una línea por falta, en palabras para la mesa */
export function faltasDeLaSerie(planos: ReadonlyArray<{ n: number; etapa?: EtapaDelPlano }>, serie: SerieDeEtapas | null, ilegibles: readonly number[] = []): string[] {
  const con = planos.filter((p) => p.etapa)
  if (!serie && !con.length && !ilegibles.length) return []
  const out: string[] = []
  for (const n of ilegibles) out.push(`el plano ${n} no dice su etapa como «Etapa: k de N · lo que cambia»`)
  if (!serie) {
    out.push(`${con.length === 1 ? 'el plano' : 'los planos'} ${con.map((p) => p.n).join(', ')} dice${con.length === 1 ? '' : 'n'} «Etapa» y falta la sección «## Serie por etapas» con su imagen guía, su encuadre y su luz`)
    return out
  }
  if (!serie.guia.foto_id && !serie.guia.generar) out.push('la serie no tiene «Imagen guía:» (foto:<id> o generar: <el resultado terminado>)')
  if (!serie.encuadre) out.push('la serie no dice su «Encuadre:» (el mismo en todas las etapas)')
  if (!serie.luz) out.push('la serie no dice su «Luz:» (la misma en todas las etapas)')
  if (!con.length) { out.push('la serie no tiene planos: escribe «Etapa: k de N · lo que cambia» en cada plano de la serie'); return out }
  const de = con[0].etapa!.de
  if (con.length < 2) out.push('una serie por etapas necesita al menos 2 etapas')
  if (con.some((p) => p.etapa!.de !== de)) out.push('los planos de la serie no dicen el mismo total de etapas («k de N»)')
  else if (de !== con.length) out.push(`la serie dice ${de} etapas y la escriben ${con.length} planos`)
  const orden = [...con].sort((a, b) => a.n - b.n)
  if (orden.some((p, i) => p.etapa!.n !== i + 1)) out.push('las etapas van 1, 2, 3… en el orden de los planos, sin repetir ni saltar')
  const pos = orden.map((p) => planos.findIndex((x) => x.n === p.n))
  if (pos.some((x, i) => i > 0 && x !== pos[i - 1] + 1)) out.push('los planos de la serie van seguidos (un plano fuera de la serie los corta)')
  const sinQue = con.filter((p) => !p.etapa!.cambia).map((p) => p.n)
  if (sinQue.length) out.push(`${sinQue.length === 1 ? 'el plano' : 'los planos'} ${sinQue.join(', ')} no dice${sinQue.length === 1 ? '' : 'n'} qué cambia en su etapa`)
  return out
}

/** la línea de la etapa, IGUAL en la imagen clave y en el clip: qué etapa es, qué cambia, y el encuadre y la luz palabra por palabra */
export const lineaDeLaEtapa = (e: EtapaDelPlano, s: Pick<SerieDeEtapas, 'encuadre' | 'luz'>): string =>
  `Stage ${e.n} of ${e.de} of one series of the same subject: ${e.cambia}. Same framing in every stage (keep it identical): ${s.encuadre}. Same light in every stage (keep it identical): ${s.luz}.`

/** el papel de la imagen guía entre las referencias de la imagen clave de una etapa */
export const QUE_ES_LA_GUIA = 'the guide image of this series (the finished result): keep the same subject, geometry, proportions and palette; only what this stage changes is different'

/** el id con que viaja la imagen guía generada (no es una foto del cliente) */
export const idDeLaGuia = (propuesta: string | null): string => `guia-de-la-serie${propuesta ? `-${propuesta}` : ''}`

/** el pedido de la imagen guía cuando la mesa pidió generarla: el resultado terminado, con el encuadre y la luz de toda la serie */
export const promptDeLaGuia = (s: SerieDeEtapas): string =>
  `${String(s.guia.generar ?? '').trim()}. This is the guide image of a series of stages of the same subject: the finished result. Framing: ${s.encuadre}. Light: ${s.luz}. No text, no letters.`

/** lo que la imagen clave de un plano suma por la serie: la línea de la etapa y la guía como referencia (si cabe). Sin etapa o sin serie: nada */
export function serieEnLaImagenClave(p: { etapa?: EtapaDelPlano }, serie: SerieDeEtapas | null | undefined, guia: FotoDeReferencia | null | undefined): { linea: string; guia: FotoDeReferencia | null } {
  if (!p.etapa || !serie) return { linea: '', guia: null }
  return { linea: lineaDeLaEtapa(p.etapa, serie), guia: guia && guia.url ? guia : null }
}
