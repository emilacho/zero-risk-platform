/**
 * M11 · parte 3 · «Pedir cambios» por dentro con la vista previa y el estado `cotizado` (Lenovo 22-dic 01:15Z) · CC5. US$ 0, sin red.
 * (1) la pieza de hoy SIGUE PENDIENTE y la nueva llega como «vista previa»; Aplicar = la de hoy pasa a `edited`; Descartar = la nueva se cierra.
 * (2) encargo o mesa → el encargo cierra `cotizado` (no es fallo, sin alarma). Todo APAGADO: sin la llave de la plantilla, nada cambia.
 */
import { describe, expect, it } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { decidirVistaPrevia, pedirCambioPorDentro, rondaDelCambioPorDentro } from '../cambio-por-dentro'
import { esIntentoFallidoDeCambios, TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'
import { pedirCambios } from '../cambios'
import { abrirEncargo, avanzar, recibirResultado } from '../orquestador'
import { revisarPasosMuertos } from '../vigia'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { ARTEFACTO_CAMBIO, ARTEFACTO_CAMBIO_PEDIDO, conCambiosPorDentro, PASO_INTERPRETAR_CAMBIO, PREFIJO_DE_LA_VISTA_PREVIA, vistaPreviaDelCambio } from '../video/cambio'
import { DbFalsa } from './dbfalsa'
import { BUENOS_PROMPTS, CLIENTE, FICHAS_VACIAS, PARTE, PIEZA_OK, correr, crearMemoria, direccionGenerada, observacion, type Guion } from './memoria'

const HITL = '22222222-2222-4222-8222-222222222222'
const PREVIA = '55555555-5555-4555-8555-555555555555'
const ENC = '33333333-3333-4333-8333-333333333333'
const ENV = { baseUrl: 'https://app.test', internalKey: 'k' }
const LINEA = { version: 1, relacion: '9:16', resolucion: '720p', clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 6 }], textos: [], cierre: null, subtitulos: null }
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const CERRADO = {
  ultimo: 20, pasos_ejecutados: 21, gasto_usd: 2, vueltas: {}, fichas: [],
  artefactos: { encargo: art({ brief: { texto: 'reel del encocado', red: 'instagram', formato: 'reel' } }), video: art({ compuesto: { compuesto: true, linea: LINEA } }) },
}

function mundo(pl: Plantilla, o: { hermanos?: Record<string, unknown>[] } = {}): DbFalsa {
  return new DbFalsa()
    .semilla('clients', [{ id: CLIENTE, name: 'C', config: {} }])
    .semilla('client_brand_books', [{ client_id: CLIENTE, version: 1, voice_description: 'Tutea siempre', forbidden_words: [] }])
    .semilla('oficina_config', [{ id: 1, estado: 'encendida', familias_activas: ['video_mesa'], clientes_ensayo: [] }])
    .semilla('oficina_tipos_de_grupo', [{ tipo: 'video', familia: pl.familia, clase: pl.clase ?? null, pasos: pl.pasos, indicaciones: pl.indicaciones, limites: pl.limites, activo: true }])
    .semilla('hitl_queue', [{ id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } }])
    .semilla('oficina_encargos', [
      { id: ENC, hitl_queue_id: HITL, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: pl.familia, version_encargo: 1, estado: 'cerrado', gasto_usd: 2, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1' }, estado_del_motor: CERRADO },
      ...(o.hermanos ?? []),
    ])
}
const puertos = (db: DbFalsa) => crearPuertos(db as never, ENV, (async () => new Response('{}', { status: 404 })) as typeof fetch)
const ENCENDIDA = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
const pedido = { hitl_id: HITL, comentario: 'El plato primero', laminas: [], reviewer: 'emilio' }
const nuevos = (db: DbFalsa) => db.tablas['oficina_encargos'].filter((e) => e.id !== ENC)

