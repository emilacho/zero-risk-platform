/**
 * Sprint 4 · CC3 · el paso `leer_transcripciones` (código, US$ 0): lee las transcripciones vigentes y arma el artefacto `transcripciones`.
 */
import { describe, expect, it } from 'vitest'
import { armarTranscripcion, type TranscripcionV1 } from '../video/transcripcion-de-clips'
import { armarTranscripciones, leerTranscripcionGuardada, pasoLeerTranscripciones, transcripcionParaElMontajista } from '../video/transcripciones-del-material'
import { FUNCIONES_REGISTRADAS, validarPlantilla } from '../plantilla'
import { ejecutarCodigoV } from '../orquestador-video'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import { materialParaElMontajista } from '../video/montajista'

const H1 = '1'.repeat(64), H2 = '2'.repeat(64)
const V1 = '11111111-1111-4111-8111-111111111111', V2 = '22222222-2222-4222-8222-222222222222'
const trans = (video_id: string, huella: string, conVoz = true): TranscripcionV1 => {
  const r = armarTranscripcion({ video_id, huella_del_original: huella, idioma: 'es', duracion_s: 6, tiene_audio: conVoz },
    conVoz ? { palabras: [{ word: 'Oye', start: 1, end: 1.3 }, { word: 'hermano.', start: 1.3, end: 1.8 }], inicio_de_voz: 1, texto_oido: 'Oye hermano.' } : null)
  if (!r.ok) throw new Error('fixture')
  return r.transcripcion
}
const clip = (video_id: string, huella: string) => ({ video_id, nombre: `n-${video_id.slice(0, 2)}`, huella_del_original: huella })
const g = (video_id: string, t: TranscripcionV1) => ({ video_id, texto: JSON.stringify(t) })

describe('leerTranscripcionGuardada', () => {
  it('lee una transcripcion.v1 entera (con voz y sin voz)', () => {
    expect(leerTranscripcionGuardada(JSON.stringify(trans(V1, H1)))?.transcripcion).toEqual([{ desde: 1, hasta: 1.8, texto: 'Oye hermano.' }])
    expect(leerTranscripcionGuardada(JSON.stringify(trans(V1, H1, false)))?.palabras).toEqual([])
  })
  it('lo que no es JSON, no es objeto, o no es transcripcion.v1 bien formada no se adivina', () => {
    const t = trans(V1, H1)
    expect(leerTranscripcionGuardada('no es json')).toBeNull()
    expect(leerTranscripcionGuardada('[1]')).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, version: 'transcripcion.v0' }))).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, transcripcion: 'x' }))).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, palabras: [{ desde: 'a', hasta: 1, texto: 'x' }] }))).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, transcripcion: [{ desde: 0, hasta: 1 }] }))).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, duracion_s: '6' }))).toBeNull()
    expect(leerTranscripcionGuardada(JSON.stringify({ ...t, tiene_audio: 'si' }))).toBeNull()
    const { huella_del_original: _h, ...sinHuella } = t
    expect(leerTranscripcionGuardada(JSON.stringify(sinHuella))).toBeNull()
  })
})

describe('armarTranscripciones', () => {
  it('cada clip con su transcripción vigente; el que no tiene va a sin_transcribir', () => {
    const a = armarTranscripciones([clip(V1, H1), clip(V2, H2)], [g(V1, trans(V1, H1))])
    expect(Object.keys(a.por_clip)).toEqual([V1])
    expect(a.sin_transcribir).toEqual([{ video_id: V2, nombre: 'n-22', motivo: 'no_hay' }])
  })
  it('un clip SIN VOZ tiene transcripción válida: no va a sin_transcribir', () => {
    const a = armarTranscripciones([clip(V1, H1)], [g(V1, trans(V1, H1, false))])
    expect(a.sin_transcribir).toEqual([])
    expect(a.por_clip[V1].inicio_de_voz).toBeNull()
  })
  it('una transcripción de otra versión del original no vale', () => {
    expect(armarTranscripciones([clip(V1, H1)], [g(V1, trans(V1, H2))]).sin_transcribir[0].motivo).toBe('otra_version')
  })
  it('entre varias, vale la de la huella vigente (sin importar mayúsculas)', () => {
    const a = armarTranscripciones([clip(V1, H1.toUpperCase())], [g(V1, trans(V1, H2)), g(V1, trans(V1, H1))])
    expect(a.por_clip[V1].huella_del_original).toBe(H1)
    expect(a.sin_transcribir).toEqual([])
  })
  it('una guardada ilegible no vale; una bajo este clip que dice ser de otro tampoco', () => {
    expect(armarTranscripciones([clip(V1, H1)], [{ video_id: V1, texto: '{' }]).sin_transcribir[0].motivo).toBe('ilegible')
    expect(armarTranscripciones([clip(V1, H1)], [g(V1, trans(V2, H1))]).sin_transcribir[0].motivo).toBe('otro_clip')
  })
})

