/**
 * Sprint 4 · CC2 · el paso `describir_clips` (código, US$ 0): lee las descripciones vigentes y arma el artefacto `descripciones`.
 */
import { describe, expect, it } from 'vitest'
import { armarDescripcion, leerDescripcion } from '../video/descripcion-de-clip'
import { armarDescripciones, leerGuardada, paraElMontajista, pasoDescribirClips } from '../video/descripciones-del-material'
import { validarPlantilla } from '../plantilla'
import { ejecutarCodigoV } from '../orquestador-video'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

const H1 = '1'.repeat(64), H2 = '2'.repeat(64)
const V1 = '11111111-1111-4111-8111-111111111111', V2 = '22222222-2222-4222-8222-222222222222'
const desc = (video_id: string, huella: string) => armarDescripcion({
  video_id, huella_del_original: huella, duracion_s: 4, tiene_audio: false, cuadros_vistos: [0.2, 1, 3],
  leida: leerDescripcion({ resumen: 'encebollado', descripcion: [{ desde: 0, hasta: 4, texto: 'plato' }], etiquetas: ['encebollado servido'], calidad: [{ desde: 3, hasta: 4, nota: 'movido' }] }),
})
const clip = (video_id: string, huella: string) => ({ video_id, nombre: `n-${video_id.slice(0, 2)}`, huella_del_original: huella })

describe('leerGuardada', () => {
  it('lee una descripcion.v1 entera', () => {
    expect(leerGuardada(JSON.stringify(desc(V1, H1)))?.resumen).toBe('encebollado')
  })
  it('lo que no es JSON, no es objeto, o no es descripcion.v1 no se adivina', () => {
    expect(leerGuardada('no es json')).toBeNull()
    expect(leerGuardada('[1]')).toBeNull()
    expect(leerGuardada(JSON.stringify({ ...desc(V1, H1), version: 'descripcion.v0' }))).toBeNull()
    expect(leerGuardada(JSON.stringify({ ...desc(V1, H1), descripcion: 'x' }))).toBeNull()
    expect(leerGuardada(JSON.stringify({ ...desc(V1, H1), duracion_s: '4' }))).toBeNull()
    const { huella_del_original: _h, ...sinHuella } = desc(V1, H1)
    expect(leerGuardada(JSON.stringify(sinHuella))).toBeNull()
  })
})

describe('armarDescripciones', () => {
  it('cada clip con su descripción vigente; el que no tiene va a sin_describir', () => {
    const a = armarDescripciones([clip(V1, H1), clip(V2, H2)], [{ video_id: V1, texto: JSON.stringify(desc(V1, H1)) }])
    expect(Object.keys(a.por_clip)).toEqual([V1])
    expect(a.sin_describir).toEqual([{ video_id: V2, nombre: 'n-22', motivo: 'no_hay' }])
  })
  it('una descripción de otra versión del original no vale', () => {
    const a = armarDescripciones([clip(V1, H1)], [{ video_id: V1, texto: JSON.stringify(desc(V1, H2)) }])
    expect(a.sin_describir[0].motivo).toBe('otra_version')
  })
  it('entre varias, vale la de la huella vigente (sin importar mayúsculas)', () => {
    const a = armarDescripciones([clip(V1, H1.toUpperCase())], [{ video_id: V1, texto: JSON.stringify(desc(V1, H2)) }, { video_id: V1, texto: JSON.stringify(desc(V1, H1)) }])
    expect(a.por_clip[V1].huella_del_original).toBe(H1)
    expect(a.sin_describir).toEqual([])
  })
  it('una guardada ilegible no vale', () => {
    expect(armarDescripciones([clip(V1, H1)], [{ video_id: V1, texto: '{' }]).sin_describir[0].motivo).toBe('ilegible')
  })
  it('una guardada bajo este clip pero que dice ser de otro no vale', () => {
    expect(armarDescripciones([clip(V1, H1)], [{ video_id: V1, texto: JSON.stringify(desc(V2, H1)) }]).sin_describir[0].motivo).toBe('otro_clip')
  })
})

describe('paraElMontajista', () => {
  const a = armarDescripciones([clip(V1, H1), clip(V2, H2)], [{ video_id: V1, texto: JSON.stringify(desc(V1, H1)) }])
  it('da los campos de CC2 que lee el montajista', () => {
    expect(paraElMontajista(a, V1)).toEqual({ descripcion: [{ desde: 0, hasta: 4, texto: 'plato' }], resumen: 'encebollado', etiquetas: ['encebollado servido'], calidad: [{ desde: 3, hasta: 4, nota: 'movido' }] })
  })
  it('sin descripción, tramos vacíos (nunca inventados)', () => {
    expect(paraElMontajista(a, V2)).toEqual({ descripcion: [] })
  })
})

