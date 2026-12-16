/**
 * 13-dic · Sprint 4 (CC4) · unir el material grabado: el pedido verificado viaja al unidor con `desde`, `encima` y `cola_s`; el adaptador los manda
 * solo si traen algo (el cuerpo de siempre no cambia); la mezcla que falla no tumba la pieza.
 */
import { describe, expect, it } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { VIDEO_SIMULADO_DEL_GRABADO, unirElGrabado } from '../video/motor-grabado'
import type { PedidoDeCortes } from '../video/cortes'
import type { MezclaDelUnidor } from '../video/mezcla'

const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina/grabado'
const pedido: PedidoDeCortes = {
  clips: [{ url: `${ALM}/toma.mov`, desde: 9.9, segundos: 1.2 }, { url: `${ALM}/toma.mov`, desde: 30.1, segundos: 2 }],
  encima: [{ url: `${ALM}/plato.mov`, desde: 4, segundos: 1.5, en_s: 1.6 }],
  cola_s: 2.5,
}
const enc = { id: 'enc1', client_id: 'cli1' }

function puertos(respuestas: Array<{ ok: true; bytes: Buffer } | { ok: false; error: string }>) {
  const pedidos: unknown[] = []
  const guardados: string[] = []
  const P = {
    video: { unir: async (p: unknown) => { pedidos.push(p); return respuestas.shift() ?? { ok: false as const, error: 'sin respuesta' } } },
    guardarArchivos: async (carpeta: string, archivos: Array<{ nombre: string }>) => { guardados.push(`${carpeta}/${archivos[0].nombre}`); return { ok: true as const, urls: { [archivos[0].nombre]: `${ALM}/${archivos[0].nombre}` } } },
  }
  return { P: P as never, pedidos, guardados }
}

describe('unir el material grabado', () => {
  it('🔴 el pedido viaja con desde, encima y cola; el mp4 se guarda en la carpeta del encargo', async () => {
    const x = puertos([{ ok: true, bytes: Buffer.from('mp4') }])
    const r = await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 1000)
    expect(x.pedidos).toEqual([{ clips: pedido.clips, relacion: '9:16', resolucion: '720p', encima: pedido.encima, cola_s: 2.5 }])
    expect(x.guardados).toEqual(['oficina/cli1/enc1/grabado-unido-1000.mp4'])
    expect(r).toEqual({ ok: true, video_url: `${ALM}/grabado-unido-1000.mp4` })
  })
  it('🔴 sin tomas encima ni placa: no van los campos', async () => {
    const x = puertos([{ ok: true, bytes: Buffer.from('mp4') }])
    await unirElGrabado(x.P, enc, { ...pedido, encima: [], cola_s: 0 }, '9:16', '720p', 1)
    expect(x.pedidos).toEqual([{ clips: pedido.clips, relacion: '9:16', resolucion: '720p' }])
  })
  it('🔴 la mezcla que falla: se une otra vez sin ella y vuelve el aviso (la pieza no se pierde)', async () => {
    const m: MezclaDelUnidor = { voz: [], musica: null, efectos: [{ url: `${ALM}/hit.wav`, en_s: 0.5, volumen_db: -15 }] }
    const x = puertos([{ ok: false, error: 'ffmpeg 1' }, { ok: true, bytes: Buffer.from('mp4') }])
    const r = await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 2, m)
    expect(x.pedidos.length).toBe(2)
    expect((x.pedidos[0] as { mezcla?: unknown }).mezcla).toEqual(m)
    expect((x.pedidos[1] as { mezcla?: unknown }).mezcla).toBeUndefined()
    expect(r.ok && r.aviso_de_sonido).toContain('la mezcla falló (ffmpeg 1)')
  })
  it('🔴 la mezcla vacía no se manda; un error sin mezcla sube con su motivo', async () => {
    const x = puertos([{ ok: false, error: 'el original no se puede leer por rango (200)' }])
    const r = await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 3, { voz: [], musica: null, efectos: [] })
    expect(x.pedidos.length).toBe(1)
    expect((x.pedidos[0] as { mezcla?: unknown }).mezcla).toBeUndefined()
    expect(r).toEqual({ ok: false, error: 'no se pudo cortar y unir el material grabado: el original no se puede leer por rango (200)' })
  })
  it('en seco (direcciones simuladas) no sale a la red; sin unidor conectado, error claro', async () => {
    const x = puertos([])
    const seco: PedidoDeCortes = { clips: [{ url: 'https://dry.invalid/a.mov', desde: 0, segundos: 2 }], encima: [], cola_s: 0 }
    expect(await unirElGrabado(x.P, enc, seco, '9:16', '720p', 4)).toEqual({ ok: true, video_url: VIDEO_SIMULADO_DEL_GRABADO })
    expect(x.pedidos).toEqual([])
    expect(await unirElGrabado({ guardarArchivos: async () => ({ ok: true, urls: {} }) } as never, enc, pedido, '9:16', '720p', 5)).toEqual({ ok: false, error: 'el unidor de video no está conectado' })
  })
})

