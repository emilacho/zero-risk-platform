/**
 * 16-dic · Sprint 5 noche (CC3) · la sección 3 del documento maestro (`referencias.v1`): cada regla, con datos simulados (US$ 0).
 */
import { describe, expect, it } from 'vitest'
import {
  MAX_IMAGENES_POR_ELEMENTO, PLANOS_PARA_LAMINA, VERSION_DE_REFERENCIAS, corregirReferencia, declaradoDesdeElContrato, estadoDelContrato, fijarElemento, fijarReferencias, fijarSeccion3, imagenesDelPlano,
  type ElementoDeclarado, type FotoHallada,
} from '../referencias'
import { ESTADOS_DE_LA_REFERENCIA, VERSION_DEL_DOCUMENTO_MAESTRO, type ReferenciasFijadas } from '../contrato'
import { validarDocumento } from '../validar'

const A = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const FOTOS: Record<string, FotoHallada> = {
  'foto:encebollado': { url: `${A}/f/encebollado.jpg` },
  'foto:local': { url: `${A}/f/local.jpg` },
  'foto:local2': { url: `${A}/f/local2.jpg` },
  'foto:andres': { url: `${A}/f/andres.jpg`, con_permiso: true, permiso_id: 'p1' },
  'foto:andres-viejo': { url: `${A}/f/andres-viejo.jpg`, con_permiso: false },
  'foto:mala': { url: 'http://no-https/x.jpg' },
}
const buscar = (id: string) => FOTOS[id] ?? null
const el = (o: Partial<ElementoDeclarado> & Pick<ElementoDeclarado, 'id'>): ElementoDeclarado => ({ nombre: o.id, tipo: 'personaje', real: false, fuente: 'kit', planos: [1, 2], ...o })

