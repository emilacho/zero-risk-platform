/**
 * 22-dic · (c) calidad elegida en la propuesta (CC2) · Lenovo 00:12Z (1): «al aprobar con 1080p el motor recalcula los topes de ese encargo con la cifra de 1080p ya
 * firmada (no es un tope nuevo)». Lenovo 00:32Z (literal): «al abrir se reserva lo de hoy (720p); al aprobar con 1080p se recalcula, y si la campaña no lo cubre,
 * la pieza **avisa en la propuesta** (el botón 1080p muestra que no alcanza) en vez de no abrir». Detrás de `limites.video.calidad_en_la_propuesta`, APAGADO. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, plantillaDe, type Respuesta } from '../orquestador'
import { VIDEO_MESA_POR_SEGUNDO } from '../plantillas/video-mesa'
import type { Encargo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Plantilla } from '../tipos'
import { aplicarTopesPorDuracion, coberturaDelTope, conResolucion } from '../topes-por-duracion'
import { calidadesQueNoAlcanzan } from '../video/calidad-que-alcanza'
import { segundosDelEncargo } from '../video/duracion-de-la-pieza'
import { CALIDADES_DEL_VIDEO } from '../video/propuestas'
import { leerPropuestasPendientes } from '../video/propuestas-pendientes'
import { propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'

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
/** lo que pide una pieza de 30 s para abrir, en cada calidad (la MISMA cuenta que hace el motor al abrir) */
const req = (r: string) => coberturaDelTope(a(plantilla(true), r, 30), 1e9).requerido
const ENTRE = () => +((req('720p') + req('1080p')) / 2).toFixed(2)
const conDuracion = (tope: number) => ({ tope_usd: tope, sala_ref: { _duracion: { segundos: 30 } } })

describe('las piezas puras', () => {
  it('🔴 con otra resolución cambian los topes por segundo, y nada más', () => {
    const p = plantilla(true)
    expect((conResolucion(p, '1080p').limites.video as Record<string, unknown>).resolucion).toBe('1080p')
    expect(a(p, '1080p', 30).limites.tope_encargo_usd).toBeGreaterThan(a(p, '720p', 30).limites.tope_encargo_usd)
    expect(delVideo(a(p, '1080p', 30))).toBe(60)
    expect(delVideo(a(p, '720p', 30))).toBe(58.8)
    expect(conResolucion(p, '1080p').pasos).toBe(p.pasos)
  })
  it('🔴 qué calidad alcanza: con un tope holgado, todas; entre lo que pide 720p y 1080p, no 1080p; muy bajo, ninguna', () => {
    expect(req('1080p')).toBeGreaterThan(req('720p'))
    expect(calidadesQueNoAlcanzan(plantilla(true), conDuracion(1e6), CALIDADES_DEL_VIDEO)).toEqual([])
    expect(calidadesQueNoAlcanzan(plantilla(true), conDuracion(ENTRE()), CALIDADES_DEL_VIDEO)).toEqual(['1080p'])
    expect(calidadesQueNoAlcanzan(plantilla(true), conDuracion(1), CALIDADES_DEL_VIDEO)).toEqual(['720p', '1080p'])
  })
  // CC7 02:29Z · q5: la campaña puede dar más que el tope del encargo recalculado; lo que manda es el MENOR de los dos (si no, se aprueba 1080p y después los topes del paso cortan)
  it('🔴 q5 de CC7 · campaña holgada pero tope del encargo recalculado corto: no alcanza aunque la campaña sobre', () => {
    const corta = plantilla(true)
    corta.limites.tope_encargo_usd = 0 // la parte fija en 0: el tope recalculado del encargo queda por debajo de lo que piden los pasos
    expect(a(corta, '1080p', 30).limites.tope_encargo_usd).toBeLessThan(coberturaDelTope(a(corta, '1080p', 30), 1e9).requerido)
    expect(calidadesQueNoAlcanzan(corta, conDuracion(1e6), ['1080p'])).toEqual(['1080p'])
    expect(calidadesQueNoAlcanzan(plantilla(true), conDuracion(1e6), ['1080p'])).toEqual([]) // la misma campaña con el tope de siempre: alcanza
  })
  it('🔴 c4 de CC6 · si la cuenta da errores (un dato ilegible en la plantilla), ninguna se da por segura aunque el tope sea holgado', () => {
    const rota = plantilla(true)
    ;(rota.limites.video as Record<string, unknown>).segundos_max = 'sesenta'
    expect(aplicarTopesPorDuracion(rota, 30).errores.length).toBeGreaterThan(0)
    expect(calidadesQueNoAlcanzan(rota, conDuracion(1e6), CALIDADES_DEL_VIDEO)).toEqual(['720p', '1080p'])
  })
})

