/**
 * 22-dic · Sprint 4 · S4-14 (3) (CC5) · la guía de corte para `video-editor` (M12), como guía no regla (Emilio 15:02Z / 15:04Z).
 * Juzga el montajista (una sección más en su tarea); el código mide lo exacto: los silencios de cada clip por sus palabras con tiempo. Apagado por omisión.
 */
import { describe, expect, it } from 'vitest'
import { guiaDeCorteEncendida, PAUSA_QUE_SE_DEJA_S, seccionDeLaGuiaDeCorte, SILENCIO_QUE_SE_CORTA_S, silenciosDelClip } from '../video/guia-de-corte'
import { PASO_MONTAR, tareaDelMontajista, type MaterialDelClip } from '../video/montajista'
import { armarPedidoV, rangoDelGrabado } from '../orquestador-video'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Estado, Plantilla } from '../tipos'

const w = (texto: string, desde: number, hasta: number) => ({ texto, desde, hasta })
const clip = (o: Partial<MaterialDelClip> = {}): MaterialDelClip => ({ video_id: 'v1', nombre: 'toma 1', duracion_s: 10, tiene_audio: true, transcripcion: [], descripcion: [], ...o })
const encendida: Plantilla = { ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), guia_de_corte: true } } }

describe('S4-14 (3) · el interruptor', () => {
  it('🔴 solo con `true` exacto; la plantilla viva lo trae apagado', () => {
    expect(guiaDeCorteEncendida(VIDEO_GRABADO_BORRADOR)).toBe(false)
    expect(guiaDeCorteEncendida(encendida)).toBe(true)
    expect(guiaDeCorteEncendida({ limites: { video: { guia_de_corte: 'true' } } } as never)).toBe(false)
    expect(guiaDeCorteEncendida({ limites: { video: { guia_de_corte: 1 } } } as never)).toBe(false)
    expect(guiaDeCorteEncendida({ limites: {} } as never)).toBe(false)
  })
})

describe('S4-14 (3) · lo exacto: los silencios de cada clip', () => {
  it('🔴 las constantes: silencio de más de 0.8 s (el número de Emilio para M12), pausa de 0.3 s', () => {
    expect([SILENCIO_QUE_SE_CORTA_S, PAUSA_QUE_SE_DEJA_S]).toEqual([0.8, 0.3])
  })
  it('🔴 antes de la primera palabra, entre palabras y después de la última; justo 0.8 s no cuenta, más sí', () => {
    expect(silenciosDelClip(clip({ duracion_s: 10, palabras: [w('Hola', 1.2, 1.6), w('a', 1.9, 2.0), w('todos', 2.7, 3.1), w('hoy', 3.79, 4.2)] }))).toEqual([
      { desde: 0, hasta: 1.2 }, { desde: 4.2, hasta: 10 },
    ])
    // 0,8 s exactos (1 → 1.8 es 0.8 sin resto de coma flotante): NO cuenta («más de»); 0,81 sí
    expect(silenciosDelClip(clip({ duracion_s: 2, palabras: [w('a', 0, 1), w('b', 1.8, 2)] }))).toEqual([])
    expect(silenciosDelClip(clip({ duracion_s: 2, palabras: [w('a', 0, 1), w('b', 1.81, 2)] }))).toEqual([{ desde: 1, hasta: 1.8 }])
    // el final también es «más de»: 1.2 → 2 es 0.8 exacto
    expect(silenciosDelClip(clip({ duracion_s: 2, palabras: [w('a', 0.1, 1.2)] }))).toEqual([])
    expect(silenciosDelClip(clip({ duracion_s: 4.8, palabras: [w('Hola', 0.6, 1), w('ya', 1.69, 2), w('fin', 2.2, 4.11)] }))).toEqual([])
  })
  it('🔴 las palabras se ordenan y se solapan sin abrir silencios falsos; los redondeos van a una décima', () => {
    expect(silenciosDelClip(clip({ duracion_s: 6, palabras: [w('dos', 3.04, 3.5), w('uno', 0, 3.2), w('tres', 4.36, 6)] }))).toEqual([{ desde: 3.5, hasta: 4.4 }])
    expect(silenciosDelClip(clip({ duracion_s: 5, palabras: [w('largo', 0, 4), w('corto', 1, 1.5), w('fin', 4.5, 5)] }))).toEqual([])
  })
  it('🔴 sin palabras con tiempo no se adivina; las palabras rotas se ignoran; sin duración no se mide el final', () => {
    expect(silenciosDelClip(clip({ palabras: [] }))).toEqual([])
    expect(silenciosDelClip(clip({}))).toEqual([])
    expect(silenciosDelClip(clip({ duracion_s: 5, palabras: [w('x', Number.NaN, 1), w('y', 2, 1), w('z', 0, Number.POSITIVE_INFINITY), null as never, w('ok', 0, 1)] }))).toEqual([{ desde: 1, hasta: 5 }])
    expect(silenciosDelClip(clip({ duracion_s: Number.NaN, palabras: [w('ok', 2, 3)] }))).toEqual([{ desde: 0, hasta: 2 }])
  })
})

