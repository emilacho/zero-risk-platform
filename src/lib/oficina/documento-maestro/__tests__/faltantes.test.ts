/**
 * 21-dic · lo que le faltaba al documento maestro según la investigación (encargo de Lenovo, «sí» de Emilio · US$ 0 · todo simulado, ningún modelo).
 * Fuente: raw/refs/GUIA-LENOVO-primer-paso-de-produccion-para-documento-maestro-2026-12-16.md (AMPLIACIÓN y CORRECCIÓN del 21-dic).
 */
import { describe, it, expect } from 'vitest'
import {
  COLUMNAS_DE_LA_LISTA_DE_PLANOS,
  ETAPAS_POR_CAMINO,
  ETAPA_DE_CADA_PASO,
  MIRADAS_DE_CALIDAD,
  PREGUNTAS_ABIERTAS_PARA_EMILIO,
  SECCIONES_QUE_VE_EMILIO,
  caminoDeLaPieza,
  documentoNuevo,
  type DocumentoMaestro,
} from '../contrato'
import { validarDocumento } from '../validar'
import { entregaDesdeLaFicha, redConEspecificacion, revisionNueva } from '../entrega'
import { CLAVES_DE_POSPRODUCCION } from '../posproduccion'
import { tareaDelDirector } from '../director'

const FICHA = { tipo_de_pieza: 'reel', red: 'instagram', formato: '9:16', duracion_s: 20, idioma: 'es-EC', tope_usd: 6 }

const FILA = (plano: number, referencias: string[]) => ({
  plano, encuadre: 'plano medio', movimiento: 'fijo', accion: 'pasa algo', duracion_s: 4, dialogo_o_sonido: 'ambiente', herramienta: 'D3',
  insumos: [{ que: 'la toma', origen: 'material_del_dueno' as const }], referencias, quien_ejecuta: 'el editor', entrega: 'clip', sigue_a: 'unir', si_falla: 'otra toma', costo_usd_estimado: 0.1,
})

/** un documento completo y válido con todo lo nuevo (pieza generada) */
const completo = (): DocumentoMaestro => ({
  ...documentoNuevo(FICHA),
  secciones: {
    ficha: FICHA,
    tratamiento: {
      objetivo: 'o', publico: 'p', idea: 'i', tono: 't', estilo_visual: 'e', sonido: 's', referencias: [],
      fuentes: [{ que: 'el local', origen: 'material_del_dueno' }],
      casting: [
        { papel: 'el dueño', tipo: 'actor_real', referencia: 'duenio' },
        { papel: 'la mascota', tipo: 'personaje_creado', referencia: 'mascota' },
        { papel: 'el narrador', tipo: 'solo_voz' },
      ],
      vestuario: 'camisa de trabajo',
      direccion_de_arte: { locacion: 'el local', utileria: 'la vajilla', ambientacion: 'mediodía' },
    },
    referencias: {
      elementos: [
        { id: 'duenio', tipo: 'personaje', nombre: 'El dueño', origen: 'material_del_dueno', persona_real: true },
        { id: 'mascota', tipo: 'personaje', nombre: 'La mascota', origen: 'creado', herramienta: 'A3', quien_crea: { quien: 'A3', como: 'kit de personaje' } },
        { id: 'local', tipo: 'lugar', nombre: 'El local', origen: 'material_del_dueno' },
      ],
    },
    storyboard: { cuadros: [{ plano: 1 }, { plano: 2 }], animatic: { duraciones: [{ plano: 1, duracion_s: 4 }, { plano: 2, duracion_s: 4 }], voz: 'voz-fijada.mp3' } },
    lista_de_planos: { filas: [FILA(1, ['local', 'duenio']), FILA(2, ['mascota'])] },
    posproduccion: {
      pasos: ['unir', 'mirada'],
      etapas: ['voz_y_musica', 'animatic', 'generar', 'revision_por_clip', 'reemplazar_cuadros', 'mezcla_final', 'color', 'subtitulos', 'graficos', 'revision_final'],
      revision_por_clip: [
        { plano: 1, fallas: [], decision: 'sin_fallas' },
        { plano: 2, fallas: ['la mascota cambia de color'], decision: 'volver_a_generar', referencia_a_corregir: 'mascota' },
      ],
    },
    riesgos: { items: [] },
    revision_de_calidad: revisionNueva(),
    entrega: { ...entregaDesdeLaFicha(FICHA), donde_queda: 'la carpeta de la pieza' },
  },
})

