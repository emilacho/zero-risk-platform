/**
 * ENCARGO 18 · Parte 1 (30-nov · firma de Emilio) · informes FRESCOS · US$ 0, sin red (base falsa).
 *  · cada informe NACE con vencimiento (mercado/competencia 7 días; los demás 30) y guarda su BASE (fichas leídas + fecha) en el provenance;
 *  · un informe VENCIDO nunca se entrega como vigente: viaja al adjunto MARCADO con su rótulo (todas las oficinas y flujos lo ven sin cambiarlos);
 *  · el refresco decide QUÉ refrescar (semanal: mercado+competencia; al_vencer: vencido o base cambiada) y su puerta GET es solo lectura.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { crearBaseFalsa } from '../src/lib/portero-alimenta/__tests__/base-falsa'
import { PLAZO_DE_VIGENCIA_DIAS, PLAZO_DE_VIGENCIA_POR_OMISION_DIAS, rutaInforme, vigenteHastaDelInforme } from '../src/lib/portero-alimenta/informes'
import { adjuntoDelCliente, ROTULO_DE_VENCIDO } from '../src/lib/portero-alimenta/contexto-del-cliente'
import { sobreDelRefresco, TIPOS_AL_VENCER, TIPOS_SEMANALES, tiposARefrescar } from '../src/lib/planeacion/refresco-de-informes'

type Fila = Record<string, unknown>
const C = '11111111-1111-4111-8111-111111111111'
const CITA1 = 'c1111111-1111-4111-8111-111111111111'
const CITA2 = 'c2222222-2222-4222-8222-222222222222'
const AHORA = new Date('2026-12-01T08:00:00Z')
const ficha = (id: string, o: Fila = {}): Fila => ({ id, client_id: C, clase: 'precio', atributo: null, titulo: 't', que_es: 'q', contenido: `contenido ${id}`, observado_en: '2026-11-10T10:00:00Z', fecha_fuente: '2026-11-09', creado_en: '2026-11-10T10:00:00Z', vigente_hasta: null, retirada_en: null, descartada: false, sede: null, provenance_tag: null, ...o })
const informeFila = (id: string, tipo: string, corte: string, o: Fila = {}) => ficha(id, { clase: 'informe_de_analisis', atributo: `informe:${tipo}`, contenido: `informe ${tipo} ${id}`, fecha_fuente: corte, creado_en: corte, origen: 'tercero', provenance_tag: { datos: { tipo, mesa: 'mesa-de-analisis', agente: 'x', citas: [CITA1] } }, ...o })
const mundo = (fichas: Fila[]) => crearBaseFalsa({ clients: [{ id: C, name: 'Cliente Zeta', industry: 'cafetería', market: 'Cuenca', country: 'Ecuador', status: 'active' }], cerebro_fichas: fichas, cerebro_ingresos: [], cerebro_consultas: [] })

describe('1 · el informe nace con VENCIMIENTO según su tipo (encargo: mercado/competencia 7 días; los demás 30 o al cambiar la base)', () => {
  it('🔴 la regla: 7 días para mercado y competencia, 30 para el resto, contados desde el CORTE', () => {
    expect(PLAZO_DE_VIGENCIA_DIAS).toEqual({ mercado: 7, competencia: 7 })
    expect(PLAZO_DE_VIGENCIA_POR_OMISION_DIAS).toBe(30)
    expect(vigenteHastaDelInforme('competencia', '2026-11-24T00:00:00Z')).toBe('2026-12-01T00:00:00.000Z')
    expect(vigenteHastaDelInforme('mercado', '2026-11-24T00:00:00Z')).toBe('2026-12-01T00:00:00.000Z')
    expect(vigenteHastaDelInforme('voz_del_publico', '2026-11-01T00:00:00Z')).toBe('2026-12-01T00:00:00.000Z')
    expect(vigenteHastaDelInforme('retencion', '2026-11-01T00:00:00Z')).toBe('2026-12-01T00:00:00.000Z')
  })
  it('🔴 la puerta guarda `vigente_hasta` en la fila y la BASE (ficha + clase + fecha) con el vencimiento en el provenance', async () => {
    const m = mundo([ficha(CITA1), ficha(CITA2, { fecha_fuente: null })])
    let k = 0
    const deps = { db: m.db as never, activo: true, ahora: AHORA, nuevoId: () => `00000000-0000-4000-8000-${String(++k).padStart(12, '0')}` }
    const r = await rutaInforme(deps, { client_id: C, tipo: 'competencia', texto: 'Los competidores bajaron precios del almuerzo y publican más reels que nosotros toda esta semana.', citas: [CITA1, CITA2], fecha_de_corte: '2026-11-30T00:00:00Z', pedido_por: { oficina: 'mesa-de-analisis', agente: 'x' }, dry_run: false, workflow_id: 'wf', workflow_execution_id: 'ex' })
    expect(r.status, JSON.stringify(r.body)).toBe(200)
    const f = m.tablas.cerebro_fichas.find((x) => x.clase === 'informe_de_analisis')!
    expect(f.vigente_hasta).toBe('2026-12-07T00:00:00.000Z')
    const datos = (f.provenance_tag as { datos: Record<string, unknown> }).datos
    expect(datos.vigente_hasta).toBe('2026-12-07T00:00:00.000Z')
    expect(datos.base).toEqual([
      { ficha_id: CITA1, clase: 'precio', fecha: '2026-11-09' },
      { ficha_id: CITA2, clase: 'precio', fecha: '2026-11-10T10:00:00Z' },
    ])
  })
  it('en ensayo (dry_run) el plan ya muestra el vencimiento que tendría', async () => {
    const m = mundo([ficha(CITA1)])
    const deps = { db: m.db as never, activo: true, ahora: AHORA, nuevoId: () => 'nunca' }
    const r = await rutaInforme(deps, { client_id: C, tipo: 'mercado', texto: 'El mercado de la zona pide más opciones de almuerzo ejecutivo según lo observado en la semana.', citas: [CITA1], fecha_de_corte: '2026-11-30T00:00:00Z', pedido_por: { oficina: 'mesa-de-analisis', agente: 'x' }, dry_run: true, workflow_id: 'wf', workflow_execution_id: 'ex' })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ ok: true, dry_run: true, vigente_hasta: '2026-12-07T00:00:00.000Z' })
    expect(m.tablas.cerebro_fichas.find((x) => x.clase === 'informe_de_analisis')).toBeUndefined()
  })
})

describe('2 · el adjunto NUNCA entrega un vencido como vigente: lo marca con el rótulo (así lo ven TODOS los consumidores sin tocarlos)', () => {
  it('🔴 informe con `vigente_hasta` pasado: `vencido: true` y el texto arranca con el rótulo; uno vigente va limpio', async () => {
    const m = mundo([
      informeFila('iv', 'competencia', '2026-11-10T00:00:00Z', { vigente_hasta: '2026-11-17T00:00:00.000Z' }),
      informeFila('ok', 'voz_del_publico', '2026-11-20T00:00:00Z', { vigente_hasta: '2026-12-20T00:00:00.000Z' }),
    ])
    const a = await adjuntoDelCliente(m.db as never, C, AHORA)
    const comp = a.informes.find((i) => i.tipo === 'competencia')!
    expect(comp).toMatchObject({ vencido: true, vigente_hasta: '2026-11-17T00:00:00.000Z' })
    expect(comp.texto.startsWith(ROTULO_DE_VENCIDO('2026-11-17T00:00:00.000Z'))).toBe(true)
    expect(comp.texto).toContain('informe competencia iv')
    const voz = a.informes.find((i) => i.tipo === 'voz_del_publico')!
    expect(voz).toMatchObject({ vencido: false, vigente_hasta: '2026-12-20T00:00:00.000Z' })
    expect(voz.texto).not.toContain('VENCIDO')
  })
  it('el rótulo dice desde cuándo y manda pedir el refresco; un informe histórico sin `vigente_hasta` (de antes del encargo) va sin rótulo', async () => {
    expect(ROTULO_DE_VENCIDO('2026-11-17T00:00:00.000Z')).toBe('[INFORME VENCIDO desde 2026-11-17 · NO es vigente: úsalo solo diciéndolo y pide el refresco]')
    const a = await adjuntoDelCliente(mundo([informeFila('h', 'retencion', '2026-09-01T00:00:00Z', { vigente_hasta: null })]).db as never, C, AHORA)
    expect(a.informes[0]).toMatchObject({ tipo: 'retencion', vencido: false, vigente_hasta: null })
  })
  it('🔴 vencido NO es retirado: sigue siendo el único de su tipo en el adjunto (retirada_en sí lo saca)', async () => {
    const a = await adjuntoDelCliente(mundo([
      informeFila('iv', 'competencia', '2026-11-10T00:00:00Z', { vigente_hasta: '2026-11-17T00:00:00.000Z' }),
      informeFila('ret', 'competencia', '2026-10-01T00:00:00Z', { retirada_en: '2026-11-10T00:00:00Z' }),
    ]).db as never, C, AHORA)
    expect(a.informes).toHaveLength(1)
    expect(a.informes[0].vencido).toBe(true)
  })
  it('🔴 el retirado no vuelve NI siendo el más nuevo de su tipo (CC6 c5): queda el vigente anterior; si era el único, no hay informe', async () => {
    // la consulta misma excluye retirados (`is retirada_en null`): si no lo hiciera, el retirado MÁS NUEVO le ganaría el puesto al vigente
    const a = await adjuntoDelCliente(mundo([
      informeFila('viejo-vigente', 'competencia', '2026-11-01T00:00:00Z'),
      informeFila('nuevo-retirado', 'competencia', '2026-11-20T00:00:00Z', { retirada_en: '2026-11-25T00:00:00Z' }),
    ]).db as never, C, AHORA)
    expect(a.informes).toHaveLength(1)
    expect(a.informes[0].texto).toContain('informe competencia viejo-vigente')
    const solo = await adjuntoDelCliente(mundo([informeFila('unico-retirado', 'mercado', '2026-11-20T00:00:00Z', { retirada_en: '2026-11-25T00:00:00Z' })]).db as never, C, AHORA)
    expect(solo.informes).toEqual([])
  })
})

describe('3 · qué se refresca (la decisión, pura)', () => {
  const inf = (tipo: string, o: Partial<Parameters<typeof tiposARefrescar>[1][number]> = {}) => ({ tipo, vencido: false, vigente_hasta: '2026-12-20T00:00:00.000Z', fecha_de_corte: '2026-11-20T00:00:00Z', hay_material_nuevo_desde_el_corte: false, fichas_nuevas_desde_el_corte: 0, ...o })
  it('🔴 semanal: mercado y competencia SIEMPRE, tengan o no informe previo', () => {
    expect(TIPOS_SEMANALES).toEqual(['mercado', 'competencia'])
    const r = tiposARefrescar('semanal', [])
    expect(r.refrescar.map((x) => x.tipo)).toEqual(['mercado', 'competencia'])
    expect(r.omitidos).toEqual([])
  })
  it('🔴 al_vencer: entra el VENCIDO y el que CAMBIÓ SU BASE; el vigente sin material nuevo y el que no tiene informe previo quedan omitidos CON motivo', () => {
    expect(TIPOS_AL_VENCER).toEqual(['voz_del_publico', 'escucha_x', 'retencion'])
    const r = tiposARefrescar('al_vencer', [
      inf('voz_del_publico', { vencido: true, vigente_hasta: '2026-11-17T00:00:00.000Z' }),
      inf('escucha_x', { hay_material_nuevo_desde_el_corte: true, fichas_nuevas_desde_el_corte: 12 }),
    ])
    expect(r.refrescar).toEqual([
      { tipo: 'voz_del_publico', motivo: 'vencido desde 2026-11-17' },
      { tipo: 'escucha_x', motivo: 'cambió su base: 12 fichas nuevas desde el corte 2026-11-20' },
    ])
    expect(r.omitidos).toEqual([{ tipo: 'retencion', motivo: 'sin informe previo: lo crea el plan (con_analisis), no el refresco' }])
    const quieto = tiposARefrescar('al_vencer', [inf('voz_del_publico'), inf('escucha_x'), inf('retencion')])
    expect(quieto.refrescar).toEqual([])
    expect(quieto.omitidos.map((x) => x.motivo)).toEqual(Array(3).fill('vigente hasta 2026-12-20 y sin material nuevo'))
  })
  it('el sobre del refresco lleva la firma del flujo, el origen y un pedido por tipo con su motivo en el objetivo', () => {
    const s = sobreDelRefresco({ clientId: C, tipos: [{ tipo: 'mercado', motivo: 'refresco semanal firmado (mercado y competencia vencen a 7 días)' }], dryRun: false, workflowId: 'wf-9', ejecucionId: '77' })
    expect(s).toMatchObject({ client_id: C, dry_run: false, workflow_id: 'wf-9', workflow_execution_id: '77', origen: 'refresco_de_informes' })
    expect(s.pedidos).toEqual([{ objetivo: 'informe de mercado (refresco: refresco semanal firmado (mercado y competencia vencen a 7 días))', orden: 1, params: { tipo: 'mercado' } }])
  })
})

// ─────────────────────────────────────────────── 4 · la puerta GET del refresco (solo lectura, US$ 0)
let base: ReturnType<typeof crearBaseFalsa>
let configs: Record<string, unknown> = {}
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => base.db }))
vi.mock('@/lib/cadena/almacen-supabase', () => ({ almacenDeSupabase: () => ({ leerConfig: async (k: string) => configs[k] }) }))
import { GET } from '../src/app/api/planeacion/mesa-de-analisis/refresco/route'

describe('4 · GET /api/planeacion/mesa-de-analisis/refresco · la puerta que decide, sin gastar', () => {
  const LLAVE = 'llave-interna-456'
  const pedir = (qs = 'criterio=al_vencer', headers: Record<string, string> = { 'x-api-key': LLAVE }) => GET(new Request(`http://x/api/planeacion/mesa-de-analisis/refresco?${qs}`, { headers }))
  beforeEach(() => {
    vi.stubEnv('INTERNAL_API_KEY', LLAVE)
    configs = { mesa_de_analisis: { encendida: true, clientes: [C] } }
    base = mundo([informeFila('iv', 'voz_del_publico', '2026-11-10T00:00:00Z', { vigente_hasta: '2026-11-17T00:00:00.000Z' })])
  })
  afterEach(() => vi.unstubAllEnvs())
  it('🔴 sin llave: 401; criterio desconocido: 400', async () => {
    expect((await pedir('criterio=al_vencer', {})).status).toBe(401)
    expect((await pedir('criterio=mensual')).status).toBe(400)
  })
  it('🔴 con la palanca encendida lista el vencido con su motivo, declara costo 0 y NO llama a ningún modelo', async () => {
    const r = await pedir()
    expect(r.status).toBe(200)
    const b = (await r.json()) as Record<string, unknown>
    expect(b).toMatchObject({ criterio: 'al_vencer', mesa_encendida: true, modelos_llamados: 0, costo_usd: 0 })
    const [cliente] = b.clientes as Array<Record<string, unknown>>
    expect(cliente.client_id).toBe(C)
    expect(cliente.refrescar).toEqual([{ tipo: 'voz_del_publico', motivo: 'vencido desde 2026-11-17' }])
    expect((cliente.omitidos as unknown[]).length).toBe(2)
  })
  it('sin palanca o sin clientes listados: lista vacía y el motivo DICHO (la palanca manda)', async () => {
    configs = {}
    const b = (await (await pedir('criterio=semanal')).json()) as Record<string, unknown>
    expect(b.clientes).toEqual([])
    expect(String(b.motivo)).toContain('sin clientes listados')
    configs = { mesa_de_analisis: { encendida: false, clientes: [C] } }
    const b2 = (await (await pedir('criterio=semanal')).json()) as Record<string, unknown>
    const [cl] = b2.clientes as Array<Record<string, unknown>>
    expect(cl.refrescar).toEqual([])
    expect(String(cl.motivo)).toContain('apagada')
  })
})
