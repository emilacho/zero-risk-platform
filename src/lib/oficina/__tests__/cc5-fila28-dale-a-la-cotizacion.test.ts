/**
 * 1-ene · fila 28 (CC5) · el «Dale» / «No» a la COTIZACIÓN de un cambio por dentro. Camino real: `pedirCambios` con la llave encendida → el editor propone
 * rehacer lo pagado → el encargo cierra `cotizado` → `POST /api/oficina/cambios/cotizacion`. US$ 0, sin red (base, Slack y proveedores de mentira).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'
import { pedirCambios } from '../cambios'
import { decidirCotizacion } from '../cotizacion-del-cambio'
import { recibirResultado } from '../orquestador'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { conCambiosPorDentro, PASO_INTERPRETAR_CAMBIO } from '../video/cambio'
import { DbFalsa } from './dbfalsa'
import { CLIENTE, PARTE, PARTE_REAL } from './memoria'
import { DIRECTORIO } from './mesa-memoria'

const mocks = vi.hoisted(() => ({ db: null as unknown, fetch: null as unknown }))
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => mocks.db }))

const HITL = '22222222-2222-4222-8222-222222222222'
const ENC = '33333333-3333-4333-8333-333333333333'
const previo = process.env.INTERNAL_API_KEY
beforeEach(() => { process.env.INTERNAL_API_KEY = 'k-int' })
afterEach(() => { if (previo === undefined) delete process.env.INTERNAL_API_KEY; else process.env.INTERNAL_API_KEY = previo })

const ENCENDIDA = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
const LINEA = { version: 1, relacion: '9:16', resolucion: '720p', clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }], textos: [], cierre: null, subtitulos: null }
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const mundo = () => new DbFalsa()
  .semilla('clients', [{ id: CLIENTE, name: 'C', config: {} }])
  .semilla('client_brand_books', [{ client_id: CLIENTE, version: 1, voice_description: 'Tutea siempre', forbidden_words: [] }])
  // la parte de verdad (con BRF-0003): la mesa la lee al abrir la versión de cambios
  .semilla('client_social_images', [])
  .semilla('client_historical_outputs', [{ id: PARTE, client_id: CLIENTE, output_type: 'campaign_brief_pack', content: PARTE_REAL }])
  .semilla('oficina_directorio', DIRECTORIO as never)
  .semilla('oficina_mesa_aportes', [])
  .semilla('oficina_config', [{ id: 1, estado: 'encendida', familias_activas: ['video_mesa'], clientes_ensayo: [] }])
  .semilla('oficina_tipos_de_grupo', [{ tipo: 'video', familia: ENCENDIDA.familia, clase: ENCENDIDA.clase ?? null, pasos: ENCENDIDA.pasos, indicaciones: ENCENDIDA.indicaciones, limites: ENCENDIDA.limites, activo: true }])
  .semilla('hitl_queue', [{ id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } }])
  .semilla('oficina_encargos', [{ id: ENC, hitl_queue_id: HITL, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: ENCENDIDA.familia, version_encargo: 1, estado: 'cerrado', gasto_usd: 2, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1' },
    estado_del_motor: { ultimo: 20, pasos_ejecutados: 21, gasto_usd: 2, vueltas: {}, fichas: [], artefactos: { encargo: art({ brief: { texto: 'reel del encocado', red: 'instagram', formato: 'reel' } }), video: art({ compuesto: { compuesto: true, linea: LINEA } }) } } }])

/** Slack de mentira con el adaptador de verdad; cualquier otra red → 404 */
function red() {
  const mensajes: Array<{ channel: string; text: string }> = []
  const f = (async (url: string, init?: RequestInit) => {
    if (String(url).includes('slack.com')) { mensajes.push(JSON.parse(String(init?.body))); return new Response(JSON.stringify({ ok: true, ts: `ts-${mensajes.length}` })) }
    return new Response('{}', { status: 404 })
  }) as typeof fetch
  return { f, mensajes }
}
/** el brazo de video de mentira: solo COTIZA (US$ 0 reales); la mesa cotiza antes de abrir y nada en esta prueba genera video */
const puertos = (db: DbFalsa, f: typeof fetch) => {
  const P = crearPuertos(db as never, { baseUrl: 'https://app.test', internalKey: 'k', slackToken: 'xoxb-falso', slackCanalAlertas: 'C-ALERTAS', slackCanalHilo: 'C-OFICINA' } as never, f)
  return { ...P, video: { ...(P.video ?? {}), async cotizar() { return { ok: true, costo_estimado_usd: 0.5 } } } } as typeof P
}

