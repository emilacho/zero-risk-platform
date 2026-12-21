/**
 * 22-dic · (c) calidad elegida en la propuesta (CC2) · Lenovo 00:12Z (1, literal): «al aprobar con 1080p el motor recalcula los topes de ese encargo con la
 * cifra de 1080p ya firmada (no es un tope nuevo)». Boceto de Emilio 20:52Z. Todo detrás de `limites.video.calidad_en_la_propuesta`, APAGADO. US$ 0.
 *  · al ABRIR, con el interruptor, el encargo se reserva con la cifra de la resolución más cara ya firmada (1080p): ninguna elección corta la pieza a medias;
 *  · en cada PASO, los topes siguen la calidad que eligió el dueño (antes de aprobar, la de la plantilla, como hoy).
 */
import { describe, expect, it } from 'vitest'
import { abrirEncargo, plantillaDe } from '../orquestador'
import { VIDEO_MESA_POR_SEGUNDO } from '../plantillas/video-mesa'
import type { Encargo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { aplicarTopesPorDuracion, coberturaDelTope, conResolucion, resolucionMasCara } from '../topes-por-duracion'
import { CALIDADES_DEL_VIDEO } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const plantilla = (on: boolean): Plantilla => {
  const p = copia(VIDEO_MESA_POR_SEGUNDO)
  const v = p.limites.video as Record<string, unknown>
  v.segundos_max = 60
  v.duracion_por_omision_s = 15
  if (on) v.calidad_en_la_propuesta = true
  return p
}
const parte = ['## Briefs', '', '### BRF-CAL · Instagram · reel', '- QUÉ ES: un reel del local', '- DURACIÓN: 30 s · dos momentos', '- MENSAJE: venir hoy', ''].join('\n')
const a = (p: Plantilla, r: string, s?: number) => aplicarTopesPorDuracion(conResolucion(p, r), s).plantilla
const delVideo = (p: Plantilla) => p.pasos.find((x) => x.funcion === 'video')!.tope_usd

describe('las piezas puras', () => {
  it('🔴 la resolución más cara entre las que se pueden elegir es 1080p (con las cifras firmadas)', () => {
    expect(resolucionMasCara(plantilla(true), CALIDADES_DEL_VIDEO)).toBe('1080p')
    expect(resolucionMasCara(plantilla(true), ['720p'])).toBe('720p')
    expect(resolucionMasCara(plantilla(true), [])).toBeNull()
  })
  it('🔴 con otra resolución cambian los topes por segundo, y nada más', () => {
    const p = plantilla(true)
    expect((conResolucion(p, '1080p').limites.video as Record<string, unknown>).resolucion).toBe('1080p')
    expect(a(p, '1080p', 30).limites.tope_encargo_usd).toBeGreaterThan(a(p, '720p', 30).limites.tope_encargo_usd)
    expect(delVideo(a(p, '1080p', 30))).toBe(60)
    expect(delVideo(a(p, '720p', 30))).toBe(58.8)
    expect(conResolucion(p, '1080p').pasos).toBe(p.pasos)
  })
})

describe('🔴 por la oficina (memoria, en seco)', () => {
  const abrirCon = async (on: boolean, tope_usd?: number) => {
    const M = crearMemoria({ plantilla: plantilla(on), parte })
    const r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-CAL', dry_run: true, familia: plantilla(on).familia, ...(tope_usd ? { tope_usd } : {}) }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    return { M, r, enc: [...M.encargos.values()][0] as Encargo | undefined }
  }
  const abrir = async (on: boolean) => {
    const { M, r, enc } = await abrirCon(on)
    expect(r.status, JSON.stringify(r.cuerpo)).toBeLessThan(300)
    return { M, enc: enc as Encargo }
  }
  it('al abrir: un tope de campaña que cubre 720p pero no 1080p no abre la pieza encendida (nunca cortar a medias); apagada sí abre', async () => {
    const req = (r: string) => coberturaDelTope(a(plantilla(true), r, 30), 1e9).requerido
    expect(req('1080p')).toBeGreaterThan(req('720p'))
    const entre = +((req('720p') + req('1080p')) / 2).toFixed(2)
    const off = await abrirCon(false, entre)
    expect(off.r.status, JSON.stringify(off.r.cuerpo)).toBeLessThan(300)
    const on = await abrirCon(true, entre)
    expect(on.r.status).toBe(409)
    expect(on.r.cuerpo.error).toBe('tope_no_cubre')
    expect(on.enc).toBeUndefined()
  })
  const aprobada = (enc: Encargo, calidad?: string): Encargo => ({
    ...enc,
    estado_del_motor: { ...enc.estado_del_motor, artefactos: { ...enc.estado_del_motor.artefactos, aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...(calidad ? { calidad } : {}) } } } },
  } as Encargo)

  it('al abrir: encendido se reserva la cifra de 1080p (la más larga que se puede pedir); apagado, la de hoy', async () => {
    const off = await abrir(false)
    const on = await abrir(true)
    expect(off.enc.tope_usd).toBe(aplicarTopesPorDuracion(plantilla(false)).plantilla.limites.tope_encargo_usd)
    expect(on.enc.tope_usd).toBe(a(plantilla(true), '1080p').limites.tope_encargo_usd)
    expect(on.enc.tope_usd).toBeGreaterThan(off.enc.tope_usd)
  })
  it('en cada paso: aprobada en 1080p, el video y el encargo con la cifra de 1080p de ESTA duración, y caben en lo reservado', async () => {
    const { M, enc } = await abrir(true)
    const pl = await plantillaDe(M.P, aprobada(enc, '1080p'))
    expect(delVideo(pl)).toBe(delVideo(a(plantilla(true), '1080p', 30)))
    expect(pl.limites.tope_encargo_usd).toBe(a(plantilla(true), '1080p', 30).limites.tope_encargo_usd)
    expect(pl.limites.tope_encargo_usd).toBeLessThanOrEqual(enc.tope_usd)
  })
  it('aprobada en 720p o todavía sin aprobar: como hoy (la de la plantilla)', async () => {
    const { M, enc } = await abrir(true)
    const hoy = a(plantilla(true), '720p', 30)
    for (const e of [enc, aprobada(enc, '720p'), aprobada(enc)]) {
      const pl = await plantillaDe(M.P, e)
      expect(delVideo(pl)).toBe(delVideo(hoy))
      expect(pl.limites.tope_encargo_usd).toBe(Math.min(enc.tope_usd, hoy.limites.tope_encargo_usd))
    }
  })
  it('apagado: aunque la aprobación traiga 1080p, los topes son los de hoy', async () => {
    const { M, enc } = await abrir(false)
    const hoy = await plantillaDe(M.P, enc)
    const pl = await plantillaDe(M.P, aprobada(enc, '1080p'))
    expect(delVideo(pl)).toBe(delVideo(hoy))
    expect(pl.limites.tope_encargo_usd).toBe(hoy.limites.tope_encargo_usd)
  })
})
