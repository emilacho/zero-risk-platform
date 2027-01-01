/**
 * POST /api/oficina/cambios/cotizacion · el dueño contesta la COTIZACIÓN de un cambio pedido por dentro (fila 28, CC5 1-ene).
 * Llave: `x-api-key` (INTERNAL_API_KEY), como `POST /api/oficina/cambios`. Cuerpo: { encargo_id (uuid del encargo `cotizado`), accion: 'dale' | 'no', reviewer? }.
 * «dale»: abre la versión de cambios por la mesa (el camino de siempre, con el mismo pedido); gasta lo que gasta la mesa, con el tope de la familia.
 * «no»: la cotización queda rechazada y la pieza de hoy sigue pendiente. Solo actúa sobre encargos `cotizado` (nacen solo con `cambios_por_dentro`
 * encendido: hoy ninguno). Sin pantalla: el botón lo pone el tablero.
 */
import { NextResponse } from 'next/server'
import { checkInternalKey } from '@/lib/internal-auth'
import { decidirCotizacion } from '@/lib/oficina/cotizacion-del-cambio'
import { esObjeto, puertosReales } from '@/lib/oficina/ruta'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 800

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const auth = checkInternalKey(request)
  if (!auth.ok) return NextResponse.json({ error: 'unauthorized', detail: auth.reason }, { status: 401 })
  let cuerpo: unknown
  try { cuerpo = await request.json() } catch { return NextResponse.json({ error: 'invalid_json' }, { status: 400 }) }
  if (!esObjeto(cuerpo)) return NextResponse.json({ error: 'entrada_invalida', errores: ['el cuerpo debe ser un objeto'] }, { status: 400 })
  const errores: string[] = []
  if (typeof cuerpo.encargo_id !== 'string' || !UUID.test(cuerpo.encargo_id)) errores.push('`encargo_id` debe ser un uuid')
  if (cuerpo.accion !== 'dale' && cuerpo.accion !== 'no') errores.push('`accion` debe ser «dale» o «no»')
  const reviewer = cuerpo.reviewer === undefined ? 'emilio' : cuerpo.reviewer
  if (typeof reviewer !== 'string' || !reviewer.trim() || reviewer.length > 80) errores.push('`reviewer` debe ser un texto corto')
  if (errores.length) return NextResponse.json({ error: 'entrada_invalida', errores }, { status: 400 })
  try {
    const { db, P } = puertosReales(request)
    const r = await decidirCotizacion(db, P, { encargo_id: cuerpo.encargo_id as string, accion: cuerpo.accion as 'dale' | 'no', reviewer: (reviewer as string).trim() })
    return NextResponse.json(r.cuerpo, { status: r.status })
  } catch (e) {
    return NextResponse.json({ error: 'oficina_error', detalle: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
