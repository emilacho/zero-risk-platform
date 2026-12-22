/**
 * M11 · «Pedir cambios» por dentro · parte 2 (pasos, siembra y aplicación, camino MONTAJE) · CC5. Apagado; encender = migración (decisión de Emilio).
 * Con las plantillas reales (VIDEO_MESA_ENCENDIDA = generado · VIDEO_GRABADO_BORRADOR = grabado) y el motor real (`siguientePaso`). US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { siguientePaso } from '../motor'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { estadoInicial, type Estado } from '../tipos'
import {
  aplicarElCambio, ARTEFACTO_CAMBIO_PEDIDO, cambiosPorDentroEncendidos, conCambiosPorDentro, estadoParaElCambio, leerCambio,
  PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO, TOPE_DE_INTERPRETAR_USD, type CambioPedido,
} from '../video/cambio'
import { revisarLineaEditada } from '../video/linea-editada'
import type { ListaDeCortes } from '../video/montajista'
import type { LineaDeLaPieza } from '../video/motor-composicion'

const LINEA = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 6 }],
  textos: [], cierre: null, subtitulos: null,
} as unknown as LineaDeLaPieza
const tramo = (orden: number, desde: number, hasta: number) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x' })
const LISTA = { duracion_s: null, linea: [tramo(1, 0, 4), tramo(2, 10, 16)], encima: [], gancho: null, cierre: null, notas: [], faltantes: [] } as unknown as ListaDeCortes
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const claves = (pl: { pasos: Array<{ clave: string }> }) => pl.pasos.map((p) => p.clave)

describe('encender (solo la migración)', () => {
  it('🔴 generado: los 2 pasos justo antes de `video`; llave; margen +4; tope + 2 × 0,45', () => {
    const pl = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
    const k = claves(pl)
    expect(k.slice(k.indexOf('video') - 2, k.indexOf('video') + 1)).toEqual([PASO_INTERPRETAR_CAMBIO, PASO_APLICAR_CAMBIO, 'video'])
    expect(cambiosPorDentroEncendidos(pl)).toBe(true)
    expect(cambiosPorDentroEncendidos(VIDEO_MESA_ENCENDIDA)).toBe(false)
    expect(pl.limites.margen).toBe(VIDEO_MESA_ENCENDIDA.limites.margen + 4)
    expect(pl.limites.tope_encargo_usd).toBeCloseTo(VIDEO_MESA_ENCENDIDA.limites.tope_encargo_usd + 2 * TOPE_DE_INTERPRETAR_USD, 6)
    expect(claves(VIDEO_MESA_ENCENDIDA)).not.toContain(PASO_INTERPRETAR_CAMBIO)
    expect(() => conCambiosPorDentro(pl)).toThrow(/ya tiene/)
  })
  it('🔴 grabado: antes de `verificar_cortes` (no antes de `video`)', () => {
    const k = claves(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR))
    expect(k.slice(k.indexOf('verificar_cortes') - 2, k.indexOf('verificar_cortes') + 1)).toEqual([PASO_INTERPRETAR_CAMBIO, PASO_APLICAR_CAMBIO, 'verificar_cortes'])
  })
  it('🔴 en un encargo de siempre los pasos del cambio NO corren (sin `cambio_pedido`)', () => {
    const pl = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
    const i = pl.pasos.findIndex((p) => p.clave === PASO_INTERPRETAR_CAMBIO)
    const s = siguientePaso({ ...estadoInicial(), ultimo: i - 1, pasos_ejecutados: i }, pl)
    expect(s.accion === 'ejecutar' ? s.paso.clave : s.accion).not.toBe(PASO_INTERPRETAR_CAMBIO)
    expect(s.accion === 'ejecutar' ? s.paso.clave : s.accion).not.toBe(PASO_APLICAR_CAMBIO)
  })
})

describe('la siembra', () => {
  const pl = conCambiosPorDentro(VIDEO_MESA_ENCENDIDA)
  const anterior: Estado = {
    ...estadoInicial(), ultimo: 20, pasos_ejecutados: 21,
    artefactos: {
      guion: art({ texto: 'g' }),
      pedido_video: art({ planos: 2, envio: { viejo: true } }),
      video: art({ compuesto: { compuesto: true, linea: LINEA } }),
      entrega: art({ x: 1 }),
    },
  }
  it('🔴 hereda lo de antes, NO lo de después; quita el envío viejo; siembra el pedido; arranca en interpretar', () => {
    const r = estadoParaElCambio(pl, anterior, { pedido: '  acorta el gancho ', desde_encargo: 'enc-1' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const a = r.estado.artefactos
    expect(a.guion).toBeDefined()
    expect(a.video).toBeUndefined()
    expect(a.entrega).toBeUndefined()
    expect(a.pedido_video.datos).toEqual({ planos: 2 })
    expect(a[ARTEFACTO_CAMBIO_PEDIDO].datos).toMatchObject({ hay: true, pedido: 'acorta el gancho', desde_encargo: 'enc-1', tipo: 'generado', linea_vigente: LINEA })
    expect(r.estado.gasto_usd).toBe(0)
    const s = siguientePaso(r.estado, pl)
    expect(s.accion === 'ejecutar' ? s.paso.clave : s.accion).toBe(PASO_INTERPRETAR_CAMBIO)
  })
  it('🔴 sin línea guardada / sin lista / sin los pasos: error con su razón (nunca inventa)', () => {
    expect(estadoParaElCambio(pl, { ...anterior, artefactos: {} }, { pedido: 'x', desde_encargo: 'e' })).toEqual({ ok: false, error: 'la pieza no guardó su línea de tiempo' })
    expect(estadoParaElCambio(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR), anterior, { pedido: 'x', desde_encargo: 'e' })).toEqual({ ok: false, error: 'la pieza no guardó su lista de cortes' })
    expect(estadoParaElCambio(VIDEO_MESA_ENCENDIDA, anterior, { pedido: 'x', desde_encargo: 'e' })).toMatchObject({ ok: false })
    // 🟡 CC6 p8 · una lista guardada pero VACÍA tampoco es una lista vigente: va a la mesa
    expect(estadoParaElCambio(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR), { ...anterior, artefactos: { lista_de_cortes: art({ ...(LISTA as unknown as Record<string, unknown>), linea: [] }) } }, { pedido: 'x', desde_encargo: 'e' })).toEqual({ ok: false, error: 'la pieza no guardó su lista de cortes' })
  })
  it('🔴 grabado: siembra la lista vigente', () => {
    const r = estadoParaElCambio(conCambiosPorDentro(VIDEO_GRABADO_BORRADOR), { ...anterior, artefactos: { lista_de_cortes: art(LISTA as unknown as Record<string, unknown>) } }, { pedido: 'x', desde_encargo: 'e' })
    expect(r.ok && (r.estado.artefactos[ARTEFACTO_CAMBIO_PEDIDO].datos as unknown as CambioPedido).lista_vigente?.linea.length).toBe(2)
  })
})

describe('aplicar (lo exacto)', () => {
  const revisar = (o: LineaDeLaPieza, ed: unknown) => revisarLineaEditada(o, ed) as never
  const sinErrores = () => ({ errores: [], avisos: [] })
  const sGen: CambioPedido = { hay: true, pedido: 'p', desde_encargo: 'enc-1', tipo: 'generado', linea_vigente: LINEA }
  it('🔴 generado bien: `rearmado` con la línea revisada y «qué cambió» en código', () => {
    const c = leerCambio({ camino: 'montaje', que_hace: ['acorto'], linea: { clips: [{ n: 2, cortar_a_s: 3 }, { n: 1, cortar_a_s: 4 }] } }, 'generado')
    const r = aplicarElCambio(c, sGen, { revisar, verificar: sinErrores })
    expect(r).toMatchObject({ aplicado: true, rearmado: { desde_encargo: 'enc-1', cambio: true }, que_cambio: ['cambió el orden de los planos: 2, 1', 'plano 2: de 6 s a 3 s', 'duración: de 10 s a 7 s'] })
    expect(r.aplicado && (r.rearmado.linea as LineaDeLaPieza).clips[0].url).toBe('https://b.test/2.mp4')
  })
  it('🔴 generado: alargar un clip pagado o uno que no existe → errores (vuelve al editor)', () => {
    expect(aplicarElCambio(leerCambio({ camino: 'montaje', que_hace: ['x'], linea: { clips: [{ n: 1, cortar_a_s: 9 }] } }, 'generado'), sGen, { revisar, verificar: sinErrores }).aplicado).toBe(false)
    expect(aplicarElCambio(leerCambio({ camino: 'montaje', que_hace: ['x'], linea: { clips: [{ n: 7, cortar_a_s: 1 }] } }, 'generado'), sGen, { revisar, verificar: sinErrores }).aplicado).toBe(false)
  })
  it('🔴 grabado: lo que `verificar` rechaza no se aplica; lo que pasa trae la lista', () => {
    const s: CambioPedido = { hay: true, pedido: 'p', desde_encargo: 'e', tipo: 'grabado', lista_vigente: LISTA }
    const c = leerCambio({ camino: 'montaje', que_hace: ['quito'], lista: { linea: [tramo(1, 0, 4)] } }, 'grabado')
    expect(aplicarElCambio(c, s, { revisar, verificar: () => ({ errores: ['corto'], avisos: [] }) })).toEqual({ aplicado: false, errores: ['corto'] })
    expect(aplicarElCambio(c, s, { revisar, verificar: sinErrores })).toMatchObject({ aplicado: true, que_cambio: ['se quitó el tramo 2 (toma, 10–16 s)', 'duración: de 10 s a 4 s'] })
  })
  it('🔴 encargo / mesa / respuesta ilegible: no se aplica nada', () => {
    expect(aplicarElCambio(leerCambio({ camino: 'mesa', que_hace: ['x'], motivo: 'm' }, 'generado'), sGen, { revisar, verificar: sinErrores })).toMatchObject({ aplicado: false, camino: 'mesa' })
    expect(aplicarElCambio({ ok: false, error: 'e' }, sGen, { revisar, verificar: sinErrores })).toEqual({ aplicado: false, errores: ['e'] })
  })
})
