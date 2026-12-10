/**
 * POST /api/brain/alimentar/derivado-de-clip · el estudio entrega lo DERIVADO de un clip del dueño (transcripción con tiempos ·
 * descripción de lo que se ve) como registro HIJO, nunca encima del original (encargo 19 Fase B · puerta aprobada por Emilio 01-dic).
 * Exige la huella del original (una huella que no coincide se rechaza con 409), quién lo sacó y la firma de corrida con `dry_run: false`.
 * Llave interna (`x-api-key: INTERNAL_API_KEY`). Detrás de `PORTERO_DUENO`, como TODA la puerta del material del dueño (nota 5 de CC5 01-dic:
 * un solo interruptor apaga el sistema entero del material, registro y derivados). US$ 0: sin modelo.
 */
import { NextResponse } from 'next/server'
import { checkInternalKey } from '@/lib/internal-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { rutaDerivadoDeClip, type Db } from '@/lib/portero-alimenta/derivados-de-clip'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const activo = () => String(process.env.PORTERO_DUENO ?? '').trim().toLowerCase() === 'on'

export async function POST(request: Request) {
  const auth = checkInternalKey(request)
  if (!auth.ok) return NextResponse.json({ error: 'unauthorized', code: 'E-AUTH-001', detail: auth.reason }, { status: 401 })
  if (!activo()) return NextResponse.json({ apagado: true, detalle: 'PORTERO_DUENO está apagado: la puerta de derivados no registra nada', modelos_llamados: 0 }, { status: 200 })
  let cuerpo: unknown
  try { cuerpo = await request.json() } catch { return NextResponse.json({ error: 'invalid_json', code: 'E-INPUT-PARSE' }, { status: 400 }) }
  try {
    const r = await rutaDerivadoDeClip(getSupabaseAdmin() as unknown as Db, cuerpo)
    return NextResponse.json(r.body, { status: r.status })
  } catch (e) {
    return NextResponse.json({ error: 'derivado_error', detalle: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
