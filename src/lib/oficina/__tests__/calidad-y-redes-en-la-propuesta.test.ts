/**
 * 21-dic · SPRINT IMPLEMENTAR (c) · calidad y redes en la propuesta (CC2) · boceto APROBADO por Emilio 20:52Z
 * («Recorte a otras redes: automático respetando zonas importantes (caras, producto, texto); si un plano no entra bien, lo marca la revisión de calidad»).
 * El dueño elige al aprobar la calidad (720p / 1080p directo; el «escalado» espera a que el escalador exista) y una o más redes (9:16, 4:5, 1:1).
 * APAGADO salvo `limites.video.calidad_en_la_propuesta: true`: apagado, se filma como hoy. El recorte lo hace CC4 (S4-14 e) leyendo `formatosDeLaPieza`. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, type Respuesta } from '../orquestador'
import { calidadDeLaPieza, calidadEnLaPropuestaEncendida, formatosDeLaPieza } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Estado, Paso, Plantilla } from '../tipos'
import { decidir } from '../video/aprobacion'
import { esCalidadDelVideo, sonFormatosDeLaPieza } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'

const pl = (on: boolean, resolucion = '720p') => ({ limites: { video: { resolucion, ...(on ? { calidad_en_la_propuesta: true } : {}) } } }) as unknown as Plantilla
const conAprob = (a?: Record<string, unknown>) => ({ artefactos: a ? { aprobacion_propuestas: { datos: a } } : {} }) as unknown as Estado
const APROBADA = { estado: 'aprobada', propuesta_id: 'P1', ronda: 1 }

describe('los valores que se pueden elegir', () => {
  it('🔴 calidad: solo 720p y 1080p (el escalado no existe todavía)', () => {
    expect(['720p', '1080p'].every(esCalidadDelVideo)).toBe(true)
    for (const x of ['1080p_escalado', '4k', '480p', '', null, 1080, undefined]) expect(esCalidadDelVideo(x), String(x)).toBe(false)
  })
  it('🔴 formatos: lista no vacía, solo 9:16 · 4:5 · 1:1, sin repetir', () => {
    expect(sonFormatosDeLaPieza(['9:16'])).toBe(true)
    expect(sonFormatosDeLaPieza(['9:16', '4:5', '1:1'])).toBe(true)
    for (const x of [[], ['16:9'], ['9:16', '9:16'], '9:16', null, [916]]) expect(sonFormatosDeLaPieza(x), JSON.stringify(x)).toBe(false)
  })
})

describe('el interruptor', () => {
  it('🔴 solo `true` lo enciende', () => {
    expect(calidadEnLaPropuestaEncendida(pl(true))).toBe(true)
    for (const v of [undefined, false, 'true', 1]) expect(calidadEnLaPropuestaEncendida({ limites: { video: { calidad_en_la_propuesta: v } } } as never), String(v)).toBe(false)
  })
})

describe('los lectores', () => {
  it('🔴 encendido y elegida: la calidad y las redes que eligió el dueño', () => {
    const e = conAprob({ ...APROBADA, calidad: '1080p', formatos: ['9:16', '4:5'] })
    expect(calidadDeLaPieza(pl(true), e)).toBe('1080p')
    expect(formatosDeLaPieza(pl(true), e, '9:16')).toEqual(['9:16', '4:5'])
  })
  it('🔴 apagado: la de la plantilla y la proporción del encargo, aunque el dueño haya elegido', () => {
    const e = conAprob({ ...APROBADA, calidad: '1080p', formatos: ['4:5', '1:1'] })
    expect(calidadDeLaPieza(pl(false), e)).toBe('720p')
    expect(formatosDeLaPieza(pl(false), e, '9:16')).toEqual(['9:16'])
  })
  it('🔴 sin elección (aprobación de antes), en observaciones o sin aprobación: como hoy', () => {
    for (const a of [APROBADA, { estado: 'observaciones', ronda: 1, calidad: '1080p', formatos: ['4:5'] }, undefined]) {
      expect(calidadDeLaPieza(pl(true), conAprob(a)), JSON.stringify(a)).toBe('720p')
      expect(formatosDeLaPieza(pl(true), conAprob(a), '9:16'), JSON.stringify(a)).toEqual(['9:16'])
    }
  })
  it('un valor guardado que no se puede fabricar no se usa', () => {
    const e = conAprob({ ...APROBADA, calidad: '4k', formatos: ['16:9'] })
    expect(calidadDeLaPieza(pl(true), e)).toBe('720p')
    expect(formatosDeLaPieza(pl(true), e, '9:16')).toEqual(['9:16'])
  })
  it('sin resolución en la plantilla ni elección: undefined (la de siempre del brazo)', () => {
    expect(calidadDeLaPieza({ limites: { video: {} } } as never, conAprob())).toBeUndefined()
  })
})

describe('la aprobación guarda lo elegido', () => {
  const PASO = { clave: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } } as unknown as Paso
  const pv = { ronda: 1, avisos: [], propuestas: [{ id: 'P1', nombre: 'a', segundos: 8, texto: '# Propuesta 1 · a', guion: { segundos: 8, pie_de_foto: 'pie', hashtags: [] } }] }
  const e = { artefactos: { propuestas_video: { version: 1, version_consumida: 0, datos: pv } }, vueltas: {} } as unknown as Estado
  it('🔴 aprobar con calidad y formatos los deja en la aprobación (copia, sin repetir)', () => {
    const formatos = ['9:16', '1:1'] as const
    const a = decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', calidad: '1080p', formatos: [...formatos] })
    expect(a.ok && a.aprobacion).toMatchObject({ estado: 'aprobada', calidad: '1080p', formatos: ['9:16', '1:1'] })
  })
  it('un valor inválido no se guarda (no se adivina)', () => {
    const a = decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', calidad: '4k' as never, formatos: [] as never })
    expect(a.ok && a.aprobacion).not.toHaveProperty('calidad')
    expect(a.ok && a.aprobacion).not.toHaveProperty('formatos')
  })
  it('sin elegir, la aprobación queda como hoy', () => {
    const a = decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
    expect(a.ok && a.aprobacion).toEqual({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1 })
  })
})

describe('la ruta del tablero', () => {
  const ctx = () => ({ db: { from: () => { throw new Error('no') } }, puertos: () => { throw new Error('no debía llegar al motor') }, ahora: () => new Date() }) as never
  const ENC = '11111111-1111-4111-8111-111111111111'
  it('🔴 una calidad o unos formatos que no se pueden fabricar → 400 `entrada_invalida` antes de tocar el encargo', async () => {
    for (const cuerpo of [{ calidad: '4k' }, { calidad: '1080p_escalado' }, { calidad: 1080 }, { formatos: [] }, { formatos: ['16:9'] }, { formatos: ['9:16', '9:16'] }, { formatos: '9:16' }]) {
      const s = await propuestasAprobar(ctx(), { cuerpo: { encargo_id: ENC, ronda: 1, propuesta_id: 'P1', ...cuerpo }, reviewer: 'emilio' } as never)
      expect(s.status, JSON.stringify(cuerpo)).toBe(400)
      expect(s.cuerpo.error).toBe('entrada_invalida')
    }
  })
})

// el camino REAL: la mesa presenta 3 propuestas → el dueño aprueba con 1080p → el pedido que sale al brazo de video
const PASO_APROBAR: Paso = {
  clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
  vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
}
const plantillaReal = (on: boolean, planoPorPlano = false): Plantilla => {
  const i = VIDEO_MESA.pasos.findIndex((p) => p.clave === 'mesa')
  return { ...VIDEO_MESA, pasos: [...VIDEO_MESA.pasos.slice(0, i + 1), PASO_APROBAR, ...VIDEO_MESA.pasos.slice(i + 1)], limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3, ...(planoPorPlano ? { plano_por_plano: true } : {}), ...(on ? { calidad_en_la_propuesta: true } : {}) } } }
}
async function hastaElVideo(on: boolean, eleccion: Record<string, unknown>, planoPorPlano = false) {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: plantillaReal(on, planoPorPlano) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const enviados: Array<{ pedido: { resolucion?: string } }> = []
  M.P.video = { enviar: async (p) => { enviados.push(p as never); return { ok: true, request_id: 'r', status: 'simulado', costo_estimado_usd: 1, costo_lista_usd: 1, descuento_pct: 0, simulado: true } }, estado: async () => ({ ok: true, simulado: true }) }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: tres caminos para el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [[PROPUESTA(1, 'El vapor', 12), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10)].join('\n'), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const seguir = (r: Respuesta) => jugar(M, id, r, responder, 80)
  await seguir(a)
  // por la MISMA ruta que usa la pantalla (`propuestas-aprobar`)
  const ctx = { db: { from: () => { throw new Error('el tablero no lee la base aquí') } }, puertos: () => M.P, ahora: () => new Date('2026-12-21T23:00:00Z') }
  const s = await propuestasAprobar(ctx as never, { cuerpo: { encargo_id: id, ronda: 1, propuesta_id: 'P2', ...eleccion }, reviewer: 'emilio' } as never)
  expect(s.status).toBe(200)
  await seguir(await avanzar(M.P, id))
  const e = M.encargos.get(id)!.estado_del_motor
  return { enviados, aprobacion: e.artefactos.aprobacion_propuestas?.datos as Record<string, unknown>, e }
}

describe('🔴 por el camino entero (aprobar → el pedido al brazo de video)', () => {
  it('encendido: el dueño elige 1080p y el video se pide en 1080p; las redes quedan para el recorte', async () => {
    const r = await hastaElVideo(true, { calidad: '1080p', formatos: ['9:16', '4:5'] })
    expect(r.aprobacion).toMatchObject({ estado: 'aprobada', propuesta_id: 'P2', calidad: '1080p', formatos: ['9:16', '4:5'] })
    expect(r.enviados).toHaveLength(1)
    expect(r.enviados[0].pedido.resolucion).toBe('1080p')
    expect(formatosDeLaPieza(plantillaReal(true), r.e, '9:16')).toEqual(['9:16', '4:5'])
  })
  it('encendido, plano por plano: cada clip se pide en 1080p', async () => {
    const r = await hastaElVideo(true, { calidad: '1080p' }, true)
    expect(r.enviados.length).toBeGreaterThan(0)
    for (const x of r.enviados) expect(x.pedido.resolucion).toBe('1080p')
  })
  it('apagado: lo elegido se guarda pero el video se pide como hoy', async () => {
    const hoy = await hastaElVideo(false, {})
    const r = await hastaElVideo(false, { calidad: '1080p', formatos: ['4:5'] })
    expect(r.enviados).toHaveLength(1)
    expect(r.enviados[0].pedido.resolucion).toBe(hoy.enviados[0].pedido.resolucion)
    expect(r.enviados[0].pedido.resolucion).not.toBe('1080p')
  })
})
