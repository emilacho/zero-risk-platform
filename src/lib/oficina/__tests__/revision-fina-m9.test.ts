/**
 * SPRINT 3 · M9 · LA REVISIÓN MÁS FINA, HECHA CON CÓDIGO (CC2 · GO Lenovo 29-nov · informe de mejoras M9 🟢 CC6 · OpenMontage A5 y A6) · certifica CC6.
 *  · el código mide lo exacto (cuadro 0, saltos cuadro a cuadro, audio, promesa de movimiento, frases que suenan a IA) y lo AVISA: nunca frena;
 *  · el agente que mira el video repasa una lista fija de críticas y devuelve plano · campo · límite;
 *  · la entrega dice qué quedó imperfecto.
 * Sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { arranqueDelVideo, audioDeLaSalida, fichasDeLasMedidas, hayPistaDeAudio, laHojaPideVoz, luzDeLaSalida, medidasLegibles, pideMovimiento, saltosPorPlano, type MedidasDelVideo } from '../video/medidas'
import { medirElVideo } from '../video/cuadros'
import { FILTROS_DE_LUZ as FILTROS_DE_LUZ_M9 } from '../video/medidas'
import { CRITICAS_FIJAS, leerMirada, lineaDeLaDevolucion, avisoDeLaMiradaALaMesa, tareaDeLaMirada } from '../video/mirada'
import { FRASES_QUE_SUENAN_A_IA, formasDeIA, frasesDeIA, frasesEncontradas } from '../frases-de-ia'
import { ejecutarCodigoV, queQuedoImperfecto } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { estadoInicial } from '../tipos'
import { CLIENTE, FUENTES, PARTE, crearMemoria } from './memoria'
import { procesarSalida } from '../salida'
import { fichaNueva } from '../ayudas'
import type { Plano } from '../video/guion'

const PLANOS = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'la fachada', movimiento: 'acercamiento lento' },
  { n: 2, desde: 3, hasta: 6, se_ve: 'el plato', movimiento: 'fija' },
] as Plano[]

/** la salida de `metadata=mode=print` tal como la escribe ffmpeg (dos filtros: YAVG e YDIF) */
const luzFfmpeg = (cuadros: Array<[number, number, number]>) => cuadros.flatMap(([t, yavg, ydif], i) => [
  `[Parsed_metadata_1 @ 0000] frame:${i}    pts:${i * 512} pts_time:${t}`,
  `[Parsed_metadata_1 @ 0000] lavfi.signalstats.YAVG=${yavg}`,
  `[Parsed_metadata_2 @ 0000] frame:${i}    pts:${i * 512} pts_time:${t}`,
  `[Parsed_metadata_2 @ 0000] lavfi.signalstats.YDIF=${ydif}`,
]).join('\n')
const parejo = (desde: number, hasta: number, yavg = 120, ydif = 1.5): Array<[number, number, number]> => Array.from({ length: Math.round((hasta - desde) * 10) }, (_, i) => [Math.round((desde + i / 10) * 100) / 100, yavg, ydif])

describe('M9 · la luz cuadro a cuadro', () => {
  it('🔴 lee YAVG e YDIF por cuadro de la salida real de ffmpeg', () => {
    expect(luzDeLaSalida(luzFfmpeg([[0, 16.2, 0], [0.04, 80, 12.5]]))).toEqual([{ t: 0, yavg: 16.2, ydif: 0 }, { t: 0.04, yavg: 80, ydif: 12.5 }])
  })
  it('🔴 el cuadro 0: negro, fundido o en imagen', () => {
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg([[0, 16, 0], ...parejo(0.1, 2)])))).toMatchObject({ negro: true, fundido: false })
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg([[0, 40, 0], ...parejo(0.1, 2)])))).toMatchObject({ negro: false, fundido: true })
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg(parejo(0, 2))))).toMatchObject({ negro: false, fundido: false })
    expect(arranqueDelVideo([])).toBeNull()
  })
  it('🔴 los saltos de brillo DENTRO del plano cuentan; en un corte o en el borde del plano, no', () => {
    const cuadros = [...parejo(0, 6)]
    for (const t of [1, 2]) cuadros[cuadros.findIndex((c) => c[0] === t)][2] = 30 // dos saltos en el plano 1
    cuadros[cuadros.findIndex((c) => c[0] === 4.5)][2] = 30 // uno en el plano 2, justo donde ffmpeg vio un corte
    cuadros[cuadros.findIndex((c) => c[0] === 3)][2] = 30 // la frontera entre planos
    const s = saltosPorPlano(luzDeLaSalida(luzFfmpeg(cuadros)), PLANOS, [4.5])
    expect(s).toEqual([{ plano: 1, saltos: [1, 2] }, { plano: 2, saltos: [] }])
  })
})

