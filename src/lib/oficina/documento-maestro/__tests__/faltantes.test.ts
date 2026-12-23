/**
 * 21-dic · lo que le faltaba al documento maestro según la investigación (encargo de Lenovo, «sí» de Emilio · US$ 0 · todo simulado, ningún modelo).
 * Fuente: raw/refs/GUIA-LENOVO-primer-paso-de-produccion-para-documento-maestro-2026-12-16.md (AMPLIACIÓN y CORRECCIÓN del 21-dic).
 * v2 (21-dic · SPRINT IMPLEMENTAR · CC1 a): las 15 secciones acordadas con Emilio (raw/refs/DOCUMENTO-MAESTRO-ESTRUCTURA-ACORDADA-2026-12-21-LENOVO.md)
 * y sus decisiones del paso 3 (raw/refs/DOCUMENTO-MAESTRO-PASO3-HUECOS-2026-12-21-LENOVO.md).
 * 23-dic (orden de Emilio 07:07 y 07:23 local · raw/tasks/2026-12-23-ORDEN-EMILIO-a-CC1-documento-maestro-3-correcciones.md): de 15 a 13 secciones
 * (sale Costo, sale Riesgos, los faltantes pasan al Inventario, sale «escalar») y la 9 declara el camino según el tipo de pieza.
 */
import { describe, it, expect } from 'vitest'
import {
  APRUEBA_EMILIO_DESPUES_DE,
  COLUMNAS_DE_LA_LISTA_DE_PLANOS,
  DECISIONES_DE_EMILIO,
  DECISIONES_DEL_CLIP,
  DONDE_CAE_CADA_PASO,
  ETAPAS_POR_CAMINO,
  MIRADAS_DE_CALIDAD,
  SECCIONES_DEL_DIRECTOR,
  SECCIONES_DEL_DOCUMENTO,
  SECCIONES_QUE_VE_EMILIO,
  DE_LA_ENTREGA_VE_EMILIO_EN_LA_PROPUESTA,
  caminoDeLaPieza,
  documentoNuevo,
  planosConClipReal,
  produccionDeLaPieza,
  PRODUCCION_POR_CAMINO,
  numeroDe,
  type DocumentoMaestro,
  type FichaDelEncargo,
} from '../contrato'
import { validarDocumento } from '../validar'
import { FORMATOS_DE_ENTREGA, FORMATO_POR_OMISION, entregaDesdeLaFicha, redConEspecificacion, revisionNueva } from '../entrega'
import { CLAVES_DE_POSPRODUCCION } from '../posproduccion'
import { leerRespuestaDelDirector, tareaDelDirector, turnoQueToca } from '../director'
import { abrirLaSala } from '../sala'

const FICHA: FichaDelEncargo = { tipo_de_pieza: 'reel', grabada_o_generada: 'generada', red: 'instagram', formato: '9:16', duracion_s: 20, idioma: 'es-EC', tope_usd: 6 }

const FILA = (plano: number, referencias: string[]) => ({
  plano, encuadre: 'plano medio', movimiento: 'fijo', accion: 'pasa algo', duracion_s: 4, dialogo_o_sonido: 'ambiente', herramienta: 'D3',
  insumos: [{ que: 'la toma', origen: 'material_del_dueno' as const }], referencias, quien_ejecuta: 'el editor', entrega: 'clip', sigue_a: 'unir', si_falla: 'otra toma', costo_usd_estimado: 0.1,
})

/** un documento completo y válido con todo lo nuevo (pieza generada) */
const completo = (): DocumentoMaestro => ({
  ...documentoNuevo(FICHA),
  secciones: {
    ficha: FICHA,
    inventario: {
      materiales: [
        { id: 'foto-local', tipo: 'foto', descripcion: 'la fachada del local', fuente: 'cerebro: foto 12' },
        { id: 'logo', tipo: 'logo', descripcion: 'el logo', fuente: 'manual' },
      ],
      faltantes: [{ que: 'una foto del plato del día', origen: 'falta_material', a_quien_se_pide: 'el dueño', plano: 1 }],
    },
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
    storyboard: { cuadros: [{ plano: 1 }, { plano: 2 }] },
    voz_y_musica: {
      locucion: { voz: 'la voz de marca', servicio: 'voz_fija', de_marca: true, texto: 'hola, pasa' },
      musica: { nombre: 'tema propio', origen: 'creado', licencia: 'propia', al_ritmo: false },
    },
    animatic: { duraciones: [{ plano: 1, duracion_s: 4 }, { plano: 2, duracion_s: 4 }], voz: 'voz-fijada.mp3' },
    lista_de_planos: { filas: [FILA(1, ['local', 'duenio']), FILA(2, ['mascota'])] },
    produccion: {
      filas: [{ plano: 1, estado: 'hecha' }, { plano: 2, estado: 'hecha' }],
      revision_por_clip: [
        { plano: 1, intento: 1, fallas: [], decision: 'pasa' },
        { plano: 2, intento: 1, fallas: ['la mascota cambia de color'], decision: 'volver_a_generar', referencia_a_corregir: 'mascota' },
      ],
    },
    posproduccion: { pasos: ['unir', 'mirada'], etapas: ['reemplazar_cuadros', 'mezcla_final', 'color', 'subtitulos', 'graficos'] },
    revision_de_calidad: revisionNueva(),
    entrega: { ...entregaDesdeLaFicha(FICHA), donde_queda: 'la carpeta de la pieza' },
  },
})

const validar = (cambio: (d: DocumentoMaestro) => void) => {
  const d = structuredClone(completo())
  cambio(d)
  return validarDocumento(d, { exigirLasDelDirector: true })
}
const CAMINOS_EXCEPTO = (c: 'generada' | 'grabada' | 'mixta') => (['generada', 'grabada', 'mixta'] as const).filter((x) => x !== c)
const hay = (r: { problemas: string[] }, frag: string) => r.problemas.some((p) => p.includes(frag))
const avisa = (r: { avisos: string[] }, frag: string) => r.avisos.some((p) => p.includes(frag))