/** la pieza pide un cambio, el editor propone rehacer lo pagado y el encargo queda `cotizado` */
async function cotizado(propuesta: Record<string, unknown> = { camino: 'mesa', que_hace: ['otra historia'], motivo: 'el dueño pide otra idea' }) {
  const db = mundo(); const n = red(); const P = puertos(db, n.f)
  const r = await pedirCambios(db as never, P, { hitl_id: HITL, comentario: 'Quiero otra historia', laminas: [], reviewer: 'emilio' })
  const t = r.cuerpo.turno as { n: number }
  const sal = await recibirResultado(P, String(r.cuerpo.encargo_id), t.n, { texto: JSON.stringify(propuesta), costo_usd: 0.19 } as never)
  expect(sal.cuerpo).toMatchObject({ estado: 'cotizado' })
  return { db, P, n, id: String(r.cuerpo.encargo_id) }
}
const encargos = (db: DbFalsa) => db.tablas['oficina_encargos']
const pieza = (db: DbFalsa) => db.tablas['hitl_queue'].find((h) => h.id === HITL)!
const decision = (db: DbFalsa, id: string) => ((encargos(db).find((e) => e.id === id)?.sala_ref as Record<string, unknown>)?.rearmado as Record<string, unknown>)?.cotizacion as Record<string, unknown> | undefined
/** la versión que abrió la mesa: nace con `cambios_del_dueno` (el camino de siempre) y sin pasar por el editor */
const deLaMesa = (db: DbFalsa) => encargos(db).filter((e) => (e.sala_ref as Record<string, unknown>)?.cambios_del_dueno || e.cambios_del_dueno)

describe('CC5 · fila 28 · 1 · «Dale» a la cotización', () => {
  it('🔴 abre la versión por la mesa con el mismo pedido, una sola vez, sin volver a pasar por el editor; la cotización queda aceptada', async () => {
    const c = await cotizado()
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r.status).toBe(200)
    expect(r.cuerpo).toMatchObject({ accion_de_la_cotizacion: 'aceptada', desde_la_cotizacion: c.id, ronda: 1 })
    expect(encargos(c.db).length).toBe(antes + 1)
    const nuevo = encargos(c.db).find((e) => e.id === r.cuerpo.encargo_id)!
    expect(nuevo).toBeTruthy()
    // por la mesa: el pedido del dueño viaja como cambios_del_dueno, y el encargo NO lleva el paso del editor sembrado (no es un cambio por dentro)
    const cd = ((nuevo.sala_ref as Record<string, unknown>)?.cambios_del_dueno ?? nuevo.cambios_del_dueno) as Record<string, unknown>
    expect(cd).toMatchObject({ comentario: 'Quiero otra historia', desde_hitl: HITL, ronda: 1 })
    expect(((nuevo.sala_ref as Record<string, unknown>)?.rearmado as Record<string, unknown> | undefined)?.cambio).not.toBe(true)
    const turnoDelEditor = (c.db.tablas['oficina_turnos'] ?? []).filter((t) => t.encargo_id === nuevo.id && t.paso === PASO_INTERPRETAR_CAMBIO)
    expect(turnoDelEditor).toHaveLength(0)
    // y el primer turno es de la mesa (control: la tabla de turnos sí se escribe)
    expect((r.cuerpo.turno as { paso: string }).paso).toMatch(/^mesa:/)
    expect((c.db.tablas['oficina_turnos'] ?? []).some((t) => t.encargo_id === nuevo.id)).toBe(true)
    // la pieza de hoy se tomó (como en «Pedir cambios» de siempre) y la cotización quedó marcada
    expect(pieza(c.db)).toMatchObject({ status: 'edited' })
    expect(decision(c.db, c.id)).toMatchObject({ decision: 'aceptada', por: 'emilio', encargo_id: nuevo.id })
  })
  it('🔴 un segundo «dale» (doble clic) no abre otra versión: 409', async () => {
    const c = await cotizado()
    await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r.status).toBe(409)
    expect(encargos(c.db).length).toBe(antes)
  })
  it('🔴 con el camino «encargo» (grabar algo que no existe) también va por la mesa con el pedido', async () => {
    const c = await cotizado({ camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } })
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r.status).toBe(200)
    expect(deLaMesa(c.db)).toHaveLength(1)
  })
})

