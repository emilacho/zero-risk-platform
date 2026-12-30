/**
 * 30-dic · ENCENDER el arreglo 22 (`bloques_en_la_revision`, M8 #1395) en `video_mesa` · CC5.
 * LISTA de interruptores aprobada por Lenovo (21:08Z, grupo a: arreglos que no gastan) · reparto de CC7 (21:05Z). En seco y con la FILA VIVA
 * (`fixtures/video-mesa-fila-viva-2026-12-30.json`, v13, solo lectura; la misma foto de CC3 en #1433, byte a byte).
 * La mesa viva YA escribe la «## Estructura» (la convención de la hoja la pide siempre); con la llave, esa estructura viaja con los cuadros a la mirada
 * del video terminado, que dice bloque por bloque si se cumple en su tiempo. Por el camino real del paso:
 *   `cuadros_video` (lee la llave) → `armarPedidoV` (el pedido a la mirada) → `procesarSalida` (el esquema) → `procesarValorV` (la vuelta a la mesa).
 * Lo que hace la migración `202612302212` es solo poner la llave en `true` (lo prueba `cc5-encender-arreglos-migraciones`). US$ 0 · sin red · sin base.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { convencionDelGuion } from '../mesa/pedidos'
import { parametrosDelVideo } from '../video/propuestas'
import { procesarSalida } from '../salida'
import { bloquesEnLaRevisionEncendido } from '../video/bloques'
import { PASO_MIRAR_VIDEO } from '../video/mirada'
import type { Plano } from '../video/guion'
import type { Estado, Plantilla } from '../tipos'
import type { Encargo, Puertos } from '../puertos'
import FILA_VIVA from './fixtures/video-mesa-fila-viva-2026-12-30.json'

const VIVA = FILA_VIVA as unknown as Plantilla & { version: number }
const plViva = (llaves: Record<string, unknown> = {}): Plantilla => ({ ...VIVA, limites: { ...VIVA.limites, video: { ...((VIVA.limites.video ?? {}) as Record<string, unknown>), ...llaves } } }) as Plantilla

// la «## Estructura» como la escribe la mesa (sin el encabezado, como la guarda `guion.ts`)
const ESTRUCTURA = [
  'Bloques: Gancho 0–3 s · Problema 3–8 s · Solución 8–13 s · Llamado 13–15 s',
  'Apertura: la mano que abre la caja · Momento clave: el producto encendido · Cierre: el logo sobre la mesa',
  'Sello: la luz naranja que barre el cuadro · en planos: 1 y 4',
].join('\n')
const PLANOS: Plano[] = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'la mano que abre la caja', rol: 'captar' },
  { n: 2, desde: 3, hasta: 8, se_ve: 'la persona frustrada', rol: 'problema' },
  { n: 3, desde: 8, hasta: 13, se_ve: 'el producto encendido', rol: 'solución', producto: true },
  { n: 4, desde: 13, hasta: 15, se_ve: 'el logo sobre la mesa', rol: 'llamado' },
]
const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
const estadoCon = (cv: Record<string, unknown> | null, gasto = 0): Estado => ({
  ultimo: 1, pasos_ejecutados: 9, gasto_usd: gasto, vueltas: {}, fichas: [], artefactos: {
    encargo: art({ brief: { texto: 'FILA', red: 'instagram', formato: 'reel' }, proporcion: '9:16', F: { fotos: [] } }),
    guion: art({ planos: PLANOS, segundos: 15, estructura: ESTRUCTURA }),
    video: art({ video_url: 'https://x.test/v.mp4' }),
    ...(cv ? { cuadros_video: art(cv) } : {}),
  },
} as unknown as Estado)
const puertos = (): Puertos => ({
  descargar: async () => Buffer.from('mp4'),
  sacarCuadros: async (_b: Buffer, planos: Plano[]) => ({ duracion_s: 15, cuadros: planos.map((p) => ({ plano: p.n, segundo: (p.desde + p.hasta) / 2, parte: 'medio', bytes: Buffer.from('jpg') })), senales: null, guion_grafico: [] }),
  guardarArchivos: async (_r: string, xs: Array<{ nombre: string }>) => ({ ok: true, urls: Object.fromEntries(xs.map((x) => [x.nombre, `https://x.test/${x.nombre}`])) }),
} as unknown as Puertos)
const encargo = (e: Estado): Encargo => ({ id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false, estado_del_motor: e } as unknown as Encargo)
const paso = (pl: Plantilla, clave: string) => pl.pasos.find((p) => p.clave === clave || p.funcion === clave)!

/** el camino de punta a punta del paso: los cuadros con la plantilla `pl`, el pedido a la mirada y la lectura de una respuesta */
async function camino(pl: Plantilla, por_bloque?: unknown) {
  const r = await ejecutarCodigoV(puertos(), encargo(estadoCon(null)), pl, paso(pl, 'cuadros_video'))
  expect(r.fallido).toBeUndefined()
  const cv = r.res.artefacto as Record<string, unknown>
  const e = estadoCon(cv)
  const pedido = armarPedidoV(paso(pl, PASO_MIRAR_VIDEO), e, undefined, pl)!
  const texto = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: PLANOS.map((p) => ({ plano: p.n, se_ve: p.se_ve })), para_la_mesa: '', ...(por_bloque ? { por_bloque } : {}) })
  const s = procesarSalida(texto, 'mirada_video.v1', 0, 1)
  expect(s.ok).toBe(true)
  const mirada = procesarValorV(paso(pl, PASO_MIRAR_VIDEO), (s as { valor: Record<string, unknown> }).valor, e, pl)!.res
  return { cv, pedido: pedido.task, mirada }
}
const BLOQUES = [
  { bloque: 'Gancho', desde: 0, hasta: 3, cumple: false, motivo: 'los 3 primeros segundos son una caja cerrada: nada frena el dedo' },
  { bloque: 'Problema', desde: 3, hasta: 8, cumple: true, motivo: 'la persona frustrada' },
  { bloque: 'Solución', desde: 8, hasta: 13, cumple: true, motivo: 'el producto encendido' },
  { bloque: 'Llamado', desde: 13, hasta: 15, cumple: true, motivo: 'el logo y el pedido' },
]

