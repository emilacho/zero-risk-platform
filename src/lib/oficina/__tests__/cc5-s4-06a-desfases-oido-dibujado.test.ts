/**
 * 22-dic · Sprint 4 · S4-06 (a) (CC5) · lo que se oye contra lo que se dibuja (textos y subtítulos), con su segundo. Código exacto, sin Gemini; fichas de sugerencia.
 */
import { describe, expect, it } from 'vitest'
import { desfasesDeLoDibujado, desfasesDeSubtitulos, desfasesDeTextos, MAX_FICHAS_DE_DESFASE, reloj, revisionDeDesfasesEncendida } from '../video/desfases'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { estadoInicial } from '../tipos'
import { CLIENTE, FUENTES, PARTE, crearMemoria } from './memoria'
import type { Plano } from '../video/guion'

/** «Pan de masa madre, horneado a las seis.» dicho entre 1.0 y 3.5 s */
const OIDO = [
  { texto: 'Pan', desde: 1.0, hasta: 1.3 }, { texto: 'de', desde: 1.3, hasta: 1.4 }, { texto: 'masa', desde: 1.4, hasta: 1.8 }, { texto: 'madre,', desde: 1.8, hasta: 2.2 },
  { texto: 'horneado', desde: 2.4, hasta: 2.9 }, { texto: 'a', desde: 2.9, hasta: 3.0 }, { texto: 'las', desde: 3.0, hasta: 3.1 }, { texto: 'seis.', desde: 3.1, hasta: 3.5 },
]
const grupo = (palabras: Array<[string, number]>) => ({ desde: palabras[0][1], hasta: palabras.at(-1)![1] + 0.3, palabras: palabras.map(([texto, desde]) => ({ texto, desde, hasta: desde + 0.3 })) })

describe('S4-06 (a) · el reloj de las fichas', () => {
  it('🔴 mm:ss con un decimal solo si hace falta', () => {
    expect(reloj(4)).toBe('00:04')
    expect(reloj(4.25)).toBe('00:04.3')
    expect(reloj(64)).toBe('01:04')
    expect(reloj(59.96)).toBe('01:00')
    expect(reloj(-2)).toBe('00:00')
  })
})

