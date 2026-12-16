/**
 * Sprint 4 · CC2 · «Estudio · describir clips» · el arnés de UN clip (apagado): preparar → un turno del agente → recibir.
 */
import { describe, expect, it } from 'vitest'
import { armarDescripcion, leerDescripcion } from '../video/descripcion-de-clip'
import { FLUJO_DESCRIBIR_CLIPS, INTENTOS_POR_CLIP, pasoDeLaDescripcion, prepararDescripcion, recibirDescripcion, type ContextoDeLaDescripcion, type PuertosDeDescribir } from '../video/describir-un-clip'
import type { ClipMedido } from '../video/cuadros-del-clip'

const H = 'ab'.repeat(32), H2 = 'cd'.repeat(32)
const V = '11111111-1111-4111-8111-111111111111'
const clip = { client_id: 'cli', video_id: V, nombre: 'encebollado.mov', ruta: '/clips/encebollado.mov' }
const medido = (n: number, extra: Partial<ClipMedido> = {}): ClipMedido => ({
  duracion_s: 8, tiene_audio: true, cortes: [3], momentos: n,
  cuadros: Array.from({ length: n }, (_, i) => ({ segundo: i * 0.4, bytes: Buffer.from('x'), ancho: 512, alto: 910 })), ...extra,
})
const guardada = (huella: string, video_id = V) => JSON.stringify(armarDescripcion({
  video_id, huella_del_original: huella, duracion_s: 8, tiene_audio: true, cuadros_vistos: [0.2],
  leida: leerDescripcion({ resumen: 'r', descripcion: [{ desde: 0, hasta: 8, texto: 't' }] }),
}))
function puertos(o: Partial<PuertosDeDescribir> & { espia?: string[] } = {}): PuertosDeDescribir {
  const espia = o.espia ?? []
  return {
    huella: async () => H,
    medir: async () => { espia.push('medir'); return medido(4) },
    subirCuadros: async ({ cuadros }) => { espia.push('subir'); return { ok: true, urls: cuadros.map((_, i) => `https://x/c${i}.jpg`) } },
    ...o,
  }
}
const respuesta = (v: unknown) => '```json\n' + JSON.stringify(v) + '\n```'
const buena = { resumen: 'encebollado servido', descripcion: [{ desde: 0, hasta: 3, texto: 'plato' }, { desde: 3, hasta: 8, texto: 'mano' }], etiquetas: ['encebollado'], caras: [], calidad: [] }

async function contexto(): Promise<ContextoDeLaDescripcion> {
  const p = await prepararDescripcion(puertos(), clip)
  if (p.estado !== 'pedir') throw new Error(p.estado)
  return p.contexto
}

