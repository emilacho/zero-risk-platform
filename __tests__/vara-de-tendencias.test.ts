/**
 * ENCARGO 18 (30-nov) · la VARA del vigía de tendencias · US$ 0, sin red (base falsa y fetch anotado).
 * Los 4 criterios como forma de trabajar: múltiplo sobre la mediana de la PROPIA cuenta; con pocos videos NO se concluye y se dice;
 * la alerta ≥5× se marca en el cerebro (metricas.alerta) para la mesa, NUNCA hacia Emilio; las etiquetas M17 viajan o su falta se declara.
 */
import { describe, expect, it } from 'vitest'
import { crearBaseFalsa } from '../src/lib/portero-alimenta/__tests__/base-falsa'
import {
  analizarCuentas, leerPiezasParaLaVara, medianaDe, minimoDeVideos, paletaDeEtiquetas, seccionDeLaVara,
  TOPE_DE_PIEZAS_LEIDAS, UMBRAL_DE_ALERTA_X, varaParaElMaterial, type PiezaMedible,
} from '../src/lib/cerebro/portero/vara-de-tendencias'
import { marcarAlertasDeTendencias, TOPE_DE_ALERTAS_POR_CORRIDA } from '../src/lib/portero-alimenta/alertas-de-tendencias'

const pieza = (o: Partial<PiezaMedible>): PiezaMedible => ({ red: 'tiktok', autor: 'cuenta', post_ref: 'p', url: 'https://t/p', texto: 'x', tipo: 'video', vistas: null, me_gusta: null, publicado_en: '2026-11-20T00:00:00Z', nivel: 'competencia', origen: 'competidor', ...o })

describe('la mediana y los mínimos', () => {
  it('mediana de verdad: impar la del medio, par el promedio de las dos del medio, vacía 0', () => {
    expect(medianaDe([5, 1, 3])).toBe(3)
    expect(medianaDe([90, 100, 110, 1200])).toBe(105)
    expect(medianaDe([])).toBe(0)
  })
  it('el mínimo es 4, y en Instagram 8 (criterio 2 de la consulta)', () => {
    expect(minimoDeVideos('tiktok')).toBe(4)
    expect(minimoDeVideos('x')).toBe(4)
    expect(minimoDeVideos('instagram')).toBe(8)
  })
})

