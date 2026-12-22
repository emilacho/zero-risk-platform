/**
 * 22-dic · Sprint 4 · S4-14 glosario ampliado (CC5) · el CAMINO REAL: el encargo entero con la mesa, el brazo falso y un servicio de render falso.
 * Lo que mira: el pedido al oído (`analizar`) lleva, encendido, los nombres propios de la Locución después de lo de siempre; apagado, lo de hoy.
 * Arnés copiado (lo mínimo) de `t5-tramo-3-componiendo.test.ts` (sin tocar ese archivo).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'
import { datos } from '../ayudas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PLANTILLA_B, brazo, hecho } from './s2-4-arnes'

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const conVideo = (pl: Plantilla, extra: Record<string, unknown>): Plantilla => ({ ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), ...extra } } })
const BASE = conVideo(PLANTILLA_B, { componer: true, locucion: true })
const GUION = [
  '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: el pan recién salido del horno', 'Producto: sí', 'Movimiento: acercamiento lento', 'Foto: ninguna', 'Locución: Pasa, Karol.',
  '## Plano 2 · 4–8 s', 'Rol: informar', 'Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', 'Locución: Mañana en Olón te esperamos.',
  '## Plano 3 · 8–12 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Movimiento: cámara fija', 'Foto: ninguna',
  '## Audio', 'voz en off que invita a pasar', '## Subtítulos', 'sí', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join('\n')

/** el encargo hasta que la composición pide el análisis; devuelve lo que recibió el oído */
async function pedidoAlOido(plantilla: Plantilla, fallaPrimero = false): Promise<Array<Record<string, unknown>> & { del_brief?: string[] }> {
  const analizar: Array<Record<string, unknown>> = []
  const S: PuertoDeComposicionDeVideo = {
    async analizar(p) {
      analizar.push(p as unknown as Record<string, unknown>)
      return fallaPrimero && analizar.length === 1 ? { ok: false, error: 'ocupado', reintentar: true } : { ok: true, id: `an-${analizar.length}` }
    },
    async analisis() { return { ok: true, estado: 'en_cola', error: null, resultado: null } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'en_cola', error: null, segundos_de_render: 0 } as never },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = S
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
  const n = Number((ultima.cuerpo.turno as { n: number }).n)
  const T0 = new Date('2026-11-18T03:00:00Z').getTime()
  for (const min of [1, 2, 3]) await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-18T02:58:00Z' }], new Date(T0 + min * 60_000))
  const brief = (datos(M.encargos.get(id)!.estado_del_motor, 'encargo') as { brief?: { vocabulario_obligatorio?: string[] } } | undefined)?.brief
  return Object.assign(analizar, { del_brief: brief?.vocabulario_obligatorio ?? [] })
}

describe('S4-14 · el camino real: el glosario ampliado llega al oído solo encendido', () => {
  it('🔴 encendido: lo de siempre primero y después «Karol» y «Olón» de la Locución; apagado: lo de hoy, sin los nombres', async () => {
    const sin = await pedidoAlOido(BASE)
    expect(sin).toHaveLength(1)
    const hoy = (sin[0].vocabulario as string[] | undefined) ?? []
    expect(hoy).not.toContain('Karol')
    const con = await pedidoAlOido(conVideo(BASE, { glosario_ampliado: true }))
    expect(con).toHaveLength(1)
    const v = con[0].vocabulario as string[]
    expect(v.slice(0, hoy.length)).toEqual(hoy)
    expect(v).toContain('Karol')
    expect(v).toContain('Olón')
    // el vocabulario del brief también llega (y antes que los nombres)
    expect(con.del_brief?.length).toBeGreaterThan(0)
    for (const x of con.del_brief ?? []) expect(v.map((y) => y.toLowerCase())).toContain(x.toLowerCase())
    for (const x of con.del_brief ?? []) expect(hoy.map((y) => y.toLowerCase())).not.toContain(x.toLowerCase())
    expect(v).not.toContain('Pasa')
    expect(v).not.toContain('Mañana')
  })
  it('🔴 si el primer pedido al oído falla y se reintenta en otra vuelta (la plantilla se vuelve a leer), el reintento también lleva el glosario ampliado', async () => {
    const r = await pedidoAlOido(conVideo(BASE, { glosario_ampliado: true }), true)
    expect(r).toHaveLength(2)
    expect(r[1].vocabulario).toEqual(r[0].vocabulario)
    expect(r[1].vocabulario).toContain('Karol')
    const hoy = await pedidoAlOido(BASE, true)
    expect(hoy).toHaveLength(2)
    expect(hoy[1].vocabulario ?? []).not.toContain('Karol')
  })
})
