/**
 * M11 · «Pedir cambios» por dentro · cableado en la producción de video (pedido al editor, lectura, aplicar) + el motor real · CC5. US$ 0, sin red.
 * Sembrado con `estadoParaElCambio` sobre la plantilla encendida (`conCambiosPorDentro`); el paso de código va por `ejecutarCodigoV` (el de verdad).
 */
import { describe, expect, it } from 'vitest'
import { registrarPaso, siguientePaso } from '../motor'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import type { Puertos } from '../puertos'
import { ARTEFACTO_REARMADO, estadoInicial, type Encargo, type Estado, type Plantilla } from '../tipos'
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
  it('🔴 encargo o mesa: no se gasta nada más; falla con la propuesta (su salida espera la decisión de Lenovo)', async () => {
    const { out } = await hastaAplicar(sembrado(), { camino: 'encargo', que_hace: ['falta la toma del chef'], encargo: { que: 'el chef sirviendo', para_que: 'el plato primero' } })
    expect(out.fallido).toMatch(/un encargo: hace falta cotizar/)
    expect(out.res.costo_usd).toBe(0)
  })
  it('🔴 en un encargo de siempre, `aplicar_cambio` sin pedido no inventa nada', async () => {
    const out = await ejecutarCodigoV({} as Puertos, enc({ ...estadoInicial(), artefactos: {} }), PL, PL.pasos[I + 1])
    expect(out.fallido).toBe('no hay pedido de cambio que aplicar')
    expect(armarPedidoV(PL.pasos[I], { ...estadoInicial(), artefactos: {} }, undefined, PL)).toBeNull()
  })
})
