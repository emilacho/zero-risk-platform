/**
 * 01-ene · fila 14 + 10 (ORDEN de Emilio 1-ene 20:00Z · CC3) · las voces NATURALES por fal: MiniMax speech-2.6-hd y ElevenLabs v3.
 * Son las 4 voces que Emilio escuchó para el reel de Andrés y de donde eligió la suya (`el_eric`). La llave es `FAL_KEY` (ya en Doppler): no se agrega otra.
 *  · Se pide audio PCM de 16 bits, 24 kHz, mono (MiniMax `audio_setting.format: 'pcm'` · ElevenLabs `output_format: 'pcm_24000'`, del esquema publicado de fal)
 *    y aquí se le pone la cabecera wav: el resto de la locución mide y mezcla wav. Si fal devolviera un wav entero, se usa tal cual.
 *  · El costo es EXACTO antes de pedir: fal cobra por carácter del texto (US$ 0,10 por 1000 en los dos). Se cuenta solo si la voz salió (un pedido que falla
 *    antes de dar audio no lo cobra fal).
 *  · Los mismos ajustes con los que Emilio escuchó las tomas (1-ene): MiniMax a 1,2 de velocidad y emoción «happy», sin diccionario de pronunciación (leía «NOW frago»);
 *    ElevenLabs con estabilidad 0,5. Los controles del perfil los cambian: expresión, idioma y ritmo (ElevenLabs no tiene ritmo: lo avisa `controles.ts`).
 *  · Nada lanza: cada llamada devuelve ok o el error en palabras.
 */
import { duracionDelWav, type ResultadoDeVoz } from './cliente'
import { FAL_ENDPOINT, costoPorCaracteres, type VozDeLaBiblioteca } from './biblioteca'
import type { ControlesAplicados } from './controles'

type Fetch = typeof fetch
export const URL_DE_FAL = 'https://fal.run'
export const MUESTRAS_POR_SEGUNDO_DE_FAL = 24_000
/** la velocidad con la que Emilio escuchó las tomas de MiniMax (1-ene): el ritmo del perfil la multiplica */
export const VELOCIDAD_DE_MINIMAX = 1.2
/** MiniMax acepta velocidad de 0,5 a 2 */
const VELOCIDAD_MINIMAX = { min: 0.5, max: 2 } as const
/** la expresión → la emoción de MiniMax (no tiene una más viva que «happy», que es la de siempre) y la estabilidad de ElevenLabs (más baja = más expresiva) */
export const EMOCION_DE_MINIMAX = { sobria: 'neutral', media: 'happy', viva: 'happy' } as const
export const ESTABILIDAD_DE_ELEVENLABS = { sobria: 0.8, media: 0.5, viva: 0.3 } as const
/** el idioma → el `language_boost` de MiniMax (los que acepta su esquema y tienen nombre aquí) */
export const IDIOMAS_DE_MINIMAX: Readonly<Record<string, string>> = {
  es: 'Spanish', en: 'English', pt: 'Portuguese', fr: 'French', de: 'German', it: 'Italian', nl: 'Dutch', ru: 'Russian', ar: 'Arabic', tr: 'Turkish',
  uk: 'Ukrainian', vi: 'Vietnamese', id: 'Indonesian', ja: 'Japanese', ko: 'Korean', zh: 'Chinese',
}

/** lo que se le manda a fal para esa voz, ese texto y esos controles (puro: la prueba lo compara) */
export function pedidoDeFal(v: Pick<VozDeLaBiblioteca, 'fal'>, texto: string, c: ControlesAplicados = {}): { endpoint: string; cuerpo: Record<string, unknown> } | null {
  if (!v.fal) return null
  const expresion = c.expresion ?? 'media'
  const idioma = c.idioma ?? 'es'
  if (v.fal.modelo === 'minimax') {
    const velocidad = Math.min(VELOCIDAD_MINIMAX.max, Math.max(VELOCIDAD_MINIMAX.min, Math.round(VELOCIDAD_DE_MINIMAX * (c.ritmo ?? 1) * 100) / 100))
    return {
      endpoint: FAL_ENDPOINT.minimax,
      cuerpo: {
        prompt: texto, output_format: 'url', language_boost: IDIOMAS_DE_MINIMAX[idioma] ?? 'Spanish',
        voice_setting: { voice_id: v.fal.voz, speed: velocidad, emotion: EMOCION_DE_MINIMAX[expresion], vol: 1, pitch: 0 },
        audio_setting: { format: 'pcm', sample_rate: MUESTRAS_POR_SEGUNDO_DE_FAL, channel: 1 },
      },
    }
  }
  return {
    endpoint: FAL_ENDPOINT.elevenlabs,
    cuerpo: { text: texto, voice: v.fal.voz, language_code: idioma, stability: ESTABILIDAD_DE_ELEVENLABS[expresion], output_format: `pcm_${MUESTRAS_POR_SEGUNDO_DE_FAL}` },
  }
}

