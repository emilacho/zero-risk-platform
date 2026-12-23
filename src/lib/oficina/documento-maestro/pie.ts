/**
 * EL DOCUMENTO MAESTRO · PIE DE FOTO Y HASHTAGS (va dentro de la sección 12, entrega) (SPRINT 5 · noche del 16-dic · CC5 · US$ 0 · apagado).
 *
 * El pie lo escribe la mesa, como hoy (`copy_video` = { pie_de_foto, hashtags }). Aquí solo se CONECTA al contrato, sin un segundo esquema:
 *  · `pieDesdeLaMesa`: el `copy_video` de la mesa (o de la propuesta aprobada) → el pie de la sección 12 (entrega). Ordena sin reescribir:
 *    recorta espacios y quita hashtags vacíos o repetidos (sin mirar mayúsculas ni el «#»). Nunca inventa ni completa texto.
 *  · `copyVideoDesdeElPie`: el pie de la 14 → la forma que ya leen los chequeos y la entrega de hoy (`chequeos.ts` · F3), para que el
 *    documento no abra un camino de revisión aparte: los límites de la red (largo, cantidad de hashtags) los sigue midiendo F3.
 *  · `faltasDelPie`: lo que hace inservible el pie (pie vacío, hashtag con espacios) → avisos para quien aprueba (23-dic: ya no hay sección de Riesgos).
 * Puro: sin red, sin base, sin modelo. Nada de la oficina lo llama: queda APAGADO detrás de `documentoMaestroEncendido`.
 */
import type { Pie, Riesgo } from './contrato'

const clave = (h: string) => h.replace(/^#+/, '').toLowerCase()

/** el `copy_video` de la mesa → el pie (sección 12) · null si no hay un pie con texto (la mesa no lo escribió: no se inventa) */
export function pieDesdeLaMesa(copy: unknown): Pie | null {
  if (!copy || typeof copy !== 'object' || Array.isArray(copy)) return null
  const c = copy as Record<string, unknown>
  const pie_de_foto = typeof c.pie_de_foto === 'string' ? c.pie_de_foto.trim() : ''
  if (!pie_de_foto) return null
  const vistos = new Set<string>()
  const hashtags: string[] = []
  for (const h of Array.isArray(c.hashtags) ? c.hashtags : []) {
    if (typeof h !== 'string') continue
    const t = h.trim()
    if (!clave(t) || vistos.has(clave(t))) continue
    vistos.add(clave(t))
    hashtags.push(t)
  }
  return { pie_de_foto, hashtags }
}

/** el pie (sección 12) → lo que leen hoy los chequeos y la entrega del video (`copy_video`) */
export const copyVideoDesdeElPie = (pie: Pie): { pie_de_foto: string; hashtags: string[] } => ({ pie_de_foto: pie.pie_de_foto, hashtags: [...pie.hashtags] })

/** lo que deja el pie inservible, como avisos para quien aprueba (los límites de la red los mide F3, no aquí) */
export function faltasDelPie(pie: Pie | null | undefined): Riesgo[] {
  if (!pie || !pie.pie_de_foto.trim()) return [{ que: 'la pieza no tiene pie de foto', origen: 'falta_dato', reemplazo: 'la mesa escribe el pie antes de mostrar las propuestas' }]
  const conEspacios = pie.hashtags.filter((h) => /\s/.test(h.trim()))
  return conEspacios.length ? [{ que: `hashtags con espacios: ${conEspacios.map((h) => `«${h}»`).join(', ')}`, origen: 'otro', reemplazo: 'escribirlos en una sola palabra' }] : []
}