describe('control · el documento completo es válido', () => {
  it('sin problemas ni avisos', () => {
    const r = validarDocumento(completo(), { exigirLasDelDirector: true })
    expect(r.problemas).toEqual([])
    expect(r.avisos).toEqual([])
  })
})

describe('23-dic · las 13 secciones de la orden de Emilio, en su orden', () => {
  it('0 a 12, con los títulos de la orden (la 9 dice generar o armar según el tipo de pieza)', () => {
    expect(SECCIONES_DEL_DOCUMENTO.map((s) => [s.numero, s.clave])).toEqual([
      [0, 'ficha'], [1, 'inventario'], [2, 'tratamiento'], [3, 'guion'], [4, 'referencias'], [5, 'storyboard'], [6, 'voz_y_musica'], [7, 'animatic'],
      [8, 'lista_de_planos'], [9, 'produccion'], [10, 'posproduccion'], [11, 'revision_de_calidad'], [12, 'entrega'],
    ])
    expect(numeroDe('lista_de_planos')).toBe(8)
    expect(SECCIONES_DEL_DOCUMENTO.find((x) => x.numero === 9)?.titulo).toBe('Producción: generar o armar según el tipo de pieza')
    for (const fuera of ['costo', 'riesgos']) expect(SECCIONES_DEL_DOCUMENTO.map((x) => x.clave as string)).not.toContain(fuera)
  })
  it('preproducción 0–8 → Emilio aprueba → producción 9 → posproducción 10–12', () => {
    expect(SECCIONES_DEL_DOCUMENTO.map((s) => s.etapa)).toEqual([...Array(9).fill('preproduccion'), 'produccion', 'posproduccion', 'posproduccion', 'posproduccion'])
    expect(APRUEBA_EMILIO_DESPUES_DE).toBe('lista_de_planos')
  })
  it('Emilio ve toda la preproducción (1–8); el animatic va dentro (una sola parada); el costo va en la tarjeta, no en el documento', () => {
    expect(SECCIONES_QUE_VE_EMILIO).toEqual(['inventario', 'tratamiento', 'guion', 'referencias', 'storyboard', 'voz_y_musica', 'animatic', 'lista_de_planos'])
    expect(DECISIONES_DE_EMILIO.find((d) => d.clave === 'animatic_dentro_de_las_propuestas')?.cita).toContain('una sola parada')
    for (const k of ['sin_costo_en_el_documento', 'faltantes_en_el_inventario', 'sin_escalar']) expect(DECISIONES_DE_EMILIO.find((d) => d.clave === k)?.cita, k).toContain('Emilio 23-dic')
  })
  it('el director escribe la 2, la 4 y la 8 (y los faltantes, dentro de la 1)', () => {
    expect(SECCIONES_DEL_DIRECTOR.map(numeroDe)).toEqual([2, 4, 8])
  })
  it('un documento v1 ya no vale', () => {
    expect(hay(validarDocumento({ ...completo(), version: 'documento_maestro.v1' }), 'se espera «documento_maestro.v2»')).toBe(true)
  })
})

describe('0 · ficha · grabada, generada o mixta (esencial)', () => {
  it('si falta o es otra cosa, problema', () => {
    expect(hay(validar((d) => { delete d.secciones.ficha!.grabada_o_generada }), 'grabada, generada, mixta (es esencial)')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.ficha as { grabada_o_generada: string }).grabada_o_generada = 'animada' }), 'es esencial')).toBe(true)
  })
  it('las zonas libres de texto, si vienen, tienen que ser posibles', () => {
    expect(validar((d) => { d.secciones.ficha!.zonas_libres_de_texto = { arriba_pct: 14, abajo_pct: 20 } }).ok).toBe(true)
    expect(hay(validar((d) => { d.secciones.ficha!.zonas_libres_de_texto = { arriba_pct: 60, abajo_pct: 40 } }), 'zonas libres de texto')).toBe(true)
  })
})

