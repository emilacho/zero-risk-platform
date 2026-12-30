/**
 * 22-dic · Sprint 4 · S4-01 · rediseño de #1405 (CC1, acordado con CC4 a las 20:23Z) · el movimiento del sujeto lo dibuja la ANIMACIÓN POR CÓDIGO.
 * AJUSTE de Lenovo (literal): «el lector principal es la animación por código (curvas de movimiento tipo Disney: arranque y frenada suaves, impulso,
 * continuación), no el pedido a Seedance». Los 3 momentos del guion («Sujeto: … · anticipa · arranca · frena») mueven la capa `camara`: retrocede
 * (curva «anticipa»), llega pasándose y se asienta en «frena» (curva «rebota»), y vuelve al final del plano. Si la cámara ya se mueve, gana la cámara.
 * Apagado (`limites.video.pistas_del_plano`), el guion no trae sujeto y el pedido queda igual que siempre. US$ 0: todo puro.
 */
import { describe, expect, it } from 'vitest'
import { animacionesValidas } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import type { FontEntry } from '../../../../packages/carousel-engine/src'
import { htmlDeVideo } from '../../../../packages/carousel-engine/src/video-html'
import { disenoDeAnuncio } from '../composicion'
import { planosParaComponer } from '../orquestador-video'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { traducirGuion } from '../video/guion'
import { animacionesDelSujeto, movimientosDeLaPieza, SEGUNDOS_DEL_REGRESO, VALORES_DE_LAS_RECETAS, type PlanoConMovimiento } from '../video/recetas-de-movimiento'

const R = SEGUNDOS_DEL_REGRESO
const r4 = (n: number) => Math.round(n * 10000) / 10000
const { base, retrocede, llega } = VALORES_DE_LAS_RECETAS.sujeto
const SUJ = { que: 'la mano toma la taza', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 }
const plano = (n: number, desde: number, hasta: number, o: { sujeto?: PlanoConMovimiento['sujeto']; efectos?: string[] } = {}): PlanoConMovimiento =>
  ({ n, desde, hasta, efectos: (o.efectos ?? []).map((id) => ({ id })), ...(o.sujeto ? { sujeto: o.sujeto } : {}) })
const resumen = (m: ReturnType<typeof movimientosDeLaPieza>) => m.animaciones.map((a) => `${a.capa}:${a.propiedad}:${a.desde}-${a.hasta}:${a.de}→${a.a}:${a.curva}`)

