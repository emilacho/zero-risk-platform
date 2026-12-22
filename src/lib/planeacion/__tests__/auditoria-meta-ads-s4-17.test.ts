/**
 * S4-17 · auditoría de Meta Ads (decisión de Emilio 22-dic 16:15Z): 46 chequeos con gravedad y puntaje 0–100, «sin dato =
 * desconocido» con cobertura (<60 % = sin nota + faltantes), reglas con número y gasto sin resultados, con referencias propias
 * por país/cliente. LECTOR: `auditar()` lee las filas de `meta_ads_insights_daily` y `meta_ads_campaigns`; COMPROBACIÓN: estas pruebas.
 */
import { describe, expect, it } from 'vitest'
import {
  CHEQUEOS, PESO_DE_CATEGORIA, MULTIPLICADOR, leerPalanca, chequearFatiga, chequearCtr, chequearPresupuesto, gastoSinResultados,
  conjuntosEnAprendizaje, puntuar, auditar, diasDeLaVentana, notaDe,
  type FilaDiaria, type Hallazgo, type CampanaConPresupuesto,
} from '../auditoria-meta-ads'

const HASTA = '2026-12-20'
const DIAS = diasDeLaVentana(HASTA, 14)
const fila = (p: Partial<FilaDiaria> & { snapshot_date: string }): FilaDiaria => ({
  ad_id: 'ad1', adset_id: 'set1', campaign_id: 'cmp1', impressions: 1000, clicks: 20, spend: 10, frequency: 1, leads: 0, purchases: 0, ...p,
})
/** 14 días de un anuncio: semana 1 con `clicsA` por día, semana 2 con `clicsB` por día y la frecuencia más alta en `frecB` */
const dosSemanas = (ad: string, clicsA: number, clicsB: number, frecB: number): FilaDiaria[] =>
  DIAS.map((d, i) => fila({ ad_id: ad, snapshot_date: d, clicks: i < 7 ? clicsA : clicsB, frequency: i === 10 ? frecB : 1 }))

describe('el catálogo · CHECKS.md', () => {
  it('tiene los 46 chequeos: 10 de píxel, 12 de creativos, 18 de estructura y 6 de audiencias, sin ids repetidos', () => {
    expect(CHEQUEOS).toHaveLength(46)
    const n = (k: string) => CHEQUEOS.filter((c) => c.categoria === k).length
    expect([n('pixel_capi'), n('creativos'), n('estructura'), n('audiencias')]).toEqual([10, 12, 18, 6])
    expect(new Set(CHEQUEOS.map((c) => c.id)).size).toBe(46)
  })
  it('los pesos de categoría suman 1 y siguen la decisión (30/30/20/20); los multiplicadores son 5 · 2,5 · 1,5 · 0,5', () => {
    expect(PESO_DE_CATEGORIA).toEqual({ pixel_capi: 0.3, creativos: 0.3, estructura: 0.2, audiencias: 0.2 })
    expect(MULTIPLICADOR).toEqual({ critica: 5, alta: 2.5, media: 1.5, baja: 0.5 })
  })
  it('la gravedad de los chequeos que decide el código es la de CHECKS.md (CR4 crítica, CR12 y ST17 alta)', () => {
    const g = (id: string) => CHEQUEOS.find((c) => c.id === id)?.gravedad
    expect([g('M-CR4'), g('M-CR12'), g('M-ST17'), g('M-PX1'), g('M-ST3'), g('M-AU3')]).toEqual(['critica', 'alta', 'alta', 'critica', 'critica', 'media'])
  })
  it('los ids son exactamente los de CHECKS.md: PX1–PX10, CR1–CR12, ST1–ST18, AU1–AU6', () => {
    const serie = (p: string, n: number) => Array.from({ length: n }, (_, i) => `M-${p}${i + 1}`)
    expect(CHEQUEOS.map((c) => c.id)).toEqual([...serie('PX', 10), ...serie('CR', 12), ...serie('ST', 18), ...serie('AU', 6)])
  })
  it('cada chequeo dice qué dato lo decidiría', () => {
    expect(CHEQUEOS.every((c) => c.lo_decide.length > 10)).toBe(true)
  })
})

