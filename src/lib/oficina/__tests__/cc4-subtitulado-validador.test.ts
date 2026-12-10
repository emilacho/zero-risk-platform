/**
 * 10-dic · E2 (CC4) · el validador de lo que devuelve el agente que corrige los subtítulos (`video/subtitulado.ts`).
 * El fixture es REAL: la pasada 1 del oído (whisper.cpp large-v3-turbo + detector silero, `--max-len 1 --split-on-word`) sobre el reel 2 del 10-dic,
 * la Locución que dio Lenovo (RESPUESTA 18:32Z) y la lista B del hito (`caps.py`, la vara: 62 palabras).
 */
import { describe, expect, it } from 'vitest'
import { nucleo, palabrasDelOido, palabrasDelTexto, sinPuntoFinal, validarSubtitulado, type EntradaDelSubtitulado, type PalabraDelAgente } from '../video/subtitulado'

const PASADA_1: Array<[string, number, number]> = [['Oye,', 1.95, 2.14], ['¿y', 2.14, 2.24], ['cómo', 2.22, 2.45], ['están', 2.45, 2.65], ['las', 2.65, 2.79], ['olas', 2.79, 2.97], ['por', 2.97, 3.11], ['allá?', 3.11, 3.52], ['Acá', 3.52, 3.76], ['el', 3.76, 3.92], ['sol', 3.92, 4.16], ['y', 4.16, 4.26], ['el', 4.24, 4.4], ['mar', 4.4, 4.65], ['está', 4.65, 4.95], ['increíble.', 4.95, 5.78], ['Aquí', 5.78, 6.01], ['Guayaquil', 6.01, 6.51], ['está', 6.51, 6.74], ['asfixiante,', 6.74, 7.46], ['estoy', 7.46, 7.73], ['asfixiado', 7.73, 8.16], ['aquí,', 8.16, 8.52], ['¿sí', 8.52, 8.62], ['sabes?', 8.62, 8.96], ['¿Sabes', 8.96, 9.22], ['qué', 9.22, 9.36], ['también', 9.36, 9.68], ['me', 9.68, 9.78], ['hace', 9.77, 9.95], ['falta?', 9.95, 10.27], ['Un', 10.27, 10.59], ['naufrag,', 10.59, 11.19], ['un', 11.19, 11.33], ['naufrag.', 11.33, 11.87], ['Creo', 11.87, 12.13], ['que', 12.13, 12.4], ['no', 12.4, 12.5], ['sabía,', 12.45, 12.91], ['pero', 12.91, 13.16], ['el', 13.16, 13.27], ['naufrag', 13.27, 13.7], ['ya', 13.7, 13.82], ['llegó', 13.82, 14.13], ['a', 14.13, 14.23], ['Guayaquil.', 14.19, 14.84], ['Pides', 14.84, 15.45], ['delivery', 15.45, 15.94], ['y', 15.94, 16.04], ['te', 16, 16.12], ['llega', 16.12, 16.42], ['directamente', 16.42, 17.19], ['a', 17.19, 17.29], ['la', 17.24, 17.35], ['puerta', 17.35, 17.7], ['de', 17.7, 17.81], ['tu', 17.81, 17.92], ['casa.', 17.92, 18.19], ['¿Sabes?', 18.19, 19.05], ['La', 19.05, 19.26], ['misma', 19.26, 19.65], ['salsita,', 19.65, 20.26], ['la', 20.26, 20.39], ['deliciosa.', 20.39, 21.32], ['Un', 21.32, 21.57], ['naufraguito,', 21.57, 23.19], ['riquito,', 23.19, 24.1], ['riquito.', 24.1, 24.2]]
const OIDAS = PASADA_1.map(([texto, desde, hasta]) => ({ texto, desde, hasta }))
const TEXTO_OIDO = 'Oye, y ¿cómo están las olas por allá? Acá el sol y el mar está increíble. Aquí Guayaquil está asfixiante, estoy asfixiado aquí, ¿sí sabes? ¿Sabes qué también me hace falta? Un náufrago, un náufrago. Creo que no sabía, pero el náufrago ya llegó a Guayaquil. Tú pides delivery y te llega directamente a la puerta de tu casa. ¿Sabes? La misma salsita, la deliciosa. Un náufraguito, riquito, riquito.'
const LOCUCION = 'Oye, ¿y cómo están las olas por allá? Acá el sol y el mar están increíbles. Aquí Guayaquil está asfixiante, estoy asfixiado aquí, ¿sí sabes? ¿Sabes qué también me hace falta? ¡Un náufrago! Creo que no sabías, pero el Náufrago ya llegó a Guayaquil. Tú pides delivery y te llega directamente a la puerta de tu casa. La misma salsita, la deliciosa.'
/** la lista B del hito (caps.py), en orden */
const HITO_B = 'Oye, ¿y cómo están las olas por allá? Acá el sol y el mar están increíbles Aquí Guayaquil está asfixiante, estoy asfixiado aquí, ¿sí sabes? ¿Sabes qué también me hace falta? ¡Un náufrago! Creo que no sabías, pero el Náufrago ya llegó a Guayaquil Tú pides delivery y te llega directamente a la puerta de tu casa La misma salsita, la deliciosa'.split(' ')
const ENTRADA: EntradaDelSubtitulado = { oidas: OIDAS, texto_oido: TEXTO_OIDO, locucion: LOCUCION, vocabulario: ['Náufrago', 'Guayaquil', 'delivery'] }