describe('la fila viva de video_mesa (foto del 30-dic)', () => {
  it('🔴 v13, activa, con `cuadros_video` y la mirada; la llave todavía no está; la mesa viva ya pide la «## Estructura»', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 13, activo: true })
    expect(paso(VIVA, 'cuadros_video').funcion).toBe('cuadros_video')
    expect(paso(VIVA, PASO_MIRAR_VIDEO).salida?.esquema).toBe('mirada_video.v1')
    expect((VIVA.limites.video ?? {}) as Record<string, unknown>).not.toHaveProperty('bloques_en_la_revision')
    expect(bloquesEnLaRevisionEncendido(VIVA)).toBe(false)
    expect(convencionDelGuion(parametrosDelVideo(VIVA))).toContain('## Estructura')
  })
})

describe('22 · los bloques en la revisión, encendidos con la viva', () => {
  it('🔴 lo LEE `cuadros_video`: guarda la estructura de la mesa tal cual; lo VE la mirada: la sección de los bloques, después de los planos', async () => {
    const r = await camino(plViva({ bloques_en_la_revision: true }), BLOQUES.map((b) => ({ ...b, cumple: true })))
    expect(r.cv.bloques_del_guion).toBe(ESTRUCTURA)
    expect(r.pedido).toContain('## Los bloques del guion (cada uno tiene que cumplirse EN SU TIEMPO)')
    expect(r.pedido).toContain(`<estructura>\n${ESTRUCTURA}\n</estructura>`)
    expect(r.pedido).toContain('Agrega a tu JSON el campo `por_bloque`')
    expect(r.pedido.indexOf('## Los planos del guion')).toBeLessThan(r.pedido.indexOf('## Los bloques del guion'))
    expect(r.mirada.artefacto?.vuelve_a_la_mesa).toBe(false)
  })
  it('🔴 camino: un bloque que NO se cumple en su tiempo devuelve el video a la mesa (la vuelta de la fila viva), con el bloque en el aviso', async () => {
    const r = await camino(plViva({ bloques_en_la_revision: true }), BLOQUES)
    expect(r.mirada.artefacto?.vuelve_a_la_mesa).toBe(true)
    expect(String(r.mirada.artefacto?.aviso_a_la_mesa)).toContain('- bloque «Gancho» (0–3 s): no se cumple en su tiempo')
  })
  it('🔴 control: con la fila viva tal cual (o apagada, o con «true» escrito) ni los cuadros, ni el pedido, ni la lectura cambian', async () => {
    const hoy = await camino(plViva())
    expect(hoy.cv).not.toHaveProperty('bloques_del_guion')
    expect(hoy.pedido).not.toContain('## Los bloques del guion')
    expect(hoy.pedido).not.toContain('por_bloque')
    expect(hoy.mirada.artefacto?.vuelve_a_la_mesa).toBe(false)
    for (const v of [false, 'true', 1]) {
      const r = await camino(plViva({ bloques_en_la_revision: v }))
      expect(r.cv, String(v)).toEqual(hoy.cv)
      expect(r.pedido, String(v)).toBe(hoy.pedido)
    }
  })
})