describe('1 · inventario del material del cliente', () => {
  it('un inventario vacío es válido (lo que no está no se inventa)', () => {
    expect(validar((d) => { d.secciones.inventario = { materiales: [] } }).ok).toBe(true)
  })
  it('23-dic · «qué hay y qué falta (y a quién se pide)»: cada faltante dice qué, de qué tipo y a quién; plano y reemplazo, si vienen, válidos', () => {
    expect(validar((d) => { d.secciones.inventario!.faltantes = [] }).ok).toBe(true)
    expect(validar((d) => { Object.assign(d.secciones.inventario!.faltantes![0], { reemplazo: 'la foto de la fachada' }) }).ok).toBe(true)
    expect(hay(validar((d) => { d.secciones.inventario!.faltantes![0].a_quien_se_pide = '' }), '1 · faltante 1: no dice a quién se pide')).toBe(true)
    expect(hay(validar((d) => { d.secciones.inventario!.faltantes![0].que = ' ' }), '1 · faltante 1: no dice qué falta')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.inventario!.faltantes![0] as { origen: string }).origen = 'herramienta_sin_camino' }), '1 · faltante 1: origen «herramienta_sin_camino»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.inventario!.faltantes![0].plano = 1.5 }), '1 · faltante 1: el plano')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.inventario as { faltantes: unknown }).faltantes = {} }), '1 · los faltantes no son una lista')).toBe(true)
  })
  it('«voces con permiso»: una voz sin permiso escrito es problema', () => {
    expect(hay(validar((d) => { d.secciones.inventario!.materiales.push({ id: 'v', tipo: 'voz', descripcion: 'la voz del dueño', fuente: 'audio subido' }) }), 'es una voz y no tiene permiso escrito')).toBe(true)
    expect(validar((d) => { d.secciones.inventario!.materiales.push({ id: 'v', tipo: 'voz', descripcion: 'la voz del dueño', fuente: 'audio subido', con_permiso: true }) }).ok).toBe(true)
  })
  it('«clips descritos y transcritos»: sin descripción es problema; sin transcripción, aviso', () => {
    const r = validar((d) => { d.secciones.inventario!.materiales.push({ id: 'c', tipo: 'clip', descripcion: 'el dueño cocina', fuente: 'cerebro' }) })
    expect(r.ok).toBe(true)
    expect(avisa(r, 'no trae su transcripción')).toBe(true)
    expect(hay(validar((d) => { d.secciones.inventario!.materiales.push({ id: 'c', tipo: 'clip', descripcion: '', fuente: 'cerebro', transcripcion: '' }) }), 'no dice qué es')).toBe(true)
  })
  it('id repetido, tipo desconocido o sin fuente: problema', () => {
    expect(hay(validar((d) => { d.secciones.inventario!.materiales[1].id = 'foto-local' }), 'se repite')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.inventario!.materiales[0] as { tipo: string }).tipo = 'meme' }), 'tipo «meme»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.inventario!.materiales[0].fuente = '' }), 'no dice de dónde sale')).toBe(true)
  })
  it('una pieza grabada o mixta sin clips del cliente es problema; con un clip, válida', () => {
    for (const modo of ['grabada', 'mixta'] as const)
      expect(hay(validar((d) => { d.secciones.ficha!.grabada_o_generada = modo }), `la pieza es ${modo} y el inventario no tiene clips`)).toBe(true)
    expect(validar((d) => {
      d.secciones.ficha!.grabada_o_generada = 'mixta'
      d.secciones.inventario!.materiales.push({ id: 'c', tipo: 'clip', descripcion: 'el dueño cocina', fuente: 'cerebro', transcripcion: '' })
      d.secciones.animatic!.clips_reales = [1]
    }).ok).toBe(true)
  })
})

