/**
 * 22-dic · Sprint 4 · S4-03 (c) (CC5) · la revisión de calidad mira SOLO los niveles que declaró la mesa (escalera de CC1, #1407), e incluye que la pregunta abierta se cierre.
 * Juzga el agente que mira (la sección de los niveles en su tarea); lo exacto lo mide el código (fichas `nivel-*` de sugerencia en el paso de cuadros). Sin escalera: igual que hoy.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV, armarPedidoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { estadoInicial } from '../tipos'
import { CLIENTE, FUENTES, PARTE, crearMemoria } from './memoria'
import { fichasDeLosNiveles, QUE_MIRAR_POR_NIVEL, seccionDeLosNiveles } from '../video/niveles-en-la-revision'
import { tareaDeLaMirada, PASO_MIRAR_VIDEO } from '../video/mirada'
import type { EscaleraDeLaPieza } from '../video/escalera'
import type { Plano } from '../video/guion'

const PLANOS = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'la fachada', movimiento: 'fija' },
  { n: 2, desde: 3, hasta: 6, se_ve: 'el horno', movimiento: 'fija' },
  { n: 3, desde: 6, hasta: 9, se_ve: 'el pan en la mesa', movimiento: 'fija' },
] as Plano[]
const CORTO: EscaleraDeLaPieza = { niveles: ['hechos', 'gancho', 'en_juego', 'claridad', 'sello'], en_juego: { para: 'quien desayuna apurado', gana_o_pierde: 'pan caliente a las 6' } }
const HISTORIA: EscaleraDeLaPieza = {
  niveles: ['hechos', 'gancho', 'en_juego', 'arco', 'claridad', 'sello'],
  en_juego: { para: 'quien desayuna apurado', gana_o_pierde: 'pan caliente a las 6' },
  pregunta: { texto: '¿a qué hora sale el primer pan?', abre: 1, cierra: 3 },
}

describe('S4-03 (c) · la sección de los niveles para el agente que mira', () => {
  it('🔴 sin escalera (interruptor apagado o pieza sin escalera): nada', () => {
    expect(seccionDeLosNiveles(undefined)).toBeNull()
    expect(seccionDeLosNiveles(null)).toBeNull()
    expect(seccionDeLosNiveles({ niveles: [] })).toBeNull()
  })
  it('🔴 un corto de oferta: SOLO sus niveles declarados, con qué mirar en cada uno; el arco no se pide', () => {
    const s = seccionDeLosNiveles(CORTO)!
    expect(s).toContain('## Los niveles de la historia que declaró la mesa')
    expect(s).toContain('Juzga SOLO estos en el video')
    for (const n of ['hechos', 'gancho', 'en juego', 'claridad', 'sello']) expect(s).toContain(`- ${n}: `)
    expect(s).toContain(`- en juego: ${QUE_MIRAR_POR_NIVEL.en_juego}`)
    expect(s).not.toContain('- arco')
    expect(s).not.toContain('La pregunta')
    expect(s).toContain('En juego, según la mesa: para quien desayuna apurado · pan caliente a las 6.')
    // la falta de un nivel declarado se dice en su plano, como cualquier otra (s17)
    expect(s.split('\n').at(-1)).toBe('Si un nivel declarado no se cumple, dilo en el plano donde se ve, como cualquier otra falta.')
  })
  it('🔴 con «arco»: la pregunta, dónde abre y en qué plano tiene que quedar respondida', () => {
    const s = seccionDeLosNiveles(HISTORIA)!
    expect(s).toContain(`- arco: ${QUE_MIRAR_POR_NIVEL.arco}`)
    expect(s).toContain('La pregunta: «¿a qué hora sale el primer pan?». Se abre en el plano 1 y tiene que quedar respondida en el plano 3')
  })
  it('🔴 la tarea de la mirada la lleva después de los planos; sin escalera, la tarea es la de siempre', () => {
    const base = { cuadros: [], planos: PLANOS, segundos: 9, brief_texto: 'brief', red: 'Instagram', formato: 'reel', contrato: '{}' }
    const sin = tareaDeLaMirada(base).task
    expect(tareaDeLaMirada({ ...base, escalera: null }).task).toBe(sin)
    const con = tareaDeLaMirada({ ...base, escalera: HISTORIA }).task
    expect(con).toContain(seccionDeLosNiveles(HISTORIA)!)
    expect(con.indexOf('## Los niveles de la historia')).toBeGreaterThan(con.indexOf('## Los planos del guion'))
    expect(con.replace(`${seccionDeLosNiveles(HISTORIA)!}\n\n`, '')).toBe(sin)
  })
})

describe('S4-03 (c) · lo exacto: que la pregunta abierta se cierre en el video', () => {
  const corte = PLANOS.map(({ n, desde, hasta }) => ({ n, desde, hasta }))
  it('🔴 sin «arco» o sin escalera: ninguna ficha', () => {
    expect(fichasDeLosNiveles({ escalera: CORTO, planos: [], duracion_s: 1 })).toEqual([])
    expect(fichasDeLosNiveles({ escalera: undefined, planos: [], duracion_s: 1 })).toEqual([])
    expect(fichasDeLosNiveles({ escalera: { niveles: ['arco', 'sello'] }, planos: [], duracion_s: 1 })).toEqual([])
    // solo lo declarado: una pregunta guardada sin «arco» en los niveles no se comprueba (s07)
    expect(fichasDeLosNiveles({ escalera: { niveles: ['hechos', 'sello'], pregunta: HISTORIA.pregunta }, planos: [], duracion_s: 1 })).toEqual([])
  })
  it('🔴 el video tiene los dos planos y llega a verlos: ninguna ficha', () => {
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: 9 })).toEqual([])
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: null })).toEqual([])
  })
  it('🔴 falta el plano donde se cierra: la pregunta queda abierta', () => {
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte.slice(0, 2), duracion_s: 6 })).toEqual([{
      que: 'el video terminado no tiene el plano 3, donde la pregunta se cierra',
      contra: 'la mesa declaró «arco»: la pregunta «¿a qué hora sale el primer pan?» se abre en el plano 1 y se cierra en el plano 3',
      propuesta: 'la pregunta queda abierta: devolver a la mesa para que el plano que la cierra entre al video',
    }])
  })
  it('🔴 falta el plano donde se abre', () => {
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte.slice(1), duracion_s: 9 }).map((f) => [f.que, f.propuesta])).toEqual([
      ['el video terminado no tiene el plano 1, donde la pregunta se abre', 'la pregunta no se plantea: devolver a la mesa para que el plano que la abre entre al video'],
    ])
  })
  it('🔴 el video termina antes de que empiece el plano que cierra (justo en su inicio también cuenta); un segundo después, no', () => {
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: 6 }).map((f) => f.que)).toEqual(['el video dura 6 s y el plano 3 (donde la pregunta se cierra) empieza en el segundo 6: no llega a verse'])
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: 5.5 }).map((f) => f.que)).toEqual(['el video dura 5.5 s y el plano 3 (donde la pregunta se cierra) empieza en el segundo 6: no llega a verse'])
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: 6.5 })).toEqual([])
    expect(fichasDeLosNiveles({ escalera: { ...HISTORIA, pregunta: { texto: 'x', abre: 2, cierra: 3 } }, planos: corte, duracion_s: 2 }).map((f) => f.que)).toEqual([
      'el video dura 2 s y el plano 2 (donde la pregunta se abre) empieza en el segundo 3: no llega a verse',
      'el video dura 2 s y el plano 3 (donde la pregunta se cierra) empieza en el segundo 6: no llega a verse',
    ])
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: 0 })).toEqual([])
    expect(fichasDeLosNiveles({ escalera: HISTORIA, planos: corte, duracion_s: Number.NaN })).toEqual([])
  })
})

describe('S4-03 (c) · cableado en el paso de cuadros y en el pedido de la mirada', () => {
  const BRIEF_V = { id: 'F1-S1-ig-r9', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const encDelVideo = (escalera?: EscaleraDeLaPieza, extra: Record<string, unknown> = {}) => ({
    id: 'enc-s403c', client_id: CLIENTE, parte_id: PARTE, brief_id: BRIEF_V.id, familia: VIDEO_MESA.familia, tope_usd: 100, dry_run: false,
    estado_del_motor: { ...estadoInicial(), fichas: [], artefactos: {
      encargo: { version: 1, version_consumida: 1, datos: { brief: BRIEF_V, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, audio: 'música', segundos: 9, ...(escalera ? { escalera } : {}) } },
      video: { version: 1, version_consumida: 0, datos: { video_url: 'https://brazo.test/v.mp4' } },
      ...extra,
    } },
  })
  const pasoDe = (funcion: string) => VIDEO_MESA.pasos.find((p) => p.funcion === funcion)!
  const sacar = (dur: number) => async (_b: Buffer, planos: Array<{ n: number; desde: number }>) => ({ duracion_s: dur, cuadros: planos.map((p) => ({ plano: p.n, segundo: Number(p.desde) + 1, bytes: Buffer.from(`jpg-${p.n}`) })), senales: { duracion_s: dur, por_plano: [] } as never })

  it('🔴 el paso de cuadros suma la ficha `nivel-*` (medidas, sugerencia) si el video corta antes de que la pregunta se cierre', async () => {
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    M.P.sacarCuadros = sacar(6) as never
    const s = await ejecutarCodigoV(M.P, encDelVideo(HISTORIA) as never, VIDEO_MESA, pasoDe('cuadros_video'))
    const fichas = s.res.fichas ?? []
    expect(fichas).toEqual([expect.objectContaining({ donde: 'medidas', gravedad: 'sugerencia', origen: 'chequeo', que: 'el video dura 6 s y el plano 3 (donde la pregunta se cierra) empieza en el segundo 6: no llega a verse' })])
    // la ficha lleva lo que la mesa declaró (contra qué) y qué hacer (s26)
    expect(fichas[0]).toMatchObject({ contra_que: fichasDeLosNiveles({ escalera: HISTORIA, planos: PLANOS, duracion_s: 6 })[0].contra, propuesta: 'revisar el largo del video o del corte: el plano tiene que entrar completo antes del final' })
    expect(String(fichas[0].id)).toMatch(/^nivel-\d+-0$/)
    expect(s.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: ['mirada', 'medidas'] })
  })
  it('🔴 sin escalera, o con el video completo: ninguna ficha de niveles', async () => {
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    M.P.sacarCuadros = sacar(6) as never
    expect((await ejecutarCodigoV(M.P, encDelVideo() as never, VIDEO_MESA, pasoDe('cuadros_video'))).res.fichas ?? []).toEqual([])
    M.P.sacarCuadros = sacar(9) as never
    expect((await ejecutarCodigoV(M.P, encDelVideo(HISTORIA) as never, VIDEO_MESA, pasoDe('cuadros_video'))).res.fichas ?? []).toEqual([])
  })
  it('🔴 el pedido del agente que mira lleva la sección de los niveles de la escalera guardada; sin escalera, no', () => {
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_MIRAR_VIDEO)!
    const cuadros = { cuadros_video: { version: 1, version_consumida: 0, datos: { cuadros: PLANOS.map((p) => ({ plano: p.n, segundo: p.desde + 1, url: `https://almacen.test/c${p.n}.jpg` })), hay_cuadros: true, senales: null } } }
    const con = armarPedidoV(paso, encDelVideo(CORTO, cuadros).estado_del_motor as never)!
    expect(con.task).toContain(seccionDeLosNiveles(CORTO)!)
    const sin = armarPedidoV(paso, encDelVideo(undefined, cuadros).estado_del_motor as never)!
    expect(sin.task).not.toContain('## Los niveles de la historia')
    expect(con.task.replace(`${seccionDeLosNiveles(CORTO)!}\n\n`, '')).toBe(sin.task)
  })
})
