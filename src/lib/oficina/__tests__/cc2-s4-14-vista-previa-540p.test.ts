/**
 * 30-dic · S4-14 (9) · CC2 · Emilio 22-dic: «vista previa 540p para "Pedir cambios"» (ORDEN 30-dic, C).
 * Con `limites.video.vista_previa_540p` en `true` (y los cambios por dentro encendidos), `aplicar_cambio` deja en el `rearmado` la marca de 540p;
 * unir, componer, los efectos y el grabado la leen (pruebas en t5-tramo-3 y cc4-s4-cortar-y-componer). APAGADO salvo `true`. US$ 0, sin red.
 */
import { describe, expect, it } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { decidirVistaPrevia } from '../cambio-por-dentro'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'
import { DbFalsa } from './dbfalsa'
import { CLIENTE, PARTE } from './memoria'
import { registrarPaso, siguientePaso } from '../motor'
import { ejecutarCodigoV, enviarVideo, procesarValorV } from '../orquestador-video'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Encargo, Puertos } from '../puertos'
import { ARTEFACTO_REARMADO, estadoInicial, type Estado, type Plantilla } from '../tipos'
import {
  CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA, conCambiosPorDentro, estadoParaElCambio, PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO,
  CAMPO_FINAL_DE_LA_VISTA_PREVIA, estadoParaLaFinal, PREFIJO_DE_LA_VISTA_PREVIA, RESOLUCION_DE_LA_VISTA_PREVIA, resolucionDeLaVersion, vistaPreviaA540pEncendida, vistaPreviaDelCambio,
} from '../video/cambio'
import type { LineaDeLaPieza } from '../video/motor-composicion'

const conLlave = (pl: Plantilla, v: unknown): Plantilla => ({ ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), vista_previa_540p: v } } })
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const enc = (e: Estado) => ({ id: 'enc-2', client_id: 'c', estado_del_motor: e, dry_run: false }) as unknown as Encargo
const LINEA = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 6 }],
  textos: [], cierre: null, subtitulos: null,
} as unknown as LineaDeLaPieza
const ANTERIOR: Estado = {
  ...estadoInicial(), ultimo: 20, pasos_ejecutados: 21,
  artefactos: { encargo: art({ brief: { texto: 'reel', red: 'instagram', formato: 'reel' } }), video: art({ compuesto: { compuesto: true, linea: LINEA } }) },
}
const BUENA = { camino: 'montaje', que_hace: ['pongo el plato primero'], linea: { clips: [{ n: 2, cortar_a_s: 6 }, { n: 1, cortar_a_s: 4 }], textos: [] } }

/** el pedido del dueño → interpretar (con la respuesta `v`) → `aplicar_cambio` por el motor de verdad, sobre la plantilla `pl` */
async function aplicado(pl: Plantilla, anterior: Estado, v: Record<string, unknown>) {
  const r = estadoParaElCambio(pl, anterior, { pedido: 'El plato primero', desde_encargo: 'enc-1', desde_hitl: 'hitl-1' })
  if (!r.ok) throw new Error(r.error)
  const s = siguientePaso(r.estado, pl)
  if (s.accion !== 'ejecutar' || s.paso.clave !== PASO_INTERPRETAR_CAMBIO) throw new Error('esperaba interpretar')
  const e1 = registrarPaso(r.estado, pl, s.indice, { ...procesarValorV(s.paso, v, r.estado, pl)!.res, costo_usd: 0.19 })
  const s2 = siguientePaso(e1, pl)
  if (s2.accion !== 'ejecutar' || s2.paso.clave !== PASO_APLICAR_CAMBIO) throw new Error('esperaba aplicar')
  const out = await ejecutarCodigoV({} as Puertos, enc(e1), pl, s2.paso)
  if (out.fallido) throw new Error(out.fallido)
  return registrarPaso(e1, pl, s2.indice, out.res)
}
const marca = (e: Estado) => (e.artefactos[ARTEFACTO_REARMADO]?.datos as Record<string, unknown> | undefined)?.[CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA]

