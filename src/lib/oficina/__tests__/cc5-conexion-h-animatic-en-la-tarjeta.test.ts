/**
 * 23-dic · SPRINT DE CONEXIÓN · (h) (CC5, cruce de Lenovo 12:03Z) · M7 (#1409): el animatic sale CON SU PROPUESTA en lo que lee la pantalla
 * (`propuestasDeLaDecision`, la fuente «Propuestas» de la dirección). El camino real: el paso `animatic` (`correrAnimatic`, servicios falsos) deja su
 * artefacto → el estado del motor → la tarjeta de cada propuesta. La pantalla va aparte, con su boceto. Puro, sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import type { Encargo, Puertos } from '../puertos'
import type { Plantilla } from '../tipos'
import { ARTEFACTO_ANIMATIC, correrAnimatic } from '../video/paso-animatic'

const U = (p: string, n: number) => `https://almacen.test/oficina/imagenes/${p}-${n}a.png`
const plano = (p: string, n: number) => ({ n, url: U(p, n), prompt: 'x', foto_referencia_id: null, referencia_usada: false, costo_usd: 0.01, generation_id: 'g' })
const MEZCLA = { voz: [{ url: 'https://almacen.test/voz/p1.mp3', en_s: 0 }], musica: null, efectos: [] }
const sonido = (id: string, tramos: Array<[number, number, number]>) => ({ id, segundos: tramos[tramos.length - 1][2], planos: tramos.map(([n, desde, hasta]) => ({ n, desde, hasta })), mezcla: MEZCLA })
const IK = { fase: 'borrador', calidad: { quality: 'low', size: '1024x1536' }, planos: [], hay_imagenes: true, propuestas: [
  { id: 'P1', costo_usd: 0.02, planos: [plano('P1', 1), plano('P1', 2)] },
  { id: 'P2', costo_usd: 0.02, planos: [plano('P2', 1), plano('P2', 2)] },
] }
const SON = { propuestas: [sonido('P1', [[1, 0, 2], [2, 2, 5]]), sonido('P2', [[1, 0, 3], [2, 3, 7]])] }
const PROPUESTAS = ['P1', 'P2', 'P3'].map((id, i) => ({ id, nombre: `Propuesta ${i + 1}`, concepto: 'algo', guion: { segundos: 8, planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'x' }] } }))
const PASOS = [{ clave: 'mesa', tipo: 'codigo', funcion: 'mesa' }, { clave: 'aprobar_propuestas', tipo: 'codigo', funcion: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } }]
const PL = (animatic: unknown) => ({ limites: { tope_encargo_usd: 2, video: { animatic } } }) as unknown as Plantilla

function encargo(): Encargo {
  return { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 6, gasto_usd: 0, artefactos: { imagenes_clave: { version: 1, datos: IK }, animatic_sonido: { version: 1, datos: SON } } } } as unknown as Encargo
}
/** el unidor falso: P2 falla (ffmpeg); el almacén guarda */
const P = {
  ahora: () => new Date(1_000),
  video: { async unir(p: { clips: Array<{ url: string }> }) { return /\/P2-/.test(p.clips[0].url) ? { ok: false as const, error: 'ffmpeg salió con 1' } : { ok: true as const, bytes: Buffer.from('mp4') } } },
  async guardarArchivos(_r: string, archivos: Array<{ nombre: string }>) { return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen.test/oficina/cli-1/enc-1/${a.nombre}`])) } },
} as unknown as Puertos

/** lo que lee la pantalla, con (o sin) lo que dejó el paso `animatic` en el estado del motor */
async function tarjeta(animatic: unknown | 'sin paso') {
  const artefactos: Record<string, unknown> = { propuestas_video: { datos: { ronda: 1, propuestas: PROPUESTAS } } }
  if (animatic !== 'sin paso') {
    const r = await correrAnimatic(P, encargo(), PL(animatic))
    artefactos[ARTEFACTO_ANIMATIC] = { version: 1, datos: r.res.artefacto }
  }
  return propuestasDeLaDecision({ id: 'enc-1', brief_id: 'b1' }, { vueltas: {}, artefactos }, PASOS)!.lista
}

describe('CC5 · conexión (h) · el animatic sale con su propuesta en la tarjeta', () => {
  it('🔴 encendido, camino real: P1 trae su mp4, lo que dura y sus cuadros; P2 (no se unió) trae el motivo; P3 (sin animatic) no trae el campo', async () => {
    const l = await tarjeta(true)
    expect(l.map((p) => p.id)).toEqual(['P1', 'P2', 'P3'])
    expect(l[0].animatic).toEqual({ url: expect.stringMatching(/^https:\/\/almacen\.test\/oficina\/cli-1\/enc-1\/animatic-P1-\d+\.mp4$/), segundos: 5, cuadros: 2, error: null })
    expect(l[1].animatic).toEqual({ url: null, segundos: null, cuadros: null, error: 'no se pudo unir: ffmpeg salió con 1' })
    expect(l[2]).not.toHaveProperty('animatic')
  })
  it('🔴 control · apagado (o no `true`), o sin el paso: ninguna propuesta trae el campo y la tarjeta es idéntica a la de hoy', async () => {
    const hoy = await tarjeta('sin paso')
    for (const p of hoy) expect(p).not.toHaveProperty('animatic')
    for (const v of [false, 'true', undefined]) expect(await tarjeta(v), String(v)).toEqual(hoy)
    // con el paso encendido, lo demás de cada propuesta no cambia
    const con = await tarjeta(true)
    expect(con.map(({ animatic: _a, ...resto }) => resto)).toEqual(hoy)
  })
  it('🔴 basura tolerada: sin url válida no hay mp4 (y dice por qué); números raros van null; una fila sin id no se adivina', () => {
    const l = (filas: unknown[]) => propuestasDeLaDecision({ id: 'e', brief_id: 'b' }, { vueltas: {}, artefactos: { propuestas_video: { datos: { ronda: 1, propuestas: PROPUESTAS } }, [ARTEFACTO_ANIMATIC]: { datos: { fase: 'borrador', propuestas: filas } } } }, PASOS)!.lista
    expect(l([{ id: 'P1', url: 'ftp://x', segundos: 5, cuadros: 2 }])[0].animatic).toEqual({ url: null, segundos: null, cuadros: null, error: 'el animatic no salió' })
    expect(l([{ id: 'P1', url: 'https://a.test/x.mp4', segundos: -1, cuadros: 'dos' }])[0].animatic).toEqual({ url: 'https://a.test/x.mp4', segundos: null, cuadros: null, error: null })
    expect(l([{ url: 'https://a.test/x.mp4', segundos: 5, cuadros: 2 }])[0]).not.toHaveProperty('animatic')
  })
})