describe('pedir cambios por dentro · la llave', () => {
  it('🔴 apagado (la plantilla de hoy): no aplica, sigue el camino de siempre', async () => {
    const db = mundo(VIDEO_MESA_ENCENDIDA)
    expect(await pedirCambioPorDentro(puertos(db), db.tablas['oficina_encargos'][0], { hitl_id: HITL, comentario: 'x', reviewer: 'e', ronda: 1 })).toBeNull()
    expect(nuevos(db)).toEqual([])
  })
  it.each([[false], ['true'], [1]])('🔴 con los pasos puestos pero la llave en %j: no aplica (solo `true` enciende)', async (v) => {
    const pl = { ...ENCENDIDA, limites: { ...ENCENDIDA.limites, video: { ...(ENCENDIDA.limites.video as Record<string, unknown>), cambios_por_dentro: v } } } as Plantilla
    const db = mundo(pl)
    expect(await pedirCambioPorDentro(puertos(db), db.tablas['oficina_encargos'][0], { hitl_id: HITL, comentario: 'x', reviewer: 'e', ronda: 1 })).toBeNull()
    expect(nuevos(db)).toEqual([])
  })
  it('🔴 encendido pero la pieza no guardó su línea: no aplica (va a la mesa, como siempre)', async () => {
    const db = mundo(ENCENDIDA)
    const enc = { ...db.tablas['oficina_encargos'][0], estado_del_motor: { ...CERRADO, artefactos: { encargo: CERRADO.artefactos.encargo } } }
    expect(await pedirCambioPorDentro(puertos(db), enc, { hitl_id: HITL, comentario: 'x', reviewer: 'e', ronda: 1 })).toBeNull()
    expect(nuevos(db)).toEqual([])
  })
})

