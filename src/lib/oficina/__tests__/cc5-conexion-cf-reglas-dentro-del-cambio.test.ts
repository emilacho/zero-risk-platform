/**
 * 23-dic · SPRINT DE CONEXIÓN (Lenovo 12:03Z) · CC5 (c)+(f) · M12 (pausas de más de 0,8 s y muletillas dentro de un tramo) llega TAMBIÉN al cambio que pide el dueño
 * en un video grabado. Antes: el editor del cambio no veía las palabras con su tiempo ni la regla, `aplicar_cambio` no la medía, y la vuelta de `verificar_cortes`
 * iba a `montar`, que el motor salta tras un cambio aplicado (rearmado): la regla nunca volvía al editor.
 * Punta a punta en seco por el motor real: siembra del cambio → pedido → respuesta → `aplicar_cambio` (el de verdad) → vuelta → `verificar_cortes`. US$ 0, sin red.
 */
import { describe, expect, it } from 'vitest'
import { registrarPaso, siguientePaso } from '../motor'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Encargo, Puertos } from '../puertos'
import { ARTEFACTO_REARMADO, estadoInicial, type Estado, type Plantilla } from '../tipos'
import { ARTEFACTO_CAMBIO, conCambiosPorDentro, estadoParaElCambio, PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO } from '../video/cambio'
import type { TramoConTiempo } from '../video/montajista'

