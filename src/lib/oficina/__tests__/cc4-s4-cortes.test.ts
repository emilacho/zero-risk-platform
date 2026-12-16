/**
 * 13-dic · Sprint 4 (CC4) · cortes y composición: de la `lista_de_cortes.v1` del montajista al pedido del unidor y a la composición.
 * Caso con la forma del material de un restaurante: 3 frases de UNA toma de diálogo (con pausas cortadas), la fachada encima cuando se nombra el
 * local, la comida encima cuando se nombra el plato, gancho y placa final.
 */
import { describe, expect, it } from 'vitest'
import {
  GANCHO_S, MAX_CORTES, PLACA_FINAL_S, VERSION_DE_LA_LISTA_DE_CORTES, componerCortes, leerListaDeCortes, materialDeLosArtefactos, ponerZonas, sonidoDeLaLista,
  type ClipDelMaterial, type ListaDeCortes,
} from '../video/cortes'
import { MAX_CLIPS } from '../../../../services/agent-runner/src/lib/video-unir'

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina/grabado'
const toma: ClipDelMaterial = {
  video_id: 'toma-2', url: `${ALMACEN}/toma-2.mov`, duracion_s: 112.4, tiene_audio: true,
  palabras: [
    { desde: 3.1, hasta: 3.4, texto: 'dos,' }, { desde: 3.5, hasta: 3.8, texto: 'uno,' }, { desde: 3.9, hasta: 4.4, texto: 'acción' },
    { desde: 10.0, hasta: 10.3, texto: 'Oye,' }, { desde: 10.4, hasta: 10.7, texto: '¿ya' }, { desde: 10.7, hasta: 11.0, texto: 'sabes?' },
    { desde: 30.2, hasta: 30.6, texto: 'Ya' }, { desde: 30.6, hasta: 31.0, texto: 'llegó' }, { desde: 31.0, hasta: 31.3, texto: 'a' }, { desde: 31.3, hasta: 32.0, texto: 'Guayaquil' },
    { desde: 50.0, hasta: 50.4, texto: 'con' }, { desde: 50.4, hasta: 50.6, texto: 'la' }, { desde: 50.6, hasta: 51.0, texto: 'brisa' }, { desde: 51.0, hasta: 51.2, texto: 'del' }, { desde: 51.2, hasta: 51.8, texto: 'mar' },
  ],
  caras: [{ desde: 0, hasta: 112.4, zona: 'centro' }],
}
const fachada: ClipDelMaterial = { video_id: 'fachada', url: `${ALMACEN}/fachada.mov`, duracion_s: 8, tiene_audio: true, caras: [] }
const plato: ClipDelMaterial = { video_id: 'plato', url: `${ALMACEN}/plato.mov`, duracion_s: 21, tiene_audio: true, caras: [{ desde: 0, hasta: 2, zona: 'abajo' }] }
const material = new Map([toma, fachada, plato].map((c) => [c.video_id, c]))

const lista = (o: Partial<ListaDeCortes> = {}): ListaDeCortes => ({
  version: VERSION_DE_LA_LISTA_DE_CORTES,
  duracion_s: 6.5,
  linea: [
    { orden: 1, video_id: 'toma-2', desde: 9.9, hasta: 11.1, para_que: 'gancho: la pregunta', dice: 'Oye, ¿ya sabes?' },
    { orden: 2, video_id: 'toma-2', desde: 30.1, hasta: 32.1, para_que: 'el dato', dice: 'Ya llegó a Guayaquil' },
    { orden: 3, video_id: 'toma-2', desde: 49.9, hasta: 52.0, para_que: 'la promesa', dice: 'con la brisa del mar' },
  ],
  encima: [
    { video_id: 'plato', desde: 4, hasta: 5.5, en_s: 3.5, para_que: 'la comida cuando se nombra la brisa' },
    { video_id: 'fachada', desde: 1, hasta: 2.5, en_s: 1.6, para_que: 'el local cuando se nombra la ciudad' },
  ],
  gancho: { en_s: 0, texto: '¿Ya sabes la noticia?' },
  cierre: { texto: 'Pide el tuyo' },
  ...o,
})

