/**
 * Lo común de las rutas `/api/oficina/*`: la llave de despacho de la sala y la construcción de los puertos reales. Sin la variable `SALA_DISPATCH_KEY` la puerta queda CERRADA (503);
 * la llave interna NO vale aquí (patrón de `/api/sala/recados`). Toda ruta es `nodejs` y `force-dynamic`.
 */
import crypto from 'node:crypto'
import { servicioDeRender } from '../render-html/cliente'
import { servicioDeVoz } from '../voz/cliente'
import { servicioDeVozFija } from '../voz/voz-fija'
import { getSupabaseAdmin } from '@/lib/supabase'
import { crearPuertos, type Entorno } from './adaptadores'
import type { Db } from './almacen-supabase'
import type { Puertos } from './puertos'
import { almacenDeSupabase } from '@/lib/cadena/almacen-supabase'
import { puertoDeLaCadena } from '@/lib/cadena/mesas'

export function checkLlaveDeLaSala(request: Request): { ok: true } | { ok: false; status: 401 | 503; error: string; detalle: string } {
  const esperada = (process.env.SALA_DISPATCH_KEY ?? '').trim()
  if (!esperada) return { ok: false, status: 503, error: 'sala_dispatch_key_not_configured', detalle: 'las rutas de la oficina quedan cerradas sin SALA_DISPATCH_KEY' }
  const x = Buffer.from((request.headers.get('x-sala-dispatch-key') ?? '').trim()), y = Buffer.from(esperada)
  if (x.length !== y.length || !crypto.timingSafeEqual(x, y)) return { ok: false, status: 401, error: 'unauthorized', detalle: 'falta o no coincide x-sala-dispatch-key' }
  return { ok: true }
}

export function entornoDe(request: Request): Entorno { return entornoConBase(new URL(request.url).origin) }
/** 10-nov · el entorno de la oficina con una base explícita: lo usa quien abre una mesa SIN un pedido HTTP (la cadena, desde su reloj) */
export function entornoConBase(baseUrl: string): Entorno {
  const num = (v: string | undefined) => (v && Number.isFinite(Number(v)) ? Number(v) : undefined)
  return {
    baseUrl, internalKey: process.env.INTERNAL_API_KEY ?? '', mesaIndice: process.env.OFICINA_MESA_INDICE === '1', comprobarArchivos: process.env.OFICINA_COMPROBAR_ARCHIVOS === '1', runnerUrl: process.env.RAILWAY_AGENT_RUNNER_URL,
    openaiKey: process.env.OPENAI_API_KEY, revisorModelo: process.env.OFICINA_REVISOR_MODEL,
    revisorPrecioEntrada: num(process.env.OFICINA_REVISOR_PRECIO_ENTRADA_USD_M), revisorPrecioSalida: num(process.env.OFICINA_REVISOR_PRECIO_SALIDA_USD_M),
    bucket: process.env.OFICINA_BUCKET, dispatchKey: process.env.SALA_DISPATCH_KEY, n8nWebhookBase: process.env.N8N_WEBHOOK_BASE, porteroWebhookKey: process.env.PORTERO_WEBHOOK_KEY ?? '', slackToken: process.env.SLACK_BOT_TOKEN, notasDelDueno: process.env.NOTAS_DEL_DUENO === '1', aprendizajeDelDueno: process.env.APRENDIZAJE_DEL_DUENO !== '0', slackCanalHilo: process.env.OFICINA_SLACK_CANAL, slackCanalAlertas: process.env.OFICINA_SLACK_ALERTAS,
    // S2-5 · el servicio de render HTML (Railway): sin las dos variables, el anuncio fijo se dibuja como siempre
    renderHtml: servicioDeRender({ RENDER_HTML_URL: process.env.RENDER_HTML_URL, RENDER_HTML_KEY: process.env.RENDER_HTML_KEY }),
    // 29-nov · Sprint 3 · M5 · el servicio de voz (Railway): sin las dos variables, la pieza sale sin locución
    voz: servicioDeVoz({ VOZ_URL: process.env.VOZ_URL, VOZ_KEY: process.env.VOZ_KEY }),
    // 01-dic · voz a pedido · el servicio de las 4 voces fijas (Railway, duerme sin pedidos): sin las dos variables, esas voces no están conectadas
    vozFija: servicioDeVozFija({ VOZ_FIJA_URL: process.env.VOZ_FIJA_URL, VOZ_FIJA_KEY: process.env.VOZ_FIJA_KEY }),
    // 01-ene · fila 14 + 10 · las 4 voces naturales (MiniMax y ElevenLabs por fal): sin la llave, esas voces no están conectadas
    falKey: process.env.FAL_KEY,
    // 31-oct · T3 (CC1): las mesas de brief y de concepto entregan a la cadena EN PROCESO (sin HTTP) por su almacén (diferido: la base se abre en la primera entrega); antes la entrega decía «no recibida»
    puertoDeLaCadena: puertoDeLaCadena(() => almacenDeSupabase()),
  }
}

export function puertosReales(request: Request): { P: Puertos; db: Db } {
  const db = getSupabaseAdmin() as unknown as Db
  return { P: crearPuertos(db, entornoDe(request)), db }
}

export const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