describe('S4-01 · rediseño #1405 · el sujeto por código', () => {
  it('🔴 los valores con nombre: nunca bajan de 1 (el fondo es negro), retrocede por debajo de la base y llega por encima', () => {
    expect(VALORES_DE_LAS_RECETAS.sujeto).toEqual({ base: 1.04, retrocede: 1.01, llega: 1.12 })
  })
  it('🔴 un plano con sujeto da sus tramos exactos en segundos de la pieza: sube a la base en el corte, retrocede (anticipa), llega (rebota) y vuelve al final', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 3), plano(2, 3, 7, { sujeto: SUJ })], [])
    expect(resumen(m)).toEqual([
      `camara:escala:3-${r4(3 + R)}:1→${base}:lineal`,
      `camara:escala:3.5-4:${base}→${retrocede}:anticipa`,
      `camara:escala:4-5.5:${retrocede}→${llega}:rebota`,
      `camara:escala:${r4(7 - R)}-7:${llega}→1:lineal`,
    ])
    expect(m.dibujados).toEqual([{ n: 2, id: 'sujeto' }])
    expect(m.avisos).toEqual([])
  })
  it('🔴 la línea de animación conserva todos los tramos tal cual (no se encima nada), también con «anticipa 0» y «frena» al final', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, { sujeto: SUJ }), plano(2, 4, 8, { sujeto: { ...SUJ, anticipa_s: 0, arranca_s: 0.4, frena_s: 4 } })], [])
    expect(m.animaciones).toHaveLength(8)
    expect(m.animaciones[5]).toMatchObject({ desde: r4(4 + R), hasta: 4.4, curva: 'anticipa' })
    expect(animacionesValidas(m.animaciones, new Set(['camara']), 8)).toEqual(m.animaciones)
  })
  it('🔴 «frena» al final exacto del plano se adelanta un cuadro para que quepa el regreso (la cámara nunca queda corrida)', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, { sujeto: { ...SUJ, frena_s: 4 } })], [])
    expect(resumen(m)).toEqual([
      `camara:escala:0-${r4(R)}:1→${base}:lineal`,
      `camara:escala:0.5-1:${base}→${retrocede}:anticipa`,
      `camara:escala:1-${r4(4 - R)}:${retrocede}→${llega}:rebota`,
      `camara:escala:${r4(4 - R)}-4:${llega}→1:lineal`,
    ])
    expect(animacionesValidas(m.animaciones, new Set(['camara']), 4)).toEqual(m.animaciones)
  })
  it('🔴 si la cámara ya se mueve en el plano, gana la cámara: el sujeto no se dibuja y se avisa', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, { sujeto: SUJ, efectos: ['respira'] })], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'respira' }])
    expect(m.animaciones.every((a) => a.curva !== 'anticipa' && a.curva !== 'rebota')).toBe(true)
    expect(m.avisos).toEqual(['plano 1: el movimiento del sujeto no se dibuja: la cámara ya hace «Cámara que respira» en ese plano'])
  })
  it('🔴 una receta de cámara que NO se dibujó no le quita el lugar al sujeto', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, { sujeto: SUJ, efectos: ['palabra_gigante'] })], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'sujeto' }])
    expect(m.avisos).toEqual(['plano 1: «Palabra gigante» no se dibuja: el plano no tiene texto en pantalla'])
  })
  it('🔴 momentos desordenados, fuera del plano o tramos de menos de un cuadro: no se dibuja y se dice por qué', () => {
    expect(animacionesDelSujeto(plano(1, 0, 3))).toEqual({ motivo: 'el plano no trae sujeto' })
    expect(animacionesDelSujeto(plano(1, 0, 3, { sujeto: { ...SUJ, arranca_s: 0.4 } }))).toEqual({ motivo: 'sus momentos no van en orden (anticipa, arranca, frena)' })
    expect(animacionesDelSujeto(plano(1, 0, 2, { sujeto: SUJ }))).toEqual({ motivo: 'sus momentos se salen del plano' })
    expect(animacionesDelSujeto(plano(1, 0, 3, { sujeto: { ...SUJ, anticipa_s: 0.995, arranca_s: 1 } }))).toEqual({ motivo: 'sus tramos son demasiado cortos para verse' })
    expect(animacionesDelSujeto(plano(1, 0, 3, { sujeto: { ...SUJ, frena_s: 1.005 } }))).toEqual({ motivo: 'sus tramos son demasiado cortos para verse' })
    const m = movimientosDeLaPieza([plano(1, 0, 3, { sujeto: { ...SUJ, arranca_s: 0.4 } })], [])
    expect(m).toEqual({ animaciones: [], dibujados: [], avisos: ['plano 1: el movimiento del sujeto no se dibuja: sus momentos no van en orden (anticipa, arranca, frena)'] })
  })
  it('🔴 sin sujeto, la pieza sale idéntica a la de siempre (sin aviso del sujeto)', () => {
    const planos = [plano(1, 0, 3, { efectos: ['respira'] }), plano(2, 3, 6)]
    expect(movimientosDeLaPieza(planos, [])).toEqual(movimientosDeLaPieza(planos.map(({ n, desde, hasta, efectos }) => ({ n, desde, hasta, efectos })), []))
    expect(movimientosDeLaPieza([plano(1, 0, 3)], [])).toEqual({ animaciones: [], dibujados: [], avisos: [] })
  })
})