describe('transcripcionParaElMontajista', () => {
  const a = armarTranscripciones([clip(V1, H1), clip(V2, H2)], [g(V1, trans(V1, H1))])
  it('da los campos acordados con CC1: frases, palabras, texto oído, inicio de voz y lo medido por ffprobe', () => {
    expect(transcripcionParaElMontajista(a, V1)).toEqual({
      transcripcion: [{ desde: 1, hasta: 1.8, texto: 'Oye hermano.' }],
      palabras: [{ desde: 1, hasta: 1.3, texto: 'Oye' }, { desde: 1.3, hasta: 1.8, texto: 'hermano.' }],
      texto_oido: 'Oye hermano.', inicio_de_voz: 1, duracion_s: 6, tiene_audio: true,
    })
  })
  it('sin transcripción, listas vacías (nunca inventadas)', () => {
    expect(transcripcionParaElMontajista(a, V2)).toEqual({ transcripcion: [], palabras: [], texto_oido: null, inicio_de_voz: null })
  })
})

describe('pasoLeerTranscripciones · el paso de video_grabado (US$ 0, solo lee)', () => {
  const material = (clips: unknown[]) => ({ client_id: 'cli', estado_del_motor: { pasos_ejecutados: 4, artefactos: { material_grabado: { datos: { clips } } } } } as never)
  const lector = (derivados: Array<{ video_id: string; texto: string }>, espia?: unknown[]) => ({ derivados: { leer: async (p: unknown) => { espia?.push(p); return { ok: true as const, derivados } } } })

  it('está registrada como función de código', () => {
    expect(FUNCIONES_REGISTRADAS).toContain('leer_transcripciones')
  })
  it('pide al lector único SOLO las transcripciones de los clips del material y arma el artefacto, sin ficha si están todas', async () => {
    const espia: unknown[] = []
    const r = await pasoLeerTranscripciones(lector([g(V1, trans(V1, H1))], espia), material([clip(V1, H1)]))
    expect(espia).toEqual([{ client_id: 'cli', video_ids: [V1], tipo: 'transcripcion' }])
    expect(r.res.costo_usd).toBe(0)
    expect(Object.keys((r.res.artefacto as { por_clip: object }).por_clip)).toEqual([V1])
    expect(r.res.fichas).toBeUndefined()
    expect(r.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: 'transcripciones' })
  })
  it('los clips sin transcripción salen nombrados en una ficha de sugerencia (nunca frena)', async () => {
    const r = await pasoLeerTranscripciones(lector([]), material([clip(V1, H1), clip(V2, H2)]))
    expect((r.res.artefacto as { sin_transcribir: unknown[] }).sin_transcribir).toHaveLength(2)
    expect(r.res.fichas?.[0]).toMatchObject({ gravedad: 'sugerencia', donde: 'transcripciones' })
    expect(r.res.fichas?.[0].que).toContain('2 clips salen sin transcripción')
    expect(r.res.fichas?.[0].que).toContain('n-11 (todavía no se transcribió)')
  })
  it('sin lector conectado: todos sin transcribir, con el motivo, sin lanzar', async () => {
    const r = await pasoLeerTranscripciones({}, material([clip(V1, H1)]))
    expect((r.res.artefacto as { sin_transcribir: Array<{ motivo: string }> }).sin_transcribir[0].motivo).toBe('sin_lector')
    expect(r.res.fichas?.[0].que).toContain('no está conectado')
  })
  it('si el lector falla o lanza: igual, con el error en la ficha', async () => {
    const falla = await pasoLeerTranscripciones({ derivados: { leer: async () => ({ ok: false as const, error: 'cerebro 502' }) } }, material([clip(V1, H1)]))
    expect(falla.res.fichas?.[0].que).toContain('cerebro 502')
    const lanza = await pasoLeerTranscripciones({ derivados: { leer: async () => { throw new Error('se cayó') } } }, material([clip(V1, H1)]))
    expect(lanza.res.fichas?.[0].que).toContain('se cayó')
  })
  it('un clip sin huella válida no se busca y sale sin transcribir (nunca toma la de otra versión)', async () => {
    const espia: unknown[] = []
    const r = await pasoLeerTranscripciones(lector([g(V1, trans(V1, H1))], espia), material([{ video_id: V1, nombre: 'sin', huella_del_original: 'abc' }]))
    expect(espia).toEqual([])
    expect((r.res.artefacto as { sin_transcribir: Array<{ motivo: string }> }).sin_transcribir).toEqual([{ video_id: V1, nombre: 'sin', motivo: 'sin_huella' }])
  })
  it('sin material no hay nada que leer ni ficha', async () => {
    const r = await pasoLeerTranscripciones(lector([]), { client_id: 'cli', estado_del_motor: { pasos_ejecutados: 1, artefactos: {} } } as never)
    expect(r.res.artefacto).toEqual({ por_clip: {}, sin_transcribir: [] })
    expect(r.res.fichas).toBeUndefined()
  })
})