describe('pasoDescribirClips · el paso de video_grabado (US$ 0, solo lee)', () => {
  const material = (clips: unknown[]) => ({ client_id: 'cli', estado_del_motor: { pasos_ejecutados: 4, artefactos: { material_grabado: { datos: { clips } } } } } as never)
  const lector = (derivados: Array<{ video_id: string; texto: string }>, espia?: unknown[]) => ({ derivados: { leer: async (p: unknown) => { espia?.push(p); return { ok: true as const, derivados } } } })

  it('pide al lector SOLO las descripciones de los clips del material y arma el artefacto, sin ficha si están todas', async () => {
    const espia: unknown[] = []
    const r = await pasoDescribirClips(lector([{ video_id: V1, texto: JSON.stringify(desc(V1, H1)) }], espia), material([clip(V1, H1)]))
    expect(espia).toEqual([{ client_id: 'cli', video_ids: [V1], tipo: 'descripcion' }])
    expect(r.res.costo_usd).toBe(0)
    expect(Object.keys((r.res.artefacto as { por_clip: object }).por_clip)).toEqual([V1])
    expect(r.res.fichas).toBeUndefined()
    expect(r.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: 'descripciones' })
  })
  it('los clips sin descripción salen nombrados en una ficha de sugerencia (nunca frena)', async () => {
    const r = await pasoDescribirClips(lector([]), material([clip(V1, H1), clip(V2, H2)]))
    expect((r.res.artefacto as { sin_describir: unknown[] }).sin_describir).toHaveLength(2)
    expect(r.res.fichas?.[0]).toMatchObject({ gravedad: 'sugerencia', donde: 'descripciones' })
    expect(r.res.fichas?.[0].que).toContain('2 clips salen sin descripción')
    expect(r.res.fichas?.[0].que).toContain('n-11 (todavía no se describió)')
  })
  it('sin lector conectado: todos sin describir, con el motivo, sin lanzar', async () => {
    const r = await pasoDescribirClips({}, material([clip(V1, H1)]))
    expect((r.res.artefacto as { sin_describir: Array<{ motivo: string }> }).sin_describir[0].motivo).toBe('sin_lector')
    expect(r.res.fichas?.[0].que).toContain('no está conectado')
  })
  it('si el lector falla o lanza: igual, con el error en la ficha', async () => {
    const falla = await pasoDescribirClips({ derivados: { leer: async () => ({ ok: false as const, error: 'cerebro 502' }) } }, material([clip(V1, H1)]))
    expect(falla.res.fichas?.[0].que).toContain('cerebro 502')
    const lanza = await pasoDescribirClips({ derivados: { leer: async () => { throw new Error('se cayó') } } }, material([clip(V1, H1)]))
    expect(lanza.res.fichas?.[0].que).toContain('se cayó')
  })
  it('un clip sin huella válida no se busca y sale sin describir (nunca toma la descripción de otra versión)', async () => {
    const espia: unknown[] = []
    const r = await pasoDescribirClips(lector([{ video_id: V1, texto: JSON.stringify(desc(V1, H1)) }], espia), material([{ video_id: V1, nombre: 'sin', huella_del_original: 'abc' }]))
    expect(espia).toEqual([])
    expect((r.res.artefacto as { sin_describir: Array<{ motivo: string }> }).sin_describir).toEqual([{ video_id: V1, nombre: 'sin', motivo: 'sin_huella' }])
  })
  it('sin material no hay nada que leer ni ficha', async () => {
    const r = await pasoDescribirClips(lector([]), { client_id: 'cli', estado_del_motor: { pasos_ejecutados: 1, artefactos: {} } } as never)
    expect(r.res.artefacto).toEqual({ por_clip: {}, sin_describir: [] })
    expect(r.res.fichas).toBeUndefined()
  })
})

describe('#1360 · reparos de CC5', () => {
  it('m6 · la huella se compara sin importar mayúsculas, en los dos sentidos (hex con letras)', () => {
    const HA = 'ab'.repeat(32)
    const deMaterialEnMayus = armarDescripciones([clip(V1, HA.toUpperCase())], [{ video_id: V1, texto: JSON.stringify(desc(V1, HA)) }])
    expect(Object.keys(deMaterialEnMayus.por_clip)).toEqual([V1])
    const guardadaEnMayus = armarDescripciones([clip(V1, HA)], [{ video_id: V1, texto: JSON.stringify(desc(V1, HA.toUpperCase())) }])
    expect(Object.keys(guardadaEnMayus.por_clip)).toEqual([V1])
  })

  it('m10 · `describir_clips` está registrada: una plantilla que la nombra no la reclama (control: una inventada sí)', () => {
    const pl = (funcion: string) => ({ tipo: 't', familia: 'f', clase: 'video', limites: { tope_encargo_usd: 1 }, pasos: [{ clave: 'descripciones', tipo: 'codigo', quien: 'sala', funcion, condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: 'descripciones', tope_usd: 0 }] }) as unknown as Plantilla
    expect(validarPlantilla(pl('describir_clips')).filter((x) => x.includes('no registrada'))).toEqual([])
    expect(validarPlantilla(pl('funcion_inventada_cc2')).some((x) => x.includes('«funcion_inventada_cc2» no registrada'))).toBe(true)
  })

  it('m9 · el despacho de video corre el paso: deja `descripciones` a US$ 0, no «sin implementar»', async () => {
    const enc = { client_id: 'cli', dry_run: true, estado_del_motor: { pasos_ejecutados: 2, gasto_usd: 0, artefactos: { material_grabado: { datos: { clips: [clip(V1, H1)] } } } } } as unknown as Encargo
    const paso = { clave: 'descripciones', tipo: 'codigo', quien: 'sala', funcion: 'describir_clips', condicion: { tipo: 'siempre' }, entrada: ['material_grabado'], salida_artefacto: 'descripciones', tope_usd: 0 } as unknown as Paso
    const P = { derivados: { leer: async () => ({ ok: true as const, derivados: [{ video_id: V1, texto: JSON.stringify(desc(V1, H1)) }] }) } } as unknown as Puertos
    const s = await ejecutarCodigoV(P, enc, {} as Plantilla, paso)
    expect(s.fallido).toBeUndefined()
    expect(s.res.costo_usd).toBe(0)
    expect(Object.keys((s.res.artefacto as { por_clip: object }).por_clip)).toEqual([V1])
  })
})