const validar = (cambio: (d: DocumentoMaestro) => void) => {
  const d = structuredClone(completo())
  cambio(d)
  return validarDocumento(d, { exigirLasDelDirector: true })
}
const hay = (r: { problemas: string[] }, frag: string) => r.problemas.some((p) => p.includes(frag))
const avisa = (r: { avisos: string[] }, frag: string) => r.avisos.some((p) => p.includes(frag))

describe('control · el documento completo es válido', () => {
  it('sin problemas; el único aviso es la pregunta abierta para Emilio', () => {
    const r = validarDocumento(completo(), { exigirLasDelDirector: true })
    expect(r.problemas).toEqual([])
    expect(r.avisos).toEqual(['12 · ¿se declara que es IA? · pregunta abierta para Emilio'])
  })
})

describe('1 · tratamiento · casting, vestuario y dirección de arte', () => {
  it('si faltan, avisa (los documentos de antes siguen válidos)', () => {
    const r = validar((d) => { delete d.secciones.tratamiento!.casting; delete d.secciones.tratamiento!.vestuario; delete d.secciones.tratamiento!.direccion_de_arte })
    expect(r.ok).toBe(true)
    expect(avisa(r, 'no dice el casting')).toBe(true)
    expect(avisa(r, 'no dice el vestuario')).toBe(true)
    expect(avisa(r, 'no dice la dirección de arte')).toBe(true)
  })
  it('un tipo de casting fuera de los tres es problema', () => {
    expect(hay(validar((d) => { (d.secciones.tratamiento!.casting![0] as { tipo: string }).tipo = 'extra' }), 'tipo «extra»')).toBe(true)
  })
  it('un casting sin papel es problema', () => {
    expect(hay(validar((d) => { d.secciones.tratamiento!.casting![2].papel = ' ' }), 'no dice el papel')).toBe(true)
  })
  it('un casting que nombra una referencia que no está en la sección 3 es problema', () => {
    expect(hay(validar((d) => { d.secciones.tratamiento!.casting![1].referencia = 'nadie' }), 'usa la referencia «nadie»')).toBe(true)
  })
  it('un actor real cuya referencia no es persona real se avisa', () => {
    const r = validar((d) => { delete d.secciones.referencias!.elementos[0].persona_real })
    expect(r.ok).toBe(true)
    expect(avisa(r, 'es un actor real')).toBe(true)
  })
  it('vestuario vacío y dirección de arte incompleta son problema', () => {
    expect(hay(validar((d) => { d.secciones.tratamiento!.vestuario = '' }), 'el vestuario está vacío')).toBe(true)
    for (const k of ['locacion', 'utileria', 'ambientacion'] as const)
      expect(hay(validar((d) => { d.secciones.tratamiento!.direccion_de_arte![k] = '' }), `no dice «${k}»`)).toBe(true)
  })
  it('el director recibe la orden de escribir casting, vestuario y dirección de arte', () => {
    const t = tareaDelDirector({ documento: completo(), herramientas: [], fuentes: [] })
    for (const x of ['"casting"', '"vestuario"', '"direccion_de_arte"', 'actor_real, personaje_creado, solo_voz', 'las referencias que usa este plano']) expect(t).toContain(x)
  })
})

describe('5 · la columna «referencias que usa este plano»', () => {
  it('está nombrada en las columnas y apunta al campo que ya se validaba', () => {
    expect(COLUMNAS_DE_LA_LISTA_DE_PLANOS.find((c) => c.clave === 'referencias')?.titulo).toBe('Referencias que usa este plano')
    expect(hay(validar((d) => { d.secciones.lista_de_planos!.filas[0].referencias = ['fantasma'] }), 'usa la referencia «fantasma»')).toBe(true)
  })
})

