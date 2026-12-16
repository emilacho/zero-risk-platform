/**
 * SPRINT 4 · «Pedir cambios» con el montajista (CC1 · 16-dic): lo puro que necesita la prueba de calidad de Emilio (5 pedidos reales) y, después, el botón.
 * El agente decide el camino y qué cambia; el código verifica lo exacto y calcula el «qué cambió» comparando listas (nunca del texto del agente). US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { devolucionDelCambio, ESQUEMA_CAMBIO, leerCambio, queCambio, revisarCambio, tareaDelCambio } from '../video/montajista-cambios'
import { leerListaDeCortes, type MaterialDelClip } from '../video/montajista'
import { ESQUEMAS, validar } from '../salida'
import { CONTRATOS_EN_TEXTO } from '../pedidos'

const MATERIAL: MaterialDelClip[] = [
  { video_id: 'v1', nombre: 'toma 1', duracion_s: 40, tiene_audio: true, transcripcion: [{ desde: 2, hasta: 6.5, texto: 'Ya llegó a la ciudad.' }, { desde: 8, hasta: 33, texto: 'Te lo traen a tu casa.' }], descripcion: [] },
  { video_id: 'v2', nombre: 'plato', duracion_s: 9, tiene_audio: true, transcripcion: [], descripcion: [{ desde: 0, hasta: 9, texto: 'plato servido' }] },
]
const RANGO = { min: 15, max: 45 }
const VIGENTE = leerListaDeCortes({
  linea: [{ orden: 1, video_id: 'v1', desde: 2, hasta: 6.5, dice: 'Ya llegó a la ciudad.' }, { orden: 2, video_id: 'v1', desde: 8, hasta: 33 }],
  encima: [{ video_id: 'v2', desde: 0, hasta: 3, en_s: 10 }],
  gancho: { en_s: 0, texto: 'Ya llegó' }, cierre: { texto: 'Pide el tuyo' },
})
const nueva = (cambios: Record<string, unknown>) => leerListaDeCortes({ linea: VIGENTE.linea, encima: VIGENTE.encima, gancho: VIGENTE.gancho, cierre: VIGENTE.cierre, ...cambios })

describe('«Pedir cambios» · el contrato y el lector', () => {
  it('🔴 el esquema y el texto del contrato están registrados; el camino es una lista cerrada', () => {
    expect(ESQUEMA_CAMBIO).toBe('cambio_montaje.v1')
    expect(CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO]).toContain('"camino": "montaje|encargo|mesa"')
    expect(validar(ESQUEMAS[ESQUEMA_CAMBIO], { camino: 'montaje', que_hace: ['acorté el gancho'], lista: { linea: VIGENTE.linea } })).toEqual([])
    expect(validar(ESQUEMAS[ESQUEMA_CAMBIO], { camino: 'rehacer', que_hace: ['x'] }).length).toBeGreaterThan(0)
    expect(validar(ESQUEMAS[ESQUEMA_CAMBIO], { camino: 'mesa' }).length).toBeGreaterThan(0)
  })
  it('🔴 lee cada camino con lo suyo y descarta lo de otros caminos; un camino desconocido es error', () => {
    const m = leerCambio({ camino: 'montaje', que_hace: [' acorté ', ''], lista: { linea: VIGENTE.linea }, motivo: 'no va' })
    expect(m).toMatchObject({ camino: 'montaje', que_hace: ['acorté'] })
    expect('lista' in m && m.lista?.linea.length).toBe(2)
    expect('motivo' in m).toBe(false)
    expect(leerCambio({ camino: 'encargo', que_hace: ['x'], encargo: { que: 'grabar el ceviche', para_que: 'cuando dice olas' }, lista: { linea: [] } })).toEqual({ camino: 'encargo', que_hace: ['x'], encargo: { que: 'grabar el ceviche', para_que: 'cuando dice olas' } })
    expect(leerCambio({ camino: 'mesa', que_hace: ['x'], motivo: 'otra historia' })).toEqual({ camino: 'mesa', que_hace: ['x'], motivo: 'otra historia' })
    expect(leerCambio({ camino: 'rehacer', que_hace: ['x'] })).toEqual({ error: '«camino» debe ser montaje, encargo o mesa (llegó «rehacer»)' })
    expect(leerCambio({ que_hace: ['x'] })).toEqual({ error: '«camino» debe ser montaje, encargo o mesa (llegó «nada»)' })
  })
})

describe('«Pedir cambios» · la duración que pide el dueño (16-dic, «hazlo de 20 s» de Emilio)', () => {
  const DE_10 = nueva({ linea: [{ orden: 1, video_id: 'v1', desde: 2, hasta: 6.5 }, { orden: 2, video_id: 'v1', desde: 8, hasta: 13.5 }], encima: [] })
  const con = (d?: number) => ({ camino: 'montaje' as const, que_hace: ['lo dejé de 10 s'], lista: DE_10, ...(d === undefined ? {} : { duracion_del_dueno_s: d }) })
  it('🔴 con la duración del dueño (y su número en el pedido) la lista se mide contra ESA duración, no contra el rango de la plantilla; queda el aviso', () => {
    expect(revisarCambio(con(10), MATERIAL, RANGO, 'Hazlo de 10 segundos.')).toEqual({
      ok: true, errores: [], avisos: ['el dueño pidió 10 s; la plantilla pide entre 15 y 45 s'], lista: expect.objectContaining({ errores: [] }),
    })
    // sin declararla, la MISMA lista no pasa: rige el rango de la plantilla
    expect(revisarCambio(con(), MATERIAL, RANGO, 'Hazlo de 10 segundos.').errores).toContain('la línea dura 10 s y el brief pide entre 15 y 45 s')
  })
  it('🔴 el número tiene que estar en el pedido (no se inventa), y la lista tiene que durar eso (± 1 s)', () => {
    expect(revisarCambio(con(10), MATERIAL, RANGO, 'Acorta el comienzo.')).toMatchObject({
      ok: false, errores: expect.arrayContaining(['«duracion_del_dueno_s» es 10 y el dueño no escribió ese número en su pedido: ponlo solo si pidió esa duración']),
    })
    expect(revisarCambio(con(20), MATERIAL, RANGO, 'Hazlo de 20 s').errores).toContain('la línea dura 10 s y el brief pide entre 19 y 21 s')
    expect(revisarCambio(con(10.5), MATERIAL, RANGO, 'que dure 10,5 segundos').ok).toBe(true)
    expect(revisarCambio(con(11), MATERIAL, RANGO, 'Hazlo de 11 s').ok).toBe(true)
    expect(revisarCambio(con(12), MATERIAL, RANGO, 'Hazlo de 12 s').ok).toBe(false)
  })
  it('🔴 el lector la toma solo en montaje y solo si es un número positivo; el esquema la acepta', () => {
    expect(leerCambio({ camino: 'montaje', que_hace: ['x'], lista: { linea: VIGENTE.linea }, duracion_del_dueno_s: 20 })).toMatchObject({ duracion_del_dueno_s: 20 })
    for (const malo of [0, -3, 'veinte', null]) expect('duracion_del_dueno_s' in (leerCambio({ camino: 'montaje', que_hace: ['x'], duracion_del_dueno_s: malo }) as object), String(malo)).toBe(false)
    expect('duracion_del_dueno_s' in (leerCambio({ camino: 'mesa', que_hace: ['x'], motivo: 'm', duracion_del_dueno_s: 20 }) as object)).toBe(false)
    expect(validar(ESQUEMAS[ESQUEMA_CAMBIO], { camino: 'montaje', que_hace: ['x'], lista: { linea: VIGENTE.linea }, duracion_del_dueno_s: 20 })).toEqual([])
    expect(CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO]).toContain('duracion_del_dueno_s SOLO si el dueño pidió una duración')
  })
})

describe('«Pedir cambios» · la revisión de lo exacto', () => {
  it('🔴 montaje: la lista nueva pasa la MISMA verificación que la primera; sin lista o con un tramo fuera del clip, no pasa', () => {
    expect(revisarCambio({ camino: 'montaje', que_hace: ['x'], lista: nueva({}) }, MATERIAL, RANGO)).toMatchObject({ ok: true, errores: [] })
    expect(revisarCambio({ camino: 'montaje', que_hace: ['x'] }, MATERIAL, RANGO)).toMatchObject({ ok: false, errores: ['el camino es «montaje» y no vino la lista nueva entera en «lista»'] })
    const r = revisarCambio({ camino: 'montaje', que_hace: ['x'], lista: nueva({ linea: [{ orden: 1, video_id: 'v2', desde: 0, hasta: 20 }] }) }, MATERIAL, RANGO)
    expect(r.ok).toBe(false)
    expect(r.errores).toContain('tramo 1 de la línea: 0–20 s se sale del clip «plato», que dura 9 s')
  })
  it('🔴 sin «que_hace» no pasa en ningún camino; encargo pide qué y para qué; mesa pide el motivo', () => {
    expect(revisarCambio({ camino: 'montaje', que_hace: [], lista: nueva({}) }, MATERIAL, RANGO)).toMatchObject({ ok: false, errores: ['falta «que_hace»: di en frases cortas qué cambiaste o qué propones'] })
    expect(revisarCambio({ camino: 'encargo', que_hace: ['x'], encargo: { que: 'grabar', para_que: '' } }, MATERIAL, RANGO).ok).toBe(false)
    expect(revisarCambio({ camino: 'encargo', que_hace: ['x'], encargo: { que: 'grabar', para_que: 'el gancho' } }, MATERIAL, RANGO).ok).toBe(true)
    expect(revisarCambio({ camino: 'mesa', que_hace: ['x'] }, MATERIAL, RANGO).errores).toEqual(['el camino es «mesa»: di por qué hay que repensar la pieza entera («motivo»)'])
    expect(revisarCambio({ camino: 'mesa', que_hace: ['x'], motivo: 'otra historia' }, MATERIAL, RANGO).ok).toBe(true)
  })
  it('🔴 la devolución lleva los errores literales y pide el cambio entero', () => {
    const d = devolucionDelCambio({ ok: false, errores: ['e1'], avisos: ['a1'] })
    expect(d).toBe('## Tu cambio no se puede ejecutar todavía\nCorrige esto y devuelve el cambio entero otra vez (si es montaje, la lista ENTERA). El camino lo sigues decidiendo tú.\n- e1\n\nAdemás, revisa estos avisos (no impiden ejecutar):\n- a1')
  })
})

describe('«Pedir cambios» · el «qué cambió» sale del código', () => {
  it('🔴 sin cambios lo dice en una línea', () => {
    expect(queCambio(VIGENTE, nueva({}))).toEqual(['la lista nueva es igual a la vigente: no cambió nada'])
  })
  it('🔴 tramo quitado y agregado, con lo que dice; la duración', () => {
    const n = nueva({ linea: [{ orden: 1, video_id: 'v1', desde: 3, hasta: 6.5 }, VIGENTE.linea[1]] })
    expect(queCambio(VIGENTE, n)).toEqual(['sale de la línea: v1 2–6.5 s («Ya llegó a la ciudad.»)', 'entra a la línea: v1 3–6.5 s', 'duración de la línea: 29.5 s → 28.5 s'])
  })
  it('🔴 el orden de los que se quedan, la toma encima, el gancho y el cierre', () => {
    const n = nueva({ linea: [{ ...VIGENTE.linea[1], orden: 1 }, { ...VIGENTE.linea[0], orden: 2 }], encima: [{ video_id: 'v2', desde: 0, hasta: 3, en_s: 4 }], gancho: { en_s: 0, texto: 'Mira esto' }, cierre: null })
    expect(queCambio(VIGENTE, n)).toEqual(['cambia el orden de los tramos que se quedan', 'sale la toma encima: v2 0–3 s en 10 s', 'entra la toma encima: v2 0–3 s en 4 s', 'gancho: «Ya llegó» → «Mira esto»', 'cierre: «Pide el tuyo» → «sin cierre»'])
  })
  it('🔴 mover solo el segundo del gancho también cuenta', () => {
    expect(queCambio(VIGENTE, nueva({ gancho: { en_s: 1, texto: 'Ya llegó' } }))).toEqual(['gancho: «Ya llegó» → «Ya llegó»'])
  })
})

describe('«Pedir cambios» · el pedido del montajista', () => {
  const base = { pedido: '  el gancho es muy largo, que se vea el plato antes ', brief_texto: 'b', red: 'Instagram', formato: 'reel', segundos: RANGO, material: MATERIAL, lista_vigente: VIGENTE, contrato: CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO] }
  it('🔴 lleva las palabras del dueño tal cual, la lista vigente, el material y el contrato; hace lo mínimo', () => {
    const t = tareaDelCambio(base)
    expect(t.startsWith('## El cambio que pide el dueño (sus palabras, tal cual)\n«el gancho es muy largo, que se vea el plato antes»')).toBe(true)
    expect(t).toContain('## La lista de cortes vigente (la que el dueño vio)\n{')
    expect(t).toContain('"texto": "Pide el tuyo"')
    expect(t).toContain('### v2 · «plato» · 9 s · con audio')
    expect(t).toContain('no toques lo que el dueño no pidió cambiar')
    expect(t).toContain('Si el dueño pide otra duración, manda la del dueño.')
    expect(t.endsWith(CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO])).toBe(true)
    expect(t).not.toContain('Tu cambio no se puede ejecutar')
  })
  it('🔴 en su vuelta lleva la devolución; con error de formato, la corrección', () => {
    expect(tareaDelCambio({ ...base, devolucion: 'DEV' })).toContain('\n\nDEV\n\n')
    expect(tareaDelCambio({ ...base, errorDeFormato: 'falta camino' })).toContain('## Corrige el formato\nfalta camino')
  })
})
