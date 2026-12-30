/**
 * 22-dic · Sprint 4 · S4-14 (2) (CC5) · el editor elige nada / suave / limpia por toma, con su razón (DeepFilterNet · Emilio 18:09Z y 18:22Z: sin nivel por defecto).
 * La medida es de CC3 (artefacto `limpieza_de_voz`, rama `cc3/s4-14-limpiar-voz` `fdec0c5`): el fixture copia su forma (sus pruebas `cc3-s4-14-limpieza-de-voz`).
 */
import { describe, expect, it } from 'vitest'
import { audioDeLaToma, audiosElegidos, FICHA_DE_LA_LIMPIEZA, leerLaLimpieza, medidaLegible, RAZON_SIN_ELECCION, seccionDeLaLimpieza, tomasDeLaLimpieza, type TomaParaElegir } from '../video/eleccion-de-limpieza'
import { CONTRATO_MONTAJE, ESQUEMA_MONTAJE, tareaDelMontajista } from '../video/montajista'
import { procesarSalida } from '../salida'

const ALM = 'https://almacen.test'
const NOTA = 'orientativo: calibrado con una sola música de prueba (~140) contra ruido y mar (25–55)'
/** el artefacto tal como lo escribe el paso de CC3: una toma medida, otra medida y una que falló */
const ARTEFACTO = {
  tomas: [
    { toma: 'IMG_8546', nombre: 'IMG_8546.mov', fondo_db: -28.2, voz_db: -18.4, distancia_db: 9.8, picos_del_fondo: 41.3, nota_de_picos: NOTA, salidas: { nada: `${ALM}/material/IMG_8546.mov`, suave: `${ALM}/limpieza-de-voz/enc-1/IMG_8546-suave.m4a`, limpia: `${ALM}/limpieza-de-voz/enc-1/IMG_8546-limpia.m4a` } },
    { toma: 'reel 2/b', nombre: 'reel 2/b.mov', fondo_db: -32.8, voz_db: -13.6, distancia_db: 19.2, picos_del_fondo: null, nota_de_picos: NOTA, salidas: { nada: `${ALM}/material/reel 2/b.mov`, suave: `${ALM}/limpieza-de-voz/enc-1/reel_2_b-suave.m4a`, limpia: `${ALM}/limpieza-de-voz/enc-1/reel_2_b-limpia.m4a` } },
    { toma: 'v3', errores: ['no se pudo limpiar: se cayó la conexión'] },
  ],
  version: 'deep-filter 0.5.6', huella: 'abc123', costo_usd: 0,
}
const T = tomasDeLaLimpieza(ARTEFACTO)
const [PLAYA, LOCAL] = T.medidas

describe('S4-14 (2) · las tomas del artefacto de CC3', () => {
  it('🔴 separa las medidas (con sus campos) de las que fallaron (con su error)', () => {
    expect(T.medidas.map((m) => m.toma)).toEqual(['IMG_8546', 'reel 2/b'])
    expect(PLAYA).toEqual({ ...ARTEFACTO.tomas[0] })
    expect(LOCAL.picos_del_fondo).toBeNull()
    expect(T.sin_medida).toEqual([{ toma: 'v3', errores: ['no se pudo limpiar: se cayó la conexión'] }])
  })
  it('🔴 sin artefacto, o sin tomas: nada para elegir', () => {
    for (const d of [undefined, null, 'x', {}, { tomas: 'x' }, { tomas: [] }]) expect(tomasDeLaLimpieza(d)).toEqual({ medidas: [], sin_medida: [] })
  })
  it('🔴 una toma sin id se ignora; con salidas incompletas no se elige (va sin medida); sin nombre, el nombre es el id', () => {
    const r = tomasDeLaLimpieza({ tomas: [
      { nombre: 'sin-id.mov', salidas: ARTEFACTO.tomas[0].salidas },
      { toma: 'v4', fondo_db: -30, voz_db: -15, distancia_db: 15, salidas: { nada: 'a', suave: ' ', limpia: 'c' } },
      { toma: 'v5', fondo_db: -30, voz_db: -15, distancia_db: 15, salidas: { nada: 'a', suave: 'b', limpia: 'c' }, errores: [] },
      { toma: 'v6', errores: ['  ', 7] },
      // con error, aunque traiga las tres versiones: no se elige (l06)
      { toma: 'v7', fondo_db: -30, voz_db: -15, distancia_db: 15, salidas: { nada: 'a', suave: 'b', limpia: 'c' }, errores: ['la medida salió rara'] },
    ] })
    expect(r.sin_medida).toEqual([{ toma: 'v4', errores: ['la medida no trae las tres versiones del audio'] }, { toma: 'v6', errores: ['la medida no trae las tres versiones del audio'] }, { toma: 'v7', errores: ['la medida salió rara'] }])
    expect(r.medidas).toEqual([{ toma: 'v5', nombre: 'v5', fondo_db: -30, voz_db: -15, distancia_db: 15, picos_del_fondo: null, nota_de_picos: '', salidas: { nada: 'a', suave: 'b', limpia: 'c' } }])
  })
})

