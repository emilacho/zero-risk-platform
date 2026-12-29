/**
 * 01-dic · Sprint 3 · voz de pago POR USO (CC3 · DALE de Emilio 01-dic 12:16Z, por Lenovo): OpenAI `gpt-4o-mini-tts`, sin suscripción.
 * ≈ US$ 0,015 por minuto de audio (≈ US$ 0,004 por una locución de 15 s). La llave es la que ya está en Doppler (`OPENAI_API_KEY`): no se agrega otra.
 *  · Pide wav; la duración sale del wav mismo (no se confía en el 200).
 *  · El costo es ESTIMADO por la duración (OpenAI cobra por tokens de texto y de audio; el minuto es su equivalencia publicada).
 *  · `gpt-4o-mini-tts` no admite `speed`: la velocidad del perfil no se manda (el perfil de una voz de OpenAI la exige en 1,0).
 *  · 22-dic · S4-16 (b) · la expresión y el idioma del perfil van como `instructions` (lo admite `gpt-4o-mini-tts`); sin ellos, el pedido de siempre.
 *  · Nada lanza.
 */
import { duracionDelWav, type ResultadoDeVoz } from './cliente'
import { OPENAI_TTS_MODELO, OPENAI_TTS_USD_POR_MINUTO } from './biblioteca'

type Fetch = typeof fetch
export const URL_DE_LA_VOZ_DE_OPENAI = 'https://api.openai.com/v1/audio/speech'

/** una locución con la voz de OpenAI (`voz` = el nombre de OpenAI, sin nuestro prefijo) */
export async function hablarConOpenAI(llave: string, p: { texto: string; voz: string; /** 22-dic · S4-16 (b) · vacía o sin ella = como hoy */ instrucciones?: string }, f: Fetch = fetch, timeoutMs = 120_000): Promise<ResultadoDeVoz> {
  if (!llave.trim()) return { ok: false, error: 'la voz de OpenAI no está conectada en este entorno', reintentar: false }
  try {
    const r = await f(URL_DE_LA_VOZ_DE_OPENAI, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${llave.trim()}` },
      body: JSON.stringify({ model: OPENAI_TTS_MODELO, input: p.texto, voice: p.voz, response_format: 'wav', ...(p.instrucciones?.trim() ? { instructions: p.instrucciones.trim() } : {}) }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!r.ok) {
      let detalle = ''
      try { const j = (await r.json()) as { error?: { message?: unknown } }; detalle = typeof j.error?.message === 'string' ? j.error.message : '' } catch { /* sin cuerpo legible */ }
      return { ok: false, error: `voz de OpenAI ${r.status}${detalle ? `: ${detalle}` : ''}`, reintentar: r.status === 429 || r.status >= 500 }
    }
    const wav = Buffer.from(await r.arrayBuffer())
    // 01-dic · nota de CC6 a #1335 · un 200 cuyo wav no se puede leer (o sin muestras) ya lo cobró OpenAI, pero aquí queda en US$ 0: no hay duración de la que sacar el costo
    const duracion_s = duracionDelWav(wav)
    if (duracion_s === null || duracion_s <= 0) return { ok: false, error: 'la voz de OpenAI no devolvió un wav con audio', reintentar: false }
    const d = Math.round(duracion_s * 1000) / 1000
    return { ok: true, wav, duracion_s: d, costo_usd: Math.round((d / 60) * OPENAI_TTS_USD_POR_MINUTO * 1e6) / 1e6 }
  } catch (e) {
    return { ok: false, error: `voz de OpenAI sin respuesta: ${e instanceof Error ? e.message : String(e)}`, reintentar: true }
  }
}
