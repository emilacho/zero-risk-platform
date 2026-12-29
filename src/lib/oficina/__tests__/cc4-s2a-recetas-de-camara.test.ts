/**
 * 2-dic · «súmale todo» parte 2a · las recetas de CÁMARA de Bang Motion en el catálogo y en la pieza (CC4 · DALE de Emilio 1-dic 08:07Z · US$ 0).
 *  · cinco recetas nuevas del catálogo (con ficha), las únicas que se dibujan;
 *  · el guion las pide en «Efecto:» y la composición las vuelve movimientos de la línea de animación, en los segundos REALES de cada plano;
 *  · una receta de cámara por plano, «empuje motivado» una vez por pieza, la cámara vuelve a su lugar al terminar el plano, «palabra gigante» pide texto;
 *  · lo que no se dibuja se avisa. Sin recetas, el pedido queda igual que siempre. Dos clientes de rubros distintos (panadería, taller).
 */
import { describe, expect, it } from 'vitest'
import { CATALOGO_DE_EFECTOS, DE_BANG_MOTION, DE_HYPERFRAMES, EFECTOS_QUE_SE_DIBUJAN, efectoPorNombre, leerEfecto } from '../video/efectos'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'
import { movimientosDeLaPieza, SEGUNDOS_DEL_REGRESO, textoDelPlano, VALORES_DE_LAS_RECETAS, type PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { disenoDeAnuncio } from '../composicion'
import { traducirGuion } from '../video/guion'
import { planosParaComponer, quitadosPorElDirector } from '../orquestador-video'
import { efectosQueQuedan, type DictamenDelDirector } from '../video/director'
import { animacionesValidas } from '../../../../packages/carousel-engine/src/linea-de-animacion'

const R = SEGUNDOS_DEL_REGRESO
const r4 = (n: number) => Math.round(n * 10000) / 10000
const plano = (n: number, desde: number, hasta: number, ...ids: string[]): PlanoConMovimiento => ({ n, desde, hasta, efectos: ids.map((id) => ({ id })) })
const resumen = (m: ReturnType<typeof movimientosDeLaPieza>) => m.animaciones.map((a) => `${a.capa}:${a.propiedad}:${a.desde}-${a.hasta}:${a.de}→${a.a}:${a.curva}`)

describe('«súmale todo» 2a · las cinco recetas en el catálogo', () => {
  it('🔴 cinco de cámara (y desde 2b, cuatro de texto), de Bang Motion, al final del catálogo, con nombre propio y el del original; son las únicas que se dibujan', () => {
    expect(DE_BANG_MOTION.slice(0, 5).map((r) => [r.id, r.nombre_del_reel])).toEqual([['respira', 'Breathe'], ['empuje_motivado', 'Cam through'], ['abierto_medio_cerrado', 'Shot'], ['camara_que_sigue', 'Cam to'], ['palabra_gigante', 'Giant word']])
    expect(DE_BANG_MOTION.slice(0, 5).every((r) => r.reel === 'motion' && r.necesita === 'encima' && r.dato === null)).toBe(true)
    // 23-dic · S4-18 (1): detrás de Bang Motion van los 4 del registro de HyperFrames
    expect(CATALOGO_DE_EFECTOS.slice(-DE_BANG_MOTION.length - DE_HYPERFRAMES.length, -DE_HYPERFRAMES.length)).toEqual(DE_BANG_MOTION)
    expect(CATALOGO_DE_EFECTOS).toHaveLength(46)
    expect([...EFECTOS_QUE_SE_DIBUJAN]).toEqual(DE_BANG_MOTION.map((r) => r.id))
  })
  it('🔴 el guion las pide por cualquiera de sus nombres', () => {
    expect(['Cámara que respira', 'Breathe', 'cam through', 'Abierto, medio y cerrado', 'Cam to', 'PALABRA GIGANTE'].map((x) => efectoPorNombre(x)?.id)).toEqual(['respira', 'respira', 'empuje_motivado', 'abierto_medio_cerrado', 'camara_que_sigue', 'palabra_gigante'])
    expect(leerEfecto(1, 'Giant word')).toEqual({ efecto: { id: 'palabra_gigante' }, aviso: null })
  })
  it('🔴 cada una con su ficha de la biblioteca; la fuente dice de dónde salió', () => {
    const f = FICHAS_DE_EFECTOS.find((x) => x.id === 'empuje_motivado')!
    expect(f.fuente).toBe('recetas de cámara y de texto de Bang Motion (MIT, reescritas) («Cam through») · catálogo M4c (`video/efectos.ts`)')
    expect(f.pide.duro).toEqual([])
    expect(f.parientes).toEqual(['respira', 'palabra_gigante'])
    expect(FICHAS_DE_EFECTOS.find((x) => x.id === 'billete')!.fuente).toBe('reel 17, portada de diario («Banknote») · catálogo M4c (`video/efectos.ts`)')
    expect(FICHAS_DE_EFECTOS.find((x) => x.id === 'llamada_entrante')!.fuente).toBe('reel 08, índice «In this video» («Incoming call») · catálogo M4c (`video/efectos.ts`)')
  })
})

describe('«súmale todo» 2a · de la receta al movimiento', () => {
  it('🔴 respira: un acercamiento lento a 1,045 en todo el plano y el regreso al terminar', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 4, 'respira')], []))).toEqual([
      `camara:escala:0-${r4(4 - R)}:1→1.045:lineal`, `camara:escala:${r4(4 - R)}-4:1.045→1:lineal`,
    ])
  })
  it('🔴 empuje motivado: entra rápido hasta 1,25 en el primer 40 % y vuelve suave desde el 60 %; termina en su lugar (sin regreso)', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 2, 7, 'empuje_motivado')], []))).toEqual(['camara:escala:2-4:1→1.25:sale', 'camara:escala:5-7:1.25→1:suave'])
  })
  it('🔴 abierto, medio y cerrado: dos cortes secos a un tercio y a dos tercios, y el regreso', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 6, 'abierto_medio_cerrado')], []))).toEqual([
      `camara:escala:2-${r4(2 + R)}:1→1.35:lineal`, `camara:escala:4-${r4(4 + R)}:1.35→1.8:lineal`, `camara:escala:${r4(6 - R)}-6:1.8→1:lineal`,
    ])
  })
  it('🔴 cámara que sigue: se acerca a 1,1 y recorre de +0,04 a −0,04 del ancho (nunca deja ver el borde), y vuelve', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 5, 'camara_que_sigue')], [])
    expect(resumen(m)).toEqual([
      `camara:escala:0-${r4(R)}:1→1.1:lineal`, `camara:mover_x:0-${r4(5 - R)}:0.04→-0.04:suave`,
      `camara:escala:${r4(5 - R)}-5:1.1→1:lineal`, `camara:mover_x:${r4(5 - R)}-5:-0.04→0:lineal`,
    ])
    const v = VALORES_DE_LAS_RECETAS.camara_que_sigue
    expect(v.recorrido).toBeLessThanOrEqual((v.escala - 1) / 2)
  })
  it('🔴 palabra gigante: el texto del plano entra a 4× y baja a su tamaño en 0,7 s mientras la cámara se aleja de 1,25; sin texto no va y se avisa', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4), plano(2, 4, 8, 'palabra_gigante')], [{ desde: 0.5, hasta: 3.5 }, { desde: 4.5, hasta: 8 }])
    expect(resumen(m)).toEqual(['texto-2:escala:4.5-5.2:4→1:sale', 'camara:escala:4.5-5.2:1.25→1:sale'])
    const sin = movimientosDeLaPieza([plano(3, 0, 4, 'palabra_gigante')], [])
    expect(sin.animaciones).toEqual([])
    expect(sin.avisos).toEqual(['plano 3: «Palabra gigante» no se dibuja: el plano no tiene texto en pantalla'])
  })
  it('🔴 🟡 de CC5 (m7) · palabra gigante con un texto que solo roza el plano (menos de un cuadro): no se dibuja (sería un destello) y se avisa', () => {
    const roza = movimientosDeLaPieza([plano(2, 4, 8, 'palabra_gigante')], [{ desde: 0, hasta: 4.01 }])
    expect(roza.animaciones).toEqual([])
    expect(roza.dibujados).toEqual([])
    expect(roza.avisos).toEqual(['plano 2: «Palabra gigante» no se dibuja: el texto del plano dura demasiado poco'])
  })
  it('🔴 el texto del plano es la capa que más tiempo comparte con él', () => {
    expect(textoDelPlano({ desde: 4, hasta: 8 }, [{ desde: 0, hasta: 4.5 }, { desde: 4.5, hasta: 8 }])).toEqual({ capa: 'texto-2', desde: 4.5, hasta: 8, texto: '' })
    expect(textoDelPlano({ desde: 4, hasta: 8 }, [{ desde: 0, hasta: 4 }])).toBeNull()
  })
  it('🔴 una receta de cámara por plano (la primera); «empuje motivado» una vez por pieza; lo demás se avisa', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, 'respira', 'camara_que_sigue'), plano(2, 4, 8, 'empuje_motivado'), plano(3, 8, 12, 'empuje_motivado')], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'respira' }, { n: 2, id: 'empuje_motivado' }])
    expect(m.avisos).toEqual([
      'plano 1: «Cámara que sigue» no se dibuja: la cámara ya hace «Cámara que respira» en ese plano (va una sola)',
      'plano 3: «Empuje motivado» no se dibuja: va una vez por pieza y ya salió antes',
    ])
  })
  it('🔴 una receta que no se pudo dibujar no le quita el lugar a la siguiente del mismo plano', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, 'palabra_gigante', 'respira')], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'respira' }])
  })
  it('🔴 los efectos de los reels (todavía sin dibujo), los desconocidos y los planos sin segundos no mueven nada; desde M4 (21-dic) lo que no se dibuja se avisa', () => {
    expect(movimientosDeLaPieza([plano(1, 0, 4, 'billete', 'corte_de_navaja', 'inventado'), plano(2, 4, 4, 'respira'), plano(3, 6, 5, 'respira')], [])).toEqual({
      animaciones: [],
      avisos: [
        'plano 1: «Billete» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
        'plano 1: «Corte de navaja» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
        'plano 1: el efecto «inventado» no está en el catálogo: no sale en el video',
      ],
      dibujados: [],
    })
  })
  it('🔴 todo lo que sale pasa la validación de la línea tal cual (nada se encima ni se descarta)', () => {
    const planos = [plano(1, 0, 3, 'respira'), plano(2, 3, 6, 'empuje_motivado'), plano(3, 6, 9, 'abierto_medio_cerrado'), plano(4, 9, 12, 'camara_que_sigue'), plano(5, 12, 15, 'palabra_gigante')]
    const m = movimientosDeLaPieza(planos, [{ desde: 12, hasta: 15 }])
    const capas = new Set(['camara', 'texto-1'])
    expect(animacionesValidas(m.animaciones, capas, 15)).toHaveLength(m.animaciones.length)
    expect(m.dibujados.map((d) => d.id)).toEqual(['respira', 'empuje_motivado', 'abierto_medio_cerrado', 'camara_que_sigue', 'palabra_gigante'])
  })
})

