/**
 * 10-dic · fila #19 del inventario (CC1) · la sección «Cómo escribes el prompt de video (criterio de oficio)» que se AGREGÓ a `video-editor.md`
 * (migración 202612101600). Las pruebas de migraciones anteriores comparan el .md byte a byte con el texto de SU época: les quitamos la sección
 * con esta función para que sigan comparando lo mismo que comparaban.
 */
export const CABECERA_CRITERIO = '## Cómo escribes el prompt de video (criterio de oficio)\n'
const SIGUIENTE = '## Core Capabilities\n'

/** el texto de `video-editor.md` sin la sección del criterio; falla si la sección no está exactamente una vez y justo antes de «## Core Capabilities» */
export function antesDelCriterio(hoy: string): string {
  const i = hoy.indexOf(CABECERA_CRITERIO)
  if (i < 0 || hoy.indexOf(CABECERA_CRITERIO, i + 1) >= 0) throw new Error('video-editor.md: la sección del criterio no está exactamente una vez')
  const j = hoy.indexOf(SIGUIENTE, i)
  if (j < 0) throw new Error('video-editor.md: la sección del criterio no termina en «## Core Capabilities»')
  return hoy.slice(0, i) + hoy.slice(j)
}
