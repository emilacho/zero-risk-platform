/**
 * 22-dic · Sprint IMPLEMENTAR · M10 (b) · LA SERIE POR ETAPAS con imagen guía y encuadre/luz fijos (Emilio 21:30Z; reel 27).
 *  · la hoja escribe «## Serie por etapas» (imagen guía, encuadre, luz) y cada plano de la serie «Etapa: k de N · lo que cambia»;
 *  · la serie se usa COMPLETA o no se usa: lo que falta vuelve a la mesa (con preguntas) o queda como aviso;
 *  · la imagen guía (foto propia o generada UNA vez, antes de las imágenes clave) va de referencia en cada etapa; en final se reusa la del borrador aprobado;
 *  · el encuadre y la luz van palabra por palabra en cada imagen clave y cada clip de la serie.
 * Solo con `limites.video.serie_por_etapas` en `true` exacto: apagado, todo como hoy. Montaje: el de M1 (mesa en memoria, brazo falso). US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { pedidosPorPlano, type PedidoDePlano } from '../video/planos'
import { MAX_FOTOS_POR_IMAGEN } from '@/lib/imagen-sobre-foto'
import { pedidosDeImagenClave, PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, PASO_REVISAR_IMAGENES_CLAVE, type PlanoDeLaHoja } from '../video/imagen-clave'
import { faltasDeLaSerie, idDeLaGuia, leerEtapa, leerSerie, lineaDeLaEtapa, promptDeLaGuia, QUE_ES_LA_GUIA, seriePorEtapasEncendida, type SerieDeEtapas } from '../video/serie'
import { convencionDelGuion, SERIE_POR_ETAPAS, VOZ_DEL_GANCHO, type ParametrosDelVideo } from '../mesa/pedidos'
import { parametrosDelVideo } from '../video/propuestas'
import type { Paso, Plantilla } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { ARTEFACTO_PEDIDO_BORRADOR, pasoDelBorradorDeVideo } from '../video/borradores'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
const SERIE: SerieDeEtapas = { guia: { generar: 'the finished wooden table, drawn as a pencil outline' }, encuadre: 'cámara fija a la altura de la mesa, de frente', luz: 'luz de ventana de la mañana, desde la izquierda' }
const SECCION = ['## Serie por etapas', `Imagen guía: generar: ${SERIE.guia.generar}`, `Encuadre: ${SERIE.encuadre}`, `Luz: ${SERIE.luz}`]
const PLANOS = (etapas: string[] = ['1 de 3 · las patas sueltas en el piso', '2 de 3 · el marco armado', '3 de 3 · la mesa terminada con el pan encima']) => [
  '## Plano 1 · 0–3 s', 'Rol: gancho', 'Se ve: las patas de madera sueltas sobre el piso', ...(etapas[0] ? [`Etapa: ${etapas[0]}`] : []),
  '## Plano 2 · 3–6 s', 'Rol: desarrollo', 'Se ve: el marco de la mesa armado', ...(etapas[1] ? [`Etapa: ${etapas[1]}`] : []),
  '## Plano 3 · 6–9 s', 'Rol: llamado', 'Se ve: la mesa terminada con el pan encima', ...(etapas[2] ? [`Etapa: ${etapas[2]}`] : []),
]
const HOJA = (o: { seccion?: string[]; etapas?: string[] } = {}) => [...(o.seccion ?? SECCION), ...PLANOS(o.etapas), '## Audio', 'golpes de martillo suaves'].join(SALTO)

describe('M10 (b) · la serie y la etapa se leen', () => {
  it('🔴 «## Serie por etapas»: imagen guía (foto o generar), encuadre y luz; viñetas y negrita admitidas', () => {
    expect(leerSerie(SECCION.slice(1))).toEqual(SERIE)
    expect(leerSerie(['- **Imagen guía:** foto:mesa01', '- Encuadre: fijo', '- **Luz**: cálida'])).toEqual({ guia: { foto_id: 'mesa01' }, encuadre: 'fijo', luz: 'cálida' })
    expect(leerSerie(['Imagen guía: algo sin forma'])).toEqual({ guia: {}, encuadre: '', luz: '' })
  })
  it('🔴 «Etapa: k de N · lo que cambia» (también «k/N»); sin etapa: null; mal escrita: ilegible', () => {
    expect(leerEtapa(['Se ve: x', 'Etapa: 2 de 4 · el techo'])).toEqual({ n: 2, de: 4, cambia: 'el techo' })
    expect(leerEtapa(['- **Etapa:** 3/4: las ventanas'])).toEqual({ n: 3, de: 4, cambia: 'las ventanas' })
    expect(leerEtapa(['Etapa: 1 de 2'])).toEqual({ n: 1, de: 2, cambia: '' })
    expect(leerEtapa(['Se ve: x'])).toBeNull()
    expect(leerEtapa(['Etapa: la segunda'])).toBe('ilegible')
  })
  it('🔴 el interruptor vale solo con `true` exacto en `limites.video`', () => {
    expect(seriePorEtapasEncendida({ video: { serie_por_etapas: true } })).toBe(true)
    for (const v of ['true', 1, {}, null, false]) expect(seriePorEtapasEncendida({ video: { serie_por_etapas: v } }), String(v)).toBe(false)
    expect(seriePorEtapasEncendida({ serie_por_etapas: true })).toBe(false)
    expect(seriePorEtapasEncendida(null)).toBe(false)
  })
})

describe('M10 (b) · lo que le falta a una serie (se usa completa o no se usa)', () => {
  const p = (n: number, e?: [number, number, string]) => ({ n, ...(e ? { etapa: { n: e[0], de: e[1], cambia: e[2] } } : {}) })
  const BIEN = [p(1, [1, 3, 'a']), p(2, [2, 3, 'b']), p(3, [3, 3, 'c'])]
  it('🔴 completa: nada; sin serie ni etapas: nada', () => {
    expect(faltasDeLaSerie(BIEN, SERIE)).toEqual([])
    expect(faltasDeLaSerie([p(1), p(2)], null)).toEqual([])
  })
  it('🔴 etapas sin la sección, y la sección sin etapas', () => {
    expect(faltasDeLaSerie(BIEN, null)).toEqual(['los planos 1, 2, 3 dicen «Etapa» y falta la sección «## Serie por etapas» con su imagen guía, su encuadre y su luz'])
    expect(faltasDeLaSerie([p(1), p(2)], SERIE)).toContain('la serie no tiene planos: escribe «Etapa: k de N · lo que cambia» en cada plano de la serie')
  })
  it('🔴 sin imagen guía, sin encuadre o sin luz', () => {
    expect(faltasDeLaSerie(BIEN, { ...SERIE, guia: {} })).toEqual(['la serie no tiene «Imagen guía:» (foto:<id> o generar: <el resultado terminado>)'])
    expect(faltasDeLaSerie(BIEN, { ...SERIE, encuadre: '' })).toEqual(['la serie no dice su «Encuadre:» (el mismo en todas las etapas)'])
    expect(faltasDeLaSerie(BIEN, { ...SERIE, luz: '' })).toEqual(['la serie no dice su «Luz:» (la misma en todas las etapas)'])
  })
  it('🔴 las etapas: al menos 2, el mismo total, tantas como planos, 1..N en orden, seguidas y con lo que cambia', () => {
    expect(faltasDeLaSerie([p(1, [1, 1, 'a'])], SERIE)).toContain('una serie por etapas necesita al menos 2 etapas')
    expect(faltasDeLaSerie([p(1, [1, 3, 'a']), p(2, [2, 4, 'b']), p(3, [3, 3, 'c'])], SERIE)).toContain('los planos de la serie no dicen el mismo total de etapas («k de N»)')
    expect(faltasDeLaSerie([p(1, [1, 4, 'a']), p(2, [2, 4, 'b']), p(3, [3, 4, 'c'])], SERIE)).toContain('la serie dice 4 etapas y la escriben 3 planos')
    expect(faltasDeLaSerie([p(1, [2, 3, 'a']), p(2, [1, 3, 'b']), p(3, [3, 3, 'c'])], SERIE)).toContain('las etapas van 1, 2, 3… en el orden de los planos, sin repetir ni saltar')
    expect(faltasDeLaSerie([p(1, [1, 2, 'a']), p(2), p(3, [2, 2, 'c'])], SERIE)).toContain('los planos de la serie van seguidos (un plano fuera de la serie los corta)')
    expect(faltasDeLaSerie([p(1, [1, 2, 'a']), p(2, [2, 2, ''])], SERIE)).toEqual(['el plano 2 no dice qué cambia en su etapa'])
    expect(faltasDeLaSerie([p(1, [1, 2, 'a']), p(2)], SERIE, [2])[0]).toBe('el plano 2 no dice su etapa como «Etapa: k de N · lo que cambia»')
  })
})

describe('M10 (b) · la hoja (traducirGuion)', () => {
  it('🔴 encendido y completa: la serie y la etapa de cada plano', () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    expect(g.ok).toBe(true)
    expect(g.serie).toEqual(SERIE)
    expect(g.planos.map((x) => x.etapa)).toEqual([{ n: 1, de: 3, cambia: 'las patas sueltas en el piso' }, { n: 2, de: 3, cambia: 'el marco armado' }, { n: 3, de: 3, cambia: 'la mesa terminada con el pan encima' }])
  })
  it('🔴 apagado (o «parece» encendido): la hoja con serie se lee IGUAL que sin ella (ni serie ni etapas)', () => {
    const sin = traducirGuion(HOJA({ seccion: [], etapas: ['', '', ''] }))
    for (const o of [{}, { seriePorEtapas: false }, { seriePorEtapas: 'true' as unknown as boolean }]) expect(traducirGuion(HOJA(), o)).toEqual(sin)
  })
  it('🔴 incompleta con preguntas: vuelve a la mesa con lo que falta', () => {
    const g = traducirGuion(HOJA({ seccion: SECCION.filter((l) => !l.startsWith('Luz')) }), { seriePorEtapas: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('La serie por etapas de la hoja está incompleta: la serie no dice su «Luz:»')
  })
  it('🔴 incompleta sin preguntas: aviso, y la serie NO se aplica (sin serie ni etapas)', () => {
    const g = traducirGuion(HOJA({ etapas: ['1 de 3 · a', '', '3 de 3 · c'] }), { seriePorEtapas: true, preguntasHechas: 1 })
    expect(g.ok).toBe(true)
    expect(g.serie).toBeUndefined()
    expect(g.planos.some((x) => x.etapa)).toBe(false)
    expect(g.avisos).toContainEqual(expect.stringMatching(/^serie por etapas: .*; la serie no se aplica$/))
  })
})

describe('M10 (b) · la convención de la hoja', () => {
  const v = (on: unknown, propuestas = 1) => parametrosDelVideo({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), propuestas, serie_por_etapas: on } } } as Plantilla)
  it('🔴 encendida: la hoja ofrece la sección (una y varias propuestas); apagada o floja, no', () => {
    expect(v(true).serie_por_etapas).toBe(true)
    for (const n of [1, 3]) expect(convencionDelGuion(v(true, n))).toContain(SERIE_POR_ETAPAS.join(SALTO))
    for (const x of [false, 'true', 1]) {
      expect(v(x).serie_por_etapas, String(x)).toBeUndefined()
      expect(convencionDelGuion(v(x) as ParametrosDelVideo)).not.toContain('## Serie por etapas')
    }
  })
})

describe('M10 (b) · la imagen clave de cada etapa', () => {
  const g = traducirGuion(HOJA(), { seriePorEtapas: true })
  const planos = g.planos as PlanoDeLaHoja[]
  const GUIA = { id: idDeLaGuia(null), url: 'https://img.test/guia.png' }
  const base = { planos, aptas: [], proporcion: '9:16' }
  it('🔴 sin foto: la guía es la base y la etapa dice qué cambia, con el encuadre y la luz palabra por palabra', () => {
    const { pedidos } = pedidosDeImagenClave({ ...base, serie: g.serie, guia_de_la_serie: GUIA })
    for (const [i, q] of pedidos.entries()) {
      expect(q.foto).toEqual(GUIA)
      expect(q.prompt).toContain(`Reference image: Image 1 is ${QUE_ES_LA_GUIA}.`)
      expect(q.prompt).toContain(lineaDeLaEtapa(planos[i].etapa!, SERIE))
    }
  })
  it('🔴 con foto propia: la guía va DETRÁS de la foto, con su papel', () => {
    const conFoto = planos.map((p) => (p.n === 3 ? { ...p, foto_id: FOTOS[0].id, producto: false } : p))
    const FOTO = { id: FOTOS[0].id, url: FOTOS[0].url! }
    const q = pedidosDeImagenClave({ ...base, planos: conFoto, aptas: [FOTO], propias: [FOTO], serie: g.serie, guia_de_la_serie: GUIA }).pedidos.find((x) => x.n === 3)!
    expect(q.foto?.id).toBe(FOTOS[0].id)
    expect(q.otras_fotos?.map((f) => f.id)).toContain(GUIA.id)
    expect(q.prompt).toContain(`Image ${q.otras_fotos!.length + 1} is ${QUE_ES_LA_GUIA}.`)
  })
  it('🔴 sin guía (no se pudo), la etapa va igual solo con el texto; sin serie, todo como hoy', () => {
    const sinGuia = pedidosDeImagenClave({ ...base, serie: g.serie, guia_de_la_serie: null }).pedidos
    expect(sinGuia.every((q) => q.foto === null && q.prompt.includes('Same framing in every stage'))).toBe(true)
    const hoy = pedidosDeImagenClave(base).pedidos
    expect(pedidosDeImagenClave({ ...base, guia_de_la_serie: GUIA }).pedidos).toEqual(hoy)
    expect(hoy.some((q) => q.prompt.includes('Stage'))).toBe(false)
  })
})

describe('M10 (b) · el clip de cada etapa', () => {
  const g = traducirGuion(HOJA(), { seriePorEtapas: true })
  const pedir = (on?: boolean) => pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' } as never, fotos: [], clave: 'k', ...(on ? { serie_por_etapas: true } : {}) })
  it('🔴 encendido: cada clip lleva la línea de su etapa; apagado: como hoy', () => {
    const on = pedir(true), off = pedir()
    if (!on.ok || !off.ok) throw new Error('los planos no forman pedido')
    on.pedidos.forEach((q, i) => expect(q.prompt).toContain(lineaDeLaEtapa(g.planos[i].etapa!, SERIE)))
    expect(off.pedidos.some((q) => q.prompt.includes('Stage'))).toBe(false)
  })
})

describe('M10 (b) · por la puerta y la mesa reales (propuestas → imagen guía → imágenes clave → borradores)', () => {
  const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PASO_APROBAR: Paso = {
    clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
    vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
  }
  const plantilla = (on: unknown): Plantilla => {
    const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
    const i = sin.findIndex((p) => p.clave === 'mesa')
    return {
      ...VIDEO_MESA,
      pasos: [...sin.slice(0, i + 1), PASO_IC, pasoDelBorradorDeVideo(10), PASO_APROBAR, ...sin.slice(i + 1)],
      limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 2, ...(on !== undefined ? { serie_por_etapas: on } : {}) } },
    }
  }
  const PROPUESTA = (n: number, nombre: string, conSerie: boolean) => [
    `# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 9 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve armarse la mesa',
    ...(conSerie ? HOJA().split(SALTO) : HOJA({ seccion: [], etapas: ['', '', ''] }).split(SALTO)),
    '## Pie', `Pie de ${nombre}.`, '## Etiquetas', '#mesa',
  ].join(SALTO)
  const correr = async (on: unknown) => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: plantilla(on) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const responder = (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la mesa se arma.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: las patas sueltas.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1, 'La mesa se arma', true), PROPUESTA(2, 'La mesa puesta', false), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO) }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a, responder, 120)
    return { e: M.encargos.get(id)!.estado_del_motor, M }
  }
  type IC = { propuestas?: Array<{ id: string; planos: Array<{ n: number; prompt: string; foto_referencia_id: string | null }> }>; guias_de_serie?: Array<{ propuesta: string; url: string }> }
  const ic = (e: Awaited<ReturnType<typeof correr>>['e']) => e.artefactos[PASO_IMAGENES_CLAVE]?.datos as IC
  const borrador = (e: Awaited<ReturnType<typeof correr>>['e']) => (e.artefactos[ARTEFACTO_PEDIDO_BORRADOR]?.datos as { planos: Array<PedidoDePlano & { propuesta?: string }> }).planos
  it('🔴 encendido: la guía se dibuja UNA vez (solo para la propuesta con serie) y va en cada etapa; los clips llevan la etapa', async () => {
    const { e, M } = await correr(true)
    const guiaPedida = M.llamadas.imagenCalidades.filter((x) => String(x.prompt).startsWith(SERIE.guia.generar!))
    expect(guiaPedida).toHaveLength(1)
    expect(guiaPedida[0].prompt).toBe(promptDeLaGuia(SERIE))
    expect(ic(e).guias_de_serie?.map((x) => x.propuesta)).toEqual(['P1'])
    const p1 = ic(e).propuestas!.find((x) => x.id === 'P1')!
    expect(p1.planos).toHaveLength(3)
    for (const q of p1.planos) expect(q.prompt).toContain('Same framing in every stage (keep it identical): cámara fija a la altura de la mesa, de frente.')
    expect(p1.planos.every((q) => q.foto_referencia_id === idDeLaGuia('P1'))).toBe(true)
    const p2 = ic(e).propuestas!.find((x) => x.id === 'P2')!
    expect(p2.planos.some((q) => q.prompt.includes('Stage'))).toBe(false)
    const clips = borrador(e)
    expect(clips.filter((x) => x.propuesta === 'P1').every((x) => x.prompt.includes('Same light in every stage (keep it identical): luz de ventana de la mañana, desde la izquierda.'))).toBe(true)
    expect(clips.filter((x) => x.propuesta === 'P2').some((x) => x.prompt.includes('Stage'))).toBe(false)
  })
  it('🔴 apagado (sin dato o «true» en texto): ni guía ni etapas, igual que hoy', async () => {
    for (const on of [undefined, 'true']) {
      const { e, M } = await correr(on)
      expect(M.llamadas.imagenCalidades.some((x) => String(x.prompt).startsWith(SERIE.guia.generar!)), String(on)).toBe(false)
      expect(ic(e).guias_de_serie).toBeUndefined()
      expect((ic(e).propuestas ?? []).flatMap((x) => x.planos).some((q) => q.prompt.includes('Stage'))).toBe(false)
      expect(borrador(e).some((x) => x.prompt.includes('Stage'))).toBe(false)
    }
  })
})

describe('M10 (b) · sabotajes vivos de la 1.ª tanda (m26 m34 m36–m40 m42 m20 m22)', () => {
  it('🔴 la sección también se llama solo «## Serie» (m40)', () => {
    expect(traducirGuion(HOJA({ seccion: ['## Serie', ...SECCION.slice(1)] }), { seriePorEtapas: true }).serie).toEqual(SERIE)
  })
  it('🔴 un plano con la etapa mal escrita vuelve a la mesa con la pregunta que lo nombra (g3 de CC6)', () => {
    const g = traducirGuion(HOJA({ etapas: ['1 de 3 · a', 'dos de tres · b', '3 de 3 · c'] }), { seriePorEtapas: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('el plano 2 no dice su etapa como «Etapa: k de N · lo que cambia»')
  })
  it('🔴 una sección que solo nombra la serie en medio del título NO es la serie (s2 de CC6 y CC7)', () => {
    for (const t of ['## Notas de la serie', '## Estilo de la serie']) {
      const g = traducirGuion(HOJA({ seccion: [t, 'Encuadre: otro'], etapas: ['', '', ''] }), { seriePorEtapas: true })
      expect(g.ok, t).toBe(true)
      expect(g.serie, t).toBeUndefined()
      expect(g.avisos.some((a) => a.startsWith('serie por etapas')), t).toBe(false)
    }
  })
  it('🔴 «Iluminación:» se lee como la luz de la serie (s4 de CC7)', () => {
    expect(leerSerie(['Iluminación: cálida de tarde']).luz).toBe('cálida de tarde')
  })
  it('🔴 el pedido de la imagen guía dice el encuadre y la luz de toda la serie (m38)', () => {
    expect(promptDeLaGuia(SERIE)).toBe('the finished wooden table, drawn as a pencil outline. This is the guide image of a series of stages of the same subject: the finished result. Framing: cámara fija a la altura de la mesa, de frente. Light: luz de ventana de la mañana, desde la izquierda. No text, no letters.')
  })
  it('🔴 si la guía ES la foto del plano, no se repite como otra referencia (m42)', () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    const FOTO = { id: FOTOS[0].id, url: FOTOS[0].url! }
    const planos = (g.planos as PlanoDeLaHoja[]).map((p) => (p.n === 3 ? { ...p, foto_id: FOTOS[0].id, producto: false } : p))
    const q = pedidosDeImagenClave({ planos, aptas: [FOTO], propias: [FOTO], proporcion: '9:16', serie: g.serie, guia_de_la_serie: FOTO }).pedidos.find((x) => x.n === 3)!
    expect(q.foto?.id).toBe(FOTO.id)
    expect((q.otras_fotos ?? []).some((f) => f.id === FOTO.id)).toBe(false)
    expect(q.prompt).not.toContain(QUE_ES_LA_GUIA)
  })
  it('🔴 la mesa de UNA pieza también traduce con la serie: la hoja incompleta vuelve con la pregunta (m34)', async () => {
    const turnos = async (on: boolean): Promise<string[]> => {
      const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...(on ? { serie_por_etapas: true } : {}) } } }
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
      M.P.mesa = crearMesaEnMemoria(TRAS_2012)
      M.P.video = b.v
      const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
      const id = String(a.cuerpo.encargo_id)
      const vistos: string[] = []
      const hoja = [...HOJA({ seccion: SECCION.filter((l) => !l.startsWith('Luz')) }).split(SALTO), '## Pie', 'Pie.', '## Etiquetas', '#mesa'].join(SALTO)
      await jugar(M, id, a, (t: Turno) => {
        vistos.push(JSON.stringify(t))
        if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la mesa.' }
        if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: las patas.' : `Aporte de ${t.agente}.` }
        if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [hoja, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO) }
        return { texto: `Respuesta de ${t.agente}.` }
      }, 120)
      return vistos
    }
    const falta = 'La serie por etapas de la hoja está incompleta'
    expect((await turnos(true)).some((t) => t.includes(falta))).toBe(true)
    expect((await turnos(false)).some((t) => t.includes(falta))).toBe(false)
  })
  it('🔴 el paso «pedido» de la sala (clips plano por plano) lleva la etapa solo encendido (m26)', async () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    const pl = (on: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, ...(on ? { serie_por_etapas: true } : {}) } } })
    const BRIEF = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: BRIEF.id, familia: 'video_mesa', dry_run: false, estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief: BRIEF, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: g },
      },
      gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
    } }
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
    const clips = async (on: boolean) => {
      const r = await ejecutarCodigoV({} as never, structuredClone(enc) as never, pl(on), paso)
      expect(r.fallido).toBeUndefined()
      return (r.res.artefacto as { planos?: PedidoDePlano[] }).planos ?? []
    }
    const on = await clips(true), off = await clips(false)
    expect(on).toHaveLength(3)
    on.forEach((q, i) => expect(q.prompt).toContain(lineaDeLaEtapa(g.planos[i].etapa!, SERIE)))
    expect(off).toHaveLength(3)
    expect(off.some((q) => q.prompt.includes('Stage'))).toBe(false)
  })
})

describe('M10 (b) · en final se reusa la guía del borrador aprobado (sin gastar otra)', () => {
  const correrFinal = async (o: { on?: boolean; guia?: SerieDeEtapas['guia']; previa?: boolean; tope?: number } = {}) => {
    const serie = { ...SERIE, ...(o.guia ? { guia: o.guia } : {}) }
    const g = traducirGuion(HOJA({ seccion: ['## Serie por etapas', o.guia?.foto_id ? `Imagen guía: foto:${o.guia.foto_id}` : `Imagen guía: generar: ${serie.guia.generar}`, `Encuadre: ${SERIE.encuadre}`, `Luz: ${SERIE.luz}`] }), { seriePorEtapas: true })
    const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), ...(o.on === false ? {} : { serie_por_etapas: true }) } } }
    const PASO_FINAL: Paso = { ...VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL, ...(o.tope !== undefined ? { tope_usd: o.tope } : {}) }
    const M = crearMemoria({ plantilla: pl })
    const enc = { id: 'enc1', client_id: CLIENTE, brief_id: 'F1-S1-ig-r1', familia: 'video_mesa', dry_run: false, tope_usd: 50, estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief: { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: g },
        aprobacion_propuestas: { version: 1, datos: { propuesta_id: 'P1' } },
        [PASO_IMAGENES_CLAVE]: { version: 1, datos: { fase: 'borrador', planos: [], propuestas: [], hay_imagenes: false, ...(o.previa === false ? {} : { guias_de_serie: [{ propuesta: 'P1', url: 'https://img.test/la-del-borrador.png', costo_usd: 0.04 }] }) } },
      },
      gasto_usd: 0, pasos_ejecutados: 5, fichas: [],
    } }
    const r = await ejecutarCodigoV(M.P, enc as never, pl, PASO_FINAL)
    return { r, M, art: r.res.artefacto as { fase: string; guias_de_serie?: Array<{ propuesta: string | null; url: string }>; planos: Array<{ n: number; prompt: string }> } }
  }
  it('🔴 sin la del borrador, la guía se dibuja una vez y queda guardada (m22)', async () => {
    const { M, art } = await correrFinal({ previa: false })
    expect(M.llamadas.imagenCalidades.filter((x) => String(x.prompt) === promptDeLaGuia(SERIE))).toHaveLength(1)
    expect(art.guias_de_serie).toEqual([expect.objectContaining({ propuesta: null })])
    expect(M.llamadas.imagenFotos.slice(1)).toEqual([idDeLaGuia(null), idDeLaGuia(null), idDeLaGuia(null)])
  })
  it('🔴 con «foto:» la guía es esa foto propia, sin dibujar nada (m36)', async () => {
    const { M, art } = await correrFinal({ guia: { foto_id: FOTOS[0].id }, previa: false })
    expect(M.llamadas.imagen).toBe(3)
    expect(M.llamadas.imagenFotos).toEqual([FOTOS[0].id, FOTOS[0].id, FOTOS[0].id])
    expect(art.guias_de_serie).toBeUndefined()
  })
  // 30-dic · pedido de CC7 (o4): la «foto:» de la guía que NO está entre las fotos propias no se pierde en silencio: queda la ficha con el id
  it('🔴 o4 · «foto:» con una foto que no es propia: ficha `guia-de-la-serie-sin-foto` con su id, sin dibujar guía y la serie va solo con el texto', async () => {
    const { r, M, art } = await correrFinal({ guia: { foto_id: 'no-es-propia' }, previa: false })
    const fichas = (r.res.fichas ?? []) as Array<{ id?: string; que?: string }>
    const f = fichas.find((x) => String(x.id ?? '').endsWith('-guia-de-la-serie-sin-foto'))
    expect(f, JSON.stringify(fichas)).toBeDefined()
    expect(f?.que).toContain('«no-es-propia»')
    expect(M.llamadas.imagenCalidades.some((x) => String(x.prompt) === promptDeLaGuia(SERIE))).toBe(false)
    expect(M.llamadas.imagenFotos).toEqual([null, null, null])
    expect(art.guias_de_serie).toBeUndefined()
  })
  it('🔴 sin tope para la guía: ficha, y la serie va solo con el texto (m37)', async () => {
    const { r, M } = await correrFinal({ previa: false, tope: 0 })
    expect(M.llamadas.imagenCalidades.some((x) => String(x.prompt) === promptDeLaGuia(SERIE))).toBe(false)
    expect(JSON.stringify(r.res)).toContain('quedó sin imagen guía')
  })
  it('🔴 apagado, una hoja que ya trae la serie se pide como hoy: ni guía ni etapa (m20)', async () => {
    const { M, art } = await correrFinal({ on: false })
    expect(M.llamadas.imagenFotos.every((x) => x === null)).toBe(true)
    expect(art.planos.some((q) => q.prompt.includes('Stage'))).toBe(false)
  })

  it('🔴 la imagen clave final usa la guía de P1 que vio el dueño; no se pide otra', async () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), serie_por_etapas: true } } }
    const PASO_FINAL: Paso = { ...VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
    const M = crearMemoria({ plantilla: pl })
    const enc = { id: 'enc1', client_id: CLIENTE, brief_id: 'F1-S1-ig-r1', familia: 'video_mesa', dry_run: false, tope_usd: 50, estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief: { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: g },
        aprobacion_propuestas: { version: 1, datos: { propuesta_id: 'P1' } },
        [PASO_IMAGENES_CLAVE]: { version: 1, datos: { fase: 'borrador', planos: [], propuestas: [], hay_imagenes: false, guias_de_serie: [{ propuesta: 'P1', url: 'https://img.test/la-del-borrador.png', costo_usd: 0.04 }] } },
      },
      gasto_usd: 0, pasos_ejecutados: 5, fichas: [],
    } }
    const r = await ejecutarCodigoV(M.P, enc as never, pl, PASO_FINAL)
    const art = r.res.artefacto as { fase: string; planos: Array<{ n: number; foto_referencia_id: string | null }> }
    expect(art.fase).toBe('final')
    expect(M.llamadas.imagenCalidades.some((x) => String(x.prompt).startsWith(SERIE.guia.generar!))).toBe(false)
    expect(M.llamadas.imagen).toBe(3)
    expect(M.llamadas.imagenFotos).toEqual([idDeLaGuia(null), idDeLaGuia(null), idDeLaGuia(null)])
  })
})

describe('M10 (b) · lo que dejó vivo CC5 (i02, o05)', () => {
  it('🔴 i02 · la guía NUNCA pasa el máximo de fotos del generador: con el tope lleno no entra; con un lugar libre, sí', () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    const GUIA = { id: idDeLaGuia(null), url: 'https://img.test/guia.png' }
    const fotos = Array.from({ length: MAX_FOTOS_POR_IMAGEN }, (_, k) => ({ id: `foto-${k + 1}`, url: `https://fotos.test/${k + 1}.jpg` }))
    const conFotos = (cuantas: number) => (g.planos as PlanoDeLaHoja[]).map((p) => (p.n === 3 ? { ...p, foto_id: fotos[0].id, producto: false, fotos_extra: fotos.slice(1, cuantas).map((f) => f.id) } : p))
    const plano3 = (cuantas: number) => pedidosDeImagenClave({ planos: conFotos(cuantas), aptas: [fotos[0]], propias: fotos, proporcion: '9:16', serie: g.serie, guia_de_la_serie: GUIA }).pedidos.find((x) => x.n === 3)!
    // lleno: la base y 15 más = 16; la guía no entra y no se nombra
    const lleno = plano3(MAX_FOTOS_POR_IMAGEN)
    expect(1 + lleno.otras_fotos!.length).toBe(MAX_FOTOS_POR_IMAGEN)
    expect(lleno.otras_fotos!.map((f) => f.id)).not.toContain(GUIA.id)
    expect(lleno.prompt).not.toContain(QUE_ES_LA_GUIA)
    // un lugar libre (15): la guía entra la última, justo en el tope
    const casi = plano3(MAX_FOTOS_POR_IMAGEN - 1)
    expect(1 + casi.otras_fotos!.length).toBe(MAX_FOTOS_POR_IMAGEN)
    expect(casi.otras_fotos!.at(-1)?.id).toBe(GUIA.id)
    expect(casi.prompt).toContain(`Image ${MAX_FOTOS_POR_IMAGEN} is ${QUE_ES_LA_GUIA}.`)
  })
  it('🔴 o05 · si el generador falla al dibujar la guía: queda la ficha que lo dice, la serie va solo con su texto y el paso no se cae', async () => {
    const g = traducirGuion(HOJA(), { seriePorEtapas: true })
    const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), serie_por_etapas: true } } }
    const PASO_FINAL: Paso = { ...VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
    const M = crearMemoria({ plantilla: pl })
    // la primera llamada al generador es la guía (va ANTES de las imágenes clave): esa falla, las demás salen
    M.imagenFalla = (n) => n === 1
    const enc = { id: 'enc1', client_id: CLIENTE, brief_id: 'F1-S1-ig-r1', familia: 'video_mesa', dry_run: false, tope_usd: 50, estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief: { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: g },
        aprobacion_propuestas: { version: 1, datos: { propuesta_id: 'P1' } },
        [PASO_IMAGENES_CLAVE]: { version: 1, datos: { fase: 'borrador', planos: [], propuestas: [], hay_imagenes: false } },
      },
      gasto_usd: 0, pasos_ejecutados: 5, fichas: [],
    } }
    const r = await ejecutarCodigoV(M.P, enc as never, pl, PASO_FINAL)
    expect(String(M.llamadas.imagenCalidades[0].prompt)).toBe(promptDeLaGuia(SERIE))
    expect(JSON.stringify(r.res)).toContain('el generador no devolvió la imagen guía de la serie: proveedor caído')
    expect(r.fallido).toBeUndefined()
    // las 3 etapas se piden igual, sin guía de referencia y con la etapa en el texto
    expect(M.llamadas.imagenFotos.slice(1)).toEqual([null, null, null])
    const art = r.res.artefacto as { guias_de_serie?: unknown[]; planos: Array<{ prompt: string }> }
    expect(art.guias_de_serie).toBeUndefined()
    expect(art.planos.every((q) => q.prompt.includes('Same framing in every stage'))).toBe(true)
  })
})
