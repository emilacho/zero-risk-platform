/**
 * 30-dic · ORDEN de Emilio (C, CC4) · el WHOOSH EN LOS CORTES como OPCIÓN de estilo (decisión S4-18 (b) del 22-dic: «opción de estilo elegida en la
 * propuesta, no regla de la pieza, y audible (lección M6)»; verificación de CC3, `evidencia/2026-12-22-cc3-verificaciones-whoosh-y-musica/LEEME.md`).
 *
 * Interruptor APAGADO: `limites.video.golpe_en_los_cortes: true` (solo `true` exacto) y, como todo efecto, `limites.video.sonido: true`.
 *  · la hoja le ofrece al director la sección «## Sonido de los cortes» con su ficha (qué, para qué, cómo, resultado, quién lo ejecuta); el director
 *    decide si la pieza la lleva y con qué papel; sin la sección, o con «no», la pieza va como hoy;
 *  · el traductor del guion la lee (`leerGolpeDelCorte`) y queda en el guion (`golpe_del_corte`), así la propuesta aprobada la trae;
 *  · la plataforma pone el papel en el segundo 0 del plano que ENTRA en cada corte entre clips (`conElGolpeEnLosCortes`); entre los planos de una
 *    misma corrida no hay corte, así que ahí no va. Lo demás (el kit, el volumen, la medida de M6, lo que se encima) es la mezcla de siempre.
 * Puro: sin red ni base. Gasto: US$ 0 (las tomas son del kit del cliente).
 */
import type { Plantilla } from '../tipos'
import { MAX_EFECTOS_POR_PLANO, type EfectoDelPlano } from './sonido'

/** los papeles del kit que sirven de golpe en el corte (los dos «paso de aire» del kit) */
export const PAPELES_DEL_GOLPE = ['whoosh.short', 'whoosh.long'] as const
export type PapelDelGolpe = (typeof PAPELES_DEL_GOLPE)[number]

/** si el plano que entra ya trae un efecto antes de esto, ese efecto es el sonido del corte y el golpe no se agrega */
export const VENTANA_DEL_CORTE_S = 0.5
/** lo que dice el efecto agregado (no se oye: es la guía de la mezcla y de la colocación) */
export const PARA_DEL_GOLPE = 'el corte (sonido de los cortes de la propuesta)'

/** la plantilla ofrece el golpe en los cortes: su interruptor y los efectos encendidos (solo `true` exacto) */
export const golpeEnLosCortesEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean => {
  const v = (pl?.limites as { video?: { golpe_en_los_cortes?: unknown; sonido?: unknown } } | undefined)?.video
  return v?.golpe_en_los_cortes === true && v?.sonido === true
}

/**
 * la sección de la hoja: la ficha de la herramienta en la caja del director (5 líneas) · describe, no manda: el director decide si la usa.
 */
export const SONIDO_DE_LOS_CORTES = [
  '## Sonido de los cortes   (opcional: escribe «no» o no escribas esta sección si la pieza no lo lleva)',
  'Sí: whoosh.short | whoosh.long   ·   o   ·   No',
  '(Qué es: un mismo sonido de paso de aire en cada corte entre clips. Para qué: marca el ritmo del montaje y une los cortes con un estilo. Cómo: eliges el papel; whoosh.short es corto, para cortes rápidos, y whoosh.long es grande, para cambios fuertes. Resultado: el sonido suena en el cuadro exacto de cada corte, con el nivel medido para que se oiga bajo la voz. Quién lo ejecuta: la plataforma; si un plano ya trae su efecto en el corte, gana ese efecto.)',
]

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** el título de la sección («Sonido de los cortes», «Sonido del corte», «Sonido en los cortes») */
export const esSonidoDeLosCortes = (titulo: string): boolean => /^sonido (de|del|en) (los )?cortes?\b/.test(sinTildes(titulo).trim())