describe('4 · el animatic (CORRECCIÓN 21-dic)', () => {
  it('la lista de planos toma sus duraciones del animatic: si no coinciden, aviso (no bloquea)', () => {
    const r = validar((d) => { d.secciones.storyboard!.animatic!.duraciones[1].duracion_s = 6 })
    expect(r.ok).toBe(true)
    expect(avisa(r, 'el plano 2 dura 4 s en la lista y 6 s en el animatic')).toBe(true)
  })
  it('un plano del animatic que no está en la lista se avisa; duración imposible o sin voz es problema', () => {
    expect(avisa(validar((d) => { d.secciones.storyboard!.animatic!.duraciones.push({ plano: 7, duracion_s: 2 }) }), 'cronometra el plano 7')).toBe(true)
    expect(hay(validar((d) => { d.secciones.storyboard!.animatic!.duraciones[0].duracion_s = 0 }), 'plano o duración no válidos')).toBe(true)
    expect(hay(validar((d) => { d.secciones.storyboard!.animatic!.voz = '' }), 'con qué voz')).toBe(true)
  })
  it('si el animatic es un punto de aprobación aparte queda como pregunta para Emilio', () => {
    expect(PREGUNTAS_ABIERTAS_PARA_EMILIO.map((q) => q.clave)).toEqual(['se_declara_que_es_ia', 'animatic_aprobacion'])
    expect(SECCIONES_QUE_VE_EMILIO).toContain('storyboard')
  })
})