describe('leer la lista de cortes', () => {
  it('lee la forma acordada con CC1; `dice` vacío queda null; sin gancho ni cierre, null', () => {
    const r = leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: 3, linea: [{ orden: 1, video_id: 'toma-2', desde: 1, hasta: 2, para_que: 'x', dice: '  ' }] })
    expect(r.ok && r.lista.linea[0]).toEqual({ orden: 1, video_id: 'toma-2', desde: 1, hasta: 2, para_que: 'x', dice: null })
    expect(r.ok && [r.lista.encima, r.lista.gancho, r.lista.cierre]).toEqual([[], null, null])
  })
  it('otra versión, sin línea o `encima` que no es lista: errores de forma', () => {
    expect(leerListaDeCortes({ version: 'lista_de_cortes.v0', linea: [{}] }).ok).toBe(false)
    expect(leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, linea: [] }).ok).toBe(false)
    const r = leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, linea: [{}], encima: 'no' })
    expect(!r.ok && r.errores.join(' ')).toContain('`encima`')
    expect(leerListaDeCortes(null).ok).toBe(false)
  })
  it('un tiempo que no es número queda NaN (lo rechaza la verificación, no se inventa un 0)', () => {
    const r = leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, linea: [{ orden: 1, video_id: 'toma-2', desde: '1', hasta: 2 }] })
    expect(r.ok && Number.isNaN(r.lista.linea[0].desde)).toBe(true)
    expect(r.ok && componerCortes(r.lista, material).ok).toBe(false)
  })
})

describe('el pedido del unidor', () => {
  const r = componerCortes(lista(), material)
  const c = r.ok ? r.composicion : null
  it('cada corte de la línea va con su `desde` y lo que dura, en orden; la línea suma 5,3 s y la placa se agrega después', () => {
    expect(c?.pedido.clips).toEqual([
      { url: toma.url, desde: 9.9, segundos: 1.2 },
      { url: toma.url, desde: 30.1, segundos: 2 },
      { url: toma.url, desde: 49.9, segundos: 2.1 },
    ])
    expect(c?.linea_s).toBe(5.3)
    expect(c?.pedido.cola_s).toBe(PLACA_FINAL_S)
    expect(c?.total_s).toBe(7.8)
  })
  it('las tomas de encima, ordenadas por su segundo, con lo que duran', () => {
    expect(c?.pedido.encima).toEqual([
      { url: fachada.url, desde: 1, segundos: 1.5, en_s: 1.6 },
      { url: plato.url, desde: 4, segundos: 1.5, en_s: 3.5 },
    ])
  })
  it('el orden lo da `orden`, no la posición en la lista', () => {
    const l = lista()
    const r2 = componerCortes({ ...l, linea: [l.linea[2], l.linea[0], l.linea[1]] }, material)
    expect(r2.ok && r2.composicion.pedido.clips.map((x) => x.desde)).toEqual([9.9, 30.1, 49.9])
  })
  it('sin cierre no hay placa: cola 0 y el total es la línea', () => {
    const r2 = componerCortes(lista({ cierre: null }), material)
    expect(r2.ok && [r2.composicion.pedido.cola_s, r2.composicion.total_s, r2.composicion.cierre]).toEqual([0, 5.3, null])
  })
})