describe('prepararDescripcion · paso 1 (US$ 0)', () => {
  it('mide, sube los cuadros y arma el pedido al agente de la mirada con sus imágenes', async () => {
    const p = await prepararDescripcion(puertos(), clip)
    expect(p.estado).toBe('pedir')
    if (p.estado !== 'pedir') return
    expect(p.pedido.agent).toBe('marketing_video_optimization_specialist')
    expect(p.pedido.client_id).toBe('cli')
    expect(p.pedido.images).toEqual(['https://x/c0.jpg', 'https://x/c1.jpg', 'https://x/c2.jpg', 'https://x/c3.jpg'])
    expect(p.pedido.task).toContain('«encebollado.mov»')
    expect(p.contexto).toMatchObject({ huella_del_original: H, duracion_s: 8, intento: 1, recortados: 0 })
    expect(p.contexto.cuadros.map((c) => c.url)).toEqual(p.pedido.images)
  })

  it('ya descrito en ESTA versión → lo salta sin medir ni subir (no se paga dos veces)', async () => {
    const espia: string[] = []
    const P = puertos({ espia, derivados: { leer: async () => ({ ok: true, derivados: [{ video_id: V, texto: guardada(H.toUpperCase()) }] }) } })
    expect(await prepararDescripcion(P, clip)).toEqual({ estado: 'ya_descrito', video_id: V })
    expect(espia).toEqual([])
  })

  it('CC6 a2 · la huella del medidor en MAYÚSCULAS coincide con la guardada en minúsculas (no se paga dos veces) y viaja en minúsculas', async () => {
    const espia: string[] = []
    const P = puertos({ espia, huella: async () => H.toUpperCase(), derivados: { leer: async () => ({ ok: true, derivados: [{ video_id: V, texto: guardada(H) }] }) } })
    expect(await prepararDescripcion(P, clip)).toEqual({ estado: 'ya_descrito', video_id: V })
    expect(espia).toEqual([])
    const p = await prepararDescripcion(puertos({ huella: async () => H.toUpperCase() }), clip)
    if (p.estado !== 'pedir') throw new Error(p.estado)
    expect(p.contexto.huella_del_original).toBe(H)
  })

  it('CC6 a7 · cuadros en desorden del medidor → el agente los ve en orden de tiempo, cada URL con su segundo', async () => {
    const desordenado = medido(4)
    desordenado.cuadros = [desordenado.cuadros[2], desordenado.cuadros[0], desordenado.cuadros[3], desordenado.cuadros[1]]
    const p = await prepararDescripcion(puertos({ medir: async () => desordenado }), clip)
    if (p.estado !== 'pedir') throw new Error(p.estado)
    expect(p.contexto.cuadros.map((c) => c.segundo)).toEqual([0, 0.4, 0.8, 1.2].map((s) => expect.closeTo(s)))
  })

  it('CC6 · un puerto que LANZA de forma síncrona no escapa (nunca lanza)', async () => {
    const boom = () => { throw new Error('síncrono') }
    expect((await prepararDescripcion(puertos({ derivados: { leer: boom as never } }), clip)).estado).toBe('pedir')
    expect(await prepararDescripcion(puertos({ subirCuadros: boom as never }), clip)).toMatchObject({ estado: 'no_se_pudo', causa: expect.stringContaining('síncrono') })
    const r = await recibirDescripcion({ entregar: boom as never }, await contexto(), respuesta(buena), { dry_run: false, workflow_id: 'w', workflow_execution_id: 'e' })
    expect(r).toMatchObject({ estado: 'no_se_entrego', causa: 'síncrono' })
  })

  it('descrito pero de OTRA versión, de otro clip o ilegible → se describe de nuevo', async () => {
    for (const texto of [guardada(H2), guardada(H, '22222222-2222-4222-8222-222222222222'), '{']) {
      const P = puertos({ derivados: { leer: async () => ({ ok: true, derivados: [{ video_id: V, texto }] }) } })
      expect((await prepararDescripcion(P, clip)).estado).toBe('pedir')
    }
  })

  it('si el lector de lo descrito falla o lanza, se describe igual', async () => {
    expect((await prepararDescripcion(puertos({ derivados: { leer: async () => ({ ok: false, error: 'x' }) } }), clip)).estado).toBe('pedir')
    expect((await prepararDescripcion(puertos({ derivados: { leer: async () => { throw new Error('x') } } }), clip)).estado).toBe('pedir')
  })

  it('nunca más de 20 imágenes: se reparten parejo y se anota cuántos momentos quedaron sin ver', async () => {
    const p = await prepararDescripcion(puertos({ medir: async () => medido(30) }), clip)
    if (p.estado !== 'pedir') throw new Error(p.estado)
    expect(p.pedido.images).toHaveLength(20)
    expect(p.contexto.recortados).toBe(10)
    expect(p.contexto.cuadros[0].segundo).toBe(0)
    expect(p.contexto.cuadros[19].segundo).toBeCloseTo(29 * 0.4)
  })

  it('lo que no se puede se dice con su causa y no lanza', async () => {
    const casos: Array<[Partial<PuertosDeDescribir>, typeof clip, string]> = [
      [{}, { ...clip, ruta: '' }, 'faltan'],
      [{ huella: async () => { throw new Error('ENOENT') } }, clip, 'ENOENT'],
      [{ huella: async () => 'abc' }, clip, 'sha256'],
      [{ medir: async () => { throw new Error('sin ffmpeg') } }, clip, 'sin ffmpeg'],
      [{ medir: async () => medido(0, { causa: 'ffmpeg no está' }) }, clip, 'ffmpeg no está'],
      [{ medir: async () => medido(3, { duracion_s: null }) }, clip, 'duración'],
      [{ medir: async () => medido(0) }, clip, 'ningún cuadro'],
      [{ subirCuadros: async () => ({ ok: false, error: 'almacén 500' }) }, clip, 'almacén 500'],
      [{ subirCuadros: async () => { throw new Error('se cayó') } }, clip, 'se cayó'],
      [{ subirCuadros: async () => ({ ok: true, urls: ['u'] }) }, clip, '1 de 4'],
    ]
    for (const [P, c, causa] of casos) {
      const r = await prepararDescripcion(puertos(P), c)
      expect(r.estado, causa).toBe('no_se_pudo')
      if (r.estado === 'no_se_pudo') expect(r.causa).toContain(causa)
    }
  })
})

