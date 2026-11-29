/**
 * 29-nov · GO Lenovo «cada propuesta lleva todas las imágenes que pide su pieza» · Emilio 10:17Z: «sí, tiene que tener todas las imágenes de acuerdo al output y su
 * longitud, especialmente en los momentos clave o escenas clave».
 *
 * La cantidad de imágenes la pide la PIEZA: una por lámina del carrusel, una por cuadro de la historia, una por plano del video (como ya hace el guion gráfico).
 * Ningún número fijo de la plantilla las corta: `imagenes_generadas_max` queda solo para dimensionar reservas (la corrección de imagen), nunca para dejar una
 * lámina sin imagen. El gasto lo siguen frenando el tope del encargo y, en el borrador, la cotización de cada imagen antes de pedirla.
 */
export const TODAS_LAS_IMAGENES = Number.POSITIVE_INFINITY

/** el tope del borrador para lo que pide ESTA pieza: nunca menos que el del paso; sin tope de paso (0) no se gasta nada (como siempre) · pura */
export function topeParaLasImagenesDeLaPieza(topeDelPaso: number, imagenes: number, porImagen: number): number {
  if (!(topeDelPaso > 0)) return 0
  return Math.max(topeDelPaso, Math.round(imagenes * porImagen * 10000) / 10000)
}