describe('S4-06 (a) · subtítulos contra la voz', () => {
  it('🔴 en sincronía (hasta 0.25 s de diferencia): ninguna ficha', () => {
    expect(desfasesDeSubtitulos(OIDO, [grupo([['Pan', 1.0], ['de', 1.3], ['masa', 1.65], ['madre', 1.8]])])).toEqual([])
    // justo pasando la tolerancia sí (d01)
    expect(desfasesDeSubtitulos(OIDO, [grupo([['Pan', 1.3]])]).map((f) => f.que)).toEqual(['en 00:01.3 el subtítulo «Pan» aparece 0.3 s después de que se oiga'])
  })
  it('🔴 un tramo que entra antes: UNA ficha con su primer segundo y el peor desfase; las palabras sin tilde, mayúsculas ni signos casan igual', () => {
    expect(desfasesDeSubtitulos(OIDO, [grupo([['PAN', 0.4], ['de', 0.8], ['masa', 1.4]]), grupo([['madre', 1.8]])])).toEqual([{
      que: 'en 00:00.4 el subtítulo «PAN de» aparece 0.6 s antes de que se oiga',
      contra: 'lo que se oye en el video (palabras con su segundo) contra lo que se dibuja',
      propuesta: 'revisar la composición de los subtítulos: cada palabra entra cuando suena',
    }])
    // el peor desfase del tramo, aunque no sea la primera palabra (d17)
    expect(desfasesDeSubtitulos(OIDO, [grupo([['Pan', 0.6], ['de', 0.3]])]).map((f) => f.que)).toEqual(['en 00:00.6 el subtítulo «Pan de» aparece 1 s antes de que se oiga'])
    expect(desfasesDeSubtitulos([{ texto: 'Olón', desde: 2 }], [grupo([['olon', 3]])]).map((f) => f.que)).toEqual(['en 00:03 el subtítulo «olon» aparece 1 s después de que se oiga'])
  })
  it('🔴 dos tramos separados por una palabra en sincronía, o que cambian de sentido, son dos fichas', () => {
    const q = desfasesDeSubtitulos(OIDO, [grupo([['Pan', 1.5], ['de', 1.3], ['masa', 2.0], ['madre', 1.2]])]).map((f) => f.que)
    expect(q).toEqual([
      'en 00:01.5 el subtítulo «Pan» aparece 0.5 s después de que se oiga',
      'en 00:02 el subtítulo «masa» aparece 0.6 s después de que se oiga',
      'en 00:01.2 el subtítulo «madre» aparece 0.6 s antes de que se oiga',
    ])
  })
  it('🔴 una palabra dibujada que no se oyó (o está lejos) no se compara y corta el tramo; lo que sigue busca su pareja desde la última hallada', () => {
    expect(desfasesDeSubtitulos(OIDO, [grupo([['Pan', 0.2], ['integral', 0.5], ['de', 0.6]])]).map((f) => f.que)).toEqual([
      'en 00:00.2 el subtítulo «Pan» aparece 0.8 s antes de que se oiga',
      'en 00:00.6 el subtítulo «de» aparece 0.7 s antes de que se oiga',
    ])
    // «seis» está a 7 palabras de «Pan»: fuera de la ventana de pareja
    expect(desfasesDeSubtitulos(OIDO, [grupo([['seis', 0]])])).toEqual([])
    // la misma palabra repetida casa con la oída siguiente, no con la primera otra vez
    const rep = [{ texto: 'sí', desde: 1 }, { texto: 'sí', desde: 3 }]
    expect(desfasesDeSubtitulos(rep, [grupo([['sí', 1], ['sí', 3]])])).toEqual([])
  })
  it('🔴 sin subtítulos, sin oído o con datos rotos: nada', () => {
    expect(desfasesDeSubtitulos(OIDO, null)).toEqual([])
    expect(desfasesDeSubtitulos([], [grupo([['Pan', 9]])])).toEqual([])
    expect(desfasesDeSubtitulos([{ texto: 'Pan', desde: Number.NaN }], [grupo([['Pan', 9]])])).toEqual([])
    expect(desfasesDeSubtitulos(OIDO, [{ desde: 0, hasta: 1, palabras: [{ texto: '¡!', desde: 0, hasta: 1 }, { texto: 'Pan', desde: Number.NaN, hasta: 1 }] }, { desde: 0, hasta: 1 } as never])).toEqual([])
  })
})

describe('S4-06 (a) · texto en pantalla contra la voz', () => {
  const t = (texto: string, desde: number, hasta: number) => ({ texto, desde, hasta })
  it('🔴 solo se mide el texto que la voz dice (sus palabras seguidas); el que no dice, no', () => {
    expect(desfasesDeTextos(OIDO, [t('Desde las 6', 0, 2), t('Pan madre', 0, 9)])).toEqual([])
    // la primera palabra sola no basta (d21) · un texto de puros signos no se mide (d20)
    expect(desfasesDeTextos(OIDO, [t('Pan integral', 3, 5), t('¡ ! —', 3, 5)])).toEqual([])
  })
  it('🔴 entra con la voz (hasta 1 s antes o 0.5 s después): ninguna ficha', () => {
    expect(desfasesDeTextos(OIDO, [t('Masa madre', 0.4, 3), t('Horneado a las seis', 2.9, 5)])).toEqual([])
    // pasando apenas el medio segundo, sí (d25)
    expect(desfasesDeTextos(OIDO, [t('Horneado a las seis', 2.95, 5)]).map((f) => f.que)).toEqual(['en 00:03 el texto «Horneado a las seis» aparece 0.6 s después de que la voz lo diga (en 00:02.4)'])
  })
  it('🔴 aparece antes de más, después de más, o ya se fue: cada una con su segundo y el de la voz', () => {
    expect(desfasesDeTextos(OIDO, [t('masa madre', 0.3, 3), t('Horneado a las seis', 3.0, 5), t('PAN DE MASA', 0, 1)]).map((f) => [f.que, f.propuesta])).toEqual([
      ['en 00:00.3 el texto «masa madre» aparece 1.1 s antes de que la voz lo diga (en 00:01.4)', 'que el texto entre con la voz, en 00:01.4'],
      ['en 00:03 el texto «Horneado a las seis» aparece 0.6 s después de que la voz lo diga (en 00:02.4)', 'que el texto entre con la voz, en 00:02.4'],
      ['en 00:01 el texto «PAN DE MASA» ya se fue y la voz lo dice recién en 00:01', 'que el texto entre con la voz, en 00:01'],
    ])
  })
  it('🔴 textos vacíos o sin tiempos: se ignoran', () => {
    expect(desfasesDeTextos(OIDO, [t('  ', 0, 1), t('masa madre', Number.NaN, 3), t('masa madre', 0, Number.POSITIVE_INFINITY), null as never])).toEqual([])
    expect(desfasesDeTextos(OIDO, undefined)).toEqual([])
  })
})