describe('S4-14 (9) · la llave', () => {
  const PL = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
  it('🔴 APAGADA salvo `true`, y solo con los cambios por dentro encendidos', () => {
    expect(vistaPreviaA540pEncendida(PL)).toBe(false)
    for (const v of [false, 'true', 1, null, {}]) expect(vistaPreviaA540pEncendida(conLlave(PL, v))).toBe(false)
    expect(vistaPreviaA540pEncendida(conLlave(PL, true))).toBe(true)
    // la llave sola, sin los cambios por dentro, no enciende nada
    expect(vistaPreviaA540pEncendida(conLlave(VIDEO_MESA_ENCENDIDA, true))).toBe(false)
    expect(vistaPreviaA540pEncendida(undefined)).toBe(false)
  })
  it('🔴 puro: la resolución de la versión es 540p solo con la marca exacta; si no, la de la pieza', () => {
    const con = (m: unknown): Estado => ({ ...estadoInicial(), artefactos: { [ARTEFACTO_REARMADO]: art({ cambio: true, [CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA]: m }) } })
    expect(resolucionDeLaVersion(con(RESOLUCION_DE_LA_VISTA_PREVIA), '1080p')).toBe('540p')
    for (const m of ['720p', '540', true, null]) expect(resolucionDeLaVersion(con(m), '1080p')).toBe('1080p')
    expect(resolucionDeLaVersion({ ...estadoInicial(), artefactos: {} }, '720p')).toBe('720p')
  })
})

describe('S4-14 (9) · `aplicar_cambio` por el motor deja (o no) la marca', () => {
  it('🔴 generado · encendida: el rearmado lleva la marca 540p; la línea y la pieza original no cambian su resolución', async () => {
    const e = await aplicado(conLlave(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), true), ANTERIOR, BUENA)
    expect(marca(e)).toBe('540p')
    expect((e.artefactos[ARTEFACTO_REARMADO].datos as { linea: LineaDeLaPieza }).linea.resolucion).toBe('720p')
    expect(resolucionDeLaVersion(e, '720p')).toBe('540p')
    expect(vistaPreviaDelCambio(e)).toMatchObject({ de_hitl: 'hitl-1', resolucion: '540p' })
  })
  it('🔴 generado · apagada (sin llave o con otra cosa): sin marca, la versión sale a la resolución de la pieza, como hoy', async () => {
    for (const pl of [conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), conLlave(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), 'si')]) {
      const e = await aplicado(pl, ANTERIOR, BUENA)
      expect(marca(e)).toBeUndefined()
      expect(resolucionDeLaVersion(e, '720p')).toBe('720p')
      expect(vistaPreviaDelCambio(e)).not.toHaveProperty('resolucion')
    }
  })
  it('🔴 grabado · encendida: el rearmado del cambio también lleva la marca (la lee `cortar_y_componer`)', async () => {
    const tr = (orden: number, desde: number, hasta: number) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x' })
    const ant: Estado = {
      ...estadoInicial(), ultimo: 12, pasos_ejecutados: 13,
      artefactos: {
        encargo: art({ brief: { texto: 'reel', red: 'tiktok', formato: 'reel' } }),
        material_grabado: art({ clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://b.test/t.mov', duracion_s: 40, tiene_audio: true, huella_del_original: 'h' }], faltantes: [], rango: { min: 5, max: 60 } }),
        lista_de_cortes: art({ linea: [tr(1, 0, 6), tr(2, 10, 16), tr(3, 20, 26)], encima: [], verificada: true }),
      },
    }
    const v = { camino: 'montaje', que_hace: ['quito la cocina'], lista: { linea: [tr(1, 0, 6), tr(2, 10, 16)], encima: [] } }
    expect(marca(await aplicado(conLlave(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR), true), ant, v))).toBe('540p')
    expect(marca(await aplicado(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR), ant, v))).toBeUndefined()
  })
})

