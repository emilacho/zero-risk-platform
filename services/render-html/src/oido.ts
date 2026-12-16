/**
 * EL OÍDO · 10-dic (CC4 · encargo «subtítulos: los hace el agente», firma de Emilio 17:32Z · US$ 0: whisper.cpp local, horneado en la imagen).
 *
 * El oído NO hace los subtítulos: entrega un BORRADOR que después corrige un agente de la oficina. Lo que medimos con el reel 2 (10-dic):
 *  · `large-v3-turbo` oye casi todo bien, y con `--prompt` (las palabras de la marca y del guion) escribe bien los nombres propios;
 *  · el detector de voz de whisper (silero) da tiempos por palabra pegados a la voz real («Oye» en 1,95 s; sin detector, en 0,03 s),
 *    pero con él el texto empeora un poco (corta palabras, pierde alguna). Por eso se escucha DOS veces:
 *      1. con detector y una palabra por segmento → las PALABRAS con sus tiempos;
 *      2. sin detector → el TEXTO OÍDO completo, la referencia de qué se dijo.
 *    El agente arma la lista final con las dos; el código valida que no invente nada (oficina · video/subtitulado).
 * Aquí van las reglas puras (se prueban en el CI); `analisis.ts` es lo único que toca disco y procesos.
 */

import { join } from 'node:path'

/** dónde están el ejecutable y los modelos dentro de la imagen (Dockerfile) */
export const RUTAS_DEL_OIDO = {
  cli: '/opt/whisper/whisper-cli',
  modelo: '/opt/whisper/models/ggml-large-v3-turbo.bin',
  detector: '/opt/whisper/models/ggml-silero-v6.2.0.bin',
} as const
/** el nombre del modelo (multilingüe; nunca «.en», que traduce al inglés) */
export const MODELO_DEL_OIDO = 'large-v3-turbo'
/** el prompt de whisper tiene un tope de contexto: se mandan las palabras que entren en este largo, enteras (nunca media palabra) */
export const PROMPT_MAX_CARACTERES = 600
/** palabras de vocabulario que se aceptan del pedido */
export const VOCABULARIO_MAX = 80
/**
 * 16-dic (CC3 · GO de Lenovo) · el umbral del detector de voz en la pasada CON tiempos. Opcional: sin él, whisper usa el suyo (0,5) y nada cambia.
 * Con dos voces (una por el parlante del teléfono, más baja) el 0,5 deja fuera hasta el 64 % de lo oído (raw/evidencia/2026-12-16-s4-cinco-tomas/).
 * Se acepta entre 0,1 y 0,9: más bajo deja pasar ruido como voz; más alto corta voz.
 */
export const UMBRAL_VAD_MIN = 0.1
export const UMBRAL_VAD_MAX = 0.9