describe('las palabras con tiempo, movidas a la línea (sin volver a escuchar el reel)', () => {
  const c = (() => { const r = componerCortes(lista(), material); return r.ok ? r.composicion : null })()
  it('solo las palabras de cada corte, en el segundo de la línea (la cuenta «dos, uno, acción» no entra)', () => {
    expect(c?.oido.palabras.map((p) => p.texto)).toEqual(['Oye,', '¿ya', 'sabes?', 'Ya', 'llegó', 'a', 'Guayaquil', 'con', 'la', 'brisa', 'del', 'mar'])
    expect(c?.oido.palabras[0]).toEqual({ desde: 0.1, hasta: 0.4, texto: 'Oye,' })    // 10,0 del clip − 9,9 + 0
    expect(c?.oido.palabras[3]).toEqual({ desde: 1.3, hasta: 1.7, texto: 'Ya' })      // 30,2 − 30,1 + 1,2
    expect(c?.oido.palabras[11]).toEqual({ desde: 4.5, hasta: 5.1, texto: 'mar' })    // 51,2 − 49,9 + 3,2
    expect(c?.oido.inicio_de_voz).toBe(0.1)
    expect(c?.oido.texto_oido).toBe('Oye, ¿ya sabes? Ya llegó a Guayaquil con la brisa del mar')
  })
  it('la referencia para E2 son los `dice`, en orden', () => {
    expect(c?.locucion).toBe('Oye, ¿ya sabes? Ya llegó a Guayaquil con la brisa del mar')
  })
  it('una palabra partida por el corte entra si su mitad cae dentro, recortada al corte; si no, queda fuera (nunca dos veces)', () => {
    const l = lista({ linea: [{ orden: 1, video_id: 'toma-2', desde: 30.9, hasta: 31.6, para_que: 'x', dice: null }], encima: [], gancho: null })
    const r = componerCortes(l, material)
    // «llegó» 30,6–31,0 (mitad 30,8: fuera) · «a» 31,0–31,3 (dentro) · «Guayaquil» 31,3–32,0 (mitad 31,65: fuera)
    expect(r.ok && r.composicion.oido.palabras).toEqual([{ desde: 0.1, hasta: 0.4, texto: 'a' }])
  })
  it('una palabra sin texto no entra: ni a las palabras, ni al texto oído, ni corre el inicio de la voz (pedido de CC6, e5)', () => {
    const conVacia: ClipDelMaterial = { ...toma, palabras: [{ desde: 9.95, hasta: 10.0, texto: '' }, { desde: 10.0, hasta: 10.05, texto: '  ' }, ...(toma.palabras ?? [])] }
    const r = componerCortes(lista(), new Map([...material, ['toma-2', conVacia]]))
    expect(r.ok && r.composicion.oido.palabras[0]).toEqual({ desde: 0.1, hasta: 0.4, texto: 'Oye,' })
    expect(r.ok && r.composicion.oido.palabras.length).toBe(12)
    expect(r.ok && r.composicion.oido.inicio_de_voz).toBe(0.1)
    expect(r.ok && r.composicion.oido.texto_oido).toBe('Oye, ¿ya sabes? Ya llegó a Guayaquil con la brisa del mar')
  })
  it('un clip sin palabras (sin voz): oído vacío, sin texto ni inicio de voz, y sin locución si nadie trae `dice`', () => {
    const l = lista({ linea: [{ orden: 1, video_id: 'fachada', desde: 0, hasta: 3, para_que: 'x', dice: null }], encima: [], gancho: null })
    const r = componerCortes(l, material)
    expect(r.ok && r.composicion.oido).toEqual({ palabras: [], texto_oido: null, inicio_de_voz: null })
    expect(r.ok && r.composicion.locucion).toBeNull()
  })
})

describe('las caras que se ven (para que los subtítulos no las tapen)', () => {
  it('la cara de la toma, salvo mientras hay una toma encima; la cara del plato mientras se ve el plato', () => {
    const r = componerCortes(lista(), material)
    const caras = r.ok ? r.composicion.caras : []
    // tapada por la fachada (1,6–3,1) y por el plato (3,5–5,0): ahí no hay cara de la toma
    expect(caras.filter((x) => x.zona === 'centro').map((x) => [x.desde, x.hasta])).toEqual([[0, 1.2], [1.2, 1.6], [3.1, 3.2], [3.2, 3.5], [5, 5.3]])
    // el plato muestra una cara abajo en sus segundos 0–2 del clip; se usa de 4 a 5,5 → nada (el tramo 0–2 no entra)
    expect(caras.filter((x) => x.zona === 'abajo')).toEqual([])
  })
  it('una toma encima con cara: su cara se ve en los segundos de la línea', () => {
    const l = lista({ encima: [{ video_id: 'plato', desde: 1, hasta: 2.5, en_s: 2, para_que: 'x' }] })
    const r = componerCortes(l, material)
    expect(r.ok && r.composicion.caras.filter((x) => x.zona === 'abajo')).toEqual([{ desde: 2, hasta: 3, zona: 'abajo' }])
  })
})

