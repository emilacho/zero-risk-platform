/**
 * POST /api/oficina/rearmar · Sprint 3 · M11a (CC4 · OK de Emilio al boceto 29-nov 14:07Z · opción A 16:25Z): el dueño corrigió el montaje en la línea de tiempo y pide «Rearmar».
 * Llave: `x-api-key` (INTERNAL_API_KEY), como `/api/oficina/re-revisar`. Cuerpo: { hitl_id (uuid), linea (la línea editada), reviewer?, solo_revisar?: boolean }.
 * Efecto: abre la versión SIGUIENTE de la pieza con los clips ya pagados, en el orden y con los textos del dueño (ver `rearmar.ts`). US$ 0: no llama al proveedor,
 * no pasa por agentes ni jefatura, va directo a la bandeja del dueño. La versión original queda intacta.
 * No despierta a ningún flujo: la versión nueva queda con su turno de video corriendo y el vigía de videos la une y la compone en su vuelta (como cualquier video).
 * `solo_revisar: true` no crea nada: dice si la línea sirve (con sus avisos) o todas las razones por las que no.
 * 422: la línea no sirve (`errores`). 409: no es una pieza de la oficina · ya decidida · es un ensayo · no está cerrada · no es la última versión · no guardó su línea.
 */
import { NextResponse } from 'next/server'
import { checkInternalKey } from '@/lib/internal-auth'
import { rearmar } from '@/lib/oficina/rearmar'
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
  if (typeof cuerpo.hitl_id !== 'string' || !UUID.test(cuerpo.hitl_id)) errores.push('`hitl_id` debe ser un uuid')
  if (!esObjeto(cuerpo.linea)) errores.push('`linea` debe ser la línea de tiempo editada (un objeto)')
  const reviewer = cuerpo.reviewer === undefined ? 'emilio' : cuerpo.reviewer
  if (typeof reviewer !== 'string' || !reviewer.trim() || reviewer.length > 80) errores.push('`reviewer` debe ser un texto corto')
  if (cuerpo.solo_revisar !== undefined && typeof cuerpo.solo_revisar !== 'boolean') errores.push('`solo_revisar` debe ser verdadero o falso')
  if (errores.length) return NextResponse.json({ error: 'entrada_invalida', errores }, { status: 400 })
  try {
    const { P, db } = puertosReales(request)
    const r = await rearmar(db, P, { hitl_id: cuerpo.hitl_id as string, reviewer: (reviewer as string).trim(), linea: cuerpo.linea, solo_revisar: cuerpo.solo_revisar === true })
    return NextResponse.json(r.cuerpo, { status: r.status })
  } catch (e) {
    return NextResponse.json({ error: 'oficina_error', detalle: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
