/**
 * 22-dic · Sprint 4 · S4-14 (2) · CC3 · LIMPIAR LA VOZ del material que graba el cliente con DeepFilterNet (MIT/Apache, sin GPU).
 * Decisión (Emilio 18:09Z / 18:22Z, vía Lenovo 18:24Z): «DeepFilterNet con versión y huella fijadas, tres salidas posibles: nada · suave (≈18 dB) ·
 * limpia; y la MEDIDA que el agente necesita para decidir (ruido entre frases en dB, si hay música de fondo). Código = medir y aplicar; no decide.»
 *
 * Por toma: baja el original de nuestro almacén → su sonido a 48 kHz mono → DeepFilterNet dos veces (suave con `-a 18`, limpia sin límite; las dos con
 * `-D`, que compensa el retardo) → la medida → las dos salidas en m4a. «nada» es el original: no se fabrica.
 *  · `fondo_db` / `voz_db`: nivel del 10 % más callado y del 90 % de ventanas de 50 ms del ORIGINAL (dBFS); `distancia_db` = voz − fondo.
 *  · `picos_del_fondo`: la cresta espectral (mediana) de lo que el filtro quita (original − limpia, banda 250–5000 Hz). Más alto = más tonal.
 *    ORIENTATIVO: calibrado con una sola música de prueba (~140) contra ruido de local, ruido solo y mar (23–55). La planitud NO sirve: el mar sale «tonal».
 * El binario se comprueba por su huella antes de cada uso: otra versión no corre. Uno a la vez (la misma fila del unidor). US$ 0.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { bajar, binarioDeFfmpeg, ejecutar, ejecutar as ejecutarDeVerdad, enCarpeta, enFila, leerInforme } from './video-unir.js'

export const VERSION_DE_DEEP_FILTER = '0.5.6'
/** la huella del binario publicado de la versión fijada, por plataforma (release v0.5.6 de Rikorose/DeepFilterNet) */
export const HUELLAS_DE_DEEP_FILTER: Readonly<Record<string, { archivo: string; sha256: string }>> = {
  'linux-x64': { archivo: 'deep-filter-0.5.6-x86_64-unknown-linux-musl', sha256: '70775e251eee44c0f2451a1e833326cf8bcbbe304d3e7cd12851e6fce72ef7da' },
  'win32-x64': { archivo: 'deep-filter-0.5.6-x86_64-pc-windows-msvc.exe', sha256: '75e11fa16445f560cb6b021521ddb89e89270d13b83089705d98776f58fd7915' },
}
/** «suave» deja algo del ambiente: el filtro quita como mucho esto */
export const ATENUACION_SUAVE_DB = 18
export const FRECUENCIA_DE_LIMPIEZA = 48000
export const VENTANA_DE_NIVEL_S = 0.05
/** una toma más larga no se limpia (el filtro tarda ≈ 0,12× el largo, dos veces) */
export const MAX_SEGUNDOS_DE_TOMA = 600
export const SEGUNDOS_DEL_FILTRO = 300
export const NOTA_DE_PICOS = 'orientativo: calibrado con una sola música de prueba (~140) contra ruido de local, ruido solo y mar (23–55); no dice «hay música»'

export type NivelDeLimpieza = 'suave' | 'limpia'
export interface MedidaDeLaToma { fondo_db: number; voz_db: number; distancia_db: number; picos_del_fondo: number | null; nota_de_picos: string }
export interface VozLimpia { version: string; huella: string; medida: MedidaDeLaToma; salidas: Record<NivelDeLimpieza, Buffer> }

/** el binario: `DEEP_FILTER_BIN` o el de la imagen */
export const binarioDeDeepFilter = (env: NodeJS.ProcessEnv = process.env): string => (env.DEEP_FILTER_BIN ?? '').trim() || '/usr/local/bin/deep-filter'
export const plataforma = (p: NodeJS.Platform = process.platform, a: string = process.arch): string => `${p}-${a}`

export async function huellaDe(ruta: string): Promise<string> {
  const h = createHash('sha256')
  for await (const trozo of createReadStream(ruta)) h.update(trozo as Buffer)
  return h.digest('hex')
}

