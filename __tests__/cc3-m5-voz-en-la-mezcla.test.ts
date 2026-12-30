/**
 * 21-dic · M5 «una sola locución por pieza» (CC3) · LA VOZ EN LA MEZCLA. Decisión de Emilio (21:25Z): «construir la mezcla (voz + música + efectos)
 * para que suene en el video». Hasta hoy la mezcla iba siempre con `voz: []` (`mezcla.ts:93`) y la pieza salía con la voz que inventa cada clip.
 * Interruptor APAGADO: `limites.video.locucion`. Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
 */
import { describe, expect, it } from 'vitest'
import { leerLock } from '../src/lib/voz/kit'
import { BASE_DE_LOS_EFECTOS_DB, HOLGURA_DE_LA_VOZ_S, locucionEncendida, mezclaDeLaPieza, vozDeLaPieza, type MezclaDelUnidor, type PlanoConSonido } from '../src/lib/oficina/video/mezcla'
import { HOLGURA_DEL_TRAMO_S } from '../src/lib/oficina/video/locucion'
import { unirClips } from '../src/lib/oficina/video/motor-planos'
import fs from 'node:fs'
import path from 'node:path'

const L = leerLock(JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'kit-launch-0.lock.json'), 'utf8')))
const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const tomaUrl = (a: string) => `${ALM}/${a}`
const urls = Object.fromEntries(Object.values(L).flatMap((p) => p.tomas).map((t) => [t, tomaUrl(t)]))
const voz = (n: number) => `${ALM}/oficina/cli1/enc1/locucion-4/locucion-plano-${n}.wav`
/** el artefacto tal como lo deja `pasoDeLocucion` (`Locucion`, locucion.ts) */
const locucion = (tramos: Array<{ plano: number; duracion_s: number }>) => ({
  hay_locucion: true,
  tramos: tramos.map((t) => ({ plano: t.plano, desde: 0, hasta: 4, texto: `frase ${t.plano}`, url: voz(t.plano), duracion_s: t.duracion_s, cabe: true })),
  voz: { motor: 'kokoro', voz: 'em_alex', velocidad: 1, aprobado_por: 'Emilio' },
  avisos: [],
})
const clips3 = [1, 2, 3].map((n) => ({ n, cortar_a_s: 4 }))

describe('M5 · el interruptor', () => {
  it('🔴 solo `locucion: true` la enciende; ausente, texto, 1 o sin plantilla = apagada', () => {
    const pl = (v: unknown) => ({ limites: { video: { locucion: v } } }) as never
    expect(locucionEncendida(pl(true))).toBe(true)
    for (const v of [undefined, 'true', 1, false, null]) expect(locucionEncendida(pl(v))).toBe(false)
    expect(locucionEncendida({ limites: {} } as never)).toBe(false)
    expect(locucionEncendida(null)).toBe(false)
  })
  it('🔴 la holgura de la mezcla es la misma que la del paso de locución', () => {
    expect(HOLGURA_DE_LA_VOZ_S).toBe(HOLGURA_DEL_TRAMO_S)
  })
})