describe('gancho y placa', () => {
  it('el gancho como texto de pantalla desde su segundo, a lo más GANCHO_S; la placa desde el final de la línea', () => {
    const r = componerCortes(lista(), material)
    expect(r.ok && r.composicion.textos).toEqual([{ desde: 0, hasta: GANCHO_S, texto: '¿Ya sabes la noticia?' }])
    expect(r.ok && r.composicion.cierre).toEqual({ desde: 5.3, texto: 'Pide el tuyo' })
  })
  it('un gancho cerca del final se corta donde termina la línea', () => {
    const r = componerCortes(lista({ gancho: { en_s: 4, texto: 'x' } }), material)
    expect(r.ok && r.composicion.textos[0]).toEqual({ desde: 4, hasta: 5.3, texto: 'x' })
  })
})

describe('lo exacto que vuelve al montajista (nunca se arregla por código)', () => {
  const errores = (l: ListaDeCortes): string => { const r = componerCortes(l, material); return r.ok ? '' : r.errores.join(' | ') }
  const corte = (o: Partial<ListaDeCortes['linea'][number]>) => lista({ linea: [{ orden: 1, video_id: 'toma-2', desde: 10, hasta: 12, para_que: 'x', dice: null, ...o }], encima: [], gancho: null })
  it('un clip que no está en el material', () => {
    expect(errores(corte({ video_id: 'otro' }))).toContain('el clip «otro» no está en el material')
  })
  it('tiempos fuera del clip (negativo o más allá de lo que dura)', () => {
    expect(errores(corte({ desde: -1 }))).toContain('cae fuera del clip')
    expect(errores(corte({ desde: 110, hasta: 113 }))).toContain('dura 112.4 s')
    // la holgura del redondeo de lo medido: 112,44 aún entra
    expect(errores(corte({ desde: 110, hasta: 112.44 }))).toBe('')
  })
  it('un corte de menos de 0,4 s o de más de 30 s, o al revés', () => {
    expect(errores(corte({ desde: 10, hasta: 10.3 }))).toContain('cada corte dura de 0.4 a 30 s')
    expect(errores(corte({ desde: 10, hasta: 41 }))).toContain('cada corte dura')
    expect(errores(corte({ desde: 12, hasta: 10 }))).toContain('cada corte dura')
  })
  it('una toma encima que cae fuera de la línea o pisa a otra', () => {
    expect(errores(lista({ encima: [{ video_id: 'plato', desde: 0, hasta: 2, en_s: 4, para_que: 'x' }] }))).toContain('cae fuera de la línea (dura 5.3 s)')
    expect(errores(lista({ encima: [{ video_id: 'plato', desde: 0, hasta: 2, en_s: 1, para_que: 'x' }, { video_id: 'fachada', desde: 0, hasta: 1, en_s: 2.5, para_que: 'y' }] }))).toContain('pisa a la anterior')
  })
  it('un gancho fuera de la línea', () => {
    expect(errores(lista({ gancho: { en_s: 5.3, texto: 'x' } }))).toContain('el gancho entra en 5.3 s')
  })
  it('más de MAX_CORTES cortes en la línea, o tomas encima: vuelve con su motivo (pedido de CC6, e11); justo el máximo entra', () => {
    const linea = (n: number) => Array.from({ length: n }, (_, i) => ({ orden: i + 1, video_id: 'toma-2', desde: i, hasta: i + 1, para_que: 'x', dice: null }))
    const encima = (n: number) => Array.from({ length: n }, (_, i) => ({ video_id: 'plato', desde: 0, hasta: 0.5, en_s: i * 0.9, para_que: 'x' }))
    const sin = { gancho: null, cierre: null }
    // el tope del montaje es el del unidor: si uno sube y el otro no, una lista que pasa aquí cae como 400 en el corredor (pedido de CC6, e11e)
    expect(MAX_CORTES).toBe(MAX_CLIPS)
    expect(errores(lista({ ...sin, linea: linea(MAX_CORTES), encima: encima(MAX_CORTES) }))).toBe('')
    expect(errores(lista({ ...sin, linea: linea(MAX_CORTES + 1), encima: [] }))).toContain(`la línea tiene ${MAX_CORTES + 1} cortes; el máximo es ${MAX_CORTES}`)
    expect(errores(lista({ ...sin, linea: linea(MAX_CORTES), encima: encima(MAX_CORTES + 1) }))).toContain(`hay ${MAX_CORTES + 1} tomas encima; el máximo es ${MAX_CORTES}`)
  })
  it('todos los errores juntos, para que la vuelta única los arregle todos', () => {
    const l = lista({ linea: [{ orden: 1, video_id: 'otro', desde: 0, hasta: 1, para_que: 'x', dice: null }, { orden: 2, video_id: 'toma-2', desde: 0, hasta: 0.1, para_que: 'y', dice: null }] })
    const r = componerCortes(l, material)
    expect(!r.ok && r.errores.length).toBeGreaterThanOrEqual(2)
  })
})

