/**
 * 21-dic · M6 (CC3) · LA SONORIDAD de un audio, medida con el medidor estándar de ffmpeg (EBU R128, filtro `ebur128`). US$ 0, en nuestro servidor.
 * Emilio (21:27Z): «nivel de efectos fijado por medida estándar (unos dB bajo la voz, audibles) y medido en cada pieza — Emilio NO elige a oído».
 * Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m6-efectos-mirando-el-video/DISENO.md §2
 *  · de un efecto se mide su sonoridad MOMENTÁNEA máxima (ventana de 400 ms): un efecto dura menos que la ventana de corto plazo (3 s);
 *  · de la voz, la misma medida en la ventana del efecto (con un margen antes y después), para comparar igual con igual;
 *  · la ganancia del efecto lo deja `abajo_db` por debajo de la voz; sin voz cerca, por debajo de la sonoridad del video entero.
 * Lo puro (argumentos, lectura, cuentas) va aparte de lo que llama a ffmpeg. Nada de esto se usa todavía: la mezcla lo lee cuando se encienda.
 */
import { spawn } from 'node:child_process'

/** cuánto por debajo de la voz queda un efecto (propuesta P2 a Lenovo: 6 dB; aceptable de 3 a 9) */
export const ABAJO_DE_LA_VOZ_DB = 6
export const RANGO_ACEPTABLE_DB = { min: 3, max: 9 } as const
/** por debajo de esto, la ventana se toma como silencio (no hay voz con la que comparar) */
export const SILENCIO_LUFS = -50
/** lo que se le puede sumar o restar a un efecto: el mismo piso del unidor y el techo del refuerzo (16-dic) */
export const GANANCIA_MIN_DB = -40
export const GANANCIA_MAX_DB = 12
/** el margen alrededor del efecto donde se mide la voz */
export const MARGEN_DE_LA_VOZ_S = 0.5

export interface Sonoridad { momentanea_max: number | null; integrada: number | null }

/** los argumentos de ffmpeg para medir (`desde`/`dura` en segundos; sin ellos, el archivo entero). Solo el audio. */
export function argumentosDeSonoridad(entrada: string, desde?: number, dura?: number): string[] {
  return [
    '-hide_banner', '-nostdin',
    ...(desde !== undefined ? ['-ss', String(Math.max(0, desde))] : []),
    ...(dura !== undefined ? ['-t', String(Math.max(0.1, dura))] : []),
    '-i', entrada, '-vn', '-af', 'ebur128', '-f', 'null', '-',
  ]
}

/**
 * lee lo que escribe `ebur128` en stderr: una línea por cada 100 ms con `M:` (momentánea) y, al final, el resumen con `I:` (integrada).
 * Un valor ausente o de silencio absoluto (-70 / -120 o menos) vuelve null: no se inventa una medida.
 */
export function leerSonoridad(stderr: string): Sonoridad {
  let max: number | null = null
  for (const m of stderr.matchAll(/\bM:\s*(-?\d+(?:\.\d+)?)/g)) {
    const v = Number(m[1])
    if (Number.isFinite(v) && v > -70 && (max === null || v > max)) max = v
  }
  // el resumen va al final: la integrada se lee solo después de «Summary:»
  const i = /Summary:[\s\S]*Integrated loudness:\s*I:\s*(-?\d+(?:\.\d+)?)/.exec(stderr)
  const integrada = i && Number(i[1]) > -70 ? Number(i[1]) : null
  return { momentanea_max: max === null ? null : redondear(max), integrada: integrada === null ? null : redondear(integrada) }
}

const redondear = (x: number) => Math.round(x * 10) / 10

/** con qué se compara el efecto: la voz en su ventana si suena; si no, el video entero; null si no hay ninguna medida */
export function referenciaDelEfecto(voz: number | null, video: number | null): { lufs: number; de: 'voz' | 'video' } | null {
  if (voz !== null && voz > SILENCIO_LUFS) return { lufs: voz, de: 'voz' }
  if (video !== null && video > SILENCIO_LUFS) return { lufs: video, de: 'video' }
  return null
}

/**
 * la ganancia (dB) que deja el efecto `abajo_db` por debajo de la referencia. Si no alcanza (la toma es tan baja o tan alta que se pasaría
 * del techo o del piso), queda en el límite y `alcanza` es false: lo dice el aviso, no se esconde.
 */
export function gananciaDelEfecto(efecto_lufs: number, referencia_lufs: number, abajo_db = ABAJO_DE_LA_VOZ_DB): { ganancia_db: number; alcanza: boolean } {
  const ideal = referencia_lufs - abajo_db - efecto_lufs
  const ganancia_db = Math.min(GANANCIA_MAX_DB, Math.max(GANANCIA_MIN_DB, ideal))
  return { ganancia_db: redondear(ganancia_db), alcanza: ganancia_db === ideal }
}

/** lo medido en la pieza armada, por efecto: cuánto quedó debajo de su referencia y si está dentro del rango aceptable */
export function veredictoDeLaMedida(efecto_lufs: number | null, referencia_lufs: number | null): { debajo_db: number | null; en_rango: boolean } {
  if (efecto_lufs === null || referencia_lufs === null) return { debajo_db: null, en_rango: false }
  const debajo_db = redondear(referencia_lufs - efecto_lufs)
  return { debajo_db, en_rango: debajo_db >= RANGO_ACEPTABLE_DB.min && debajo_db <= RANGO_ACEPTABLE_DB.max }
}

// ───────────────────────── lo que llama a ffmpeg

export type EjecutarFfmpeg = (bin: string, args: string[]) => Promise<{ codigo: number | null; err: string }>

const ejecutarReal: EjecutarFfmpeg = (bin, args) => new Promise((resolve) => {
  const p = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  let err = ''
  p.stderr.on('data', (d: Buffer) => { err += d.toString() })
  p.on('error', (e) => resolve({ codigo: null, err: String(e) }))
  p.on('close', (codigo) => resolve({ codigo, err }))
})

/** mide un archivo (o una ventana de él). Nunca lanza: si ffmpeg falla, la medida es null con su causa. */
export async function medirSonoridad(bin: string, ruta: string, o: { desde?: number; dura?: number } = {}, ejecutar: EjecutarFfmpeg = ejecutarReal): Promise<Sonoridad & { causa?: string }> {
  const r = await ejecutar(bin, argumentosDeSonoridad(ruta, o.desde, o.dura))
  if (r.codigo !== 0) return { momentanea_max: null, integrada: null, causa: `ffmpeg no pudo medir (${r.codigo})` }
  return leerSonoridad(r.err)
}