/** ¿el binario es la versión fijada? null = sí; si no, el motivo (nunca corre otro) */
export async function comprobarBinario(ruta: string, donde: string = plataforma(), huella: (r: string) => Promise<string> = huellaDe): Promise<string | null> {
  const esperado = HUELLAS_DE_DEEP_FILTER[donde]
  if (!esperado) return `no hay huella fijada de DeepFilterNet para ${donde}`
  let tiene: string
  try { tiene = await huella(ruta) } catch { return `no está el programa de DeepFilterNet (${ruta})` }
  return tiene === esperado.sha256 ? null : `el programa de DeepFilterNet no es la versión ${VERSION_DE_DEEP_FILTER} fijada (huella ${tiene})`
}

export const argumentosDeExtraer = (entrada: string, salida: string): string[] =>
  ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-i', entrada, '-vn', '-map', '0:a:0', '-ac', '1', '-ar', String(FRECUENCIA_DE_LIMPIEZA), '-c:a', 'pcm_s16le', salida]

export const argumentosDeDeepFilter = (entrada: string, carpeta: string, nivel: NivelDeLimpieza): string[] =>
  ['-D', ...(nivel === 'suave' ? ['-a', String(ATENUACION_SUAVE_DB)] : []), '-o', carpeta, entrada]

/** la cresta espectral de lo que quita el filtro: original − limpia, banda de la voz, una línea por ventana */
export const argumentosDePicos = (original: string, limpia: string): string[] => [
  '-hide_banner', '-nostdin', '-nostats', '-i', original, '-i', limpia, '-filter_complex',
  '[0:a][1:a]amix=inputs=2:weights=1 -1:normalize=0,highpass=f=250,lowpass=f=5000,aspectralstats=win_size=4096:measure=crest,ametadata=print:file=-',
  '-f', 'null', '-',
]

export const argumentosDeCodificar = (entrada: string, salida: string): string[] =>
  ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-i', entrada, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', salida]

/** la mediana de la cresta por ventana; null si no hay ventanas con número */
export function leerPicos(salida: string): number | null {
  const v = [...salida.matchAll(/lavfi\.aspectralstats\.1\.crest=([0-9.eE+-]+)/g)].map((m) => Number(m[1])).filter((x) => Number.isFinite(x)).sort((a, b) => a - b)
  if (!v.length) return null
  const m = v.length >> 1
  return Math.round((v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) * 10) / 10
}

/** el percentil p (0–1) de una lista ya ordenada, por el vecino más cercano */
const percentil = (ordenada: number[], p: number) => ordenada[Math.min(ordenada.length - 1, Math.max(0, Math.round(p * (ordenada.length - 1))))]
const r1 = (x: number) => Math.round(x * 10) / 10

/**
 * los niveles del ORIGINAL (PCM 16 bits mono): RMS de ventanas de 50 ms en dBFS; fondo = el 10 %, voz = el 90 %.
 * Una ventana en silencio absoluto cuenta como −120 dB (el piso). null si no alcanza para una ventana.
 */
export function nivelesDeLaToma(pcm: Buffer, frecuencia = FRECUENCIA_DE_LIMPIEZA): { fondo_db: number; voz_db: number; distancia_db: number } | null {
  const porVentana = Math.round(frecuencia * VENTANA_DE_NIVEL_S)
  const muestras = Math.floor(pcm.length / 2)
  const ventanas = Math.floor(muestras / porVentana)
  if (ventanas < 1) return null
  const db: number[] = []
  for (let w = 0; w < ventanas; w++) {
    let suma = 0
    for (let i = w * porVentana; i < (w + 1) * porVentana; i++) { const s = pcm.readInt16LE(i * 2) / 32768; suma += s * s }
    const rms = Math.sqrt(suma / porVentana)
    db.push(rms > 0 ? Math.max(-120, 20 * Math.log10(rms)) : -120)
  }
  db.sort((a, b) => a - b)
  const fondo = r1(percentil(db, 0.1)), voz = r1(percentil(db, 0.9))
  return { fondo_db: fondo, voz_db: voz, distancia_db: r1(voz - fondo) }
}

