/**
 * 22-dic · Sprint 3 · M10 (a) (CC1) · varios planos en UNA corrida cuando la escena sigue · respuesta de Lenovo (ORDEN 22-dic 07:22Z, pregunta 2):
 * «la plantilla (`limites.video.corrida_unica`, apagado) con la mesa marcando qué planos continúan». US$ 0: todo con puertos falsos.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO, convencionDelGuion } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { lineaDeAudio } from '../video/audio-del-clip'
import { LINEA_DE_CONTINUIDAD_DE_LA_HOJA } from '../video/continuidad'
import { avisoDeImagenDentroDeLaCorrida, corridaUnicaEncendida, corridasDeLaHoja, duracionDelPlano, textoDeLaCorrida, tramosDeLosClips } from '../video/corrida'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { traducirGuion } from '../video/guion'
import { pedidosPorPlano } from '../video/planos'
import { FICHAS_POR_OMISION } from '../../video/parametros'
import { REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'
import { parametrosDelVideo } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho, PLANTILLA_B } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
const PLANO = (n: number, t: string, se_ve: string, continua?: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...(continua ? [`Continúa: ${continua}`] : []), ...extra]
const CIERRE = ['## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan', '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const HOJA = (t: [string, string, string] = ['0–4 s', '4–8 s', '8–12 s'], c: [string?, string?, string?] = [undefined, 'sí', 'sí']) =>
  [...PLANO(1, t[0], 'el pan sale del horno', c[0]), ...PLANO(2, t[1], 'una mano parte el pan', c[1]), ...PLANO(3, t[2], 'la mesa puesta', c[2]), ...CIERRE].join(SALTO)
const BRIEF = { formato: 'reel', red: 'Instagram' } as never
const G = (hoja = HOJA()) => traducirGuion(hoja, { ultimoCuadroContinua: true })

describe('M10 (a) · el interruptor y la hoja', () => {
  it('🔴 solo `limites.video.corrida_unica: true` exacto', () => {
    expect(corridaUnicaEncendida({ video: { corrida_unica: true } })).toBe(true)
    for (const x of [undefined, null, {}, { video: {} }, { video: { corrida_unica: 'true' } }, { video: { corrida_unica: 1 } }, { corrida_unica: true }]) expect(corridaUnicaEncendida(x), JSON.stringify(x)).toBe(false)
    expect(parametrosDelVideo({ limites: { video: { corrida_unica: true } } } as never).corrida_unica).toBe(true)
    expect('corrida_unica' in parametrosDelVideo({ limites: { video: { corrida_unica: 'true' } } } as never)).toBe(false)
  })
  it('🔴 con la corrida encendida (sin M10 c), la mesa también recibe la línea «Continúa» (una pieza y varias propuestas)', () => {
    for (const propuestas of [1, 2]) {
      const base = { ...parametrosDelVideo({ limites: { video: {} } } as never), propuestas }
      expect(convencionDelGuion({ ...base, corrida_unica: true }), String(propuestas)).toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
      expect(convencionDelGuion(base), String(propuestas)).not.toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
    }
  })
})

describe('M10 (a) · las corridas (puras)', () => {
  const P = (n: number, desde: number, hasta: number, continua?: true) => ({ n, desde, hasta, ...(continua ? { continua } : {}) })
  it('🔴 los planos seguidos que continúan forman UNA corrida; un plano solo no es corrida', () => {
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8, true), P(3, 8, 12, true)], 30)).toEqual([[1, 2, 3]])
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8), P(3, 8, 12, true)], 30)).toEqual([[2, 3]])
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8), P(3, 8, 12)], 30)).toEqual([])
    // el orden lo da el guion, no el de la lista
    expect(corridasDeLaHoja([P(3, 8, 12, true), P(1, 0, 4), P(2, 4, 8, true)], 30)).toEqual([[1, 2, 3]])
  })
  it('🔴 la corrida se corta cuando la suma pasaría lo que admite el modelo; justo en el máximo, entra', () => {
    expect(corridasDeLaHoja([P(1, 0, 12), P(2, 12, 24, true), P(3, 24, 36, true)], 30)).toEqual([[1, 2]])
    expect(corridasDeLaHoja([P(1, 0, 10), P(2, 10, 20, true), P(3, 20, 30, true)], 30)).toEqual([[1, 2, 3]])
    expect(corridasDeLaHoja([P(1, 0, 10), P(2, 10, 20, true), P(3, 20, 30, true), P(4, 30, 35, true), P(5, 35, 40, true)], 30)).toEqual([[1, 2, 3], [4, 5]])
  })
  it('🔴 a9 · un plano de 0,4 s cuenta 1 s al armar la corrida (como al medirla): en el borde del tope queda fuera', () => {
    expect(corridasDeLaHoja([P(1, 0, 10), P(2, 10, 20, true), P(3, 20, 20.4, true)], 20)).toEqual([[1, 2]])
    expect(corridasDeLaHoja([P(1, 0, 10), P(2, 10, 20, true), P(3, 20, 20.4, true)], 21)).toEqual([[1, 2, 3]])
    // por el pedido: la corrida armada nunca pasa el tope del modelo al medirla
    expect(duracionDelPlano({ desde: 20, hasta: 20.4 })).toBe(1)
  })
  it('🔴 el plano con ensayo 3D va aparte: ni entra ni recibe a otro', () => {
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8, true), P(3, 8, 12, true)], 30, new Set([2]))).toEqual([])
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8, true), P(3, 8, 12, true)], 30, new Set([1]))).toEqual([[2, 3]])
    expect(corridasDeLaHoja([P(1, 0, 4), P(2, 4, 8, true), P(3, 8, 12, true)], 30, new Set([3]))).toEqual([[1, 2]])
  })
  it('🔴 el texto: una toma sin cortes, un tramo por plano con sus segundos desde el inicio del clip, y el audio una sola vez', () => {
    const t = textoDeLaCorrida([{ n: 1, desde: 0, hasta: 4, se_ve: 'el pan sale', movimiento: 'fija', estado_final: 'el pan en la mesa' }, { n: 2, desde: 4, hasta: 7.5, se_ve: ' una mano parte el pan ' }], 'cocina')
    expect(t).toBe(['Una sola toma continua, SIN cortes, en 2 tramos (cada uno sigue del anterior):', '[0–4 s] el pan sale Cámara: fija. Termina en: el pan en la mesa.', '[4–8 s] una mano parte el pan', lineaDeAudio('cocina')].join(SALTO))
    expect(textoDeLaCorrida([{ n: 1, desde: 0, hasta: 3, se_ve: 'a' }], 'x', true)).toContain(lineaDeAudio('x', true))
  })
})

describe('M10 (a) · el pedido por plano', () => {
  it('🔴 encendido: UN pedido para la corrida (n del primero, `corrida` con sus planos, se corta a la suma y lleva los 3 tramos)', () => {
    const r = pedidosPorPlano({ guion: G(), brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.pedidos).toHaveLength(1)
    expect(r.pedidos[0]).toMatchObject({ n: 1, corrida: [1, 2, 3], cortar_a_s: 12, segundos: 12, clave: 'k:p1' })
    for (const x of ['[0–4 s] el pan sale del horno', '[4–8 s] una mano parte el pan', '[8–12 s] la mesa puesta', 'Una sola toma continua, SIN cortes, en 3 tramos']) expect(r.pedidos[0].prompt).toContain(x)
    expect(r.avisos).toBeUndefined()
    // CC7 p13 · la ficha técnica del clip dice los segundos de la CORRIDA (12), no los del primer plano (4)
    expect(r.pedidos[0].prompt).toContain('Shot 1 of 3 · 12 s · one continuous take')
    expect(r.pedidos[0].prompt).not.toContain('· 4 s ·')
  })
  it('🔴 c02 · la duración del plano se redondea (no se sube): 2,4 s cuenta 2 y 2,6 s cuenta 3 (tope, costo y corte)', () => {
    expect(duracionDelPlano({ desde: 0, hasta: 2.4 })).toBe(2)
    expect(duracionDelPlano({ desde: 0, hasta: 2.6 })).toBe(3)
    expect(duracionDelPlano({ desde: 3, hasta: 7 })).toBe(4)
    expect(corridasDeLaHoja([{ n: 1, desde: 0, hasta: 10 }, { n: 2, desde: 10, hasta: 19.4, continua: true }, { n: 3, desde: 19.4, hasta: 20.4, continua: true }], 20)).toEqual([[1, 2, 3]])
  })
  it('🔴 apagado (o sin «Continúa»): un pedido por plano, como hoy', () => {
    for (const r of [pedidosPorPlano({ guion: G(), brief: BRIEF, fotos: [], clave: 'k' }), pedidosPorPlano({ guion: G(HOJA(undefined, [undefined, 'no', 'no'])), brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true })]) {
      if (!r.ok) throw new Error(r.errores.join())
      expect(r.pedidos.map((p) => [p.n, p.corrida])).toEqual([[1, undefined], [2, undefined], [3, undefined]])
    }
  })
  it('🔴 no cabe entera (modelo de 15 s por clip): dos clips · con M10 c encendido, el segundo continúa del CLIP anterior y su respaldo es el cierre del ÚLTIMO plano de ese clip', () => {
    const g = G(HOJA(['0–5 s', '5–10 s', '10–20 s']))
    const catalogo = { fichas: FICHAS_POR_OMISION, por_omision: 'bytedance/seedance-2.0' }
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', catalogo, corridaUnica: true, continuidad: { cierres: [{ n: 1, url: 'https://x/c1.png' }, { n: 2, url: 'https://x/c2.png' }] } })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.pedidos.map((p) => ({ n: p.n, corrida: p.corrida, cortar_a_s: p.cortar_a_s, continua_de: p.continua_de, respaldo_de_cierre: p.respaldo_de_cierre }))).toEqual([
      { n: 1, corrida: [1, 2], cortar_a_s: 10, continua_de: undefined, respaldo_de_cierre: undefined },
      { n: 3, corrida: undefined, cortar_a_s: 10, continua_de: 1, respaldo_de_cierre: 'https://x/c2.png' },
    ])
  })
  it('🔴 un plano de adentro con su imagen clave: no abre ningún clip y se avisa; la corrida arranca de la del primero', () => {
    const r = pedidosPorPlano({ guion: G(), brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true, imagenesClave: [{ n: 1, url: 'https://x/ic1.png' }, { n: 3, url: 'https://x/ic3.png' }] as never })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.pedidos[0]).toMatchObject({ fotos: ['https://x/ic1.png'], primer_cuadro: 'imagen_clave' })
    expect(r.avisos).toEqual([avisoDeImagenDentroDeLaCorrida(3, 1)])
  })
})

// ───────────────────────── por el motor entero: la mesa → UN clip para los 3 planos → el vigía une ese clip
const PLANTILLA = (video: Record<string, unknown>): Plantilla => ({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), ...video } } })
async function hastaElBrazo(video: Record<string, unknown>, hoja = HOJA(), kit?: () => Promise<unknown>) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4)), { costo_usd: 1.4 }) })
  const alUnidor: unknown[] = []
  const unir0 = b.v.unir!.bind(b.v)
  b.v = { ...b.v, unir: async (p: never) => { alUnidor.push(p); return unir0(p) }, ...(kit ? { kitSonoro: kit } : {}) } as never
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA(video) })
  M.P.componerVideo = { async analizar() { return { ok: true, id: 'an' } }, async analisis() { return { ok: false, reintentar: false, error: 'no' } }, async rendir() { return { ok: true, id: 'r', fonts_faltantes: [] } }, async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 1 } }, async bajar() { return { ok: false, error: 'no' } } } as unknown as PuertoDeComposicionDeVideo
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.ultimoCuadro = async () => ({ ok: true as const, bytes: Buffer.from('jpg') })
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: hoja }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  const n = Number((ultima.cuerpo.turno as { n?: number } | undefined)?.n)
  const sondear = (min: number) => sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + min * 60_000))
  return { M, id, b, ultima, sondear, alUnidor }
}

describe('M10 (a) · por el motor entero (puertos falsos, US$ 0)', () => {
  it('🔴 encendida: se cotiza y se envía UN clip para los 3 planos; el vigía une ese único clip', async () => {
    const { M, id, b, sondear } = await hastaElBrazo({ corrida_unica: true })
    expect(b.reg.cotizados.filter((c) => /:v\d+:p\d+$/.test(c)).map((c) => c.split(':').at(-1))).toEqual(['p1'])
    expect(b.reg.enviados).toHaveLength(1)
    await sondear(5)
    expect(b.reg.uniones).toBe(1)
    expect(b.reg.unidos[0]).toHaveLength(1)
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
  })
  it('🔴 apagada: un clip por plano, como hoy', async () => {
    const { b } = await hastaElBrazo({})
    expect(b.reg.enviados).toHaveLength(3)
  })
  it('🔴 con M10 c también encendido y la corrida entera en un clip: nada espera (no hay clip anterior del que continuar)', async () => {
    const { M, id, b, sondear } = await hastaElBrazo({ corrida_unica: true, ultimo_cuadro_continua: true })
    expect(b.reg.enviados).toHaveLength(1)
    const envio = (M.encargos.get(id)!.estado_del_motor as unknown as { artefactos: { pedido_video: { datos: { envio: Record<string, unknown> } } } }).artefactos.pedido_video.datos.envio
    expect('en_cadena' in envio).toBe(false)
    await sondear(5)
    expect(b.reg.uniones).toBe(1)
  })
  it('🔴 la corrida a la mitad: los planos 1 y 2 van en un clip y el 3 (no continúa) en otro; se unen los 2 clips', async () => {
    const { b, sondear } = await hastaElBrazo({ corrida_unica: true }, HOJA(undefined, [undefined, 'sí', 'no']))
    expect(b.reg.enviados).toHaveLength(2)
    await sondear(5)
    expect(b.reg.unidos[0]).toHaveLength(2)
  })
})

describe('M10 (a) · la línea por plano después de unir (textos y efectos de cada plano en sus segundos)', () => {
  const PL = [{ n: 1, desde: 0, hasta: 4 }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12 }, { n: 4, desde: 12, hasta: 15 }]
  it('🔴 el clip de una corrida se reparte en sus planos; el último se lleva el resto hasta el corte real; los demás quedan igual', () => {
    expect(tramosDeLosClips([{ n: 1, cortar_a_s: 12 }, { n: 4, cortar_a_s: 3 }], [{ n: 1, corrida: [1, 2, 3] }, { n: 4 }], PL)).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 4 }, { n: 4, cortar_a_s: 3 }])
    expect(tramosDeLosClips([{ n: 1, cortar_a_s: 11.5 }], [{ n: 1, corrida: [1, 2, 3] }], PL)).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 3.5 }])
    // un corte más corto que los primeros planos: los que no alcanzan no salen
    expect(tramosDeLosClips([{ n: 1, cortar_a_s: 6 }], [{ n: 1, corrida: [1, 2, 3] }], PL)).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 2 }])
    expect(tramosDeLosClips([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }], [], PL)).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }])
  })
  it('🔴 por el motor: con la pieza compuesta, la composición recibe los 3 planos con sus segundos (no un solo plano de 12 s)', async () => {
    const { M, id, sondear } = await hastaElBrazo({ corrida_unica: true, componer: true })
    await sondear(5)
    const todo = JSON.stringify(M.encargos.get(id)!.estado_del_motor)
    expect(todo).toContain('"clips":[{"n":1,"cortar_a_s":4},{"n":2,"cortar_a_s":4},{"n":3,"cortar_a_s":4}]')
  })
})

describe('M10 (a) · lo que dejaron vivo los sabotajes (a10, a14, a20, a24, a26, a27, a33)', () => {
  it('🔴 a10 · un corte real más largo que la suma de los planos: el último plano se lleva todo el resto', () => {
    expect(tramosDeLosClips([{ n: 1, cortar_a_s: 13 }], [{ n: 1, corrida: [1, 2, 3] }], [{ n: 1, desde: 0, hasta: 4 }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12 }])).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 5 }])
  })
  it('🔴 a14 · el plano con ensayo 3D no entra en la corrida del pedido: sale en su clip y el siguiente abre el suyo', () => {
    const r = pedidosPorPlano({ guion: G(), brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true, ensayos: [{ n: 2, url: 'https://x/e2.mp4', segundos: 4, referencia: REFERENCIA_DEL_ENSAYO }] })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.pedidos.map((p) => [p.n, p.corrida])).toEqual([[1, undefined], [2, undefined], [3, undefined]])
  })
  it('🔴 a20 · el clip de la corrida lleva a los personajes de TODOS sus planos (aquí solo sale en el plano 3)', () => {
    const g = G()
    g.personajes = [{ id: 'ana', nombre: 'Ana', descripcion: 'panadera de pelo corto y delantal rojo', fotos_ids: [] }] as never
    g.planos[2].personajes = ['ana']
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.pedidos).toHaveLength(1)
    expect(r.pedidos[0].prompt).toContain('panadera de pelo corto y delantal rojo')
  })
  it('🔴 a24 · un plano de adentro con su FOTO nombrada (sin imagen clave) también se avisa', () => {
    const g = G()
    g.planos[1].foto_id = 'pan-cortado'
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', corridaUnica: true })
    if (!r.ok) throw new Error(r.errores.join())
    expect(r.avisos).toEqual([avisoDeImagenDentroDeLaCorrida(2, 1)])
  })
  it('🔴 a26 · por el motor: el aviso de la imagen que la corrida no usa llega como chequeo del encargo', async () => {
    const lineas = HOJA().split(SALTO)
    const k = lineas.findIndex((l, x) => l === 'Foto: ninguna' && lineas[x - 3] === 'Se ve: una mano parte el pan')
    lineas[k] = 'Foto: pan-cortado'
    const hoja = lineas.join(SALTO)
    expect(hoja).toContain('Foto: pan-cortado')
    const { M, id } = await hastaElBrazo({ corrida_unica: true }, hoja)
    expect(JSON.stringify(M.encargos.get(id)!.estado_del_motor)).toContain(avisoDeImagenDentroDeLaCorrida(2, 1))
    // CC6 o3 · el aviso nunca frena la pieza: es una sugerencia, no un bloqueo
    const fichas = (M.encargos.get(id)!.estado_del_motor.fichas ?? []).filter((f) => (f.que ?? '') === avisoDeImagenDentroDeLaCorrida(2, 1))
    expect(fichas.length).toBeGreaterThan(0)
    for (const f of fichas) expect(f.gravedad).toBe('sugerencia')
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
  })
  it('🔴 a27 · por el motor: el efecto de sonido del plano 2 cae en su segundo de la pieza (4 + 1 = 5 s), dentro del clip de la corrida', async () => {
    const hoja = HOJA(undefined, [undefined, 'sí', 'sí']).replace('Termina en: una mano parte el pan, quieto', ['Termina en: una mano parte el pan, quieto', 'Sonido: hit en 1 s · el pan cruje'].join(SALTO))
    const kit = async () => ({ ok: true, lock: { hit: { offset_ms: 0, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav'] } }, urls: { 'hit_1.wav': 'https://x/kit/hit_1.wav' }, carpeta: 'k', nuevo: false })
    const { alUnidor, sondear } = await hastaElBrazo({ corrida_unica: true, sonido: true }, hoja, kit)
    await sondear(5)
    expect(alUnidor).toHaveLength(1)
    expect((alUnidor[0] as { mezcla?: { efectos: Array<{ url: string; en_s: number }> } }).mezcla?.efectos).toEqual([expect.objectContaining({ url: 'https://x/kit/hit_1.wav', en_s: 5 })])
  })
  it('🔴 a33 · la mesa de VARIAS propuestas lee «Continúa» con la corrida encendida (sin M10 c); apagada, no', async () => {
    const PROPUESTA = (k: number, nombre: string) => [`# Propuesta ${k} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 12 s · Red: instagram · Objetivo: que vengan', 'Por qué: el pan', HOJA()].join(SALTO)
    const texto = [PROPUESTA(1, 'El horno'), PROPUESTA(2, 'La mesa')].join(SALTO)
    for (const on of [true, false]) {
      const { M, id } = await hastaElBrazo({ ...(on ? { corrida_unica: true } : {}), propuestas: 2, segundos_min: 6, segundos_max: 15 }, texto)
      const pv = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as { propuestas: Array<{ guion: { planos: Array<{ continua?: true }> } }> } | undefined
      expect(pv?.propuestas.length, String(on)).toBe(2)
      expect(pv!.propuestas.map((x) => x.guion.planos.map((q) => q.continua ?? false)), String(on)).toEqual(on ? [[false, true, true], [false, true, true]] : [[false, false, false], [false, false, false]])
    }
  })
})