/**
 * «## Sonido de los cortes» → el papel, o nada: solo un «sí» explícito con un papel del golpe lo pide.
 * Un «sí» sin papel válido NO se adivina: vuelve el aviso y la pieza va sin golpe.
 */
export function leerGolpeDelCorte(lineas: string[]): { papel: PapelDelGolpe | null; aviso?: string } {
  const texto = sinTildes(lineas.join(' ')).replace(/[*_`]/g, ' ').replace(/\([^)]*\)/g, ' ').trim()
  if (!/^(si|yes)\b/.test(texto)) return { papel: null }
  const papeles = PAPELES_DEL_GOLPE.filter((p) => new RegExp(`(^|[^a-z.])${p.replace('.', '\\.')}(?![a-z.])`).test(texto))
  if (papeles.length === 1) return { papel: papeles[0] }
  return { papel: null, aviso: papeles.length ? `sonido de los cortes: la hoja nombra ${papeles.join(' y ')}; va uno solo, así que la pieza va sin golpe en los cortes` : `sonido de los cortes: la hoja dice «sí» sin ${PAPELES_DEL_GOLPE.join(' ni ')}; la pieza va sin golpe en los cortes` }
}

/**
 * el golpe en cada corte: el papel en el segundo 0 del plano que ENTRA, en cada clip después del primero (`clips` = los clips REALES, en el orden en
 * que se unen; una corrida es un solo clip, así que adentro no hay corte). No toca los planos de entrada: devuelve copias.
 * Un plano que ya trae un efecto antes de `VENTANA_DEL_CORTE_S`, o que ya tiene `MAX_EFECTOS_POR_PLANO`, queda como está y se avisa.
 */
export function conElGolpeEnLosCortes<P extends { n: number; sonido?: EfectoDelPlano[] }>(planos: ReadonlyArray<P>, clips: ReadonlyArray<{ n: number }>, papel: PapelDelGolpe | null | undefined): { planos: P[]; avisos: string[] } {
  const copia = planos.map((p) => ({ ...p }))
  if (!papel || !PAPELES_DEL_GOLPE.includes(papel)) return { planos: copia, avisos: [] }
  const avisos: string[] = []
  const vistos = new Set<number>()
  for (const [i, c] of clips.entries()) {
    if (i === 0 || c.n === clips[i - 1].n || vistos.has(c.n)) continue
    vistos.add(c.n)
    const p = copia.find((x) => x.n === c.n)
    if (!p) { avisos.push(`sonido de los cortes: el plano ${c.n} no está en el guion; su corte va sin golpe`); continue }
    const suyos = p.sonido ?? []
    const enElCorte = suyos.find((e) => e.en_s < VENTANA_DEL_CORTE_S)
    if (enElCorte) { avisos.push(`sonido de los cortes: el plano ${c.n} ya trae «${enElCorte.papel}» en el corte; va ese y no el ${papel}`); continue }
    if (suyos.length >= MAX_EFECTOS_POR_PLANO) { avisos.push(`sonido de los cortes: el plano ${c.n} ya tiene ${MAX_EFECTOS_POR_PLANO} efectos; su corte va sin golpe`); continue }
    p.sonido = [{ papel, en_s: 0, para: PARA_DEL_GOLPE }, ...suyos]
  }
  return { planos: copia, avisos }
}

/** el golpe de UNA pieza: lo que eligió su guion, solo si la plantilla lo tiene encendido AHORA (apagarlo a mitad del encargo lo apaga) */
export function golpeDeLaPieza<P extends { n: number; sonido?: EfectoDelPlano[] }>(g: { planos?: ReadonlyArray<P>; golpe_del_corte?: PapelDelGolpe } | null | undefined, clips: ReadonlyArray<{ n: number }>, pl: Pick<Plantilla, 'limites'> | null | undefined): { planos: P[]; avisos: string[] } {
  return conElGolpeEnLosCortes(g?.planos ?? [], clips, golpeEnLosCortesEncendido(pl) ? g?.golpe_del_corte : null)
}