describe('M5 · la voz ubicada en el video unido (vozDeLaPieza)', () => {
  it('🔴 cada tramo entra al inicio de SU plano (suma de los clips anteriores), en orden', () => {
    const r = vozDeLaPieza(locucion([{ plano: 3, duracion_s: 2 }, { plano: 1, duracion_s: 3.5 }]), clips3)
    expect(r).toEqual({ voz: [{ url: voz(1), en_s: 0 }, { url: voz(3), en_s: 8 }], avisos: [] })
  })
  it('🔴 con largos distintos y en el orden rearmado por el dueño (M11a), el inicio sale del orden de los clips', () => {
    const r = vozDeLaPieza(locucion([{ plano: 1, duracion_s: 2 }, { plano: 2, duracion_s: 2 }, { plano: 3, duracion_s: 2 }]), [{ n: 3, cortar_a_s: 5 }, { n: 1, cortar_a_s: 4.5 }, { n: 2, cortar_a_s: 6 }])
    expect(r.voz).toEqual([{ url: voz(3), en_s: 0 }, { url: voz(1), en_s: 5 }, { url: voz(2), en_s: 9.5 }])
  })
  it('🔴 sin locución (la hoja no la pidió, en seco, «Sin voz»): nada, y sin aviso (el paso de locución ya dejó su ficha)', () => {
    expect(vozDeLaPieza({ hay_locucion: false, tramos: [], causa: 'x', avisos: [] }, clips3)).toEqual({ voz: [], avisos: [] })
    expect(vozDeLaPieza(undefined, clips3)).toEqual({ voz: [], avisos: [] })
    expect(vozDeLaPieza({ hay_locucion: true, tramos: [] }, clips3)).toEqual({ voz: [], avisos: [] })
    // 🟡 k11 de CC7 · la guarda es la que respeta «Sin voz» del dueño: aunque vinieran tramos válidos, `hay_locucion` distinto de true = sin voz
    const valido = locucion([{ plano: 1, duracion_s: 2 }]).tramos
    for (const hay of [false, undefined, 'true', 1]) expect(vozDeLaPieza({ hay_locucion: hay, tramos: valido }, clips3)).toEqual({ voz: [], avisos: [] })
  })
  it('🔴 TODO O NADA: si un plano con voz no está en el video unido, la pieza sale sin locución y lo dice', () => {
    const r = vozDeLaPieza(locucion([{ plano: 1, duracion_s: 2 }, { plano: 4, duracion_s: 2 }]), clips3)
    expect(r).toEqual({ voz: [], aviso: 'la pieza sale sin locución: el plano 4 no está en el video unido', avisos: [] })
    const dos = vozDeLaPieza(locucion([{ plano: 4, duracion_s: 2 }, { plano: 5, duracion_s: 2 }]), clips3)
    expect(dos.aviso).toBe('la pieza sale sin locución: los planos 4, 5 no están en el video unido')
  })
  it('🔴 TODO O NADA: un tramo incompleto (sin dirección, sin duración, plano raro) = sin locución y aviso', () => {
    const base = locucion([{ plano: 1, duracion_s: 2 }, { plano: 2, duracion_s: 2 }])
    for (const roto of [{ url: '' }, { url: 7 }, { duracion_s: 0 }, { duracion_s: 'dos' }, { plano: 1.5 }, { plano: 'uno' }]) {
      const l = { ...base, tramos: [base.tramos[0], { ...base.tramos[1], ...roto }] }
      expect(vozDeLaPieza(l, clips3)).toEqual({ voz: [], aviso: 'la pieza sale sin locución: un tramo de la voz llegó incompleto', avisos: [] })
    }
    expect(vozDeLaPieza({ ...base, tramos: [null] }, clips3).aviso).toBe('la pieza sale sin locución: un tramo de la voz llegó incompleto')
  })
  it('🔴 una voz más larga que su plano entra igual (no se recorta) y se avisa; dentro de la holgura, sin aviso', () => {
    const r = vozDeLaPieza(locucion([{ plano: 1, duracion_s: 4 + HOLGURA_DE_LA_VOZ_S }, { plano: 2, duracion_s: 4.5 }]), clips3)
    expect(r.voz).toEqual([{ url: voz(1), en_s: 0 }, { url: voz(2), en_s: 4 }])
    expect(r.avisos).toEqual(['plano 2: la voz dura 4.5 s y el plano 4.0 s; pisa al plano siguiente'])
  })
})

describe('M5 · la mezcla de una pieza lleva la voz (mezclaDeLaPieza)', () => {
  const planos = [{ n: 1, sonido: [{ papel: 'hit', en_s: 1 }] }, { n: 2 }, { n: 3 }] as PlanoConSonido[]
  const kit = async () => ({ ok: true as const, lock: L, urls })
  const v = [{ url: voz(1), en_s: 0 }, { url: voz(2), en_s: 4 }]
  it('🔴 sin voz, EXACTAMENTE lo de hoy (con y sin efectos)', async () => {
    for (const encendido of [true, false]) {
      const antes = await mezclaDeLaPieza({ encendido, musicaPropia: false, planos, clips: clips3, kit })
      expect(await mezclaDeLaPieza({ encendido, musicaPropia: false, planos, clips: clips3, kit, voz: [] })).toEqual(antes)
      expect(await mezclaDeLaPieza({ encendido, musicaPropia: false, planos, clips: clips3, kit, voz: undefined })).toEqual(antes)
    }
  })
  it('🔴 efectos apagados + voz: la mezcla lleva SOLO la voz (antes no había mezcla)', async () => {
    const r = await mezclaDeLaPieza({ encendido: false, musicaPropia: false, planos, clips: clips3, kit, voz: v })
    expect(r).toEqual({ mezcla: { voz: v, musica: null, efectos: [] }, avisos: [] })
  })
  it('🔴 efectos encendidos + voz: las dos cosas juntas, los efectos como hoy', async () => {
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips: clips3, kit, voz: v })
    expect(r.mezcla).toEqual({ voz: v, musica: null, efectos: [{ url: tomaUrl('hit_1.wav'), en_s: 1, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }] })
  })
  it('🔴 el kit falla: la voz NO se pierde; los efectos sí, con su aviso de siempre', async () => {
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips: clips3, kit: async () => ({ ok: false as const, error: 'servicio caído' }), voz: v })
    expect(r.mezcla).toEqual({ voz: v, musica: null, efectos: [] })
    expect(r.aviso).toBe('el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (servicio caído)')
  })
  it('🔴 el nivel de los efectos (16-dic) sigue igual con voz', async () => {
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, refuerzo: 6, planos, clips: clips3, kit, voz: v })
    expect(r.mezcla?.efectos_sin_bajar).toEqual({ refuerzo_db: 6 })
    expect(r.mezcla?.voz).toEqual(v)
  })
})

