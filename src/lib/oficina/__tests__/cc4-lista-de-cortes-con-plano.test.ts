/**
 * 16-dic · CC4 · el campo opcional `plano` en cada tramo de `lista_de_cortes.v1` (acordado con CC1 en la DECISIÓN de Emilio «el editor trabaja con los
 * documentos de la mesa», después de publicar #1372). Con `plano`, los cuadros de la mirada salen del tiempo REAL del corte; sin `plano`, todo igual.
 * US$ 0: puertos falsos.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { procesarSalida } from '../salida'
import type { Paso, Plantilla } from '../tipos'
import type { Plano } from '../video/guion'
import { esNumeroDePlano, leerListaDeCortes, planosConElTiempoDelCorte, planosParaLosCuadros, VERSION_DE_LA_LISTA_DE_CORTES } from '../video/cortes'
import { CONTRATO_MONTAJE, ESQUEMA_MONTAJE, PASO_MONTAR, leerListaDeCortes as leerDelEditor } from '../video/montajista'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { crearMemoria } from './memoria'

const GRABADO_PASOS = VIDEO_GRABADO_BORRADOR.pasos
const P = (n: number, desde: number, hasta: number): Plano => ({ n, desde, hasta, se_ve: `plano ${n}` })
/** el guion escribe 3 planos de 4 s; el editor monta con las frases reales */
const GUION = [P(1, 0, 4), P(2, 4, 8), P(3, 8, 12)]
const tramo = (orden: number, desde: number, hasta: number, extra: Record<string, unknown> = {}) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x', dice: null, ...extra })
const SIN_PLANO = { version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: 9.5, linea: [tramo(1, 10, 12.5), tramo(2, 30, 36.1), tramo(3, 50, 50.9)], encima: [], gancho: null, cierre: null }

describe('leer la lista (cortes.ts): `plano` es opcional', () => {
  it('🔑 sin `plano` la lista sale IGUAL que antes: ningún tramo gana la clave', () => {
    const r = leerListaDeCortes(SIN_PLANO)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    for (const c of r.lista.linea) expect('plano' in c).toBe(false)
    expect(r.lista.linea.map((c) => [c.orden, c.desde, c.hasta])).toEqual([[1, 10, 12.5], [2, 30, 36.1], [3, 50, 50.9]])
  })
  it('con `plano` lo guarda tal cual', () => {
    const r = leerListaDeCortes({ ...SIN_PLANO, linea: [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 2 }), tramo(3, 50, 50.9)] })
    expect(r.ok && r.lista.linea.map((c) => c.plano)).toEqual([1, 2, undefined])
  })
  it('🔴 un `plano` que no es entero desde 1 se nombra (no se adivina); `null` es como no ponerlo', () => {
    for (const malo of [0, -1, 1.5, '2', true, Number.NaN]) {
      const r = leerListaDeCortes({ ...SIN_PLANO, linea: [tramo(1, 10, 12.5, { plano: malo })] })
      expect(r.ok, String(malo)).toBe(false)
      if (!r.ok) expect(r.errores).toEqual(['corte 1: `plano` es el número del plano del guion (entero desde 1)'])
    }
    const n = leerListaDeCortes({ ...SIN_PLANO, linea: [tramo(1, 10, 12.5, { plano: null })] })
    expect(n.ok && 'plano' in n.lista.linea[0]).toBe(false)
    expect([1, 7].every(esNumeroDePlano)).toBe(true)
  })
})

describe('leer la lista que escribe el editor (montajista.ts)', () => {
  it('🔑 guarda `plano` (también «2» en texto, como los demás números); sin `plano` no agrega la clave', () => {
    const l = leerDelEditor({ linea: [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: '2' }), tramo(3, 50, 50.9)] })
    expect(l.linea.map((c) => c.plano)).toEqual([1, 2, undefined])
    expect('plano' in l.linea[2]).toBe(false)
  })
  it('🔴 lo que no es un plano (0, 1.5, «x») se descarta; el tramo sigue', () => {
    const l = leerDelEditor({ linea: [tramo(1, 10, 12.5, { plano: 0 }), tramo(2, 30, 36.1, { plano: 1.5 }), tramo(3, 50, 50.9, { plano: 'x' })] })
    expect(l.linea).toHaveLength(3)
    for (const c of l.linea) expect('plano' in c).toBe(false)
  })
  it('el contrato le muestra al editor el campo y para qué sirve', () => {
    expect(JSON.parse(CONTRATO_MONTAJE.slice(0, CONTRATO_MONTAJE.indexOf('  ('))).linea[0].plano).toBe(1)
    expect(CONTRATO_MONTAJE).toContain('plano = el número del plano del guion que cumple ese tramo')
  })
})