describe('M9 · el audio', () => {
  const EBUR = [
    '[Parsed_ebur128_0 @ 0000] Summary:',
    '  Integrated loudness:', '    I:         -13.6 LUFS', '    Threshold: -24.0 LUFS',
    '  True peak:', '    Peak:       -0.4 dBFS',
    '[silencedetect @ 0000] silence_start: 3.1', '[silencedetect @ 0000] silence_end: 6 | silence_duration: 2.9',
  ].join('\n')
  it('🔴 volumen, pico y silencio por plano; sin pista, lo dice', () => {
    expect(audioDeLaSalida(EBUR, PLANOS, 6, true)).toEqual({ hay_audio: true, lufs: -13.6, pico_dbfs: -0.4, por_plano: [{ plano: 1, silencio_s: 0 }, { plano: 2, silencio_s: 2.9 }] })
    expect(audioDeLaSalida('', PLANOS, 6, false)).toEqual({ hay_audio: false, lufs: null, pico_dbfs: null, por_plano: [] })
    expect(hayPistaDeAudio('  Stream #0:0[0x1](und): Video: h264\n  Stream #0:1[0x2](und): Audio: aac (LC), 44100 Hz')).toBe(true)
    expect(hayPistaDeAudio('  Stream #0:0[0x1](und): Video: h264')).toBe(false)
  })
  it('🔴 la hoja pide voz / el plano pide movimiento (palabras de la hoja, no un juicio)', () => {
    expect(laHojaPideVoz('locución cálida de la dueña, música suave debajo')).toBe(true)
    expect(laHojaPideVoz('música acústica y ambiente de cocina')).toBe(false)
    expect(pideMovimiento('acercamiento lento')).toBe(true)
    expect(pideMovimiento('fija')).toBe(false)
    expect(pideMovimiento('cámara estática en trípode')).toBe(false)
    expect(pideMovimiento(undefined)).toBe(false)
  })
})

describe('M9 · las fichas de lo medido (sugerencias)', () => {
  const base: MedidasDelVideo = { arranque: { yavg: 120, negro: false, fundido: false }, saltos_por_plano: [{ plano: 1, saltos: [] }, { plano: 2, saltos: [] }], audio: { hay_audio: true, lufs: -14, pico_dbfs: -2, por_plano: [{ plano: 1, silencio_s: 0 }, { plano: 2, silencio_s: 0 }] } }
  const fichas = (m: Partial<MedidasDelVideo> | null, extra: { audio?: string; congelado?: Array<{ plano: number; congelado_s: number }> } = {}) =>
    fichasDeLasMedidas({ medidas: m ? { ...base, ...m } : null, planos: PLANOS, audio_de_la_hoja: extra.audio ?? 'música', congelado_por_plano: extra.congelado ?? [] })
  it('🔴 un video sano: ninguna ficha; sin medidas, ninguna', () => {
    expect(fichas({})).toEqual([])
    expect(fichas(null)).toEqual([])
  })
  it('🔴 cuadro 0 negro, fundido, saltos, sin audio, saturado, volumen fuera, silencio donde la hoja pide voz y la promesa de movimiento', () => {
    expect(fichas({ arranque: { yavg: 16, negro: true, fundido: false } }).map((f) => f.que)).toEqual([expect.stringContaining('el cuadro 0 del video es negro')])
    expect(fichas({ arranque: { yavg: 40, negro: false, fundido: true } }).map((f) => f.que)).toEqual([expect.stringContaining('arranca con un fundido')])
    expect(fichas({ saltos_por_plano: [{ plano: 1, saltos: [1] }] })).toEqual([])
    expect(fichas({ saltos_por_plano: [{ plano: 1, saltos: [1, 2] }] }).map((f) => f.que)).toEqual([expect.stringContaining('el plano 1 tiene 2 saltos de brillo')])
    expect(fichas({ audio: { hay_audio: false, lufs: null, pico_dbfs: null, por_plano: [] } }).map((f) => f.que)).toEqual(['el video no tiene pista de audio'])
    expect(fichas({ audio: { ...base.audio!, pico_dbfs: -0.5 } }).map((f) => f.que)).toEqual([expect.stringContaining('satura')])
    expect(fichas({ audio: { ...base.audio!, lufs: -20 } }).map((f) => f.que)).toEqual([expect.stringContaining('-20 LUFS')])
    expect(fichas({ audio: { ...base.audio!, lufs: -15.5 } })).toEqual([])
    const silencio = { audio: { ...base.audio!, por_plano: [{ plano: 1, silencio_s: 0 }, { plano: 2, silencio_s: 2.6 }] } }
    expect(fichas(silencio, { audio: 'locución de la dueña' }).map((f) => f.que)).toEqual([expect.stringContaining('el plano 2 está en silencio')])
    expect(fichas(silencio, { audio: 'música' })).toEqual([])
    expect(fichas({}, { congelado: [{ plano: 1, congelado_s: 2 }] }).map((f) => f.que)).toEqual([expect.stringContaining('pidió movimiento («acercamiento lento») y quedó quieto')])
    expect(fichas({}, { congelado: [{ plano: 2, congelado_s: 3 }] })).toEqual([])
  })
  it('🔴 para el agente, las medidas legibles (dato); sin medidas, nada', () => {
    const t = medidasLegibles({ ...base, arranque: { yavg: 16, negro: true, fundido: false }, saltos_por_plano: [{ plano: 2, saltos: [4, 5] }] })
    expect(t).toContain('- cuadro 0: brillo 16 · NEGRO')
    expect(t).toContain('- plano 2: 2 salto(s) de brillo sin corte (s 4, 5)')
    expect(t).toContain('- audio: -14 LUFS · pico -2 dBFS')
    expect(medidasLegibles(null)).toBe('')
  })
})