describe('🔴 por la oficina (memoria, en seco)', () => {
  const abrirCon = async (on: boolean, tope_usd?: number) => {
    const M = crearMemoria({ plantilla: plantilla(on), parte })
    const r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-CAL', dry_run: true, familia: plantilla(on).familia, ...(tope_usd ? { tope_usd } : {}) }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    expect(r.status, JSON.stringify(r.cuerpo)).toBeLessThan(300)
    return { M, r, enc: [...M.encargos.values()][0] as Encargo }
  }
  const aprobada = (enc: Encargo, calidad?: string): Encargo => ({
    ...enc,
    estado_del_motor: { ...enc.estado_del_motor, artefactos: { ...enc.estado_del_motor.artefactos, aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...(calidad ? { calidad } : {}) } } } },
  } as Encargo)

  it('al abrir: encendido reserva lo mismo que hoy (720p), y una campaña que no cubre 1080p igual abre', async () => {
    const off = await abrirCon(false)
    const on = await abrirCon(true)
    expect(on.enc.tope_usd).toBe(off.enc.tope_usd)
    expect((await abrirCon(true, ENTRE())).enc.tope_usd).toBe(ENTRE())
  })
  it('en cada paso: aprobada en 1080p, el video y el encargo con la cifra de 1080p de ESTA duración, dentro del tope del encargo', async () => {
    const { M, enc } = await abrirCon(true)
    const pl = await plantillaDe(M.P, aprobada(enc, '1080p'))
    expect(delVideo(pl)).toBe(delVideo(a(plantilla(true), '1080p', 30)))
    expect(pl.limites.tope_encargo_usd).toBe(Math.min(enc.tope_usd, a(plantilla(true), '1080p', 30).limites.tope_encargo_usd))
  })
  it('aprobada en 720p o todavía sin aprobar: como hoy (la de la plantilla)', async () => {
    const { M, enc } = await abrirCon(true)
    const hoy = a(plantilla(true), '720p', 30)
    for (const e of [enc, aprobada(enc, '720p'), aprobada(enc)]) {
      const pl = await plantillaDe(M.P, e)
      expect(delVideo(pl)).toBe(delVideo(hoy))
      expect(pl.limites.tope_encargo_usd).toBe(Math.min(enc.tope_usd, hoy.limites.tope_encargo_usd))
    }
  })
  it('apagado: aunque la aprobación traiga 1080p, los topes son los de hoy', async () => {
    const { M, enc } = await abrirCon(false)
    const hoy = await plantillaDe(M.P, enc)
    const pl = await plantillaDe(M.P, aprobada(enc, '1080p'))
    expect(delVideo(pl)).toBe(delVideo(hoy))
    expect(pl.limites.tope_encargo_usd).toBe(hoy.limites.tope_encargo_usd)
  })
})