/** lo que devolvería un agente que hace bien su trabajo con el reel 2 (cada palabra de la Locución con las del oído de donde sale) */
const BIEN: PalabraDelAgente[] = [
  ...['Oye,', '¿y', 'cómo', 'están', 'las', 'olas', 'por', 'allá?', 'Acá', 'el', 'sol', 'y', 'el', 'mar'].map((texto, i) => ({ texto, de: [i] })),
  { texto: 'están', de: [14], motivo: 'la Locución dice «están»' }, { texto: 'increíbles.', de: [15] },
  ...['Aquí', 'Guayaquil', 'está', 'asfixiante,', 'estoy', 'asfixiado', 'aquí,', '¿sí', 'sabes?', '¿Sabes', 'qué', 'también', 'me', 'hace', 'falta?'].map((texto, k) => ({ texto, de: [16 + k] })),
  { texto: '¡Un', de: [31] }, { texto: 'náufrago!', de: [32], motivo: 'nombre de la marca' },
  { texto: 'Creo', de: [35] }, { texto: 'que', de: [36] }, { texto: 'no', de: [37] }, { texto: 'sabías,', de: [38] }, { texto: 'pero', de: [39] }, { texto: 'el', de: [40] },
  { texto: 'Náufrago', de: [41] }, { texto: 'ya', de: [42] }, { texto: 'llegó', de: [43] }, { texto: 'a', de: [44] }, { texto: 'Guayaquil.', de: [45] },
  { texto: 'Tú', de: [] }, { texto: 'pides', de: [46] },
  ...['delivery', 'y', 'te', 'llega', 'directamente', 'a', 'la', 'puerta', 'de', 'tu', 'casa.'].map((texto, k) => ({ texto, de: [47 + k] })),
  ...['La', 'misma', 'salsita,', 'la', 'deliciosa.'].map((texto, k) => ({ texto, de: [59 + k] })),
]

describe('10-dic · E2 · el texto en palabras', () => {
  it('separa los signos pegados de dos palabras y deja cada signo con la suya', () => {
    expect(palabrasDelTexto('Oye,¿y cómo')).toEqual(['Oye,', '¿y', 'cómo'])
    expect(palabrasDelTexto('casa.¿Sabes? ¡Un náufrago!')).toEqual(['casa.', '¿Sabes?', '¡Un', 'náufrago!'])
    expect(palabrasDelTexto('  ')).toEqual([])
    expect(palabrasDelTexto(null)).toEqual([])
    expect(palabrasDelTexto('hola - chao')).toEqual(['hola', 'chao'])
  })
  it('el punto final sale; comas, preguntas, exclamaciones y puntos suspensivos se quedan', () => {
    expect(['casa.', 'allá?', 'aquí,', 'náufrago!', 'bueno...', 'Sr.X'].map(sinPuntoFinal)).toEqual(['casa', 'allá?', 'aquí,', 'náufrago!', 'bueno...', 'Sr.X'])
  })
  it('el núcleo compara sin mayúsculas ni signos de los bordes', () => {
    expect(nucleo('¿Sabes?')).toBe('sabes')
    expect(nucleo('Náufrago!')).toBe('náufrago')
  })
})