describe.each([['panadería', 'Panadería La Espiga'], ['taller', 'Taller El Pistón']])('«súmale todo» 2a · la composición · %s', (_r, marca) => {
  const diseno = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: marca }, 'semilla')
  const entrada = (planos: EntradaDelVideoCompuesto['planos'], o: Partial<EntradaDelVideoCompuesto> = {}): EntradaDelVideoCompuesto => ({
    planos, clips: [{ n: 1, cortar_a_s: 3.5 }, { n: 2, cortar_a_s: 4 }], relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4',
    logo: null, firma: marca, diseno, subtitulos: null, ...o,
  })
  it('🔴 el camino real: la línea «Efecto:» del guion guardado llega como movimiento, en los segundos REALES de los cortes', () => {
    const g = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: la vitrina', 'Texto en pantalla: HOY', 'Efecto: Giant word', '## Plano 2 · 4–8 s', 'Se ve: el mostrador', 'Efecto: Cámara que respira', '## Pie', 'Ven', '## Etiquetas', '#hoy'].join('\n'))
    const a = armarVideoCompuesto(entrada(planosParaComponer(g)))
    if (!a.ok) throw new Error(a.motivo)
    // el plano 1 se cortó a 3,5 s (no 4): el regreso y el respiro del plano 2 van en los cortes reales
    expect(a.pedido.animaciones).toEqual([
      { capa: 'texto-1', propiedad: 'escala', desde: 0, hasta: 0.7, de: 4, a: 1, curva: 'sale' },
      { capa: 'camara', propiedad: 'escala', desde: 0, hasta: 0.7, de: 1.25, a: 1, curva: 'sale' },
      { capa: 'camara', propiedad: 'escala', desde: 3.5, hasta: r4(7.5 - R), de: 1, a: 1.045, curva: 'lineal' },
      { capa: 'camara', propiedad: 'escala', desde: r4(7.5 - R), hasta: 7.5, de: 1.045, a: 1, curva: 'lineal' },
    ])
  })
  it('🔴 sin recetas el pedido queda igual que siempre (sin el campo); los avisos de lo que no se dibuja llegan a la pieza', () => {
    const sin = armarVideoCompuesto(entrada([{ n: 1, texto_en_pantalla: 'Hoy' }, { n: 2 }]))
    const conReel = armarVideoCompuesto(entrada([{ n: 1, texto_en_pantalla: 'Hoy', efectos: [{ id: 'corte_de_navaja' }] }, { n: 2 }]))
    if (!sin.ok || !conReel.ok) throw new Error('no armó')
    expect('animaciones' in sin.pedido).toBe(false)
    // M4 (21-dic): el pedido es el mismo (nada se dibuja), pero el efecto sin dibujo ya no se pierde en silencio
    expect(conReel.pedido).toEqual(sin.pedido)
    expect(conReel.avisos).toEqual([...sin.avisos, 'plano 1: «Corte de navaja» está en el catálogo pero todavía no tiene dibujo: no sale en el video'])
    const aviso = armarVideoCompuesto(entrada([{ n: 1 }, { n: 2, efectos: [{ id: 'palabra_gigante' }] }]))
    if (!aviso.ok) throw new Error(aviso.motivo)
    expect(aviso.avisos).toContain('plano 2: «Palabra gigante» no se dibuja: el plano no tiene texto en pantalla')
  })
  it('🔴 «Rearmar» (M11a) también lleva los movimientos del guion', () => {
    const a = armarVideoCompuesto(entrada([{ n: 1, efectos: [{ id: 'respira' }] }, { n: 2 }], { editado: { textos: [{ desde: 0, hasta: 3, texto: 'Hoy' }], cierre: null } }))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.animaciones?.map((x) => [x.desde, x.hasta])).toEqual([[0, r4(3.5 - R)], [r4(3.5 - R), 3.5]])
  })
})