// el camino REAL: la mesa presenta las propuestas y el dueño aprueba por la ruta de la pantalla (`propuestas-aprobar`)
describe('🔴 aprobar con una calidad que el tope no cubre (camino real)', () => {
  // la plantilla por segundo ya trae el paso del dueño (`aprobar_propuestas`)
  const conAprobacion = (on: boolean): Plantilla => {
    const p = plantilla(on)
    expect(p.pasos.some((x) => x.clave === 'aprobar_propuestas')).toBe(true)
    return { ...p, limites: { ...p.limites, video: { ...(p.limites.video as Record<string, unknown>), propuestas: 3 } } }
  }
  async function hastaLaAprobacion(on: boolean, tope_usd: number, eleccion: Record<string, unknown>) {
    const pl = conAprobacion(on)
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = { enviar: async () => ({ ok: true, request_id: 'r', status: 'simulado', costo_estimado_usd: 1, costo_lista_usd: 1, descuento_pct: 0, simulado: true }), estado: async () => ({ ok: true, simulado: true }) }
    const a0 = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: pl.familia, tope_usd }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    expect(a0.status, JSON.stringify(a0.cuerpo)).toBeLessThan(300)
    const id = String(a0.cuerpo.encargo_id)
    const responder = (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: tres caminos para el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [[PROPUESTA(1, 'El vapor', 12), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10)].join('\n'), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a0 as Respuesta, responder, 80)
    const enc = M.encargos.get(id)!
    const ctx = { db: { from: () => { throw new Error('el tablero no lee la base aquí') } }, puertos: () => M.P, ahora: () => new Date('2026-12-22T00:40:00Z') }
    const s = await propuestasAprobar(ctx as never, { cuerpo: { encargo_id: id, ronda: 1, propuesta_id: 'P1', ...eleccion }, reviewer: 'emilio' } as never)
    return { s, M, id, enc, pl }
  }
  /** un tope justo por debajo de lo que pide 1080p para esta pieza (con la duración que guardó al abrir): 720p alcanza, 1080p no */
  const topeEntre = async () => {
    const { enc, pl } = await hastaLaAprobacion(true, 1000, {})
    const cruda = pl
    const r = (q: string) => coberturaDelTope(aplicarTopesPorDuracion(conResolucion(cruda, q), segundosDelEncargo(enc, conResolucion(cruda, q))).plantilla, 1e9).requerido
    expect(r('1080p')).toBeGreaterThan(r('720p'))
    return +(r('1080p') - 0.01).toFixed(2)
  }
  it('encendido y el tope no cubre 1080p: 409 `calidad_no_alcanza`, la aprobación no se guarda y la pieza sigue esperando', async () => {
    const tope = await topeEntre()
    const { s, M, id } = await hastaLaAprobacion(true, tope, { calidad: '1080p' })
    expect(s.status).toBe(409)
    expect(s.cuerpo.error).toBe('calidad_no_alcanza')
    expect(M.encargos.get(id)!.estado_del_motor.artefactos.aprobacion_propuestas).toBeUndefined()
  })
  it('con el mismo tope, 720p se aprueba', async () => {
    const tope = await topeEntre()
    const { s, M, id } = await hastaLaAprobacion(true, tope, { calidad: '720p' })
    expect(s.status).toBe(200)
    expect(M.encargos.get(id)!.estado_del_motor.artefactos.aprobacion_propuestas?.datos).toMatchObject({ estado: 'aprobada', calidad: '720p' })
  })
  it('apagado: 1080p no se mira (como hoy, la plataforma ignora la calidad)', async () => {
    const tope = await topeEntre()
    const { s } = await hastaLaAprobacion(false, tope, { calidad: '1080p' })
    expect(s.status).toBe(200)
  })
})