describe('S4-14 (3) · lo que lee el montajista', () => {
  const v1 = clip({ palabras: [w('Hola', 1.2, 1.6), w('todos', 2.7, 3.1)] })
  const v2 = clip({ video_id: 'v2', nombre: 'plato', duracion_s: 4, palabras: [w('rico', 0, 4)] })
  it('🔴 la sección: guía no regla, las tres guías y los silencios medidos por clip (solo los que tienen)', () => {
    expect(seccionDeLaGuiaDeCorte([v1, v2]).split('\n')).toEqual([
      '## Guía de corte (guía, no regla: tú decides cuándo sirve)',
      '- Corta justo antes de la palabra: el tramo empieza en el `desde` de su primera palabra, sin aire delante.',
      '- Quita las respiraciones y los silencios largos, pero deja una pausa corta (unos 0.3 s) entre frases para que se entienda y respire.',
      '- Corte en J: cuando cambias de toma, deja que la voz siguiente empiece mientras todavía se ve la imagen anterior; aquí se hace con una toma de apoyo en «encima» que sigue unos instantes después de que entra el tramo siguiente.',
      '- Silencios medidos en el material (de más de 0.8 s, en segundos del clip): son candidatos a cortar.',
      '- v1 · «toma 1»: 0–1.2 s, 1.6–2.7 s, 3.1–10 s',
    ])
  })
  it('🔴 con VARIOS clips con silencios, salen TODOS, cada uno en su línea y en el orden del material (el clip sin silencios no aparece)', () => {
    // sabotaje g12 de CC7 (29-dic): `material.slice(0, 1)` sobrevivía porque ninguna prueba armaba dos clips con silencios
    const v3 = clip({ video_id: 'v3', nombre: 'cocina', duracion_s: 6, palabras: [w('sal', 0.1, 0.5), w('y', 2.0, 2.2)] })
    const v4 = clip({ video_id: 'v4', nombre: 'cierre', duracion_s: 3, palabras: [w('ven', 1.0, 3.0)] })
    expect(seccionDeLaGuiaDeCorte([v1, v2, v3, v4]).split('\n').slice(-4)).toEqual([
      '- Silencios medidos en el material (de más de 0.8 s, en segundos del clip): son candidatos a cortar.',
      '- v1 · «toma 1»: 0–1.2 s, 1.6–2.7 s, 3.1–10 s',
      '- v3 · «cocina»: 0.5–2 s, 2.2–6 s',
      '- v4 · «cierre»: 0–1 s',
    ])
  })
  it('🔴 sin silencios medidos lo dice; con muchos en un clip, los lista TODOS (nada se recorta de lo que lee el montajista)', () => {
    expect(seccionDeLaGuiaDeCorte([v2]).split('\n').at(-1)).toBe('- No hay silencios medidos en el material (no hay palabras con tiempo o no hay huecos largos).')
    expect(seccionDeLaGuiaDeCorte([]).split('\n').at(-1)).toBe('- No hay silencios medidos en el material (no hay palabras con tiempo o no hay huecos largos).')
    const muchos = clip({ duracion_s: 30, palabras: Array.from({ length: 10 }, (_, i) => w(`p${i}`, 1 + i * 2, 1.5 + i * 2)) })
    const l = seccionDeLaGuiaDeCorte([muchos]).split('\n').at(-1)!
    expect(l).toBe('- v1 · «toma 1»: 0–1 s, 1.5–3 s, 3.5–5 s, 5.5–7 s, 7.5–9 s, 9.5–11 s, 11.5–13 s, 13.5–15 s, 15.5–17 s, 17.5–19 s, 19.5–30 s')
  })
  it('🔴 la tarea la lleva después del material y antes de «Tu trabajo», solo con `guia_de_corte`; sin ella, la tarea es la de siempre', () => {
    const base = { brief_texto: 'brief', red: 'Instagram', formato: 'reel', segundos: { min: 15, max: 30 }, material: [v1], contrato: '{}' }
    const sin = tareaDelMontajista(base)
    expect(tareaDelMontajista({ ...base, guia_de_corte: false })).toBe(sin)
    const con = tareaDelMontajista({ ...base, guia_de_corte: true })
    expect(con.indexOf('## Guía de corte')).toBeGreaterThan(con.indexOf('## El material'))
    expect(con.indexOf('## Guía de corte')).toBeLessThan(con.indexOf('## Tu trabajo'))
    expect(con.replace(`${seccionDeLaGuiaDeCorte([v1])}\n\n`, '')).toBe(sin)
  })
})