describe('M9 · la mirada: lista fija de críticas y devolución medible', () => {
  const t = tareaDeLaMirada({ cuadros: [{ plano: 1, segundo: 1.5, url: 'https://c/1.jpg' }], planos: PLANOS, segundos: 6, brief_texto: 'FILA', red: 'instagram', formato: 'reel', contrato: '{}', senales: { duracion_s: 6, por_plano: [], medidas: { arranque: { yavg: 16, negro: true, fundido: false }, saltos_por_plano: [], audio: null } } })
  it('🔴 el pedido trae la lista fija, la pregunta de marca y lo que midió el código; juzga el agente', () => {
    for (const c of CRITICAS_FIJAS) expect(t.task).toContain(c)
    expect(t.task).toContain('¿podría ser el video de otro producto o de otra marca?')
    expect(t.task).toContain('## Lo que midió el código (cuadro 0, cuadro a cuadro y audio)')
    expect(t.task).toContain('- cuadro 0: brillo 16 · NEGRO')
    expect(t.task).toContain('lo importante lo decides tú')
    expect(t.task).toMatch(/en «limite» cuánto, con algo medible/)
  })
  it('🔴 el esquema acepta campo y límite (opcionales) y la devolución los dice; sin ellos, la línea de siempre', () => {
    const bien = procesarSalida(JSON.stringify({ coincide: false, faltantes: [{ plano: 3, campo: 'Dice', que_falta: 'la voz no cabe', limite: 'máx. 12 palabras' }, { plano: 1, que_falta: 'no se ve la fachada' }], por_plano: [] }), 'mirada_video.v1', 0, 1)
    expect(bien.ok).toBe(true)
    const m = leerMirada((bien as { valor: Record<string, unknown> }).valor)
    expect(m.faltantes).toEqual([{ plano: 3, campo: 'Dice', que_falta: 'la voz no cabe', limite: 'máx. 12 palabras' }, { plano: 1, que_falta: 'no se ve la fachada' }])
    expect(m.faltantes.map(lineaDeLaDevolucion)).toEqual(['- plano 3 · Dice: la voz no cabe (límite: máx. 12 palabras)', '- plano 1: no se ve la fachada'])
    expect(avisoDeLaMiradaALaMesa(m)).toContain('- plano 3 · Dice: la voz no cabe (límite: máx. 12 palabras)')
    expect(procesarSalida(JSON.stringify({ coincide: true, faltantes: [{ que_falta: 'x', otra: 1 }], por_plano: [] }), 'mirada_video.v1', 0, 1).ok).toBe(false)
  })
})