describe('los planos con el tiempo del corte', () => {
  it('🔑 ningún tramo con `plano` → los MISMOS planos (el mismo arreglo), nada movido', () => {
    const r = leerListaDeCortes(SIN_PLANO)
    if (!r.ok) throw new Error('lista')
    const x = planosConElTiempoDelCorte(GUION, r.lista)
    expect(x.planos).toBe(GUION)
    expect(x).toEqual({ planos: GUION, movidos: [], fuera_del_guion: [] })
  })
  it('🔑 cada plano va de su primer tramo al último, en segundos del reel y en el orden de la línea', () => {
    // la línea llega desordenada: el orden manda (2,5 + 6,1 + 0,9 = 9,5 s)
    const linea = [tramo(3, 50, 50.9, { plano: 3 }), tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 2 })]
    const x = planosConElTiempoDelCorte(GUION, { linea } as never)
    expect(x.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 2.5], [2, 2.5, 8.6], [3, 8.6, 9.5]])
    expect(x.movidos).toEqual([1, 2, 3])
    // lo demás del plano no cambia, y el guion original no se toca
    expect(x.planos[1].se_ve).toBe('plano 2')
    expect(GUION[1]).toEqual(P(2, 4, 8))
  })
  it('dos tramos del mismo plano lo cubren entero, aunque haya un tramo sin plano en medio', () => {
    const linea = [tramo(1, 0, 2, { plano: 1 }), tramo(2, 0, 1), tramo(3, 0, 3, { plano: 1 }), tramo(4, 0, 2, { plano: 2 })]
    const x = planosConElTiempoDelCorte(GUION, { linea } as never)
    expect(x.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 6], [2, 6, 8], [3, 8, 12]])
    expect(x.movidos).toEqual([1, 2])
  })
  it('🔴 un plano que el guion no tiene no mueve nada y se devuelve aparte', () => {
    const linea = [tramo(1, 0, 2, { plano: 9 }), tramo(2, 0, 3, { plano: 2 }), tramo(3, 0, 1, { plano: 9 })]
    const x = planosConElTiempoDelCorte(GUION, { linea } as never)
    expect(x.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 4], [2, 2, 5], [3, 8, 12]])
    expect(x.fuera_del_guion).toEqual([9])
  })
  it('un tramo sin tiempos legibles no suma segundos', () => {
    const linea = [tramo(1, Number.NaN, 2, { plano: 1 }), tramo(2, 5, 4, { plano: 1 }), tramo(3, 0, 3, { plano: 2 })]
    const x = planosConElTiempoDelCorte(GUION, { linea } as never)
    expect(x.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 4], [2, 0, 3], [3, 8, 12]])
  })
  it('desde lo guardado: sin lista, ilegible o sin `plano` → los del guion', () => {
    expect(planosParaLosCuadros(GUION, undefined).planos).toBe(GUION)
    expect(planosParaLosCuadros(GUION, { linea: 'no' }).planos).toBe(GUION)
    const { version: _v, ...guardada } = SIN_PLANO
    expect(planosParaLosCuadros(GUION, { ...guardada, verificada: true }).planos).toBe(GUION)
    const con = planosParaLosCuadros(GUION, { ...guardada, verificada: true, linea: [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 2 }), tramo(3, 50, 50.9, { plano: 3 })] })
    expect(con.planos.map((p) => [p.desde, p.hasta])).toEqual([[0, 2.5], [2.5, 8.6], [8.6, 9.5]])
  })
})