// la pantalla solo ofrece elegir calidad y formatos si la plataforma los va a usar, y marca la que no alcanza
describe('🔴 la tarjeta de propuestas (`elige_calidad`) y su lectura', () => {
  // 1-ene · fila 27 · el encargo guarda su proporción al abrir (`abrir_video`): es la única red que hoy se fabrica
  const motor = { artefactos: { encargo: { version: 1, datos: { proporcion: '9:16' } }, propuestas_video: { version: 1, datos: { ronda: 1, avisos: [], propuestas: [{ id: 'P1', nombre: 'El vapor', segundos: 12, guion: { planos: [] } }] } } } }
  const db = (limites: unknown, tope_usd: unknown = 1e6) => ({
    from: (t: string) => {
      const filas = t === 'oficina_turnos' ? [{ encargo_id: 'e1', n: 1, paso: 'aprobar_propuestas', inicio: '2026-12-22T00:00:00Z' }]
        : t === 'oficina_encargos' ? [{ id: 'e1', client_id: 'c1', brief_id: 'B1', familia: 'video_mesa', dry_run: false, estado: 'en_paso', estado_del_motor: motor, tope_usd, sala_ref: conDuracion(0).sala_ref }]
        : t === 'oficina_tipos_de_grupo' ? [{ familia: 'video_mesa', pasos: plantilla(true).pasos, limites }] : []
      const q = {
        select: (s: string) => {
          if (t === 'oficina_tipos_de_grupo') expect(s).toContain('limites')
          if (t === 'oficina_encargos') { expect(s).toContain('tope_usd'); expect(s).toContain('sala_ref') }
          return q
        },
        eq: () => q, in: () => q, limit: () => Promise.resolve({ data: filas, error: null }),
      }
      return q
    },
  })
  const on = () => plantilla(true).limites
  it('encendido y tope holgado: 720p y 1080p, solo la red del encargo (el recorte a otras redes no existe), ninguna sin alcanzar', async () => {
    const r = await leerPropuestasPendientes(db(on()) as never, [])
    expect(r.decisiones[0].propuestas.elige_calidad).toEqual({ calidades: ['720p', '1080p'], formatos: ['9:16'], no_alcanzan: [] })
  })
  it('encendido y un tope que no cubre 1080p: lo dice (el botón lo muestra)', async () => {
    const r = await leerPropuestasPendientes(db(on(), ENTRE()) as never, [])
    expect(r.decisiones[0].propuestas.elige_calidad?.no_alcanzan).toEqual(['1080p'])
  })
  it('apagado o sin límites: la tarjeta no lo trae (la pantalla no muestra los botones)', async () => {
    for (const l of [{ video: {} }, { video: { calidad_en_la_propuesta: 'true' } }, null, undefined]) {
      const r = await leerPropuestasPendientes(db(l) as never, [])
      expect(r.decisiones[0].propuestas, JSON.stringify(l)).not.toHaveProperty('elige_calidad')
    }
  })
  it('sin tope legible no se adivina: ninguna calidad se da por segura', () => {
    expect(propuestasDeLaDecision({ id: 'e1', brief_id: 'B1' }, motor, plantilla(true).pasos as never, { familia: plantilla(true).familia, limites: on(), tope_usd: null })?.elige_calidad?.no_alcanzan).toEqual(['720p', '1080p'])
    expect(propuestasDeLaDecision({ id: 'e1', brief_id: 'B1' }, motor, [])).not.toHaveProperty('elige_calidad')
  })
  // 1-ene · fila 27 (CC2) · sin el recorte a cada red (S4-14 e), ofrecer 4:5 o 1:1 sobre un encargo 9:16 era ofrecer lo que la plataforma ignora
  it('🔴 fila 27 · la red que se ofrece es la del encargo; sin una red de la pieza legible, redes vacías pero la calidad igual', () => {
    const con = (proporcion: unknown) => ({ artefactos: { ...motor.artefactos, encargo: { version: 1, datos: proporcion === undefined ? {} : { proporcion } } } })
    const tarjeta = (m: unknown) => propuestasDeLaDecision({ id: 'e1', brief_id: 'B1' }, m as never, plantilla(true).pasos as never, { familia: plantilla(true).familia, limites: on(), tope_usd: 1e6 })
    for (const p of ['9:16', '4:5', '1:1']) expect(tarjeta(con(p))?.elige_calidad, p).toEqual({ calidades: ['720p', '1080p'], formatos: [p], no_alcanzan: [] })
    const { encargo: _sinEncargo, ...resto } = motor.artefactos
    for (const [nombre, m] of [...['16:9', '4:3', '3:4', '21:9', '9:16 ', '', null, 916, undefined].map((p) => [JSON.stringify(p), con(p)] as const), ['sin artefacto', { artefactos: resto }] as const]) {
      expect(tarjeta(m)?.elige_calidad, nombre).toEqual({ calidades: ['720p', '1080p'], formatos: [], no_alcanzan: [] })
    }
  })
  it('🔴 fila 27 · 16:9 sin tope legible: se ofrece la calidad, ninguna se da por segura, y sin redes', () => {
    const m16 = { artefactos: { ...motor.artefactos, encargo: { version: 1, datos: { proporcion: '16:9' } } } }
    const t = propuestasDeLaDecision({ id: 'e1', brief_id: 'B1' }, m16 as never, plantilla(true).pasos as never, { familia: plantilla(true).familia, limites: on(), tope_usd: null })
    expect(t?.elige_calidad).toEqual({ calidades: ['720p', '1080p'], formatos: [], no_alcanzan: ['720p', '1080p'] })
  })
})