describe('fijar un elemento: lo real sale de su foto, lo creado de su lámina, y nada real se inventa', () => {
  it('con fotos del dueño (o del cerebro, o material grabado): fijada con sus imágenes, sin repetir, hasta el tope', () => {
    for (const fuente of ['fotos_propias', 'cerebro', 'material_grabado'] as const) {
      const r = fijarElemento(el({ id: 'plato', tipo: 'producto', real: true, fuente, fotos_ids: ['foto:encebollado', 'foto:encebollado'] }), buscar)
      expect(r).toMatchObject({ estado: 'fijada', imagenes: [`${A}/f/encebollado.jpg`], fotos_no_halladas: [], version: 0 })
    }
    const muchas: Record<string, FotoHallada> = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`f${i}`, { url: `${A}/f/${i}.jpg` }]))
    const r = fijarElemento(el({ id: 'local', tipo: 'lugar', real: true, fuente: 'fotos_propias', fotos_ids: Object.keys(muchas) }), (id) => muchas[id] ?? null)
    expect(MAX_IMAGENES_POR_ELEMENTO).toBe(4)
    expect(r.imagenes).toHaveLength(4)
  })
  it('foto nombrada que no existe (o no es https): se declara, no se inventa', () => {
    const r = fijarElemento(el({ id: 'local', tipo: 'lugar', real: true, fuente: 'fotos_propias', fotos_ids: ['foto:local', 'foto:nada', 'foto:mala'] }), buscar)
    expect(r).toMatchObject({ estado: 'fijada', imagenes: [`${A}/f/local.jpg`], fotos_no_halladas: ['foto:nada', 'foto:mala'] })
  })
  it('🔴 algo REAL sin foto queda en «falta material» (se pide al dueño), aunque el director pida lámina', () => {
    const sinFoto = fijarElemento(el({ id: 'ceviche', tipo: 'producto', real: true, fuente: 'fotos_propias', fotos_ids: ['foto:nada'] }), buscar)
    expect(sinFoto).toMatchObject({ estado: 'falta_material', imagenes: [], fotos_no_halladas: ['foto:nada'] })
    expect(sinFoto.motivo).toMatch(/pedirla al dueño/)
    const conLamina = fijarElemento(el({ id: 'ceviche', tipo: 'producto', real: true, fuente: 'kit' }), buscar, `${A}/kit/ceviche.png`)
    expect(conLamina).toMatchObject({ estado: 'falta_material', imagenes: [] })
    expect(conLamina.motivo).toMatch(/lo real no se dibuja/)
  })
  it('🔴 persona real: solo sus fotos CON permiso (y se anota cuál); sin permiso no sale; sin fotos, ni lámina ni clon', () => {
    const ok = fijarElemento(el({ id: 'andres', real: true, persona_real: true, fuente: 'fotos_propias', fotos_ids: ['foto:andres', 'foto:andres-viejo'] }), buscar)
    expect(ok).toMatchObject({ estado: 'fijada', imagenes: [`${A}/f/andres.jpg`], permisos: ['p1'] })
    const sinPermiso = fijarElemento(el({ id: 'andres', real: true, persona_real: true, fuente: 'fotos_propias', fotos_ids: ['foto:andres-viejo'] }), buscar)
    expect(sinPermiso).toMatchObject({ estado: 'sin_permiso', imagenes: [] })
    const sinFotos = fijarElemento(el({ id: 'andres', real: true, persona_real: true, fuente: 'kit' }), buscar, `${A}/kit/andres.png`)
    expect(sinFotos).toMatchObject({ estado: 'falta_material', imagenes: [] })
    expect(sinFotos.motivo).toMatch(/no se dibuja ni se clona/)
  })
  it('creado: con su lámina ya hecha, fijada; sin ella, «por generar» si vuelve en 2 planos o más; en 1 plano, solo su descripción', () => {
    expect(PLANOS_PARA_LAMINA).toBe(2)
    expect(fijarElemento(el({ id: 'gaviota', planos: [1, 3] }), buscar, `${A}/kit/gaviota.png`)).toMatchObject({ estado: 'fijada', imagenes: [`${A}/kit/gaviota.png`] })
    expect(fijarElemento(el({ id: 'gaviota', planos: [3, 1, 3] }), buscar)).toMatchObject({ estado: 'por_generar', imagenes: [], planos: [1, 3] })
    expect(fijarElemento(el({ id: 'gaviota', planos: [2] }), buscar)).toMatchObject({ estado: 'solo_descripcion', imagenes: [] })
    // una lámina que no es https no cuenta
    expect(fijarElemento(el({ id: 'gaviota' }), buscar, 'http://x/y.png')).toMatchObject({ estado: 'por_generar' })
    // con fuente «kit», las fotos nombradas NO cuentan: lo creado sale de su lámina, no de una foto suelta
    expect(fijarElemento(el({ id: 'gaviota', fotos_ids: ['foto:local'] }), buscar)).toMatchObject({ estado: 'por_generar', imagenes: [] })
    // creado con fotos de base (fuente fotos_propias): si están, se usan
    expect(fijarElemento(el({ id: 'mesa', tipo: 'lugar', fuente: 'fotos_propias', fotos_ids: ['foto:local'] }), buscar)).toMatchObject({ estado: 'fijada' })
  })
})