describe('CC5 · fila 28 · 2 · «No» a la cotización', () => {
  it('🔴 no abre nada, la pieza de hoy sigue pendiente y la cotización queda rechazada; después, otro «no» o un «dale» dan 409', async () => {
    const c = await cotizado()
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'no', reviewer: 'emilio' })
    expect(r.status).toBe(200)
    expect(r.cuerpo).toMatchObject({ accion: 'rechazada', la_pieza_sigue_pendiente: HITL })
    expect(encargos(c.db).length).toBe(antes)
    expect(pieza(c.db).status).toBe('pending')
    expect(decision(c.db, c.id)).toMatchObject({ decision: 'rechazada', por: 'emilio' })
    expect((await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'no', reviewer: 'emilio' })).status).toBe(409)
    expect((await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })).status).toBe(409)
    expect(encargos(c.db).length).toBe(antes)
  })
})

describe('CC5 · fila 28 · 3 · sabotajes: cada uno falla limpio, sin abrir nada', () => {
  it('🔴 el encargo no existe → 404', async () => {
    const c = await cotizado()
    expect((await decidirCotizacion(c.db as never, c.P, { encargo_id: '99999999-9999-4999-8999-999999999999', accion: 'dale', reviewer: 'emilio' })).status).toBe(404)
  })
  it('🔴 un encargo que no está cotizado (la pieza original, cerrada) → 409 no_es_una_cotizacion', async () => {
    const c = await cotizado()
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: ENC, accion: 'dale', reviewer: 'emilio' })
    expect(r).toMatchObject({ status: 409, cuerpo: { error: 'no_es_una_cotizacion' } })
  })
  it('🔴 la cotización sin pedido → 409 cotizacion_incompleta', async () => {
    const c = await cotizado()
    const e = encargos(c.db).find((x) => x.id === c.id)!
    const sala = e.sala_ref as Record<string, unknown>
    e.sala_ref = { ...sala, rearmado: { ...(sala.rearmado as Record<string, unknown>), pedido: '  ' } }
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r).toMatchObject({ status: 409, cuerpo: { error: 'cotizacion_incompleta' } })
    expect(encargos(c.db).length).toBe(antes)
  })
  it('🔴 sin cotización legible en el motor → 409 cotizacion_incompleta', async () => {
    const c = await cotizado()
    const e = encargos(c.db).find((x) => x.id === c.id)!
    const em = e.estado_del_motor as Record<string, Record<string, unknown>>
    e.estado_del_motor = { ...em, artefactos: { ...em.artefactos, cambio: { version: 1, datos: { aplicado: 'cotizado' } } } }
    expect((await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })).cuerpo).toMatchObject({ error: 'cotizacion_incompleta' })
  })
  it('🔴 la pieza de hoy ya se aprobó (no está pendiente) → 409 y la cotización NO queda aceptada (se puede contestar «no»)', async () => {
    const c = await cotizado()
    pieza(c.db).status = 'approved'
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r.status).toBe(409)
    expect(encargos(c.db).length).toBe(antes)
    expect(decision(c.db, c.id)).toBeUndefined()
  })
  it('🔴 sin rondas libres (ya hubo 5) → 409 limite_de_rondas, sin abrir', async () => {
    const c = await cotizado()
    for (let k = 1; k <= 5; k++) encargos(c.db).push({ id: `r${k}`, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', estado: 'cerrado', gasto_usd: 1, sala_ref: { cambios_del_dueno: { ronda: k } } })
    const antes = encargos(c.db).length
    const r = await decidirCotizacion(c.db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })
    expect(r).toMatchObject({ status: 409, cuerpo: { detalle: { error: 'limite_de_rondas' } } })
    expect(encargos(c.db).length).toBe(antes)
  })
  it('🔴 la base falla al leer → 500 con el detalle', async () => {
    const c = await cotizado()
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: 'se cayó la base' } }) }) }) }) }
    expect(await decidirCotizacion(db as never, c.P, { encargo_id: c.id, accion: 'dale', reviewer: 'emilio' })).toMatchObject({ status: 500, cuerpo: { detalle: 'se cayó la base' } })
  })
  it.each(['aprobar', 'Dale', 'dale ', '', undefined, 1])('🔴 acción «%s» → 400 antes de leer la base', async (accion) => {
    const lecturas: string[] = []
    const db = { from: (t: string) => { lecturas.push(t); throw new Error('no debía leer') } }
    const r = await decidirCotizacion(db as never, {} as never, { encargo_id: ENC, accion: accion as never, reviewer: 'emilio' })
    expect(r.status).toBe(400)
    expect(lecturas).toHaveLength(0)
  })
})