describe('el paso `cuadros_video` (por el motor, puertos falsos)', () => {
  const PASO: Paso = { clave: 'cuadros_video', tipo: 'codigo', quien: 'sala', funcion: 'cuadros_video', entrada: ['video', 'guion'], salida_artefacto: 'cuadros_video', tope_usd: 0 } as Paso
  const encargo = (lista: unknown, planos: Plano[] = GUION) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_grabado', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 7, gasto_usd: 0, vueltas: {}, fichas: [],
      artefactos: {
        video: { version: 1, version_consumida: 0, datos: { video_url: 'https://bucket.test/reel.mp4' } },
        guion: { version: 1, version_consumida: 0, datos: { planos, segundos: 12, audio: '' } },
        ...(lista ? { lista_de_cortes: { version: 1, version_consumida: 0, datos: lista } } : {}),
      },
    },
  })
  async function correr(lista: unknown, planos: Plano[] = GUION, senales: unknown = undefined) {
    const M = crearMemoria({})
    const pedidos: Plano[][] = []
    M.P.descargar = async () => Buffer.from('mp4')
    M.P.sacarCuadros = async (_b, planos) => { pedidos.push(planos); return { duracion_s: 9.5, cuadros: planos.map((p) => ({ plano: p.n, segundo: (p.desde + p.hasta) / 2, bytes: Buffer.from('jpg') })), ...(senales ? { senales } : {}) } as never }
    const s = await ejecutarCodigoV(M.P, encargo(lista, planos) as never, VIDEO_GRABADO_BORRADOR as Plantilla, PASO)
    return { s, pedidos, art: s.res.artefacto as Record<string, unknown> }
  }
  const { version: _v, ...guardada } = SIN_PLANO

  it('🔑 sin `plano` en la lista (o sin lista): el sacador recibe los planos del guion, como antes, y el artefacto no gana claves', async () => {
    for (const l of [undefined, { ...guardada, verificada: true }]) {
      const { pedidos, art } = await correr(l)
      expect(pedidos).toEqual([GUION])
      expect(art.hay_cuadros).toBe(true)
      expect('planos_con_tiempo_del_corte' in art).toBe(false)
      expect('planos_fuera_del_guion' in art).toBe(false)
    }
  })
  it('🔑 con `plano`: los cuadros caen en el tiempo real de cada plano y el artefacto dice cuáles se movieron', async () => {
    const { pedidos, art } = await correr({ ...guardada, verificada: true, linea: [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 2 }), tramo(3, 50, 50.9, { plano: 3 })] })
    expect(pedidos[0].map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 2.5], [2, 2.5, 8.6], [3, 8.6, 9.5]])
    expect((art.cuadros as Array<{ plano: number; segundo: number }>).map((c) => [c.plano, c.segundo])).toEqual([[1, 1.25], [2, 5.55], [3, 9.05]])
    expect(art.planos_con_tiempo_del_corte).toEqual([1, 2, 3])
  })
  it('🔴 un plano que el guion no tiene queda anotado en el artefacto', async () => {
    const { art } = await correr({ ...guardada, verificada: true, linea: [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 7 })] })
    expect(art.planos_fuera_del_guion).toEqual([7])
    expect(art.planos_con_tiempo_del_corte).toEqual([1])
  })
  it('🔴 la medida «pidió movimiento y quedó quieto» se compara con el largo REAL del plano', async () => {
    // el plano 2 pide movimiento y quedó quieto 3 s: contra los 4 s del guion es «quieto» (3 ≥ 2,4); contra sus 6,1 s reales, no (3 < 3,66)
    const conMovimiento = GUION.map((p) => (p.n === 2 ? { ...p, movimiento: 'la cámara se acerca despacio al plato' } : p))
    const senales = { medidas: null, por_plano: [{ plano: 2, congelado_s: 3 }] }
    const linea = [tramo(1, 10, 12.5, { plano: 1 }), tramo(2, 30, 36.1, { plano: 2 }), tramo(3, 50, 50.9, { plano: 3 })]
    const quieto = (s: Awaited<ReturnType<typeof correr>>['s']) => (s.res.fichas ?? []).filter((f) => /quedó quieto/.test(f.que ?? ''))
    expect(quieto((await correr({ ...guardada, verificada: true }, conMovimiento, senales)).s)).toHaveLength(1)
    expect(quieto((await correr({ ...guardada, verificada: true, linea }, conMovimiento, senales)).s)).toHaveLength(0)
  })
})

/**
 * 16-dic 19:15Z · 🔴 de CC6: el contrato pedía `plano` y el FORMATO (`lista_de_cortes.v1` en salida.ts) lo rechazaba («campo no permitido»): el editor
 * que obedecía caía en falla visible. Esta prueba recorre el camino REAL con la respuesta en texto del editor: formato → `montar` → `verificar_cortes`
 * → `cuadros_video`. Ninguna lista armada a mano.
 */
