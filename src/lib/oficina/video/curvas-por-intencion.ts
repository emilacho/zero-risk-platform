/**
 * 22-dic · S4-06 (b) · qué curva de movimiento va con cada INTENCIÓN (GO Lenovo 21:25Z: «como guía de datos que lee el agente, no regla»).
 * Evaluación: `raw/evidencia/2026-12-22-cc4-s4-06-b-curvas-por-intencion/LEEME.md`. Referencia: `greensock/gsap-skills` (MIT), skill `gsap-core`,
 * que da el catálogo de curvas pero no la intención; la tabla es nuestra.
 * Nuestras curvas se llaman por su FORMA (la línea de animación), no por la intención: `entra` acelera (sirve para IRSE de cuadro) y `sale` frena
 * (sirve para LLEGAR). Esta tabla pone la intención encima, sin cambiar ninguna curva. La lee el director (texto de `guiaDeCurvasEnTexto`); el
 * código no decide nada con ella.
 */
import type { CurvaDeAnimacion } from '../../../../packages/carousel-engine/src/linea-de-animacion'

export interface CurvaPorIntencion {
  /** lo que el movimiento tiene que lograr, en palabras del guion */
  intencion: string
  curva: CurvaDeAnimacion
  /** cómo se ve, en una línea */
  como_se_ve: string
  /** su nombre en GSAP (gsap-core), para quien venga de ahí */
  en_gsap: string
}

export const CURVAS_POR_INTENCION: readonly CurvaPorIntencion[] = [
  { intencion: 'llega a cuadro o aparece', curva: 'sale', como_se_ve: 'entra rápido y frena al llegar', en_gsap: 'power3.out' },
  { intencion: 'se va de cuadro', curva: 'entra', como_se_ve: 'arranca despacio y acelera al irse', en_gsap: 'power3.in' },
  { intencion: 'cambia de lugar dentro del cuadro', curva: 'suave', como_se_ve: 'arranca y frena despacio', en_gsap: 'power3.inOut' },
  { intencion: 'aterriza con peso', curva: 'rebota', como_se_ve: 'se pasa un poco y vuelve a su lugar', en_gsap: 'back.out(1.70158)' },
  { intencion: 'toma impulso antes de salir', curva: 'anticipa', como_se_ve: 'retrocede un poco y después arranca', en_gsap: 'back.in(1.70158)' },
  { intencion: 'respira o flota', curva: 'suave', como_se_ve: 'va y vuelve sin golpes', en_gsap: 'power3.inOut' },
  { intencion: 'avanza parejo (barra, contador)', curva: 'lineal', como_se_ve: 'la misma velocidad de principio a fin', en_gsap: 'none' },
]

/** el texto para el agente: guía, no regla (si otra curva cuenta mejor lo que pide el guion, la elige y dice por qué) */
export function guiaDeCurvasEnTexto(): string {
  return [
    '### Curvas de movimiento según la intención (guía, no regla)',
    'Cuando describas cómo se mueve algo, nombra su intención. La animación por código usa esta curva para cada una; si otra cuenta mejor lo que pide el guion, nómbrala y di por qué.',
    ...CURVAS_POR_INTENCION.map((c) => `- **${c.intencion}** · curva \`${c.curva}\`: ${c.como_se_ve}.`),
  ].join('\n')
}
