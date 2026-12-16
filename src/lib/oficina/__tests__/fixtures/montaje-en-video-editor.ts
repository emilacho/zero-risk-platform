/**
 * 16-dic · la fusión del montajista en el editor de video (CC1 · migración 202612160800): `video-editor.md` SUMA la sección
 * «Cuando el cliente grabó su material (montaje)» justo antes de «## Core Capabilities». Las pruebas de migraciones anteriores comparan el .md
 * byte a byte con el texto de SU época: les quitamos la sección con esta función para que sigan comparando lo mismo que comparaban.
 */
export const CABECERA_MONTAJE = '## Cuando el cliente grabó su material (montaje)\n'
const SIGUIENTE = '## Core Capabilities\n'

/** el texto de `video-editor.md` sin la sección del montaje; falla si la sección no está exactamente una vez y justo antes de «## Core Capabilities» */
export function antesDelMontaje(hoy: string): string {
  const i = hoy.indexOf(CABECERA_MONTAJE)
  if (i < 0 || hoy.indexOf(CABECERA_MONTAJE, i + 1) >= 0) throw new Error('video-editor.md: la sección del montaje no está exactamente una vez')
  const j = hoy.indexOf(SIGUIENTE, i)
  if (j < 0) throw new Error('video-editor.md: la sección del montaje no termina en «## Core Capabilities»')
  if (hoy.slice(i + CABECERA_MONTAJE.length, j).includes('\n## ')) throw new Error('video-editor.md: entre la sección del montaje y «## Core Capabilities» hay otra sección')
  return hoy.slice(0, i) + hoy.slice(j)
}