describe('S4-14 (9) · la versión FINAL: lo que se hereda de la de 540p', () => {
  const PL = conLlave(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), true)
  it('🔴 arranca en «video» con lo de antes (el pedido, lo aplicado), sin la marca 540p y con la de la final; lo del video en adelante no se hereda', async () => {
    const vista = await aplicado(PL, ANTERIOR, BUENA)
    vista.artefactos.video = art({ compuesto: { compuesto: true, linea: LINEA } }) // lo que armó la de 540p
    const r = estadoParaLaFinal(PL, vista, 'hitl-previa')
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.ultimo).toBe(PL.pasos.findIndex((p) => p.clave === 'video') - 1)
    expect(r.estado.artefactos.video).toBeUndefined()
    expect(marca(r.estado)).toBeUndefined()
    expect(resolucionDeLaVersion(r.estado, '720p')).toBe('720p')
    expect(r.estado.artefactos[ARTEFACTO_REARMADO].datos).toMatchObject({ cambio: true, [CAMPO_FINAL_DE_LA_VISTA_PREVIA]: 'hitl-previa', linea: { clips: [{ n: 2 }, { n: 1 }] } })
    // llega a la bandeja como pieza de siempre (retira a las anteriores), no como otra vista previa
    expect(vistaPreviaDelCambio(r.estado)).toBeNull()
    expect(vistaPreviaDelCambio(vista)).not.toBeNull()
    const s = siguientePaso(r.estado, PL)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe('video')
  })
  it('🔴 una versión que no se armó a 540p no tiene final que armar', async () => {
    const r = estadoParaLaFinal(PL, await aplicado(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), ANTERIOR, BUENA), 'h')
    expect(r).toEqual({ ok: false, error: 'esa versión no se armó a 540p' })
  })
})

