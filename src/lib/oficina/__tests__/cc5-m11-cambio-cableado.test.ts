/**
 * M11 · «Pedir cambios» por dentro · cableado en la producción de video (pedido al editor, lectura, aplicar) + el motor real · CC5. US$ 0, sin red.
 * Sembrado con `estadoParaElCambio` sobre la plantilla encendida (`conCambiosPorDentro`); el paso de código va por `ejecutarCodigoV` (el de verdad).
 */
import { describe, expect, it } from 'vitest'
import { registrarPaso, siguientePaso } from '../motor'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Encargo, Puertos } from '../puertos'
import { ARTEFACTO_REARMADO, estadoInicial, type Estado, type Plantilla } from '../tipos'
import { ARTEFACTO_CAMBIO, conCambiosPorDentro, estadoParaElCambio, PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO } from '../video/cambio'
import type { LineaDeLaPieza } from '../video/motor-composicion'

const LINEA = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 6 }],
  textos: [], cierre: null, subtitulos: null,
} as unknown as LineaDeLaPieza
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const PL: Plantilla = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
const I = PL.pasos.findIndex((p) => p.clave === PASO_INTERPRETAR_CAMBIO)
const ANTERIOR: Estado = {
  ...estadoInicial(), ultimo: 20, pasos_ejecutados: 21,
  artefactos: {
    encargo: art({ brief: { texto: 'reel del encocado', red: 'instagram', formato: 'reel' } }),
    video: art({ compuesto: { compuesto: true, linea: LINEA } }),
    [ARTEFACTO_REARMADO]: art({ linea: LINEA, desde_encargo: 'mas-viejo' }),
  },
}
const sembrado = () => {
  const r = estadoParaElCambio(PL, ANTERIOR, { pedido: 'El plato primero', desde_encargo: 'enc-1' })
  if (!r.ok) throw new Error(r.error)
  return r.estado
}
const enc = (e: Estado) => ({ id: 'enc-2', client_id: 'c', estado_del_motor: e, dry_run: false }) as unknown as Encargo
/** la respuesta del editor → interpretar registrado → aplicar ejecutado y registrado */
async function hastaAplicar(e0: Estado, v: Record<string, unknown>) {
  const s = siguientePaso(e0, PL)
  if (s.accion !== 'ejecutar' || s.paso.clave !== PASO_INTERPRETAR_CAMBIO) throw new Error(`esperaba interpretar: ${JSON.stringify(s)}`)
  const e1 = registrarPaso(e0, PL, s.indice, { ...procesarValorV(s.paso, v, e0, PL)!.res, costo_usd: 0.19 })
  const s2 = siguientePaso(e1, PL)
  if (s2.accion !== 'ejecutar' || s2.paso.clave !== PASO_APLICAR_CAMBIO) throw new Error(`esperaba aplicar: ${JSON.stringify(s2)}`)
  const out = await ejecutarCodigoV({} as Puertos, enc(e1), PL, s2.paso)
  return { out, e2: out.fallido ? null : registrarPaso(e1, PL, s2.indice, out.res) }
}
const BUENA = { camino: 'montaje', que_hace: ['pongo el plato primero'], linea: { clips: [{ n: 2, cortar_a_s: 6 }, { n: 1, cortar_a_s: 4 }], textos: [] } }

