/**
 * 22-dic · Sprint 4 · S4-14 (3) · LA GUÍA DE CORTE PARA `video-editor` (M12), COMO GUÍA, NO REGLA (CC5).
 * Decisión de Emilio 15:02Z (literal): «guías (no reglas) de corte para M12: cortes J, cortar justo antes de la palabra, quitar respiraciones y dejar pausas,
 * cortar silencios con lo medido en M9». Corrección 15:04Z: la guía va a `video-editor` (el montajista) dentro de M12.
 * Regla del sprint: juzgar es del agente, verificar lo exacto es del código.
 *  · JUZGA EL MONTAJISTA: la guía es una sección más de su tarea; él decide cuándo aplicarla. Nada de esto se verifica ni frena.
 *  · MIDE EL CÓDIGO lo exacto: los silencios de cada clip, sacados de las palabras con su tiempo (las mismas que usa para no partir una palabra).
 * La línea no tiene campo para adelantar el audio: el corte en J se arma con lo que ya hay (una toma de apoyo `encima` que sigue mientras entra la voz siguiente).
 * Detrás de `limites.video.guia_de_corte` (solo `true`); apagado, la tarea queda como hoy. Puro.
 */
import type { Plantilla } from '../tipos'
import type { MaterialDelClip } from './montajista'
import { esPausaLarga, PAUSA_LARGA_S } from './reglas-del-editor'

/** un hueco entre dos palabras de MÁS de este largo es un silencio que se puede cortar (s) · el número de Emilio para M12 (21-dic 21:35Z: «pausas > 0,8 s», estrictamente más).
 *  29-dic (aviso de CC5, CC7 14:50Z): es la MISMA medida que las pausas de las reglas del editor, así que no tiene número propio: lee el de M12 y un cambio allí mueve los dos. */
export const SILENCIO_QUE_SE_CORTA_S = PAUSA_LARGA_S
/** la pausa que se deja al cortar un silencio, para que la frase respire (s) */
export const PAUSA_QUE_SE_DEJA_S = 0.3

export const guiaDeCorteEncendida = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { guia_de_corte?: unknown }).guia_de_corte === true

const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const r1 = (x: number) => Math.round(x * 10) / 10

/** lo exacto: los silencios del clip (antes de la primera palabra, entre palabras y después de la última), de MÁS de SILENCIO_QUE_SE_CORTA_S */
export function silenciosDelClip(m: Pick<MaterialDelClip, 'duracion_s' | 'palabras'>): Array<{ desde: number; hasta: number }> {
  const ps = (m.palabras ?? []).filter((p) => p && ok(p.desde) && ok(p.hasta) && p.hasta >= p.desde).sort((a, b) => a.desde - b.desde)
  if (!ps.length) return []
  const huecos: Array<{ desde: number; hasta: number }> = []
  let fin = 0
  for (const p of ps) {
    if (esPausaLarga(p.desde - fin)) huecos.push({ desde: r1(fin), hasta: r1(p.desde) })
    fin = Math.max(fin, p.hasta)
  }
  if (ok(m.duracion_s) && esPausaLarga(m.duracion_s - fin)) huecos.push({ desde: r1(fin), hasta: r1(m.duracion_s) })
  return huecos
}

const listaDeSilencios = (m: MaterialDelClip): string | null => {
  const s = silenciosDelClip(m)
  if (!s.length) return null
  // todos, sin tope (G9: nada se recorta de lo que lee el montajista; son menos que las frases, que ya van enteras)
  return `- ${m.video_id} · «${m.nombre}»: ${s.map((x) => `${x.desde}–${x.hasta} s`).join(', ')}`
}

/** la sección que se suma a la tarea del montajista (solo encendido): la guía y, si hay, los silencios medidos de cada clip */
export function seccionDeLaGuiaDeCorte(material: ReadonlyArray<MaterialDelClip>): string {
  const silencios = material.map(listaDeSilencios).filter((x): x is string => x !== null)
  return [
    '## Guía de corte (guía, no regla: tú decides cuándo sirve)',
    '- Corta justo antes de la palabra: el tramo empieza en el `desde` de su primera palabra, sin aire delante.',
    `- Quita las respiraciones y los silencios largos, pero deja una pausa corta (unos ${PAUSA_QUE_SE_DEJA_S} s) entre frases para que se entienda y respire.`,
    '- Corte en J: cuando cambias de toma, deja que la voz siguiente empiece mientras todavía se ve la imagen anterior; aquí se hace con una toma de apoyo en «encima» que sigue unos instantes después de que entra el tramo siguiente.',
    silencios.length
      ? `- Silencios medidos en el material (de más de ${SILENCIO_QUE_SE_CORTA_S} s, en segundos del clip): son candidatos a cortar.\n${silencios.join('\n')}`
      : '- No hay silencios medidos en el material (no hay palabras con tiempo o no hay huecos largos).',
  ].join('\n')
}
