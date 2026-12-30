/**
 * 21-dic · M6 (CC3) · EL NIVEL DE LOS EFECTOS POR MEDIDA, del lado de la plataforma · interruptor APAGADO `limites.video.efectos_medidos`.
 * Emilio (21:27Z): «nivel de efectos fijado por medida estándar (unos dB bajo la voz, audibles) y medido en cada pieza — Emilio NO elige a oído».
 * Lenovo (22:55Z): P2 ✅ 6 dB bajo la voz, aceptable 3–9 · P3 ✅ a Riesgos solo lo que queda fuera de rango; todo al artefacto.
 * La medida en sí (ffmpeg real) se prueba en services/agent-runner/src/lib/__tests__/efectos-medidos.test.ts.
 */
import { describe, expect, it } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { parsearBrief } from '../brief'
import { plantillaDe } from '../orquestador'
import { ejecutarCodigoV, recibirVideo } from '../orquestador-video'
import { brazo, hastaElBrazo, hecho } from './s2-4-arnes'
import { VIDEO_MESA_POR_SEGUNDO } from '../plantillas/video-mesa'
import type { Encargo } from '../puertos'
import { estadoInicial, type Plantilla } from '../tipos'
import {
  ABAJO_DE_LA_VOZ_DB, CABECERA_DE_LA_MEDIDA, RANGO_ACEPTABLE_DB, avisosDeLaMedida, efectosMedidosEncendido, leerMedidaDelSonido,
  type MedidaDelSonido, type EfectoMedido,
} from '../video/mezcla'
import { unirClips } from '../video/motor-planos'
import { FUENTES, crearMemoria } from './memoria'

const efecto = (en_s: number, debajo_db: number | null, o: Partial<EfectoMedido> = {}): EfectoMedido => ({
  i: 0, en_s, toma_lufs: -20, referencia: { lufs: -16, de: 'voz' }, ganancia_db: 0, alcanza: true,
  medido: { efecto_lufs: debajo_db === null ? null : -16 - debajo_db, referencia_lufs: -16, debajo_db, en_rango: debajo_db !== null && debajo_db >= 3 && debajo_db <= 9 },
  ...o,
})
const medida = (...efectos: EfectoMedido[]): MedidaDelSonido => ({ abajo_db: 6, video_lufs: -18, efectos })

describe('M6 · el interruptor y la medida estándar', () => {
  it('🔴 solo `true` lo enciende (ni la cadena, ni 1, ni la ausencia)', () => {
    expect(efectosMedidosEncendido({ limites: { video: { efectos_medidos: true } } } as never)).toBe(true)
    for (const v of [false, 'true', 1, null, undefined]) expect(efectosMedidosEncendido({ limites: { video: { efectos_medidos: v } } } as never)).toBe(false)
    expect(efectosMedidosEncendido({ limites: {} } as never)).toBe(false)
    expect(efectosMedidosEncendido(null)).toBe(false)
  })
  it('🔴 la medida de Lenovo: 6 dB bajo la voz, aceptable de 3 a 9', () => {
    expect(ABAJO_DE_LA_VOZ_DB).toBe(6)
    expect(RANGO_ACEPTABLE_DB).toEqual({ min: 3, max: 9 })
  })
})

