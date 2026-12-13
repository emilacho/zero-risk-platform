/**
 * Sprint 4 · CC2 · el paso `describir_clips` (código, US$ 0): lee las descripciones vigentes y arma el artefacto `descripciones`.
 */
import { describe, expect, it } from 'vitest'
import { armarDescripcion, leerDescripcion } from '../video/descripcion-de-clip'
import { armarDescripciones, leerGuardada, paraElMontajista } from '../video/descripciones-del-material'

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