describe('«súmale todo» 2a · lo que quita el director (M14, CC1) no se dibuja', () => {
  const g = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: la vitrina', 'Efecto: Cámara que respira', '## Plano 2 · 4–8 s', 'Se ve: el mostrador', 'Efecto: Empuje motivado; Cámara que sigue', '## Pie', 'Ven', '## Etiquetas', '#hoy'].join('\n'))
  const propuestos = [{ plano: 1, id: 'respira', ficha_de_uso: '' }, { plano: 2, id: 'empuje_motivado', ficha_de_uso: '' }, { plano: 2, id: 'camara_que_sigue', ficha_de_uso: '' }]
  const dictamen = (quitar: DictamenDelDirector['quitar_efecto']): DictamenDelDirector => ({ por_plano: [], rehacer: [], quitar_efecto: quitar, sin_veredicto: [], para_la_ficha: '', observaciones: '' })
  it('🔴 el director quita «empuje motivado» del plano 2 con motivo: ese plano compone con lo que queda; el plano 1 no se toca', () => {
    const director = { efectos: efectosQueQuedan(propuestos, [], dictamen([{ plano: 2, id: 'empuje_motivado', motivo: 'el centro del plano está vacío' }])) }
    expect(planosParaComponer(g, director).map((p) => [p.n, p.efectos?.map((e) => e.id)])).toEqual([[1, ['respira']], [2, ['camara_que_sigue']]])
  })
  it('🔴 quitar un efecto de un plano no lo quita del otro plano que lo pidió', () => {
    const g2 = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: a', 'Efecto: Cámara que respira', '## Plano 2 · 4–8 s', 'Se ve: b', 'Efecto: Cámara que respira', '## Pie', 'Ven', '## Etiquetas', '#a'].join(String.fromCharCode(10)))
    const director = { efectos: { quedan: [], quitados: [{ plano: 1, id: 'respira', por: 'director', motivo: 'm' }] } }
    expect(planosParaComponer(g2, director).map((p) => [p.n, p.efectos?.map((e) => e.id) ?? []])).toEqual([[1, []], [2, ['respira']]])
  })
  it('🔴 lo quitado por la regla exacta del código también sale; si se quita todo, el plano queda sin el campo', () => {
    const director = { efectos: efectosQueQuedan(propuestos, [{ plano: 1, id: 'respira', regla: 'r', motivo: 'm' }], dictamen([])) }
    expect(planosParaComponer(g, director)[0]).not.toHaveProperty('efectos')
  })
  it('🔴 sin director (o sin efectos en su dictamen), todo lo del guion; basura en el dictamen no quita nada', () => {
    const todo = [[1, ['respira']], [2, ['empuje_motivado', 'camara_que_sigue']]]
    for (const d of [undefined, null, {}, { efectos: {} }, { efectos: { quitados: 'x' } }, { efectos: { quitados: [null, { plano: '2', id: 'empuje_motivado' }, { plano: 2 }] } }])
      expect(planosParaComponer(g, d).map((p) => [p.n, p.efectos?.map((e) => e.id)]), JSON.stringify(d)).toEqual(todo)
    expect([...quitadosPorElDirector({ efectos: { quitados: [{ plano: 2, id: 'x', por: 'director', motivo: 'm' }] } })]).toEqual(['2 x'])
  })
})