describe('S4-14 (9) · Aplicar una vista previa de 540p', () => {
  const HOY = '22222222-2222-4222-8222-222222222222'
  const PREVIA = '55555555-5555-4555-8555-555555555555'
  const PL = conLlave(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), true)
  const AHORA = () => new Date('2026-12-30T22:00:00Z')
  async function banco(o: { hoy?: string } = {}) {
    const vista = await aplicado(PL, ANTERIOR, BUENA)
    return new DbFalsa()
      .semilla('clients', [{ id: CLIENTE, name: 'C', config: {} }])
      .semilla('oficina_config', [{ id: 1, estado: 'encendida', familias_activas: ['video_mesa'], clientes_ensayo: [] }])
      .semilla('oficina_tipos_de_grupo', [{ tipo: 'video', familia: PL.familia, clase: PL.clase ?? null, pasos: PL.pasos, indicaciones: PL.indicaciones, limites: PL.limites, activo: true }])
      .semilla('hitl_queue', [
        { id: HOY, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: o.hoy ?? 'pending', client_id: CLIENTE, title: 'Pieza de hoy', metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } },
        { id: PREVIA, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, title: PREFIJO_DE_LA_VISTA_PREVIA + 'Pieza nueva', metadata: { parte_id: PARTE, brief_id: 'BRF-0003', vista_previa: { de_hitl: HOY, de_encargo: 'enc-1', resolucion: '540p' } } },
      ])
      .semilla('oficina_encargos', [
        { id: 'enc-1', hitl_queue_id: HOY, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: PL.familia, version_encargo: 1, estado: 'cerrado', gasto_usd: 2, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1' }, estado_del_motor: ANTERIOR },
        { id: 'enc-540', hitl_queue_id: PREVIA, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: PL.familia, version_encargo: 2, estado: 'cerrado', gasto_usd: 0.19, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1', rearmado: { desde_encargo: 'enc-1', desde_hitl: HOY, pedido_por: 'emilio', cambio: true, ronda: 1, pedido: 'El plato primero' } }, estado_del_motor: vista },
      ])
  }
  const puertos = (db: DbFalsa) => crearPuertos(db as never, { baseUrl: 'https://app.test', internalKey: 'k' }, (async () => new Response('{}', { status: 404 })) as typeof fetch)
  const fila = (db: DbFalsa, id: string) => db.tablas['hitl_queue'].find((h) => h.id === id)!
  const finales = (db: DbFalsa) => db.tablas['oficina_encargos'].filter((e) => e.id !== 'enc-1' && e.id !== 'enc-540')

  it('🔴 la de 540p NO queda vigente: se cierra, nace la final a la resolución de la pieza y la de hoy sigue pendiente', async () => {
    const db = await banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, puertos(db))
    expect(r.cuerpo).toMatchObject({ accion: 'aplicado_armando_la_final', la_pieza_de_hoy: HOY, la_pieza_sigue_pendiente: true })
    expect(fila(db, HOY).status).toBe('pending')
    expect(fila(db, PREVIA)).toMatchObject({ status: 'edited', decision: { vista_previa_aplicada: true, se_arma_la_final: true, de_hitl: HOY } })
    expect(finales(db)).toHaveLength(1)
    const [fin] = finales(db)
    expect(fin.sala_ref).toMatchObject({ rearmado: { desde_encargo: 'enc-540', desde_hitl: HOY, cambio: true, ronda: 1, final_de: PREVIA } })
    const e = fin.estado_del_motor as Estado
    expect(e.artefactos[ARTEFACTO_REARMADO].datos).toMatchObject({ [CAMPO_FINAL_DE_LA_VISTA_PREVIA]: PREVIA })
    expect(marca(e)).toBeUndefined()
    expect(resolucionDeLaVersion(e, '720p')).toBe('720p')
  })
  it('🔴 un segundo clic: 409 y no nace otra final', async () => {
    const db = await banco()
    await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, puertos(db))
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, puertos(db))
    expect(r.status).toBe(409)
    expect(finales(db)).toHaveLength(1)
  })
  it('🔴 dos clics A LA VEZ (los dos leen la vista previa pendiente): uno arma la final, el otro da 409; la vista previa queda cerrada, no vuelve a pendiente', async () => {
    const db = await banco()
    const rs = await Promise.all([1, 2].map(() => decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, puertos(db))))
    expect(rs.map((r) => r.cuerpo.accion ?? r.cuerpo.error).sort()).toEqual(['aplicado_armando_la_final', 'ya_decidida'])
    expect(finales(db)).toHaveLength(1)
    expect(fila(db, PREVIA).status).toBe('edited')
  })
  it('🔴 la de hoy ya se decidió: 409, la vista previa sigue pendiente y no nace nada', async () => {
    const db = await banco({ hoy: 'approved' })
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, puertos(db))
    expect(r).toMatchObject({ status: 409, cuerpo: { error: 'la_pieza_de_hoy_ya_se_decidio' } })
    expect(fila(db, PREVIA).status).toBe('pending')
    expect(finales(db)).toHaveLength(0)
  })
  it('🔴 la final no puede nacer: la vista previa vuelve a pendiente (con su marca, sin «aplicada») y la de hoy no se tocó', async () => {
    const db = await banco()
    const P = puertos(db)
    P.almacen.crearEncargo = async () => ({ ok: false, error: 'la base no responde' })
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA, P)
    expect(r).toMatchObject({ status: 409, cuerpo: { error: 'no_se_pudo_armar_la_final', detalle: 'la base no responde' } })
    expect(fila(db, PREVIA)).toMatchObject({ status: 'pending', metadata: { vista_previa: { resolucion: '540p' } } })
    expect((fila(db, PREVIA).metadata as { vista_previa: Record<string, unknown> }).vista_previa.aplicada).toBeUndefined()
    expect(fila(db, HOY).status).toBe('pending')
  })
  it('🔴 sin puertos (no hay con qué armar la final): 500 y nada cambia', async () => {
    const db = await banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'aplicar', reviewer: 'emilio' }, AHORA)
    expect(r.status).toBe(500)
    expect([fila(db, HOY).status, fila(db, PREVIA).status]).toEqual(['pending', 'pending'])
  })
  it('🔴 descartar una de 540p: como siempre (se cierra, la de hoy sigue), sin armar nada', async () => {
    const db = await banco()
    const r = await decidirVistaPrevia(db as never, { hitl_id: PREVIA, accion: 'descartar', reviewer: 'emilio' }, AHORA, puertos(db))
    expect(r.cuerpo).toMatchObject({ accion: 'descartado' })
    expect(fila(db, PREVIA).status).toBe('rejected')
    expect(finales(db)).toHaveLength(0)
  })
})