describe('el camino real: la respuesta del editor con `plano` llega a los cuadros', () => {
  const respuesta = (linea: unknown[]) => JSON.stringify({ duracion_s: 9.5, linea, encima: [], gancho: null, cierre: null, notas: [], faltantes: [] })
  const conPlano = [
    { orden: 1, video_id: 'toma', desde: 10, hasta: 12.5, para_que: 'gancho', dice: 'hola', plano: 1 },
    { orden: 2, video_id: 'toma', desde: 30, hasta: 36.1, para_que: 'dato', plano: 2 },
    { orden: 3, video_id: 'toma', desde: 50, hasta: 50.9, para_que: 'cierre', plano: 3 },
  ]
  const montar = GRABADO_PASOS.find((p) => p.clave === PASO_MONTAR)!
  const verificar = GRABADO_PASOS.find((p) => p.clave === 'verificar_cortes')!
  const cuadros = GRABADO_PASOS.find((p) => p.clave === 'cuadros_video')!

  it('🔴 el formato acepta `plano` (entero desde 1) y rechaza 0; sin `plano` también pasa', () => {
    expect(ESQUEMA_MONTAJE).toBe('lista_de_cortes.v1')
    const r = procesarSalida(respuesta(conPlano), ESQUEMA_MONTAJE, 1, 0)
    expect(r.ok).toBe(true)
    if (r.ok) expect((r.valor.linea as Array<{ plano?: number }>).map((c) => c.plano)).toEqual([1, 2, 3])
    expect(procesarSalida(respuesta(conPlano.map(({ plano: _p, ...c }) => c)), ESQUEMA_MONTAJE, 1, 0).ok).toBe(true)
    expect(procesarSalida(respuesta([{ ...conPlano[0], plano: 0 }]), ESQUEMA_MONTAJE, 1, 0).ok).toBe(false)
  })

  it('🔑 formato → montar → verificar_cortes → cuadros_video: los cuadros caen en el tiempo real de cada plano', async () => {
    const r = procesarSalida(respuesta(conPlano), ESQUEMA_MONTAJE, 1, 0)
    if (!r.ok) throw new Error(JSON.stringify(r))
    const M = crearMemoria({})
    const estado = {
      ultimo: 1, pasos_ejecutados: 6, gasto_usd: 0, vueltas: {}, fichas: [],
      artefactos: {
        material_grabado: { version: 1, version_consumida: 0, datos: { clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://bucket.test/toma.mov', duracion_s: 60, tiene_audio: true }], faltantes: [], rango: { min: 5, max: 60 } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: GUION, segundos: 12, audio: '' } },
        video: { version: 1, version_consumida: 0, datos: { video_url: 'https://bucket.test/reel.mp4' } },
      } as Record<string, { version: number; version_consumida: number; datos: unknown }>,
    }
    // montar: lo que el motor guarda de la respuesta del editor
    const m = procesarValorV(montar, r.valor, estado as never, VIDEO_GRABADO_BORRADOR as Plantilla)
    const lista = m!.res.artefacto as Record<string, unknown>
    expect((lista.linea as Array<{ plano?: number }>).map((c) => c.plano)).toEqual([1, 2, 3])
    estado.artefactos.lista_de_cortes = { version: 1, version_consumida: 0, datos: lista }
    // verificar_cortes: pasa y conserva `plano`
    const enc = { id: 'enc-1', client_id: 'cli-1', familia: 'video_grabado', dry_run: false, estado_del_motor: estado }
    const v = await ejecutarCodigoV(M.P, enc as never, VIDEO_GRABADO_BORRADOR as Plantilla, verificar)
    const verificada = v.res.artefacto as Record<string, unknown>
    expect(verificada.verificada, JSON.stringify(verificada.errores)).toBe(true)
    estado.artefactos.lista_de_cortes = { version: 2, version_consumida: 0, datos: verificada }
    // cuadros_video: el sacador recibe los planos con el tiempo real
    const pedidos: Plano[][] = []
    M.P.descargar = async () => Buffer.from('mp4')
    M.P.sacarCuadros = async (_b, planos) => { pedidos.push(planos); return { duracion_s: 9.5, cuadros: planos.map((p) => ({ plano: p.n, segundo: p.desde, bytes: Buffer.from('jpg') })) } }
    const c = await ejecutarCodigoV(M.P, enc as never, VIDEO_GRABADO_BORRADOR as Plantilla, cuadros)
    expect(pedidos[0].map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 2.5], [2, 2.5, 8.6], [3, 8.6, 9.5]])
    expect((c.res.artefacto as Record<string, unknown>).planos_con_tiempo_del_corte).toEqual([1, 2, 3])
  })
})