describe('S4-06 (a) · las dos juntas: en orden de segundo y con tope', () => {
  it('🔴 sin oído: nada (aunque haya dibujado)', () => {
    expect(desfasesDeLoDibujado({ oidas: undefined, textos: [{ texto: 'masa madre', desde: 0, hasta: 3 }] })).toEqual([])
    expect(desfasesDeLoDibujado({ oidas: [], subtitulos: [grupo([['Pan', 9]])] })).toEqual([])
  })
  it('🔴 textos y subtítulos mezclados por segundo', () => {
    const q = desfasesDeLoDibujado({ oidas: OIDO, textos: [{ texto: 'Horneado a las seis', desde: 3.2, hasta: 5 }], subtitulos: [grupo([['Pan', 0.2]])] }).map((f) => f.que)
    expect(q).toEqual(['en 00:00.2 el subtítulo «Pan» aparece 0.8 s antes de que se oiga', 'en 00:03.2 el texto «Horneado a las seis» aparece 0.8 s después de que la voz lo diga (en 00:02.4)'])
  })
  it('🔴 más de 5: las 4 primeras y una que cuenta el resto (con la primera que no entró)', () => {
    const oidas = Array.from({ length: 8 }, (_, i) => ({ texto: `p${i}`, desde: i * 2 }))
    const subtitulos = [grupo(oidas.map((o, i) => [o.texto, o.desde + (i % 2 ? 1 : -1)] as [string, number]))]
    const f = desfasesDeLoDibujado({ oidas, subtitulos })
    expect(MAX_FICHAS_DE_DESFASE).toBe(5)
    expect(f).toHaveLength(5)
    expect(f.slice(0, 4).map((x) => x.que.slice(0, 9))).toEqual(['en 00:00 ', 'en 00:03 ', 'en 00:03 ', 'en 00:07 '])
    expect(f[4].que).toBe('4 desfases más entre lo que se oye y lo que se dibuja (el primero: en 00:07 el subtítulo «p4» aparece 1 s antes de que se oiga)')
    expect(f[4].propuesta).toBe('revisar la composición completa contra la voz')
    // exactamente 5: las 5, sin resumen (d28)
    const cinco = desfasesDeLoDibujado({ oidas, subtitulos: [grupo(oidas.slice(0, 5).map((o, i) => [o.texto, o.desde + (i % 2 ? 1 : -1)] as [string, number]))] })
    expect(cinco.map((x) => x.que.slice(0, 3))).toEqual(['en ', 'en ', 'en ', 'en ', 'en '])
    // el orden cuenta los minutos (d31): 01:00.5 va después de 00:59
    const largo = desfasesDeLoDibujado({ oidas: [{ texto: 'uno', desde: 58 }, { texto: 'dos', desde: 62 }], subtitulos: [grupo([['dos', 60.5]])], textos: [{ texto: 'uno', desde: 59.5, hasta: 61 }] }).map((x) => x.que.slice(0, 10))
    expect(largo).toEqual(['en 00:59.5', 'en 01:00.5'])
  })
})