describe('S4-01 · rediseño #1405 · el camino real: del guion guardado a la composición', () => {
  const diseno = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'Panadería La Espiga' }, 'semilla')
  const entrada = (planos: EntradaDelVideoCompuesto['planos']): EntradaDelVideoCompuesto => ({
    planos, clips: [{ n: 1, cortar_a_s: 3.5 }, { n: 2, cortar_a_s: 4 }], relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4',
    logo: null, firma: 'Panadería La Espiga', diseno, subtitulos: null,
  })
  const HOJA = [
    '## Plano 1 · 0–4 s', 'Se ve: la vitrina', 'Sujeto: el pan cae en la canasta · anticipa 0,5 · arranca 1 · frena 2,5', 'Punto de luz: la ventana · desde la izquierda · el pan',
    '## Plano 2 · 4–8 s', 'Se ve: el mostrador', 'Efecto: Cámara que respira', 'Sujeto: la mano toma el pan · anticipa 0 · arranca 0,5 · frena 2', 'Punto de luz: la lámpara · desde arriba · la mano',
    '## Pie', 'Ven', '## Etiquetas', '#hoy',
  ].join('\n')
  it('🔴 encendido: el sujeto del plano 1 entra como movimiento en los segundos REALES; en el plano 2 gana la cámara y se avisa', () => {
    const g = traducirGuion(HOJA, { pistasDelPlano: true })
    expect(g.planos?.[0].sujeto).toEqual({ que: 'el pan cae en la canasta', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 })
    const a = armarVideoCompuesto(entrada(planosParaComponer(g)))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.animaciones).toEqual([
      { capa: 'camara', propiedad: 'escala', desde: 0, hasta: r4(R), de: 1, a: base, curva: 'lineal' },
      { capa: 'camara', propiedad: 'escala', desde: 0.5, hasta: 1, de: base, a: retrocede, curva: 'anticipa' },
      { capa: 'camara', propiedad: 'escala', desde: 1, hasta: 2.5, de: retrocede, a: llega, curva: 'rebota' },
      { capa: 'camara', propiedad: 'escala', desde: r4(3.5 - R), hasta: 3.5, de: llega, a: 1, curva: 'lineal' },
      { capa: 'camara', propiedad: 'escala', desde: 3.5, hasta: r4(7.5 - R), de: 1, a: 1.045, curva: 'lineal' },
      { capa: 'camara', propiedad: 'escala', desde: r4(7.5 - R), hasta: 7.5, de: 1.045, a: 1, curva: 'lineal' },
    ])
    expect(a.avisos).toContain('plano 2: el movimiento del sujeto no se dibuja: la cámara ya hace «Cámara que respira» en ese plano')
  })
  it('🔴 p04 (CC5 30-dic) · en una pieza de 3 planos donde solo el 2 trae sujeto, la animación cae solo en el plano 2, en sus segundos reales', () => {
    const HOJA3 = [
      '## Plano 1 · 0–4 s', 'Se ve: la vitrina', 'Punto de luz: la ventana · desde la izquierda · el pan',
      '## Plano 2 · 4–8 s', 'Se ve: el mostrador', 'Sujeto: la mano toma el pan · anticipa 0,5 · arranca 1 · frena 2,5', 'Punto de luz: la lámpara · desde arriba · la mano',
      '## Plano 3 · 8–11 s', 'Se ve: la puerta', 'Punto de luz: la calle · desde atrás · la puerta',
      '## Pie', 'Ven', '## Etiquetas', '#hoy',
    ].join('\n')
    // sin preguntas (la mesa ya gastó las suyas), los planos sin «Sujeto:» se avisan y van sin la pista: es el camino real en que solo un plano trae sujeto
    const g = traducirGuion(HOJA3, { pistasDelPlano: true, maxPreguntas: 0 })
    expect(g.planos?.map((p) => 'sujeto' in p)).toEqual([false, true, false])
    expect(g.avisos.some((x) => x.includes('los planos 1, 3 no dicen «Sujeto:»'))).toBe(true)
    const a = armarVideoCompuesto({ ...entrada(planosParaComponer(g)), clips: [{ n: 1, cortar_a_s: 3.5 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 3 }] })
    if (!a.ok) throw new Error(a.motivo)
    // el plano 2 empieza en 3,5 s (el corte del plano 1): sube a la base en el corte, retrocede (anticipa 0,5 → arranca 1), llega (rebota hasta frena 2,5) y vuelve al final
    expect(a.pedido.animaciones).toEqual([
      { capa: 'camara', propiedad: 'escala', desde: 3.5, hasta: r4(3.5 + R), de: 1, a: base, curva: 'lineal' },
      { capa: 'camara', propiedad: 'escala', desde: 4, hasta: 4.5, de: base, a: retrocede, curva: 'anticipa' },
      { capa: 'camara', propiedad: 'escala', desde: 4.5, hasta: 6, de: retrocede, a: llega, curva: 'rebota' },
      { capa: 'camara', propiedad: 'escala', desde: r4(7.5 - R), hasta: 7.5, de: llega, a: 1, curva: 'lineal' },
    ])
    expect(a.pedido.animaciones?.every((x) => x.desde >= 3.5 && x.hasta <= 7.5)).toBe(true)
    expect(a.pedido.animaciones?.find((x) => x.curva === 'anticipa')).toMatchObject({ desde: 4, hasta: 4.5 })
  })
  it('🔴 apagado: el guion no trae sujeto y el pedido es el de siempre (solo la receta de cámara)', () => {
    const off = traducirGuion(HOJA)
    expect(off.planos?.some((p) => 'sujeto' in p)).toBe(false)
    const a = armarVideoCompuesto(entrada(planosParaComponer(off)))
    const sinLineas = armarVideoCompuesto(entrada(planosParaComponer(traducirGuion(HOJA.split('\n').filter((l) => !/^(Sujeto|Punto de luz):/.test(l)).join('\n')))))
    expect(a).toEqual(sinLineas)
  })
})