describe('7 · posproducción · dos caminos y revisión por clip (CORRECCIÓN 21-dic)', () => {
  it('generada: voz primero → animatic → generar → revisión por clip → reemplazar cuadros → acabado → revisión final', () => {
    expect(ETAPAS_POR_CAMINO.generada.map((e) => [e.clave, e.grupo])).toEqual([
      ['voz_y_musica', 1], ['animatic', 2], ['generar', 3], ['revision_por_clip', 4], ['reemplazar_cuadros', 5],
      ['color', 6], ['mezcla_final', 6], ['subtitulos', 6], ['graficos', 6], ['revision_final', 7],
    ])
  })
  it('grabada: música al ritmo → montar → corte bloqueado → acabado → revisión final', () => {
    expect(ETAPAS_POR_CAMINO.grabada.map((e) => [e.clave, e.grupo])).toEqual([
      ['musica_al_ritmo', 1], ['montar', 2], ['corte_bloqueado', 3], ['color', 4], ['mezcla_final', 4], ['subtitulos', 4], ['graficos', 4], ['revision_final', 5],
    ])
  })
  it('el camino sale de la ficha: video_grabado → grabada; lo demás → generada', () => {
    expect(caminoDeLaPieza({ tipo_de_pieza: 'video_grabado' })).toBe('grabada')
    expect(caminoDeLaPieza({ tipo_de_pieza: 'reel' })).toBe('generada')
    expect(caminoDeLaPieza(undefined)).toBe('generada')
  })
  it('cada paso de hoy (las 8 claves de CC5, sin mover) cae en una etapa de cada camino', () => {
    for (const camino of ['generada', 'grabada'] as const)
      for (const c of CLAVES_DE_POSPRODUCCION) expect(ETAPAS_POR_CAMINO[camino].map((e) => e.clave as string)).toContain(ETAPA_DE_CADA_PASO[camino][c])
  })
  it('generada: generar antes del animatic, o el animatic antes de la voz, es problema', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['generar', 'animatic'] }), '«animatic» va fuera de orden')).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['animatic', 'voz_y_musica'] }), '«voz_y_musica» va fuera de orden')).toBe(true)
  })
  it('generada: el acabado antes de reemplazar los cuadros es problema', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['color', 'reemplazar_cuadros'] }), 'fuera de orden')).toBe(true)
  })
  it('grabada: el acabado antes del corte bloqueado es problema; «montar» no existe en una generada', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion = { pasos: [], camino: 'grabada', etapas: ['montar', 'color', 'corte_bloqueado'] } }), '«corte_bloqueado» va fuera de orden')).toBe(true)
    expect(validar((d) => { d.secciones.posproduccion = { pasos: [], camino: 'grabada', etapas: ['musica_al_ritmo', 'montar', 'corte_bloqueado', 'graficos', 'color', 'revision_final'] } }).ok).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['montar'] }), '«montar» no es una etapa de una pieza generada')).toBe(true)
  })
  it('sin camino escrito, una ficha video_grabado valida con el orden de la grabada', () => {
    expect(validar((d) => { d.secciones.ficha!.tipo_de_pieza = 'video_grabado'; d.secciones.posproduccion = { pasos: [], etapas: ['montar', 'corte_bloqueado'] } }).ok).toBe(true)
  })
  it('un camino desconocido es problema', () => {
    expect(hay(validar((d) => { (d.secciones.posproduccion as { camino: string }).camino = 'mixta' }), 'camino «mixta»')).toBe(true)
  })
  it('las cuatro del acabado pueden ir en cualquier orden entre ellas; una etapa repetida es problema', () => {
    expect(validar((d) => { d.secciones.posproduccion!.etapas = ['reemplazar_cuadros', 'graficos', 'subtitulos', 'color', 'mezcla_final'] }).ok).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['generar', 'generar'] }), 'se repite')).toBe(true)
  })
  it('la decisión por clip es reparar, volver a generar o revisión humana (o sin fallas)', () => {
    expect(hay(validar((d) => { (d.secciones.posproduccion!.revision_por_clip![1] as { decision: string }).decision = 'ignorar' }), 'decisión «ignorar»')).toBe(true)
    for (const decision of ['reparar', 'revision_humana'] as const) expect(validar((d) => { d.secciones.posproduccion!.revision_por_clip![1].decision = decision }).ok).toBe(true)
  })
  it('decidir sin decir qué falla, o «sin fallas» con fallas, es problema', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion!.revision_por_clip![1].fallas = [] }), 'sin decir qué falla')).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.revision_por_clip![0].fallas = ['mano rara'] }), '«sin_fallas» y anota fallas')).toBe(true)
  })
  it('un clip de un plano que no existe, o una referencia a corregir que no está en la sección 3, es problema', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion!.revision_por_clip![0].plano = 9 }), 'el plano 9 no está')).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.revision_por_clip![1].referencia_a_corregir = 'otra' }), 'referencia a corregir «otra»')).toBe(true)
  })
  it('una posproducción de antes (solo pasos) sigue válida', () => {
    expect(validar((d) => { d.secciones.posproduccion = { pasos: ['unir'] } }).ok).toBe(true)
  })
})