/** el PCM de un wav PCM 16 bits (busca el bloque `data`) */
export function pcmDelWav(wav: Buffer): Buffer {
  let i = 12
  while (i + 8 <= wav.length) {
    const id = wav.toString('ascii', i, i + 4), largo = wav.readUInt32LE(i + 4)
    if (id === 'data') return wav.subarray(i + 8, Math.min(wav.length, i + 8 + largo))
    i += 8 + largo + (largo % 2)
  }
  throw new Error('el sonido extraído no es un wav con datos')
}

/** una toma: medir y las dos salidas. Lanza con el motivo si algo falla (sin salida a medias). */
/** `h`: los programas (ejecutar ffmpeg y DeepFilterNet) y la comprobación de la huella; en producción, los reales. Las pruebas pasan falsos (🟡 CC6 29-dic: d4 y d5) */
export async function limpiarVoz(url: string, f: typeof fetch = fetch, env: NodeJS.ProcessEnv = process.env, h: { ejecutar?: typeof ejecutar; comprobar?: (bin: string) => Promise<string | null> } = {}): Promise<VozLimpia> {
  const ejecutar = h.ejecutar ?? ejecutarDeVerdad
  const bin = binarioDeDeepFilter(env)
  const mal = await (h.comprobar ?? comprobarBinario)(bin)
  if (mal) throw new Error(mal)
  const huella = HUELLAS_DE_DEEP_FILTER[plataforma()].sha256
  return enFila(() => enCarpeta(async (dir) => {
    const toma = join(dir, 'toma')
    await writeFile(toma, await bajar(url, f))
    const info = leerInforme((await ejecutar(binarioDeFfmpeg(env), ['-hide_banner', '-nostdin', '-i', toma], 30)).err)
    if (!info.audio) throw new Error('la toma no trae sonido')
    if (info.segundos !== null && info.segundos > MAX_SEGUNDOS_DE_TOMA) throw new Error(`la toma dura ${Math.round(info.segundos)} s; se limpian tomas de hasta ${MAX_SEGUNDOS_DE_TOMA} s`)
    const original = join(dir, 'original.wav')
    const x = await ejecutar(binarioDeFfmpeg(env), argumentosDeExtraer(toma, original), 120)
    if (x.codigo !== 0) throw new Error(`ffmpeg no pudo sacar el sonido de la toma (${x.codigo}): ${x.err.trim()}`)
    const salidas = {} as Record<NivelDeLimpieza, Buffer>
    const wavs = {} as Record<NivelDeLimpieza, string>
    for (const nivel of ['suave', 'limpia'] as const) {
      const carpeta = join(dir, nivel)
      const d = await ejecutar(bin, argumentosDeDeepFilter(original, carpeta, nivel), SEGUNDOS_DEL_FILTRO)
      wavs[nivel] = join(carpeta, 'original.wav')
      if (d.codigo !== 0) throw new Error(`DeepFilterNet no pudo limpiar la toma (${nivel}, ${d.codigo}): ${d.err.trim()}`)
      const m4a = join(dir, `${nivel}.m4a`)
      const c = await ejecutar(binarioDeFfmpeg(env), argumentosDeCodificar(wavs[nivel], m4a), 120)
      if (c.codigo !== 0) throw new Error(`ffmpeg no pudo guardar la versión ${nivel} (${c.codigo}): ${c.err.trim()}`)
      salidas[nivel] = await readFile(m4a)
      if (!salidas[nivel].length) throw new Error(`la versión ${nivel} salió vacía`)
    }
    const niveles = nivelesDeLaToma(pcmDelWav(await readFile(original)))
    if (!niveles) throw new Error('la toma es demasiado corta para medirla')
    const p = await ejecutar(binarioDeFfmpeg(env), argumentosDePicos(original, wavs.limpia), 120)
    return {
      version: `deep-filter ${VERSION_DE_DEEP_FILTER}`,
      huella,
      medida: { ...niveles, picos_del_fondo: p.codigo === 0 ? leerPicos(p.out) : null, nota_de_picos: NOTA_DE_PICOS },
      salidas,
    }
  }))
}