describe('la palanca · apagada por omisión', () => {
  it('sin configuración, apagada, o con el cliente fuera de la lista: no corre y no trae referencias', () => {
    expect(leerPalanca(undefined, 'c1').encendida).toBe(false)
    expect(leerPalanca({ encendida: false, clientes: ['c1'] }, 'c1').encendida).toBe(false)
    expect(leerPalanca({ encendida: 'true', clientes: ['c1'] }, 'c1').encendida).toBe(false)
    expect(leerPalanca({ encendida: true, clientes: ['c2'] }, 'c1')).toMatchObject({ encendida: false, referencias: {} })
  })
  it('apagada por cualquiera de las 3 salidas: las referencias vienen VACÍAS aunque la configuración las traiga', () => {
    const referencias = { por_cliente: { c1: { ctr_minimo: 0.02, cpa_objetivo: 4 } }, por_pais: { EC: { ctr_minimo: 0.012, cpa_objetivo: 9 } } }
    expect(leerPalanca(null, 'c1', 'EC').referencias).toEqual({})
    expect(leerPalanca({ encendida: false, clientes: ['c1'], referencias }, 'c1', 'EC').referencias).toEqual({})
    expect(leerPalanca({ encendida: true, clientes: ['c2'], referencias }, 'c1', 'EC').referencias).toEqual({})
  })
  it('un CTR de referencia de 1 justo (100 %) tampoco es fracción → se ignora', () => {
    expect(leerPalanca({ encendida: true, clientes: ['c1'], referencias: { por_cliente: { c1: { ctr_minimo: 1 } } } }, 'c1').referencias.ctr_minimo).toBeUndefined()
  })
  it('el país y los clientes de la lista se leen sin los espacios de los bordes', () => {
    const p = leerPalanca({ encendida: true, clientes: [' cliente-1 '], referencias: { por_pais: { EC: { cpa_objetivo: 9 } } } }, 'cliente-1', ' EC ')
    expect(p).toMatchObject({ encendida: true, referencias: { cpa_objetivo: 9 } })
  })
  it('el cliente sin CPA toma el CPA de su país', () => {
    const p = leerPalanca({ encendida: true, clientes: ['c1'], referencias: { por_cliente: { c1: { ctr_minimo: 0.02 } }, por_pais: { EC: { cpa_objetivo: 9 } } } }, 'c1', 'EC')
    expect(p.referencias).toEqual({ ctr_minimo: 0.02, cpa_objetivo: 9 })
  })
  it('encendida y listada: las referencias del cliente ganan, y lo que falta sale del país, campo por campo', () => {
    const p = leerPalanca({ encendida: true, clientes: ['c1'], referencias: { por_cliente: { c1: { cpa_objetivo: 4 } }, por_pais: { EC: { ctr_minimo: 0.012, cpa_objetivo: 9 } } } }, 'c1', 'EC')
    expect(p).toMatchObject({ encendida: true, referencias: { ctr_minimo: 0.012, cpa_objetivo: 4 } })
  })
  it('si el cliente y su país traen los dos un CTR, gana el del cliente', () => {
    const p = leerPalanca({ encendida: true, clientes: ['c1'], referencias: { por_cliente: { c1: { ctr_minimo: 0.02 } }, por_pais: { EC: { ctr_minimo: 0.012 } } } }, 'c1', 'EC')
    expect(p.referencias.ctr_minimo).toBe(0.02)
  })
  it('sin referencias no inventa valores (nada de los de EE. UU.); un CTR de 1 o más (no es fracción) se ignora', () => {
    expect(leerPalanca({ encendida: true, clientes: ['c1'] }, 'c1').referencias).toEqual({ ctr_minimo: undefined, cpa_objetivo: undefined })
    expect(leerPalanca({ encendida: true, clientes: ['c1'], referencias: { por_cliente: { c1: { ctr_minimo: 1.5, cpa_objetivo: -3 } } } }, 'c1').referencias).toEqual({ ctr_minimo: undefined, cpa_objetivo: undefined })
  })
})