describe('10-dic · E2 · el reel 2 con la Locución (la prueba de aceptación en pequeño)', () => {
  const r = validarSubtitulado(ENTRADA, { palabras: BIEN })
  it('cumple y da 0 palabras distintas a la lista B del hito', () => {
    expect(r.ok).toBe(true)
    expect(r.palabras.map((p) => p.texto)).toEqual(HITO_B)
  })
  it('los tiempos son los del oído: la primera palabra en el inicio de la voz (1,95 s) y nunca antes', () => {
    expect(r.palabras[0]).toEqual({ texto: 'Oye,', desde: 1.95, hasta: 2.14 })
    expect(r.palabras.every((p) => p.desde >= 1.95 && p.hasta >= p.desde)).toBe(true)
    expect(r.palabras.find((p) => p.texto === 'delivery')).toEqual({ texto: 'delivery', desde: 15.45, hasta: 15.94 })
  })
  it('«Tú» (no lo trajo la pasada 1) se reparte el hueco entre sus vecinas', () => {
    const i = r.palabras.findIndex((p) => p.texto === 'Tú')
    expect(r.palabras[i - 1]).toMatchObject({ texto: 'Guayaquil', hasta: 14.84 })
    expect(r.palabras[i]).toEqual({ texto: 'Tú', desde: 14.84, hasta: 14.84 })
    expect(r.palabras[i + 1]).toMatchObject({ texto: 'pides', desde: 14.84 })
  })
  it('un aviso por palabra cambiada (con su motivo) y uno por palabra del oído quitada', () => {
    expect(r.avisos).toContain('subtítulo «está» → «están» (la Locución dice «están»)')
    expect(r.avisos).toContain('subtítulo «naufrag,» → «náufrago!» (nombre de la marca)')
    expect(r.avisos).toContain('subtítulo «Tú» agregado: el oído no le dio tiempo propio')
    expect(r.avisos).toContain('subtítulo «¿Sabes?» (18.19 s) quitado: no va en los subtítulos')
    expect(r.avisos).toContain('subtítulo «riquito.» (24.1 s) quitado: no va en los subtítulos')
    // «casa.» → «casa» no es un cambio del agente: es la regla del punto final
    expect(r.avisos.some((a) => a.includes('«casa.»'))).toBe(false)
    expect(r.avisos.filter((a) => a.includes('quitado'))).toHaveLength(7)
    expect(r.avisos.filter((a) => a.includes('→'))).toHaveLength(7)
  })
})

describe('10-dic · E2 · lo que no cumple: salen las palabras del oído con el motivo', () => {
  const conCambio = (i: number, p: Partial<PalabraDelAgente>) => ({ palabras: BIEN.map((x, k) => (k === i ? { ...x, ...p } : x)) })
  const falla = (resp: unknown, motivo: RegExp, e: EntradaDelSubtitulado = ENTRADA) => {
    const r = validarSubtitulado(e, resp)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.motivo).toMatch(motivo)
    expect(r.palabras).toEqual(palabrasDelOido(e.oidas))
    expect(r.avisos).toEqual([`subtítulos con las palabras del oído: ${r.motivo}`])
  }
  it('una palabra que no está en la Locución (inventada)', () => falla(conCambio(5, { texto: 'playas' }), /«playas» no está en la Locución/))
  it('una palabra de la Locución fuera de orden', () => falla({ palabras: [{ texto: BIEN[1].texto, de: [0] }, { texto: BIEN[0].texto, de: [1] }, ...BIEN.slice(2)] }, /«Oye,» no está en la Locución \(o está fuera de orden\)/))
  it('dos palabras pegadas con un signo', () => falla(conCambio(0, { texto: 'Oye,¿y' }), /pega dos palabras/))
  it('dos palabras con espacio', () => falla(conCambio(0, { texto: 'Oye y' }), /no es una sola palabra/))
  it('una palabra del oído usada dos veces o hacia atrás', () => falla(conCambio(3, { de: [2] }), /fuera de orden o repetida/))
  it('palabras del oído que no van seguidas', () => falla(conCambio(0, { de: [0, 2] }), /no van seguidas/))
  it('un número del oído que no existe', () => falla(conCambio(0, { de: [999] }), /no dice bien de qué palabras/))
  it('sin `de`', () => falla(conCambio(0, { de: undefined as unknown as number[] }), /no dice bien de qué palabras/))
  it('ninguna palabra con tiempo del oído', () => falla({ palabras: BIEN.map((x) => ({ ...x, de: [] })) }, /no hay tiempos/))
  it('sin palabras, o no es un objeto', () => { falla({ palabras: [] }, /no devolvió palabras/); falla(null, /no devolvió palabras/) })
  it('más palabras que el máximo', () => falla({ palabras: Array.from({ length: 601 }, () => ({ texto: 'a', de: [] })) }, /601 palabras/))
  it('el oído no trajo palabras', () => falla({ palabras: BIEN }, /el oído no trajo palabras/, { ...ENTRADA, oidas: [] }))
})