describe('M9 · frases que suenan a IA (lista: solo avisa)', () => {
  it('🔴 encuentra frases enteras sin importar tildes ni mayúsculas; no confunde partes de palabras', () => {
    const lista = frasesDeIA(undefined)
    expect(frasesEncontradas('¡Sumérgete en el sabor! Llevamos tu almuerzo al siguiente nivel.', lista)).toEqual(['al siguiente nivel', 'sumergete'])
    expect(frasesEncontradas('Pan de masa madre, horneado a las 6 de la mañana.', lista)).toEqual([])
    expect(frasesEncontradas('Desbloqueamos la puerta a las 7', lista)).toEqual([])
  })
  it('🔴 la plantilla suma y quita frases (dato)', () => {
    const lista = frasesDeIA({ frases_de_ia: { sumar: ['Calidad Premium'], quitar: ['en definitiva'] } })
    expect(lista).toContain('calidad premium')
    expect(lista).not.toContain('en definitiva')
    expect(lista.length).toBe(FRASES_QUE_SUENAN_A_IA.length)
  })
})

describe('M9 · la entrega dice qué quedó imperfecto', () => {
  it('🔴 las fichas abiertas, primero las que bloquean; las tomadas no; sin ninguna, nada', () => {
    const f = [
      fichaNueva('a', 'chequeo', 'medidas', 'sugerencia', 'el plano 2 tiene 3 saltos de brillo', 'x', 'y'),
      fichaNueva('b', 'chequeo', 'mirada', 'bloquea', 'el agente dice que no se ve el producto', 'x', 'y'),
      { ...fichaNueva('c', 'chequeo', 'texto', 'sugerencia', 'ya resuelta', 'x', 'y'), estado: 'tomada' as const },
    ]
    expect(queQuedoImperfecto(f)).toBe(['## Qué quedó imperfecto', '- [bloquea] mirada: el agente dice que no se ve el producto', '- [sugerencia] medidas: el plano 2 tiene 3 saltos de brillo'].join('\n'))
    expect(queQuedoImperfecto([])).toBe('')
  })
})

describe('M9 · las FORMAS que delatan texto generado (skill #6 · marketingskills `2bf95ed`, MIT · adaptadas al español; solo avisan)', () => {
  const formas = (t: string, corto = true) => formasDeIA(t, { corto }).map((f) => f.forma)
  it('🔴 el contraste «no es X, es Y» y sus variantes', () => {
    expect(formas('No es un café, es un ritual.')).toEqual(['contraste'])
    expect(formas('No porque sea barato. Porque dura años.')).toEqual(['contraste'])
    expect(formas('No solo vendemos pan, sino que lo horneamos a diario.')).toEqual(['contraste'])
    expect(formas('Menos espera, más sabor.')).toEqual(['contraste'])
    expect(formas('El local no abre los lunes. Abrimos de martes a domingo.')).toEqual([])
  })
  it('🔴 la lista de negaciones (3 o más) se avisa; una sola ausencia, no', () => {
    expect(formas('Sin gluten, sin azúcar y sin conservantes.')).toEqual(['lista_de_negaciones'])
    expect(formas('No reservas. No filas. No esperas.')).toEqual(['lista_de_negaciones'])
    expect(formas('Envío sin costo a todo Quito.')).toEqual([])
    expect(formas('Sin gluten y sin azúcar.')).toEqual([])
  })
  it('🔴 la pregunta que rotula lo propio y se contesta sola; la pregunta en la voz del cliente, no', () => {
    expect(formas('¿El resultado? Pan crujiente en 10 minutos.')).toEqual(['pregunta_que_se_contesta'])
    expect(formas('¿Lo mejor? Te lo llevamos a casa.')).toEqual(['pregunta_que_se_contesta'])
    expect(formas('¿Tienes prisa? Pide por WhatsApp.')).toEqual([])
  })
  it('🔴 la revelación con dos puntos; los dos puntos de un horario o una lista, no', () => {
    expect(formas('Lo mejor: el horno de leña.')).toEqual(['revelacion_con_dos_puntos'])
    expect(formas('El secreto: masa madre de 48 horas.')).toEqual(['revelacion_con_dos_puntos'])
    expect(formas('Horario: de 7:00 a 19:00.')).toEqual([])
  })
  it('🔴 la raya delata en el texto corto (pie, texto en pantalla), no en lo hablado; el guion de un rango «0–3 s» no cuenta', () => {
    expect(formas('Pan recién hecho — todos los días.')).toEqual(['raya'])
    expect(formas('Pan recién hecho — todos los días.', false)).toEqual([])
    expect(formas('Del 0–3 de diciembre, 2x1.')).toEqual([])
  })
  it('🔴 un texto concreto no da nada', () => {
    expect(formasDeIA('Pan de masa madre, horneado a las 6. Pídelo al 099 000 0000.', { corto: true })).toEqual([])
  })
  it('🔴 la fuente queda anotada con versión fija y licencia', async () => {
    const fs = await import('node:fs')
    const src = fs.readFileSync(new URL('../frases-de-ia.ts', import.meta.url), 'utf8')
    expect(src).toContain('coreyhaines31/marketingskills')
    expect(src).toContain('`2bf95ed`')
    expect(src).toContain('licencia MIT')
  })
})

