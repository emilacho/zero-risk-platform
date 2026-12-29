/**
 * 29-dic · ORDEN de Emilio (CC3) · el adaptador del modelo que ESCUCHA la pieza terminada: Gemini (API de Google AI Studio).
 * El video va DENTRO del pedido (`inline_data`, video/mp4): un reel pesa muy por debajo del límite, no hace falta subirlo aparte.
 * La llave es `GEMINI_API_KEY` (Doppler zero-risk/prd → Vercel); sin ella no llama. No juzga nada: devuelve la respuesta del modelo y el costo REAL
 * con las fichas que el proveedor cuenta (`usageMetadata`). Nunca lanza. Contrato: el puerto `escuchar` (`oficina/puertos.ts`).
 */
import { MAX_BYTES_DEL_VIDEO, PRECIO_POR_MILLON } from '../oficina/video/escucha'

/** el modelo por omisión: el alias de Google que apunta siempre al Flash vigente (se cambia con `GEMINI_MODELO_ESCUCHA`) */
export const MODELO_POR_OMISION = 'gemini-flash-latest'
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
/** cuánto se espera la respuesta (un reel tarda segundos; la ruta de la oficina tiene su propio techo) */
export const ESPERA_MS = 120_000

type Fetch = typeof fetch
/** `cobrado`: Gemini respondió 200 (y cobró) pero sin texto o sin JSON; `costo_usd` es el real si vino el conteo, si no 0 (el que llama usa su cota) */
export type ResultadoDeLaEscucha = { ok: true; respuesta: unknown; costo_usd: number; modelo: string } | { ok: false; motivo: string; cobrado?: true; costo_usd?: number }

/** el costo real con las fichas que devolvió el proveedor; sin conteo, null (el que llama usa su estimado) */
export function costoReal(uso: unknown): number | null {
  const u = (uso ?? {}) as { promptTokenCount?: unknown; candidatesTokenCount?: unknown; thoughtsTokenCount?: unknown }
  const entrada = Number(u.promptTokenCount), salida = Number(u.candidatesTokenCount ?? 0) + Number(u.thoughtsTokenCount ?? 0)
  if (!Number.isFinite(entrada) || !Number.isFinite(salida)) return null
  return +((entrada * PRECIO_POR_MILLON.entrada + salida * PRECIO_POR_MILLON.salida) / 1_000_000).toFixed(6)
}

/** el texto JSON de la respuesta → objeto (acepta el JSON envuelto en ```json … ```) */
export function jsonDeLaRespuesta(texto: string): unknown {
  const limpio = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try { return JSON.parse(limpio) } catch { return null }
}

export async function escucharConGemini(
  p: { video: Buffer; tipo: 'video/mp4'; tarea: string; tope_usd: number },
  env: { llave?: string | null; modelo?: string | null } = { llave: process.env.GEMINI_API_KEY, modelo: process.env.GEMINI_MODELO_ESCUCHA },
  f: Fetch = fetch,
): Promise<ResultadoDeLaEscucha> {
  const llave = (env.llave ?? '').trim()
  if (!llave) return { ok: false, motivo: 'sin llave de Gemini (GEMINI_API_KEY)' }
  if (!(p.tope_usd > 0)) return { ok: false, motivo: 'el paso no tiene tope: la escucha está apagada' }
  if (p.video.length > MAX_BYTES_DEL_VIDEO) return { ok: false, motivo: `el video pesa ${(p.video.length / 1048576).toFixed(1)} MB y el pedido admite ${MAX_BYTES_DEL_VIDEO / 1048576} MB` }
  const modelo = (env.modelo ?? '').trim() || MODELO_POR_OMISION
  const cuerpo = {
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: p.tipo, data: p.video.toString('base64') } }, { text: p.tarea }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  }
  let r: Response
  try {
    r = await f(`${BASE}/${encodeURIComponent(modelo)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': llave }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(ESPERA_MS) })
  } catch (e) {
    return { ok: false, motivo: `Gemini no respondió: ${e instanceof Error ? e.name : 'error de red'}` }
  }
  // el cuerpo del error nunca se copia entero (puede repetir el pedido); solo el código y el estado
  let j: Record<string, unknown> = {}
  try { j = (await r.json()) as Record<string, unknown> } catch { /* sin cuerpo */ }
  if (!r.ok) return { ok: false, motivo: `Gemini respondió ${r.status}${typeof (j.error as { status?: unknown })?.status === 'string' ? ` (${(j.error as { status: string }).status})` : ''}` }
  const cand = (Array.isArray(j.candidates) ? j.candidates[0] : null) as { content?: { parts?: Array<{ text?: unknown }> }; finishReason?: unknown } | null
  const texto = (cand?.content?.parts ?? []).map((x) => (typeof x.text === 'string' ? x.text : '')).join('')
  const costo = costoReal(j.usageMetadata)
  if (!texto) return { ok: false, motivo: `Gemini no devolvió texto${typeof cand?.finishReason === 'string' ? ` (${cand.finishReason})` : ''}`, cobrado: true, costo_usd: costo ?? 0 }
  const respuesta = jsonDeLaRespuesta(texto)
  if (respuesta === null) return { ok: false, motivo: 'la respuesta de Gemini no es JSON', cobrado: true, costo_usd: costo ?? 0 }
  return { ok: true, respuesta, costo_usd: costo ?? 0, modelo: typeof j.modelVersion === 'string' ? j.modelVersion : modelo }
}