describe('10-dic · E2 · sin Locución: corrige con lo oído y con la marca', () => {
  const sin = { ...ENTRADA, locucion: null }
  it('acepta una palabra de la pasada 2 o del vocabulario («náufrago» con tilde)', () => {
    const r = validarSubtitulado(sin, { palabras: [{ texto: 'Un', de: [31] }, { texto: 'náufrago,', de: [32] }, { texto: 'Náufrago', de: [41] }] })
    expect(r.ok).toBe(true)
    expect(r.palabras.map((p) => p.texto)).toEqual(['Un', 'náufrago,', 'Náufrago'])
  })
  it('rechaza una palabra que no se oyó ni está en la marca', () => {
    const r = validarSubtitulado(sin, { palabras: [{ texto: 'Oye,', de: [0] }, { texto: 'playas', de: [1] }] })
    expect(r).toMatchObject({ ok: false, motivo: '«playas» no se oyó ni está en el vocabulario de la marca' })
  })
  it('una Locución vacía cuenta como sin Locución', () => {
    expect(validarSubtitulado({ ...ENTRADA, locucion: '  ' }, { palabras: [{ texto: 'náufrago', de: [32] }] }).ok).toBe(true)
  })
})

describe('10-dic · E2 · bordes de los tiempos y los avisos', () => {
  it('palabras agregadas al principio y al final se reparten desde el inicio de la voz y hasta el fin de lo oído', () => {
    const oidas = [{ texto: 'b', desde: 2, hasta: 3 }, { texto: 'c', desde: 3, hasta: 4 }]
    const r = validarSubtitulado({ oidas, texto_oido: 'a b c d', locucion: null, vocabulario: [] }, { palabras: [{ texto: 'a', de: [] }, { texto: 'b', de: [0] }, { texto: 'd', de: [] }] })
    expect(r.palabras).toEqual([{ texto: 'a', desde: 2, hasta: 2 }, { texto: 'b', desde: 2, hasta: 3 }, { texto: 'd', desde: 3, hasta: 4 }])
    expect(r.avisos).toContain('subtítulo «c» (3 s) quitado: no va en los subtítulos')
  })
  it('dos palabras del oído juntadas en una toman desde la primera hasta la última', () => {
    const oidas = [{ texto: 'nau', desde: 1, hasta: 1.4 }, { texto: 'frago', desde: 1.4, hasta: 2 }]
    const r = validarSubtitulado({ oidas, texto_oido: null, locucion: null, vocabulario: ['náufrago'] }, { palabras: [{ texto: 'náufrago', de: [0, 1] }] })
    expect(r.palabras).toEqual([{ texto: 'náufrago', desde: 1, hasta: 2 }])
    expect(r.avisos).toEqual(['subtítulo «nau frago» → «náufrago»'])
  })
  it('dos huecos seguidos se reparten parejo', () => {
    const oidas = [{ texto: 'a', desde: 1, hasta: 2 }, { texto: 'd', desde: 4, hasta: 5 }]
    const r = validarSubtitulado({ oidas, texto_oido: 'a b c d', locucion: null, vocabulario: [] }, { palabras: [{ texto: 'a', de: [0] }, { texto: 'b', de: [] }, { texto: 'c', de: [] }, { texto: 'd', de: [1] }] })
    expect(r.palabras.slice(1, 3)).toEqual([{ texto: 'b', desde: 2, hasta: 3 }, { texto: 'c', desde: 3, hasta: 4 }])
  })
  it('con Locución, avisa lo que la Locución dice y no quedó (en medio y al final)', () => {
    const r = validarSubtitulado({ oidas: [{ texto: 'uno', desde: 1, hasta: 2 }, { texto: 'tres', desde: 2, hasta: 3 }], texto_oido: null, locucion: 'uno dos tres cuatro.', vocabulario: [] }, { palabras: [{ texto: 'uno', de: [0] }, { texto: 'tres', de: [1] }] })
    expect(r.ok).toBe(true)
    expect(r.avisos).toEqual(['la Locución dice «dos» y no quedó en los subtítulos', 'la Locución dice «cuatro» y no quedó en los subtítulos'])
  })
  it('más de 40 avisos: los 40 primeros y uno que cuenta el resto', () => {
    const oidas = Array.from({ length: 50 }, (_, i) => ({ texto: `x${i}`, desde: i, hasta: i + 1 }))
    const r = validarSubtitulado({ oidas, texto_oido: null, locucion: null, vocabulario: ['x0'] }, { palabras: [{ texto: 'x0', de: [0] }] })
    expect(r.avisos).toHaveLength(41)
    expect(r.avisos[40]).toBe('y 9 cambios más en los subtítulos')
  })
  it('un motivo vacío no se muestra', () => {
    const r = validarSubtitulado({ oidas: [{ texto: 'hola', desde: 1, hasta: 2 }], texto_oido: null, locucion: null, vocabulario: ['Hola'] }, { palabras: [{ texto: 'Hola', de: [0], motivo: '  ' }] })
    expect(r.avisos).toEqual(['subtítulo «hola» → «Hola»'])
  })
})
