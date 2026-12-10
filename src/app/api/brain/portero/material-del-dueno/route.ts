/**
 * GET /api/brain/portero/material-del-dueno?client_id=&numero=&limite= · el material GRABADO del dueño, por el portero (encargo 19 Fase B).
 * Índice numerado de los clips y entrega por número: el original ENTERO (dirección firmada de 1 hora) con sus derivados — los vigentes
 * con su texto completo y los retirados declarados con su motivo. Cliente sin material: lista vacía y lo dice. US$ 0, sin modelo.
 * Puerta hermana de `GET /api/brain/portero/videos`. Llave interna (`x-api-key`).
 */
import { NextResponse } from 'next/server'
import { checkInternalKey } from '@/lib/internal-auth'
import { consultaDelEntorno } from '@/lib/cerebro/portero/entorno'
import { listarMaterialDelDueno } from '@/lib/cerebro/portero/material-del-dueno-lectura'
import { firmarVideoDelEntorno } from '@/lib/portero-alimenta/videos-del-cerebro'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'
export const runtime = 'nodejs'
export const maxDuration = 30

export async function GET(request: Request) {
  const auth = checkInternalKey(request)
  if (!auth.ok) return NextResponse.json({ error: 'unauthorized', code: 'E-AUTH-001', detail: auth.reason }, { status: 401 })
  const u = new URL(request.url).searchParams
  const r = await listarMaterialDelDueno(consultaDelEntorno(), {
    cliente: u.get('client_id') ?? '',
    numero: u.get('numero') ? Number(u.get('numero')) : null,
    limite: u.get('limite') ? Number(u.get('limite')) : undefined,
  }, firmarVideoDelEntorno())
  return NextResponse.json(r, { status: r.ok ? 200 : r.error === 'entrada_invalida' ? 400 : 502 })
}