describe('S4-06 (a) · en el paso de cuadros, detrás de su interruptor', () => {
  const PLANOS = [{ n: 1, desde: 0, hasta: 3, se_ve: 'la fachada', movimiento: 'fija' }, { n: 2, desde: 3, hasta: 6, se_ve: 'el pan', movimiento: 'fija' }] as Plano[]
  const BRIEF_V = { id: 'F1-S1-ig-r9', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const linea = { version: 1, relacion: '9:16', resolucion: '720p', clips: [], textos: [{ texto: 'masa madre', desde: 0.2, hasta: 3 }], cierre: null, subtitulos: [grupo([['Pan', 1.0], ['horneado', 3.4]])] }
  const enc = (video: Record<string, unknown>) => ({
    id: 'enc-s406a', client_id: CLIENTE, parte_id: PARTE, brief_id: BRIEF_V.id, familia: VIDEO_MESA.familia, tope_usd: 100, dry_run: false,
    estado_del_motor: { ...estadoInicial(), fichas: [], artefactos: {
      encargo: { version: 1, version_consumida: 1, datos: { brief: BRIEF_V, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, audio: 'voz', segundos: 6 } },
      video: { version: 1, version_consumida: 0, datos: { video_url: 'https://brazo.test/v.mp4', ...video } },
    } },
  })
  const compuesto = { compuesto: true, de: 'x', textos: 1, con_cierre: false, subtitulos: 1, segundos_de_render: 1, pedidos_de_render: 1, avisos: [], linea }
  const encendida = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video ?? {}), revision_de_desfases: true } } }
  const paso = VIDEO_MESA.pasos.find((p) => p.funcion === 'cuadros_video')!
  const correr = async (pl: typeof VIDEO_MESA, video: Record<string, unknown>) => {
    const M = crearMemoria({ plantilla: pl })
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 6, cuadros: planos.map((p) => ({ plano: p.n, segundo: Number(p.desde) + 1, bytes: Buffer.from(`jpg-${p.n}`) })), senales: { duracion_s: 6, por_plano: [] } as never })
    return (await ejecutarCodigoV(M.P, enc(video) as never, pl, paso)).res.fichas ?? []
  }
  it('🔴 el interruptor: solo con `true` exacto; la plantilla viva lo trae apagado', () => {
    expect(revisionDeDesfasesEncendida(VIDEO_MESA)).toBe(false)
    expect(revisionDeDesfasesEncendida(encendida)).toBe(true)
    expect(revisionDeDesfasesEncendida({ limites: { video: { revision_de_desfases: 'true' } } } as never)).toBe(false)
    expect(revisionDeDesfasesEncendida({ limites: {} } as never)).toBe(false)
  })
  it('🔴 encendida, con oído y lo compuesto: fichas `desfase-*` (medidas, sugerencia) con su segundo', async () => {
    const f = await correr(encendida, { oido: { palabras: OIDO, texto_oido: null, inicio_de_voz: 1 }, compuesto })
    expect(f).toEqual([
      expect.objectContaining({ origen: 'chequeo', donde: 'medidas', gravedad: 'sugerencia', que: 'en 00:00.2 el texto «masa madre» aparece 1.2 s antes de que la voz lo diga (en 00:01.4)', contra_que: 'lo que se oye en el video (palabras con su segundo) contra lo que se dibuja', propuesta: 'que el texto entre con la voz, en 00:01.4' }),
      expect.objectContaining({ donde: 'medidas', gravedad: 'sugerencia', que: 'en 00:03.4 el subtítulo «horneado» aparece 1 s después de que se oiga' }),
    ])
    expect(f.map((x) => String(x.id))).toEqual([expect.stringMatching(/^desfase-\d+-0$/), expect.stringMatching(/^desfase-\d+-1$/)])
  })
  it('🔴 apagada, sin componer o sin la línea de lo dibujado: ninguna ficha', async () => {
    const oido = { palabras: OIDO, texto_oido: null, inicio_de_voz: 1 }
    expect(await correr(VIDEO_MESA, { oido, compuesto })).toEqual([])
    expect(await correr(encendida, { oido, compuesto: { compuesto: false, motivo: 'x', pedidos_de_render: 0, avisos: [] } })).toEqual([])
    expect(await correr(encendida, { oido, compuesto: { ...compuesto, linea: undefined } })).toEqual([])
    expect(await correr(encendida, { compuesto })).toEqual([])
  })
})