describe('recibirDescripcion · paso 2', () => {
  it('respuesta buena en seco → descripcion.v1 armada, cuerpo de la puerta listo y NADA escrito', async () => {
    const entregas: unknown[] = []
    const r = await recibirDescripcion({ entregar: async (c) => { entregas.push(c); return { ok: true, repetido: false } } }, await contexto(), respuesta(buena), { dry_run: true })
    expect(r.estado).toBe('en_seco')
    expect(entregas).toEqual([])
    if (r.estado !== 'en_seco') return
    expect(r.descripcion).toMatchObject({ version: 'descripcion.v1', video_id: V, huella_del_original: H, resumen: 'encebollado servido', duracion_s: 8 })
    expect(r.cuerpo).toMatchObject({ client_id: 'cli', video_id: V, tipo_derivado: 'descripcion', dry_run: true })
  })

  it('real: entrega una vez, firmada con el flujo; «repetido» se respeta', async () => {
    const entregas: Array<Record<string, unknown>> = []
    const firma = { dry_run: false, workflow_id: 'wf1', workflow_execution_id: 'ex1' }
    const r = await recibirDescripcion({ entregar: async (c) => { entregas.push(c); return { ok: true, repetido: false } } }, await contexto(), respuesta(buena), firma)
    expect(r.estado).toBe('entregado')
    expect(entregas).toHaveLength(1)
    expect(entregas[0]).toMatchObject({ workflow_id: 'wf1', workflow_execution_id: 'ex1', dry_run: false })
    expect((await recibirDescripcion({ entregar: async () => ({ ok: true, repetido: true }) }, await contexto(), respuesta(buena), firma)).estado).toBe('repetido')
  })

  it('real sin firma del flujo, sin puerta o con la puerta caída → no se entrega, con la causa', async () => {
    const ctx = await contexto()
    const sinFirma = await recibirDescripcion({ entregar: async () => ({ ok: true, repetido: false }) }, ctx, respuesta(buena), { dry_run: false, workflow_id: 'wf1' })
    expect(sinFirma).toMatchObject({ estado: 'no_se_entrego', causa: expect.stringContaining('workflow_execution_id') })
    const firma = { dry_run: false, workflow_id: 'wf1', workflow_execution_id: 'ex1' }
    expect(await recibirDescripcion({}, ctx, respuesta(buena), firma)).toMatchObject({ estado: 'no_se_entrego', causa: expect.stringContaining('no está conectada') })
    expect(await recibirDescripcion({ entregar: async () => ({ ok: false, error: 'cerebro 502' }) }, ctx, respuesta(buena), firma)).toMatchObject({ estado: 'no_se_entrego', causa: 'cerebro 502' })
    expect(await recibirDescripcion({ entregar: async () => { throw new Error('se cayó') } }, ctx, respuesta(buena), firma)).toMatchObject({ estado: 'no_se_entrego', causa: 'se cayó' })
  })

  it('no pasa la verificación → vuelve UNA vez al agente con el motivo y las mismas imágenes', async () => {
    const ctx = await contexto()
    const mala = { ...buena, descripcion: [{ desde: 0, hasta: 30, texto: 'plato' }] }
    const r = await recibirDescripcion({}, ctx, respuesta(mala), { dry_run: true })
    expect(r.estado).toBe('vuelve')
    if (r.estado !== 'vuelve') return
    expect(r.contexto.intento).toBe(2)
    expect(r.motivos.join(' ')).toContain('se sale del clip')
    expect(r.pedido.task).toContain('## Corrige')
    expect(r.pedido.task).toContain('se sale del clip')
    expect(r.pedido.images).toEqual(ctx.cuadros.map((c) => c.url))
  })

  it('la segunda tampoco pasa → sin describir (nada se inventa ni se entrega)', async () => {
    const entregas: unknown[] = []
    const ctx = { ...(await contexto()), intento: INTENTOS_POR_CLIP }
    const r = await recibirDescripcion({ entregar: async (c) => { entregas.push(c); return { ok: true, repetido: false } } }, ctx, respuesta({ resumen: '' }), { dry_run: false, workflow_id: 'w', workflow_execution_id: 'e' })
    expect(r.estado).toBe('sin_describir')
    expect(entregas).toEqual([])
  })

  it('sin JSON, JSON roto, lista o vacío → vuelve con el motivo', async () => {
    const ctx = await contexto()
    for (const [texto, motivo] of [['no sé', 'sin_objeto_json'], ['{ "resumen": ', 'sin_objeto_json'], ['{"a": }', 'no es un objeto'], ['', 'salida_vacia'], [42, 'salida_vacia']] as const) {
      const r = await recibirDescripcion({}, ctx, texto, { dry_run: true })
      expect(r.estado, String(texto)).toBe('vuelve')
      if (r.estado === 'vuelve') expect(r.motivos.join(' ')).toContain(motivo)
    }
  })

  it('el nombre del flujo es el acordado', () => {
    expect(FLUJO_DESCRIBIR_CLIPS).toBe('Estudio · describir clips')
    expect(INTENTOS_POR_CLIP).toBe(2)
  })
})