describe('subtítulos que no tapen caras', () => {
  const g = (desde: number, hasta: number) => ({ desde, hasta, palabras: [] })
  it('sin cara en el centro: el grupo queda como venía (al centro, sin zona)', () => {
    expect(ponerZonas([g(0, 1)], [{ desde: 0, hasta: 1, zona: 'arriba' }])).toEqual([g(0, 1)])
    expect(ponerZonas([g(0, 1)], [])).toEqual([g(0, 1)])
  })
  it('cara en el centro: baja; si abajo también hay cara, sube; si las tres están ocupadas, se queda', () => {
    expect(ponerZonas([g(0, 1)], [{ desde: 0.5, hasta: 3, zona: 'centro' }])[0].zona).toBe('abajo')
    // 16-dic · el gancho ocupa abajo mientras se ve: con cara al centro, el subtítulo sube; cuando el gancho se fue, vuelve a bajar
    const gancho = [{ desde: 0, hasta: 2 }]
    const caraAlCentro = [{ desde: 0, hasta: 5, zona: 'centro' as const }]
    expect(ponerZonas([g(0.5, 1.5), g(2, 3)], caraAlCentro, gancho).map((x) => x.zona)).toEqual(['arriba', 'abajo'])
    // sin cara al centro, el gancho no mueve nada (el subtítulo ya va al centro); con cara arriba también, se queda al centro
    expect(ponerZonas([g(0.5, 1.5)], [], gancho)).toEqual([g(0.5, 1.5)])
    expect(ponerZonas([g(0.5, 1.5)], [...caraAlCentro, { desde: 0, hasta: 5, zona: 'arriba' }], gancho)).toEqual([g(0.5, 1.5)])
    expect(ponerZonas([g(0, 1)], [{ desde: 0, hasta: 1, zona: 'centro' }, { desde: 0, hasta: 1, zona: 'abajo' }])[0].zona).toBe('arriba')
    expect(ponerZonas([g(0, 1)], [{ desde: 0, hasta: 1, zona: 'centro' }, { desde: 0, hasta: 1, zona: 'abajo' }, { desde: 0, hasta: 1, zona: 'arriba' }])[0]).toEqual(g(0, 1))
  })
  it('solo cuentan las caras que se ven en los segundos del grupo (tocarse en el borde no cuenta)', () => {
    const caras = [{ desde: 1, hasta: 2, zona: 'centro' as const }]
    expect(ponerZonas([g(0, 1), g(1.5, 2.5), g(2, 3)], caras).map((x) => x.zona)).toEqual([undefined, 'abajo', undefined])
  })
  it('con las caras del caso: el grupo bajo la toma con cara baja; el que cae sobre la fachada queda al centro', () => {
    const r = componerCortes(lista(), material)
    const caras = r.ok ? r.composicion.caras : []
    expect(ponerZonas([g(0.1, 1.1), g(1.7, 3.0)], caras).map((x) => x.zona)).toEqual(['abajo', undefined])
  })
})