describe('M-CR4 · fatiga (CTR −20 % en 14 días con frecuencia de 7 días >3; Lenovo 18:55Z opción b)', () => {
  it('cae 25 % → DESCONOCIDO (no falla ni aviso): nombra el anuncio y dice que falta la frecuencia de 7 días', () => {
    const h = chequearFatiga(dosSemanas('adX', 20, 15, 3.5), HASTA)
    expect(h.resultado).toBe('desconocido')
    expect(h.evidencia).toContain('adX (CTR −25 %)')
    expect(h.evidencia).toContain('1 de 1 anuncios medidos caen más de 20 %')
    expect(h.evidencia).toContain('falta la frecuencia de 7 días')
  })
  it('la frecuencia diaria no se lee: con 1, 3 o 9 el resultado es el mismo (nada de «frecuencia diaria más alta»)', () => {
    for (const fr of [1, 3, 9]) expect(chequearFatiga(dosSemanas('ad', 20, 15, fr), HASTA).resultado).toBe('desconocido')
    for (const fr of [1, 9]) expect(chequearFatiga(dosSemanas('ad', 20, 18, fr), HASTA).resultado).toBe('aviso')
  })
  it('cae exactamente 20 % → aviso (la falla pide caída MAYOR a 20 %, así que no hace falta la frecuencia)', () => {
    expect(chequearFatiga(dosSemanas('ad', 20, 16, 9), HASTA).resultado).toBe('aviso')
  })
  it('cae exactamente 10 % → aviso; cae 5 % → pasa', () => {
    expect(chequearFatiga(dosSemanas('ad', 20, 18, 9), HASTA).resultado).toBe('aviso')
    expect(chequearFatiga(dosSemanas('ad', 20, 19, 9), HASTA).resultado).toBe('pasa')
  })
  it('pasa y aviso: la evidencia cuenta los medidos y los de 10 a 20 %', () => {
    const h = chequearFatiga([...dosSemanas('a', 20, 20, 1), ...dosSemanas('b', 20, 18, 1), ...dosSemanas('c', 20, 19, 1)], HASTA)
    expect(h).toMatchObject({ resultado: 'aviso', evidencia: '3 anuncios medidos en 14 días; 1 con caída del CTR de 10 a 20 %' })
    expect(chequearFatiga([...dosSemanas('a', 20, 20, 1), ...dosSemanas('c', 20, 19, 1)], HASTA))
      .toMatchObject({ resultado: 'pasa', evidencia: '2 anuncios medidos en 14 días; 0 con caída del CTR de 10 a 20 %' })
  })
  it('un anuncio que cae más de 20 % deja la cuenta DESCONOCIDA aunque otro pase (podría ser falla)', () => {
    const h = chequearFatiga([...dosSemanas('a', 20, 20, 1), ...dosSemanas('b', 20, 10, 4)], HASTA)
    expect(h.resultado).toBe('desconocido')
    expect(h.evidencia).toContain('1 de 2 anuncios medidos')
    expect(h.evidencia).toContain('b (CTR −50 %)')
    expect(h.evidencia).not.toContain('a (CTR')
  })
  it('un anuncio que deja de salir en la semana 2 (0 impresiones) no se mide: pausado no es fatigado', () => {
    const pausado = DIAS.map((d, i) => fila({ ad_id: 'p', snapshot_date: d, impressions: i < 7 ? 1000 : 0, clicks: i < 7 ? 20 : 0, frequency: 4 }))
    const h = chequearFatiga(pausado, HASTA)
    expect(h.resultado).toBe('desconocido')
    expect(h.evidencia).toContain('ningún anuncio tiene las 14 filas')
  })
  it('un anuncio en aviso y otro que cae más de 20 % → la cuenta DESCONOCIDA (en los dos órdenes)', () => {
    const aviso = dosSemanas('a', 20, 18, 1)
    const cae = dosSemanas('b', 20, 10, 4)
    expect(chequearFatiga(aviso, HASTA).resultado).toBe('aviso')
    expect(chequearFatiga([...aviso, ...cae], HASTA).resultado).toBe('desconocido')
    expect(chequearFatiga([...cae, ...aviso], HASTA).resultado).toBe('desconocido')
  })
  it('un anuncio con 13 días, o días fuera de la ventana, no se mide → desconocido', () => {
    // con un anuncio que pasa, para que el «desconocido» salga de los días y no de la caída
    expect(chequearFatiga(dosSemanas('ad', 20, 20, 1), HASTA).resultado).toBe('pasa')
    expect(chequearFatiga(dosSemanas('ad', 20, 20, 1).filter((_, i) => i !== 3), HASTA).resultado).toBe('desconocido')
    expect(chequearFatiga(dosSemanas('ad', 20, 20, 1), '2026-12-27').resultado).toBe('desconocido')
  })
  it('sin clics en la primera semana no se puede medir la caída → desconocido', () => {
    expect(chequearFatiga(dosSemanas('ad', 0, 10, 9), HASTA).resultado).toBe('desconocido')
  })
})