describe('la sección 3 completa y lo que va a Riesgos', () => {
  const declarados: ElementoDeclarado[] = [
    el({ id: 'plato', tipo: 'producto', real: true, fuente: 'fotos_propias', fotos_ids: ['foto:encebollado'], planos: [1, 2] }),
    el({ id: 'local', tipo: 'lugar', real: true, fuente: 'cerebro', fotos_ids: ['foto:local'], planos: [2, 3] }),
    el({ id: 'ceviche', tipo: 'producto', real: true, fuente: 'fotos_propias', fotos_ids: [], planos: [3] }),
    el({ id: 'andres', real: true, persona_real: true, fuente: 'fotos_propias', fotos_ids: ['foto:andres-viejo'], planos: [1] }),
    el({ id: 'gaviota', planos: [1, 3] }),
    el({ id: 'plato', nombre: 'otro plato', planos: [4] }),
  ]
  it('versión, un estado por elemento y los riesgos en palabras (un id repetido vale la primera vez)', () => {
    const r = fijarReferencias({ declarados, buscarFoto: buscar })
    expect(r.version).toBe(VERSION_DE_REFERENCIAS)
    expect(VERSION_DE_REFERENCIAS).toBe('referencias.v1')
    expect(r.elementos.map((e) => [e.id, e.estado])).toEqual([['plato', 'fijada'], ['local', 'fijada'], ['ceviche', 'falta_material'], ['andres', 'sin_permiso'], ['gaviota', 'por_generar']])
    expect(r.riesgos).toHaveLength(3)
    expect(r.riesgos[0]).toMatch(/^«ceviche» \(producto\): falta material/)
    expect(r.riesgos[1]).toMatch(/^«andres»: sus fotos no tienen permiso vigente/)
    expect(r.riesgos[2]).toBe('«otro plato»: el id «plato» se declaró dos veces; vale la primera')
  })
  it('las láminas ya hechas entran por id', () => {
    const r = fijarReferencias({ declarados, buscarFoto: buscar, laminas: { gaviota: `${A}/kit/gaviota.png` } })
    expect(r.elementos.find((e) => e.id === 'gaviota')).toMatchObject({ estado: 'fijada', imagenes: [`${A}/kit/gaviota.png`] })
  })
  it('🔴 cada plano recibe las imágenes de TODO lo fijado que sale en él: personaje, producto Y lugar ', () => {
    const r = fijarReferencias({ declarados, buscarFoto: buscar, laminas: { gaviota: `${A}/kit/gaviota.png` } })
    expect(imagenesDelPlano(r, 1)).toEqual([`${A}/f/encebollado.jpg`, `${A}/kit/gaviota.png`])
    expect(imagenesDelPlano(r, 2)).toEqual([`${A}/f/encebollado.jpg`, `${A}/f/local.jpg`])
    expect(imagenesDelPlano(r, 3)).toEqual([`${A}/f/local.jpg`, `${A}/kit/gaviota.png`])
    expect(imagenesDelPlano(r, 9)).toEqual([])
    expect(imagenesDelPlano(r, 3, 1)).toEqual([`${A}/f/local.jpg`])
  })
  it('🔴 corregir EN LA REFERENCIA: cambia solo ese elemento, sube su versión y devuelve SOLO los planos que lo usan', () => {
    const r = fijarReferencias({ declarados, buscarFoto: buscar })
    const c = corregirReferencia(r, 'local', { fotos_ids: ['foto:local2'] }, buscar, declarados)
    expect(c.planos_a_rehacer).toEqual([2, 3])
    const local = c.referencias.elementos.find((e) => e.id === 'local')!
    expect(local).toMatchObject({ estado: 'fijada', imagenes: [`${A}/f/local2.jpg`], version: 1 })
    // los demás, intactos
    expect(c.referencias.elementos.filter((e) => e.id !== 'local')).toEqual(r.elementos.filter((e) => e.id !== 'local'))
    // una lámina nueva para un creado
    const g = corregirReferencia(r, 'gaviota', { lamina: `${A}/kit/gaviota-2.png` }, buscar, declarados)
    expect(g.planos_a_rehacer).toEqual([1, 3])
    expect(g.referencias.elementos.find((e) => e.id === 'gaviota')).toMatchObject({ estado: 'fijada', version: 1 })
    // id que no existe: nada cambia
    expect(corregirReferencia(r, 'nadie', { fotos_ids: ['foto:local'] }, buscar, declarados)).toEqual({ referencias: r, planos_a_rehacer: [] })
    // corregir lo que faltaba saca el riesgo
    const cev = corregirReferencia(r, 'ceviche', { fotos_ids: ['foto:encebollado'] }, buscar, declarados)
    expect(cev.referencias.riesgos.some((x) => x.includes('ceviche'))).toBe(false)
  })
})