describe('el material desde los artefactos de video_grabado', () => {
  const materialGrabado = { clips: [
    { video_id: 'toma-2', nombre: 'IMG_2.MOV', url: toma.url, duracion_s: 112.4, tiene_audio: true },
    { video_id: 'plato', nombre: 'IMG_9.MOV', url: plato.url, duracion_s: 21, tiene_audio: true },
    { video_id: 'roto', nombre: 'x', url: '', duracion_s: 5, tiene_audio: true },
    { video_id: 'cero', nombre: 'y', url: plato.url, duracion_s: 0, tiene_audio: true },
  ], faltantes: [] }
  const transcripciones = { por_clip: { 'toma-2': { version: 'transcripcion.v1', palabras: [{ desde: 10, hasta: 10.3, texto: 'Oye,' }, { desde: 'x', hasta: 1, texto: 'mal' }, { desde: 11, hasta: 11.2, texto: '' }] } }, sin_transcribir: [] }
  const descripciones = { por_clip: { plato: { version: 'descripcion.v1', caras: [{ desde: 0, hasta: 2, zona: 'abajo' }, { desde: 3, hasta: 4, zona: 'costado' }] } }, sin_describir: [] }
  const m = materialDeLosArtefactos(materialGrabado, transcripciones, descripciones)
  it('cada clip con dirección y largo válido; sus palabras y caras bien formadas', () => {
    expect([...m.keys()]).toEqual(['toma-2', 'plato'])
    expect(m.get('toma-2')).toEqual({ video_id: 'toma-2', url: toma.url, duracion_s: 112.4, tiene_audio: true, palabras: [{ desde: 10, hasta: 10.3, texto: 'Oye,' }], caras: [] })
    expect(m.get('plato')?.caras).toEqual([{ desde: 0, hasta: 2, zona: 'abajo' }])
    expect(m.get('plato')?.palabras).toEqual([])
  })
  it('🔴 k4 · un clip sin `tiene_audio` (o con un valor que no es `true`) queda SIN audio (pedido de CC5)', () => {
    const sin = materialDeLosArtefactos({ clips: [{ video_id: 'a', url: toma.url, duracion_s: 3 }, { video_id: 'b', url: toma.url, duracion_s: 3, tiene_audio: 'si' }] }, null, null)
    expect(sin.get('a')?.tiene_audio).toBe(false)
    expect(sin.get('b')?.tiene_audio).toBe(false)
  })
  it('sin artefactos o con basura: material vacío, sin lanzar', () => {
    expect(materialDeLosArtefactos(null, null, null).size).toBe(0)
    expect(materialDeLosArtefactos({ clips: 'no' }, [], 'x').size).toBe(0)
  })
  it('las transcripciones y descripciones van dentro de `por_clip` (el acuerdo con CC2 y CC3): sueltas no se leen', () => {
    const sueltas = materialDeLosArtefactos(materialGrabado, transcripciones.por_clip, descripciones.por_clip)
    expect(sueltas.get('toma-2')?.palabras).toEqual([])
    expect(sueltas.get('plato')?.caras).toEqual([])
  })
  it('un clip que no entró: la lista que lo usa vuelve al montajista', () => {
    const r = componerCortes(lista({ linea: [{ orden: 1, video_id: 'roto', desde: 0, hasta: 2, para_que: 'x', dice: null }], encima: [], gancho: null }), m)
    expect(!r.ok && r.errores[0]).toContain('el clip «roto» no está en el material')
  })
})

describe('sonidoDeLaLista · los cortes como planos de la mezcla (reparo de CC5, d1/d3/d4)', () => {
  it('🔴 con la línea desordenada y `desde` distinto de 0: los planos y los clips en orden, con su número y lo que dura cada corte', () => {
    const c = (orden: number, desde: number, hasta: number, sonido?: string) => ({ orden, video_id: 'v', desde, hasta, para_que: 'x', dice: null, ...(sonido ? { sonido } : {}) })
    const r = sonidoDeLaLista({ linea: [c(2, 10.5, 12.75, 'hit en 1 s'), c(1, 3, 4.2), c(3, 40.1, 43.4, 'pop en 2,5 s')] })
    expect(r.clips).toEqual([{ n: 1, cortar_a_s: 1.2 }, { n: 2, cortar_a_s: 2.25 }, { n: 3, cortar_a_s: 3.3 }])
    expect(r.planos).toEqual([{ n: 1 }, { n: 2, sonido: [{ papel: 'hit', en_s: 1 }] }, { n: 3, sonido: [{ papel: 'pop', en_s: 2.5 }] }])
    expect(r.avisos).toEqual([])
  })
  it('🔴 el momento se mide contra lo que dura SU corte: fuera de él vuelve como aviso con el número del corte', () => {
    const r = sonidoDeLaLista({ linea: [{ orden: 2, video_id: 'v', desde: 50, hasta: 51, para_que: 'x', dice: null, sonido: 'hit en 2 s' }] })
    expect(r.planos).toEqual([{ n: 2, sonido: [] }])
    expect(r.avisos[0]).toContain('plano 2')
    expect(r.avisos[0]).toContain('fuera del plano (dura 1 s)')
  })
})