describe('M-CR12 · CTR contra la referencia propia', () => {
  const filas = [fila({ snapshot_date: HASTA, impressions: 1000, clicks: 10 })]
  it('sin referencia → desconocido (no se usa el 1 % de EE. UU.)', () => {
    expect(chequearCtr(filas, {}).resultado).toBe('desconocido')
  })
  it('1 % contra 1 % → pasa; contra 1,5 % → aviso; contra 2,5 % → falla', () => {
    expect(chequearCtr(filas, { ctr_minimo: 0.01 }).resultado).toBe('pasa')
    expect(chequearCtr(filas, { ctr_minimo: 0.015 }).resultado).toBe('aviso')
    expect(chequearCtr(filas, { ctr_minimo: 0.025 }).resultado).toBe('falla')
  })
  it('sin impresiones → desconocido', () => {
    expect(chequearCtr([fila({ snapshot_date: HASTA, impressions: 0, clicks: 0 })], { ctr_minimo: 0.01 }).resultado).toBe('desconocido')
  })
})

describe('M-ST17 · presupuesto ≥ 5 × CPA objetivo', () => {
  const k = (daily_budget: number | null, status = 'ACTIVE'): CampanaConPresupuesto => ({ campaign_id: `c${daily_budget}`, status, daily_budget })
  it('sin CPA objetivo → desconocido', () => {
    expect(chequearPresupuesto([k(50)], {}).resultado).toBe('desconocido')
  })
  it('5 × → pasa; 2 × → aviso; menos de 2 × → falla', () => {
    expect(chequearPresupuesto([k(50)], { cpa_objetivo: 10 }).resultado).toBe('pasa')
    expect(chequearPresupuesto([k(20)], { cpa_objetivo: 10 }).resultado).toBe('aviso')
    expect(chequearPresupuesto([k(19.99)], { cpa_objetivo: 10 }).resultado).toBe('falla')
  })
  it('4,9 × → aviso (no llega a 5 ×)', () => {
    expect(chequearPresupuesto([k(49)], { cpa_objetivo: 10 }).resultado).toBe('aviso')
  })
  it('solo cuentan las ACTIVE: una ARCHIVED o DELETED con presupuesto no entra', () => {
    expect(chequearPresupuesto([k(5, 'ARCHIVED'), k(5, 'DELETED')], { cpa_objetivo: 10 }).resultado).toBe('desconocido')
    expect(chequearPresupuesto([k(5, 'ARCHIVED'), k(60)], { cpa_objetivo: 10 }).resultado).toBe('pasa')
  })
  it('las campañas pausadas o sin presupuesto no cuentan; si no queda ninguna → desconocido', () => {
    expect(chequearPresupuesto([k(5, 'PAUSED'), k(null)], { cpa_objetivo: 10 }).resultado).toBe('desconocido')
    expect(chequearPresupuesto([k(5, 'PAUSED'), k(60)], { cpa_objetivo: 10 }).resultado).toBe('pasa')
    // la cuenta toma la peor campaña: aviso + falla → falla, en los dos órdenes (la fatiga ya no puede fallar; esto cuida a `peorDe`)
    expect(chequearPresupuesto([k(20), k(10)], { cpa_objetivo: 10 }).resultado).toBe('falla')
    expect(chequearPresupuesto([k(10), k(20)], { cpa_objetivo: 10 }).resultado).toBe('falla')
  })
})

