/**
 * 30-nov · Sprint 3 · M6 (diseño `raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md` §3) · el renglón «Audio» que se le pide al modelo de video.
 *
 * Con MÚSICA PROPIA (la plantilla la enciende: `limites.video.musica_propia: true`), la música entra UNA sola vez sobre el video unido (M6c);
 * si cada clip trajera la suya, en cada corte se reiniciaría una música distinta. Entonces el clip pide SOLO el sonido de la escena:
 *   · nombrado en POSITIVO: decir «sin música» la invoca (skill scenario-seedance, SKILL.md:76-95 · regla que trajo CC1);
 *   · sin instrumentos ni géneros: nombrarlos puede hacer que el proveedor rechace el audio (video-prompt.md:96-104);
 *   · en inglés, como el resto del pedido del clip. El sonido propio de cada escena ya viaja en su «Prompt de video» (#1299).
 * El «## Audio» de la hoja (que puede pedir música) NO va en ese caso: no se filtra palabra por palabra, se reemplaza entero.
 * Apagado (por omisión): exactamente el renglón de siempre (y así la huella de los clips ya pagados no cambia).
 */
import type { Plantilla } from '../tipos'

export const AUDIO_SOLO_DE_LA_ESCENA = 'Audio: the natural sound of what is on screen, with its ambience and room tone.'

/** el renglón de siempre cuando la hoja no trae «## Audio» */
export const AUDIO_POR_OMISION = 'Audio: música o sonido ambiente acorde a la escena.'

export function lineaDeAudio(audio: string, musicaPropia = false): string {
  if (musicaPropia) return AUDIO_SOLO_DE_LA_ESCENA
  return audio ? `Audio: ${audio}` : AUDIO_POR_OMISION
}

/**
 * 21-dic · M5 (🟡 de CC6 a #1389: «Seedance sigue inventando su voz en cada clip» y se oirían dos voces) · el clip pide SOLO el sonido de su escena
 * cuando la pieza trae música propia O locución propia: la voz entra una sola vez sobre el video unido, como la música. Mismo renglón, mismo precedente.
 * Ninguna de las dos encendida = el renglón de siempre (la huella de los clips ya pagados no cambia).
 */
export const audioSoloDeLaEscena = (pl: Pick<Plantilla, 'limites'>): boolean => {
  const v = (pl.limites.video ?? {}) as { musica_propia?: unknown; locucion?: unknown }
  return v.musica_propia === true || v.locucion === true
}

/** 30-nov · M6 · la plantilla dice si la pieza trae música propia (solo `true` de verdad la enciende) */
export const musicaPropiaEncendida = (pl: Pick<Plantilla, 'limites'>): boolean =>
  ((pl.limites.video ?? {}) as { musica_propia?: unknown }).musica_propia === true