describe('analizarCuentas · la vara aplicada', () => {
  it('🔴 el múltiplo sale de la mediana de la PROPIA cuenta: la cuenta grande no gana por tamaño', () => {
    const filas = [
      // cuenta chica: mediana 100, un video de 1000 = ×10
      ...[100, 90, 110, 1000].map((v, i) => pieza({ autor: 'chica', post_ref: `c${i}`, vistas: v })),
      // cuenta grande: mediana 100000, su mejor video 150000 = ×1.5
      ...[100000, 90000, 110000, 150000].map((v, i) => pieza({ autor: 'grande', post_ref: `g${i}`, vistas: v })),
    ]
    const a = analizarCuentas(filas)
    expect(a.destacados[0]).toMatchObject({ autor: 'chica', multiplo: 9.5, medida: 'vistas' }) // 1000 / mediana 105
    expect(a.destacados.find((d) => d.autor === 'grande' && d.multiplo > 2)).toBeUndefined()
  })
  it('🔴 una cuenta con menos del mínimo NO se analiza y queda en `excluidas` (en Instagram el mínimo es 8); mediana 0 también excluye', () => {
    const filas = [
      ...[1, 2, 3].map((v, i) => pieza({ autor: 'poca', post_ref: `p${i}`, vistas: v })),
      ...[1, 2, 3, 4, 5, 6, 7].map((v, i) => pieza({ red: 'instagram', autor: 'ig7', post_ref: `i${i}`, vistas: v })),
      ...[0, 0, 0, 0].map((v, i) => pieza({ autor: 'muerta', post_ref: `m${i}`, vistas: v })),
    ]
    const a = analizarCuentas(filas)
    expect(a.cuentas).toEqual([])
    expect(a.excluidas.map((c) => c.autor).sort()).toEqual(['ig7', 'muerta', 'poca'])
    expect(a.excluidas.find((c) => c.autor === 'ig7')).toMatchObject({ minimo: 8, piezas: 7 })
  })
  it('sin vistas se mide por me gusta (X, Instagram viejo) y la medida queda declarada; las piezas sin cuenta se cuentan aparte', () => {
    const filas = [
      ...[10, 20, 30, 400].map((v, i) => pieza({ red: 'x', autor: 'tuitera', post_ref: `x${i}`, vistas: null, me_gusta: v })),
      pieza({ autor: null, post_ref: 'anon', vistas: 999 }),
    ]
    const a = analizarCuentas(filas)
    expect(a.cuentas[0]).toMatchObject({ autor: 'tuitera', medida: 'me_gusta', mediana: 25 })
    expect(a.destacados[0]).toMatchObject({ multiplo: 16, medida: 'me_gusta' })
    expect(a.sin_cuenta).toBe(1)
  })
  it(`🔴 la alerta es ≥${UMBRAL_DE_ALERTA_X}× con el múltiplo SIN redondear (CC6 01-dic): ×4,95 se muestra ×5,0 pero NO alerta; ×5 exacto sí`, () => {
    const casi = analizarCuentas([98, 100, 102, 490].map((v, i) => pieza({ autor: 'a', post_ref: `a${i}`, vistas: v })))
    expect(casi.alertas).toEqual([])
    // mediana de [98,100,102,500] = 101 → 500/101 = ×4,9504…: el redondeo lo MUESTRA como ×5,0 pero la regla «≥5× lo normal» no se cumple
    const borde = analizarCuentas([98, 100, 102, 500].map((v, i) => pieza({ autor: 'a', post_ref: `a${i}`, vistas: v })))
    expect(borde.destacados[0].multiplo).toBe(5)
    expect(borde.alertas).toEqual([])
    // 505/101 = ×5 exacto: alerta
    const justo = analizarCuentas([98, 100, 102, 505].map((v, i) => pieza({ autor: 'a', post_ref: `a${i}`, vistas: v })))
    expect(justo.alertas).toHaveLength(1)
    expect(justo.alertas[0].multiplo).toBe(5)
  })

  it('🔴 la cuenta se junta sin mayúsculas (CC6 v6): «@Marca» y «marca» son UNA cuenta, con UNA mediana', () => {
    const r = analizarCuentas([
      ...[100, 102, 104].map((v, i) => pieza({ autor: 'Marca', post_ref: `m${i}`, vistas: v })),
      ...[98, 96, 900].map((v, i) => pieza({ autor: 'marca', post_ref: `n${i}`, vistas: v })),
    ])
    // partidas en dos serían 3 y 3 (ambas bajo el mínimo de 4): ninguna se analizaría y la de 900 jamás destacaría
    expect(r.cuentas).toHaveLength(1)
    expect(r.cuentas[0]).toMatchObject({ piezas: 6, analizable: true })
    expect(r.cuentas[0].autor.toLowerCase()).toBe('marca')
    expect(r.excluidas).toEqual([])
    expect(r.destacados[0]).toMatchObject({ post_ref: 'n2', valor: 900 })
  })
})