describe('M9 · las formas llegan a la revisión por el camino real (paso chequeos_video)', () => {
  const BRIEF = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const correr = async (pie: string, texto_en_pantalla: string, audio: string) => {
    const enc = {
      id: 'enc-m9', client_id: CLIENTE, parte_id: PARTE, brief_id: BRIEF.id, familia: VIDEO_MESA.familia, tope_usd: 100, dry_run: true,
      estado_del_motor: { ...estadoInicial(), artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: BRIEF, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
        copy_video: { version: 1, version_consumida: 0, datos: { pie_de_foto: pie, hashtags: ['#pan'] } },
        guion: { version: 1, version_consumida: 0, datos: { planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'el horno', texto_en_pantalla }], audio, segundos: 3 } },
      } },
    }
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    const s = await ejecutarCodigoV(M.P, enc as never, VIDEO_MESA, VIDEO_MESA.pasos.find((p) => p.funcion === 'chequeos_video')!)
    return (s.res.fichas ?? []).filter((f) => f.contra_que === 'formas de frase que suenan a IA').map((f) => String(f.que))
  }
  it('🔴 el pie, el texto en pantalla y el audio se revisan; la raya solo cuenta en lo corto; todo es sugerencia', async () => {
    const q = await correr('No es pan, es un ritual — ven hoy.', '¿El resultado? Pan crujiente.', 'Voz: no es un café, es un ritual — dice la dueña.')
    expect(q).toEqual([
      expect.stringMatching(/^el pie arma un contraste.*; usa raya/),
      expect.stringMatching(/^el texto en pantalla del plano 1 hace una pregunta y se la contesta/),
      expect.stringMatching(/^el audio del guion arma un contraste/),
    ])
    expect(q[2]).not.toMatch(/raya/)
  })
  it('🔴 con texto concreto no hay ficha de formas', async () => {
    expect(await correr('Pan de masa madre, horneado a las 6.', 'Desde las 6', 'Voz: abrimos a las 6.')).toEqual([])
  })
})

describe('M9 · 🟡 de CC6 (adelanto 30-nov 15:55Z): los avisos no dicen lo contrario de la hoja', () => {
  it('🔴 «sin voz» no pide voz: la negación en el mismo trozo manda (los casos de CC6 y los de nuestras hojas de prueba)', () => {
    for (const a of ['Música ambiente, sin voz', 'Sin locución: solo música', 'Ambiente de la cocina, sin diálogo', 'Música suave (no lleva voz en off)', 'ambiente, sin voz', 'No hay narración; solo el ruido del local', 'ningún diálogo'])
      expect(laHojaPideVoz(a), a).toBe(false)
  })
  it('🔴 la voz pedida sigue contando, también junto a una negación de OTRA cosa', () => {
    for (const a of ['Voz en off del dueño', 'Locución cálida, sin música de fondo', 'Música baja; el cocinero habla a cámara', 'Sin música: solo la voz del cliente', 'diálogo entre dos meseros'])
      expect(laHojaPideVoz(a), a).toBe(true)
  })
  it('🔴 «ninguno», «nada», «no», «—» y «n/a» no son movimiento; «fija», «estático» y «sin movimiento» tampoco; un movimiento real sí', () => {
    for (const m of ['ninguno', 'Ninguno.', 'ningún movimiento', 'nada', 'no', 'No.', '—', '-', 'n/a', 'N/A', 'fija', 'Estático', 'sin movimiento', '', undefined])
      expect(pideMovimiento(m), String(m)).toBe(false)
    for (const m of ['paneo lento a la derecha', 'acercamiento', 'cámara en mano', 'travelling lateral'])
      expect(pideMovimiento(m), m).toBe(true)
  })
  it('🔴 obs. de CC6: un rango de horas no es raya, y «si no es hoy, es mañana» no es contraste; la raya y el contraste de verdad siguen', () => {
    expect(formasDeIA('Horario 8 – 17h', { corto: true })).toEqual([])
    expect(formasDeIA('Abrimos de 7—15 h', { corto: true })).toEqual([])
    expect(formasDeIA('Si no es hoy, es mañana', { corto: true })).toEqual([])
    expect(formasDeIA('El pan — recién salido', { corto: true }).map((f) => f.forma)).toEqual(['raya'])
    expect(formasDeIA('No es un café, es un ritual', { corto: true }).map((f) => f.forma)).toEqual(['contraste'])
  })
})