describe('el enlace con el contrato de CC1: lee las secciones 3 y 5, llena estado y lámina, y el documento sigue siendo válido', () => {
  const sec3: ReferenciasFijadas = { elementos: [
    { id: 'plato', tipo: 'producto', nombre: 'el encebollado', origen: 'material_del_dueno', detalle: 'foto:encebollado' },
    { id: 'local', tipo: 'lugar', nombre: 'el local', origen: 'cerebro', detalle: 'foto:local' },
    { id: 'ceviche', tipo: 'producto', nombre: 'el ceviche', origen: 'material_del_dueno' },
    { id: 'andres', tipo: 'personaje', nombre: 'Andrés', origen: 'material_del_dueno', detalle: 'foto:andres-viejo' },
    { id: 'gaviota', tipo: 'personaje', nombre: 'la gaviota', origen: 'creado', herramienta: 'A3', quien_crea: { quien: 'A3', como: 'lámina del kit de personaje' } },
    { id: 'ola', tipo: 'lugar', nombre: 'la ola', origen: 'creado', quien_crea: { quien: 'A1', como: 'por su descripción en el plano' } },
  ] }
  const filas = [{ plano: 1, referencias: ['plato', 'andres', 'gaviota'] }, { plano: 2, referencias: ['plato', 'local'] }, { plano: 3, referencias: ['local', 'ceviche', 'gaviota', 'ola'] }]
  it('los planos de cada elemento salen de la sección 5; el origen dice si es real; el detalle es la foto', () => {
    expect(declaradoDesdeElContrato(sec3.elementos[0], filas)).toEqual({ id: 'plato', nombre: 'el encebollado', tipo: 'producto', real: true, fuente: 'fotos_propias', fotos_ids: ['foto:encebollado'], planos: [1, 2] })
    expect(declaradoDesdeElContrato(sec3.elementos[1], filas)).toMatchObject({ real: true, fuente: 'cerebro', planos: [2, 3] })
    expect(declaradoDesdeElContrato(sec3.elementos[4], filas)).toMatchObject({ real: false, fuente: 'kit', fotos_ids: [], planos: [1, 3] })
    expect(declaradoDesdeElContrato(sec3.elementos[3], filas, { persona_real: true })).toMatchObject({ persona_real: true })
    // lo creado nunca es persona real; las fotos pasadas ganan al detalle
    expect('persona_real' in declaradoDesdeElContrato(sec3.elementos[4], filas, { persona_real: true })).toBe(false)
    expect(declaradoDesdeElContrato(sec3.elementos[0], filas, { fotos_ids: ['foto:local'] }).fotos_ids).toEqual(['foto:local'])
    expect(declaradoDesdeElContrato(sec3.elementos[0], [{ plano: 4, referencias: undefined as never }]).planos).toEqual([])
  })
  it('🔴 llena estado, lámina e imágenes con los 5 estados del contrato, sin tocar lo que escribió el director', () => {
    const r = fijarSeccion3({ referencias: sec3, filas, buscarFoto: buscar, personas_reales: ['andres'] })
    expect(r.referencias.elementos.map((e) => [e.id, e.estado, e.lamina])).toEqual([
      ['plato', 'fijada', `${A}/f/encebollado.jpg`],
      ['local', 'fijada', `${A}/f/local.jpg`],
      ['ceviche', 'falta_material', null],
      ['andres', 'sin_permiso', null],
      ['gaviota', 'por_generar', null],
      ['ola', 'solo_descripcion', null],
    ])
    // una sola imagen: va en `lamina` y no hay `imagenes`; sin imágenes, tampoco
    expect(r.referencias.elementos[0]).not.toHaveProperty('imagenes')
    expect(r.referencias.elementos[2]).not.toHaveProperty('imagenes')
    // varias: la primera en `lamina`, el resto en `imagenes` (contrato)
    const dos = fijarSeccion3({ referencias: { elementos: [{ id: 'local', tipo: 'lugar', nombre: 'el local', origen: 'material_del_dueno', fotos_ids: ['foto:local', 'foto:local2'] }] }, filas, buscarFoto: buscar })
    expect(dos.referencias.elementos[0]).toMatchObject({ estado: 'fijada', lamina: `${A}/f/local.jpg`, imagenes: [`${A}/f/local2.jpg`] })
    expect(r.detalle.elementos.map((e) => e.estado)).toEqual(['fijada', 'fijada', 'falta_material', 'sin_permiso', 'por_generar', 'solo_descripcion'])
    expect(r.referencias.elementos[4]).toMatchObject({ herramienta: 'A3', origen: 'creado', nombre: 'la gaviota' })
    expect(sec3.elementos[0]).not.toHaveProperty('estado')
    for (const e of r.referencias.elementos) expect(ESTADOS_DE_LA_REFERENCIA).toContain(e.estado)
    expect(r.detalle.riesgos).toHaveLength(2)
  })
  it('los 5 estados pasan tal cual al contrato (#1383)', () => {
    const todos = ['fijada', 'por_generar', 'falta_material', 'sin_permiso', 'solo_descripcion'] as const
    expect(todos.map((e) => estadoDelContrato(e))).toEqual([...todos])
    expect([...ESTADOS_DE_LA_REFERENCIA]).toEqual([...todos])
  })
  it('🔴 los campos del contrato (#1383): planos, fotos y persona real que trae el elemento se usan', () => {
    const e = { id: 'andres', tipo: 'personaje' as const, nombre: 'Andrés', origen: 'material_del_dueno' as const, planos: [7], fotos_ids: ['foto:andres'], persona_real: true }
    expect(declaradoDesdeElContrato(e, filas)).toMatchObject({ persona_real: true, fotos_ids: ['foto:andres'], planos: [7, 1] })
    // lo pasado por id gana a lo del elemento
    expect(declaradoDesdeElContrato(e, filas, { fotos_ids: ['foto:andres-viejo'] }).fotos_ids).toEqual(['foto:andres-viejo'])
    // persona_real en algo creado no cuenta
    expect('persona_real' in declaradoDesdeElContrato({ ...e, origen: 'creado' }, filas)).toBe(false)
    // sin la lista de personas, la marca del elemento basta para exigir permiso
    const r = fijarSeccion3({ referencias: { elementos: [{ ...e, fotos_ids: ['foto:andres-viejo'] }] }, filas, buscarFoto: buscar })
    expect(r.referencias.elementos[0]).toMatchObject({ estado: 'sin_permiso', lamina: null })
    expect(r.detalle.elementos[0].planos).toEqual([1, 7])
  })
  it('las láminas y las fotos por id entran; un id repetido conserva su fila sin estado', () => {
    const r = fijarSeccion3({ referencias: { elementos: [...sec3.elementos, { id: 'plato', tipo: 'producto', nombre: 'otro', origen: 'creado' }] }, filas, buscarFoto: buscar, laminas: { gaviota: `${A}/kit/g.png` }, fotos: { ceviche: ['foto:encebollado'] } })
    expect(r.referencias.elementos.find((e) => e.id === 'gaviota')).toMatchObject({ estado: 'fijada', lamina: `${A}/kit/g.png` })
    expect(r.referencias.elementos.find((e) => e.id === 'ceviche')).toMatchObject({ estado: 'fijada' })
    expect(r.referencias.elementos[6]).toEqual({ id: 'plato', tipo: 'producto', nombre: 'otro', origen: 'creado' })
    // sin la lista de personas reales, Andrés es real pero no persona: sus fotos sin permiso igual se usan como foto del dueño
    expect(r.referencias.elementos.find((e) => e.id === 'andres')).toMatchObject({ estado: 'fijada' })
  })
  it('🔴 el documento con la sección 3 fijada pasa la validación del contrato', () => {
    const r = fijarSeccion3({ referencias: sec3, filas, buscarFoto: buscar, personas_reales: ['andres'] })
    const problemas = validarDocumento({ version: VERSION_DEL_DOCUMENTO_MAESTRO, secciones: { referencias: r.referencias } }).problemas
    expect(problemas.filter((x) => x.startsWith('3 '))).toEqual([])
  })
})

