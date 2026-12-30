/**
 * 30-dic · ENCENDER los arreglos 23 (`reglas_del_editor`, M12 #1395) y 24 (`guia_de_corte`, S4-14 (3) #1426) en `video_grabado` · CC5.
 * LISTA de interruptores aprobada por Lenovo (21:08Z, grupo a: arreglos que no gastan) · reparto de CC7 (21:05Z). En seco y con la FILA VIVA
 * (`fixtures/video-grabado-fila-viva-2026-12-30.json`, v2, solo lectura): las dos llaves solo las lee el editor (paso `montar`) y `verificar_cortes`.
 *  · 24 guía de corte: el editor VE la guía con los silencios medidos de su material; apagada, su pedido es el de hoy.
 *  · 23 reglas: el editor VE las palabras con su tiempo, las pausas y las muletillas, y la sección «segmento por segmento»; `verificar_cortes` LEE
 *    la lista y devuelve UNA vez al editor lo que quedó dentro de un tramo (la vuelta que ya existe en la fila viva); sin vuelta, queda de aviso.
 * Lo que hacen las migraciones `202612302210` y `202612302211` es solo poner la llave en `true` (lo prueba `cc5-encender-arreglos-migraciones`).
 * US$ 0 · sin red · sin base.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { procesarSalida } from '../salida'
import type { Estado, Paso, Plantilla } from '../tipos'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { ESQUEMA_MONTAJE, PASO_MONTAR, type TramoConTiempo } from '../video/montajista'
import { guiaDeCorteEncendida } from '../video/guia-de-corte'
import { reglasDelEditorEncendidas, SECCION_DE_LAS_REGLAS } from '../video/reglas-del-editor'
import FILA_VIVA from './fixtures/video-grabado-fila-viva-2026-12-30.json'
import { crearMemoria } from './memoria'

const viva = FILA_VIVA as unknown as { familia: string; version: number; pasos: Plantilla['pasos']; limites: Plantilla['limites'] }
const plViva = (llaves: Record<string, unknown> = {}): Plantilla => ({
  ...VIDEO_GRABADO_BORRADOR,
  familia: viva.familia,
  pasos: viva.pasos,
  limites: { ...viva.limites, video: { ...(viva.limites.video ?? {}), ...llaves } },
}) as Plantilla
const paso = (pl: Plantilla, clave: string) => pl.pasos.find((p) => p.clave === clave)! as Paso

/** «Hola, este, les cuento … o sea …» con una pausa de 1,2 s (la de M12) */
const PALABRAS: TramoConTiempo[] = [
  { desde: 0.0, hasta: 0.4, texto: 'Hola,' },
  { desde: 0.5, hasta: 0.8, texto: 'este,' },
  { desde: 0.9, hasta: 1.2, texto: 'les' },
  { desde: 1.3, hasta: 1.7, texto: 'cuento' },
  { desde: 2.9, hasta: 3.3, texto: 'que' },
  { desde: 3.4, hasta: 3.6, texto: 'o' },
  { desde: 3.65, hasta: 3.9, texto: 'sea' },
  { desde: 4.7, hasta: 5.0, texto: 'ESTE' },
  { desde: 5.05, hasta: 5.6, texto: 'producto' },
]
const tramo = (orden: number, desde: number, hasta: number) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x' })
const estado = (lista?: unknown, vueltas: Record<string, number> = {}): Estado => ({
  ultimo: 1, pasos_ejecutados: 6, gasto_usd: 0, vueltas, fichas: [],
  artefactos: {
    encargo: { version: 1, version_consumida: 0, datos: { brief: { texto: 'Contar que ya hay entrega a domicilio.', red: 'instagram', formato: 'reel' }, F: { fotos: [] } } },
    material_grabado: { version: 1, version_consumida: 0, datos: { clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://bucket.test/toma.mov', duracion_s: 20, tiene_audio: true }], faltantes: [], rango: { min: 1, max: 60 } } },
    transcripciones: { version: 1, version_consumida: 0, datos: { por_clip: { toma: { transcripcion: [{ desde: 0, hasta: 5.6, texto: 'Hola, este, les cuento que o sea este producto' }], palabras: PALABRAS } } } },
    ...(lista ? { lista_de_cortes: { version: 1, version_consumida: 0, datos: lista } } : {}),
  },
} as unknown as Estado)
const pedido = (pl: Plantilla) => armarPedidoV(paso(pl, PASO_MONTAR), estado(), undefined, pl)!.task
const lista = (linea: unknown[]) => JSON.stringify({ duracion_s: null, linea, encima: [], gancho: null, cierre: null, notas: [], faltantes: [] })
const leer = (pl: Plantilla, linea: unknown[]) => {
  const r = procesarSalida(lista(linea), ESQUEMA_MONTAJE, 1, 0)
  if (!r.ok) throw new Error(JSON.stringify(r))
  return procesarValorV(paso(pl, PASO_MONTAR), r.valor, estado(), pl)!.res.artefacto as Record<string, unknown>
}
const verificar = async (pl: Plantilla, l: unknown, vueltas: Record<string, number> = {}) => {
  const enc = { id: 'enc-1', client_id: 'cli-1', familia: 'video_grabado', dry_run: false, estado_del_motor: estado(l, vueltas) }
  return (await ejecutarCodigoV(crearMemoria({}).P, enc as never, pl, paso(pl, 'verificar_cortes'))).res
}

describe('la fila viva de video_grabado (foto del 30-dic)', () => {
  it('🔴 v2, con el editor (`montar`) y `verificar_cortes`, y ninguna de las dos llaves todavía', () => {
    expect(viva.familia).toBe('video_grabado')
    expect(viva.version).toBe(2)
    const pl = plViva()
    expect(paso(pl, PASO_MONTAR).quien).toBe('video-editor')
    expect(paso(pl, 'verificar_cortes').funcion).toBe('verificar_cortes')
    const v = (viva.limites.video ?? {}) as Record<string, unknown>
    expect(v).not.toHaveProperty('reglas_del_editor')
    expect(v).not.toHaveProperty('guia_de_corte')
    expect(reglasDelEditorEncendidas(pl)).toBe(false)
    expect(guiaDeCorteEncendida(pl)).toBe(false)
  })
})

describe('24 · la guía de corte encendida con la viva', () => {
  it('🔴 lo ve el editor: la guía, con el silencio medido de SU material (1,7–2,9 s de la toma)', () => {
    const t = pedido(plViva({ guia_de_corte: true }))
    expect(t).toContain('## Guía de corte (guía, no regla: tú decides cuándo sirve)')
    expect(t).toMatch(/1[,.]7.{0,6}2[,.]9/)
    // va después del material y antes de «Tu trabajo»
    expect(t.indexOf('## El material')).toBeLessThan(t.indexOf('## Guía de corte'))
    expect(t.indexOf('## Guía de corte')).toBeLessThan(t.indexOf('## Tu trabajo'))
  })
  it('🔴 control: con la fila viva tal cual (o apagada, o con «true» escrito) el pedido del editor es idéntico al de hoy', () => {
    const hoy = pedido(plViva())
    expect(hoy).not.toContain('## Guía de corte')
    for (const v of [false, 'true', 1]) expect(pedido(plViva({ guia_de_corte: v })), String(v)).toBe(hoy)
  })
})

describe('23 · las reglas del editor encendidas con la viva', () => {
  it('🔴 lo ve el editor: las palabras con su tiempo, la pausa y las muletillas medidas, y la sección «segmento por segmento»', () => {
    const t = pedido(plViva({ reglas_del_editor: true }))
    expect(t).toContain('- Palabras con su tiempo: Hola, (0')
    expect(t).toMatch(/Pausas de más de 0[,.]8 s \(medidas\): 1[,.]7–2[,.]9 s \(1[,.]2 s\)/)
    expect(t).toContain('Posibles muletillas (medidas; decide tú si lo son)')
    expect(t).toContain(SECCION_DE_LAS_REGLAS)
  })
  it('🔴 lo lee `verificar_cortes`: lo que quedó dentro de un tramo VUELVE una vez al editor, con el tramo y el segundo', async () => {
    const pl = plViva({ reglas_del_editor: true })
    const r = await verificar(pl, leer(pl, [tramo(1, 0, 5.6)]))
    expect(r.artefacto?.verificada).toBe(false)
    expect(String(r.artefacto?.devolucion)).toContain('- tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip)')
  })
  it('🔴 camino: la vuelta vuelve a `montar` con la devolución en su pedido; ya sin vuelta, queda de aviso y la pieza sigue', async () => {
    const pl = plViva({ reglas_del_editor: true })
    const devuelta = (await verificar(pl, leer(pl, [tramo(1, 0, 5.6)]))).artefacto
    const t = armarPedidoV(paso(pl, PASO_MONTAR), estado(devuelta), undefined, pl)!.task
    expect(t).toContain('- tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip)')
    const sinVuelta = await verificar(pl, leer(pl, [tramo(1, 0, 5.6)]), { verificar_cortes: 9 })
    expect(sinVuelta.artefacto?.verificada).toBe(true)
    expect((sinVuelta.artefacto?.avisos as string[]).join(' ')).toContain('«o sea» en 3,4 s del clip')
  })
  it('🔴 encendida y con un corte limpio: pasa sin vuelta ni avisos de reglas', async () => {
    const pl = plViva({ reglas_del_editor: true })
    const r = await verificar(pl, leer(pl, [tramo(1, 0.9, 1.7), tramo(2, 5.05, 5.6)]))
    expect(r.artefacto?.verificada).toBe(true)
    expect((r.artefacto?.avisos as string[]).join(' ')).not.toContain('conserva')
  })
  it('🔴 control: con la fila viva tal cual (o apagada, o con «true» escrito) ni el pedido ni la verificación cambian', async () => {
    const hoy = plViva()
    const t = pedido(hoy)
    expect(t).not.toContain('Palabras con su tiempo')
    expect(t).not.toContain('## Revisa segmento por segmento')
    for (const v of [false, 'true', 1]) {
      const pl = plViva({ reglas_del_editor: v })
      expect(pedido(pl), String(v)).toBe(t)
      const r = await verificar(pl, leer(pl, [tramo(1, 0, 5.6)]))
      expect(r.artefacto?.verificada, String(v)).toBe(true)
      expect(JSON.stringify(r.fichas ?? []), String(v)).not.toContain('pausa de 1,2 s')
    }
  })
  it('🔴 las dos juntas sobre la viva de HOY (v3: la v2 + `limpiar_voz`, aplicada por CC7 21:16Z): el editor ve la guía y las reglas, una sola vez cada una', () => {
    const t = pedido(plViva({ limpiar_voz: true, guia_de_corte: true, reglas_del_editor: true }))
    expect(t.split('## Guía de corte').length - 1).toBe(1)
    expect(t.split('## Revisa segmento por segmento').length - 1).toBe(1)
  })
})
