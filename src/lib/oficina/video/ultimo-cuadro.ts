/**
 * 22-dic · Sprint 3 · M10 (c) · EL ÚLTIMO CUADRO QUE SE VE DE UN CLIP (ffmpeg del servidor, US$ 0): abre el clip del plano que continúa (ver `continuidad.ts`).
 * Reusa el ffmpeg y el ejecutor de los videos del cerebro (solo se importan; ese módulo no cambia). Nunca lanza: lo que no pudo vuelve como `causa`.
 */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ejecutarReal, rutaDeFfmpeg, type Ejecutar } from '../../portero-alimenta/videos-del-cerebro'

/** antes del último instante del clip: ffmpeg busca hacia atrás y se queda con el último cuadro que decodifica (evita el cuadro negro de cierre de algunos proveedores) */
export const MARGEN_DEL_ULTIMO_CUADRO_S = 0.08

/**
 * los argumentos de ffmpeg para el último cuadro que SE VE del clip: si la unión lo corta (`hasta_s` menor que lo que dura), el cuadro de ese segundo;
 * si no, el del final del archivo. Puro.
 */
export function argumentosDelUltimoCuadro(entrada: string, salida: string, hasta_s: number | null): string[] {
  const enSegundo = hasta_s !== null && Number.isFinite(hasta_s) && hasta_s > MARGEN_DEL_ULTIMO_CUADRO_S
  const buscar = enSegundo ? ['-ss', (hasta_s - MARGEN_DEL_ULTIMO_CUADRO_S).toFixed(3)] : ['-sseof', `-${MARGEN_DEL_ULTIMO_CUADRO_S}`]
  return ['-v', 'error', ...buscar, '-i', entrada, '-frames:v', '1', '-q:v', '2', '-y', salida]
}

/** ¿es un JPEG de verdad? (un archivo vacío o un error de ffmpeg no abre ningún clip) · un cuadro liso (una escena a oscuras) pesa menos de 1 KB: basta la cabecera y algo de cuerpo */
export const esJpeg = (b: Buffer) => b.length > 100 && b.subarray(0, 3).toString('hex') === 'ffd8ff'

/**
 * saca el último cuadro que se ve de un clip (ffmpeg del servidor, US$ 0). Nunca lanza: lo que no pudo vuelve como `causa`.
 * `hasta_s` = el segundo en que la unión corta el clip (`cortar_a_s` del plano); null = el final del archivo.
 */
export async function sacarUltimoCuadro(a: { bytes: Buffer; hasta_s: number | null; ffmpeg?: string | null; ejecutar?: Ejecutar }): Promise<{ ok: true; bytes: Buffer } | { ok: false; causa: string }> {
  const ff = a.ffmpeg === undefined ? rutaDeFfmpeg() : a.ffmpeg
  if (!ff) return { ok: false, causa: 'ffmpeg no está disponible en este servidor' }
  const correr = a.ejecutar ?? ejecutarReal
  let dir: string | null = null
  try {
    dir = await mkdtemp(join(tmpdir(), 'uc-'))
    const entrada = join(dir, 'clip.mp4')
    const salida = join(dir, 'ultimo.jpg')
    await writeFile(entrada, a.bytes)
    const r = await correr(ff, argumentosDelUltimoCuadro(entrada, salida, a.hasta_s), 30_000)
    if (!r.ok) return { ok: false, causa: `ffmpeg no pudo sacar el último cuadro (${r.salida.trim().split(/\r?\n/).filter((l) => l.trim()).at(-1)?.trim() || 'sin detalle'})` }
    let b: Buffer
    try { b = await readFile(salida) } catch { return { ok: false, causa: 'ffmpeg no dejó el último cuadro' } }
    return esJpeg(b) ? { ok: true, bytes: b } : { ok: false, causa: 'el último cuadro no salió como imagen' }
  } catch (e) {
    return { ok: false, causa: `no se pudo sacar el último cuadro: ${e instanceof Error ? e.message : String(e)}` }
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