// ───── 🟡 CC5 21:53Z · c08 (el adaptador real) y su sonda (la final no vuelve a pagar)
describe('S4-14 (9) · 🟡 CC5 · el unidor de verdad y el gasto de la final', () => {
  it('🔴 c08 · el adaptador `unir` manda el lado corto 540 al unidor con «540p» (y 720 / 1080 como siempre)', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init?.body))); return new Response(new Uint8Array(Buffer.from('mp4')), { status: 200, headers: { 'content-type': 'video/mp4' } }) }) as unknown as typeof fetch
    const P = crearPuertos({} as never, { baseUrl: 'https://x.test', internalKey: 'k', runnerUrl: 'https://runner.test' }, f)
    const c = [{ url: 'https://b.test/c1.mp4', segundos: 3 }]
    for (const resolucion of ['540p', '720p', '1080p']) await P.video!.unir!({ clips: c, relacion: '9:16', resolucion })
    expect(cuerpos.map((x) => x.corto)).toEqual([540, 720, 1080])
  })
  it('🔴 (sonda de CC5) el paso «video» de la final reutiliza los clips ya pagados: no llama a enviar, cuesta US$ 0 y deja atrás el envío viejo', async () => {
    const PL = conLlave(conCambiosPorDentro(VIDEO_MESA_ENCENDIDA), true)
    const vista = await aplicado(PL, ANTERIOR, BUENA)
    vista.artefactos.video = art({ compuesto: { compuesto: true, linea: LINEA } })
    vista.artefactos.pedido_video = art({ pedido: { relacion: '9:16', resolucion: '720p' }, envio: { request_id: 'viejo' } })
    const r = estadoParaLaFinal(PL, vista, 'hitl-previa')
    if (!r.ok) throw new Error(r.error)
    // el envío viejo (el de la de 540p) no viaja a la final; el pedido sí
    expect((r.estado.artefactos.pedido_video.datos as Record<string, unknown>).envio).toBeUndefined()
    expect(r.estado.artefactos.pedido_video.datos).toMatchObject({ pedido: { resolucion: '720p' } })
    const s = siguientePaso(r.estado, PL)
    if (s.accion !== 'ejecutar') throw new Error('no ejecuta')
    let enviados = 0
    const guardados: unknown[] = []
    const P = { ahora: () => new Date('2026-12-30T22:00:00Z'), video: { enviar: async () => { enviados++; return { ok: false, error: 'no' } } }, almacen: { guardar: async (x: unknown) => { guardados.push(x); return { ok: true } } } } as unknown as Puertos
    const out = await enviarVideo(P, { ...enc(r.estado), id: 'enc-final', familia: PL.familia } as never, PL, s.paso)
    expect(out.fallido).toBeUndefined()
    expect(enviados).toBe(0)
    expect(JSON.stringify(out)).toContain('"rearmado":true')
    expect(JSON.stringify(out)).toContain('"costo_estimado_usd":0')
    expect(JSON.stringify(guardados)).not.toContain('viejo')
    expect(JSON.stringify(guardados)).toContain('reutilizado')
  })
})