describe('la sección del material y la paleta M17', () => {
  it('con datos: cuentas con su mediana, destacados de mayor a menor múltiplo con la marca de alerta, y lo excluido DICHO', () => {
    const t = seccionDeLaVara(analizarCuentas([
      ...[100, 90, 110, 1200].map((v, i) => pieza({ autor: 'riva', post_ref: `r${i}`, vistas: v })),
      ...[5, 6].map((v, i) => pieza({ autor: 'poca', post_ref: `q${i}`, vistas: v })),
    ]))
    expect(t).toContain('MÉTRICAS POR CUENTA')
    expect(t).toMatch(/@riva \(tiktok · 4 piezas leídas · mediana 105 vistas\)/)
    expect(t).toMatch(/×11\.4 ⚠️ ALERTA/)
    expect(t).toMatch(/NO para Emilio/)
    expect(t).toMatch(/CUENTAS SIN DATO SUFICIENTE[\s\S]*@poca \(tiktok\): 2 piezas medibles de las 4 mínimas/)
  })
  it('🔴 el rótulo ⚠️ del material también mira el múltiplo SIN redondear (CC6 u2): un ×4,95 se muestra ×5 y va SIN alerta', () => {
    // mediana de [98,100,102,500] = 101 → 500/101 = ×4,9504…: el material lo muestra ×5 (redondeado) pero NO lleva el rótulo de alerta
    const t = seccionDeLaVara(analizarCuentas([98, 100, 102, 500].map((v, i) => pieza({ autor: 'a', post_ref: `a${i}`, vistas: v }))))
    expect(t).toMatch(/×5(\D|$)/)
    expect(t).not.toContain('⚠️')
  })
  it('🔴 sin ninguna lectura: lo dice y manda no estimar (criterio 2: no concluir con poco dato)', () => {
    expect(seccionDeLaVara(analizarCuentas([]))).toMatch(/Sin lecturas por cuenta guardadas en el cerebro[\s\S]*no lo estimes/)
  })
  it('la lectura parcial se declara', () => {
    const t = seccionDeLaVara(analizarCuentas([100, 90, 110, 120].map((v, i) => pieza({ autor: 'a', post_ref: `a${i}`, vistas: v }))), { parcial: true })
    expect(t).toContain(`lectura PARCIAL: el cerebro tiene más de ${TOPE_DE_PIEZAS_LEIDAS} piezas`)
  })
  it('🔴 la paleta trae las fórmulas de gancho y los tipos de pieza de la biblioteca M17 (donde las dejó el equipo de Lenovo), por su id', () => {
    const p = paletaDeEtiquetas()
    expect(p.ganchos).toBeGreaterThanOrEqual(21)
    expect(p.tipos_de_pieza).toBeGreaterThan(0)
    expect(p.texto).toContain('gancho_la_cifra')
    expect(p.texto).toContain('ETIQUETAS DE LA BIBLIOTECA DEL ESTUDIO')
  })
  it('🔴 sin biblioteca: se DECLARA y se sigue (el informe etiqueta con sus palabras), como pide el encargo', () => {
    const p = paletaDeEtiquetas([])
    expect(p).toMatchObject({ ganchos: 0, tipos_de_pieza: 0 })
    expect(p.texto).toMatch(/aún no disponible[\s\S]*DECLÁRALO/)
  })
})

describe('leerPiezasParaLaVara · una pieza, su observación más reciente', () => {
  const fila = (post: string, dia: string, vistas: number) => ({ client_id: 'c1', red: 'tiktok', autor: 'a', post_ref: post, url: null, texto: null, tipo: 'video', vistas, me_gusta: null, publicado_en: null, nivel: 'competencia', origen: 'competidor', observado_en: `${dia}T10:00:00Z` })
  it('la misma pieza observada dos días queda UNA vez, con las métricas del día más nuevo', async () => {
    const base = crearBaseFalsa({ cerebro_tendencias: [fila('p1', '2026-11-20', 100), fila('p1', '2026-11-27', 900), fila('p2', '2026-11-27', 50)] })
    const r = await leerPiezasParaLaVara(base.db as never, 'c1')
    expect(r.filas).toHaveLength(2)
    expect(r.filas.find((f) => f.post_ref === 'p1')).toMatchObject({ vistas: 900 })
    expect(r.parcial).toBe(false)
  })
  it('una lectura caída se devuelve como detalle (el material la declara), nunca lanza', async () => {
    const base = crearBaseFalsa({ cerebro_tendencias: [] }, { fallaEn: 'cerebro_tendencias', fallaVeces: 9 })
    const r = await leerPiezasParaLaVara(base.db as never, 'c1')
    expect(r.filas).toEqual([])
    expect(r.detalle).toContain('cerebro_tendencias')
    const m = await varaParaElMaterial(base.db as never, 'c1')
    expect(m.texto).toMatch(/no se pudieron leer[\s\S]*NO afirmes múltiplos/)
  })
})