// ───────────── 30-nov · 🟡 de CC6 sobre `ba8deaf` (raw/tasks/2026-11-30-CERTIFICACION-CC6-1304-M9-revision-fina.md): los 12 que sobrevivían y «Voz: no»
describe('M9 · 🟡 de CC6 · los bordes de las medidas', () => {
  const sano: MedidasDelVideo = { arranque: { yavg: 120, negro: false, fundido: false }, saltos_por_plano: [], audio: { hay_audio: true, lufs: -14, pico_dbfs: -2, por_plano: [{ plano: 1, silencio_s: 0 }, { plano: 2, silencio_s: 0 }] } }
  const fichas = (m: Partial<MedidasDelVideo>, audio = 'música', congelado: Array<{ plano: number; congelado_s: number }> = []) =>
    fichasDeLasMedidas({ medidas: { ...sano, ...m }, planos: PLANOS, audio_de_la_hoja: audio, congelado_por_plano: congelado }).map((f) => f.que)
  it('🔴 m1 · el margen de volumen es ±2: −16 no avisa, −17 sí', () => {
    expect(fichas({ audio: { ...sano.audio!, lufs: -16 } })).toEqual([])
    expect(fichas({ audio: { ...sano.audio!, lufs: -12 } })).toEqual([])
    expect(fichas({ audio: { ...sano.audio!, lufs: -17 } })).toEqual([expect.stringContaining('-17 LUFS')])
    expect(fichas({ audio: { ...sano.audio!, lufs: -11 } })).toEqual([expect.stringContaining('-11 LUFS')])
  })
  it('🔴 m5 · un pico de −1,0 dBFS exacto ya satura; −1,1 no', () => {
    expect(fichas({ audio: { ...sano.audio!, pico_dbfs: -1 } })).toEqual([expect.stringContaining('satura')])
    expect(fichas({ audio: { ...sano.audio!, pico_dbfs: -1.1 } })).toEqual([])
  })
  it('🔴 m13 · silencio donde la hoja pide voz: desde el 80 % del plano; la mitad no avisa', () => {
    const conSilencio = (s: number) => fichas({ audio: { ...sano.audio!, por_plano: [{ plano: 1, silencio_s: 0 }, { plano: 2, silencio_s: s }] } }, 'locución de la dueña')
    expect(conSilencio(1.5)).toEqual([])
    expect(conSilencio(2.3)).toEqual([])
    expect(conSilencio(2.5)).toEqual([expect.stringContaining('el plano 2 está en silencio')])
  })
  it('🔴 m14 · la promesa de movimiento: quieto desde el 60 % del plano; un 30 % no avisa', () => {
    expect(fichas({}, 'música', [{ plano: 1, congelado_s: 0.9 }])).toEqual([])
    expect(fichas({}, 'música', [{ plano: 1, congelado_s: 1.7 }])).toEqual([])
    expect(fichas({}, 'música', [{ plano: 1, congelado_s: 1.8 }])).toEqual([expect.stringContaining('quedó quieto')])
  })
  it('🔴 m10 · un video oscuro parejo no es negro ni fundido; el fundido pide que después haya imagen', () => {
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg([[0, 30, 0], ...parejo(0.1, 2, 40)])))).toMatchObject({ negro: false, fundido: false })
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg([[0, 30, 0], ...parejo(0.1, 2, 70)])))).toMatchObject({ negro: false, fundido: true })
    // y sin cuadro medio segundo después no se puede decir fundido
    expect(arranqueDelVideo(luzDeLaSalida(luzFfmpeg([[0, 30, 0], [0.2, 200, 1]])))).toMatchObject({ negro: false, fundido: false })
  })
  it('🔴 m8 · un salto a 0,1 s del inicio o del fin del plano es la transición: no cuenta; adentro sí', () => {
    const cuadros = [...parejo(0, 6)]
    for (const t of [3.1, 5.9]) cuadros[cuadros.findIndex((c) => c[0] === t)][2] = 30
    expect(saltosPorPlano(luzDeLaSalida(luzFfmpeg(cuadros)), PLANOS)).toEqual([{ plano: 1, saltos: [] }, { plano: 2, saltos: [] }])
    for (const t of [4, 5]) cuadros[cuadros.findIndex((c) => c[0] === t)][2] = 30
    expect(saltosPorPlano(luzDeLaSalida(luzFfmpeg(cuadros)), PLANOS)).toEqual([{ plano: 1, saltos: [] }, { plano: 2, saltos: [4, 5] }])
  })
  it('🔴 m16 · un plano movido de punta a punta (YDIF parejo alto) no tiene saltos: el umbral es 4 veces lo habitual del plano', () => {
    expect(saltosPorPlano(luzDeLaSalida(luzFfmpeg(parejo(0, 6, 120, 10))), PLANOS)).toEqual([{ plano: 1, saltos: [] }, { plano: 2, saltos: [] }])
    const cuadros = parejo(0, 6, 120, 10)
    for (const t of [1, 2]) cuadros[cuadros.findIndex((c) => c[0] === t)][2] = 45
    expect(saltosPorPlano(luzDeLaSalida(luzFfmpeg(cuadros)), PLANOS)[0]).toEqual({ plano: 1, saltos: [1, 2] })
  })
  it('🔴 m15 · el volumen y el pico se leen del «Summary:», no de las líneas por cuadro que trae ebur128 antes', () => {
    const salida = [
      '[Parsed_ebur128_0 @ 0000] t: 0.4    TARGET:-23 LUFS    M: -30.2 S:-120.7     I: -30.2 LUFS       LRA:   0.0 LU  FTPK: -9.1 dBFS  TPK: -9.1 dBFS',
      '[Parsed_ebur128_0 @ 0000] t: 0.5    TARGET:-23 LUFS    M: -25.0 S:-120.7     I: -27.8 LUFS       LRA:   0.0 LU  FTPK: -3.0 dBFS  TPK: -3.0 dBFS',
      '[Parsed_ebur128_0 @ 0000] Summary:',
      '  Integrated loudness:', '    I:         -13.6 LUFS', '    Threshold: -24.0 LUFS',
      '  True peak:', '    Peak:       -0.4 dBFS',
    ].join('\n')
    expect(audioDeLaSalida(salida, PLANOS, 6, true)).toMatchObject({ lufs: -13.6, pico_dbfs: -0.4 })
  })
})

