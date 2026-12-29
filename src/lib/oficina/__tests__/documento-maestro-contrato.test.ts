/**
 * SPRINT 5 · noche del 16-dic · el documento maestro: contrato, validación y turno del director. Pruebas SIMULADAS (US$ 0): ninguna llama a un modelo.
 * El caso de práctica es el de Náufrago (cliente con material, manual y fotos), escrito a mano como si fuera la respuesta del director.
 */
import { describe, it, expect } from 'vitest'
import {
  CODIGOS_DE_HERRAMIENTA,
  COLUMNAS_DE_LA_LISTA_DE_PLANOS,
  ESTADOS_DE_LA_REFERENCIA,
  SECCIONES_DEL_DIRECTOR,
  SECCIONES_DEL_DOCUMENTO,
  SECCIONES_QUE_VE_EMILIO,
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  VERSION_DEL_DOCUMENTO_MAESTRO,
  documentoMaestroEncendido,
  documentoNuevo,
  type DocumentoMaestro,
} from '../documento-maestro/contrato'
import { validarDocumento } from '../documento-maestro/validar'
import { costoDelDocumento } from '../documento-maestro/costo'
import { leerRespuestaDelDirector, objetoDelTexto, tareaDelDirector, type HerramientaParaElDirector } from '../documento-maestro/director'

/** v2: el director escribe en dos turnos (visión, después planos); aquí la misma respuesta simulada entra por los dos */
const leerLosDosTurnos = (doc: DocumentoMaestro, crudo: string, sinCamino?: readonly string[]) => {
  const v = leerRespuestaDelDirector(doc, crudo, sinCamino, 'vision')
  if (!v.validacion.ok && v.documento === doc) return v
  return leerRespuestaDelDirector(v.documento, crudo, sinCamino, 'planos')
}

const FICHA = { tipo_de_pieza: 'reel', grabada_o_generada: 'generada' as const, red: 'instagram', formato: '9:16', duracion_s: 20, idioma: 'es-EC', tope_usd: 6 }
const conGuion = (): DocumentoMaestro => ({
  ...documentoNuevo(FICHA),
  secciones: {
    ficha: FICHA,
    guion: {
      planos: [
        { numero: 1, que_pasa: 'el plato llega a la mesa frente al mar', duracion_s: 4 },
        { numero: 2, que_pasa: 'el dueño sirve y sonríe', se_dice: 'Aquí se come como en casa', duracion_s: 6 },
      ],
    },
  },
})

/** lo que respondería el director para el reel de práctica de Náufrago (simulado) */
const RESPUESTA = {
  tratamiento: {
    objetivo: 'que vengan a almorzar el fin de semana',
    publico: 'familias de la costa',
    idea: 'el mar entra al plato',
    tono: 'cálido y cercano',
    estilo_visual: 'luz de mediodía, cámara en mano, cortes cada 2 s',
    sonido: 'voz del dueño + olas de la biblioteca de efectos sonoros',
    referencias: ['reel propio de octubre'],
    fuentes: [
      { que: 'el plato y el local', origen: 'material_del_dueno', detalle: 'tomas del 10-dic' },
      { que: 'el tono de la marca', origen: 'manual', detalle: 'voz de marca' },
    ],
    casting: [{ papel: 'el dueño', tipo: 'actor_real', referencia: 'duenio' }],
    vestuario: 'la camisa de trabajo del local',
    direccion_de_arte: { locacion: 'el local frente al mar', utileria: 'el plato y la vajilla de la casa', ambientacion: 'mediodía, mesas puestas' },
  },
  referencias: {
    elementos: [
      { id: 'plato', tipo: 'producto', nombre: 'Encebollado de la casa', origen: 'material_del_dueno', detalle: 'foto del dueño' },
      { id: 'local', tipo: 'lugar', nombre: 'El local frente al mar', origen: 'material_del_dueno' },
      { id: 'duenio', tipo: 'personaje', nombre: 'El dueño', origen: 'material_del_dueno', persona_real: true },
    ],
  },
  lista_de_planos: {
    filas: [
      {
        plano: 1, encuadre: 'plano detalle', movimiento: 'paneo lento', accion: 'el plato llega', duracion_s: 4,
        dialogo_o_sonido: 'olas', herramienta: 'D3', insumos: [{ que: 'toma del plato', origen: 'material_del_dueno' }],
        referencias: ['plato', 'local'], quien_ejecuta: 'el editor', entrega: 'clip 9:16 en la carpeta de la pieza', sigue_a: 'unir (B1)',
        si_falla: 'imagen clave animada (A2 + A6)', efecto_sonoro: 'olas suaves',
      },
      {
        plano: 2, encuadre: 'plano medio', movimiento: 'fijo', accion: 'el dueño sirve', duracion_s: 6,
        dialogo_o_sonido: '«Aquí se come como en casa»', herramienta: 'C4', insumos: [{ que: 'la frase', origen: 'creado', quien_crea: { quien: 'la mesa', como: 'del guion' } }],
        referencias: ['local'], quien_ejecuta: 'la sala', entrega: 'audio en la carpeta de la pieza', sigue_a: 'mezcla (C1)',
        si_falla: 'subtítulo sin voz', voz: 'cálida masculina', reemplazo: 'D1', reemplazo_detalle: 'la voz del dueño de su toma',
      },
    ],
  },
  // 23-dic · sin sección de Riesgos: lo que falta va dentro de 1 · Inventario, con a quién se pide (la herramienta sin camino ya lleva su reemplazo en la fila)
  faltantes: [{ que: 'una toma del dueño sirviendo, de frente', origen: 'falta_material', a_quien_se_pide: 'el dueño', plano: 2 }],
}

