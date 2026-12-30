/**
 * 21-dic · M5 parte 2 · LA VOZ FIJA EL LARGO DE CADA PLANO (CC3). Puro: sin red ni base.
 *
 * Decisión de Emilio (21:25Z): «una sola locución por pieza antes del animatic que fija el largo de cada plano».
 * Cómo se usa en el video (reel 07, auditoría de CC6): «una sola narración para toda la pieza, que después manda el largo de cada plano».
 * Regla aprobada por Lenovo (P2, 22:05Z): largo = voz + 0,4 s, hacia arriba al segundo, mínimo 4 s (el del proveedor); sin recortar ni acelerar la voz;
 * si la pieza se pasa del largo pedido, se avisa en Riesgos.
 * Un plano SIN voz conserva el largo del guion. Los efectos y textos del plano van en segundos DESDE el inicio del plano: no se tocan.
 * Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
 */
import type { Plano } from './guion'

/** lo que se suma a la voz para que el plano no corte la última sílaba (una respiración) */
export const RESPIRACION_S = 0.4

/** el largo de un plano con voz: voz + respiración, hacia arriba al segundo entero, nunca menos que el mínimo del proveedor */
export function largoConVoz(voz_s: number, minimo_s: number): number {
  // la duración llega en milésimas (`voz/cliente.ts`): sumarle 0,4 no deja restos de coma flotante (probado de 0,001 a 30 s)
  return Math.max(Math.ceil(minimo_s), Math.ceil(voz_s + RESPIRACION_S))
}

export interface LargoDelPlano { plano: number; antes_s: number; ahora_s: number; voz_s?: number }

/**
 * el guion con los planos re-medidos por su voz: cada plano con voz pasa a `largoConVoz`; los demás conservan el suyo; los tiempos se vuelven a
 * encadenar en el orden del guion (desde = fin del anterior) y `segundos` pasa a ser la suma. No muta el guion de entrada.
 * `tramos` = la duración medida de cada voz (artefacto de la locución); un tramo de un plano que no existe se ignora (lo avisa quien graba).
 */
export function conLargosDeLaVoz<G extends { segundos?: number; planos: Plano[] }>(
  g: G,
  tramos: Array<{ plano: number; duracion_s: number }>,
  minimo_s: number,
): { guion: G; largos: LargoDelPlano[] } {
  const voz = new Map(tramos.filter((t) => Number.isFinite(t.duracion_s) && t.duracion_s > 0).map((t) => [t.plano, t.duracion_s]))
  let t = 0
  const largos: LargoDelPlano[] = []
  const planos = g.planos.map((p) => {
    const antes = Math.max(0, p.hasta - p.desde)
    const v = voz.get(p.n)
    const ahora = v === undefined ? antes : largoConVoz(v, minimo_s)
    largos.push({ plano: p.n, antes_s: antes, ahora_s: ahora, ...(v === undefined ? {} : { voz_s: v }) })
    const nuevo = { ...p, desde: t, hasta: t + ahora }
    t += ahora
    return nuevo
  })
  return { guion: { ...g, planos, segundos: t }, largos }
}

/** el aviso de Riesgos cuando la voz alarga la pieza por encima del máximo que pidió la plantilla (no se recorta: se avisa) */
/**
 * 🟡 de CC7 a #1392 · un plano que con su voz dura más de lo que el modelo admite por plano: la pieza se caería al pedir los clips (`planos.ts:169`).
 * No se recorta la voz (P2): se avisa en Riesgos al fijar el largo, antes de que el dueño apruebe.
 */
export function avisosDelPlanoLargo(largos: LargoDelPlano[], maximo_plano_s: number | undefined, propuesta?: string): string[] {
  if (maximo_plano_s === undefined || !Number.isFinite(maximo_plano_s)) return []
  return largos.filter((l) => l.voz_s !== undefined && l.ahora_s > maximo_plano_s)
    .map((l) => `${propuesta ? `${propuesta}: ` : ''}el plano ${l.plano} con la voz dura ${l.ahora_s} s y el modelo admite hasta ${maximo_plano_s} s por plano; no se recorta la voz`)
}

export function avisoDelLargo(total_s: number, maximo_s: number, propuesta?: string): string | null {
  if (!(total_s > maximo_s)) return null
  return `${propuesta ? `${propuesta}: ` : ''}con la voz, la pieza dura ${total_s} s y el máximo pedido es ${maximo_s} s; no se recorta ni se acelera la voz`
}
