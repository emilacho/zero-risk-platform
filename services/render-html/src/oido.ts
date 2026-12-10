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
export function argumentosDelOido(o: { wav: string; salida: string; idioma: string; prompt: string; hilos: number; conTiempos: boolean }): string[] {
  const a = ['--model', RUTAS_DEL_OIDO.modelo, '--language', o.idioma, '--threads', String(o.hilos), '--output-json-full', '--output-file', o.salida, '--no-prints']
  if (o.conTiempos) a.push('--vad', '--vad-model', RUTAS_DEL_OIDO.detector, '--max-len', '1', '--split-on-word')
  if (o.prompt) a.push('--prompt', o.prompt)
  a.push(o.wav)
  return a
}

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