const HERRAMIENTAS: HerramientaParaElDirector[] = [
  { codigo: 'D3', nombre: 'el editor', se_puede_pedir_hoy: true, costo: '0,10 por pieza' },
  { codigo: 'C4', nombre: 'voz a pedido', se_puede_pedir_hoy: false, reemplazo: 'voz del dueño' },
  { codigo: 'Z9', nombre: 'no existe', se_puede_pedir_hoy: true },
]

const conRespuesta = (cambio: (r: typeof RESPUESTA) => unknown = (r) => r) => leerLosDosTurnos(conGuion(), JSON.stringify(cambio(structuredClone(RESPUESTA))))

describe('documento maestro · el contrato', () => {
  it('23-dic · 13 secciones en orden 0–12 (orden de Emilio); el director escribe la 2, 4 y 8; Emilio no ve la producción ni la posproducción', () => {
    expect(SECCIONES_DEL_DOCUMENTO.map((s) => s.numero)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(SECCIONES_DEL_DOCUMENTO.slice(11).map((s) => s.clave)).toEqual(['revision_de_calidad', 'entrega'])
    expect(SECCIONES_DEL_DIRECTOR).toEqual(['tratamiento', 'referencias', 'lista_de_planos'])
    expect(SECCIONES_QUE_VE_EMILIO).not.toContain('produccion')
    expect(SECCIONES_QUE_VE_EMILIO).not.toContain('posproduccion')
  })
  it('los códigos del Listado 1 van de A1 a F5 (56)', () => {
    expect(CODIGOS_DE_HERRAMIENTA).toHaveLength(56)
    expect(CODIGOS_DE_HERRAMIENTA).toContain('A13')
    expect(CODIGOS_DE_HERRAMIENTA).toContain('F5')
    expect(CODIGOS_DE_HERRAMIENTA).not.toContain('F6')
  })
  it('Emilio ve exactamente las secciones 1–8, en ese orden (el costo va en la tarjeta de la propuesta, no es sección)', () => {
    expect(SECCIONES_QUE_VE_EMILIO).toEqual(['inventario', 'tratamiento', 'guion', 'referencias', 'storyboard', 'voz_y_musica', 'animatic', 'lista_de_planos'])
  })
  it('las herramientas sin camino son las del Listado 1 del 16-dic, más F4 (jefatura, fuera del sprint)', () => {
    expect([...SIN_CAMINO_SEGUN_EL_LISTADO_1]).toEqual(['A5', 'A8', 'A10', 'A11', 'A12', 'A13', 'B12', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C9', 'D2', 'D7', 'D8', 'F4'])
    for (const c of SIN_CAMINO_SEGUN_EL_LISTADO_1) expect(CODIGOS_DE_HERRAMIENTA).toContain(c)
  })
  it('los estados de una referencia son los 5 (con los 2 de CC3)', () => {
    expect([...ESTADOS_DE_LA_REFERENCIA]).toEqual(['fijada', 'por_generar', 'falta_material', 'sin_permiso', 'solo_descripcion'])
  })
  it('el interruptor está APAGADO salvo `documento_maestro: true`', () => {
    for (const x of [undefined, null, {}, [], { documento_maestro: 'true' }, { documento_maestro: 1 }, { documento_maestro: false }]) expect(documentoMaestroEncendido(x)).toBe(false)
    expect(documentoMaestroEncendido({ documento_maestro: true })).toBe(true)
  })
  it('un documento nuevo trae su versión y la ficha, y valida sin exigir las del director', () => {
    const d = documentoNuevo(FICHA)
    expect(d.version).toBe(VERSION_DEL_DOCUMENTO_MAESTRO)
    expect(validarDocumento(d).ok).toBe(true)
    expect(validarDocumento(d, { exigirLasDelDirector: true }).problemas).toHaveLength(3)
  })
})

describe('documento maestro · la respuesta del director (simulada, caso Náufrago)', () => {
  it('la respuesta buena se integra y valida; no pisa la ficha ni el guion aunque los mande', () => {
    const conIntruso = { ...RESPUESTA, ficha: { ...FICHA, tope_usd: 999 }, guion: { planos: [] } }
    const original = conGuion()
    const l = leerLosDosTurnos(original, JSON.stringify(conIntruso))
    expect(l.validacion).toEqual({ ok: true, problemas: [], avisos: [] })
    expect(l.documento.secciones.ficha?.tope_usd).toBe(6)
    expect(l.documento.secciones.guion?.planos).toHaveLength(2)
    expect(l.documento.secciones.lista_de_planos?.filas).toHaveLength(2)
    expect(original.secciones.tratamiento).toBeUndefined()
  })
  it('tolera ```json``` y texto alrededor', () => {
    expect(leerLosDosTurnos(conGuion(), `Aquí va:\n\`\`\`json\n${JSON.stringify(RESPUESTA)}\n\`\`\`\nListo.`).validacion.ok).toBe(true)
  })
  it('sin JSON → problema, y el documento queda como estaba', () => {
    const d = conGuion()
    const l = leerLosDosTurnos(d, 'no pude')
    expect(l.validacion.ok).toBe(false)
    expect(l.validacion.problemas[0]).toMatch(/no trae un objeto JSON/)
    expect(l.documento).toBe(d)
  })
  it('falta una sección del director → problema con su nombre', () => {
    const l = conRespuesta((r) => ({ ...r, lista_de_planos: undefined }))
    expect(l.validacion.problemas).toContain('falta la sección «lista_de_planos» (la escribe el director)')
  })
  it('23-dic · los faltantes del director entran a 1 · Inventario sin pisar los materiales que puso el código', () => {
    const base = conGuion()
    const conMaterial: DocumentoMaestro = { ...base, secciones: { ...base.secciones, inventario: { materiales: [{ id: 'f1', tipo: 'foto', descripcion: 'el plato', fuente: 'cerebro' }] } } }
    const l = leerLosDosTurnos(conMaterial, JSON.stringify(RESPUESTA))
    expect(l.validacion.ok).toBe(true)
    expect(l.documento.secciones.inventario?.materiales.map((m) => m.id)).toEqual(['f1'])
    expect(l.documento.secciones.inventario?.faltantes).toEqual(RESPUESTA.faltantes)
    expect(Object.keys(l.documento.secciones)).not.toContain('riesgos')
    // sin inventario previo, el turno de los planos lo abre con los faltantes y sin materiales (no se inventan)
    expect(conRespuesta().documento.secciones.inventario).toEqual({ materiales: [], faltantes: RESPUESTA.faltantes })
  })
})

describe('documento maestro · las reglas de la validación', () => {
  const problemas = (cambio: (r: typeof RESPUESTA) => unknown) => conRespuesta(cambio).validacion.problemas.join(' | ')

  it('herramienta sin camino sin reemplazo → problema', () => {
    expect(problemas((r) => (delete (r.lista_de_planos.filas[1] as { reemplazo?: string }).reemplazo, r))).toMatch(/fila 2: la herramienta C4 hoy no se puede pedir y la fila no dice su reemplazo/)
  })
  it('el reemplazo es un CÓDIGO del Listado 1: un texto libre → problema (se cotizaría en 0)', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[1].reemplazo = 'la voz del dueño (D1)'), r))).toMatch(/fila 2: el reemplazo «la voz del dueño \(D1\)» no es un código del Listado 1/)
  })
  it('un reemplazo que tampoco se puede pedir hoy → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[1].reemplazo = 'C3'), r))).toMatch(/fila 2: el reemplazo C3 tampoco se puede pedir hoy/)
  })
  it('23-dic · la herramienta sin camino con su reemplazo en la fila basta (ya no hay sección de Riesgos que la repita)', () => {
    expect(conRespuesta((r) => ({ ...r, faltantes: [] })).validacion).toEqual({ ok: true, problemas: [], avisos: [] })
  })
  it('23-dic · un faltante dice qué falta, de qué tipo y a quién se pide', () => {
    expect(problemas((r) => ((r.faltantes[0].a_quien_se_pide = ' '), r))).toMatch(/1 · faltante 1: no dice a quién se pide/)
    expect(problemas((r) => ((r.faltantes[0].que = ''), r))).toMatch(/1 · faltante 1: no dice qué falta/)
    expect(problemas((r) => ((r.faltantes[0].plano = 0), r))).toMatch(/1 · faltante 1: el plano no es un número de plano/)
    expect(problemas((r) => (Object.assign(r.faltantes[0], { reemplazo: '' }), r))).toMatch(/1 · faltante 1: el reemplazo está vacío/)
    expect(problemas((r) => ({ ...r, faltantes: 'nada' }))).toMatch(/1 · los faltantes no son una lista/)
  })
  it('con el catálogo vivo que dice que C4 ya se puede pedir, no hace falta reemplazo ni riesgo', () => {
    const r = structuredClone(RESPUESTA) as typeof RESPUESTA & { lista_de_planos: { filas: Array<{ reemplazo?: string }> } }
    delete r.lista_de_planos.filas[1].reemplazo
    expect(leerLosDosTurnos(conGuion(), JSON.stringify(r), []).validacion.ok).toBe(true)
  })
  it('insumo creado sin quién lo crea → problema', () => {
    expect(problemas((r) => (delete (r.lista_de_planos.filas[1].insumos[0] as { quien_crea?: unknown }).quien_crea, r))).toMatch(/«la frase» es creado y no dice quién lo crea/)
  })
  it('elemento creado sin quién lo crea → problema', () => {
    expect(problemas((r) => ((r.referencias.elementos[0].origen = 'creado'), r))).toMatch(/4 · elemento 1: «Encebollado de la casa» es creado/)
  })
  it('fila sin insumos → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].insumos = []), r))).toMatch(/fila 1: no dice de dónde sale su insumo/)
  })
  it('origen que no existe → problema', () => {
    expect(problemas((r) => ((r.tratamiento.fuentes[0].origen = 'internet'), r))).toMatch(/2 · fuente 1: origen «internet»/)
  })
  it('referencia que no está en la sección 4 → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].referencias = ['plato', 'mesero']), r))).toMatch(/usa la referencia «mesero»/)
  })
  it('id de referencia repetido → problema', () => {
    expect(problemas((r) => ((r.referencias.elementos[1].id = 'plato'), r))).toMatch(/el id «plato» se repite/)
  })
  it('plano repetido → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[1].plano = 1), r))).toMatch(/el plano 1 se repite/)
  })
  it('herramienta fuera del Listado 1 → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].herramienta = 'Z9'), r))).toMatch(/herramienta «Z9» no está en el Listado 1/)
  })
  // 23-dic (Lenovo 17:05Z) · sale la columna «Costo estimado»: el tope se cuida con los precios del catálogo (`costo.ts`), no con la cifra del director
  const conImagenes = (n: number) => (r: typeof RESPUESTA) => (Object.assign(r.lista_de_planos.filas[0], { herramienta: 'A1', cantidad: n }), r)
  // la fila 2 (C4, sin camino) cotiza por SU reemplazo: si es A1 con muchas imágenes, es ella la que pasa el tope
  const conReemplazoCaro = (n: number) => (r: typeof RESPUESTA) => (Object.assign(r.lista_de_planos.filas[1], { reemplazo: 'A1', cantidad: n }), r)
  const cuesta = (cambio: (r: typeof RESPUESTA) => typeof RESPUESTA) =>
    costoDelDocumento(cambio(structuredClone(RESPUESTA)).lista_de_planos.filas.map((f) => ({ plano: f.plano, herramienta: f.herramienta, duracion_s: f.duracion_s, ...('cantidad' in f ? { cantidad: f.cantidad as number } : {}), ...('reemplazo' in f ? { reemplazo: f.reemplazo } : {}) })), 6).total_usd
  // el primer número de imágenes que ya no cabe en el tope de 6 (se mide con el mismo catálogo, no con una cifra fija)
  const primeraQueNoCabeCon = (hacer: (n: number) => (r: typeof RESPUESTA) => typeof RESPUESTA) => { let n = 1; while (cuesta(hacer(n)) <= 6 + 1e-9) n++; return n }
  const primeraQueNoCabe = primeraQueNoCabeCon(conImagenes)
  it('la fila sin camino cuenta con el precio de SU reemplazo → pasa el tope', () => {
    const n = primeraQueNoCabeCon(conReemplazoCaro)
    expect(problemas(conReemplazoCaro(n))).toMatch(/pasa el tope \(US\$ 6\.00\)/)
    expect(conRespuesta(conReemplazoCaro(n - 1)).validacion.ok).toBe(true)
  })
  it('lo que cuesta la lista con los precios del catálogo pasa el tope → problema', () => {
    expect(problemas(conImagenes(primeraQueNoCabe))).toMatch(/8 · con los precios del catálogo la lista cuesta US\$ \d+\.\d\d y pasa el tope \(US\$ 6\.00\)/)
  })
  it('una imagen menos ya cabe en el tope → pasa', () => {
    expect(primeraQueNoCabe).toBeGreaterThan(1)
    expect(conRespuesta(conImagenes(primeraQueNoCabe - 1)).validacion.ok).toBe(true)
  })
  // 🟡 de CC7 (17:18Z): una fila con herramienta sin precio (A7 Seedance 2.0) no suma; el tope no se da por cumplido en silencio
  it('una fila sin precio en el catálogo no pasa en silencio, ni con el tope en 0,01: aviso que nombra su plano', () => {
    const l = conRespuesta((r) => ((r.lista_de_planos.filas[0].herramienta = 'A7'), r))
    const aviso = /8 · el tope no se puede comprobar del todo: plano 1 \(A7: el proveedor no publica precio\)/
    expect(l.validacion.avisos.join(' | ')).toMatch(aviso)
    const d = structuredClone(l.documento)
    d.secciones.ficha!.tope_usd = 0.01
    expect(validarDocumento(d).avisos.join(' | ')).toMatch(aviso)
  })
  it('con todas las filas con cifra no hay aviso del tope', () => {
    expect(conRespuesta().validacion.avisos.join(' | ')).not.toMatch(/el tope no se puede comprobar/)
  })
  it('la cifra que escriba el director en la fila ya no cuenta (ni para pasar ni para frenar)', () => {
    expect(conRespuesta((r) => (Object.assign(r.lista_de_planos.filas[0], { costo_usd_estimado: 999 }), r)).validacion.ok).toBe(true)
    expect(problemas((r) => (Object.assign(conImagenes(primeraQueNoCabe)(r).lista_de_planos.filas[0], { costo_usd_estimado: 0 }), r))).toMatch(/pasa el tope/)
  })
  it('la columna «Costo estimado» salió de la lista de planos, y el director no la pide', () => {
    expect(COLUMNAS_DE_LA_LISTA_DE_PLANOS.map((c) => c.clave as string)).not.toContain('costo_usd_estimado')
    expect(COLUMNAS_DE_LA_LISTA_DE_PLANOS.map((c) => c.titulo).join(' ')).not.toMatch(/costo/i)
    expect(COLUMNAS_DE_LA_LISTA_DE_PLANOS).toHaveLength(13)
    // el turno de los planos (con tratamiento y referencias ya escritos) es el que pide las filas
    const turnoDePlanos = tareaDelDirector({
      documento: { ...conGuion(), secciones: { ...conGuion().secciones, tratamiento: RESPUESTA.tratamiento as never, referencias: RESPUESTA.referencias as never } },
      herramientas: HERRAMIENTAS,
      fuentes: [],
    })
    expect(turnoDePlanos).toContain('"si_falla"')
    expect(turnoDePlanos).not.toContain('costo_usd_estimado')
  })
  it('duración o cantidad no válidas → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].duracion_s = 0), r))).toMatch(/fila 1: duración no válida/)
    expect(problemas((r) => (Object.assign(r.lista_de_planos.filas[0], { cantidad: 0 }), r))).toMatch(/fila 1: cantidad no válida/)
  })
  it('una fila sin «si_falla» → problema', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].si_falla = ' '), r))).toMatch(/fila 1: no dice «si_falla»/)
  })
  it('un tratamiento sin idea o sin fuentes → problema', () => {
    expect(problemas((r) => ((r.tratamiento.idea = ''), r))).toMatch(/2 · el tratamiento no trae «idea»/)
    expect(problemas((r) => ((r.tratamiento.fuentes = []), r))).toMatch(/2 · el tratamiento no dice de dónde salió/)
  })
  it('un faltante con origen inventado → problema', () => {
    expect(problemas((r) => ((r.faltantes[0].origen = 'mala_suerte'), r))).toMatch(/1 · faltante 1: origen «mala_suerte»/)
  })
  it('un plano del guion sin fila → aviso, no problema', () => {
    const l = conRespuesta((r) => ((r.lista_de_planos.filas = [r.lista_de_planos.filas[0]]), (r.faltantes = []), r))
    expect(l.validacion.ok).toBe(true)
    expect(l.validacion.avisos).toEqual(['8 · el plano 2 del guion no tiene fila'])
  })
  it('la ficha exige tipo de pieza, red, formato e idioma, y un tope no negativo', () => {
    for (const k of ['tipo_de_pieza', 'red', 'formato', 'idioma'] as const)
      expect(validarDocumento(documentoNuevo({ ...FICHA, [k]: '' })).problemas).toEqual([`0 · la ficha no trae «${k}»`])
    expect(validarDocumento(documentoNuevo({ ...FICHA, tope_usd: -1 })).problemas).toEqual(['0 · la ficha no trae un tope válido'])
    expect(validarDocumento(documentoNuevo({ ...FICHA, tope_usd: 0 })).ok).toBe(true)
  })
  it('el tipo de elemento es personaje, producto o lugar', () => {
    expect(problemas((r) => ((r.referencias.elementos[0].tipo = 'animal'), r))).toMatch(/4 · elemento 1: tipo «animal» no es personaje, producto ni lugar/)
  })
  it('la herramienta de una referencia está en el Listado 1', () => {
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { herramienta: 'Z9' }), r))).toMatch(/4 · elemento 1: herramienta «Z9» no está en el Listado 1/)
    expect(conRespuesta((r) => (Object.assign(r.referencias.elementos[0], { herramienta: 'A3' }), r)).validacion.ok).toBe(true)
  })
  it('los campos de CC3 en la sección 4 (planos, fotos, persona real, imágenes y los 2 estados nuevos) son válidos', () => {
    const l = conRespuesta((r) => (Object.assign(r.referencias.elementos[0], { planos: [1, 2], fotos_ids: ['f1'], persona_real: false, estado: 'sin_permiso', imagenes: ['a.png'] }), Object.assign(r.referencias.elementos[1], { estado: 'solo_descripcion' }), r))
    expect(l.validacion).toEqual({ ok: true, problemas: [], avisos: [] })
  })
  it('«planos» de una referencia: lista de enteros desde 1', () => {
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { planos: [1, 0] }), r))).toMatch(/4 · elemento 1: «planos» no es una lista de números de plano/)
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { planos: [1.5] }), r))).toMatch(/«planos» no es una lista/)
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { planos: 1 }), r))).toMatch(/«planos» no es una lista/)
  })
  it('«fotos_ids» e «imagenes» son listas de textos', () => {
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { fotos_ids: [3] }), r))).toMatch(/«fotos_ids» no es una lista de textos/)
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { imagenes: 'a.png' }), r))).toMatch(/«imagenes» no es una lista de textos/)
  })
  it('«persona_real» es sí/no', () => {
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { persona_real: 'sí' }), r))).toMatch(/«persona_real» no es sí\/no/)
  })
  it('una persona real no se puede crear (sale de su foto con permiso)', () => {
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { persona_real: true, origen: 'creado', quien_crea: { quien: 'A3', como: 'lámina' } }), r))).toMatch(/es una persona real y no se puede crear/)
    expect(conRespuesta((r) => (Object.assign(r.referencias.elementos[0], { persona_real: true }), r)).validacion.ok).toBe(true)
  })
  it('el número de plano es entero y desde 1', () => {
    expect(problemas((r) => ((r.lista_de_planos.filas[0].plano = 2.5), r))).toMatch(/fila 1: número de plano no válido/)
    expect(problemas((r) => ((r.lista_de_planos.filas[0].plano = 0), r))).toMatch(/fila 1: número de plano no válido/)
  })
  it('«referencias» de la fila tiene que ser una lista', () => {
    expect(problemas((r) => (Object.assign(r.lista_de_planos.filas[0], { referencias: 'plato' }), r))).toMatch(/fila 1: «referencias» no es una lista/)
  })
  it('un insumo creado dice también CÓMO se crea', () => {
    expect(problemas((r) => (Object.assign(r.lista_de_planos.filas[1].insumos[0], { quien_crea: { quien: 'la mesa', como: '' } }), r))).toMatch(/«la frase» es creado y no dice quién lo crea ni cómo/)
  })
  it('versión equivocada → problema', () => {
    expect(validarDocumento({ ...documentoNuevo(FICHA), version: 'documento_maestro.v0' }).problemas[0]).toMatch(/versión «documento_maestro.v0»/)
  })
  it('23-dic · el costo ya no es una sección, pero se sigue calculando (para la tarjeta de la propuesta) y sigue diciendo si cabe en el tope', () => {
    expect(SECCIONES_DEL_DOCUMENTO.map((s) => s.clave as string)).not.toContain('costo')
    expect(costoDelDocumento([{ plano: 1, herramienta: 'A6', duracion_s: 60 }], 0.01).cabe_en_el_tope).toBe(false)
  })
  it('estado de producción o de referencia inventado → problema', () => {
    const d = { ...documentoNuevo(FICHA), secciones: { ficha: FICHA, produccion: { filas: [{ plano: 1, estado: 'casi' }] } } }
    expect(validarDocumento(d).problemas).toEqual(['9 · fila 1: estado no válido'])
    expect(problemas((r) => (Object.assign(r.referencias.elementos[0], { estado: 'lista' }), r))).toMatch(/4 · elemento 1: estado «lista» no válido/)
  })
})

