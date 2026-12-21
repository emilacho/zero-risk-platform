/**
 * REVISIÓN DE CADA CLIP APENAS SALE · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5 · parte 1: las medidas de M9 por clip.
 * Decisión de Emilio (20:26Z, `DOCUMENTO-MAESTRO-PASO3-HUECOS` punto 8): «revisa cada clip apenas sale, contra su imagen del storyboard y sus referencias → pasa /
 * se vuelve a generar (con tope de intentos) / revisión humana». M9 (21:29Z): «la revisión de cada clip usa estas medidas y SÍ repite lo que falla».
 * Hasta hoy `cuadros_de_los_clips` sacaba con ffmpeg las medidas de cada clip suelto (cuadro 0, saltos de brillo, audio) y las TIRABA: solo guardaba los cuadros.
 * Con la llave encendida se guardan por clip, como DATO para quien revise (el código no las convierte en veredicto: juzga el agente).
 * El resto (quién revisa, el tope, la revisión humana) espera las respuestas de Lenovo (`raw/evidencia/2026-12-21-cc5-m9-revision-cada-clip/DISENO.md`).
 * APAGADO por plantilla (`limites.video.revision_de_cada_clip`): apagado, el artefacto es el de siempre.
 */
import type { Plantilla } from '../tipos'
import { medidasLegibles, type MedidasDelVideo } from './medidas'

export const revisionDeCadaClipEncendida = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { revision_de_cada_clip?: unknown }).revision_de_cada_clip === true

/** las medidas de un clip, legibles para el pedido de quien revise (vacío si no hay) */
export function medidasDelClipLegibles(n: number, m: MedidasDelVideo | null | undefined): string {
  const t = medidasLegibles(m)
  return t ? `Lo que midió ffmpeg en el clip ${n}:\n${t}` : ''
}
