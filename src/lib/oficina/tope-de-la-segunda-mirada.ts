/**
 * El tope de la segunda mirada (GPT), en un archivo SIN importaciones · 1-ene-2027 · CC1 · fila 29.
 * Vivía en `segunda-mirada.ts`, y el catálogo del documento maestro lo leía desde ahí. Eso cerraba un ciclo de carga:
 * catálogo → segunda-mirada → orquestador-video → documento en video_mesa → catálogo.
 * En la compilación de producción el catálogo leía la constante antes de que existiera («Cannot access … before initialization»).
 * `segunda-mirada.ts` la sigue exportando: sus usuarios no cambian.
 */
export const TOPE_DE_LA_SEGUNDA_MIRADA_USD = 0.5
