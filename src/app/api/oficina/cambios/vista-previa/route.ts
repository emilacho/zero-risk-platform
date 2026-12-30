/**
 * POST /api/oficina/cambios/vista-previa · el dueño aplica o descarta la VISTA PREVIA de un cambio pedido por dentro (M11 · conexión (e), CC5 23-dic).
 * Llave: `x-api-key` (INTERNAL_API_KEY), como `POST /api/oficina/cambios`. Cuerpo: { hitl_id (uuid de la vista previa), accion: 'aplicar' | 'descartar', reviewer? }.
 * Aplicar: la pieza de hoy pasa a `edited` y la vista previa queda como la vigente. Descartar: la vista previa se cierra; la de hoy sigue pendiente.
 * 30-dic · S4-14 (9) · una vista previa de 540p: Aplicar la cierra y arma la final a la resolución de la pieza; la de hoy sigue pendiente hasta que llega.
 * Solo actúa sobre piezas que traen `metadata.vista_previa` (nacen solo con `cambios_por_dentro` encendido: hoy ninguna). Sin pantalla.
 */
import { NextResponse } from 'next/server'
import { checkInternalKey } from '@/lib/internal-auth'
import { decidirVistaPrevia } from '@/lib/oficina/cambio-por-dentro'
import { esObjeto, puertosReales } from '@/lib/oficina/ruta'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  const auth = checkInternalKey(request)
  if (!auth.ok) return NextResponse.json({ error: 'unauthorized', detail: auth.reason }, { status: 401 })
  let cuerpo: unknown
  try { cuerpo = await request.json() } catch { return NextResponse.json({ error: 'invalid_json' }, { status: 400 }) }
  if (!esObjeto(cuerpo)) return NextResponse.json({ error: 'entrada_invalida', errores: ['el cuerpo debe ser un objeto'] }, { status: 400 })
  const errores: string[] = []
  if (typeof cuerpo.hitl_id !== 'string' || !UUID.test(cuerpo.hitl_id)) errores.push('`hitl_id` debe ser un uuid')
  if (cuerpo.accion !== 'aplicar' && cuerpo.accion !== 'descartar') errores.push('`accion` debe ser «aplicar» o «descartar»')
  const reviewer = cuerpo.reviewer === undefined ? 'emilio' : cuerpo.reviewer
  if (typeof reviewer !== 'string' || !reviewer.trim() || reviewer.length > 80) errores.push('`reviewer` debe ser un texto corto')
  if (errores.length) return NextResponse.json({ error: 'entrada_invalida', errores }, { status: 400 })
  try {
    // 30-dic · S4-14 (9) · los puertos: aplicar una vista previa de 540p arma la final (US$ 0)
    const { db, P } = puertosReales(request)
    const r = await decidirVistaPrevia(db, { hitl_id: cuerpo.hitl_id as string, accion: cuerpo.accion as 'aplicar' | 'descartar', reviewer: (reviewer as string).trim() }, undefined, P)
    return NextResponse.json(r.cuerpo, { status: r.status })
  } catch (e) {
    return NextResponse.json({ error: 'oficina_error', detalle: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
