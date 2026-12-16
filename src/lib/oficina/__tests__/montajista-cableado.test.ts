/**
 * SPRINT 4 · el montajista CABLEADO al motor de video (CC1 · 13-dic): `leer_material` → `montar` (agente) → `verificar_cortes` (vuelve UNA vez) → cortes.
 * Sin red, sin base, US$ 0: el puerto del material es falso. La plantilla es el BORRADOR (no se siembra).
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, familiaDeVideo, procesarValorV, rangoDelGrabado } from '../orquestador-video'
import { evaluar } from '../motor'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { PASO_MONTAR } from '../video/montajista'
import { ESQUEMAS, validar } from '../salida'
import type { Puertos } from '../puertos'
import type { Estado } from '../tipos'

const pl = VIDEO_GRABADO_BORRADOR
const paso = (clave: string) => pl.pasos.find((p) => p.clave === clave)!
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'Contar que ya hay entrega a domicilio.' }
const CLIPS = [
  { video_id: 'v1', nombre: 'toma 1', url: 'https://x.invalid/v1.mov', duracion_s: 40, tiene_audio: true, huella_del_original: 'a'.repeat(64) },
  { video_id: 'v2', nombre: 'plato', url: 'https://x.invalid/v2.mov', duracion_s: 9, tiene_audio: true, huella_del_original: 'b'.repeat(64) },
  { video_id: 'v3', nombre: 'pantalla', url: 'https://x.invalid/v3.mp4', duracion_s: 60, tiene_audio: false, huella_del_original: 'c'.repeat(64) },
]
const TRANS = { v1: { version: 'transcripcion.v1', transcripcion: [{ desde: 2, hasta: 6.5, texto: 'Ya llegó a la ciudad.' }, { desde: 8, hasta: 33, texto: 'Te lo traen a la puerta de tu casa.' }], palabras: [{ desde: 2, hasta: 2.4, texto: 'Ya' }], texto_oido: 'ya llegó a la ciudad' } }
const DESC = { v2: { version: 'descripcion.v1', descripcion: [{ desde: 0, hasta: 9, texto: 'plato servido' }], resumen: 'el plato', etiquetas: ['plato servido'], calidad: [] } }
const estado = (extra: Record<string, unknown> = {}): Estado => ({
  artefactos: {
    encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
    ...extra,
  },
  gasto_usd: 0, pasos_ejecutados: 4, fichas: [], vueltas: {}, ultimo: -1,
}) as unknown as Estado
const conMaterial = (extra: Record<string, unknown> = {}) => estado({
  material_grabado: { version: 1, datos: { clips: CLIPS, faltantes: [], rango: rangoDelGrabado(pl) } },
  transcripciones: { version: 1, datos: { por_clip: TRANS, sin_transcribir: [] } },
  descripciones: { version: 1, datos: { por_clip: DESC, sin_describir: [] } },
  ...extra,
})
const enc = (e: Estado) => ({ id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_grabado', dry_run: false, estado_del_motor: e }) as never
const puertos = (materialGrabado?: Puertos['materialGrabado']) => ({ ...(materialGrabado ? { materialGrabado } : {}) }) as unknown as Puertos
const BUENA = {
  duracion_s: 32,
  linea: [{ orden: 1, video_id: 'v1', desde: 2, hasta: 6.5, para_que: 'gancho' }, { orden: 2, video_id: 'v1', desde: 8, hasta: 33, para_que: 'promesa' }, { orden: 3, video_id: 'v2', desde: 0, hasta: 2.5, para_que: 'cierre' }],
  encima: [{ video_id: 'v3', desde: 0, hasta: 3, en_s: 10, para_que: 'la videollamada' }],
  gancho: { en_s: 0, texto: 'Ya llegó' }, cierre: { texto: 'Pide el tuyo' }, notas: [], faltantes: [],
}
const lista = (datos: Record<string, unknown>) => ({ lista_de_cortes: { version: 1, datos } })

describe('S4 · montajista cableado: el material', () => {
  it('🔴 la plantilla es de video: el motor la manda a este orquestador; el rango sale de `limites.video`', () => {
    expect(familiaDeVideo(pl)).toBe('video')
    expect(rangoDelGrabado(pl)).toEqual({ min: 30, max: 45 })
    expect(rangoDelGrabado({ limites: { ...pl.limites, video: {} } })).toEqual({ min: 15, max: 60 })
  })
  it('🔴 con lector: deja los clips válidos y el rango; un clip sin dirección se nombra con una sugerencia', async () => {
    const r = await ejecutarCodigoV(puertos(async () => ({ clips: [...CLIPS, { video_id: 'v9', duracion_s: 3 }] })), enc(estado()), pl, paso('leer_material'))
    expect(r.fallido).toBeUndefined()
    const a = r.res.artefacto as { clips: unknown[]; faltantes: string[]; rango: unknown }
    expect(a.clips).toEqual(CLIPS)
    expect(a.rango).toEqual({ min: 30, max: 45 })
    expect(a.faltantes).toEqual(['el clip v9 no trae dirección: no entra al montaje'])
    expect(r.res.fichas?.map((f) => f.gravedad)).toEqual(['sugerencia'])
    expect(r.res.costo_usd).toBe(0)
  })
  it('🔴 sin lector, con error o sin clips: lista vacía y una ficha que BLOQUEA (nunca se inventa material)', async () => {
    for (const P of [puertos(), puertos(async () => ({ error: 'caído' })), puertos(async () => { throw new Error('red') }), puertos(async () => ({ clips: [] }))]) {
      const r = await ejecutarCodigoV(P, enc(estado()), pl, paso('leer_material'))
      expect((r.res.artefacto as { clips: unknown[] }).clips).toEqual([])
      expect(r.res.fichas?.[0]).toMatchObject({ gravedad: 'bloquea', donde: 'material_grabado' })
    }
  })
})

describe('S4 · reparos de CC5 en #1362 (16-dic)', () => {
  it('🔴 o6 · verificar_cortes usa el rango GUARDADO de la plantilla (30–45), no uno fijo: una línea de 20 s no pasa', async () => {
    const corta = { ...BUENA, linea: [{ orden: 1, video_id: 'v1', desde: 8, hasta: 28, para_que: 'x' }], encima: [] }
    const r = await ejecutarCodigoV(puertos(), enc(conMaterial(lista({ ...corta, verificada: false }))), pl, paso('verificar_cortes'))
    const a = r.res.artefacto as Record<string, unknown>
    expect(a.verificada).toBe(false)
    expect(a.errores).toContain('la línea dura 20 s y el brief pide entre 30 y 45 s')
  })
  it('🔴 a16 · lo que se ve sale de las descripciones y lo que se dice, de las transcripciones (textos distintos, sin cruzarse)', () => {
    const t = armarPedidoV(paso(PASO_MONTAR), conMaterial({
      transcripciones: { version: 1, datos: { por_clip: { v2: { transcripcion: [{ desde: 0, hasta: 2, texto: 'SE-OYE-ESTO' }] } } } },
      descripciones: { version: 1, datos: { por_clip: { v2: { descripcion: [{ desde: 0, hasta: 9, texto: 'SE-VE-ESTO' }] } } } },
    }))!.task
    const v2 = t.slice(t.indexOf('### v2'), t.indexOf('### v3'))
    expect(v2).toContain(['- Se dice (por frase):', '  - 0–2 s: SE-OYE-ESTO'].join('\n'))
    expect(v2).toContain(['- Se ve:', '  - 0–9 s: SE-VE-ESTO'].join('\n'))
  })
  it('🔴 a14 · un clip con duración 0 no entra al material; a15 · sin `tiene_audio` cuenta como SIN audio', async () => {
    const r = await ejecutarCodigoV(puertos(async () => ({ clips: [{ ...CLIPS[0], duracion_s: 0 }, { ...CLIPS[1], tiene_audio: undefined }] })), enc(estado()), pl, paso('leer_material'))
    const a = r.res.artefacto as { clips: Array<{ video_id: string; tiene_audio: boolean }>; faltantes: string[] }
    expect(a.clips.map((c) => c.video_id)).toEqual(['v2'])
    expect(a.clips[0].tiene_audio).toBe(false)
    expect(a.faltantes).toEqual(['el clip v1 no trae duración: no entra al montaje'])
  })
  it('🔴 s2 · el esquema rechaza un tramo de la línea sin `video_id`, sin `desde` o sin `hasta`', () => {
    for (const falta of ['video_id', 'desde', 'hasta']) {
      const tramo: Record<string, unknown> = { ...BUENA.linea[0] }
      delete tramo[falta]
      expect(validar(ESQUEMAS['lista_de_cortes.v1'], { ...BUENA, linea: [tramo] }).length, falta).toBeGreaterThan(0)
    }
  })
})

describe('S4 · montajista cableado: el pedido y la respuesta', () => {
  it('🔴 el pedido lleva el brief, el rango de la plantilla y el material con lo que se dice y lo que se ve; sin imágenes', () => {
    const t = armarPedidoV(paso(PASO_MONTAR), conMaterial())!
    expect(t.images).toEqual([])
    expect(t.esquema).toBe('lista_de_cortes.v1')
    expect(t.task).toContain('Contar que ya hay entrega a domicilio.')
    expect(t.task).toContain('de 30 a 45 s')
    expect(t.task).toContain('  - 2–6.5 s: Ya llegó a la ciudad.')
    expect(t.task).toContain('- Etiquetas: plato servido')
    expect(t.task).toContain('SIN audio')
    expect(t.task).not.toContain('Tu lista no se puede ejecutar')
  })
  it('🔴 la respuesta se guarda leída y SIN verificar; la valida el esquema registrado', () => {
    expect(validar(ESQUEMAS['lista_de_cortes.v1'], BUENA)).toEqual([])
    expect(validar(ESQUEMAS['lista_de_cortes.v1'], { linea: [] }).length).toBeGreaterThan(0)
    const r = procesarValorV(paso(PASO_MONTAR), BUENA, conMaterial(), pl)!
    expect(r.res.artefacto).toMatchObject({ verificada: false, linea: [{ orden: 1, video_id: 'v1' }, { orden: 2 }, { orden: 3 }] })
  })
})

describe('S4 · el sonido del grabado (16-dic · campo opcional `sonido` por tramo, pedido de CC4)', () => {
  it('🔴 el pedido lleva la guía de efectos con la lista cerrada de papeles; el tramo es el «plano»', () => {
    const t = armarPedidoV(paso(PASO_MONTAR), conMaterial())!.task
    expect(t).toContain('## Los efectos de sonido (opcional, por tramo de la línea)')
    expect(t).toContain('<papel> en <N> s · <para qué>')
    expect(t).not.toContain('efectos de sonido (opcional, por tramo de la línea)\nSi un tramo gana con un efecto, escríbelo en su campo «sonido» con este formato: Sonido:')
    expect(t).toContain('Aquí el «plano» es el tramo')
  })
  it('🔴 el esquema lo admite opcional; la lista lo conserva tal cual en su tramo y no lo inventa en los demás', () => {
    const conSonido = { ...BUENA, linea: [{ ...BUENA.linea[0], sonido: 'whoosh.short en 0.2 s · entra' }, BUENA.linea[1], { ...BUENA.linea[2], sonido: '' }] }
    expect(validar(ESQUEMAS['lista_de_cortes.v1'], conSonido)).toEqual([])
    const l = procesarValorV(paso(PASO_MONTAR), conSonido, conMaterial(), pl)!.res.artefacto as { linea: Array<Record<string, unknown>> }
    expect(l.linea[0].sonido).toBe('whoosh.short en 0.2 s · entra')
    expect('sonido' in l.linea[1]).toBe(false)
    expect('sonido' in l.linea[2]).toBe(false)
  })
})

describe('S4 · montajista cableado: la verificación y su vuelta', () => {
  it('🔴 una lista buena queda verificada y habilita los cortes', () => {
    const r = ejecutarCodigoV(puertos(), enc(conMaterial(lista({ ...BUENA, verificada: false }))), pl, paso('verificar_cortes')) as unknown as { res: { artefacto: Record<string, unknown>; fichas: unknown[] } }
    return Promise.resolve(r).then((x) => {
      expect(x.res.artefacto.verificada).toBe(true)
      expect(x.res.fichas).toEqual([])
      const e = conMaterial(lista(x.res.artefacto))
      expect(evaluar(paso('cortar_y_componer').condicion, e)).toBe(true)
      expect(evaluar(paso('verificar_cortes').vuelve_a!.si, e)).toBe(false)
    })
  })
  it('🔴 una lista que no se puede ejecutar: no verificada, devolución para el montajista, ficha que bloquea; vuelve y el pedido la lleva', async () => {
    const mala = { ...BUENA, linea: [{ orden: 1, video_id: 'v2', desde: 0, hasta: 12, para_que: 'x' }] }
    const r = await ejecutarCodigoV(puertos(), enc(conMaterial(lista({ ...mala, verificada: false }))), pl, paso('verificar_cortes'))
    const a = r.res.artefacto as Record<string, unknown>
    expect(a.verificada).toBe(false)
    expect(a.errores).toContain('tramo 1 de la línea: 0–12 s se sale del clip «plato», que dura 9 s')
    expect(r.res.fichas?.[0]).toMatchObject({ gravedad: 'bloquea', donde: 'montaje' })
    const e = conMaterial(lista(a))
    expect(evaluar(paso('verificar_cortes').vuelve_a!.si, e)).toBe(true)
    expect(evaluar(paso('cortar_y_componer').condicion, e)).toBe(false)
    expect(armarPedidoV(paso(PASO_MONTAR), e)!.task).toContain('## Tu lista no se puede ejecutar todavía\nCorrige esto')
  })
  it('🔴 la segunda verificación no arrastra los errores viejos: se verifica la lista nueva', async () => {
    const vieja = { ...BUENA, verificada: false, errores: ['viejo'], devolucion: 'vieja' }
    const r = await ejecutarCodigoV(puertos(), enc(conMaterial(lista(vieja))), pl, paso('verificar_cortes'))
    const a = r.res.artefacto as Record<string, unknown>
    expect(a.verificada).toBe(true)
    expect(a.errores).toBeUndefined()
    expect(a.devolucion).toBeUndefined()
  })
  it('🔴 sin lista: no verificada con su ficha que bloquea', async () => {
    const r = await ejecutarCodigoV(puertos(), enc(conMaterial()), pl, paso('verificar_cortes'))
    expect((r.res.artefacto as Record<string, unknown>).verificada).toBe(false)
    expect(r.res.fichas?.[0]).toMatchObject({ gravedad: 'bloquea' })
  })
})
