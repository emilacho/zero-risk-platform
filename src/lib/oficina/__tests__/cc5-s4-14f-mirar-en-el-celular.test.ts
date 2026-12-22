/**
 * 22-dic · Sprint 4 · S4-14 (f) (CC5) · «mirar en el celular» dentro de la revisión de calidad (13), sin parada nueva (Emilio 15:02Z).
 * Juzga el agente que ya mira (una sección más en su tarea); el código mide lo exacto: el tiempo de leer cada texto. Apagado por omisión.
 */
import { describe, expect, it } from 'vitest'
import { fichasDelCelular, mirarEnElCelularEncendido, PALABRAS_POR_SEGUNDO_DE_LECTURA, seccionDelCelular, SEGUNDOS_MINIMOS_DE_UN_TEXTO } from '../video/mirar-en-el-celular'
import { tareaDeLaMirada, PASO_MIRAR_VIDEO } from '../video/mirada'
import { armarPedidoV, ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { estadoInicial } from '../tipos'
import { CLIENTE, FUENTES, PARTE, crearMemoria } from './memoria'
import type { Plano } from '../video/guion'

const PLANOS = [{ n: 1, desde: 0, hasta: 3, se_ve: 'la fachada', movimiento: 'fija' }, { n: 2, desde: 3, hasta: 6, se_ve: 'el pan', movimiento: 'fija' }] as Plano[]
const t = (texto: string, desde: number, hasta: number) => ({ texto, desde, hasta })
const encendida = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video ?? {}), mirar_en_el_celular: true } } }

describe('S4-14 (f) · el interruptor', () => {
  it('🔴 solo con `true` exacto; la plantilla viva lo trae apagado', () => {
    expect(mirarEnElCelularEncendido(VIDEO_MESA)).toBe(false)
    expect(mirarEnElCelularEncendido(encendida)).toBe(true)
    expect(mirarEnElCelularEncendido({ limites: { video: { mirar_en_el_celular: 1 } } } as never)).toBe(false)
    expect(mirarEnElCelularEncendido({ limites: {} } as never)).toBe(false)
  })
})

describe('S4-14 (f) · lo que juzga el agente que mira', () => {
  it('🔴 la sección: el teléfono de quien lo recibe en la red, sin agrandar; lectura, cabecera y botones, detalles chicos', () => {
    const s = seccionDelCelular({ red: 'Instagram', formato: 'reel' })
    const l = s.split('\n')
    expect(l[0]).toBe('## Míralo en el celular')
    expect(l[1]).toBe('Los cuadros son lo que verá en un teléfono quien recibe este reel en Instagram, en una pantalla chica y de pasada. Juzga como esa persona, sin agrandar la imagen:')
    expect(l[2]).toContain('se lee de un vistazo')
    expect(l[3]).toContain('la cabecera de la app')
    expect(l[3]).toContain('la columna de la derecha')
    expect(l[4]).toContain('se pierde en una pantalla chica')
    expect(l.at(-1)).toBe('Si algo falla, dilo en el plano donde se ve, como cualquier otra falta.')
    expect(l).toHaveLength(6)
  })
  it('🔴 la tarea de la mirada la lleva después de los planos solo con `celular`; sin él, la tarea es la de siempre', () => {
    const base = { cuadros: [], planos: PLANOS, segundos: 6, brief_texto: 'brief', red: 'TikTok', formato: 'video', contrato: '{}' }
    const sin = tareaDeLaMirada(base).task
    expect(tareaDeLaMirada({ ...base, celular: false }).task).toBe(sin)
    const con = tareaDeLaMirada({ ...base, celular: true }).task
    expect(con.indexOf('## Míralo en el celular')).toBeGreaterThan(con.indexOf('## Los planos del guion'))
    expect(con.replace(`${seccionDelCelular({ red: 'TikTok', formato: 'video' })}\n\n`, '')).toBe(sin)
  })
})

describe('S4-14 (f) · lo exacto: el tiempo de leer cada texto', () => {
  it('🔴 las constantes: 3 palabras por segundo, nunca menos de 1 s', () => {
    expect([PALABRAS_POR_SEGUNDO_DE_LECTURA, SEGUNDOS_MINIMOS_DE_UN_TEXTO]).toEqual([3, 1])
  })
  it('🔴 alcanza (justo o de sobra): ninguna ficha', () => {
    expect(fichasDelCelular([t('Pan de masa madre, horneado a las seis', 0, 3), t('Hoy', 3, 4), t('Desde las seis de la mañana', 4, 6.5)])).toEqual([])
  })
  it('🔴 no alcanza: ficha con palabras, segundos en pantalla y los que hacen falta; una palabra pide 1 s', () => {
    expect(fichasDelCelular([t('Pan de masa madre, horneado a las seis de la mañana', 0, 2), t('¡Hoy!', 3, 3.5)])).toEqual([
      { que: 'el texto «Pan de masa madre, horneado a las seis de la mañana» tiene 11 palabras y está 2 s en pantalla: en el celular no alcanza a leerse (hacen falta 3.7 s)', contra: 'lectura en el celular: 3 palabras por segundo, nunca menos de 1 s', propuesta: 'acortar el texto o dejarlo más tiempo en pantalla' },
      { que: 'el texto «¡Hoy!» tiene 1 palabra y está 0.5 s en pantalla: en el celular no alcanza a leerse (hacen falta 1 s)', contra: 'lectura en el celular: 3 palabras por segundo, nunca menos de 1 s', propuesta: 'acortar el texto o dejarlo más tiempo en pantalla' },
    ])
  })
  it('🔴 los signos sueltos no cuentan como palabras; los números sí', () => {
    expect(fichasDelCelular([t('Pan — de — casa', 0, 0.9)]).map((f) => f.que)).toEqual(['el texto «Pan — de — casa» tiene 3 palabras y está 0.9 s en pantalla: en el celular no alcanza a leerse (hacen falta 1 s)'])
    expect(fichasDelCelular([t('6 7 8 9', 0, 1.2)]).map((f) => f.que)).toEqual(['el texto «6 7 8 9» tiene 4 palabras y está 1.2 s en pantalla: en el celular no alcanza a leerse (hacen falta 1.3 s)'])
  })
  it('🔴 textos vacíos, de puros signos o sin tiempos: se ignoran; sin textos, nada', () => {
    expect(fichasDelCelular([t('  ', 0, 0.1), t('— ¡!', 0, 0.1), t('Pan', Number.NaN, 1), t('Pan', 0, Number.POSITIVE_INFINITY), t('Pan', 0, Number.NaN), t('Pan', 0, Number.NEGATIVE_INFINITY), t('Pan', '0' as never, 0.1), null as never])).toEqual([])
    // el texto se cita sin los espacios de los lados
    expect(fichasDelCelular([t('  Hoy  ', 0, 0.5)]).map((f) => f.que)).toEqual(['el texto «Hoy» tiene 1 palabra y está 0.5 s en pantalla: en el celular no alcanza a leerse (hacen falta 1 s)'])
    expect(fichasDelCelular(undefined)).toEqual([])
    expect(fichasDelCelular(null)).toEqual([])
  })
})

