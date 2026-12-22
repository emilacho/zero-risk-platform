/**
 * 22-dic · c) ANIMATIC (CC3 con CC5) · el paso `animatic_sonido`: la pista de sonido del animatic de cada propuesta (tiempos + voz + golpes).
 * Contrato con CC5: `animatic_sonido.datos = { propuestas: [ { id, segundos, planos, mezcla } | { id, errores } ] }`. Servicios falsos, sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS } from '../plantilla'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import {
  AVISO_LOCUCION_APAGADA, avisoDelAnimatic, conElSonidoDelAnimatic, FUNCION_SONIDO_DEL_ANIMATIC, OMITIDO_APAGADO, OMITIDO_SIN_PROPUESTAS, PASO_SONIDO_DEL_ANIMATIC,
  pasoDelSonidoDelAnimatic, tiemposDeLaPropuesta, type SonidoDelAnimaticDelEncargo,
} from '../video/animatic-sonido'
import { ARTEFACTO_ANIMATIC_SONIDO } from '../video/animatic'
import { conElPasoDelAnimatic, correrAnimatic, FUNCION_ANIMATIC, type AnimaticDelEncargo } from '../video/paso-animatic'
import { AVISO_SIN_MUSICA } from '../video/mezcla'

const ALM = 'https://almacen.test/oficina'
const V = (x: string) => `${ALM}/voz/${x}.mp3`
const HIT = `${ALM}/kit/hit-1.wav`
const pl = (n: number, desde: number, hasta: number, extra: Record<string, unknown> = {}) => ({ n, desde, hasta, se_ve: `plano ${n}`, ...extra })
const PROPUESTAS = { propuestas: [
  { id: 'P1', nombre: 'uno', concepto: 'c', segundos: 9, red: 'instagram', objetivo: 'o', por_que: 'p', texto: 't',
    guion: { segundos: 9, planos: [pl(1, 0, 4, { sonido: [{ papel: 'hit', en_s: 0 }] }), pl(2, 4, 9)] } },
  { id: 'P2', nombre: 'dos', concepto: 'c', segundos: 8, red: 'instagram', objetivo: 'o', por_que: 'p', texto: 't',
    guion: { segundos: 8, planos: [pl(1, 0, 5), pl(2, 5, 8)] } },
] }
const tramo = (plano: number, url: string, duracion_s: number) => ({ plano, url, duracion_s, desde: 0, hasta: 0, texto: 'x', cabe: true })
const LOCU = { hay_locucion: true, avisos: [], voz: { motor: 'voz_fija', voz: 'v', velocidad: 1, aprobado_por: 'emilio' }, propuestas: [
  { id: 'P1', tramos: [tramo(1, V('p1-1'), 3.2), tramo(2, V('p1-2'), 4.1)], largos: [], segundos: 9 },
  { id: 'P2', tramos: [tramo(2, V('p2-2'), 2.5)], largos: [], segundos: 8 },
] }
const LOCK = { hit: { offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['hit-1.wav'] } }

function encargo(art: Record<string, unknown> = {}, dry_run = false): Encargo {
  const artefactos: Record<string, unknown> = { propuestas_video: { version: 2, datos: PROPUESTAS }, locucion_propuestas: { version: 1, datos: LOCU }, ...art }
  for (const k of Object.keys(artefactos)) if (artefactos[k] === undefined) delete artefactos[k]
  return { id: 'enc-1', client_id: 'cli-1', dry_run, estado_del_motor: { pasos_ejecutados: 7, gasto_usd: 0, artefactos } } as unknown as Encargo
}
const PL = (video: Record<string, unknown> = { animatic: true, locucion: true, sonido: true }) => ({ limites: { tope_encargo_usd: 2, video } }) as unknown as Plantilla
function montar(o: { kitFalla?: boolean; sinKit?: boolean } = {}) {
  const kits: string[] = []
  const P = {
    video: o.sinKit ? {} : {
      async kitSonoro(c: string) {
        kits.push(c)
        return o.kitFalla ? { ok: false as const, error: 'el almacén no responde' } : { ok: true as const, lock: LOCK, urls: { 'hit-1.wav': HIT }, carpeta: 'kit', nuevo: false }
      },
    },
  } as unknown as Puertos
  return { P, kits }
}
const art = (r: { res: { artefacto?: Record<string, unknown> } }) => r.res.artefacto as unknown as SonidoDelAnimaticDelEncargo
const de = (r: { res: { artefacto?: Record<string, unknown> } }, id: string) => art(r).propuestas.find((x) => x.id === id)! as unknown as Record<string, unknown>

describe('el paso `animatic_sonido`', () => {
  it('🔴 encendido: por propuesta, los tiempos de sus planos, su voz al inicio de cada plano y los golpes del kit en su segundo; US$ 0', async () => {
    const M = montar()
    const r = await pasoDelSonidoDelAnimatic(M.P, encargo(), PL())
    expect(r.res.costo_usd).toBe(0)
    expect(art(r)).toEqual({ costo_usd: 0, propuestas: [
      { id: 'P1', segundos: 9, planos: [{ n: 1, desde: 0, hasta: 4 }, { n: 2, desde: 4, hasta: 9 }], avisos: [],
        mezcla: { voz: [{ url: V('p1-1'), en_s: 0 }, { url: V('p1-2'), en_s: 4 }], musica: null, efectos: [{ url: HIT, en_s: 0, volumen_db: -6 }] } },
      { id: 'P2', segundos: 8, planos: [{ n: 1, desde: 0, hasta: 5 }, { n: 2, desde: 5, hasta: 8 }], avisos: [],
        mezcla: { voz: [{ url: V('p2-2'), en_s: 5 }], musica: null, efectos: [] } },
    ] })
  })
  it('🔴 el kit se pide UNA sola vez por encargo, y solo si alguna propuesta trae golpes', async () => {
    const M = montar()
    const dos = { propuestas: [PROPUESTAS.propuestas[0], { ...PROPUESTAS.propuestas[0], id: 'P2' }] }
    await pasoDelSonidoDelAnimatic(M.P, encargo({ propuestas_video: { version: 2, datos: dos } }), PL())
    expect(M.kits).toEqual(['cli-1'])
    const N = montar()
    await pasoDelSonidoDelAnimatic(N.P, encargo({ propuestas_video: { version: 2, datos: { propuestas: [PROPUESTAS.propuestas[1]] } } }), PL())
    expect(N.kits).toEqual([])
  })
  it.each([['ausente', {}], ['texto', { animatic: 'true' }], ['uno', { animatic: 1 }], ['falso', { animatic: false }]])('🔴 apagado (%s): pasa de largo sin leer nada ni pedir el kit', async (_n, video) => {
    const M = montar()
    const r = await pasoDelSonidoDelAnimatic(M.P, encargo(), PL({ locucion: true, sonido: true, ...video }))
    expect(art(r)).toEqual({ propuestas: [], costo_usd: 0, omitido: OMITIDO_APAGADO })
    expect(M.kits).toEqual([])
  })
  it('🔴 sin propuestas: pasa de largo', async () => {
    const M = montar()
    expect(art(await pasoDelSonidoDelAnimatic(M.P, encargo({ propuestas_video: undefined }), PL()))).toEqual({ propuestas: [], costo_usd: 0, omitido: OMITIDO_SIN_PROPUESTAS })
    expect(art(await pasoDelSonidoDelAnimatic(M.P, encargo({ propuestas_video: { version: 1, datos: { propuestas: [] } } }), PL()))).toEqual({ propuestas: [], costo_usd: 0, omitido: OMITIDO_SIN_PROPUESTAS })
  })
  it('🔴 la locución apagada: el animatic sale sin voz y lo dice (los golpes siguen)', async () => {
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo(), PL({ animatic: true, sonido: true }))
    expect(de(r, 'P1').avisos).toEqual([AVISO_LOCUCION_APAGADA])
    expect(de(r, 'P1').mezcla).toEqual({ voz: [], musica: null, efectos: [{ url: HIT, en_s: 0, volumen_db: -6 }] })
    expect(de(r, 'P2').mezcla).toEqual({ voz: [], musica: null, efectos: [] })
  })
  it('🔴 la locución encendida pero sin voz grabada (no corrió, o no se pudo): sin voz y con su causa', async () => {
    const r1 = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: undefined }), PL())
    expect(de(r1, 'P2')).toEqual({ id: 'P2', segundos: 8, planos: [{ n: 1, desde: 0, hasta: 5 }, { n: 2, desde: 5, hasta: 8 }], mezcla: { voz: [], musica: null, efectos: [] },
      avisos: ['la locución está encendida, pero la voz de las propuestas no se grabó: el animatic sale sin voz'] })
    const r2 = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: { hay_locucion: false, propuestas: [], avisos: [], causa: 'P2: el servicio de voz no responde' } } }), PL())
    expect(de(r2, 'P1').avisos).toEqual(['el animatic sale sin voz: P2: el servicio de voz no responde'])
    expect((de(r2, 'P1').mezcla as { voz: unknown[] }).voz).toEqual([])
  })
  it('🔴 una propuesta sin tramos de voz (ningún plano habla): sin voz y sin aviso', async () => {
    const sinP2 = { ...LOCU, propuestas: [LOCU.propuestas[0], { id: 'P2', tramos: [], largos: [], segundos: 8 }] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: sinP2 } }), PL())
    expect(de(r, 'P2').mezcla).toEqual({ voz: [], musica: null, efectos: [] })
    expect(de(r, 'P2').avisos).toEqual([])
  })
  it('🔴 un tramo incompleto o de un plano que no está: esa propuesta queda `{ id, errores }` (CC5 la salta); las demás siguen', async () => {
    const roto = { ...LOCU, propuestas: [{ ...LOCU.propuestas[0], tramos: [tramo(1, '', 3)] }, LOCU.propuestas[1]] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: roto } }), PL())
    expect(de(r, 'P1')).toEqual({ id: 'P1', errores: ['la pieza sale sin locución: un tramo de la voz llegó incompleto'] })
    expect(de(r, 'P2').segundos).toBe(8)
    const fuera = { ...LOCU, propuestas: [LOCU.propuestas[0], { ...LOCU.propuestas[1], tramos: [tramo(7, V('x'), 2)] }] }
    const r2 = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: fuera } }), PL())
    expect(de(r2, 'P2')).toEqual({ id: 'P2', errores: ['la pieza sale sin locución: el plano 7 no está en el video unido'] })
  })
  it('🔴 una voz más larga que su plano entra igual y lo avisa (no se recorta)', async () => {
    const larga = { ...LOCU, propuestas: [LOCU.propuestas[0], { ...LOCU.propuestas[1], tramos: [tramo(1, V('p2-1'), 6.2)] }] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: larga } }), PL())
    expect(de(r, 'P2').avisos).toEqual(['plano 1: la voz dura 6.2 s y el plano 5.0 s; pisa al plano siguiente'])
    expect((de(r, 'P2').mezcla as { voz: unknown[] }).voz).toEqual([{ url: V('p2-1'), en_s: 0 }])
  })
  it('🔴 un plano sin tiempos válidos: esa propuesta no arma (no se adivina)', async () => {
    const mal = { propuestas: [{ ...PROPUESTAS.propuestas[1], guion: { segundos: 8, planos: [pl(1, 0, 5), pl(2, 5, 5)] } }] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ propuestas_video: { version: 2, datos: mal } }), PL())
    expect(art(r).propuestas).toEqual([{ id: 'P2', errores: ['el plano 2 no tiene tiempos válidos'] }])
    expect(tiemposDeLaPropuesta({ guion: { segundos: 0, planos: [] } } as never)).toEqual({ ok: false, error: 'la propuesta no trae planos' })
    expect(tiemposDeLaPropuesta({ guion: { segundos: 1, planos: [pl(1, Number.NaN, 1), pl(2, 1, 0)] } } as never)).toEqual({ ok: false, error: 'los planos 1, 2 no tienen tiempos válidos' })
  })
  it('🔴 el kit que falla o no está conectado: los golpes no entran, la voz sí, y se dice', async () => {
    const r = await pasoDelSonidoDelAnimatic(montar({ kitFalla: true }).P, encargo(), PL())
    expect(de(r, 'P1').mezcla).toEqual({ voz: [{ url: V('p1-1'), en_s: 0 }, { url: V('p1-2'), en_s: 4 }], musica: null, efectos: [] })
    expect(de(r, 'P1').avisos).toEqual(['el animatic sale sin los golpes: no hay biblioteca de efectos sonoros (el almacén no responde)'])
    const s = await pasoDelSonidoDelAnimatic(montar({ sinKit: true }).P, encargo(), PL())
    expect(de(s, 'P1').avisos).toEqual(['el animatic sale sin los golpes: la biblioteca de efectos sonoros no está conectada'])
  })
  it('🔴 (d de CC6 y CC7) en el animatic no hay clips: el aviso lo dice con sus palabras, también el de «ningún golpe entró» y con la música avisada', async () => {
    expect(avisoDelAnimatic('el video sale con el sonido de los clips: ningún efecto de la hoja entró en la mezcla')).toBe('el animatic sale sin los golpes: ningún efecto de la hoja entró en la mezcla')
    expect(avisoDelAnimatic(`el video sale con el sonido de los clips, sin los efectos: la biblioteca de efectos sonoros no está conectada · ${AVISO_SIN_MUSICA}`))
      .toBe(`el animatic sale sin los golpes: la biblioteca de efectos sonoros no está conectada · ${AVISO_SIN_MUSICA}`)
    expect(avisoDelAnimatic(AVISO_SIN_MUSICA)).toBe(AVISO_SIN_MUSICA)
    const m = await pasoDelSonidoDelAnimatic(montar({ kitFalla: true }).P, encargo(), PL({ animatic: true, locucion: true, sonido: true, musica_propia: true }))
    expect(de(m, 'P1').avisos).toEqual([`el animatic sale sin los golpes: no hay biblioteca de efectos sonoros (el almacén no responde) · ${AVISO_SIN_MUSICA}`])
    // sin la música propia (su aviso es del video final y no es de esta entrega), ningún aviso del animatic habla de clips
    for (const r of [await pasoDelSonidoDelAnimatic(montar({ kitFalla: true }).P, encargo(), PL()), await pasoDelSonidoDelAnimatic(montar({ sinKit: true }).P, encargo(), PL())])
      for (const p of art(r).propuestas) expect(JSON.stringify(p), p.id).not.toMatch(/clips/)
  })
  it('🔴 sonido (golpes) apagado: sin golpes ni kit; música propia encendida: se avisa (no hay biblioteca)', async () => {
    const M = montar()
    const r = await pasoDelSonidoDelAnimatic(M.P, encargo(), PL({ animatic: true, locucion: true }))
    expect((de(r, 'P1').mezcla as { efectos: unknown[] }).efectos).toEqual([])
    expect(M.kits).toEqual([])
    const m = await pasoDelSonidoDelAnimatic(montar().P, encargo(), PL({ animatic: true, locucion: true, musica_propia: true }))
    expect(de(m, 'P2').avisos).toEqual([AVISO_SIN_MUSICA])
  })
  it('🔴 un golpe que el kit no trae no entra y se dice (los demás sí)', async () => {
    const con = { propuestas: [{ ...PROPUESTAS.propuestas[0], guion: { segundos: 9, planos: [pl(1, 0, 4, { sonido: [{ papel: 'hit', en_s: 0 }, { papel: 'riser', en_s: 2 }] }), pl(2, 4, 9)] } }] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ propuestas_video: { version: 2, datos: con } }), PL())
    expect((de(r, 'P1').mezcla as { efectos: unknown[] }).efectos).toEqual([{ url: HIT, en_s: 0, volumen_db: -6 }])
    expect(de(r, 'P1').avisos).toEqual(['plano 1: el kit del cliente no trae «riser»; el efecto no se usa'])
  })
  it('🔴 los segundos son la suma de los planos (lo que dura el animatic), no lo que declara el guion', async () => {
    const otra = { propuestas: [{ ...PROPUESTAS.propuestas[1], guion: { segundos: 12, planos: [pl(1, 0, 5), pl(2, 5, 8)] } }] }
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ propuestas_video: { version: 2, datos: otra } }), PL())
    expect(de(r, 'P2').segundos).toBe(8)
  })
  it('🔴 (a · s6 de CC6 · t09 de CC7) con planos que no arrancan en 0 o dejan un hueco: los segundos son la SUMA de los planos, no el último `hasta`', () => {
    expect(tiemposDeLaPropuesta({ guion: { segundos: 9, planos: [pl(1, 2, 5), pl(2, 7, 9)] } } as never)).toEqual({
      ok: true, planos: [{ n: 1, desde: 2, hasta: 5 }, { n: 2, desde: 7, hasta: 9 }], clips: [{ n: 1, cortar_a_s: 3 }, { n: 2, cortar_a_s: 2 }], segundos: 5 })
    expect(tiemposDeLaPropuesta({ guion: { segundos: 4, planos: [pl(1, 0, 3), pl(2, 2, 4)] } } as never)).toMatchObject({ ok: true, segundos: 5 })
  })
  it('🔴 (s4 de CC6 · t02, t03, t04 de CC7) un número de plano no entero, o un `desde`/`hasta` que no es número finito: no arma', () => {
    expect(tiemposDeLaPropuesta({ guion: { segundos: 4, planos: [pl(1.5, 0, 4)] } } as never)).toEqual({ ok: false, error: 'el plano 1.5 no tiene tiempos válidos' })
    expect(tiemposDeLaPropuesta({ guion: { segundos: 4, planos: [{ n: 1, desde: null, hasta: 4 }] } } as never)).toEqual({ ok: false, error: 'el plano 1 no tiene tiempos válidos' })
    expect(tiemposDeLaPropuesta({ guion: { segundos: 4, planos: [pl(1, 0, Number.POSITIVE_INFINITY)] } } as never)).toEqual({ ok: false, error: 'el plano 1 no tiene tiempos válidos' })
  })
  it('🔴 (s06 de CC7) la voz de las propuestas sin el campo `hay_locucion`: no se lee la voz, se avisa «sin voz»', async () => {
    const { hay_locucion: _, ...sinCampo } = LOCU
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo({ locucion_propuestas: { version: 1, datos: sinCampo } }), PL())
    expect(de(r, 'P1').avisos).toEqual(['el animatic sale sin voz: no hay locución'])
    expect((de(r, 'P1').mezcla as { voz: unknown[] }).voz).toEqual([])
  })
  it('🔴 el nivel de los efectos elegido en la plantilla viaja a la mezcla del animatic (igual que en el video final)', async () => {
    const r = await pasoDelSonidoDelAnimatic(montar().P, encargo(), PL({ animatic: true, locucion: true, sonido: true, efectos_nivel: 'sin_bajar_mas6' }))
    expect((de(r, 'P1').mezcla as { efectos_sin_bajar?: unknown }).efectos_sin_bajar).toEqual({ refuerzo_db: 6 })
  })
  it('🔴 en seco: no se pide el kit (sin golpes) y queda marcado como simulado', async () => {
    const M = montar()
    const r = await pasoDelSonidoDelAnimatic(M.P, encargo({}, true), PL())
    expect(M.kits).toEqual([])
    expect(art(r).simulado).toBe(true)
    expect(de(r, 'P1').avisos).toEqual([])
    expect((de(r, 'P1').mezcla as { efectos: unknown[] }).efectos).toEqual([])
  })
})

describe('🔴 por el despacho y la plantilla', () => {
  it('registrado sin gasto; el despacho de video lo corre', async () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_SONIDO_DEL_ANIMATIC)
    expect(FUNCIONES_CON_GASTO).not.toContain(FUNCION_SONIDO_DEL_ANIMATIC)
    const M = montar()
    const r = await ejecutarCodigoV(M.P, encargo(), PL(), PASO_SONIDO_DEL_ANIMATIC)
    expect(r.res.artefacto).toEqual((await pasoDelSonidoDelAnimatic(montar().P, encargo(), PL())).res.artefacto)
    expect(PASO_SONIDO_DEL_ANIMATIC).toMatchObject({ funcion: FUNCION_SONIDO_DEL_ANIMATIC, salida_artefacto: ARTEFACTO_ANIMATIC_SONIDO, tope_usd: 0 })
    // d02 de CC7 · el motor marca como consumida la versión de lo que el paso declara de entrada (motor.ts): sin ella, la voz de las propuestas no se consume
    expect(PASO_SONIDO_DEL_ANIMATIC.entrada).toEqual(['locucion_propuestas'])
  })
  it('va justo antes del `animatic` de CC5 (una sola vez); sin ese paso, la plantilla queda igual', () => {
    const p = (clave: string, funcion = clave) => ({ clave, funcion, tipo: 'codigo', quien: 'sala', condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: clave, tope_usd: 0 }) as unknown as Paso
    const base = [p('imagenes_clave'), p('locucion_propuestas'), p('borrador_video'), p('aprobar_propuestas')]
    const con = conElSonidoDelAnimatic(conElPasoDelAnimatic(base))
    expect(con.map((x) => x.funcion)).toEqual(['imagenes_clave', 'locucion_propuestas', 'borrador_video', FUNCION_SONIDO_DEL_ANIMATIC, FUNCION_ANIMATIC, 'aprobar_propuestas'])
    expect(conElSonidoDelAnimatic(con)).toEqual(con)
    expect(conElSonidoDelAnimatic(base)).toEqual(base)
  })
})

describe('🔴 las dos mitades juntas: lo que deja este paso es lo que une el `animatic` de CC5', () => {
  it('los tiempos y la mezcla viajan al unidor tal cual; la propuesta sin sonido se salta con su motivo', async () => {
    const img = (p: string, n: number) => ({ n, url: `${ALM}/imagenes/${p}-${n}.png`, prompt: 'x', foto_referencia_id: null, referencia_usada: false, costo_usd: 0.01, generation_id: 'g' })
    const IK = { fase: 'borrador', calidad: { quality: 'low', size: '1024x1536' }, planos: [], hay_imagenes: true, propuestas: [
      { id: 'P1', costo_usd: 0.02, planos: [img('P1', 1), img('P1', 2)] }, { id: 'P2', costo_usd: 0.02, planos: [img('P2', 1), img('P2', 2)] } ] }
    const roto = { ...LOCU, propuestas: [LOCU.propuestas[0], { ...LOCU.propuestas[1], tramos: [tramo(2, '', 2)] }] }
    const e = encargo({ locucion_propuestas: { version: 1, datos: roto }, imagenes_clave: { version: 1, datos: IK } })
    const s = await pasoDelSonidoDelAnimatic(montar().P, e, PL())
    e.estado_del_motor.artefactos[ARTEFACTO_ANIMATIC_SONIDO] = { version: 1, datos: s.res.artefacto! } as never
    const pedidos: Array<Record<string, unknown>> = []
    const P = {
      ahora: () => new Date(1000),
      video: { async unir(p: Record<string, unknown>) { pedidos.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } } },
      async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } } },
    } as unknown as Puertos
    const a = (await correrAnimatic(P, e, PL())).res.artefacto as unknown as AnimaticDelEncargo
    expect(pedidos).toHaveLength(1)
    expect(pedidos[0].clips).toEqual([{ url: `${ALM}/imagenes/P1-1.png`, segundos: 4, imagen: true }, { url: `${ALM}/imagenes/P1-2.png`, segundos: 5, imagen: true }])
    expect(pedidos[0].mezcla).toEqual({ voz: [{ url: V('p1-1'), en_s: 0 }, { url: V('p1-2'), en_s: 4 }], musica: null, efectos: [{ url: HIT, en_s: 0, volumen_db: -6 }] })
    expect(a.propuestas.map((x) => [x.id, x.segundos, x.error ?? null])).toEqual([['P1', 9, null], ['P2', 0, 'sin sonido: la pieza sale sin locución: un tramo de la voz llegó incompleto']])
  })
})
