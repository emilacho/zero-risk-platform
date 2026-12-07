/**
 * 30-nov · Sprint 3 · M11a (CC4) · POST /api/oficina/rearmar: llave, validación antes de tocar la base, y las guardas de `rearmar` (pieza pendiente, encargo cerrado,
 * línea guardada, línea válida). La versión nueva por el camino entero se prueba en `t5-tramo-3-componiendo.test.ts`. US$ 0, sin red.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DbFalsa } from './dbfalsa'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'

const mocks = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => mocks.db }))

const HITL = '22222222-2222-4222-8222-222222222222'
const LINEA = { version: 1, relacion: '9:16', resolucion: '720p', clips: [{ n: 1, url: 'https://almacen.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://almacen.test/2.mp4', cortar_a_s: 4 }], textos: [{ desde: 0, hasta: 3, texto: 'Pan del día' }], cierre: null, subtitulos: null }
const previo = process.env.INTERNAL_API_KEY
const peticion = (cuerpo: unknown, llave: string | null = 'k-int') =>
  new Request('https://t.test/api/oficina/rearmar', { method: 'POST', headers: { 'content-type': 'application/json', ...(llave ? { 'x-api-key': llave } : {}) }, body: JSON.stringify(cuerpo) })
const pieza = (estado_del_motor: unknown, o: Record<string, unknown> = {}) => new DbFalsa()
  .semilla('hitl_queue', [{ id: HITL, status: 'pending', type: TIPO_PIEZA_DE_OFICINA_BANDEJA, client_id: 'c1' }])
  .semilla('oficina_encargos', [{ id: 'e1', hitl_queue_id: HITL, client_id: 'c1', parte_id: 'p1', brief_id: 'b1', tipo_de_grupo: 'video', familia: 'video_mesa', version_encargo: 1, estado: 'cerrado', dry_run: false, estado_del_motor, ...o }])
const conLinea = { ultimo: 5, pasos_ejecutados: 6, gasto_usd: 2, vueltas: {}, fichas: [], artefactos: { video: { version: 1, version_consumida: 0, datos: { compuesto: { compuesto: true, linea: LINEA } } } } }

// la ruta arrastra todo el motor de video: la primera carga en frío pasa de los 10 s por prueba con la máquina cargada (2-dic); se carga una vez aquí
beforeAll(async () => { await import('@/app/api/oficina/rearmar/route') }, 60_000)
beforeEach(() => { process.env.INTERNAL_API_KEY = 'k-int' })
afterEach(() => { if (previo === undefined) delete process.env.INTERNAL_API_KEY; else process.env.INTERNAL_API_KEY = previo })

describe('POST /api/oficina/rearmar', () => {
  it('sin llave interna → 401; llave equivocada → 401', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    mocks.db = new DbFalsa()
    expect((await POST(peticion({ hitl_id: HITL, linea: LINEA }, null))).status).toBe(401)
    expect((await POST(peticion({ hitl_id: HITL, linea: LINEA }, 'otra'))).status).toBe(401)
  })
  it.each([
    ['hitl_id que no es uuid', { hitl_id: 'x', linea: LINEA }],
    ['sin línea', { hitl_id: HITL }],
    ['línea que no es un objeto', { hitl_id: HITL, linea: [] }],
    ['reviewer vacío', { hitl_id: HITL, linea: LINEA, reviewer: ' ' }],
    ['solo_revisar que no es booleano', { hitl_id: HITL, linea: LINEA, solo_revisar: 'si' }],
  ])('%s → 400 antes de tocar la base', async (_n, cuerpo) => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    mocks.db = new DbFalsa()
    const r = await POST(peticion(cuerpo))
    expect(r.status).toBe(400); expect((await r.json()).error).toBe('entrada_invalida')
  })
  it('una pieza inexistente → 404', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    mocks.db = new DbFalsa().semilla('hitl_queue', [])
    expect((await POST(peticion({ hitl_id: HITL, linea: LINEA }))).status).toBe(404)
  })
  it('🔴 un encargo que no está cerrado, o un ensayo → 409 y no abre nada', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    for (const [o, error] of [[{ estado: 'en_paso' }, 'encargo_no_cerrado'], [{ dry_run: true }, 'es_un_ensayo']] as const) {
      const db = pieza(conLinea, o); mocks.db = db
      const r = await POST(peticion({ hitl_id: HITL, linea: LINEA }))
      expect(r.status).toBe(409); expect((await r.json()).error).toBe(error)
      expect(db.tablas['oficina_encargos']).toHaveLength(1)
    }
  })
  it('🔴 una pieza que no guardó su línea (de antes de M11, o sin componer) → 409', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    mocks.db = pieza({ ...conLinea, artefactos: { video: { version: 1, version_consumida: 0, datos: { compuesto: { compuesto: false, motivo: 'x' } } } } })
    const r = await POST(peticion({ hitl_id: HITL, linea: LINEA }))
    expect(r.status).toBe(409); expect((await r.json()).error).toBe('la_pieza_no_guardo_su_linea')
  })
  it('🔴 una línea que pide filmar (un clip más largo y un plano nuevo) → 422 con las dos razones y no abre nada', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    const db = pieza(conLinea); mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, linea: { ...LINEA, clips: [{ n: 1, cortar_a_s: 5 }, { n: 7, cortar_a_s: 2 }] } }))
    expect(r.status).toBe(422)
    const j = await r.json()
    expect(j.error).toBe('linea_no_valida')
    expect(j.errores).toEqual([expect.stringMatching(/plano 1 pide 5 s y su clip pagado da 4 s/), expect.stringMatching(/clip 2 no es uno de los ya filmados/)])
    expect(db.tablas['oficina_encargos']).toHaveLength(1)
  })
  it('solo_revisar con una línea válida: 200, US$ 0, sus segundos y sin abrir nada', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    const db = pieza(conLinea); mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, solo_revisar: true, linea: { ...LINEA, clips: [LINEA.clips[1], { ...LINEA.clips[0], cortar_a_s: 2.5 }] } }))
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ accion: 'revisado', puede: true, segundos: 6.5, cambian_los_clips: true, costo_usd: 0 })
    expect(db.tablas['oficina_encargos']).toHaveLength(1)
  })
})

// ───── 🟡 de CC5 (30-nov · r3, r4, r8): las guardas de la bandeja y de la versión, cada una con su prueba
describe('POST /api/oficina/rearmar · lo que nunca se rearma (🟡 CC5)', () => {
  const hermano = (o: Record<string, unknown>) => ({ id: 'e2', hitl_queue_id: null, client_id: 'c1', parte_id: 'p1', brief_id: 'b1', tipo_de_grupo: 'video', familia: 'video_mesa', estado: 'cerrado', estado_del_motor: conLinea, ...o })
  it.each([['approved'], ['rejected']])('🔴 (r4) una pieza ya decidida (%s) → 409 `ya_decidida` y no abre nada', async (status) => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    const db = pieza(conLinea); db.tablas['hitl_queue'][0].status = status; mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, linea: LINEA }))
    expect(r.status).toBe(409); expect(await r.json()).toMatchObject({ error: 'ya_decidida', estado: status })
    expect(db.tablas['oficina_encargos']).toHaveLength(1)
  })
  it('🔴 (r8) otra cosa de la bandeja (no una pieza de la oficina) → 409 y no abre nada', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    const db = pieza(conLinea); db.tablas['hitl_queue'][0].type = 'otra_cosa'; mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, linea: LINEA }))
    expect(r.status).toBe(409); expect(await r.json()).toMatchObject({ error: 'no_es_una_pieza_de_la_oficina', tipo: 'otra_cosa' })
    expect(db.tablas['oficina_encargos']).toHaveLength(1)
  })
  it('🔴 (r3) ya hay una versión MÁS NUEVA de la pieza → 409 `ya_hay_una_version_mas_nueva` y no abre nada', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    const db = pieza(conLinea); db.tablas['oficina_encargos'].push(hermano({ version_encargo: 2, dry_run: false })); mocks.db = db
    const r = await POST(peticion({ hitl_id: HITL, linea: LINEA }))
    expect(r.status).toBe(409); expect(await r.json()).toMatchObject({ error: 'ya_hay_una_version_mas_nueva', version: 2, encargo_id: 'e2' })
    expect(db.tablas['oficina_encargos']).toHaveLength(2)
  })
  it('(r3) un ENSAYO más nuevo, o una versión igual o anterior, NO bloquea', async () => {
    const { POST } = await import('@/app/api/oficina/rearmar/route')
    for (const o of [{ version_encargo: 3, dry_run: true }, { version_encargo: 1, dry_run: false, id: 'e0' }]) {
      const db = pieza(conLinea); db.tablas['oficina_encargos'].push(hermano(o)); mocks.db = db
      const r = await POST(peticion({ hitl_id: HITL, linea: LINEA, solo_revisar: true }))
      expect(r.status, JSON.stringify(o)).toBe(200)
      expect((await r.json()).accion).toBe('revisado')
    }
  })
})