/** el vocabulario del pedido, limpio: textos cortos, sin saltos ni comillas, sin repetidos (sin importar mayúsculas), en el orden en que llegaron */
export function limpiarVocabulario(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const vistos = new Set<string>()
  const salida: string[] = []
  for (const x of v) {
    if (typeof x !== 'string') continue
    const t = x.replace(/["“”\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
    if (!t || t.length > 60) continue
    const k = t.toLowerCase()
    if (vistos.has(k)) continue
    vistos.add(k)
    salida.push(t)
    if (salida.length >= VOCABULARIO_MAX) break
  }
  return salida
}

/** el prompt: las palabras separadas por coma, mientras entren enteras en el tope · '' si no hay vocabulario */
export function promptDelVocabulario(vocabulario: string[]): string {
  let p = ''
  for (const w of vocabulario) {
    const siguiente = p ? `${p}, ${w}` : w
    if (siguiente.length > PROMPT_MAX_CARACTERES) break
    p = siguiente
  }
  return p ? `${p}.` : ''
}

/** el audio que oye whisper: mono, 16 kHz, PCM (lo que pide whisper.cpp), sacado del video o de la locución */
export const argumentosDelWav = (entrada: string, wav: string): string[] => ['-hide_banner', '-loglevel', 'error', '-y', '-i', entrada, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wav]

/** los argumentos de whisper-cli para una pasada · `conTiempos`: detector de voz + una palabra por segmento (pasada 1); si no, el texto corrido (pasada 2) */
export function argumentosDelOido(o: { wav: string; salida: string; idioma: string; prompt: string; hilos: number; conTiempos: boolean; umbralVad?: number }): string[] {
  const a = ['--model', RUTAS_DEL_OIDO.modelo, '--language', o.idioma, '--threads', String(o.hilos), '--output-json-full', '--output-file', o.salida, '--no-prints']
  if (o.conTiempos) a.push('--vad', '--vad-model', RUTAS_DEL_OIDO.detector, '--max-len', '1', '--split-on-word')
  // 16-dic · el umbral solo existe donde hay detector (la pasada 2 no lo usa)
  if (o.conTiempos && o.umbralVad !== undefined) a.push('--vad-threshold', String(o.umbralVad))
  if (o.prompt) a.push('--prompt', o.prompt)
  a.push(o.wav)
  return a
}

export interface PasoDelOido { programa: string; args: string[] }
/**
 * el PLAN del oído (puro): los tres comandos en orden y dónde deja cada pasada su JSON.
 *  · el wav con ffmpeg; · la pasada 1 CON detector (las palabras con tiempos); · la pasada 2 SIN detector (el texto oído). Las dos con el mismo prompt.
 * `analisis.ts` solo los corre en este orden.
 */
export function planDelOido(o: { entrada: string; carpeta: string; idioma: string; vocabulario: string[]; umbralVad?: number; env: Record<string, string | undefined> }): {
  wav: PasoDelOido; conTiempos: PasoDelOido & { json: string }; texto: PasoDelOido & { json: string }
} {
  const wav = join(o.carpeta, 'voz.wav')
  const prompt = promptDelVocabulario(o.vocabulario)
  const hilos = Math.max(1, Math.floor(Number(o.env.OIDO_HILOS ?? 4)) || 4)
  const cli = o.env.OIDO_CLI || RUTAS_DEL_OIDO.cli
  const pasada = (nombre: string, conTiempos: boolean) => ({
    programa: cli,
    args: argumentosDelOido({ wav, salida: join(o.carpeta, nombre), idioma: o.idioma, prompt, hilos, conTiempos, ...(o.umbralVad !== undefined ? { umbralVad: o.umbralVad } : {}) }),
    json: join(o.carpeta, `${nombre}.json`),
  })
  return { wav: { programa: o.env.FFMPEG_PATH || 'ffmpeg', args: argumentosDelWav(o.entrada, wav) }, conTiempos: pasada('con-tiempos', true), texto: pasada('texto', false) }
}

/** el inicio de la voz: el `start` de la primera palabra que dejó pasar el detector (pasada 1) · null sin palabras (nunca un subtítulo antes) */
export const inicioDeVoz = (palabras: PalabraOida[] | null): number | null => (palabras && palabras.length ? palabras[0].start : null)

export interface PalabraOida { text: string; start: number; end: number }

interface SegmentoDeWhisper { text?: unknown; offsets?: { from?: unknown; to?: unknown } }
const segmentosDe = (texto: string): SegmentoDeWhisper[] | null => {
  let j: unknown
  try { j = JSON.parse(texto) } catch { return null }
  const t = (j as { transcription?: unknown })?.transcription
  return Array.isArray(t) ? (t as SegmentoDeWhisper[]) : null
}
const segundos = (ms: unknown): number | null => (typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 ? Math.round(ms) / 1000 : null)

/**
 * pasada 1 → las palabras con tiempos (en segundos, del video real: whisper ya devuelve los tiempos del archivo, no los del audio recortado por el detector).
 * Un segmento vacío o sin tiempos no es palabra. Si un segmento trae dos palabras (pasa con signos), se reparten su tiempo por largo.
 */
export function leerPalabrasConTiempo(texto: string): PalabraOida[] | null {
  const segs = segmentosDe(texto)
  if (!segs) return null
  const salida: PalabraOida[] = []
  for (const s of segs) {
    const t = typeof s.text === 'string' ? s.text.trim() : ''
    const a = segundos(s.offsets?.from), b = segundos(s.offsets?.to)
    if (!t || a === null || b === null) continue
    const partes = t.split(/\s+/)
    const total = partes.reduce((n, p) => n + p.length, 0)
    let desde = a
    for (const p of partes) {
      const hasta = Math.round((desde + ((b - a) * p.length) / total) * 1000) / 1000
      salida.push({ text: p, start: desde, end: Math.max(desde, hasta) })
      desde = hasta
    }
  }
  return salida
}

/** pasada 2 → el texto oído completo, de corrido · null si no se entiende */
export function leerTextoOido(texto: string): string | null {
  const segs = segmentosDe(texto)
  if (!segs) return null
  return segs.map((s) => (typeof s.text === 'string' ? s.text.trim() : '')).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}