describe('S4-14 (2) · la medida, legible para el editor', () => {
  it('🔴 el id y el nombre, los números como vienen y la nota de los picos literal; sin picos, sin nota', () => {
    expect(medidaLegible(PLAYA)).toBe(`- IMG_8546 («IMG_8546.mov»): fondo entre frases -28.2 dB · picos de voz -18.4 dB · distancia voz–fondo 9.8 dB · picos del fondo 41.3 (${NOTA})`)
    expect(medidaLegible(LOCAL)).toBe('- reel 2/b («reel 2/b.mov»): fondo entre frases -32.8 dB · picos de voz -13.6 dB · distancia voz–fondo 19.2 dB')
    const raro: TomaParaElegir = { ...PLAYA, nombre: 'IMG_8546', fondo_db: Number.NaN, voz_db: 'x' as never, picos_del_fondo: 12, nota_de_picos: '' }
    expect(medidaLegible(raro)).toBe('- IMG_8546: fondo entre frases ? dB · picos de voz ? dB · distancia voz–fondo 9.8 dB · picos del fondo 12')
  })
  it('🔴 sin tomas medidas: sin sección (la tarea del editor queda como hoy), aunque haya tomas que fallaron', () => {
    expect(seccionDeLaLimpieza(undefined)).toBeNull()
    expect(seccionDeLaLimpieza(null)).toBeNull()
    expect(seccionDeLaLimpieza({ medidas: [], sin_medida: T.sin_medida })).toBeNull()
  })
  it('🔴 la sección: las tres versiones, cada toma medida, las que fallaron (no se eligen), la intención de la pieza y el formato', () => {
    const s = seccionDeLaLimpieza(T)!
    const l = s.split('\n')
    expect(l[0]).toBe('## La limpieza de la voz (una herramienta de tu caja; tú decides en cada toma)')
    // 30-dic · la ficha de 5 líneas (Emilio vía Lenovo 17:50Z), entera y en su orden, justo debajo del título
    expect(l.slice(1, 6)).toEqual([...FICHA_DE_LA_LIMPIEZA])
    expect(l[1]).toContain('«nada» (tal cual), «suave» (baja el fondo unos 18 dB y deja algo del ambiente) y «limpia» (quita el fondo casi entero; puede sonar a estudio)')
    expect(l[6]).toBe('Esto midió el código en cada toma:')
    expect(l.slice(7, 10)).toEqual([medidaLegible(PLAYA), medidaLegible(LOCAL), '- v3: no se pudo medir (no se pudo limpiar: se cayó la conexión); va con su audio original, no la elijas'])
    expect(l[3]).toContain('qué pide la pieza')
    expect(l[10]).toContain('Una toma sin elección, o sin razón, se queda en «nada».')
    expect(l.at(-1)).toBe('Ponlo en tu respuesta, en el campo «limpieza»: [{"toma": "<la toma, tal cual aparece arriba antes de los dos puntos>", "eleccion": "nada" | "suave" | "limpia", "razon": "…"}]')
    expect(l).toHaveLength(12)
  })
  it('🔴 30-dic · la ficha: las 5 líneas con su rótulo, en orden (qué, para qué, cómo, resultado, quién); «nada» es la forma de dejar la toma tal cual; sin reglas de uso', () => {
    const rotulos = FICHA_DE_LA_LIMPIEZA.map((x) => /^- \*\*([^*]+):\*\*/.exec(x)?.[1])
    expect(rotulos).toEqual(['Qué es', 'Para qué sirve', 'Cómo se usa normalmente', 'Qué resultado da', 'Quién la ejecuta'])
    expect(FICHA_DE_LA_LIMPIEZA[2]).toContain('va en «nada»')
    expect(FICHA_DE_LA_LIMPIEZA[4]).toContain('la elección es tuya')
    // la biblioteca describe, el agente decide (Emilio 23-dic): ni en la ficha ni en el resto de la sección hay palabras de regla
    const s = seccionDeLaLimpieza(T)!.toLowerCase()
    for (const regla of ['siempre', 'nunca', 'obligatori', 'solo se usa', 'debes', 'tienes que', 'está prohibido']) expect(s).not.toContain(regla)
    expect(s).not.toContain('elige para cada toma')
  })
  it('🔴 la tarea del editor la lleva después de los efectos y antes del formato; sin medida, la tarea es la de siempre', () => {
    const base = { brief_texto: 'brief', red: 'Instagram', formato: 'reel', segundos: { min: 15, max: 30 }, material: [], contrato: CONTRATO_MONTAJE }
    const sin = tareaDelMontajista(base)
    expect(tareaDelMontajista({ ...base, limpieza: { medidas: [], sin_medida: [] } })).toBe(sin)
    expect(tareaDelMontajista({ ...base, limpieza: null })).toBe(sin)
    const con = tareaDelMontajista({ ...base, limpieza: T, devolucion: '## Lo que falló' })
    expect(con.indexOf('## La limpieza de la voz')).toBeGreaterThan(con.indexOf('## Los efectos de sonido'))
    expect(con.indexOf('## La limpieza de la voz')).toBeLessThan(con.indexOf('## Lo que falló'))
    expect(con.replace(`${seccionDeLaLimpieza(T)!}\n\n`, '')).toBe(tareaDelMontajista({ ...base, devolucion: '## Lo que falló' }))
  })
})

