/**
 * GET /api/planeacion/mesa-de-analisis/refresco · encargo 14/18 (30-nov) · US$ 0, SOLO LECTURA: a ningún empleado se llama desde aquí.
 * Les dice a los flujos del refresco (semanal · al_vencer) QUÉ clientes y QUÉ tipos tocan hoy, con su motivo; el flujo arma el sobre
 * y lo manda a `POST /api/planeacion/mesa-de-analisis`, que es la única puerta que gasta (palanca + topes + firma de corrida).
 * Solo mira los clientes LISTADOS en la palanca de la mesa (`cadena_config.mesa_de_analisis`): sin palanca, lista vacía y se dice.
 */
import { checkInternalKey } from '@/lib/internal-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { almacenDeSupabase } from '@/lib/cadena/almacen-supabase'
import { CLAVE_DE_LA_PALANCA, leerPalanca } from '@/lib/planeacion/mesa-de-analisis'
import { esCriterio, tiposARefrescar, type Criterio } from '@/lib/planeacion/refresco-de-informes'
import { adjuntoDelCliente } from '@/lib/portero-alimenta/contexto-del-cliente'
import type { Db } from '@/lib/portero-alimenta/alimentar'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 800

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export async function GET(req: Request) {
  const auth = checkInternalKey(req)
  if (!auth.ok) return json(401, { error: 'sin_llave', detalle: auth.reason })
  const url = new URL(req.url)
  const criterio = url.searchParams.get('criterio') ?? 'semanal'
  // corte: en el error se devuelve solo el comienzo del parámetro inválido (eco acotado de una entrada ajena, no material de nadie) · firma CC-CEREBRO 2026-12-01
  if (!esCriterio(criterio)) return json(400, { error: 'criterio_invalido', detalle: `\`criterio\` debe ser semanal o al_vencer (llegó «${criterio.slice(0, 40)}»)` })
  let config: unknown = null
  try { config = await almacenDeSupabase().leerConfig(CLAVE_DE_LA_PALANCA) } catch { config = null }
  const c = config && typeof config === 'object' && !Array.isArray(config) ? (config as Record<string, unknown>) : {}
  const listados = Array.isArray(c.clientes) ? c.clientes.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []
  const db = getSupabaseAdmin() as unknown as Db
  const clientes: Array<Record<string, unknown>> = []
  for (const clientId of listados) {
    const palanca = leerPalanca(config, clientId)
    if (!palanca.encendida) { clientes.push({ client_id: clientId, refrescar: [], omitidos: [], motivo: palanca.motivo }); continue }
    try {
      const ctx = await adjuntoDelCliente(db, clientId)
      const r = tiposARefrescar(criterio as Criterio, ctx.informes)
      clientes.push({ client_id: clientId, ...r, ...(ctx.informes_estado === 'no_se_pudo_leer' ? { aviso: `los informes no se pudieron leer (${ctx.informes_detalle ?? 'sin detalle'}): el refresco de al_vencer puede quedarse corto` } : {}) })
    } catch (e) {
      clientes.push({ client_id: clientId, refrescar: [], omitidos: [], error: e instanceof Error ? e.message : String(e) })
    }
  }
  return json(200, {
    criterio, mesa_encendida: c.encendida === true, clientes,
    ...(listados.length ? {} : { motivo: `sin clientes listados en \`cadena_config.${CLAVE_DE_LA_PALANCA}\`: no hay nada que refrescar (la palanca manda)` }),
    modelos_llamados: 0, costo_usd: 0,
  })
}
