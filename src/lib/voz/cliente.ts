/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · cliente del SERVICIO DE VOZ de Railway (`services/voz`, #1298: Kokoro-82M, pesos horneados, US$ 0 por audio).
 *  · sin `VOZ_URL` + `VOZ_KEY` no hay servicio (null): quien lo usa sigue sin locución, como hoy;
 *  · nada lanza: cada llamada devuelve ok o el error en palabras;
 *  · el servicio responde un wav PCM de 16 bits y su duración (`x-duracion-s`); se comprueba la firma del wav, no se confía en el código 200.
 */
export interface ServicioDeVoz { url: string; llave: string }
type Fetch = typeof fetch
export type ResultadoDeVoz = { ok: true; wav: Buffer; duracion_s: number; /** 01-dic · lo que costó (solo las voces de pago por uso; sin el campo = US$ 0) */ costo_usd?: number } |{ ok: false; error: string; /** 429 / 5xx / red: vale la pena reintentar más tarde */ reintentar: boolean }

/** el servicio, si está configurado entero (dirección + llave); con una sola de las dos, no hay servicio */
export function servicioDeVoz(env: { VOZ_URL?: string; VOZ_KEY?: string }): ServicioDeVoz | null {
  const url = (env.VOZ_URL ?? '').trim().replace(/\/+$/, '')
  const llave = (env.VOZ_KEY ?? '').trim()
  if (!url || !llave || !/^https?:\/\//.test(url)) return null
  return { url, llave }
}

/** la duración que dice el wav mismo (bytes de datos ÷ bytes por segundo de su cabecera); null si no es un wav PCM legible */
export function duracionDelWav(w: Buffer): number | null {
  if (w.length < 44 || w.toString('ascii', 0, 4) !== 'RIFF' || w.toString('ascii', 8, 12) !== 'WAVE') return null
  let i = 12, bytesPorSegundo = 0
  while (i + 8 <= w.length) {
    const id = w.toString('ascii', i, i + 4), largo = w.readUInt32LE(i + 4)
    if (id === 'fmt ' && i + 16 <= w.length) bytesPorSegundo = w.readUInt32LE(i + 16)
    if (id === 'data') return bytesPorSegundo > 0 ? Math.min(largo, w.length - i - 8) / bytesPorSegundo : null
    i += 8 + largo + (largo % 2)
  }
  return null
}

/** una locución: el texto con la voz y la velocidad del perfil del cliente → wav */
export async function hablar(s: ServicioDeVoz, p: { texto: string; voz: string; velocidad: number }, f: Fetch = fetch, timeoutMs = 120_000): Promise<ResultadoDeVoz> {
  try {
    const r = await f(`${s.url}/hablar`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-voz-key': s.llave }, body: JSON.stringify(p), signal: AbortSignal.timeout(timeoutMs) })
    if (!r.ok) {
      let detalle = ''
      try { const j = (await r.json()) as { error?: unknown }; detalle = typeof j.error === 'string' ? j.error : '' } catch { /* sin cuerpo legible */ }
      return { ok: false, error: `servicio de voz ${r.status}${detalle ? `: ${detalle}` : ''}`, reintentar: r.status === 429 || r.status >= 500 }
    }
    const wav = Buffer.from(await r.arrayBuffer())
    const duracion_s = duracionDelWav(wav)
    if (duracion_s === null || duracion_s <= 0) return { ok: false, error: 'el servicio de voz no devolvió un wav con audio', reintentar: false }
    return { ok: true, wav, duracion_s: Math.round(duracion_s * 1000) / 1000 }
  } catch (e) {
    return { ok: false, error: `servicio de voz sin respuesta: ${e instanceof Error ? e.message : String(e)}`, reintentar: true }
  }
}