describe('🟡 de CC7 a #1382 (21:45Z): los 6 sabotajes que sobrevivían', () => {
  it('🔴 y19 · persona real con una foto que NO dice si tiene permiso (`con_permiso` ausente) → sin permiso: no sale', () => {
    const fotos: Record<string, FotoHallada> = { 'foto:sin-dato': { url: `${A}/f/sin-dato.jpg` } }
    const r = fijarElemento(el({ id: 'andres', real: true, persona_real: true, fuente: 'fotos_propias', fotos_ids: ['foto:sin-dato'] }), (id) => fotos[id] ?? null)
    expect(r).toMatchObject({ estado: 'sin_permiso', imagenes: [] })
  })
  it('🔴 y17 · corregir la DESCRIPCIÓN la cambia y sube la versión', () => {
    const declarados = [el({ id: 'gaviota', descripcion: 'gaviota blanca', planos: [1, 3] })]
    const r = fijarReferencias({ declarados, buscarFoto: buscar })
    const c = corregirReferencia(r, 'gaviota', { descripcion: 'gaviota gris con pico naranja' }, buscar, declarados)
    expect(c.referencias.elementos[0]).toMatchObject({ descripcion: 'gaviota gris con pico naranja', version: 1 })
    expect(c.planos_a_rehacer).toEqual([1, 3])
  })
  it('🔴 y16 · en el contrato, con 2 fotos o más, la lámina es la PRIMERA', () => {
    const r = fijarSeccion3({ referencias: { elementos: [{ id: 'local', tipo: 'lugar', nombre: 'el local', origen: 'material_del_dueno' }] }, filas: [{ plano: 1, referencias: ['local'] }], buscarFoto: buscar, fotos: { local: ['foto:local', 'foto:local2'] } })
    expect(r.referencias.elementos[0].lamina).toBe(`${A}/f/local.jpg`)
  })
  it('y8 · dos fotos con el mismo permiso: el permiso se anota UNA vez', () => {
    const fotos: Record<string, FotoHallada> = { a: { url: `${A}/f/a.jpg`, con_permiso: true, permiso_id: 'p1' }, b: { url: `${A}/f/b.jpg`, con_permiso: true, permiso_id: 'p1' } }
    const r = fijarElemento(el({ id: 'andres', real: true, persona_real: true, fuente: 'fotos_propias', fotos_ids: ['a', 'b'] }), (id) => fotos[id] ?? null)
    expect(r.permisos).toEqual(['p1'])
    expect(r.imagenes).toHaveLength(2)
  })
  it('y4 · los planos válidos son enteros desde 1: el 0, los negativos y los decimales no cuentan', () => {
    expect(fijarElemento(el({ id: 'gaviota', planos: [0, -1, 1.5, 2, 2] }), buscar).planos).toEqual([2])
  })
  it('y2 · algo creado en un solo plano con fotos nombradas que no existen: va por su descripción Y lo dice en Riesgos', () => {
    const r = fijarReferencias({ declarados: [el({ id: 'mesa', nombre: 'la mesa', tipo: 'lugar', fuente: 'fotos_propias', fotos_ids: ['foto:nada'], planos: [2] })], buscarFoto: buscar })
    expect(r.elementos[0]).toMatchObject({ estado: 'solo_descripcion', fotos_no_halladas: ['foto:nada'] })
    expect(r.riesgos).toEqual(['«la mesa»: las fotos foto:nada no existen; va solo por su descripción'])
  })
})

describe('🟡 de CC5 a #1385 (22:38Z): datos con forma inesperada no rompen ni cuentan de más', () => {
  const base = { id: 'plato', tipo: 'producto' as const, nombre: 'el encebollado', origen: 'material_del_dueno' as const, detalle: 'foto:encebollado' }
  it('r7 · `planos` que no es lista (p. ej. un número): no se rompe y cuenta solo los planos de las filas', () => {
    const d = declaradoDesdeElContrato({ ...base, planos: 7 as never }, [{ plano: 2, referencias: ['plato'] }])
    expect(d.planos).toEqual([2])
  })
  it('r8 · una fila con `referencias` en texto no cuenta para un id que ese texto contiene («platos» no es «plato»)', () => {
    const d = declaradoDesdeElContrato(base, [{ plano: 1, referencias: 'platos' as never }, { plano: 3, referencias: ['plato'] }])
    expect(d.planos).toEqual([3])
  })
})