describe('marcarAlertasDeTendencias · la marca para la mesa, no para Emilio', () => {
  const alerta = (post: string, multiplo = 7.5) => ({ red: 'tiktok', autor: 'riva', post_ref: post, url: null, multiplo, valor: 750, medida: 'vistas' as const, mediana: 100, tipo: 'video', texto: null, publicado_en: null })
  const AHORA = new Date('2026-12-01T08:00:00Z')
  it('🔴 marca `metricas.alerta` en la fila MÁS RECIENTE de la pieza, conservando lo que metricas ya traía', async () => {
    const llamadas: Array<{ url: string; metodo: string; cuerpo: unknown }> = []
    const fetchFalso = async (url: string, init?: RequestInit) => {
      llamadas.push({ url: String(url), metodo: init?.method ?? 'GET', cuerpo: init?.body ? JSON.parse(String(init.body)) : null })
      if (!init?.method) return new Response(JSON.stringify([{ id: 'fila-9', metricas: { ya_estaba: 1 } }]), { status: 200 })
      return new Response(null, { status: 204 })
    }
    const r = await marcarAlertasDeTendencias({ clientId: 'c1', alertas: [alerta('p1')], urlDeLaBase: 'http://base', llave: 'k', ahora: AHORA, fetchImpl: fetchFalso as never })
    expect(r).toMatchObject({ marcadas: 1, errores: [] })
    expect(llamadas[0].url).toContain('order=observado_dia.desc&limit=1')
    expect(llamadas[1]).toMatchObject({ metodo: 'PATCH' })
    expect(llamadas[1].url).toContain('id=eq.fila-9')
    expect(llamadas[1].cuerpo).toEqual({ metricas: { ya_estaba: 1, alerta: { multiplo: 7.5, mediana: 100, medida: 'vistas', umbral_x: UMBRAL_DE_ALERTA_X, cuenta: 'riva', marcada_en: AHORA.toISOString(), para: 'mesa' } } })
  })
  it('la fila que no aparece o la escritura que falla se DICE (nunca lanza); el tope por corrida también', async () => {
    const fetchVacio = async (url: string, init?: RequestInit) => (!init?.method ? new Response('[]', { status: 200 }) : new Response(null, { status: 500 }))
    const r = await marcarAlertasDeTendencias({ clientId: 'c1', alertas: [alerta('px')], urlDeLaBase: 'http://base', llave: 'k', ahora: AHORA, fetchImpl: fetchVacio as never })
    expect(r.marcadas).toBe(0)
    expect(r.errores[0]).toContain('no se encontró la fila')
    const muchas = Array.from({ length: TOPE_DE_ALERTAS_POR_CORRIDA + 3 }, (_, i) => alerta(`p${i}`))
    const r2 = await marcarAlertasDeTendencias({ clientId: 'c1', alertas: muchas, urlDeLaBase: 'http://base', llave: 'k', ahora: AHORA, fetchImpl: fetchVacio as never })
    expect(r2.errores.at(-1)).toContain(`3 alertas quedaron sin marcar por el tope de ${TOPE_DE_ALERTAS_POR_CORRIDA}`)
  })
  it(`🔴 el tope FRENA de verdad (CC6 a2): ${TOPE_DE_ALERTAS_POR_CORRIDA + 1} alertas con la base sana ⇒ se marcan ${TOPE_DE_ALERTAS_POR_CORRIDA} y la que sobra se dice`, async () => {
    let llamadas = 0
    const fetchSano = async (url: string, init?: RequestInit) => {
      llamadas++
      if (!init?.method) return new Response(JSON.stringify([{ id: `fila-${llamadas}`, metricas: {} }]), { status: 200 })
      return new Response(null, { status: 204 })
    }
    const muchas = Array.from({ length: TOPE_DE_ALERTAS_POR_CORRIDA + 1 }, (_, i) => alerta(`q${i}`))
    const r = await marcarAlertasDeTendencias({ clientId: 'c1', alertas: muchas, urlDeLaBase: 'http://base', llave: 'k', ahora: AHORA, fetchImpl: fetchSano as never })
    expect(r.marcadas).toBe(TOPE_DE_ALERTAS_POR_CORRIDA)
    expect(llamadas).toBe(TOPE_DE_ALERTAS_POR_CORRIDA * 2) // 2 llamadas por marca, ni una más
    expect(r.errores).toEqual([`1 alertas quedaron sin marcar por el tope de ${TOPE_DE_ALERTAS_POR_CORRIDA} por corrida`])
  })
})
