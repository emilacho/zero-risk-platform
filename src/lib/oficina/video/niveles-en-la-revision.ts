/**
 * 22-dic · Sprint 4 · S4-03 (c) · LA REVISIÓN DE CALIDAD (13) MIRA SOLO LOS NIVELES DECLARADOS (CC5, sobre la escalera de CC1 · #1407).
 * Decisión de Emilio 06:53Z (literal): «la revisión de calidad comprueba solo lo declarado (incl. que la pregunta abierta se cierre)».
 * Regla del sprint: juzgar es del agente, verificar lo exacto es del código.
 *  · JUZGA EL AGENTE que mira el video (`mirada.ts`): recibe la lista de los niveles que la mesa declaró en «Niveles:» y SOLO esos;
 *    los que no se declararon no se le piden (un corto de oferta no se juzga por su arco). Con «arco», además, la pregunta y en qué plano se tiene que cerrar.
 *  · MIDE EL CÓDIGO lo exacto de «que la pregunta se cierre»: que el video terminado tenga el plano donde abre y el plano donde cierra, y que no se corte
 *    antes de llegar a ellos. Son fichas de SUGERENCIA, como las demás medidas (nunca frenan).
 * Sin escalera guardada (interruptor `limites.video.escalera_de_la_historia` apagado, o la pieza fue sin escalera) no cambia nada: ni sección ni fichas. Puro.
 */
import { nombreDelNivel, type EscaleraDeLaPieza, type NivelDeLaEscalera } from './escalera'
import type { FichaDeMedida } from './medidas'

/** qué mira el agente en el video terminado por cada nivel declarado (el contenido de cada capa es el de la lista de revisión del guion de CC1) */
export const QUE_MIRAR_POR_NIVEL: Readonly<Record<NivelDeLaEscalera, string>> = {
  hechos: 'lo que se cuenta va en un orden que se sigue',
  gancho: 'un solo gancho, al inicio, que atrapa desde el primer cuadro',
  en_juego: 'se entiende qué gana o pierde quien mira',
  arco: 'la tensión sube y luego se suelta, y la pregunta que la pieza abre queda respondida dentro del video',
  claridad: 'quien mira lo entiende al 100 %, sin conocer la marca',
  sello: 'la pieza lleva el sello del manual',
}

/** la sección que se suma a la tarea del agente que mira; null = no hay escalera (la tarea queda como siempre) */
export function seccionDeLosNiveles(e: EscaleraDeLaPieza | null | undefined): string | null {
  if (!e || !Array.isArray(e.niveles) || !e.niveles.length) return null
  const l = [
    '## Los niveles de la historia que declaró la mesa',
    'La mesa eligió qué niveles aplica esta pieza. Juzga SOLO estos en el video; los que no están en la lista no aplican a esta pieza: no los pidas ni marques su falta.',
    ...e.niveles.map((n) => `- ${nombreDelNivel(n)}: ${QUE_MIRAR_POR_NIVEL[n]}`),
  ]
  if (e.en_juego) l.push(`En juego, según la mesa: para ${e.en_juego.para} · ${e.en_juego.gana_o_pierde}.`)
  if (e.pregunta) l.push(`La pregunta: «${e.pregunta.texto}». Se abre en el plano ${e.pregunta.abre} y tiene que quedar respondida en el plano ${e.pregunta.cierra}: mira los cuadros de ese plano y di si de verdad se responde.`)
  l.push('Si un nivel declarado no se cumple, dilo en el plano donde se ve, como cualquier otra falta.')
  return l.join('\n')
}

/**
 * Lo exacto de «que la pregunta se cierre» en el video terminado (solo con «arco» declarado y su pregunta): el plano donde abre y el plano donde cierra
 * están en el video, y el video no termina antes de que empiecen. `planos` son los del corte real (los que miró la revisión); `duracion_s` la medida (null = sin medir).
 */
export function fichasDeLosNiveles(o: { escalera: EscaleraDeLaPieza | null | undefined; planos: ReadonlyArray<{ n: number; desde: number; hasta: number }>; duracion_s: number | null | undefined }): FichaDeMedida[] {
  const e = o.escalera
  if (!e || !Array.isArray(e.niveles) || !e.niveles.includes('arco') || !e.pregunta) return []
  const pr = e.pregunta
  const out: FichaDeMedida[] = []
  const contra = `la mesa declaró «arco»: la pregunta «${pr.texto}» se abre en el plano ${pr.abre} y se cierra en el plano ${pr.cierra}`
  const dur = typeof o.duracion_s === 'number' && Number.isFinite(o.duracion_s) && o.duracion_s > 0 ? o.duracion_s : null
  for (const [cual, n] of [['abre', pr.abre], ['cierra', pr.cierra]] as const) {
    const p = o.planos.find((x) => x.n === n)
    if (!p) {
      out.push({ que: `el video terminado no tiene el plano ${n}, donde la pregunta se ${cual === 'abre' ? 'abre' : 'cierra'}`, contra, propuesta: cual === 'cierra' ? 'la pregunta queda abierta: devolver a la mesa para que el plano que la cierra entre al video' : 'la pregunta no se plantea: devolver a la mesa para que el plano que la abre entre al video' })
    } else if (dur !== null && Number(p.desde) >= dur) {
      out.push({ que: `el video dura ${dur} s y el plano ${n} (donde la pregunta se ${cual === 'abre' ? 'abre' : 'cierra'}) empieza en el segundo ${p.desde}: no llega a verse`, contra, propuesta: 'revisar el largo del video o del corte: el plano tiene que entrar completo antes del final' })
    }
  }
  return out
}
