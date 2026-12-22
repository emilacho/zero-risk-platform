/**
 * 22-dic · «3D desde foto» · entrega 1 · por el motor de verdad: la mesa escribe las propuestas y, con `limites.video.modelo_3d`, cada propuesta lleva su costo del 3D
 * (Emilio: costo visible en la propuesta). Apagado, la propuesta sale como siempre. Todo en memoria, US$ 0 (mismo montaje que m6-audio-del-clip).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Paso, Plantilla } from '../tipos'
import type { PropuestasDelVideo } from '../video/propuestas'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'
import { brazo, hecho } from './s2-4-arnes'

const PASO_APROBAR: Paso = {
  clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
  vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
}
const plantilla = (video: Record<string, unknown>): Plantilla => {
  const i = VIDEO_MESA.pasos.findIndex((p) => p.clave === 'mesa')
  return { ...VIDEO_MESA, pasos: [...VIDEO_MESA.pasos.filter((_, k) => k <= i), PASO_APROBAR, ...VIDEO_MESA.pasos.filter((_, k) => k > i)], limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3, ...video } } }
}
const FOTO = `Foto: foto:${FOTOS[0].id}`
/** la propuesta 1 pide el modelo 3D del pan en su plano de producto (con su foto real); las otras dos, no */
const conModelo = (t: string) => t.replace(FOTO, `${FOTO}\nModelo 3D: el pan · uso: gira`)

async function propuestas(video: Record<string, unknown>): Promise<PropuestasDelVideo> {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: plantilla(video) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = brazo({ estados: (x) => hecho(Number(x.replace('req-', ''))) }).v
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [conModelo(PROPUESTA(1, 'El vapor', 12)), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  await jugar(M, id, a, responder, 120)
  const pv = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as unknown as PropuestasDelVideo | undefined
  if (!pv?.propuestas?.length) throw new Error(`la mesa no dejó propuestas: ${JSON.stringify(a.cuerpo)}`)
  return pv
}

describe('el costo del 3D llega a la propuesta por el motor', () => {
  it('🔴 encendido: la propuesta que pide el modelo lleva su costo (Tripo, US$ 0,30); las otras, no', async () => {
    const pv = await propuestas({ modelo_3d: true })
    expect(pv.propuestas[0].modelo_3d).toEqual({
      objetos: [{ objeto: 'el pan', planos: [1] }], modelo: 'tripo-h3.1', precio_usd: 0.3, costo_de_lista_usd: 0.3,
      aviso: 'Un objeto va en 3D desde la foto real («el pan»): unos US$ 0,30 con Tripo H3.1 (tarifa de lista)',
    })
    expect(pv.propuestas[1]).not.toHaveProperty('modelo_3d')
    expect(pv.propuestas[2]).not.toHaveProperty('modelo_3d')
  })
  it('🔴 con Meshy elegido en la plantilla, la cifra es la de Meshy', async () => {
    const pv = await propuestas({ modelo_3d: true, modelo_3d_id: 'meshy-6' })
    expect(pv.propuestas[0].modelo_3d).toMatchObject({ modelo: 'meshy-6', costo_de_lista_usd: 0.8 })
  })
  it('🔴 apagado: aunque la mesa escriba «Modelo 3D», la propuesta no lleva costo del 3D', async () => {
    for (const video of [{}, { modelo_3d: false }, { modelo_3d: 'true' }]) {
      const pv = await propuestas(video)
      for (const p of pv.propuestas) expect(p, JSON.stringify(video)).not.toHaveProperty('modelo_3d')
    }
  })
})