describe('pedir cambios por dentro · la ruta de verdad', () => {
  it('🔴 encendido: la pieza de hoy SIGUE PENDIENTE; la versión siguiente nace en el editor con el pedido, la ronda y el tope de la plantilla encendida', async () => {
    const db = mundo(ENCENDIDA)
    const r = await pedirCambios(db as never, puertos(db), pedido)
    expect(r.status, JSON.stringify(r.cuerpo)).toBe(200)
    expect(r.cuerpo).toMatchObject({ por_dentro: true, ronda: 1, la_pieza_sigue_pendiente: true })
    expect((r.cuerpo.turno as { paso: string }).paso).toBe(PASO_INTERPRETAR_CAMBIO)
    expect(db.tablas['hitl_queue'][0]).toMatchObject({ status: 'pending' })
    const [n] = nuevos(db)
    expect(n).toMatchObject({ version_encargo: 2, dry_run: false, tope_usd: ENCENDIDA.limites.tope_encargo_usd })
    expect((n.sala_ref as Record<string, unknown>).rearmado).toEqual({ desde_encargo: ENC, desde_hitl: HITL, pedido_por: 'emilio', cambio: true, ronda: 1, pedido: 'El plato primero' })
    expect((n.estado_del_motor as { artefactos: Record<string, { datos: unknown }> }).artefactos[ARTEFACTO_CAMBIO_PEDIDO].datos).toMatchObject({ hay: true, pedido: 'El plato primero', desde_encargo: ENC, desde_hitl: HITL })
  })
  it('🔴 la ronda del cambio por dentro cuenta: la segunda vez es la ronda 2', async () => {
    const hermano = { id: 'e-previo', client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: 'video_mesa', version_encargo: 0, estado: 'cerrado', gasto_usd: 1, dry_run: false, sala_ref: { rearmado: { cambio: true, ronda: 1 } } }
    const db = mundo(ENCENDIDA, { hermanos: [hermano] })
    const r = await pedirCambios(db as never, puertos(db), pedido)
    expect(r.cuerpo).toMatchObject({ ronda: 2 })
  })
  it('🔴 el editor propone un ENCARGO: el encargo cierra `cotizado` (no es fallo, sin alarma), con la propuesta y el tope; la pieza de hoy sigue pendiente', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const avisos: unknown[] = []
    P.avisar = async (a) => { avisos.push(a) }
    const r = await pedirCambios(db as never, P, pedido)
    const t = r.cuerpo.turno as { n: number }
    const propuesta = { camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } }
    const s = await recibirResultado(P, String(r.cuerpo.encargo_id), t.n, { texto: JSON.stringify(propuesta), costo_usd: 0.19 } as never)
    expect(s.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cotizado' })
    const [n] = nuevos(db)
    expect(n.estado).toBe('cotizado')
    // cotizado es un estado CERRADO: otra vuelta no corre nada
    expect((await avanzar(P, String(n.id))).cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cotizado' })
    const cambio = (n.estado_del_motor as { artefactos: Record<string, { datos: Record<string, unknown> }> }).artefactos[ARTEFACTO_CAMBIO].datos
    expect(cambio).toMatchObject({ aplicado: 'cotizado', cotizacion: { camino: 'encargo', encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' }, tope_usd: ENCENDIDA.limites.tope_encargo_usd, desde_hitl: HITL } })
    expect(db.tablas['hitl_queue'][0]).toMatchObject({ status: 'pending' })
    // no es un fallo: ninguna alarma; 23-dic · conexión (e): el dueño se entera en el hilo de la pieza
    expect(avisos).toEqual([expect.objectContaining({ canal: 'hilo', encargo_id: n.id })])
    // el cotizado no ocupa el lugar de la pieza: el dueño puede volver a pedir, en la MISMA ronda
    const r2 = await pedirCambios(db as never, P, { ...pedido, comentario: 'Mejor solo el plato primero' })
    expect(r2.status, JSON.stringify(r2.cuerpo)).toBe(200)
    expect(r2.cuerpo).toMatchObject({ por_dentro: true, ronda: 1 })
  })
})

describe('cotizado es CERRADO para todos (pedido doble, turno tardío, vigía) · 🟡 de CC6 22-dic 02:52Z', () => {
  const turnos = (db: DbFalsa) => (db.tablas['oficina_turnos'] ?? []).length
  it('🔴 b4 · el MISMO cambio pedido dos veces A LA VEZ (doble clic): nace un solo encargo; el segundo da 409 «ya existía» y no corre nada', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const enc = db.tablas['oficina_encargos'][0]
    const p = { hitl_id: HITL, comentario: 'El plato primero', reviewer: 'emilio', ronda: 1 }
    const [r1, r2] = await Promise.all([pedirCambioPorDentro(P, enc, p), pedirCambioPorDentro(P, enc, p)])
    const ok = [r1, r2].filter((r) => r?.status === 200)
    const repetido = [r1, r2].filter((r) => r?.status === 409)
    expect(ok, JSON.stringify([r1, r2])).toHaveLength(1)
    expect(repetido).toEqual([{ status: 409, cuerpo: { error: 'no_se_pudo_pedir_el_cambio', detalle: 'ya existía' } }])
    expect(nuevos(db)).toHaveLength(1)
    expect(turnos(db)).toBe(1) // un solo turno del editor: el repetido no llamó a `avanzar`
  })
  it('pedido otra vez DESPUÉS (la versión siguiente ya existe): tampoco abre otra (lo frena el almacén)', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const enc = db.tablas['oficina_encargos'][0]
    const p = { hitl_id: HITL, comentario: 'El plato primero', reviewer: 'emilio', ronda: 1 }
    expect((await pedirCambioPorDentro(P, enc, p))?.status).toBe(200)
    expect((await pedirCambioPorDentro(P, enc, p))?.status).toBe(409)
    expect(nuevos(db)).toHaveLength(1)
  })
  async function cotizado() {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    const t = r.cuerpo.turno as { n: number }
    const id = String(r.cuerpo.encargo_id)
    const propuesta = { camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } }
    expect((await recibirResultado(P, id, t.n, { texto: JSON.stringify(propuesta), costo_usd: 0.19 } as never)).cuerpo).toMatchObject({ estado: 'cotizado' })
    return { db, P, id, n: t.n }
  }
  it('🔴 o9 · un turno tardío que llega a un encargo cotizado: se ignora (no se registra ni avanza, nada se gasta antes del «Dale»)', async () => {
    const { db, P, id, n } = await cotizado()
    const antes = { turnos: turnos(db), gasto: Number(nuevos(db)[0].gasto_usd) }
    const s = await recibirResultado(P, id, n, { texto: '{}', costo_usd: 0 } as never)
    expect(s.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cotizado', turno_ignorado: n })
    expect(turnos(db)).toBe(antes.turnos)
    expect(nuevos(db)[0]).toMatchObject({ estado: 'cotizado', gasto_usd: antes.gasto })
  })
  // el vigía: un encargo cotizado con un turno «corriendo» viejo no se re-entrega (sin acuse, 4 min) ni se da por muerto (con acuse, 13 min)
  async function colgado(estado: string, acuse: string | null, min: number) {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    const id = String(r.cuerpo.encargo_id)
    const ahora = new Date(Date.now() + 60_000)
    const vivo = db.tablas['oficina_turnos'].find((x) => x.encargo_id === id && x.estado === 'corriendo')!
    vivo.workflow_execution_id = acuse
    vivo.inicio = new Date(ahora.getTime() - min * 60_000).toISOString()
    db.tablas['oficina_encargos'].find((e) => e.id === id)!.estado = estado
    return { db, P, id, ahora }
  }
  it.each([['sin acuse, 4 min', null, 4], ['con acuse, 13 min', 'ex-1', 13]] as const)('🔴 o11 · el vigía salta un encargo cotizado (%s); el mismo encargo abierto sí se toca (control)', async (_n, acuse, min) => {
    const c = await colgado('en_paso', acuse, min)
    expect((await revisarPasosMuertos(c.P, c.db as never, c.ahora)).reanudar).toEqual([c.id])
    const q = await colgado('cotizado', acuse, min)
    expect(await revisarPasosMuertos(q.P, q.db as never, q.ahora)).toMatchObject({ reanudar: [], fallidos: [], cierres: [] })
  })
})

describe('lo que no ocupa el lugar de la pieza · la ronda', () => {
  const re = (o: Record<string, unknown>) => ({ rearmado: { desde_encargo: 'e', desde_hitl: 'h', pedido_por: 'x', cambio: true, ronda: 2, ...o } })
  it('🔴 cotizado, fallido o descartado: no ocupa; el que se aplicó (cerrado) sí', () => {
    expect(esIntentoFallidoDeCambios({ estado: 'cotizado', gasto_usd: 0.19, sala_ref: re({}) })).toBe(true)
    expect(esIntentoFallidoDeCambios({ estado: 'fallido', gasto_usd: 0.38, sala_ref: re({}) })).toBe(true)
    expect(esIntentoFallidoDeCambios({ estado: 'cerrado', gasto_usd: 0.19, sala_ref: re({ descartada: true }) })).toBe(true)
    expect(esIntentoFallidoDeCambios({ estado: 'cerrado', gasto_usd: 0.19, sala_ref: re({}) })).toBe(false)
    // el rearmado de M11a (sin `cambio`) sigue como antes: ocupa aunque falle
    expect(esIntentoFallidoDeCambios({ estado: 'fallido', gasto_usd: 0, sala_ref: { rearmado: { desde_encargo: 'e', desde_hitl: 'h', pedido_por: 'x' } } })).toBe(false)
  })
  it('🔴 la ronda: solo la de un cambio por dentro', () => {
    expect(rondaDelCambioPorDentro(re({}))).toBe(2)
    expect(rondaDelCambioPorDentro({ rearmado: { ronda: 3 } })).toBe(0)
    expect(rondaDelCambioPorDentro(null)).toBe(0)
  })
})

describe('la vista previa en la bandeja', () => {
  const guion: Guion = {
    paquete: () => ({ texto: 'material del portero' }), direccion_visual: () => ({ texto: direccionGenerada() }), prompts: () => ({ texto: BUENOS_PROMPTS }),
    mirar: (_n, t) => ({ texto: observacion([...t.matchAll(/índice (\d+)/g)].map((x) => Number(x[1]))) }), texto: () => ({ texto: PIEZA_OK }), revision_jefe: () => ({ texto: FICHAS_VACIAS }),
  }
  async function entregar(conCambio: boolean) {
    const M = crearMemoria()
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: false, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    if (conCambio) {
      const e = M.encargos.get(id)!.estado_del_motor
      e.artefactos[ARTEFACTO_CAMBIO_PEDIDO] = art({ hay: true, pedido: 'El plato primero', desde_encargo: ENC, desde_hitl: HITL, tipo: 'generado' })
      e.artefactos[ARTEFACTO_CAMBIO] = art({ aplicado: true, que_hace: ['pongo el plato primero'], que_cambio: ['cambió el orden de los planos: 2, 1'] })
    }
    await correr(M, id, guion)
    expect(M.llamadas.bandeja).toHaveLength(1)
    return M.llamadas.bandeja[0] as { titulo: string; metadata: Record<string, unknown> }
  }
  it('🔴 la pieza de un cambio aplicado llega como VISTA PREVIA de la de hoy (la marca; el título lo pone la bandeja)', async () => {
    const b = await entregar(true)
    expect(b.metadata.vista_previa).toEqual({ de_hitl: HITL, de_encargo: ENC, pedido: 'El plato primero', que_hace: ['pongo el plato primero'], que_cambio: ['cambió el orden de los planos: 2, 1'] })
  })
  it('🔴 una pieza de siempre: sin marca de vista previa', async () => {
    const b = await entregar(false)
    expect(b.metadata.vista_previa).toBeUndefined()
  })
  it('🔴 puro: sin pieza de origen, o con el cambio sin aplicar, no hay vista previa', () => {
    const e = (pedidoDatos: Record<string, unknown>, cambio: Record<string, unknown>) => ({ artefactos: { [ARTEFACTO_CAMBIO_PEDIDO]: art(pedidoDatos), [ARTEFACTO_CAMBIO]: art(cambio) } }) as never
    expect(vistaPreviaDelCambio(e({ hay: true, pedido: 'x', desde_encargo: 'e' }, { aplicado: true }))).toBeNull()
    expect(vistaPreviaDelCambio(e({ hay: true, pedido: 'x', desde_encargo: 'e', desde_hitl: 'h' }, { aplicado: false }))).toBeNull()
    expect(vistaPreviaDelCambio(e({ hay: true, pedido: 'x', desde_encargo: 'e', desde_hitl: 'h' }, { aplicado: 'cotizado' }))).toBeNull()
    expect(vistaPreviaDelCambio(e({ hay: true, pedido: 'x', desde_encargo: 'e', desde_hitl: 'h' }, { aplicado: true, que_hace: ['a', 3] }))).toMatchObject({ de_hitl: 'h', que_hace: ['a'], que_cambio: [] })
  })
  it('🔴 la bandeja de verdad: una vista previa NO retira la pieza de hoy; una pieza de siempre sí retira la anterior', async () => {
    const correrBandeja = async (metadata: Record<string, unknown>) => {
      const db = new DbFalsa()
        .semilla('client_historical_outputs', [{ id: 'out-1', client_id: CLIENTE }])
        .semilla('hitl_queue', [{ id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } }])
      const q = await puertos(db).bandeja({ client_id: CLIENTE, output_id: 'out-1', titulo: 't', vista_previa: '', metadata: { parte_id: PARTE, brief_id: 'BRF-0003', ...metadata } } as never)
      expect(q.ok).toBe(true)
      const nueva = db.tablas['hitl_queue'].find((h) => h.id !== HITL)!
      return { hoy: db.tablas['hitl_queue'].find((h) => h.id === HITL)!.status, titulo: nueva.title }
    }
    expect(await correrBandeja({ vista_previa: { de_hitl: HITL } })).toEqual({ hoy: 'pending', titulo: `${PREFIJO_DE_LA_VISTA_PREVIA}t` })
    expect(await correrBandeja({})).toEqual({ hoy: 'rejected', titulo: 't' })
    expect(await correrBandeja({ vista_previa: 'si' })).toMatchObject({ titulo: 't' }) // solo la marca de verdad (un objeto)
  })
})