describe('gasto sin resultados · wasted-spend-finder (2,5 × CPA, 0 resultados, ≥20 clics)', () => {
  const gasto = (ad: string, spend: number, clicks: number, leads = 0) => fila({ ad_id: ad, snapshot_date: HASTA, spend, clicks, leads })
  it('sin CPA objetivo no se calcula (null)', () => {
    expect(gastoSinResultados([gasto('a', 100, 50)], {})).toBeNull()
  })
  it('marca solo el que pasa el umbral, no tiene resultados y junta 20 clics; ordena por gasto', () => {
    const r = gastoSinResultados([gasto('a', 26, 20), gasto('b', 25, 30), gasto('c', 90, 19), gasto('d', 90, 40, 1), gasto('e', 40, 25)], { cpa_objetivo: 10 })
    expect(r?.lista).toEqual([{ ad_id: 'e', gasto: 40, clics: 25 }, { ad_id: 'a', gasto: 26, clics: 20 }])
  })
  it('las compras también cuentan como resultado', () => {
    expect(gastoSinResultados([fila({ ad_id: 'a', snapshot_date: HASTA, spend: 90, clicks: 40, purchases: 1 })], { cpa_objetivo: 10 })?.lista).toEqual([])
  })
})

describe('regla dura 5 · no tocar en fase de aprendizaje', () => {
  it('el conjunto con menos de 50 resultados en 7 días entra; con 50 no; lo de antes de la semana no suma', () => {
    const semana = diasDeLaVentana(HASTA, 7)
    const filas = [
      ...semana.map((d) => fila({ adset_id: 'corto', snapshot_date: d, leads: 7 })),
      ...semana.map((d, i) => fila({ adset_id: 'listo', snapshot_date: d, leads: i < 1 ? 8 : 7 })),
      fila({ adset_id: 'viejo', snapshot_date: '2026-12-01', leads: 500 }),
      // 40 en la semana + 20 de antes: cuenta solo la semana → sigue en aprendizaje
      fila({ adset_id: 'mezcla', snapshot_date: HASTA, leads: 40 }),
      fila({ adset_id: 'mezcla', snapshot_date: '2026-12-10', leads: 20 }),
    ]
    expect(conjuntosEnAprendizaje(filas, HASTA)).toEqual(['corto', 'mezcla'])
  })
  it('borde de la semana: el día 7 hacia atrás suma, el día 8 no', () => {
    // 2026-12-14 es el 7.º día de la ventana que termina el 20; el 13 queda fuera
    const filas = [
      fila({ adset_id: 'dia7', snapshot_date: '2026-12-14', leads: 50 }),
      fila({ adset_id: 'dia8', snapshot_date: '2026-12-13', leads: 50 }),
      fila({ adset_id: 'dia8', snapshot_date: HASTA, leads: 0 }),
    ]
    expect(conjuntosEnAprendizaje(filas, HASTA)).toEqual(['dia8'])
  })
})