describe('S4-14 (2) · lo exacto de la elección (el código no elige)', () => {
  it('🔴 una elección válida por toma, en el orden de las tomas medidas, con su razón', () => {
    const r = leerLaLimpieza([
      { toma: 'reel 2/b', eleccion: 'limpia', razon: 'adentro del local: el murmullo tapa la voz' },
      { toma: 'IMG_8546', eleccion: 'suave', razon: 'es la playa: que se oiga algo del mar' },
    ], T.medidas)
    expect(r).toEqual({ descartes: [], por_toma: [
      { toma: 'IMG_8546', eleccion: 'suave', razon: 'es la playa: que se oiga algo del mar', del_agente: true },
      { toma: 'reel 2/b', eleccion: 'limpia', razon: 'adentro del local: el murmullo tapa la voz', del_agente: true },
    ] })
  })
  it('🔴 sin elección (o respuesta que no es lista): todas en «nada», sin descartes', () => {
    for (const crudo of [undefined, null, 'suave', {}, []]) {
      expect(leerLaLimpieza(crudo, T.medidas)).toEqual({ descartes: [], por_toma: T.medidas.map((t) => ({ toma: t.toma, eleccion: 'nada', razon: RAZON_SIN_ELECCION, del_agente: false })) })
    }
  })
  it('🔴 se descarta con su motivo y queda «nada»: toma no medida (también la que falló), elección que no es de las tres, sin razón, repetida (vale la primera)', () => {
    const r = leerLaLimpieza([
      { toma: 'v3', eleccion: 'limpia', razon: 'x' },
      { toma: 'IMG_8546', eleccion: 'fuerte', razon: 'x' },
      { toma: 'IMG_8546', eleccion: 'suave', razon: '   ' },
      { toma: 'reel 2/b', eleccion: 'suave', razon: 'primera' },
      { toma: 'reel 2/b', eleccion: 'limpia', razon: 'segunda' },
      { eleccion: 'limpia', razon: 'sin toma' },
      7,
    ], T.medidas)
    expect(r.descartes).toEqual([
      '«v3»: no es una toma medida',
      '«IMG_8546»: «fuerte» no es nada, suave ni limpia',
      '«IMG_8546»: sin razón escrita',
      '«reel 2/b»: elegida dos veces; vale la primera',
      'la elección 6: no es una toma medida',
      'la elección 7: no es una toma medida',
    ])
    expect(r.por_toma).toEqual([
      { toma: 'IMG_8546', eleccion: 'nada', razon: RAZON_SIN_ELECCION, del_agente: false },
      { toma: 'reel 2/b', eleccion: 'suave', razon: 'primera', del_agente: true },
    ])
  })
  it('🔴 la elección y la toma se leen sin espacios de más; la elección, sin importar mayúsculas', () => {
    expect(leerLaLimpieza([{ toma: ' reel 2/b ', eleccion: ' Suave ', razon: ' ok ' }], [LOCAL]).por_toma).toEqual([{ toma: 'reel 2/b', eleccion: 'suave', razon: 'ok', del_agente: true }])
  })
  it('🔴 el audio para el unidor: la salida elegida de esa toma', () => {
    expect(audioDeLaToma(PLAYA, { eleccion: 'suave' })).toBe(`${ALM}/limpieza-de-voz/enc-1/IMG_8546-suave.m4a`)
    expect(audioDeLaToma(PLAYA, { eleccion: 'limpia' })).toBe(`${ALM}/limpieza-de-voz/enc-1/IMG_8546-limpia.m4a`)
    expect(audioDeLaToma(LOCAL, { eleccion: 'nada' })).toBe(`${ALM}/material/reel 2/b.mov`)
  })
  it('🔴 tramo C · para el unidor (CC3): dirección original → versión elegida; «nada» y las tomas desconocidas no entran', () => {
    const lectura = leerLaLimpieza([{ toma: 'IMG_8546', eleccion: 'limpia', razon: 'x' }], T.medidas)
    expect(audiosElegidos(T.medidas, lectura)).toEqual({ [`${ALM}/material/IMG_8546.mov`]: `${ALM}/limpieza-de-voz/enc-1/IMG_8546-limpia.m4a` })
    expect(audiosElegidos(T.medidas, { por_toma: [{ toma: 'reel 2/b', eleccion: 'suave', razon: 'y', del_agente: true }, { toma: 'otra', eleccion: 'limpia', razon: 'z', del_agente: true }] })).toEqual({ [`${ALM}/material/reel 2/b.mov`]: `${ALM}/limpieza-de-voz/enc-1/reel_2_b-suave.m4a` })
    expect(audiosElegidos(T.medidas, leerLaLimpieza(undefined, T.medidas))).toEqual({})
  })
})

describe('S4-14 (2) · la respuesta del editor admite «limpieza» (opcional)', () => {
  const linea = [{ orden: 1, video_id: 'v1', desde: 0, hasta: 5, para_que: 'gancho' }]
  const resp = (extra: Record<string, unknown> = {}) => JSON.stringify({ duracion_s: 5, linea, encima: [], notas: [], faltantes: [], ...extra })
  it('🔴 con y sin el campo, la salida pasa; el campo llega entero', () => {
    expect(procesarSalida(resp(), ESQUEMA_MONTAJE, 1, 0).ok).toBe(true)
    const limpieza = [{ toma: 'reel 2/b', eleccion: 'suave', razon: 'deja el ambiente' }]
    const r = procesarSalida(resp({ limpieza }), ESQUEMA_MONTAJE, 1, 0)
    expect(r.ok && r.valor.limpieza).toEqual(limpieza)
  })
  it('🔴 una elección sin toma no pasa el formato', () => {
    expect(procesarSalida(resp({ limpieza: [{ eleccion: 'suave', razon: 'x' }] }), ESQUEMA_MONTAJE, 1, 0).ok).toBe(false)
  })
})
