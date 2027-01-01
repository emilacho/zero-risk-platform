/**
 * 23-dic · SPRINT DE CONEXIÓN (Lenovo 12:03Z) · CC5 (e) · M11 tenía la decisión de la vista previa (`decidirVistaPrevia`) sin NADIE que la llamara, y el estado `cotizado`
 * cerraba el encargo sin que el dueño se enterara. Ahora: (1) `POST /api/oficina/cambios/vista-previa` aplica o descarta; (2) el cotizado avisa en el hilo de la pieza
 * (#oficina-creativa, por el adaptador de Slack de verdad), nunca en #alertas. US$ 0, sin red (Slack y la base son de mentira). Sin pantalla.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'
import { pedirCambios } from '../cambios'
import { recibirResultado } from '../orquestador'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { avisoDeLaCotizacion, conCambiosPorDentro, PREFIJO_DE_LA_VISTA_PREVIA } from '../video/cambio'
import { DbFalsa } from './dbfalsa'
import { CLIENTE, PARTE } from './memoria'

const mocks = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => mocks.db }))

const HITL = '22222222-2222-4222-8222-222222222222'
const PREVIA = '55555555-5555-4555-8555-555555555555'
const ENC = '33333333-3333-4333-8333-333333333333'
const previo = process.env.INTERNAL_API_KEY
beforeEach(() => { process.env.INTERNAL_API_KEY = 'k-int' })
afterEach(() => { if (previo === undefined) delete process.env.INTERNAL_API_KEY; else process.env.INTERNAL_API_KEY = previo })
const peticion = (cuerpo: unknown, llave: string | null = 'k-int') =>
  new Request('https://t.test/api/oficina/cambios/vista-previa', { method: 'POST', headers: { 'content-type': 'application/json', ...(llave ? { 'x-api-key': llave } : {}) }, body: JSON.stringify(cuerpo) })
const banco = () => new DbFalsa()
  .semilla('hitl_queue', [
    { id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, title: 'Pieza de hoy', metadata: { parte_id: PARTE } },
    { id: PREVIA, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, title: `${PREFIJO_DE_LA_VISTA_PREVIA}Pieza nueva`, metadata: { parte_id: PARTE, vista_previa: { de_hitl: HITL, de_encargo: ENC } } },
  ])
  .semilla('oficina_encargos', [{ id: 'e-previa', hitl_queue_id: PREVIA, sala_ref: { _journey_id: 'j1', rearmado: { desde_encargo: ENC, cambio: true, ronda: 1 } } }])
const fila = (db: DbFalsa, id: string) => db.tablas['hitl_queue'].find((h) => h.id === id)!

describe('CC5 · conexión (e) · 1 · la dirección que aplica o descarta la vista previa', () => {
  it('🔴 Aplicar por la ruta: la pieza de hoy pasa a `edited` y la vista previa queda vigente, sin el prefijo', async () => {
    const { POST } = await import('@/app/api/oficina/cambios/vista-previa/route')
    const db = banco(); mocks.db = db
    const r = await POST(peticion({ hitl_id: PREVIA, accion: 'aplicar' }))
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ accion: 'aplicado', la_pieza_de_hoy: HITL, pieza_vigente: PREVIA })
    expect(fila(db, HITL)).toMatchObject({ status: 'edited', reviewer: 'emilio' })
    expect(fila(db, PREVIA)).toMatchObject({ status: 'pending', title: 'Pieza nueva' })
    // doble clic: la segunda ya no es una vista previa
    expect((await POST(peticion({ hitl_id: PREVIA, accion: 'aplicar' }))).status).toBe(409)
  })
  it('🔴 Descartar por la ruta: la vista previa se cierra, su encargo queda `descartada` y la de hoy sigue pendiente', async () => {
    const { POST } = await import('@/app/api/oficina/cambios/vista-previa/route')
    const db = banco(); mocks.db = db
    const r = await POST(peticion({ hitl_id: PREVIA, accion: 'descartar', reviewer: 'emilio' }))
    expect(r.status).toBe(200)
    expect(fila(db, PREVIA)).toMatchObject({ status: 'rejected' })
    expect(fila(db, HITL)).toMatchObject({ status: 'pending' })
    expect(db.tablas['oficina_encargos'][0].sala_ref).toMatchObject({ rearmado: { descartada: true } })
  })
  it('🔴 una pieza de siempre (sin vista previa): 409 y nada cambia', async () => {
    const { POST } = await import('@/app/api/oficina/cambios/vista-previa/route')
    const db = banco(); mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, accion: 'aplicar' }))
    expect(r.status).toBe(409)
    expect(fila(db, HITL)).toMatchObject({ status: 'pending' })
  })
  it.each([
    ['sin llave', { hitl_id: PREVIA, accion: 'aplicar' }, null, 401],
    ['llave equivocada', { hitl_id: PREVIA, accion: 'aplicar' }, 'otra', 401],
    ['hitl_id que no es uuid', { hitl_id: 'x', accion: 'aplicar' }, 'k-int', 400],
    ['acción desconocida', { hitl_id: PREVIA, accion: 'aprobar' }, 'k-int', 400],
    // 🟡 s15 de CC6 · otras acciones que no son las dos: ninguna aplica
    ['acción «borrar»', { hitl_id: PREVIA, accion: 'borrar' }, 'k-int', 400],
    ['acción con mayúscula', { hitl_id: PREVIA, accion: 'Aplicar' }, 'k-int', 400],
    ['acción con espacio', { hitl_id: PREVIA, accion: 'aplicar ' }, 'k-int', 400],
    ['acción vacía', { hitl_id: PREVIA, accion: '' }, 'k-int', 400],
    ['sin acción', { hitl_id: PREVIA }, 'k-int', 400],
    ['reviewer vacío', { hitl_id: PREVIA, accion: 'aplicar', reviewer: ' ' }, 'k-int', 400],
  ])('%s → %s antes de tocar la base', async (_n, cuerpo, llave, status) => {
    const { POST } = await import('@/app/api/oficina/cambios/vista-previa/route')
    const db = banco(); mocks.db = db
    expect((await POST(peticion(cuerpo, llave))).status).toBe(status)
    expect(fila(db, HITL).status).toBe('pending'); expect(fila(db, PREVIA).status).toBe('pending')
  })
})

describe('CC5 · conexión (e) · 1b · la función sola tampoco aplica con una acción desconocida (🟡 s15 de CC6)', () => {
  it.each(['borrar', 'aprobar', 'Aplicar', 'aplicar ', '', undefined, 1])('«%s» → 400 y la bandeja sin tocar (ni se lee)', async (accion) => {
    const { decidirVistaPrevia } = await import('../cambio-por-dentro')
    const db = banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: accion as never, reviewer: 'emilio' })
    expect(r.status).toBe(400)
    expect(fila(db, HITL).status).toBe('pending'); expect(fila(db, PREVIA).status).toBe('pending')
    expect(fila(db, PREVIA).title).toBe(`${PREFIJO_DE_LA_VISTA_PREVIA}Pieza nueva`)
  })
  it('🔴 la acción se mira ANTES de leer la bandeja: con un id que no existe y una acción mala, 400 (no 404) (nota s19 de CC6)', async () => {
    const { decidirVistaPrevia } = await import('../cambio-por-dentro')
    const r = await decidirVistaPrevia(banco() as never, { hitl_id: '99999999-9999-4999-8999-999999999999', accion: 'borrar' as never, reviewer: 'emilio' })
    expect(r.status).toBe(400)
  })
})

describe('CC5 · conexión (e) · 2 · el cotizado avisa al dueño en el hilo de la pieza', () => {
  const ENCENDIDA = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
  const LINEA = { version: 1, relacion: '9:16', resolucion: '720p', clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }], textos: [], cierre: null, subtitulos: null }
  const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
  const mundo = (pl = ENCENDIDA) => new DbFalsa()
    .semilla('clients', [{ id: CLIENTE, name: 'C', config: {} }])
    .semilla('client_brand_books', [{ client_id: CLIENTE, version: 1, voice_description: 'Tutea siempre', forbidden_words: [] }])
    .semilla('oficina_config', [{ id: 1, estado: 'encendida', familias_activas: ['video_mesa'], clientes_ensayo: [] }])
    .semilla('oficina_tipos_de_grupo', [{ tipo: 'video', familia: pl.familia, clase: pl.clase ?? null, pasos: pl.pasos, indicaciones: pl.indicaciones, limites: pl.limites, activo: true }])
    .semilla('hitl_queue', [{ id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } }])
    .semilla('oficina_encargos', [{ id: ENC, hitl_queue_id: HITL, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: pl.familia, version_encargo: 1, estado: 'cerrado', gasto_usd: 2, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1' },
      estado_del_motor: { ultimo: 20, pasos_ejecutados: 21, gasto_usd: 2, vueltas: {}, fichas: [], artefactos: { encargo: art({ brief: { texto: 'reel del encocado', red: 'instagram', formato: 'reel' } }), video: art({ compuesto: { compuesto: true, linea: LINEA } }) } } }])
  /** el adaptador de Slack DE VERDAD con un fetch de mentira: guarda cada mensaje (canal, hilo, texto) */
  function slack() {
    const mensajes: Array<{ channel: string; text: string; thread_ts?: string }> = []
    const f = (async (url: string, init?: RequestInit) => {
      if (String(url).includes('slack.com')) { const b = JSON.parse(String(init?.body)); mensajes.push(b); return new Response(JSON.stringify({ ok: true, ts: `ts-${mensajes.length}` })) }
      return new Response('{}', { status: 404 })
    }) as typeof fetch
    return { f, mensajes }
  }
  async function cotizar(propuesta: Record<string, unknown>) {
    const db = mundo(); const s = slack()
    const P = crearPuertos(db as never, { baseUrl: 'https://app.test', internalKey: 'k', slackToken: 'xoxb-falso', slackCanalAlertas: 'C-ALERTAS', slackCanalHilo: 'C-OFICINA' } as never, s.f)
    const r = await pedirCambios(db as never, P, { hitl_id: HITL, comentario: 'El plato primero', laminas: [], reviewer: 'emilio' })
    const t = r.cuerpo.turno as { n: number }
    const sal = await recibirResultado(P, String(r.cuerpo.encargo_id), t.n, { texto: JSON.stringify(propuesta), costo_usd: 0.19 } as never)
    return { sal, mensajes: s.mensajes, db, id: String(r.cuerpo.encargo_id) }
  }

  it('🔴 encargo: el dueño ve en el hilo de la pieza qué propone el editor, para qué, el tope y que nada se gasta sin él; nada a #alertas', async () => {
    const c = await cotizar({ camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } })
    expect(c.sal.cuerpo).toMatchObject({ estado: 'cotizado' })
    expect(c.mensajes.some((m) => m.channel === 'C-ALERTAS')).toBe(false)
    const aviso = c.mensajes.find((m) => m.text.startsWith('💬'))!
    expect(aviso.channel).toBe('C-OFICINA')
    expect(aviso.thread_ts).toBeTruthy() // en el hilo del encargo (su raíz la abre el adaptador)
    expect(c.db.tablas['oficina_encargos'].find((e) => e.id === c.id)?.slack_ts).toBe(aviso.thread_ts)
    expect(aviso.text).toContain('Tu cambio «El plato primero» no se puede hacer con lo que ya está pagado')
    expect(aviso.text).toContain('grabar o generar algo que no existe: el chef sirviendo (para el plato primero)')
    expect(aviso.text).toContain('Lo que haría: falta la toma del chef.')
    expect(aviso.text).toContain(`Tope de gasto: US$ ${Number(ENCENDIDA.limites.tope_encargo_usd).toFixed(2)}`)
    expect(aviso.text).toContain('no se gasta nada hasta que lo decidas')
  })
  it('🔴 mesa: el aviso dice que vuelve a la mesa y por qué', async () => {
    const c = await cotizar({ camino: 'mesa', que_hace: ['otra historia'], motivo: 'el dueño pide otra idea' })
    expect(c.mensajes.find((m) => m.text.startsWith('💬'))?.text).toContain('volver a la mesa creativa: el dueño pide otra idea')
  })
  it('🔴 control · un cambio que se aplica por montaje (US$ 0) no manda el aviso de cotización', async () => {
    const c = await cotizar({ camino: 'montaje', que_hace: ['corto el primer clip'], linea: { clips: [{ n: 1, cortar_a_s: 3 }], textos: [] } })
    expect(c.sal.cuerpo).not.toMatchObject({ estado: 'cotizado' })
    expect(c.mensajes.some((m) => m.text.startsWith('💬'))).toBe(false)
  })
  it('🔴 la función sola: sin cotización legible no inventa nada', () => {
    expect(avisoDeLaCotizacion(undefined)).toBeNull()
    expect(avisoDeLaCotizacion({ camino: 'montaje' })).toBeNull()
    expect(avisoDeLaCotizacion({ camino: 'mesa', pedido: 'x', tope_usd: 1.5, que_hace: [] })).toBe('💬 Tu cambio «x» no se puede hacer con lo que ya está pagado. El editor propone volver a la mesa creativa: (sin motivo).\nTope de gasto: US$ 1.50. La pieza de hoy sigue pendiente en la bandeja y no se gasta nada hasta que lo decidas.\nCon «Dale», la mesa lo rehace con tu pedido; con «No», la pieza queda como está.')
  })
})