describe('M6 · la medida vuelve del unidor (cabecera `X-Medida-Del-Sonido`)', () => {
  it('🔴 se lee el JSON codificado; si falta, está roto o no tiene la forma, null (el video sale igual)', () => {
    const m = medida(efecto(1, 6))
    expect(CABECERA_DE_LA_MEDIDA).toBe('X-Medida-Del-Sonido')
    expect(leerMedidaDelSonido(encodeURIComponent(JSON.stringify(m)))).toEqual(m)
    for (const h of [null, undefined, '', '%E0%A4%A', encodeURIComponent('{roto'), encodeURIComponent('{"efectos":[]}'), encodeURIComponent('{"abajo_db":6}'), encodeURIComponent('null')]) expect(leerMedidaDelSonido(h)).toBeNull()
  })
  const adaptador = (cabecera?: string) => {
    const f = (async () => new Response(new Uint8Array(Buffer.from('mp4')), { status: 200, headers: { 'content-type': 'video/mp4', ...(cabecera !== undefined ? { [CABECERA_DE_LA_MEDIDA]: cabecera } : {}) } })) as unknown as typeof fetch
    return crearPuertos({} as never, { baseUrl: 'https://x.test', internalKey: 'k', runnerUrl: 'https://runner.test' }, f)
  }
  const pedido = { clips: [{ url: 'https://a.test/c1.mp4', segundos: 3 }], relacion: '9:16', resolucion: '720p' }
  it('🔴 el adaptador devuelve la medida con el video; sin cabecera o rota, el video solo', async () => {
    const m = medida(efecto(1, 6))
    expect(await adaptador(encodeURIComponent(JSON.stringify(m))).video!.unir!(pedido)).toEqual({ ok: true, bytes: Buffer.from('mp4'), medida: m })
    expect(await adaptador().video!.unir!(pedido)).toEqual({ ok: true, bytes: Buffer.from('mp4') })
    expect(await adaptador('basura').video!.unir!(pedido)).toEqual({ ok: true, bytes: Buffer.from('mp4') })
  })
  it('🔴 `unirClips` deja la medida en el video unido; sin medida, como hoy', async () => {
    const m = medida(efecto(1, 2))
    const P = (conMedida: boolean) => ({
      video: { unir: async () => ({ ok: true as const, bytes: Buffer.from('mp4'), ...(conMedida ? { medida: m } : {}) }) },
      guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: 'https://a.test/unido.mp4' } }),
    }) as never
    const clips = [{ video_url: 'https://a.test/c1.mp4', cortar_a_s: 3 }]
    const mezcla = { voz: [], musica: null, efectos: [{ url: 'https://a.test/hit.wav', en_s: 1, volumen_db: -6 }], efectos_medidos: { abajo_db: 6 } }
    expect(await unirClips(P(true), { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', mezcla)).toEqual({ ok: true, video_url: 'https://a.test/unido.mp4', medida_del_sonido: m })
    expect(await unirClips(P(false), { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', mezcla)).toEqual({ ok: true, video_url: 'https://a.test/unido.mp4' })
  })
})

describe('M6 · P3: a Riesgos solo lo que queda fuera de rango', () => {
  it('🔴 en rango (3, 6 y 9 dB), nada', () => {
    expect(avisosDeLaMedida(medida(efecto(1, 3), efecto(2, 6), efecto(3, 9)))).toEqual([])
  })
  it('🔴 debajo de 3: puede tapar la voz · encima de 9: puede no oírse · con el segundo y lo medido', () => {
    expect(avisosDeLaMedida(medida(efecto(1.25, 2.04), efecto(8.5, 11.96)))).toEqual([
      'el efecto del segundo 1,3 quedó 2 dB bajo la voz (lo aceptable es de 3 a 9): puede tapar la voz',
      'el efecto del segundo 8,5 quedó 12 dB bajo la voz (lo aceptable es de 3 a 9): puede no oírse',
    ])
  })
  it('🔴 sin voz, la referencia es el sonido del video · sin medida, se dice y con la causa', () => {
    expect(avisosDeLaMedida(medida(efecto(2, 1, { referencia: { lufs: -18, de: 'video' } }), efecto(4, null, { causa: 'la toma está en silencio' }), efecto(5, null)))).toEqual([
      'el efecto del segundo 2 quedó 1 dB bajo el sonido del video (lo aceptable es de 3 a 9): puede tapar la voz',
      'el efecto del segundo 4 no se pudo medir (la toma está en silencio)',
      'el efecto del segundo 5 no se pudo medir',
    ])
  })
  it('🔴 sin medida o con una rota, nada (nunca lanza)', () => {
    for (const m of [undefined, null, {} as never, { efectos: 'x' } as never, { efectos: [null] } as never]) expect(() => avisosDeLaMedida(m)).not.toThrow()
    expect(avisosDeLaMedida(undefined)).toEqual([])
    expect(avisosDeLaMedida({ efectos: 'x' } as never)).toEqual([])
  })

  // el camino real: el chequeo del video lee el artefacto `video` y deja las fichas de Riesgos
  const fichasDelChequeo = async (m?: MedidaDelSonido) => {
    const brief = parsearBrief(['## Briefs', '', '### BRF-M6 · Instagram · reel', '- QUÉ ES: un reel del local', '- MENSAJE: venir hoy', ''].join('\n'), 'BRF-M6')!
    const video = { request_id: 'r', status: 'completed', simulado: false, video_url: 'https://a.test/v.mp4', url_proveedor: null, copia: 'bucket', costo_usd: 1, costo_estimado_usd: 1, expires_at: null, enviado_en: 'x', terminado_en: 'x', aviso: null, ...(m ? { medida_del_sonido: m } : {}) }
    const enc = {
      id: 'e1', client_id: 'c1', familia: 'video_mesa',
      estado_del_motor: { ...estadoInicial(), artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief, proporcion: '9:16', F: FUENTES, familia: 'video', plataforma: 'instagram', elementos: [], formato_video: 'reel' } },
        copy_video: { version: 1, version_consumida: 0, datos: { pie_de_foto: 'Ven hoy.', hashtags: ['#local'] } },
        video: { version: 1, version_consumida: 0, datos: video },
      } },
    } as unknown as Encargo
    const M = crearMemoria({ plantilla: VIDEO_MESA_POR_SEGUNDO as Plantilla })
    const pl = await plantillaDe(M.P, enc)
    const s = await ejecutarCodigoV(M.P, enc, pl, pl.pasos.find((p) => p.funcion === 'chequeos_video')!)
    return (s.res.fichas ?? []).filter((f) => String(f.contra_que).startsWith('medida del sonido')).map((f) => ({ gravedad: f.gravedad, que: f.que }))
  }
  it('🔴 por el chequeo del video: una ficha de sugerencia por efecto fuera de rango; los de rango, ninguna; sin medida, ninguna', async () => {
    expect(await fichasDelChequeo(medida(efecto(1, 6), efecto(2, 2), efecto(3, 12)))).toEqual([
      { gravedad: 'sugerencia', que: 'el efecto del segundo 2 quedó 2 dB bajo la voz (lo aceptable es de 3 a 9): puede tapar la voz' },
      { gravedad: 'sugerencia', que: 'el efecto del segundo 3 quedó 12 dB bajo la voz (lo aceptable es de 3 a 9): puede no oírse' },
    ])
    expect(await fichasDelChequeo(medida(efecto(1, 6)))).toEqual([])
    expect(await fichasDelChequeo()).toEqual([])
  })
})

describe('M6 · la medida queda en el artefacto del video (todo ahí, P3)', () => {
  it('🔴 lo que trae el brazo se guarda en `video.medida_del_sonido`; sin medida, la llave no aparece', async () => {
    for (const m of [medida(efecto(1, 6), efecto(2, 12)), undefined]) {
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const { M, id, ultima } = await hastaElBrazo(b)
      const n = Number((ultima.cuerpo.turno as { n: number }).n)
      await recibirVideo(M.P, id, n, { ok: true, status: 'completed', video_url: 'https://bucket.test/v.mp4', url_proveedor: null, costo_usd: 1, expires_at: null, copia: 'bucket', aviso: null, ...(m ? { medida_del_sonido: m } : {}) })
      const v = M.encargos.get(id)!.estado_del_motor.artefactos['video'].datos as Record<string, unknown>
      expect(v.video_url).toBe('https://bucket.test/v.mp4')
      if (m) expect(v.medida_del_sonido).toEqual(m)
      else expect('medida_del_sonido' in v).toBe(false)
    }
  })
})