describe('11 · revisión de calidad', () => {
  it('nace contra el tratamiento, con las tres miradas pendientes', () => {
    expect(revisionNueva()).toEqual({ contra: 'tratamiento', miradas: MIRADAS_DE_CALIDAD.map((m) => ({ mirada: m.clave, resultado: 'pendiente', observaciones: [] })) })
    expect(MIRADAS_DE_CALIDAD.map((m) => m.clave)).toEqual(['creativa', 'datos', 'marca_legal'])
  })
  it('no agrega puntos de aprobación de Emilio', () => {
    expect(SECCIONES_QUE_VE_EMILIO).not.toContain('revision_de_calidad')
    expect(SECCIONES_QUE_VE_EMILIO).not.toContain('entrega')
  })
  it('falta una mirada, se repite o es otra: problema', () => {
    expect(hay(validar((d) => { d.secciones.revision_de_calidad!.miradas.pop() }), 'falta la mirada «marca_legal»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.revision_de_calidad!.miradas[1].mirada = 'creativa' }), 'se repite')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.revision_de_calidad!.miradas[0] as { mirada: string }).mirada = 'gusto' }), '«gusto» no es')).toBe(true)
  })
  it('se mide contra el tratamiento', () => {
    expect(hay(validar((d) => { (d.secciones.revision_de_calidad as { contra: string }).contra = 'guion' }), 'contra el tratamiento')).toBe(true)
  })
  it('«no pasa» o «con observaciones» sin anotar qué es problema; con la nota, válido', () => {
    expect(hay(validar((d) => { d.secciones.revision_de_calidad!.miradas[1].resultado = 'no_pasa' }), 'sin anotar qué')).toBe(true)
    expect(validar((d) => { const m = d.secciones.revision_de_calidad!.miradas[1]; m.resultado = 'no_pasa'; m.observaciones = ['el precio no sale de ninguna fuente'] }).ok).toBe(true)
  })
})

describe('12 · entrega', () => {
  it('desde la ficha: máster + un derivado por red, con la especificación de Reels de la investigación', () => {
    const e = entregaDesdeLaFicha(FICHA)
    expect(e.master.destino).toBe('máster')
    expect(e.derivados).toEqual([
      { destino: 'instagram', formato: 'mp4', codec_video: 'H.264', codec_audio: 'AAC', medida: '1080x1920', relacion: '9:16', fps: 30, zona_segura: { arriba_pct: 14, abajo_pct: 20 }, duracion_s_max: 20, subtitulos: 'quemados' },
    ])
    expect(e.archivos_aparte).toEqual(['subtitulos', 'audio'])
    expect(e.revisado_en_celular).toBe(false)
  })
  it('una red sin especificación conocida NO se inventa: sale sin medida y se avisa', () => {
    expect(redConEspecificacion('tiktok')).toBe(false)
    const r = validar((d) => { d.secciones.entrega = { ...entregaDesdeLaFicha({ ...FICHA, red: 'tiktok' }), donde_queda: 'x' } })
    expect(r.ok).toBe(true)
    expect(avisa(r, '12 · derivado 1: falta la medida')).toBe(true)
    expect(avisa(r, '12 · máster: falta la medida')).toBe(true)
  })
  it('varias redes → un derivado por cada una, sin repetir', () => {
    expect(entregaDesdeLaFicha(FICHA, ['instagram', 'tiktok', 'instagram']).derivados.map((x) => x.destino)).toEqual(['instagram', 'tiktok'])
  })
  it('¿se declara que es IA?: nace vacía; Emilio decide; nada la llena por su cuenta', () => {
    expect(entregaDesdeLaFicha(FICHA).se_declara_que_es_ia).toBeNull()
    expect(validar((d) => { d.secciones.entrega!.se_declara_que_es_ia = true }).avisos).toEqual([])
    expect(hay(validar((d) => { (d.secciones.entrega as { se_declara_que_es_ia: unknown }).se_declara_que_es_ia = 'sí' }), 'no es sí/no ni vacío')).toBe(true)
  })
  it('lo que falta del máster o de un derivado es problema; medida mal escrita, fps o zona segura imposibles también', () => {
    expect(hay(validar((d) => { d.secciones.entrega!.master.codec_video = '' }), '12 · máster: no dice «codec_video»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.entrega!.derivados[0].medida = '1080 por 1920' }), 'no es ancho×alto')).toBe(true)
    expect(hay(validar((d) => { d.secciones.entrega!.derivados[0].fps = 0 }), 'fps no válido')).toBe(true)
    expect(hay(validar((d) => { d.secciones.entrega!.derivados[0].zona_segura = { arriba_pct: 50, abajo_pct: 50 } }), 'zona segura')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.entrega!.derivados[0] as { subtitulos: string }).subtitulos = 'tal vez' }), 'subtítulos «tal vez»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.entrega!.derivados[0].peso_mb_max = -1 }), '«peso_mb_max» no válido')).toBe(true)
  })
  it('sin derivados o sin dónde queda: aviso', () => {
    expect(avisa(validar((d) => { d.secciones.entrega!.derivados = [] }), 'no tiene derivados')).toBe(true)
    expect(avisa(validar((d) => { d.secciones.entrega!.donde_queda = '' }), 'dónde queda')).toBe(true)
  })
})