describe('GO 16-dic · un `step_name` propio por clip (el corredor reusaba la respuesta de otro clip)', () => {
  const W = '22222222-2222-4222-8222-222222222222'
  it('dos clips del mismo cliente piden pasos distintos', async () => {
    const a = await prepararDescripcion(puertos(), clip)
    const b = await prepararDescripcion(puertos({ huella: async () => H2 }), { ...clip, video_id: W, nombre: 'fachada.mov' })
    if (a.estado !== 'pedir' || b.estado !== 'pedir') throw new Error('debían pedir')
    expect(a.pedido.step_name).toBe(`describir_clip:${V}:${H.slice(0, 16)}:v1`)
    expect(b.pedido.step_name).toBe(`describir_clip:${W}:${H2.slice(0, 16)}:v1`)
    expect(a.pedido.step_name).not.toBe(b.pedido.step_name)
  })

  it('el mismo clip con otro contenido (huella nueva) pide otro paso; el mismo contenido, el mismo paso', async () => {
    const a = await prepararDescripcion(puertos(), clip)
    const a2 = await prepararDescripcion(puertos(), clip)
    const c = await prepararDescripcion(puertos({ huella: async () => H2 }), clip)
    if (a.estado !== 'pedir' || a2.estado !== 'pedir' || c.estado !== 'pedir') throw new Error('debían pedir')
    expect(a2.pedido.step_name).toBe(a.pedido.step_name)
    expect(c.pedido.step_name).not.toBe(a.pedido.step_name)
  })

  it('la vuelta pide otro paso (no recibe la respuesta rechazada de la 1.ª)', async () => {
    const ctx = await contexto()
    const r = await recibirDescripcion({}, ctx, respuesta({ ...buena, descripcion: [{ desde: 0, hasta: 99, texto: 'x' }] }), { dry_run: true })
    if (r.estado !== 'vuelve') throw new Error(r.estado)
    expect(r.pedido.step_name).toBe(`describir_clip:${V}:${H.slice(0, 16)}:v2`)
    expect(r.pedido.step_name).not.toBe(pasoDeLaDescripcion(ctx))
  })

  it('la huella en mayúsculas da el mismo paso que en minúsculas', () => {
    expect(pasoDeLaDescripcion({ video_id: V, huella_del_original: H.toUpperCase(), intento: 1 })).toBe(pasoDeLaDescripcion({ video_id: V, huella_del_original: H, intento: 1 }))
  })
})