const PALABRAS: TramoConTiempo[] = [
  { desde: 0.0, hasta: 0.4, texto: 'Hola,' }, { desde: 0.5, hasta: 0.8, texto: 'este,' }, { desde: 0.9, hasta: 1.2, texto: 'les' }, { desde: 1.3, hasta: 1.7, texto: 'cuento' },
  { desde: 2.9, hasta: 3.3, texto: 'que' }, { desde: 3.4, hasta: 3.6, texto: 'o' }, { desde: 3.65, hasta: 3.9, texto: 'sea' }, { desde: 4.7, hasta: 5.0, texto: 'ESTE' }, { desde: 5.05, hasta: 5.6, texto: 'producto' },
]
const conLlave = (v: boolean): Plantilla => ({ ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), reglas_del_editor: v } } } as Plantilla)
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const tr = (orden: number, desde: number, hasta: number) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x' })
const ANTERIOR: Estado = {
  ...estadoInicial(), ultimo: 12, pasos_ejecutados: 13,
  artefactos: {
    encargo: art({ brief: { texto: 'reel', red: 'tiktok', formato: 'reel' } }),
    material_grabado: art({ clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://b.test/t.mov', duracion_s: 20, tiene_audio: true, huella_del_original: 'h' }], faltantes: [], rango: { min: 0.5, max: 60 } }),
    transcripciones: art({ por_clip: { toma: { transcripcion: [{ desde: 0, hasta: 5.6, texto: 'Hola, este, les cuento que o sea este producto' }], palabras: PALABRAS } } }),
    lista_de_cortes: art({ linea: [tr(1, 0, 5.6)], encima: [], verificada: true }),
  },
}
const enc = (e: Estado) => ({ id: 'enc-2', client_id: 'c', estado_del_motor: e, dry_run: false }) as unknown as Encargo
const SUCIA = { camino: 'montaje', que_hace: ['quito el saludo'], lista: { linea: [tr(1, 0.9, 5.6)], encima: [] } } // «les cuento … que o sea ESTE producto»: pausa 1,2 s y 2 muletillas
const LIMPIA = { camino: 'montaje', que_hace: ['dejo solo «les cuento»'], lista: { linea: [tr(1, 0.9, 1.7)], encima: [] } }

/** siembra el cambio; el editor responde; corre `aplicar_cambio` de verdad; devuelve el estado registrado y lo que decide el motor después */
async function vuelta(PG: Plantilla, e0: Estado, respuesta: Record<string, unknown>) {
  const s = siguientePaso(e0, PG)
  if (s.accion !== 'ejecutar' || s.paso.clave !== PASO_INTERPRETAR_CAMBIO) throw new Error(`esperaba interpretar: ${JSON.stringify(s)}`)
  const pedido = armarPedidoV(s.paso, e0, undefined, PG)!.task
  const e1 = registrarPaso(e0, PG, s.indice, { ...procesarValorV(s.paso, respuesta, e0, PG)!.res, costo_usd: 0.2, ...(s.vuelta ? { vuelta: s.vuelta } : {}) })
  const s2 = siguientePaso(e1, PG)
  if (s2.accion !== 'ejecutar' || s2.paso.clave !== PASO_APLICAR_CAMBIO) throw new Error('esperaba aplicar')
  const out = await ejecutarCodigoV({} as Puertos, enc(e1), PG, s2.paso)
  const e2 = registrarPaso(e1, PG, s2.indice, out.res)
  return { pedido, out, e2, sig: siguientePaso(e2, PG) }
}
const sembrar = (PG: Plantilla) => {
  const r = estadoParaElCambio(PG, ANTERIOR, { pedido: 'Quita el saludo', desde_encargo: 'enc-1' })
  if (!r.ok) throw new Error(r.error)
  return r.estado
}

describe('CC5 · conexión (c)+(f) · las reglas del editor (M12) dentro del cambio grabado', () => {
  const PG = conCambiosPorDentro(conLlave(true))

  it('🔴 eslabón 1 · el editor del cambio VE las palabras con su tiempo, lo medido y la regla con número', async () => {
    const { pedido } = await vuelta(PG, sembrar(PG), LIMPIA)
    expect(pedido).toContain('- Palabras con su tiempo: Hola, (0–0,4)')
    expect(pedido).toContain('- Pausas de más de 0,8 s (medidas): 1,7–2,9 s (1,2 s)')
    expect(pedido).toContain('## Revisa segmento por segmento (reglas con número)')
    expect(pedido.indexOf('## Revisa segmento')).toBeLessThan(pedido.indexOf('## Formato de tu respuesta'))
  })

  it('🔴 eslabón 2 · `aplicar_cambio` mide la regla: lo sucio NO se aplica y vuelve UNA vez al editor con el tramo y lo que quedó', async () => {
    const a = await vuelta(PG, sembrar(PG), SUCIA)
    expect(a.out.fallido).toBeUndefined()
    expect(a.e2.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: false })
    expect(a.e2.artefactos[ARTEFACTO_REARMADO]).toBeUndefined()
    expect(a.sig).toMatchObject({ accion: 'ejecutar', vuelta: PASO_APLICAR_CAMBIO })
    expect(a.sig.accion === 'ejecutar' && a.sig.paso.clave).toBe(PASO_INTERPRETAR_CAMBIO)
    // la segunda respuesta, limpia, se aplica; el pedido de esa vuelta trae lo que falló
    const b = await vuelta(PG, a.e2, LIMPIA)
    expect(b.pedido).toContain('tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip), «o sea» en 3,4 s del clip, «este» en 4,7 s del clip')
    expect(b.e2.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: true, avisos: [] })
    expect(b.sig.accion === 'ejecutar' && b.sig.paso.clave).toBe('verificar_cortes')
  })

  it('🔴 eslabón 3 · sin vuelta, lo sucio se aplica con AVISO, y `verificar_cortes` (tras el rearmado) no lo manda a `montar`, que el motor saltaría', async () => {
    const a = await vuelta(PG, sembrar(PG), SUCIA)
    const b = await vuelta(PG, a.e2, SUCIA)
    expect(b.e2.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: true })
    expect(String((b.e2.artefactos[ARTEFACTO_CAMBIO].datos as { avisos: string[] }).avisos)).toContain('tramo 1 de la línea: conserva una pausa de 1,2 s')
    expect(b.e2.artefactos[ARTEFACTO_REARMADO]).toBeDefined()
    if (b.sig.accion !== 'ejecutar' || b.sig.paso.clave !== 'verificar_cortes') throw new Error('esperaba verificar_cortes')
    const v = await ejecutarCodigoV({} as Puertos, enc(b.e2), PG, b.sig.paso)
    expect(v.res.artefacto).toMatchObject({ verificada: true })
    expect(String((v.res.artefacto as { avisos: string[] }).avisos)).toContain('«o sea» en 3,4 s del clip')
    expect(v.res.fichas?.some((f) => f.gravedad === 'bloquea')).toBe(false)
  })

  it('🔴 control · llave apagada: el pedido del cambio es el de siempre y lo sucio se aplica sin vuelta ni aviso de reglas', async () => {
    const PA = conCambiosPorDentro(conLlave(false))
    const a = await vuelta(PA, sembrar(PA), SUCIA)
    expect(a.pedido).not.toContain('Palabras con su tiempo')
    expect(a.pedido).not.toContain('## Revisa segmento por segmento')
    expect(a.e2.artefactos[ARTEFACTO_CAMBIO].datos).toMatchObject({ aplicado: true, avisos: [] })
  })

  it('🔴 control · sin cambio (montaje de siempre), `verificar_cortes` sigue mandando la regla de vuelta a `montar`', async () => {
    const PL = conLlave(true)
    const iv = PL.pasos.findIndex((p) => p.clave === 'verificar_cortes')
    const e = { ...ANTERIOR, ultimo: iv - 1, vueltas: {}, artefactos: { ...ANTERIOR.artefactos, lista_de_cortes: { version: 2, version_consumida: 1, datos: SUCIA.lista } } } as unknown as Estado
    const v = await ejecutarCodigoV({} as Puertos, enc(e), PL, PL.pasos[iv])
    expect(v.res.artefacto).toMatchObject({ verificada: false })
    expect(String((v.res.artefacto as { errores: string[] }).errores)).toContain('tramo 1 de la línea: conserva una pausa de 1,2 s')
    // con la vuelta ya usada, la regla queda de aviso (como antes)
    const gastada = await ejecutarCodigoV({} as Puertos, enc({ ...e, vueltas: { verificar_cortes: 1 } } as Estado), PL, PL.pasos[iv])
    expect(gastada.res.artefacto).toMatchObject({ verificada: true })
    expect(String((gastada.res.artefacto as { avisos: string[] }).avisos)).toContain('tramo 1 de la línea: conserva una pausa de 1,2 s')
  })
})
