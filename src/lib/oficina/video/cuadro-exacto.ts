/**
 * 22-dic · CC3 · CUADRO EXACTO: el interruptor del arreglo del desfase del unidor (`limites.video.cuadro_exacto`, APAGADO).
 * Hoy el unidor corta cada clip y después lo lleva a 30 cuadros, y la imagen se adelanta al sonido un cuadro por cada clip anterior.
 * Encendido, la plataforma le pide `cuadro_exacto: true` y el cuadro del clip cae en el mismo cuadro del video unido.
 * Lenovo (22-dic 00:12Z): «de noche va detrás de su propio interruptor, APAGADO, certificado, con su prueba. Emilio decide si queda siempre encendido».
 * Hallazgo: zr-vault raw/findings/2026-12-22-cc3-unidor-adelanta-un-cuadro-por-clip.md
 */
import type { Plantilla } from '../tipos'

/** solo `true` enciende; cualquier otra cosa (o sin la llave) es como hoy */
export const cuadroExactoEncendido = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  !!pl && ((pl.limites?.video ?? {}) as { cuadro_exacto?: unknown }).cuadro_exacto === true