/** PCM de 16 bits con signo, little-endian → wav (cabecera de 44 bytes) */
export function wavDesdePcm(pcm: Buffer, muestrasPorSegundo = MUESTRAS_POR_SEGUNDO_DE_FAL, canales = 1): Buffer {
  const datos = pcm.length - (pcm.length % (2 * canales))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos, 4); h.write('WAVE', 8, 'ascii')
  h.write('fmt ', 12, 'ascii'); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(canales, 22)
  h.writeUInt32LE(muestrasPorSegundo, 24); h.writeUInt32LE(muestrasPorSegundo * canales * 2, 28); h.writeUInt16LE(canales * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos, 40)
  return Buffer.concat([h, pcm.subarray(0, datos)])
}

const esWav = (b: Buffer) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE'

/** una locución con una voz de fal (la voz entera de la biblioteca: de ahí salen el modelo, el nombre del proveedor y el precio) */
export async function hablarConFal(llave: string, p: { texto: string; voz: VozDeLaBiblioteca; controles?: ControlesAplicados }, f: Fetch = fetch, timeoutMs = 120_000): Promise<ResultadoDeVoz> {
  if (!llave.trim()) return { ok: false, error: 'la voz de fal no está conectada en este entorno', reintentar: false }
  const pedido = pedidoDeFal(p.voz, p.texto, p.controles ?? {})
  if (!pedido) return { ok: false, error: `la voz ${p.voz.id} no dice qué modelo de fal la lee`, reintentar: false }
  if (!p.texto.trim()) return { ok: false, error: 'la voz de fal no recibió texto', reintentar: false }
  const hasta = Date.now() + timeoutMs
  try {
    const r = await f(`${URL_DE_FAL}/${pedido.endpoint}`, {
      method: 'POST', headers: { authorization: `Key ${llave.trim()}`, 'content-type': 'application/json' }, body: JSON.stringify(pedido.cuerpo), signal: AbortSignal.timeout(timeoutMs),
    })
    if (!r.ok) {
      let detalle = ''
      try { const j = (await r.json()) as { detail?: unknown; error?: unknown }; const d = j.detail ?? j.error; detalle = typeof d === 'string' ? d : d ? JSON.stringify(d) : '' } catch { /* sin cuerpo legible */ }
      return { ok: false, error: `voz de fal ${r.status}${detalle ? `: ${detalle}` : ''}`, reintentar: r.status === 429 || r.status >= 500 }
    }
    const j = (await r.json().catch(() => ({}))) as { audio?: { url?: unknown } }
    const url = typeof j.audio?.url === 'string' ? j.audio.url : ''
    if (!/^https:\/\//.test(url)) return { ok: false, error: 'la voz de fal no devolvió la dirección del audio', reintentar: false }
    const a = await f(url, { signal: AbortSignal.timeout(Math.max(1_000, hasta - Date.now())) })
    if (!a.ok) return { ok: false, error: `el audio de fal no se pudo bajar (${a.status})`, reintentar: a.status === 429 || a.status >= 500 }
    const bytes = Buffer.from(await a.arrayBuffer())
    const wav = esWav(bytes) ? bytes : wavDesdePcm(bytes)
    const duracion_s = duracionDelWav(wav)
    // un 200 sin muestras ya lo cobró fal, pero no hay audio que usar: no se da por bueno
    if (duracion_s === null || duracion_s <= 0) return { ok: false, error: 'la voz de fal no devolvió audio', reintentar: false }
    return { ok: true, wav, duracion_s: Math.round(duracion_s * 1000) / 1000, costo_usd: costoPorCaracteres(p.voz, p.texto) }
  } catch (e) {
    return { ok: false, error: `voz de fal sin respuesta: ${e instanceof Error ? e.message : String(e)}`, reintentar: true }
  }
}
