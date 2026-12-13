/**
 * LOS CUADROS DE UN CLIP GRABADO · Sprint 4 (CC2 · etiquetado visual). Lo medido por ffmpeg para `descripcion-de-clip.ts`:
 * la duración, si hay pista de audio, los cambios de escena y los cuadros en los instantes elegidos. US$ 0.
 * Lee el clip desde una RUTA (los clips de celular pesan cientos de MB: no se cargan enteros en memoria). Nunca lanza: lo que no pudo vuelve como `causa`.
 * Reusa el ffmpeg y el ejecutor de los videos del cerebro (solo se importan; ese módulo no cambia).
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ejecutarReal, rutaDeFfmpeg, type Ejecutar } from '../../portero-alimenta/videos-del-cerebro'
import { duracionDeLaSalida } from './cuadros'
import { hayPistaDeAudio } from './medidas'
import { ANCHO_DEL_CUADRO, instantesDelClip } from './descripcion-de-clip'

export interface CuadroDelClipSacado { segundo: number; bytes: Buffer; ancho: number; alto: number }
export interface ClipMedido { duracion_s: number | null; tiene_audio: boolean; cortes: number[]; cuadros: CuadroDelClipSacado[]; momentos: number; causa?: string }

/** el detector de cambios de escena (umbral 0,35, el corte duro típico: el mismo de la mirada del video) */
export const FILTRO_DE_ESCENAS = 'select=gt(scene\\,0.35),showinfo'

/** los segundos de los cambios de escena en la salida de showinfo */
export function cortesDeLaSalida(salida: string): number[] {
  return Array.from(salida.matchAll(/Parsed_showinfo[^\n]*pts_time:\s*([\d.]+)/g)).map((m) => Math.round(Number(m[1]) * 100) / 100).filter(Number.isFinite)
}

/** ancho y alto de un JPEG (marcador SOF), sin librerías; null si no se encuentra */
export function medidasDelJpeg(b: Buffer): { ancho: number; alto: number } | null {
  let i = 2
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue }
    const m = b[i + 1]
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { alto: b.readUInt16BE(i + 5), ancho: b.readUInt16BE(i + 7) }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return null
}

/** la huella del original: sha256 del archivo, leído por partes */
export function huellaDelArchivo(ruta: string): Promise<string> {
  return new Promise((res, rej) => {
    const h = createHash('sha256')
    createReadStream(ruta).on('data', (d) => h.update(d)).on('error', rej).on('end', () => res(h.digest('hex')))
  })
}

export async function medirElClip(a: { ruta: string; ffmpeg?: string | null; ejecutar?: Ejecutar; max?: number; ancho?: number }): Promise<ClipMedido> {
  const vacio = (causa: string, extra: Partial<ClipMedido> = {}): ClipMedido => ({ duracion_s: null, tiene_audio: false, cortes: [], cuadros: [], momentos: 0, causa, ...extra })
  const ff = a.ffmpeg === undefined ? rutaDeFfmpeg() : a.ffmpeg
  if (!ff) return vacio('ffmpeg no está disponible en este servidor')
  const correr = a.ejecutar ?? ejecutarReal
  let dir: string | null = null
  try {
    const entrada = (await correr(ff, ['-hide_banner', '-i', a.ruta], 20_000)).salida
    const duracion = duracionDeLaSalida(entrada)
    const tiene_audio = hayPistaDeAudio(entrada)
    if (!duracion) return vacio('ffmpeg no pudo leer la duración del clip', { tiene_audio })
    const e = await correr(ff, ['-hide_banner', '-nostats', '-i', a.ruta, '-an', '-vf', FILTRO_DE_ESCENAS, '-f', 'null', '-'], 180_000)
    const cortes = e.ok ? cortesDeLaSalida(e.salida) : []
    const todos = instantesDelClip(duracion, cortes, Number.MAX_SAFE_INTEGER)
    const instantes = instantesDelClip(duracion, cortes, a.max)
    dir = await mkdtemp(join(tmpdir(), 'clip-'))
    const cuadros: CuadroDelClipSacado[] = []
    for (const [k, segundo] of instantes.entries()) {
      const salida = join(dir, `c-${k}.jpg`)
      const r = await correr(ff, ['-v', 'error', '-ss', String(segundo), '-i', a.ruta, '-frames:v', '1', '-vf', `scale=${a.ancho ?? ANCHO_DEL_CUADRO}:-2`, '-q:v', '4', '-y', salida], 60_000)
      if (!r.ok) continue
      try {
        const b = await readFile(salida)
        const m = b.length > 1000 && b.subarray(0, 3).toString('hex') === 'ffd8ff' ? medidasDelJpeg(b) : null
        if (m) cuadros.push({ segundo, bytes: b, ...m })
      } catch { /* ese instante no dio imagen */ }
    }
    return { duracion_s: duracion, tiene_audio, cortes, cuadros, momentos: todos.length, ...(cuadros.length ? {} : { causa: 'ffmpeg no sacó ningún cuadro del clip' }) }
  } catch (err) {
    return vacio((err instanceof Error ? err.message : String(err)).slice(0, 160))
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