describe('2 · tratamiento · casting, vestuario y dirección de arte', () => {
  it('si faltan, avisa (los documentos de antes siguen válidos)', () => {
    const r = validar((d) => { delete d.secciones.tratamiento!.casting; delete d.secciones.tratamiento!.vestuario; delete d.secciones.tratamiento!.direccion_de_arte })
    expect(r.ok).toBe(true)
    expect(avisa(r, '2 · el tratamiento no dice el casting')).toBe(true)
    expect(avisa(r, 'no dice el vestuario')).toBe(true)
    expect(avisa(r, 'no dice la dirección de arte')).toBe(true)
  })
  it('un tipo de casting fuera de los tres es problema', () => {
    expect(hay(validar((d) => { (d.secciones.tratamiento!.casting![0] as { tipo: string }).tipo = 'extra' }), 'tipo «extra»')).toBe(true)
  })
  it('un casting sin papel es problema', () => {
    expect(hay(validar((d) => { d.secciones.tratamiento!.casting![2].papel = ' ' }), 'no dice el papel')).toBe(true)
  })
  it('un casting que nombra una referencia que no está en la sección 4 es problema', () => {
    expect(hay(validar((d) => { d.secciones.tratamiento!.casting![1].referencia = 'nadie' }), 'usa la referencia «nadie», que no está en la sección 4')).toBe(true)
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
})

describe('6 · voz y música (con licencia)', () => {
  it('la pieza puede ir sin voz o sin música (null)', () => {
    expect(validar((d) => { d.secciones.voz_y_musica = { locucion: null, musica: null } }).ok).toBe(true)
  })
  it('música sin licencia es problema', () => {
    expect(hay(validar((d) => { d.secciones.voz_y_musica!.musica!.licencia = '' }), 'no dice su licencia')).toBe(true)
  })
  it('voz clonada sin consentimiento escrito es problema; con él, válida', () => {
    expect(hay(validar((d) => { d.secciones.voz_y_musica!.locucion!.clonada = true }), 'consentimiento escrito')).toBe(true)
    expect(validar((d) => { Object.assign(d.secciones.voz_y_musica!.locucion!, { clonada: true, consentimiento_escrito: 'permiso-firmado.pdf' }) }).ok).toBe(true)
  })
  it('«si no hay voz adecuada: sale con la más parecida + aviso» (23-dic: el aviso queda para quien aprueba; ya no hay Riesgos)', () => {
    const r = validar((d) => { d.secciones.voz_y_musica!.locucion!.la_mas_parecida = true })
    expect(r.ok).toBe(true)
    expect(r.avisos).toEqual(['6 · no había una voz adecuada y sale la más parecida'])
  })
  it('los dos servicios se mantienen («voz» y «voz-fija»); otro es problema', () => {
    expect(validar((d) => { d.secciones.voz_y_musica!.locucion!.servicio = 'voz' }).ok).toBe(true)
    expect(hay(validar((d) => { (d.secciones.voz_y_musica!.locucion as { servicio: string }).servicio = 'clonador' }), 'servicio de voz «clonador»')).toBe(true)
  })
  it('una locución sin texto o sin decir si es la voz de marca es problema', () => {
    expect(hay(validar((d) => { d.secciones.voz_y_musica!.locucion!.texto = '' }), 'no trae el texto')).toBe(true)
    expect(hay(validar((d) => { delete (d.secciones.voz_y_musica!.locucion as { de_marca?: boolean }).de_marca }), 'si es la voz de marca')).toBe(true)
  })
})

describe('7 · animatic (sección propia)', () => {
  it('la lista de planos toma sus tiempos del animatic: si no coinciden, aviso (no bloquea)', () => {
    const r = validar((d) => { d.secciones.animatic!.duraciones[1].duracion_s = 6 })
    expect(r.ok).toBe(true)
    expect(avisa(r, '7 · el plano 2 dura 4 s en la lista y 6 s en el animatic')).toBe(true)
  })
  it('un plano del animatic que no está en la lista se avisa; duración imposible o sin voz es problema', () => {
    expect(avisa(validar((d) => { d.secciones.animatic!.duraciones.push({ plano: 7, duracion_s: 2 }) }), 'cronometra el plano 7')).toBe(true)
    expect(hay(validar((d) => { d.secciones.animatic!.duraciones[0].duracion_s = 0 }), 'plano o duración no válidos')).toBe(true)
    expect(hay(validar((d) => { d.secciones.animatic!.voz = '' }), 'con qué voz')).toBe(true)
  })
  it('si la música se corta al ritmo, el animatic trae sus golpes (si no, aviso)', () => {
    expect(avisa(validar((d) => { d.secciones.voz_y_musica!.musica!.al_ritmo = true }), 'no trae sus golpes')).toBe(true)
    expect(validar((d) => { d.secciones.voz_y_musica!.musica!.al_ritmo = true; d.secciones.animatic!.golpes_s = [0, 1.5, 3] }).avisos).toEqual([])
    expect(hay(validar((d) => { d.secciones.animatic!.golpes_s = [-1] }), 'golpes de la música')).toBe(true)
  })
  it('«en pieza grabada: primer montaje con los clips reales»', () => {
    const grabada = (d: DocumentoMaestro) => {
      d.secciones.ficha!.grabada_o_generada = 'grabada'
      d.secciones.inventario!.materiales.push({ id: 'c', tipo: 'clip', descripcion: 'el dueño cocina', fuente: 'cerebro', transcripcion: '' })
      d.secciones.posproduccion = { pasos: [] }
    }
    expect(hay(validar(grabada), 'no es el primer montaje con los clips reales')).toBe(true)
    expect(validar((d) => { grabada(d); d.secciones.animatic!.clips_reales = [1, 2] }).ok).toBe(true)
  })
})

describe('pieza mixta (Lenovo 22:05Z): «animatic con clips reales donde hay y la imagen del storyboard donde no; solo se generan los planos sin material»', () => {
  const mixta = (d: DocumentoMaestro, reales?: number[]) => {
    d.secciones.ficha!.grabada_o_generada = 'mixta'
    d.secciones.inventario!.materiales.push({ id: 'c', tipo: 'clip', descripcion: 'el dueño cocina', fuente: 'cerebro', transcripcion: '' })
    d.secciones.posproduccion = { pasos: [] }
    if (reales) d.secciones.animatic!.clips_reales = reales
  }
  it('el animatic dice qué planos llevan clip real; si no, problema', () => {
    expect(hay(validar((d) => mixta(d)), 'la pieza es mixta y el animatic no dice qué planos llevan clip real')).toBe(true)
    expect(validar((d) => mixta(d, [1]))).toMatchObject({ ok: true, avisos: [] })
  })
  it('un plano sin clip real tiene que tener su cuadro del storyboard (aviso)', () => {
    expect(avisa(validar((d) => { mixta(d, [1]); d.secciones.storyboard = { cuadros: [{ plano: 1 }] } }), 'el plano 2 no tiene clip real ni cuadro en el storyboard')).toBe(true)
  })
  it('si todos los planos tienen clip real, es grabada (aviso)', () => {
    expect(avisa(validar((d) => mixta(d, [1, 2])), 'todos los planos tienen clip real: es grabada')).toBe(true)
  })
  it('la sala solo pide los planos sin material; en la generada no se salta ninguno', () => {
    const d = structuredClone(completo())
    expect(abrirLaSala(d).decisiones.map((x) => x.plano)).toEqual([1, 2])
    expect(planosConClipReal({ ...d, secciones: { ...d.secciones, animatic: { ...d.secciones.animatic!, clips_reales: [1] } } }).size).toBe(0)
    mixta(d, [1])
    expect([...planosConClipReal(d)]).toEqual([1])
    expect(abrirLaSala(d).decisiones.map((x) => x.plano)).toEqual([2])
    expect(abrirLaSala(d).produccion.filas.map((x) => x.plano)).toEqual([2])
  })
})

describe('el pie en la propuesta (Lenovo 22:05Z): se guarda en la 12 y Emilio lo sigue viendo al aprobar', () => {
  it('la 12 no entra entera a la propuesta, pero su pie sí', () => {
    expect(SECCIONES_QUE_VE_EMILIO).not.toContain('entrega')
    expect([...DE_LA_ENTREGA_VE_EMILIO_EN_LA_PROPUESTA]).toEqual(['pie'])
  })
})

describe('8 · la columna «referencias que usa este plano»', () => {
  it('está nombrada en las columnas y apunta al campo que ya se validaba', () => {
    expect(COLUMNAS_DE_LA_LISTA_DE_PLANOS.find((c) => c.clave === 'referencias')?.titulo).toBe('Referencias que usa este plano')
    expect(hay(validar((d) => { d.secciones.lista_de_planos!.filas[0].referencias = ['fantasma'] }), '8 · fila 1: usa la referencia «fantasma»')).toBe(true)
  })
})

describe('la propuesta · Emilio elige la calidad, las redes y los subtítulos', () => {
  const conAprobacion = (d: DocumentoMaestro, redes: string[], calidad: string | null = '1080p') => { d.aprobacion = { calidad, redes, subtitulos: true } }
  it('cada formato que eligió Emilio tiene su derivado en la entrega (Lenovo 22:55Z: se eligen formatos)', () => {
    expect(validar((d) => conAprobacion(d, ['reels'])).ok).toBe(true)
    expect(hay(validar((d) => conAprobacion(d, ['reels', 'feed'])), 'Emilio eligió «feed» y la entrega no tiene su derivado')).toBe(true)
    expect(validar((d) => { conAprobacion(d, ['reels', 'feed']); d.secciones.entrega = { ...entregaDesdeLaFicha(FICHA, ['reels', 'feed']), donde_queda: 'x' } }).ok).toBe(true)
  })
  it('23-dic · sin «escalar»: la calidad la elige Emilio al aprobar y la posproducción no la repite ni la sube', () => {
    expect(validar((d) => conAprobacion(d, ['instagram'])).avisos).toEqual([])
    expect(DECISIONES_DE_EMILIO.find((d) => d.clave === 'sin_escalar')?.cita).toContain('Ningún paso sube la resolución después')
    for (const camino of ['generada', 'grabada', 'mixta'] as const) expect(ETAPAS_POR_CAMINO[camino].map((e) => e.clave as string)).not.toContain('escalar')
  })
  it('una aprobación mal escrita es problema; null = todavía no eligió', () => {
    expect(validar((d) => { d.aprobacion = { calidad: null, redes: [], subtitulos: null } }).ok).toBe(true)
    expect(hay(validar((d) => { (d as { aprobacion: unknown }).aprobacion = { calidad: 3, redes: 'ig', subtitulos: 'sí' } }), 'la aprobación')).toBe(true)
  })
})

describe('9 · producción: generar o armar según el tipo de pieza (4.ª corrección, Emilio 07:23 local)', () => {
  it('generada: generar los clips del animatic con su revisión; grabada: el editor monta y cierra el corte; mixta: las dos', () => {
    expect(PRODUCCION_POR_CAMINO.generada).toContain('generar los clips que pide el animatic')
    expect(PRODUCCION_POR_CAMINO.generada).toContain('revisión de cada clip')
    expect(PRODUCCION_POR_CAMINO.grabada).toContain('armar los clips reales del cliente')
    expect(PRODUCCION_POR_CAMINO.grabada).toContain('monta y cierra el corte')
    expect(PRODUCCION_POR_CAMINO.grabada).toContain('solo se generan tomas de apoyo si faltan')
    expect(PRODUCCION_POR_CAMINO.mixta).toMatch(/^las dos: armar los clips reales .* y generar/)
  })
  it('sale de la ficha (sección 0), igual que el camino de la posproducción', () => {
    expect(produccionDeLaPieza({ grabada_o_generada: 'grabada' })).toBe(PRODUCCION_POR_CAMINO.grabada)
    expect(produccionDeLaPieza({ grabada_o_generada: 'mixta' })).toBe(PRODUCCION_POR_CAMINO.mixta)
    expect(produccionDeLaPieza(FICHA)).toBe(PRODUCCION_POR_CAMINO.generada)
    expect(produccionDeLaPieza({ tipo_de_pieza: 'video_grabado' })).toBe(PRODUCCION_POR_CAMINO.grabada)
  })
  it('el director la lee en el turno de los planos, con el camino de SU pieza', () => {
    for (const camino of ['generada', 'grabada', 'mixta'] as const) {
      const d = structuredClone(completo())
      d.secciones.ficha!.grabada_o_generada = camino
      const t = tareaDelDirector({ documento: d, herramientas: [], fuentes: [] })
      expect(t).toContain(`Cómo se produce esta pieza (sección 9, pieza ${camino}): ${PRODUCCION_POR_CAMINO[camino]}.`)
      for (const otro of CAMINOS_EXCEPTO(camino)) expect(t).not.toContain(PRODUCCION_POR_CAMINO[otro])
    }
  })
})

describe('9 · revisión de cada clip (Emilio 20:26Z)', () => {
  it('«pasa / se vuelve a generar (con tope de intentos) / revisión humana»', () => {
    expect(DECISIONES_DEL_CLIP).toEqual(['pasa', 'volver_a_generar', 'revision_humana'])
    expect(hay(validar((d) => { (d.secciones.produccion!.revision_por_clip![1] as { decision: string }).decision = 'reparar' }), 'decisión «reparar»')).toBe(true)
    expect(validar((d) => { d.secciones.produccion!.revision_por_clip![1].decision = 'revision_humana' }).ok).toBe(true)
  })
  it('decidir sin decir qué falla, o «pasa» con fallas, es problema', () => {
    expect(hay(validar((d) => { d.secciones.produccion!.revision_por_clip![1].fallas = [] }), 'sin decir qué falla')).toBe(true)
    expect(hay(validar((d) => { d.secciones.produccion!.revision_por_clip![0].fallas = ['mano rara'] }), '«pasa» y anota fallas')).toBe(true)
  })
  it('un clip de un plano que no existe, una referencia a corregir que no está en la sección 4 o un intento imposible: problema', () => {
    expect(hay(validar((d) => { d.secciones.produccion!.revision_por_clip![0].plano = 9 }), '9 · revisión del clip 1: el plano 9 no está')).toBe(true)
    expect(hay(validar((d) => { d.secciones.produccion!.revision_por_clip![1].referencia_a_corregir = 'otra' }), 'referencia a corregir «otra» no está en la sección 4')).toBe(true)
    expect(hay(validar((d) => { d.secciones.produccion!.revision_por_clip![1].intento = 0 }), 'intento')).toBe(true)
  })
  it('una fila con estado desconocido es problema', () => {
    expect(hay(validar((d) => { (d.secciones.produccion!.filas[0] as { estado: string }).estado = 'quizás' }), '9 · fila 1: estado no válido')).toBe(true)
  })
})

describe('10 · posproducción · armar, color, sonido final, gráficos y subtítulos (23-dic: sin escalar)', () => {
  it('generada: reemplazar los cuadros del animatic → acabado', () => {
    expect(ETAPAS_POR_CAMINO.generada.map((e) => [e.clave, e.grupo])).toEqual([
      ['reemplazar_cuadros', 1], ['color', 2], ['mezcla_final', 2], ['subtitulos', 2], ['graficos', 2],
    ])
  })
  it('grabada (4.ª corrección): solo el acabado; montar y cerrar el corte ya pasaron en la 9', () => {
    expect(ETAPAS_POR_CAMINO.grabada.map((e) => [e.clave, e.grupo])).toEqual([['color', 2], ['mezcla_final', 2], ['subtitulos', 2], ['graficos', 2]])
    expect(DONDE_CAE_CADA_PASO.grabada.unir).toEqual({ seccion: 'produccion' })
  })
  it('mixta (Lenovo 22:05Z): los clips reales se montan en la 9; aquí se reemplazan los cuadros generados → acabado', () => {
    expect(ETAPAS_POR_CAMINO.mixta.map((e) => [e.clave, e.grupo])).toEqual([
      ['reemplazar_cuadros', 1], ['color', 2], ['mezcla_final', 2], ['subtitulos', 2], ['graficos', 2],
    ])
    expect(DONDE_CAE_CADA_PASO.mixta.unir).toEqual({ seccion: 'posproduccion', etapa: 'reemplazar_cuadros' })
  })
  it('el camino sale de la ficha: grabada → grabada; mixta → mixta; generada → generada; las fichas de antes por `video_grabado`', () => {
    expect(caminoDeLaPieza({ grabada_o_generada: 'grabada' })).toBe('grabada')
    expect(caminoDeLaPieza({ grabada_o_generada: 'mixta', tipo_de_pieza: 'video_grabado' })).toBe('mixta')
    expect(caminoDeLaPieza({ grabada_o_generada: 'generada', tipo_de_pieza: 'video_grabado' })).toBe('generada')
    expect(caminoDeLaPieza({ tipo_de_pieza: 'video_grabado' })).toBe('grabada')
    expect(caminoDeLaPieza({ tipo_de_pieza: 'reel' })).toBe('generada')
    expect(caminoDeLaPieza(undefined)).toBe('generada')
  })
  it('cada paso de hoy (las 8 claves de CC5, sin mover) cae en una sección y, si es la 10, en una etapa de su camino', () => {
    for (const camino of ['generada', 'grabada', 'mixta'] as const)
      for (const c of CLAVES_DE_POSPRODUCCION) {
        const donde = DONDE_CAE_CADA_PASO[camino][c]
        expect(SECCIONES_DEL_DOCUMENTO.map((s) => s.clave as string)).toContain(donde.seccion)
        if (donde.seccion === 'posproduccion') expect(ETAPAS_POR_CAMINO[camino].map((e) => e.clave as string)).toContain(donde.etapa)
        else expect(donde.etapa).toBeUndefined()
      }
    expect(DONDE_CAE_CADA_PASO.generada.voz).toEqual({ seccion: 'voz_y_musica' })
    expect(DONDE_CAE_CADA_PASO.generada.mirada).toEqual({ seccion: 'revision_de_calidad' })
  })
  it('el acabado antes de armar es problema; «escalar» ya no es una etapa', () => {
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['color', 'reemplazar_cuadros'] }), '«reemplazar_cuadros» va fuera de orden')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.posproduccion as { etapas: string[] }).etapas = ['reemplazar_cuadros', 'escalar'] }), '«escalar» no es una etapa de una pieza generada')).toBe(true)
  })
  it('lo que ahora es sección (voz y música, animatic, generar, revisión final) ya no es una etapa', () => {
    for (const x of ['voz_y_musica', 'animatic', 'generar', 'revision_por_clip', 'revision_final'])
      expect(hay(validar((d) => { (d.secciones.posproduccion as { etapas: string[] }).etapas = [x] }), `«${x}» no es una etapa`)).toBe(true)
  })
  it('grabada: el acabado vale; «montar» ya no es de la 10 en ningún camino (es de la 9)', () => {
    expect(validar((d) => { d.secciones.posproduccion = { pasos: [], camino: 'grabada', etapas: ['graficos', 'color'] } }).ok).toBe(true)
    for (const camino of ['generada', 'grabada', 'mixta'] as const)
      expect(hay(validar((d) => { d.secciones.posproduccion = { pasos: [], camino, etapas: ['montar' as never] } }), `«montar» no es una etapa de una pieza ${camino}`)).toBe(true)
  })
  it('un camino desconocido es problema; una etapa repetida también', () => {
    expect(hay(validar((d) => { (d.secciones.posproduccion as { camino: string }).camino = 'animada' }), 'camino «animada»')).toBe(true)
    expect(hay(validar((d) => { d.secciones.posproduccion!.etapas = ['color', 'color'] }), 'se repite')).toBe(true)
  })
  it('las cuatro del acabado pueden ir en cualquier orden entre ellas; una posproducción de antes (solo pasos) sigue válida', () => {
    expect(validar((d) => { d.secciones.posproduccion!.etapas = ['reemplazar_cuadros', 'graficos', 'subtitulos', 'color', 'mezcla_final'] }).ok).toBe(true)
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
    expect(hay(validar((d) => { d.secciones.revision_de_calidad!.miradas.pop() }), '11 · falta la mirada «marca_legal»')).toBe(true)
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

describe('12 · entrega (Emilio 20:31Z)', () => {
  it('desde la ficha, sin elección de Emilio: máster + el formato por omisión, 9:16 con las zonas de Reels (Lenovo 22:55Z)', () => {
    const e = entregaDesdeLaFicha(FICHA)
    expect(e.master.destino).toBe('máster')
    expect(e.derivados).toEqual([
      { destino: 'reels', formato: 'mp4', codec_video: 'H.264', codec_audio: 'AAC', medida: '1080x1920', relacion: '9:16', fps: 30, zona_segura: { arriba_pct: 14, abajo_pct: 20 }, duracion_s_max: 20, subtitulos: 'quemados' },
    ])
    expect(e.archivos_aparte).toEqual(['subtitulos', 'audio'])
    expect(e.revisado_en_celular).toBe(false)
  })
  it('«9:16 Reels/TikTok, 4:5 o 1:1 feed»: las medidas salen de la relación; solo Reels trae zonas libres', () => {
    const e = entregaDesdeLaFicha(FICHA, ['reels', 'tiktok', 'feed', 'feed_1_1'])
    expect(e.derivados.map((x) => [x.destino, x.medida, x.relacion, x.zona_segura])).toEqual([
      ['reels', '1080x1920', '9:16', { arriba_pct: 14, abajo_pct: 20 }],
      ['tiktok', '1080x1920', '9:16', undefined],
      ['feed', '1080x1350', '4:5', undefined],
      ['feed_1_1', '1080x1080', '1:1', undefined],
    ])
  })
  it('una red sin especificación conocida NO se inventa: sale sin medida y se avisa (el máster sí la tiene: sale de la relación)', () => {
    expect(redConEspecificacion('youtube')).toBe(false)
    const r = validar((d) => { d.secciones.entrega = { ...entregaDesdeLaFicha({ ...FICHA, red: 'youtube' }, ['youtube']), donde_queda: 'x' } })
    expect(r.ok).toBe(true)
    expect(avisa(r, '12 · derivado 1: falta la medida')).toBe(true)
    expect(avisa(r, '12 · máster: falta la medida')).toBe(false)
  })
  it('🟡 CC6/CC7 · la red desconocida NO hereda la medida ni la zona de un máster de red conocida', () => {
    const e = entregaDesdeLaFicha(FICHA, ['instagram', 'youtube'])
    expect(e.derivados[1]).toEqual({ destino: 'youtube', formato: 'mp4', codec_video: 'H.264', codec_audio: 'AAC', medida: '', relacion: '9:16', fps: 30, duracion_s_max: 20, subtitulos: 'quemados' })
    const r = validar((d) => { d.secciones.entrega = { ...e, donde_queda: 'x' } })
    expect(avisa(r, '12 · derivado 2: falta la medida')).toBe(true)
    expect(avisa(r, '12 · derivado 1: falta la medida')).toBe(false)
  })
  it('🟡 CC7 · la medida del máster sale de la relación de la ficha, no de la red; si una espec dice otra cosa, se avisa', () => {
    expect(entregaDesdeLaFicha({ ...FICHA, formato: '4:5' }).master).toMatchObject({ medida: '1080x1350', relacion: '4:5' })
    expect(entregaDesdeLaFicha({ ...FICHA, formato: '1:1' }).master.medida).toBe('1080x1080')
    expect(entregaDesdeLaFicha({ ...FICHA, formato: '16:9' }).master.medida).toBe('')
    const r = validar((d) => { d.secciones.entrega!.master = { ...d.secciones.entrega!.master, medida: '1080x1920', relacion: '4:5' } })
    expect(avisa(r, '12 · máster: la medida «1080x1920» no es la de 4:5 (1080x1350)')).toBe(true)
    expect(avisa(validar(() => {}), 'no es la de')).toBe(false)
  })
  it('🟡 CC6 e7 · el máster lleva los subtítulos aparte; los derivados, quemados', () => {
    const e = entregaDesdeLaFicha(FICHA, ['instagram', 'youtube'])
    expect(e.master.subtitulos).toBe('archivo_aparte')
    expect(e.derivados.map((x) => x.subtitulos)).toEqual(['quemados', 'quemados'])
  })
  it('Lenovo 22:55Z · los tres botones son formatos combinables (no se borran) y por omisión va 9:16; LinkedIn y YouTube largo, sin medida', () => {
    expect(FORMATOS_DE_ENTREGA).toEqual(['reels', 'feed', 'feed_1_1'])
    expect(FORMATO_POR_OMISION).toBe('reels')
    for (const f of FORMATOS_DE_ENTREGA) expect(redConEspecificacion(f)).toBe(true)
    expect(entregaDesdeLaFicha(FICHA, ['feed', 'feed_1_1']).derivados.map((x) => [x.destino, x.medida])).toEqual([['feed', '1080x1350'], ['feed_1_1', '1080x1080']])
    expect(entregaDesdeLaFicha(FICHA, ['linkedin', 'youtube']).derivados.map((x) => x.medida)).toEqual(['', ''])
  })
  it('🟡 CC6/CC7 · e2 · la red `instagram` sigue viva (la lista de redes es aparte): 9:16, 1080x1920, con las zonas de Reels 14/20', () => {
    const [d] = entregaDesdeLaFicha(FICHA, ['instagram']).derivados
    expect(d).toMatchObject({ destino: 'instagram', relacion: '9:16', medida: '1080x1920', zona_segura: { arriba_pct: 14, abajo_pct: 20 } })
  })
  it('varias redes → un derivado por cada una, sin repetir', () => {
    expect(entregaDesdeLaFicha(FICHA, ['instagram', 'tiktok', 'instagram']).derivados.map((x) => x.destino)).toEqual(['instagram', 'tiktok'])
  })
  it('«¿Declarar IA?: ❌ NO» (Emilio 20:47Z): nace en false y «true» es problema', () => {
    expect(entregaDesdeLaFicha(FICHA).se_declara_que_es_ia).toBe(false)
    expect(hay(validar((d) => { (d.secciones.entrega as { se_declara_que_es_ia: unknown }).se_declara_que_es_ia = true }), 'Emilio decidió no declararlo')).toBe(true)
    expect(hay(validar((d) => { (d.secciones.entrega as { se_declara_que_es_ia: unknown }).se_declara_que_es_ia = null }), 'Emilio decidió no declararlo')).toBe(true)
  })
  it('«pie y hashtags» van dentro de la entrega', () => {
    const pie = { pie_de_foto: 'Ven hoy', hashtags: ['#ven'] }
    expect(entregaDesdeLaFicha(FICHA, undefined, '', pie).pie).toEqual(pie)
    expect(validar((d) => { d.secciones.entrega!.pie = pie }).ok).toBe(true)
    expect(hay(validar((d) => { (d.secciones.entrega as { pie: unknown }).pie = { pie_de_foto: 'x' } }), '12 · el pie')).toBe(true)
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

describe('el director · dos turnos por el orden acordado (visión → … → animatic → planos)', () => {
  const sinLoDelDirector = (): DocumentoMaestro => {
    const d = structuredClone(completo())
    delete d.secciones.tratamiento
    delete d.secciones.referencias
    delete d.secciones.lista_de_planos
    delete d.secciones.produccion
    return d
  }
  it('le toca la visión mientras falten el tratamiento o las referencias; después, los planos', () => {
    expect(turnoQueToca(sinLoDelDirector())).toBe('vision')
    expect(turnoQueToca(completo())).toBe('planos')
    // 🟡 CC6 d2 · con el tratamiento pero sin las referencias, todavía toca la visión (las dos secciones del primer turno)
    const soloTratamiento = sinLoDelDirector(); soloTratamiento.secciones.tratamiento = completo().secciones.tratamiento
    expect(turnoQueToca(soloTratamiento)).toBe('vision')
    const soloReferencias = sinLoDelDirector(); soloReferencias.secciones.referencias = completo().secciones.referencias
    expect(turnoQueToca(soloReferencias)).toBe('vision')
  })
  it('turno visión: pide la 2 y la 4 (casting, vestuario, dirección de arte), muestra el inventario y no pide los planos', () => {
    const t = tareaDelDirector({ documento: sinLoDelDirector(), herramientas: [], fuentes: [] })
    for (const x of ['sección 2 (tratamiento) y la 4 (referencias fijas)', '"casting"', '"vestuario"', '"direccion_de_arte"', 'actor_real, personaje_creado, solo_voz', 'foto-local · foto · la fachada del local'])
      expect(t).toContain(x)
    expect(t).not.toContain('"lista_de_planos"')
  })
  it('turno planos: pide la 8 y los faltantes con los tiempos del animatic a la vista', () => {
    const t = tareaDelDirector({ documento: completo(), herramientas: [], fuentes: [] })
    for (const x of ['sección 8 (lista de planos) y los faltantes, que van dentro de la sección 1 (inventario)', 'Los tiempos del animatic', '- plano 2 · 4 s', 'las referencias que usa este plano', '"lista_de_planos"'])
      expect(t).toContain(x)
    expect(t).not.toContain('"tratamiento": {')
  })
  it('sin inventario, el director sabe que no hay material del cliente', () => {
    const d = sinLoDelDirector()
    delete d.secciones.inventario
    expect(tareaDelDirector({ documento: d, herramientas: [], fuentes: [] })).toContain('no inventes fotos ni clips suyos')
  })
  it('cada turno integra SOLO lo suyo (visión: 2 y 4; planos: 8 y los faltantes de la 1)', () => {
    const d = sinLoDelDirector()
    const c = completo().secciones
    const v = leerRespuestaDelDirector(d, JSON.stringify({ tratamiento: c.tratamiento, referencias: c.referencias, lista_de_planos: c.lista_de_planos }))
    expect(v.validacion.problemas).toEqual([])
    expect(v.documento.secciones.lista_de_planos).toBeUndefined()
    const p = leerRespuestaDelDirector(v.documento, JSON.stringify({ lista_de_planos: c.lista_de_planos, faltantes: c.inventario!.faltantes, tratamiento: { idea: 'pisada' }, riesgos: { items: [] } }))
    expect(p.validacion).toMatchObject({ ok: true, problemas: [] })
    expect(p.documento.secciones.tratamiento).toEqual(c.tratamiento)
    expect(p.documento.secciones.inventario).toEqual(c.inventario)
    expect(Object.keys(p.documento.secciones)).not.toContain('riesgos')
    // el turno de la visión no toca los faltantes aunque vengan
    const v2 = leerRespuestaDelDirector(d, JSON.stringify({ tratamiento: c.tratamiento, referencias: c.referencias, faltantes: [{ que: 'x', origen: 'otro', a_quien_se_pide: 'y' }] }))
    expect(v2.documento.secciones.inventario).toEqual(d.secciones.inventario)
  })
  it('un turno visión sin las dos secciones no pasa', () => {
    const r = leerRespuestaDelDirector(sinLoDelDirector(), JSON.stringify({ tratamiento: completo().secciones.tratamiento }))
    expect(r.validacion.ok).toBe(false)
    expect(r.validacion.problemas).toContain('falta la sección «referencias» (la escribe el director)')
  })
  it('🟡 CC6 d7 · el turno visión sin una de sus secciones dice ok: false aunque lo demás del documento esté bien', () => {
    const c = completo()
    // un tratamiento que no nombra referencias (sin casting): sin la sección 4, lo único que falta es la sección del turno
    const { casting: _c, ...tratamiento } = c.secciones.tratamiento!
    const r = leerRespuestaDelDirector(sinLoDelDirector(), JSON.stringify({ tratamiento }), undefined, 'vision')
    expect(r.validacion.problemas).toEqual(['falta la sección «referencias» (la escribe el director)'])
    expect(r.validacion.ok).toBe(false)
  })
})
