/**
 * 01-dic · M16 C2 (CC3) · tramo 3: el paso «pedido» del encargo lleva el ensayo dibujado al clip SOLO si el dueño eligió «ensayo 3D» al aprobar.
 * Sin elección (o con «no»), el pedido es el de siempre: el clip con video de referencia cuesta más. US$ 0: sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'
import type { PedidoDePlano } from '../video/planos'
import type { FotoEtiquetada } from '../fotos'
import type { Plantilla } from '../tipos'

const FOTOS: FotoEtiquetada[] = [{ id: '9f71b0e9-0000-4000-8000-000000000001', url: 'https://abcd.supabase.co/storage/v1/object/public/oficina/fotos/fachada.jpg', origen: 'propia' }]
const guion = {
  ok: true, segundos: 8, audio: 'olas', pie_de_foto: 'pie', hashtags: ['#a'], fotos_ids: [], avisos: [], texto: 'guion',
  planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'La clienta entra' }, { n: 2, desde: 4, hasta: 8, se_ve: 'El bowl en macro' }],
}
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const conB: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true } } }
const pasoPedido = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
const URL1 = 'https://almacen.example/ensayo-plano-1.mp4'
const dibujados = { version: 1, datos: { ensayos: [{ n: 1, url: URL1, segundos: 4, referencia: REFERENCIA_DEL_ENSAYO }], sin_dibujar: [], ancho: 720, alto: 1280 } }
const enc = (extra: Record<string, unknown>) => ({
  id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_mesa', dry_run: false,
  estado_del_motor: {
    artefactos: {
      encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, datos: structuredClone(guion) },
      ...extra,
    },
    gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
  },
})
const aprobada = (o: Record<string, unknown>) => ({ aprobacion_propuestas: { version: 1, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...o } } })
const planosDe = async (extra: Record<string, unknown>) => {
  const r = await ejecutarCodigoV({} as never, enc(extra) as never, conB, pasoPedido)
  expect(r.fallido).toBeUndefined()
  return (r.res.artefacto as { planos: PedidoDePlano[] }).planos
}

describe('el pedido de clips y el ensayo dibujado', () => {
  it('🔴 el dueño eligió «ensayo 3D»: el plano ensayado lleva su video gris y el texto que dice para qué sirve; el otro, como siempre', async () => {
    const p = await planosDe({ ensayos_3d: dibujados, ...aprobada({ ensayo_3d: true }) })
    expect(p[0].videos).toEqual([{ url: URL1, segundos: 4 }])
    expect(p[0].prompt).toMatch(/grey 3D blocking previs/)
    expect(p[1].videos ?? []).toEqual([])
    expect(p[1].prompt).not.toMatch(/previs/)
  })
  it('🔴 eligió «no», no eligió, o no hay aprobación: ningún clip lleva el ensayo aunque esté dibujado', async () => {
    for (const extra of [aprobada({ ensayo_3d: false }), aprobada({}), {}]) {
      const p = await planosDe({ ensayos_3d: dibujados, ...extra })
      expect(p.every((x) => !(x.videos ?? []).length && !/previs/.test(x.prompt)), JSON.stringify(extra)).toBe(true)
    }
  })
  it('eligió «ensayo 3D» pero no se dibujó ninguno: el pedido es el de siempre', async () => {
    const p = await planosDe(aprobada({ ensayo_3d: true }))
    expect(p.every((x) => !(x.videos ?? []).length)).toBe(true)
  })
})