describe('M5 · unir: una mezcla con solo voz viaja al unidor, y si falla el aviso nombra la locución', () => {
  const clips = [{ video_url: `${ALM}/a.mp4`, cortar_a_s: 4 }]
  const puertos = (falla: boolean) => {
    const pedidos: Array<{ mezcla?: MezclaDelUnidor }> = []
    const P = { video: { async unir(p: { mezcla?: MezclaDelUnidor }) { pedidos.push(p); return falla && p.mezcla ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: Buffer.from('mp4') } } }, async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALM}/unido.mp4` } } } }
    return { P: P as never, pedidos }
  }
  const soloVoz: MezclaDelUnidor = { voz: [{ url: voz(1), en_s: 0 }], musica: null, efectos: [] }
  it('🔴 solo voz: se pide CON la mezcla', async () => {
    const x = puertos(false)
    await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', soloVoz)
    expect(x.pedidos.map((p) => p.mezcla)).toEqual([soloVoz])
  })
  it('🔴 falla con voz: se une sin mezcla y el aviso dice que se perdió la locución', async () => {
    const x = puertos(true)
    const r = await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', soloVoz)
    expect(r).toEqual({ ok: true, video_url: `${ALM}/unido.mp4`, aviso_de_sonido: 'el video sale con el sonido de los clips, sin la locución ni los efectos: la mezcla falló (ffmpeg 1)' })
  })
  it('🔴 falla sin voz: el aviso de siempre (sin cambios)', async () => {
    const x = puertos(true)
    const r = await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', { voz: [], musica: null, efectos: [{ url: tomaUrl('hit_1.wav'), en_s: 1, volumen_db: -6 }] })
    expect(r).toMatchObject({ aviso_de_sonido: 'el video sale con el sonido de los clips, sin los efectos: la mezcla falló (ffmpeg 1)' })
  })
})

describe('M5 · el orquestador: el paso final de unir lleva la voz solo con el interruptor (camino real, puertos falsos)', async () => {
  const { sondearPlanos } = await import('../src/lib/oficina/orquestador-video')
  const { VIDEO_MESA } = await import('../src/lib/oficina/plantillas/video-mesa')
  const enviados3 = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_estimado_usd: 1, segundos: 4, cortar_a_s: 4 }))
  const hecho = (n: number, seco = false) => ({ ok: true, terminal: true, status: 'completed', video_url: seco ? `https://dry.invalid/videos/req-${n}.mp4` : `${ALM}/videos/req-${n}.mp4`, url_proveedor: null, costo_usd: 1.06, expires_at: null, copia: 'bucket', aviso: null })
  const video: Record<string, unknown> = { ...(VIDEO_MESA.limites.video as Record<string, unknown>), plano_por_plano: true }
  delete video.componer
  async function correr(o: { locucion: unknown; sonido?: boolean; artefacto?: unknown; mezclaFalla?: boolean; enSeco?: boolean }) {
    const pedidos: Array<{ mezcla?: MezclaDelUnidor }> = []
    const v = {
      async estado(id: string) { return hecho(Number(id.slice(4)), o.enSeco) },
      async unir(p: { mezcla?: MezclaDelUnidor }) { pedidos.push(p); return o.mezclaFalla && p.mezcla ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: Buffer.from('mp4') } },
      async kitSonoro() { return { ok: true as const, lock: L, urls, carpeta: 'k', nuevo: false } },
    }
    const pl = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...video, ...(o.sonido ? { sonido: true } : {}), ...(o.locucion === undefined ? {} : { locucion: o.locucion }) } } }
    const artefactos: Record<string, unknown> = { guion: { version: 1, datos: { planos: [{ n: 1, desde: 0, hasta: 4, sonido: [{ papel: 'hit', en_s: 1 }] }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12 }] } } }
    if (o.artefacto !== undefined) artefactos.locucion = { version: 1, datos: o.artefacto }
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', familia: 'video_mesa', estado_del_motor: { gasto_usd: 0, artefactos } }
    const P = { video: v, ahora: () => new Date('2026-11-18T03:00:00Z'), almacen: { async leerPlantilla() { return { plantilla: pl } } }, async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALM}/x.mp4` } } } }
    const r = await sondearPlanos(P as never, enc as never, enviados3, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    return { r: r as { ok: boolean; aviso?: string | null }, pedidos }
  }
  const art = locucion([{ plano: 1, duracion_s: 3 }, { plano: 3, duracion_s: 2.5 }])
  it('🔴 encendida y con locución: la unión lleva la voz en el segundo de cada plano', async () => {
    const x = await correr({ locucion: true, artefacto: art })
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].mezcla).toEqual({ voz: [{ url: voz(1), en_s: 0 }, { url: voz(3), en_s: 8 }], musica: null, efectos: [] })
    expect(x.r).toMatchObject({ ok: true, aviso: null })
  })
  it('🔴 encendida + efectos encendidos: voz y efectos en la misma mezcla', async () => {
    const x = await correr({ locucion: true, sonido: true, artefacto: art })
    expect(x.pedidos[0].mezcla?.voz).toHaveLength(2)
    expect(x.pedidos[0].mezcla?.efectos).toHaveLength(1)
  })
  it('🔴 APAGADA (ausente, «true» en texto, false): aunque exista la locución, la unión de siempre', async () => {
    for (const locucion of [undefined, 'true', false]) {
      const x = await correr({ locucion, artefacto: art })
      expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
      expect(x.r).toMatchObject({ ok: true, aviso: null })
    }
  })
  it('🔴 🟡 de CC6 · encendida y la pieza SIN artefacto de locución: nada en silencio, el aviso llega al video', async () => {
    const x = await correr({ locucion: true })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
    expect(x.r.aviso).toBe('la locución está encendida, pero la pieza no trajo locución: los clips se pidieron sin voz y la pieza sale sin narración')
    // apagada y sin artefacto: como hoy, sin aviso
    expect((await correr({ locucion: undefined })).r.aviso).toBeNull()
    // en seco tampoco avisa (no se pidió nada)
    const seco = await correr({ locucion: true, enSeco: true })
    expect(seco.pedidos).toEqual([])
    expect(seco.r.aviso ?? null).toBeNull()
  })
  it('🔴 encendida pero el plano con voz no está en el video: sin voz y el aviso llega al video', async () => {
    const x = await correr({ locucion: true, artefacto: locucion([{ plano: 1, duracion_s: 3 }, { plano: 7, duracion_s: 2 }]) })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
    expect(x.r.aviso).toBe('la pieza sale sin locución: el plano 7 no está en el video unido')
  })
  it('🔴 una voz que no cabe se avisa en el video (no va a la lista de efectos)', async () => {
    const x = await correr({ locucion: true, artefacto: locucion([{ plano: 1, duracion_s: 6 }]) })
    expect(x.pedidos[0].mezcla?.voz).toEqual([{ url: voz(1), en_s: 0 }])
    expect(x.r.aviso).toBe('plano 1: la voz dura 6.0 s y el plano 4.0 s; pisa al plano siguiente')
  })
  it('🔴 la mezcla con voz falla: se une sin ella y el video dice que perdió la locución', async () => {
    const x = await correr({ locucion: true, artefacto: art, mezclaFalla: true })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([true, false])
    expect(x.r.aviso).toBe('el video sale con el sonido de los clips, sin la locución ni los efectos: la mezcla falló (ffmpeg 1)')
  })
  it('🔴 en seco no se lee la locución ni se une con voz', async () => {
    const x = await correr({ locucion: true, artefacto: art, enSeco: true })
    expect(x.pedidos).toEqual([])
  })
})