describe('CC5 · fila 28 · 4 · sin el «dale» el ciclo seguía: volver a «Pedir cambios» manda otra vez al editor (por eso existe el atajo)', () => {
  it('🔴 control · con la llave encendida, pedir de nuevo el mismo cambio vuelve a sembrar el editor; con `sin_por_dentro` va a la mesa', async () => {
    const c = await cotizado()
    const otra = await pedirCambios(c.db as never, c.P, { hitl_id: HITL, comentario: 'Quiero otra historia', laminas: [], reviewer: 'emilio' })
    expect(otra.cuerpo).toMatchObject({ por_dentro: true })
    const c2 = await cotizado()
    const mesa = await pedirCambios(c2.db as never, c2.P, { hitl_id: HITL, comentario: 'Quiero otra historia', laminas: [], reviewer: 'emilio', sin_por_dentro: true })
    expect(mesa.cuerpo.por_dentro).toBeUndefined()
    expect(deLaMesa(c2.db)).toHaveLength(1)
  })
})

describe('CC5 · fila 28 · 5 · la ruta', () => {
  const peticion = (cuerpo: unknown, llave: string | null = 'k-int') =>
    new Request('https://t.test/api/oficina/cambios/cotizacion', { method: 'POST', headers: { 'content-type': 'application/json', ...(llave ? { 'x-api-key': llave } : {}) }, body: JSON.stringify(cuerpo) })
  it.each([
    ['sin llave', { encargo_id: ENC, accion: 'dale' }, null, 401],
    ['llave equivocada', { encargo_id: ENC, accion: 'dale' }, 'otra', 401],
    ['encargo_id que no es uuid', { encargo_id: 'x', accion: 'dale' }, 'k-int', 400],
    ['acción desconocida', { encargo_id: ENC, accion: 'aplicar' }, 'k-int', 400],
    ['sin acción', { encargo_id: ENC }, 'k-int', 400],
    ['reviewer vacío', { encargo_id: ENC, accion: 'no', reviewer: ' ' }, 'k-int', 400],
  ])('%s → %s sin tocar la base', async (_n, cuerpo, llave, status) => {
    const { POST } = await import('@/app/api/oficina/cambios/cotizacion/route')
    const db = mundo(); mocks.db = db
    expect((await POST(peticion(cuerpo, llave))).status).toBe(status)
    expect(pieza(db).status).toBe('pending')
  })
  it('🔴 «no» por la ruta sobre un encargo que no está cotizado → 409', async () => {
    const { POST } = await import('@/app/api/oficina/cambios/cotizacion/route')
    const db = mundo(); mocks.db = db
    const r = await POST(peticion({ encargo_id: ENC, accion: 'no' }))
    expect(r.status).toBe(409)
    expect(await r.json()).toMatchObject({ error: 'no_es_una_cotizacion' })
  })
})