describe('el cambio por dentro, por el motor', () => {
  it('🔴 la siembra no hereda la marca de rearmado de una versión anterior (si no, el motor saltaría al editor)', () => {
    const e = sembrado()
    expect(e.artefactos[ARTEFACTO_REARMADO]).toBeUndefined()
    const s = siguientePaso(e, PL)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe(PASO_INTERPRETAR_CAMBIO)
  })
  it('🔴 el pedido al editor: el texto del dueño tal cual, la línea vigente y el contrato', () => {
    const p = armarPedidoV(PL.pasos[I], sembrado(), undefined, PL)
    expect(p?.esquema).toBe('cambio_montaje.v1')
    expect(p?.task).toContain('«El plato primero»')
    expect(p?.task).toContain('1 · 4 s → 2 · 6 s')
    expect(p?.images).toEqual([])
  })
  it('🔴 montaje bueno: `rearmado` con la línea nueva → el motor sigue a `video` (salta agentes y jefatura); «qué cambió» en código; US$ 0 en aplicar', async () => {
    const { out, e2 } = await hastaAplicar(sembrado(), BUENA)
    expect(out.fallido).toBeUndefined()
    expect(out.res.costo_usd).toBe(0)
    expect(e2!.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: true, que_cambio: ['cambió el orden de los planos: 2, 1'] })
    expect((e2!.artefactos[ARTEFACTO_REARMADO].datos as { linea: LineaDeLaPieza; desde_encargo: string }).linea.clips.map((c) => c.url)).toEqual(['https://b.test/2.mp4', 'https://b.test/1.mp4'])
    const s = siguientePaso(e2!, PL)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe('video')
    expect(e2!.gasto_usd).toBe(0.19)
  })
  it('🔴 una propuesta que no pasa vuelve UNA vez al editor con los errores; la segunda que no pasa → falla visible', async () => {
    const mala = { camino: 'montaje', que_hace: ['alargo'], linea: { clips: [{ n: 1, cortar_a_s: 9 }] } }
    const { out, e2 } = await hastaAplicar(sembrado(), mala)
    expect(out.fallido).toBeUndefined()
    expect(e2!.fichas.some((f) => f.donde === 'cambio' && f.gravedad === 'bloquea' && f.estado === 'abierta')).toBe(true)
    const s = siguientePaso(e2!, PL)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe(PASO_INTERPRETAR_CAMBIO)
    if (s.accion !== 'ejecutar') return
    expect(armarPedidoV(s.paso, e2!, undefined, PL)?.task).toMatch(/9/)
    const e3 = registrarPaso(e2!, PL, s.indice, { ...procesarValorV(s.paso, mala, e2!, PL)!.res, costo_usd: 0.19, vuelta: s.vuelta })
    const s3 = siguientePaso(e3, PL)
    expect(s3.accion === 'ejecutar' && s3.paso.clave).toBe(PASO_APLICAR_CAMBIO)
    if (s3.accion !== 'ejecutar') return
    const out3 = await ejecutarCodigoV({} as Puertos, enc(e3), PL, s3.paso)
    expect(out3.fallido).toMatch(/^el cambio pedido no se pudo aplicar/)
  })
  it('🔴 encargo o mesa: no se gasta nada más; el encargo se COTIZA (Lenovo 22-dic 01:15Z: estado `cotizado`, no es fallo)', async () => {
    const { out } = await hastaAplicar(sembrado(), { camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } })
    expect(out.fallido).toBeUndefined()
    expect(out.cotizado).toMatch(/propone un encargo/)
    expect(out.res.costo_usd).toBe(0)
    expect(out.res.artefacto).toMatchObject({ aplicado: 'cotizado', cotizacion: { camino: 'encargo', encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' }, tope_usd: PL.limites.tope_encargo_usd, desde_hitl: null } })
    const { out: mesa } = await hastaAplicar(sembrado(), { camino: 'mesa', que_hace: ['cambia el concepto'], motivo: 'el dueño pide otra historia' })
    expect(mesa.cotizado).toMatch(/propone una mesa/)
    expect(mesa.res.artefacto).toMatchObject({ cotizacion: { camino: 'mesa', motivo: 'el dueño pide otra historia' } })
  })
  it('🔴 grabado: la lista nueva llega a `lista_de_cortes` (la que verifica y corta el grabado) y el motor sigue a `verificar_cortes`', async () => {
    const PG = conCambiosPorDentro(VIDEO_GRABADO_BORRADOR)
    const tr = (orden: number, desde: number, hasta: number) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x' })
    const ant: Estado = {
      ...estadoInicial(), ultimo: 12, pasos_ejecutados: 13,
      artefactos: {
        encargo: art({ brief: { texto: 'reel', red: 'tiktok', formato: 'reel' } }),
        material_grabado: art({ clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://b.test/t.mov', duracion_s: 40, tiene_audio: true, huella_del_original: 'h' }], faltantes: [], rango: { min: 5, max: 60 } }),
        lista_de_cortes: art({ linea: [tr(1, 0, 6), tr(2, 10, 16), tr(3, 20, 26)], encima: [], verificada: true }),
      },
    }
    const r = estadoParaElCambio(PG, ant, { pedido: 'Quita lo de la cocina', desde_encargo: 'enc-1' })
    if (!r.ok) throw new Error(r.error)
    const s = siguientePaso(r.estado, PG)
    if (s.accion !== 'ejecutar' || s.paso.clave !== PASO_INTERPRETAR_CAMBIO) throw new Error('esperaba interpretar')
    expect(armarPedidoV(s.paso, r.estado, undefined, PG)?.task).toContain('## El material grabado (1 clips)')
    const e1 = registrarPaso(r.estado, PG, s.indice, { ...procesarValorV(s.paso, { camino: 'montaje', que_hace: ['quito la cocina'], lista: { linea: [tr(1, 0, 6), tr(2, 10, 16)], encima: [] } }, r.estado, PG)!.res, costo_usd: 0.2 })
    const s2 = siguientePaso(e1, PG)
    if (s2.accion !== 'ejecutar') throw new Error('esperaba aplicar')
    const out = await ejecutarCodigoV({} as Puertos, enc(e1), PG, s2.paso)
    expect(out.fallido).toBeUndefined()
    const e2 = registrarPaso(e1, PG, s2.indice, out.res)
    expect((e2.artefactos.lista_de_cortes.datos as { linea: unknown[] }).linea).toHaveLength(2)
    expect(r.estado.artefactos.lista_de_cortes).toBeUndefined() // la vieja no viaja (la produce verificar_cortes, después del cambio); queda solo en lista_vigente
    expect(e2.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: true, que_cambio: ['se quitó el tramo 3 (toma, 20–26 s)', 'duración: de 18 s a 12 s'] })
    const s3 = siguientePaso(e2, PG)
    expect(s3.accion === 'ejecutar' && s3.paso.clave).toBe('verificar_cortes')
  })
  it('🔴 en un encargo de siempre, `aplicar_cambio` sin pedido no inventa nada', async () => {
    const out = await ejecutarCodigoV({} as Puertos, enc({ ...estadoInicial(), artefactos: {} }), PL, PL.pasos[I + 1])
    expect(out.fallido).toBe('no hay pedido de cambio que aplicar')
    expect(armarPedidoV(PL.pasos[I], { ...estadoInicial(), artefactos: {} }, undefined, PL)).toBeNull()
  })
})
