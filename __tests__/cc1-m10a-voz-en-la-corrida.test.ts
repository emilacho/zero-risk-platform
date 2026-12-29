/**
 * 29-dic · M10 (a) + M5 · pedido de CC7 (21:57Z) · LA VOZ DENTRO DE UNA CORRIDA. Con `corrida_unica` y `locucion` encendidas a la vez,
 * los planos 1, 2 y 3 salen en UN clip; la voz de cada plano tiene que caer en el inicio de SU plano dentro de ese clip (4 s y 8 s),
 * no perderse porque los planos 2 y 3 «no están en el video unido». Camino real (`sondearPlanos`), puertos falsos, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import type { MezclaDelUnidor } from '../src/lib/oficina/video/mezcla'

const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const voz = (n: number) => `${ALM}/oficina/cli1/enc1/locucion-4/locucion-plano-${n}.wav`
/** el artefacto tal como lo deja `pasoDeLocucion` (`Locucion`, locucion.ts) */
const locucion = (tramos: Array<{ plano: number; duracion_s: number }>) => ({
  hay_locucion: true,
  tramos: tramos.map((t) => ({ plano: t.plano, desde: 0, hasta: 4, texto: `frase ${t.plano}`, url: voz(t.plano), duracion_s: t.duracion_s, cabe: true })),
  voz: { motor: 'kokoro', voz: 'em_alex', velocidad: 1, aprobado_por: 'Emilio' },
  avisos: [],
})

describe('M10 (a) + M5 · la voz de cada plano dentro de la corrida (camino real, puertos falsos)', async () => {
  const { sondearPlanos } = await import('../src/lib/oficina/orquestador-video')
  const { VIDEO_MESA } = await import('../src/lib/oficina/plantillas/video-mesa')
  const video: Record<string, unknown> = { ...(VIDEO_MESA.limites.video as Record<string, unknown>), plano_por_plano: true, locucion: true }
  delete video.componer
  const planosDelGuion = [{ n: 1, desde: 0, hasta: 4 }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12 }]
  async function correr(o: { corrida: boolean }) {
    const pedidos: Array<{ mezcla?: MezclaDelUnidor }> = []
    const v = {
      async estado(id: string) { return { ok: true, terminal: true, status: 'completed', video_url: `${ALM}/videos/${id}.mp4`, url_proveedor: null, costo_usd: 1.06, expires_at: null, copia: 'bucket', aviso: null } },
      async unir(p: { mezcla?: MezclaDelUnidor }) { pedidos.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } },
    }
    const pl = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...video, ...(o.corrida ? { corrida_unica: true } : {}) } } }
    // con la corrida: UN clip (el del plano 1) que lleva los planos 1, 2 y 3 y se corta a 12 s; sin ella, un clip por plano
    const enviados = o.corrida
      ? [{ n: 1, request_id: 'req-1', costo_estimado_usd: 1, segundos: 12, cortar_a_s: 12 }]
      : [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_estimado_usd: 1, segundos: 4, cortar_a_s: 4 }))
    const artefactos: Record<string, unknown> = {
      guion: { version: 1, datos: { planos: planosDelGuion } },
      locucion: { version: 1, datos: locucion([{ plano: 1, duracion_s: 3 }, { plano: 2, duracion_s: 3 }, { plano: 3, duracion_s: 2.5 }]) },
      ...(o.corrida ? { pedido_video: { version: 1, datos: { planos: [{ n: 1, corrida: [1, 2, 3] }] } } } : {}),
    }
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', familia: 'video_mesa', estado_del_motor: { gasto_usd: 0, artefactos } }
    const P = { video: v, ahora: () => new Date('2026-11-18T03:00:00Z'), almacen: { async leerPlantilla() { return { plantilla: pl } } }, async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALM}/x.mp4` } } } }
    const r = await sondearPlanos(P as never, enc as never, enviados, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    return { r: r as { ok: boolean; aviso?: string | null }, pedidos }
  }
  const tresVoces = [{ url: voz(1), en_s: 0 }, { url: voz(2), en_s: 4 }, { url: voz(3), en_s: 8 }]

  it('🔴 corrida + locución: UN clip y la pieza sale CON locución, cada voz en el inicio de su plano (0, 4 y 8 s), sin aviso', async () => {
    const x = await correr({ corrida: true })
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].mezcla).toEqual({ voz: tresVoces, musica: null, efectos: [] })
    expect(x.r).toMatchObject({ ok: true, aviso: null })
  })
  it('🔴 control · sin corrida (un clip por plano): las mismas tres voces en los mismos segundos', async () => {
    const x = await correr({ corrida: false })
    expect(x.pedidos[0].mezcla).toEqual({ voz: tresVoces, musica: null, efectos: [] })
    expect(x.r).toMatchObject({ ok: true, aviso: null })
  })
})