describe('reparos de CC5 a #1364 (16-dic)', () => {
  it('🔴 g7 · una mezcla con SOLO voz, o con SOLO música, también viaja al unidor (no solo la de efectos)', async () => {
    const soloVoz: MezclaDelUnidor = { voz: [{ url: `${ALM}/voz.wav`, en_s: 0 }], musica: null, efectos: [] }
    const soloMusica: MezclaDelUnidor = { voz: [], musica: { url: `${ALM}/musica.mp3`, volumen_db: -18 }, efectos: [] }
    for (const m of [soloVoz, soloMusica]) {
      const x = puertos([{ ok: true, bytes: Buffer.from('mp4') }])
      await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 6, m)
      expect((x.pedidos[0] as { mezcla?: unknown }).mezcla).toEqual(m)
    }
  })
  it('🔴 g6 · material mezclado (uno de práctica y uno real): NO es seco, se llama al unidor', async () => {
    const x = puertos([{ ok: true, bytes: Buffer.from('mp4') }])
    const mezclado: PedidoDeCortes = { clips: [{ url: 'https://dry.invalid/a.mov', desde: 0, segundos: 2 }, pedido.clips[0]], encima: [], cola_s: 0 }
    const r = await unirElGrabado(x.P, enc, mezclado, '9:16', '720p', 7)
    expect(x.pedidos.length).toBe(1)
    expect(r.ok && r.video_url).not.toBe(VIDEO_SIMULADO_DEL_GRABADO)
  })
  it('🔴 g9 · si el mp4 no se puede guardar, vuelve el error (nunca una dirección vacía)', async () => {
    const x = puertos([{ ok: true, bytes: Buffer.from('mp4') }])
    const P = { ...(x.P as object), guardarArchivos: async () => ({ ok: false as const, error: 'almacén lleno' }) }
    expect(await unirElGrabado(P as never, enc, pedido, '9:16', '720p', 8)).toEqual({ ok: false, error: 'no se pudo guardar el video unido: almacén lleno' })
  })
})

describe('el adaptador: encima y cola viajan al unidor solo si traen algo', () => {
  const armar = () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init?.body))); return new Response(new Uint8Array(Buffer.from('mp4')), { status: 200, headers: { 'content-type': 'video/mp4' } }) }) as unknown as typeof fetch
    const P = crearPuertos({} as never, { baseUrl: 'https://x.test', internalKey: 'k', runnerUrl: 'https://runner.test' }, f)
    return { P, cuerpos }
  }
  it('🔴 con desde, encima y cola; sin ellos, el cuerpo de siempre', async () => {
    const x = armar()
    await x.P.video!.unir!({ clips: pedido.clips, relacion: '9:16', resolucion: '720p', encima: pedido.encima, cola_s: 2.5 })
    await x.P.video!.unir!({ clips: pedido.clips, relacion: '9:16', resolucion: '720p', encima: [], cola_s: 0 })
    expect(x.cuerpos).toEqual([
      { clips: pedido.clips, relacion: '9:16', corto: 720, encima: pedido.encima, cola_s: 2.5 },
      { clips: pedido.clips, relacion: '9:16', corto: 720 },
    ])
  })
})