describe('S4-14 (f) · cableado: el pedido de la mirada y el paso de cuadros', () => {
  const BRIEF_V = { id: 'F1-S1-ig-r9', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const linea = { version: 1, relacion: '9:16', resolucion: '720p', clips: [], textos: [t('Pan de masa madre, horneado a las seis de la mañana', 0, 2), t('Hoy', 3, 5)], cierre: null, subtitulos: null }
  const compuesto = { compuesto: true, de: 'x', textos: 2, con_cierre: false, subtitulos: null, segundos_de_render: 1, pedidos_de_render: 1, avisos: [], linea }
  const enc = (video: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    id: 'enc-s414f', client_id: CLIENTE, parte_id: PARTE, brief_id: BRIEF_V.id, familia: VIDEO_MESA.familia, tope_usd: 100, dry_run: false,
    estado_del_motor: { ...estadoInicial(), fichas: [], artefactos: {
      encargo: { version: 1, version_consumida: 1, datos: { brief: BRIEF_V, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, audio: 'voz', segundos: 6 } },
      video: { version: 1, version_consumida: 0, datos: { video_url: 'https://brazo.test/v.mp4', ...video } },
      ...extra,
    } },
  })
  const pasoCuadros = VIDEO_MESA.pasos.find((p) => p.funcion === 'cuadros_video')!
  const correr = async (pl: typeof VIDEO_MESA, video: Record<string, unknown>) => {
    const M = crearMemoria({ plantilla: pl })
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 6, cuadros: planos.map((p) => ({ plano: p.n, segundo: Number(p.desde) + 1, bytes: Buffer.from(`jpg-${p.n}`) })), senales: { duracion_s: 6, por_plano: [] } as never })
    return (await ejecutarCodigoV(M.P, enc(video) as never, pl, pasoCuadros)).res.fichas ?? []
  }
  it('🔴 encendido: el paso de cuadros suma la ficha `celular-*` (medidas, sugerencia) del texto que no alcanza a leerse', async () => {
    const f = await correr(encendida, { compuesto })
    expect(f).toEqual([expect.objectContaining({ origen: 'chequeo', donde: 'medidas', gravedad: 'sugerencia', que: fichasDelCelular(linea.textos)[0].que, contra_que: 'lectura en el celular: 3 palabras por segundo, nunca menos de 1 s', propuesta: 'acortar el texto o dejarlo más tiempo en pantalla' })])
    expect(String(f[0].id)).toMatch(/^celular-\d+-0$/)
  })
  it('🔴 apagado, sin componer o sin la línea de lo dibujado: ninguna ficha', async () => {
    expect(await correr(VIDEO_MESA, { compuesto })).toEqual([])
    expect(await correr(encendida, { compuesto: { compuesto: false, motivo: 'x', pedidos_de_render: 0, avisos: [] } })).toEqual([])
    expect(await correr(encendida, { compuesto: { ...compuesto, linea: undefined } })).toEqual([])
  })
  it('🔴 el pedido del agente que mira lleva la sección solo con la plantilla encendida', () => {
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_MIRAR_VIDEO)!
    const cuadros = { cuadros_video: { version: 1, version_consumida: 0, datos: { cuadros: PLANOS.map((p) => ({ plano: p.n, segundo: p.desde + 1, url: `https://almacen.test/c${p.n}.jpg` })), hay_cuadros: true, senales: null } } }
    const e = enc({}, cuadros).estado_del_motor as never
    const con = armarPedidoV(paso, e, undefined, encendida)!
    expect(con.task).toContain(seccionDelCelular({ red: 'Instagram', formato: 'reel' }))
    const sin = armarPedidoV(paso, e, undefined, VIDEO_MESA)!
    expect(sin.task).not.toContain('## Míralo en el celular')
    expect(armarPedidoV(paso, e)!.task).toBe(sin.task)
    expect(con.task.replace(`${seccionDelCelular({ red: 'Instagram', formato: 'reel' })}\n\n`, '')).toBe(sin.task)
  })
})
