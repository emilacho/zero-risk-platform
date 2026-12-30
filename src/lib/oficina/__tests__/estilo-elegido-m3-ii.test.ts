/**
 * 21-dic · SPRINT IMPLEMENTAR · M3 (ii) (CC2) · Lenovo 22:55Z (literal): «**(ii)** — Emilio dijo "Emilio elige en las propuestas": se suma `estilo` a la aprobación».
 * Reel 24 (literal): «la descripción de la escena (quién, dónde, qué hace, encuadre) queda igual y solo cambia la capa de estilo».
 * Va detrás del mismo interruptor de la prueba (`limites.imagen_clave.prueba_de_estilos.encendido`), APAGADO. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, type Respuesta } from '../orquestador'
import { ejecutarCodigoV, estiloElegidoDeLaPieza } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Estado, Paso, Plantilla } from '../tipos'
import { decidir } from '../video/aprobacion'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { CALIDAD_DE_IMAGEN_CLAVE, PASO_IMAGENES_CLAVE, promptDeImagenClave, type PlanoDeLaHoja } from '../video/imagen-clave'
import { esClaveDeEstilo } from '../video/propuestas'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'

const cat = (clave: string) => CATALOGO_DE_ESTILOS.find((e) => e.clave === clave)!
const conPrueba = (on: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, ...(on ? { prueba_de_estilos: { encendido: true } } : {}) } } as never })

describe('el campo y su comprobación', () => {
  it('🔴 la clave: minúsculas, números y guion bajo (como el catálogo)', () => {
    for (const x of ['cine', 'foto_producto', 'neon2']) expect(esClaveDeEstilo(x), x).toBe(true)
    for (const x of ['', 'Cine', 'cine noir', 'a-b', 1, null, undefined, 'x'.repeat(41)]) expect(esClaveDeEstilo(x), String(x)).toBe(false)
  })
  const PASO = { clave: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } } as unknown as Paso
  const pv = { ronda: 1, avisos: [], propuestas: [{ id: 'P1', nombre: 'a', segundos: 8, texto: '# Propuesta 1 · a', guion: { segundos: 8, pie_de_foto: 'pie', hashtags: [] } }] }
  const e = { artefactos: { propuestas_video: { version: 1, version_consumida: 0, datos: pv } }, vueltas: {} } as unknown as Estado
  it('🔴 aprobar con estilo lo guarda; uno mal formado no; sin elegir, como hoy', () => {
    const a = decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', estilo: 'documental' })
    expect(a.ok && a.aprobacion).toMatchObject({ estado: 'aprobada', estilo: 'documental' })
    const b = decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', estilo: 'Cine Noir' })
    expect(b.ok && b.aprobacion).not.toHaveProperty('estilo')
    expect(decidir(e, PASO, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })).toMatchObject({ aprobacion: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1 } })
  })
  it('🔴 la ruta de la pantalla: un estilo mal formado → 400 antes de tocar el encargo', async () => {
    const ctx = { db: { from: () => { throw new Error('no') } }, puertos: () => { throw new Error('no debía llegar al motor') }, ahora: () => new Date() } as never
    for (const estilo of ['', 'Cine', 'a b', 3, null]) {
      const s = await propuestasAprobar(ctx, { cuerpo: { encargo_id: '11111111-1111-4111-8111-111111111111', ronda: 1, propuesta_id: 'P1', estilo }, reviewer: 'emilio' } as never)
      expect(s.status, String(estilo)).toBe(400)
      expect(s.cuerpo.error).toBe('entrada_invalida')
    }
  })
})

describe('el prompt de la imagen clave con el estilo elegido', () => {
  const p = { n: 1, desde: 0, hasta: 3, se_ve: 'el plato en la mesa', intencion: 'antojo', lente: 'plano medio', luz: 'luz de vela dorada', prompt_imagen: 'cinematic plate, teal and orange' } as PlanoDeLaHoja
  it('🔴 sin estilo, como hoy (el prompt de la mesa)', () => {
    expect(promptDeImagenClave(p, { total: 1, proporcion: '9:16' })).toContain('cinematic plate, teal and orange')
  })
  it('🔴 con estilo: la MISMA escena y solo cambia la capa; nunca el prompt de la mesa ni su luz (son del otro estilo)', () => {
    const es = cat('documental')
    const t = promptDeImagenClave(p, { total: 1, proporcion: '9:16', estilo: es })
    expect(t).toContain('Scene: el plato en la mesa')
    expect(t).toContain('Lens / shot size: plano medio')
    expect(t).toContain(`Style layer: ${es.receta.trim()}`)
    expect(t).toContain(`Quality anchor: ${es.ancla.trim()}`)
    expect(t).not.toContain('teal and orange')
    expect(t).not.toContain('luz de vela')
    expect(t).toContain('No text, letters, captions')
  })
})

// el camino REAL del paso de imágenes clave en el FINAL (lo que se fabrica tras aprobar)
describe('🔴 por el camino real (paso imagenes_clave en el final)', () => {
  const paso = VIDEO_MESA.pasos.find((x) => x.clave === PASO_IMAGENES_CLAVE)!
  const hoja = { planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'el plato en la mesa', lente: 'plano medio', prompt_imagen: 'cinematic plate, teal and orange' }], segundos: 3, personajes: [] }
  const encargo = (estilo?: string) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 1, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        propuestas_video: { version: 1, version_consumida: 0, datos: { ronda: 1, citas: '', avisos: [], propuestas: ['cine', 'documental'].map((clave, i) => ({ id: `P${i + 1}`, nombre: `P${i + 1}`, concepto: '', segundos: 3, red: 'instagram', objetivo: '', por_que: '', texto: '', guion: { ...hoja, estilo: { clave } } })) } },
        aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...(estilo ? { estilo } : {}) } },
        guion: { version: 1, version_consumida: 0, datos: { ...hoja, estilo: { clave: 'cine' } } },
      },
    } as unknown as Estado,
  })
  const correr = async (on: boolean, estilo?: string) => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo(estilo) as never, conPrueba(on), paso)
    return { prompts: M.llamadas.imagenCalidades.map((x) => x.prompt), fichas: s.res.fichas ?? [] }
  }
  it('encendida y el dueño eligió OTRO estilo (P1 es cine, eligió documental): cada imagen lleva la capa de documental y la escena igual', async () => {
    const r = await correr(true, 'documental')
    expect(r.prompts.length).toBeGreaterThan(0)
    for (const t of r.prompts) {
      expect(t).toContain(`Style layer: ${cat('documental').receta.trim()}`)
      expect(t).toContain('Scene: el plato en la mesa')
      expect(t).not.toContain('teal and orange')
    }
  })
  it('encendida y eligió el MISMO estilo de la propuesta: como hoy', async () => {
    const hoy = await correr(true)
    const r = await correr(true, 'cine')
    expect(r.prompts).toEqual(hoy.prompts)
    expect(r.prompts.some((t) => t.includes('Style layer:'))).toBe(false)
  })
  it('APAGADA: lo elegido se ignora, las imágenes salen como hoy', async () => {
    const hoy = await correr(false)
    const r = await correr(false, 'documental')
    expect(r.prompts).toEqual(hoy.prompts)
  })
  it('un estilo que no está en el catálogo de la pieza: salen como hoy, con ficha', async () => {
    const hoy = await correr(true)
    const r = await correr(true, 'inventado')
    expect(r.prompts).toEqual(hoy.prompts)
    expect(JSON.stringify(r.fichas)).toContain('no está en el catálogo de esta pieza')
  })
  it('un estilo nuevo de la plantilla sin ancla: se usa su receta, sin la línea del ancla', async () => {
    const M = crearMemoria({})
    const pl = conPrueba(true)
    const conNeon = { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), estilos: [{ clave: 'neon', nombre: 'Neón nocturno', receta: 'neon night light', cuando: 'la noche' }] } } } as Plantilla
    await ejecutarCodigoV(M.P, encargo('neon') as never, conNeon, paso)
    const prompts = M.llamadas.imagenCalidades.map((x) => x.prompt)
    expect(prompts.length).toBeGreaterThan(0)
    for (const t of prompts) { expect(t).toContain('Style layer: neon night light'); expect(t).not.toContain('Quality anchor:') }
  })
  it('el lector: null si apagada, si no hay aprobación o si es el mismo; la receta si es otro', () => {
    expect(estiloElegidoDeLaPieza(conPrueba(false), encargo('documental').estado_del_motor)).toBeNull()
    expect(estiloElegidoDeLaPieza(conPrueba(true), encargo().estado_del_motor)).toBeNull()
    expect(estiloElegidoDeLaPieza(conPrueba(true), encargo('cine').estado_del_motor)).toBeNull()
    expect(estiloElegidoDeLaPieza(conPrueba(true), encargo('documental').estado_del_motor)).toMatchObject({ clave: 'documental', receta: cat('documental').receta })
    expect(estiloElegidoDeLaPieza(conPrueba(true), encargo('inventado').estado_del_motor)).toBe('no_esta')
  })
})

// de la pantalla a la aprobación guardada: por la MISMA ruta que usa el tablero (`propuestas-aprobar`)
describe('🔴 de la pantalla a la aprobación guardada', () => {
  const PASO_APROBAR: Paso = {
    clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
    vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
  }
  it('el estilo elegido en la pantalla queda en la aprobación del encargo', async () => {
    const i = VIDEO_MESA.pasos.findIndex((x) => x.clave === 'mesa')
    const plantilla = { ...VIDEO_MESA, pasos: [...VIDEO_MESA.pasos.slice(0, i + 1), PASO_APROBAR, ...VIDEO_MESA.pasos.slice(i + 1)], limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3 } } } as Plantilla
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const responder = (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: tres caminos para el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [[PROPUESTA(1, 'El vapor', 12), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10)].join('\n'), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a as Respuesta, responder, 80)
    const ctx = { db: { from: () => { throw new Error('el tablero no lee la base aquí') } }, puertos: () => M.P, ahora: () => new Date('2026-12-22T00:10:00Z') }
    const s = await propuestasAprobar(ctx as never, { cuerpo: { encargo_id: id, ronda: 1, propuesta_id: 'P2', estilo: 'documental' }, reviewer: 'emilio' } as never)
    expect(s.status).toBe(200)
    expect(M.encargos.get(id)!.estado_del_motor.artefactos.aprobacion_propuestas?.datos).toMatchObject({ estado: 'aprobada', propuesta_id: 'P2', estilo: 'documental' })
  })
})