describe('M9 · 🟡 de CC6 · «Voz: no» y sus formas no piden voz', () => {
  it('🔴 la etiqueta de voz con un valor que dice que no hay voz (la lista SIN_VOZ de la locución + «no lleva»)', () => {
    for (const a of ['Locución: ninguna', 'Locución: no', 'Voz: no', 'Voz en off: no lleva', 'Música de fondo · Voz: ninguna', 'Locución: —', 'Locución: -', 'Locución:', 'Voz: n/a', 'Música suave. Locución: ninguna.', 'Diálogo: nada'])
      expect(laHojaPideVoz(a), a).toBe(false)
  })
  it('🔴 la etiqueta con voz de verdad sigue pidiendo voz, también si el texto que se dice empieza con «no»', () => {
    for (const a of ['Voz: la dueña cuenta la receta', 'Locución: «el pan de siempre»', 'Voz: no es un café, es un ritual', 'Música baja · Voz en off: el cocinero', 'Locución: ninguna. Voz: la dueña al final'])
      expect(laHojaPideVoz(a), a).toBe(true)
  })
})

describe('M9 · 🟡 de CC6 · el camino real de las medidas', () => {
  it('🔴 k3 · `medirElVideo` le pasa los cortes de las señales a los saltos: un salto justo en un corte no cuenta', async () => {
    const cuadros = parejo(0, 6)
    for (const t of [1, 2]) cuadros[cuadros.findIndex((c) => c[0] === t)][2] = 30
    const correr = async (_cmd: string, args: string[]) => ({ ok: true, salida: args.includes(FILTROS_DE_LUZ_M9) ? luzFfmpeg(cuadros) : '' })
    const senales = (cortes: number[]) => ({ duracion_s: 6, por_plano: [{ plano: 1, cortes }, { plano: 2, cortes: [] }] }) as never
    const conCortes = await medirElVideo(correr, 'ffmpeg', 'v.mp4', PLANOS, 6, false, senales([1, 2]))
    expect(conCortes?.saltos_por_plano).toEqual([{ plano: 1, saltos: [] }, { plano: 2, saltos: [] }])
    const sinCortes = await medirElVideo(correr, 'ffmpeg', 'v.mp4', PLANOS, 6, false, senales([]))
    expect(sinCortes?.saltos_por_plano).toEqual([{ plano: 1, saltos: [1, 2] }, { plano: 2, saltos: [] }])
  })

  const BRIEF_V = { id: 'F1-S1-ig-r9', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const encDelVideo = (extra: Record<string, unknown> = {}, fichas: unknown[] = []) => ({
    id: 'enc-m9-real', client_id: CLIENTE, parte_id: PARTE, brief_id: BRIEF_V.id, familia: VIDEO_MESA.familia, tope_usd: 100, dry_run: false,
    estado_del_motor: { ...estadoInicial(), fichas, artefactos: {
      encargo: { version: 1, version_consumida: 1, datos: { brief: BRIEF_V, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
      copy_video: { version: 1, version_consumida: 0, datos: { pie_de_foto: 'Pan de masa madre, horneado a las 6.', hashtags: ['#pan'] } },
      guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, audio: 'música', segundos: 6 } },
      video: { version: 1, version_consumida: 0, datos: { video_url: 'https://brazo.test/v.mp4' } },
      ...extra,
    } },
  })
  const pasoDe = (funcion: string) => VIDEO_MESA.pasos.find((p) => p.funcion === funcion)!
  const medidasNegras: MedidasDelVideo = { arranque: { yavg: 12, negro: true, fundido: false }, saltos_por_plano: [], audio: null }

  it('🔴 o2 · el paso de cuadros convierte las medidas en fichas `medida-*` (donde «medidas», sugerencia) y reemplaza mirada + medidas', async () => {
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 6, cuadros: planos.map((p) => ({ plano: p.n, segundo: Number(p.desde) + 1, bytes: Buffer.from(`jpg-${p.n}`) })), senales: { duracion_s: 6, por_plano: [], medidas: medidasNegras } as never })
    const s = await ejecutarCodigoV(M.P, encDelVideo() as never, VIDEO_MESA, pasoDe('cuadros_video'))
    const fichas = s.res.fichas ?? []
    expect(fichas).toEqual([expect.objectContaining({ donde: 'medidas', gravedad: 'sugerencia', que: expect.stringContaining('el cuadro 0 del video es negro') })])
    expect(String(fichas[0].id)).toMatch(/^medida-/)
    expect(s.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: ['mirada', 'medidas'] })
    // sin medidas (ffmpeg no pudo medir): ninguna ficha de medida, y la mirada sigue
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 6, cuadros: planos.map((p) => ({ plano: p.n, segundo: Number(p.desde) + 1, bytes: Buffer.from(`jpg-${p.n}`) })), senales: { duracion_s: 6, por_plano: [] } as never })
    expect((await ejecutarCodigoV(M.P, encDelVideo() as never, VIDEO_MESA, pasoDe('cuadros_video'))).res.fichas ?? []).toEqual([])
  })
  it('🔴 o1 · sin cuadros («sin mirar»), la salida también reemplaza las fichas de medidas viejas', async () => {
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    M.P.sacarCuadros = async () => ({ duracion_s: null, cuadros: [], causa: 'ffmpeg no está disponible en este servidor' })
    const s = await ejecutarCodigoV(M.P, encDelVideo() as never, VIDEO_MESA, pasoDe('cuadros_video'))
    expect(s.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: ['mirada', 'medidas'] })
    expect((s.res.fichas ?? []).map((f) => f.donde)).toEqual(['mirada'])
  })
  it('🔴 o5 · la entrega trae «Qué quedó imperfecto» con las fichas abiertas (en su guion)', async () => {
    const M = crearMemoria({ plantilla: VIDEO_MESA })
    const abierta = fichaNueva('medida-7-0', 'chequeo', 'medidas', 'sugerencia', 'el plano 2 tiene 3 saltos de brillo sin corte', 'x', 'y')
    const tomada = { ...fichaNueva('m-1', 'chequeo', 'texto', 'sugerencia', 'ya resuelta', 'x', 'y'), estado: 'tomada' as const }
    await ejecutarCodigoV(M.P, encDelVideo({}, [abierta, tomada]) as never, VIDEO_MESA, pasoDe('empaquetar_entrega_video'))
    const guion = Object.entries(M.llamadas.contenidos).find(([n]) => n.endsWith('_guion.md'))?.[1] ?? ''
    expect(guion).toContain('## Qué quedó imperfecto\n- [sugerencia] medidas: el plano 2 tiene 3 saltos de brillo sin corte')
    expect(guion).not.toContain('ya resuelta')
  })
})