describe('Aplicar o Descartar la vista previa', () => {
  const banco = (o: { hoy?: string; previa?: string; vp?: Record<string, unknown> | null } = {}) => new DbFalsa()
    .semilla('hitl_queue', [
      { id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: o.hoy ?? 'pending', client_id: CLIENTE, title: 'Pieza de hoy', metadata: {} },
      { id: PREVIA, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: o.previa ?? 'pending', client_id: CLIENTE, title: `${PREFIJO_DE_LA_VISTA_PREVIA}Pieza nueva`, metadata: { parte_id: PARTE, ...(o.vp === null ? {} : { vista_previa: o.vp ?? { de_hitl: HITL, de_encargo: ENC } }) } },
    ])
    .semilla('oficina_encargos', [{ id: 'e-previa', hitl_queue_id: PREVIA, sala_ref: { _journey_id: 'j1', rearmado: { desde_encargo: ENC, cambio: true, ronda: 1 } } }])
  const fila = (db: DbFalsa, id: string) => db.tablas['hitl_queue'].find((h) => h.id === id)!
  const AHORA = () => new Date('2026-12-22T02:00:00Z')

  it('🔴 Aplicar: la de hoy pasa a `edited`; la nueva queda pendiente, sin el prefijo y marcada aplicada', async () => {
    const db = banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA)
    expect(r).toMatchObject({ status: 200, cuerpo: { accion: 'aplicado', la_pieza_de_hoy: HITL, pieza_vigente: PREVIA } })
    expect(fila(db, HITL)).toMatchObject({ status: 'edited', reviewer: 'emilio', decision: { cambio_aplicado: true, por_la_pieza: PREVIA } })
    expect(fila(db, PREVIA)).toMatchObject({ status: 'pending', title: 'Pieza nueva', metadata: { parte_id: PARTE, vista_previa: { de_hitl: HITL, aplicada: true, cuando: '2026-12-22T02:00:00.000Z', por: 'emilio' } } })
    // y ya no es una vista previa: una segunda decisión no hace nada
    expect((await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'descartar', reviewer: 'emilio' })).cuerpo).toMatchObject({ error: 'no_es_una_vista_previa' })
    expect(fila(db, PREVIA).status).toBe('pending')
  })
  it('🔴 Aplicar cuando la de hoy ya se decidió: 409 y la vista previa no cambia', async () => {
    const db = banco({ hoy: 'approved' })
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' })
    expect(r).toMatchObject({ status: 409, cuerpo: { error: 'la_pieza_de_hoy_ya_se_decidio' } })
    expect(fila(db, PREVIA)).toMatchObject({ status: 'pending', title: `${PREFIJO_DE_LA_VISTA_PREVIA}Pieza nueva` })
  })
  it('🔴 Descartar: la nueva se cierra y su encargo queda `descartada`; la de hoy sigue pendiente', async () => {
    const db = banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'descartar', reviewer: 'emilio' })
    expect(r).toMatchObject({ status: 200, cuerpo: { accion: 'descartado', la_pieza_de_hoy: HITL } })
    expect(fila(db, PREVIA)).toMatchObject({ status: 'rejected', decision: { vista_previa_descartada: true, de_hitl: HITL } })
    expect(fila(db, HITL).status).toBe('pending')
    expect(db.tablas['oficina_encargos'][0].sala_ref).toEqual({ _journey_id: 'j1', rearmado: { desde_encargo: ENC, cambio: true, ronda: 1, descartada: true } })
  })
  it.each([
    ['una pieza que no es vista previa', { vp: null }, 409, 'no_es_una_vista_previa'],
    ['una vista previa ya decidida', { previa: 'rejected' }, 409, 'ya_decidida'],
  ])('🔴 %s → %s', async (_n, o, status, error) => {
    const db = banco(o as never)
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' })
    expect(r).toMatchObject({ status, cuerpo: { error } })
    expect(fila(db, HITL).status).toBe('pending')
  })
  it('una pieza inexistente → 404; otra cosa de la bandeja → 409', async () => {
    expect((await decidirVistaPrevia(new DbFalsa().semilla('hitl_queue', []) as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'e' })).status).toBe(404)
    const db = banco(); fila(db, PREVIA).type = 'otra_cosa'
    expect((await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'e' })).cuerpo).toMatchObject({ error: 'no_es_una_pieza_de_la_oficina' })
  })
})