describe('S4-01 · rediseño #1405 · 🟡 de CC4 (20:32Z): sin franjas negras', () => {
  const FUENTES: FontEntry[] = [{ name: 'Inter', data: new Uint8Array([1, 2, 3]).buffer, weight: 400, style: 'normal' }]
  const diseno = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'marca' }, 'semilla')
  /** corre la línea del documento en una página falsa (como `cc4-s1-linea-de-animacion`) y lee la escala de la cámara en el segundo t */
  function escalaEn(planos: PlanoConMovimiento[], segundos: number) {
    const m = movimientosDeLaPieza(planos, [])
    const html = htmlDeVideo({ ancho: 720, alto: 1280, segundos, video: 'unido.mp4', logo: null, firma: null, diseno, textos: [], cierre: null, animaciones: m.animaciones }, FUENTES)
    const js = /<script>([\s\S]*)<\/script>/.exec(html)
    if (!js) throw new Error('sin línea')
    const estilos: Record<string, Record<string, string>> = { camara: {} }
    const window: { __timelines?: Record<string, { seek: (t?: number) => unknown }> } = {}
    new Function('window', 'document', js[1])(window, { getElementById: (id: string) => (estilos[id] ? { style: estilos[id] } : null) })
    return (t: number) => { window.__timelines!.main.seek(t); const x = /scale\(([-\d.e]+)\)/.exec(estilos.camara.transform ?? ''); if (!x) throw new Error(`sin escala en ${t}`); return Number(x[1]) }
  }
  it('🔴 la escala de la cámara nunca baja de 1 en ningún cuadro (60 fps), con «anticipa 0», «frena» al final y dos planos seguidos', () => {
    for (const planos of [
      [plano(1, 0, 4, { sujeto: SUJ })],
      [plano(1, 0, 4, { sujeto: { ...SUJ, anticipa_s: 0, arranca_s: 0.4, frena_s: 4 } }), plano(2, 4, 8, { sujeto: SUJ })],
    ]) {
      const segundos = planos[planos.length - 1].hasta
      const en = escalaEn(planos, segundos)
      let min = Infinity, max = -Infinity
      for (let f = 0; f <= segundos * 60; f++) { const v = en(f / 60); min = Math.min(min, v); max = Math.max(max, v) }
      expect(min).toBeGreaterThanOrEqual(1)
      expect(max).toBeGreaterThan(llega)
      expect(en(segundos)).toBe(1)
    }
  })
})