describe('el puntaje · SCORING.md', () => {
  it('sin nada decidido: sin puntaje, cobertura 0, sin nota y los 46 en faltantes con lo que los decide', () => {
    const p = puntuar([])
    expect(p).toMatchObject({ puntaje: null, cobertura: 0, nota: null, provisional: true })
    expect(p.faltantes).toHaveLength(46)
    expect(p.por_categoria.every((k) => k.puntaje === null)).toBe(true)
  })
  it('falla CR4 + pasa CR12 + aviso ST17 → 36,4 sobre lo decidido, cobertura 9,1 %, PROVISIONAL y sin nota', () => {
    const p = puntuar([{ id: 'M-CR4', resultado: 'falla', evidencia: '' }, { id: 'M-CR12', resultado: 'pasa', evidencia: '' }, { id: 'M-ST17', resultado: 'aviso', evidencia: '' }])
    expect(p.puntaje).toBe(36.4)
    expect(p.cobertura).toBe(0.091)
    expect(p).toMatchObject({ nota: null, provisional: true })
    expect(p.faltantes).toHaveLength(43)
    expect(p.por_categoria.find((k) => k.categoria === 'pixel_capi')).toMatchObject({ puntaje: null, decididos: 0, aplicables: 10 })
  })
  it('todo decidido con PX1–PX4 fallados → 80,1, nota B, cobertura 100 %', () => {
    const malos = new Set(['M-PX1', 'M-PX2', 'M-PX3', 'M-PX4'])
    const p = puntuar(CHEQUEOS.map((c): Hallazgo => ({ id: c.id, resultado: malos.has(c.id) ? 'falla' : 'pasa', evidencia: '' })))
    expect(p).toMatchObject({ puntaje: 80.1, nota: 'B', cobertura: 1, provisional: false, faltantes: [] })
  })
  it('«no aplica» sale del puntaje y de la cobertura; «desconocido» sale del puntaje pero baja la cobertura', () => {
    const todos = (r: Hallazgo['resultado']) => CHEQUEOS.map((c): Hallazgo => ({ id: c.id, resultado: c.id === 'M-ST5' ? r : 'pasa', evidencia: '' }))
    expect(puntuar(todos('no_aplica'))).toMatchObject({ puntaje: 100, cobertura: 1 })
    const p = puntuar(todos('desconocido'))
    expect(p.puntaje).toBe(100)
    expect(p.cobertura).toBeLessThan(1)
    expect(p.faltantes.map((f) => f.id)).toEqual(['M-ST5'])
  })
  it('las notas por tramo: 90 A · 75 B · 60 C · 40 D · menos F', () => {
    expect([90, 89.9, 75, 74.9, 60, 59.9, 40, 39.9].map(notaDe)).toEqual(['A', 'B', 'B', 'C', 'C', 'D', 'D', 'F'])
  })
  it('por categoría: cuenta los decididos y redondea a 1 decimal (AU1 alta pasa + AU3 media aviso → 81,3)', () => {
    const p = puntuar([{ id: 'M-AU1', resultado: 'pasa', evidencia: '' }, { id: 'M-AU3', resultado: 'aviso', evidencia: '' }])
    expect(p.por_categoria.find((k) => k.categoria === 'audiencias')).toEqual({ categoria: 'audiencias', puntaje: 81.3, decididos: 2, aplicables: 6 })
  })
  it('cobertura exacta 60 % → hay nota; 59,9 % → provisional y sin nota', () => {
    // decididos = los primeros `k` (pasan), «no aplica» = los últimos `m`, el resto desconocido
    const con = (k: number, m: number) => puntuar(CHEQUEOS.map((c, i): Hallazgo => ({ id: c.id, resultado: i < k ? 'pasa' : i >= 46 - m ? 'no_aplica' : 'desconocido', evidencia: '' })))
    expect(con(13, 21)).toMatchObject({ cobertura: 0.6, provisional: false, nota: 'A' })
    expect(con(17, 7)).toMatchObject({ cobertura: 0.599, provisional: true, nota: null })
  })
})

describe('auditar · junta todo y solo recomienda', () => {
  it('sin referencias: lo que necesita CPA o CTR queda desconocido y el gasto sin resultados no se calcula', () => {
    const a = auditar({ filas: dosSemanas('ad', 20, 18, 4), campanas: [], hasta: HASTA, referencias: {} })
    expect(a.solo_recomienda).toBe(true)
    expect(a.hallazgos.map((h) => [h.id, h.resultado])).toEqual([['M-CR4', 'aviso'], ['M-CR12', 'desconocido'], ['M-ST17', 'desconocido']])
    expect(a.gasto_sin_resultados.lista).toBeNull()
    expect(a.puntaje).toMatchObject({ puntaje: 50, nota: null, provisional: true })
    expect(a.no_tocar_en_aprendizaje).toEqual(['set1'])
  })
  it('lo que trae `otros` entra si el id existe y no pisa lo que decidió el código', () => {
    const a = auditar({
      filas: dosSemanas('ad', 20, 18, 4), campanas: [], hasta: HASTA, referencias: {},
      otros: [{ id: 'M-PX1', resultado: 'pasa', evidencia: 'píxel visto' }, { id: 'M-CR4', resultado: 'pasa', evidencia: 'intento de pisar' }, { id: 'X-1', resultado: 'pasa', evidencia: 'no existe' }],
    })
    expect(a.hallazgos.map((h) => [h.id, h.resultado])).toEqual([['M-CR4', 'aviso'], ['M-CR12', 'desconocido'], ['M-ST17', 'desconocido'], ['M-PX1', 'pasa']])
  })
})