describe('S4 · leer_transcripciones · conexión y huella (los mismos reparos que CC5 pidió a #1360)', () => {
  it('la huella se compara sin importar mayúsculas, en los dos sentidos (hex con letras)', () => {
    const HA = 'ab'.repeat(32)
    const materialEnMayus = armarTranscripciones([clip(V1, HA.toUpperCase())], [g(V1, trans(V1, HA))])
    expect(Object.keys(materialEnMayus.por_clip)).toEqual([V1])
    const guardadaEnMayus = armarTranscripciones([clip(V1, HA)], [g(V1, { ...trans(V1, HA), huella_del_original: HA.toUpperCase() })])
    expect(Object.keys(guardadaEnMayus.por_clip)).toEqual([V1])
  })
  it('`leer_transcripciones` está registrada: una plantilla que la nombra no la reclama (control: una inventada sí)', () => {
    const pl = (funcion: string) => ({ tipo: 't', familia: 'f', clase: 'video', limites: { tope_encargo_usd: 1 }, pasos: [{ clave: 'transcripciones', tipo: 'codigo', quien: 'sala', funcion, condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: 'transcripciones', tope_usd: 0 }] }) as unknown as Plantilla
    expect(validarPlantilla(pl('leer_transcripciones')).filter((x) => x.includes('no registrada'))).toEqual([])
    expect(validarPlantilla(pl('funcion_inventada_cc3')).some((x) => x.includes('«funcion_inventada_cc3» no registrada'))).toBe(true)
  })
  it('el despacho de video corre el paso: deja `transcripciones` a US$ 0, no «sin implementar»', async () => {
    const enc = { client_id: 'cli', dry_run: true, estado_del_motor: { pasos_ejecutados: 2, gasto_usd: 0, artefactos: { material_grabado: { datos: { clips: [clip(V1, H1)] } } } } } as unknown as Encargo
    const paso = { clave: 'transcripciones', tipo: 'codigo', quien: 'sala', funcion: 'leer_transcripciones', condicion: { tipo: 'siempre' }, entrada: ['material_grabado'], salida_artefacto: 'transcripciones', tope_usd: 0 } as unknown as Paso
    const P = { derivados: { leer: async () => ({ ok: true as const, derivados: [g(V1, trans(V1, H1))] }) } } as unknown as Puertos
    const s = await ejecutarCodigoV(P, enc, {} as Plantilla, paso)
    expect(s.fallido).toBeUndefined()
    expect(s.res.costo_usd).toBe(0)
    expect(Object.keys((s.res.artefacto as { por_clip: object }).por_clip)).toEqual([V1])
  })
})

describe('16-dic · el montajista (CC1) lee MI artefacto tal cual', () => {
  const material = { clips: [V1, V2].map((v) => ({ video_id: v, nombre: v, url: `https://x/${v}`, duracion_s: 6, tiene_audio: true, huella_del_original: H1 })), faltantes: [] }
  it('🔴 la transcripción, las palabras y lo oído llegan al montajista por video_id; el clip sin transcripción queda vacío (no se inventa)', () => {
    const a = armarTranscripciones([clip(V1, H1), clip(V2, H1)], [g(V1, trans(V1, H1))])
    const [m1, m2] = materialParaElMontajista(material, a.por_clip as unknown as Record<string, unknown>, undefined)
    expect(m1.transcripcion).toEqual([{ desde: 1, hasta: 1.8, texto: 'Oye hermano.' }])
    expect(m1.palabras).toEqual(trans(V1, H1).palabras)
    expect(m1.texto_oido).toBe('Oye hermano.')
    expect(m2.transcripcion).toEqual([])
    expect(m2.palabras).toBeUndefined()
  })
})
