/**
 * 29-dic · M6 A (CC3) · LAS TIRAS DE CUADROS de los planos con efectos (ver `efectos-mirando.ts`): cada imagen es una grilla de hasta 16 cuadros
 * (8 por segundo, hasta 2 s) del video terminado, en orden de lectura. El agente elige el cuadro; el pedido le dice el segundo de cada uno.
 * Reusa el ffmpeg y el ejecutor de los cuadros de la mirada. Nunca lanza: lo que no pudo vuelve como `causa`.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ejecutarReal, rutaDeFfmpeg, type Ejecutar } from '../../portero-alimenta/videos-del-cerebro'
import { COLUMNAS_DE_LA_GRILLA, CUADROS_POR_SEGUNDO } from './efectos-mirando'
import { duracionDeLaSalida } from './cuadros'

export interface ImagenPedida { plano: number; k: number; desde: number; hasta: number; cuadros: number }
export interface TiraSacada { plano: number; k: number; bytes: Buffer }

/** el ancho de cada cuadro dentro de la grilla (4 columnas ⇒ ~960 px de ancho total) */
export const ANCHO_DEL_CUADRO = 240

/** los argumentos de ffmpeg de UNA imagen: desde su segundo, lo que dura, 8 cuadros por segundo, en grilla de 4 columnas y las filas que hagan falta */
export function argumentosDeLaTira(entrada: string, im: ImagenPedida, salida: string): string[] {
  const filas = Math.max(1, Math.ceil(im.cuadros / COLUMNAS_DE_LA_GRILLA))
  return ['-v', 'error', '-ss', String(im.desde), '-t', String(Math.max(0.05, +(im.hasta - im.desde).toFixed(3))), '-i', entrada,
    '-vf', `fps=${CUADROS_POR_SEGUNDO},scale=${ANCHO_DEL_CUADRO}:-2,tile=${COLUMNAS_DE_LA_GRILLA}x${filas}:padding=4:color=black`,
    '-frames:v', '1', '-q:v', '3', '-y', salida]
}

export async function sacarTiras(a: { bytes: Buffer; imagenes: ImagenPedida[]; ffmpeg?: string | null; ejecutar?: Ejecutar }): Promise<{ tiras: TiraSacada[]; duracion_s: number | null; causa?: string }> {
  const ff = a.ffmpeg === undefined ? rutaDeFfmpeg() : a.ffmpeg
  if (!ff) return { tiras: [], duracion_s: null, causa: 'ffmpeg no está disponible en este servidor' }
  const correr = a.ejecutar ?? ejecutarReal
  let dir: string | null = null
  try {
    dir = await mkdtemp(join(tmpdir(), 'tiras-'))
    const entrada = join(dir, 'v.mp4')
    await writeFile(entrada, a.bytes)
    const duracion_s = duracionDeLaSalida((await correr(ff, ['-hide_banner', '-i', entrada], 20_000)).salida)
    const tiras: TiraSacada[] = []
    for (const im of a.imagenes) {
      const salida = join(dir, `tira-p${im.plano}-i${im.k}.jpg`)
      const r = await correr(ff, argumentosDeLaTira(entrada, im, salida), 60_000)
      if (!r.ok) continue
      try { const b = await readFile(salida); if (b.length > 1000 && b.subarray(0, 3).toString('hex') === 'ffd8ff') tiras.push({ plano: im.plano, k: im.k, bytes: b }) } catch { /* esa imagen no salió */ }
    }
    return { tiras, duracion_s, ...(tiras.length ? {} : { causa: 'ffmpeg no sacó ninguna tira del video' }) }
  } catch (e) {
    return { tiras: [], duracion_s: null, causa: e instanceof Error ? e.message : String(e) }
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