describe('S4-14 (3) · cableado: el pedido del montajista sigue a la plantilla', () => {
  const pl = VIDEO_GRABADO_BORRADOR
  const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'Contar que ya hay entrega a domicilio.' }
  const CLIPS = [{ video_id: 'v1', nombre: 'toma 1', url: 'https://x.invalid/v1.mov', duracion_s: 10, tiene_audio: true, huella_del_original: 'a'.repeat(64) }]
  const TRANS = { v1: { version: 'transcripcion.v1', transcripcion: [{ desde: 1.2, hasta: 3.1, texto: 'Hola todos' }], palabras: [w('Hola', 1.2, 1.6), w('todos', 2.7, 3.1)], texto_oido: 'Hola todos' } }
  const e = {
    artefactos: {
      encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
      material_grabado: { version: 1, datos: { clips: CLIPS, faltantes: [], rango: rangoDelGrabado(pl) } },
      transcripciones: { version: 1, datos: { por_clip: TRANS, sin_transcribir: [] } },
      descripciones: { version: 1, datos: { por_clip: {}, sin_describir: [] } },
    },
    gasto_usd: 0, pasos_ejecutados: 4, fichas: [], vueltas: {}, ultimo: -1,
  } as unknown as Estado
  const paso = pl.pasos.find((p) => p.clave === PASO_MONTAR)!
  it('🔴 encendida: la guía con los silencios medidos del clip; apagada o sin plantilla: el pedido de siempre', () => {
    const con = armarPedidoV(paso, e, undefined, encendida)!.task
    expect(con).toContain('## Guía de corte (guía, no regla: tú decides cuándo sirve)')
    expect(con).toContain('- v1 · «toma 1»: 0–1.2 s, 1.6–2.7 s, 3.1–10 s')
    const sin = armarPedidoV(paso, e, undefined, pl)!.task
    expect(sin).not.toContain('## Guía de corte')
    expect(armarPedidoV(paso, e)!.task).toBe(sin)
  })
})