describe('documento maestro · la tarea del director', () => {
  const tarea = tareaDelDirector({
    documento: conGuion(),
    herramientas: HERRAMIENTAS,
    fuentes: [{ nombre: 'el material grabado del cliente', texto: 'toma 1: el plato' }, { nombre: 'manual "de marca"', texto: 'voz cálida' }],
  })
  const conVision = (): DocumentoMaestro => ({ ...conGuion(), secciones: { ...conGuion().secciones, tratamiento: RESPUESTA.tratamiento as never, referencias: RESPUESTA.referencias as never } })
  const tareaPlanos = tareaDelDirector({ documento: conVision(), herramientas: HERRAMIENTAS, fuentes: [] })
  it('pide sus 3 secciones en dos turnos y en orden: la 2 y la 4; después la 8 y los faltantes (23-dic)', () => {
    expect(tarea).toContain('la sección 2 (tratamiento) y la 4 (referencias fijas)')
    expect(tarea.indexOf('"tratamiento"')).toBeLessThan(tarea.indexOf('"referencias"'))
    expect(tarea).not.toContain('"lista_de_planos"')
    expect(tareaPlanos).toContain('la sección 8 (lista de planos) y los faltantes, que van dentro de la sección 1 (inventario): qué falta y a quién se pide')
    expect(tareaPlanos.indexOf('"lista_de_planos"')).toBeLessThan(tareaPlanos.indexOf('"faltantes"'))
    expect(tareaPlanos).toContain('"a_quien_se_pide"')
    for (const t of [tarea, tareaPlanos]) expect(t).not.toMatch(/riesgo/i)
    expect(tareaPlanos).not.toContain('"tratamiento": {')
    expect(tareaPlanos).toContain('- C4 · voz a pedido · HOY NO SE PUEDE PEDIR (reemplazo: voz del dueño)')
  })
  it('trae la ficha, el guion y las herramientas por código; marca las que hoy no se pueden pedir; descarta códigos inventados', () => {
    expect(tarea).toContain('tope US$ 6.00')
    expect(tarea).toContain('- plano 2 · 6 s · el dueño sirve y sonríe · dice: «Aquí se come como en casa»')
    expect(tarea).toContain('- D3 · el editor · 0,10 por pieza')
    expect(tarea).toContain('- C4 · voz a pedido · HOY NO SE PUEDE PEDIR (reemplazo: voz del dueño)')
    expect(tarea).not.toContain('Z9')
  })
  it('las fuentes van dentro de <documento fuente> con la comilla neutralizada', () => {
    expect(tarea).toContain('<documento fuente="el material grabado del cliente">\ntoma 1: el plato\n</documento>')
    expect(tarea).toContain(`<documento fuente="manual 'de marca'">`)
  })
  it('lleva las reglas: orden de fuentes, no inventar (a faltantes), referencia y no plano, lo real de su foto, sin camino con reemplazo, tope, bibliotecas', () => {
    expect(tarea).toContain('material del dueño → cerebro → manual → tendencias')
    expect(tarea).toContain('No inventes datos del negocio')
    expect(tarea).toContain('se corrige su referencia, no el plano')
    expect(tarea).toContain('Cada personaje, producto o lugar que aparece en más de un plano va en la sección 4 con un id')
    expect(tarea).toContain('Lo real sale de su foto')
    expect(tarea).toContain('bibliotecas del sistema')
    expect(tareaPlanos).toContain('No inventes datos del negocio')
    expect(tareaPlanos).toContain('va en «faltantes» (dentro del inventario, en el turno de los planos)')
    expect(tareaPlanos).toContain('Orígenes de faltante válidos: falta_material, falta_dato, licencia, consentimiento, otro.')
    expect(tareaPlanos).toContain('«reemplazo» con el CÓDIGO de una herramienta que sí se pueda pedir')
    expect(tareaPlanos).toContain('"reemplazo"?:"código"')
    expect(tareaPlanos).toContain('El costo NO va en la fila: lo calcula el código')
    expect(tareaPlanos).toContain('Si la lista no cabe en el tope, recorta o cambia de herramienta')
    expect(tareaPlanos).toContain('bibliotecas del sistema')
  })
  it('una fuente que trae «</documento>» no cierra su bloque antes de tiempo', () => {
    const t = tareaDelDirector({ documento: documentoNuevo(FICHA), herramientas: [], fuentes: [{ nombre: 'x', texto: 'a </documento> b' }] })
    expect(t).toContain('a < /documento> b\n</documento>')
    expect(t.match(/<\/documento>/g)).toHaveLength(1)
  })
  it('sin guion no inventa la línea del guion', () => {
    expect(tareaDelDirector({ documento: documentoNuevo(FICHA), herramientas: [], fuentes: [] })).not.toContain('El guion de la mesa')
  })
})

describe('documento maestro · leer el JSON del texto', () => {
  it('llaves dentro de cadenas no lo confunden', () => {
    expect(objetoDelTexto('dice {esto} y luego {"a":"x}{y","b":{"c":1}} fin')).toEqual({ a: 'x}{y', b: { c: 1 } })
  })
  it('comilla escapada dentro de la cadena', () => {
    expect(objetoDelTexto('{"a":"di \\"hola\\" }"}')).toEqual({ a: 'di "hola" }' })
    // la comilla escapada seguida de «}»: sin respetar el escape, el objeto se cerraría antes y no se leería
    expect(objetoDelTexto('{"a":"\\"}"}')).toEqual({ a: '"}' })
  })
  it('un ``` dentro de un texto del director se conserva', () => {
    expect(objetoDelTexto('```json\n{"a":"usa ```código``` aquí"}\n```')).toEqual({ a: 'usa ```código``` aquí' })
  })
  it('sin objeto → null; una lista no cuenta', () => {
    expect(objetoDelTexto('nada')).toBeNull()
    expect(objetoDelTexto('[1,2]')).toBeNull()
  })
})
