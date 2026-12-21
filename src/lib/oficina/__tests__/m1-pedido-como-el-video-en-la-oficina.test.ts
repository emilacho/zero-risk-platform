/**
 * 21-dic · M1 · el interruptor `limites.video.pedido_como_el_video` llega desde la PLANTILLA a cada lector (sabotajes m25–m28 de CC1 sobrevivían sin esto):
 *  · el paso «pedido» de la sala (clips plano por plano) · los borradores de cada propuesta · las propuestas (avisos de la hoja) · la mesa de una propuesta (la pregunta)
 *  · la imagen clave (el papel de cada foto).
 * Apagado: todo como hoy. Montaje: el de m6 (la mesa en memoria, el brazo falso). US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { type PedidoDePlano } from '../video/planos'
import type { Paso, Plantilla } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { ARTEFACTO_PEDIDO_BORRADOR, pasoDelBorradorDeVideo } from '../video/borradores'
import { PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, PASO_REVISAR_IMAGENES_CLAVE } from '../video/imagen-clave'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const BRIEF = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const FIJO = ['## Lo que no cambia', 'Lugar: una panadería de barrio · Luz: mañana lateral · Paleta: madera y blanco']
const FOTO = FOTOS[0].id
/** una propuesta escrita como la pide M1: la foto con su papel y, si `fijo`, el bloque fijo */
const PROPUESTA = (n: number, nombre: string, segundos: number, fijo: boolean) => [
  `# Propuesta ${n} · ${nombre}`,
  `Concepto: ${nombre} contado en ${segundos} segundos`,
  `Duración: ${segundos} s · Red: instagram · Objetivo: que reserven la mesa`,
  'Por qué: muestra el producto antes de los 3 segundos',
  ...(fijo ? FIJO : []),
  '## Plano 1 · 0–3 s', 'Rol: gancho', 'Se ve: el pan recién salido del horno, el vapor sube', 'Producto: sí',
  `Foto: foto:${FOTO} (úsala para: el pan y su corteza · no copies: la bandeja ni el fondo)`,
  'Prompt de imagen: Close-up of a sourdough loaf fresh from the oven, steam rising, warm side light, no text',
  `## Plano 2 · 3–${segundos} s`, 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no',
  '## Audio', 'ambiente de cocina, sin voz',
  '## Pie', `Pie de ${nombre}.`,
  '## Etiquetas', '#pan #desayuno',
].join('\n')

describe('el paso «pedido» de la sala lee la plantilla (clips plano por plano)', () => {
  const g = traducirGuion([...FIJO, '## Plano 1 · 0–3 s', 'Se ve: la fachada al amanecer', '## Plano 2 · 3–7 s', 'Se ve: la olla hirviendo', '## Audio', 'olas'].join('\n'))
  const pl = (o: Record<string, unknown>): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, ...o } } })
  const enc = { id: 'enc1', client_id: 'cli1', brief_id: BRIEF.id, familia: 'video_mesa', dry_run: false, estado_del_motor: {
    artefactos: {
      encargo: { version: 1, datos: { brief: BRIEF, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, datos: g },
    },
    gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
  } }
  const pasoPedido = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
  const planos = async (o: Record<string, unknown>) => {
    const r = await ejecutarCodigoV({} as never, structuredClone(enc) as never, pl(o), pasoPedido)
    expect(r.fallido).toBeUndefined()
    return (r.res.artefacto as { planos?: PedidoDePlano[] }).planos ?? []
  }
  it('apagada (o con algo que solo «parece» verdadero): la ficha técnica de siempre; encendida: proporción y 30 fps', async () => {
    // 22-dic · p1 de CC7: `1` lo acepta `== true` (no `'true'`): un interruptor con igualdad floja no pasa
    for (const o of [{}, { pedido_como_el_video: false }, { pedido_como_el_video: 'true' }, { pedido_como_el_video: 1 }]) {
      const p = await planos(o)
      expect(p.length).toBe(2)
      for (const x of p) expect(x.prompt).not.toContain('fps')
    }
    const on = await planos({ pedido_como_el_video: true })
    expect(on.length).toBe(2)
    for (const x of on) expect(x.prompt).toContain('· 9:16 · 30 fps · one continuous take')
  })
})

describe('la mesa con propuestas lee la plantilla (borradores, avisos de la hoja e imagen clave)', () => {
  const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PASO_FINAL: Paso = { ...PASO_IC, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
  const PASO_APROBAR: Paso = {
    clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
    vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
  }
  const PASO_BORRADOR = pasoDelBorradorDeVideo(10)
  const plantilla = (encendido: boolean): Plantilla => {
    const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
    const rev = VIDEO_MESA.pasos.find((p) => p.clave === PASO_REVISAR_IMAGENES_CLAVE)!
    const i = sin.findIndex((p) => p.clave === 'mesa')
    const revFinal: Paso = { ...rev, condicion: { tipo: 'si_artefacto', artefacto: PASO_IMAGENES_CLAVE_FINAL, campo: 'hay_imagenes', igual: true }, entrada: [PASO_IMAGENES_CLAVE_FINAL, 'guion'] }
    return {
      ...VIDEO_MESA,
      pasos: [...sin.slice(0, i + 1), PASO_IC, PASO_BORRADOR, PASO_APROBAR, PASO_FINAL, revFinal, ...sin.slice(i + 1)],
      limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3, ...(encendido ? { pedido_como_el_video: true } : {}) } },
    }
  }
  const correr = async (encendido: boolean) => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: plantilla(encendido) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const responder = (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1, 'El vapor', 12, true), PROPUESTA(2, 'La mesa larga', 15, false), PROPUESTA(3, 'La puerta', 10, true), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join('\n') }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a, responder, 120)
    return { e: M.encargos.get(id)!.estado_del_motor, M }
  }
  type IC = { propuestas?: Array<{ id: string; planos: Array<{ n: number; prompt: string }> }> }
  type PV = { propuestas: Array<{ id: string; guion: { avisos: string[] } }> }
  it('apagada: todo como hoy; encendida: los borradores con proporción y 30 fps, el aviso de la propuesta sin bloque fijo y la imagen clave con el papel de la foto', async () => {
    const off = (await correr(false)).e, on = (await correr(true)).e
    const borrador = (e: typeof on) => (e.artefactos[ARTEFACTO_PEDIDO_BORRADOR]?.datos as { planos: PedidoDePlano[] }).planos
    const propuestas = (e: typeof on) => (e.artefactos.propuestas_video?.datos as PV).propuestas
    const clave = (e: typeof on) => ((e.artefactos[PASO_IMAGENES_CLAVE]?.datos as IC).propuestas ?? []).flatMap((x) => x.planos.filter((y) => y.n === 1).map((y) => y.prompt))
    // los clips de los borradores
    expect(borrador(on).length).toBe(borrador(off).length)
    expect(borrador(on).length).toBeGreaterThan(0)
    for (const x of borrador(off)) expect(x.prompt).not.toContain('fps')
    for (const x of borrador(on)) expect(x.prompt).toMatch(/· 9:16 · 30 fps · one continuous take/)
    // la propuesta 2 no trae «## Lo que no cambia»: aviso (las propuestas se traducen sin preguntas)
    const falta = 'Falta «## Lo que no cambia»'
    expect(propuestas(on).find((x) => x.id === 'P2')!.guion.avisos).toContainEqual(expect.stringContaining(falta))
    expect(propuestas(on).find((x) => x.id === 'P1')!.guion.avisos.some((a) => a.includes(falta))).toBe(false)
    for (const x of propuestas(off)) expect(x.guion.avisos.some((a) => a.includes(falta))).toBe(false)
    // la imagen clave del plano con foto: el papel (encendida) o «la foto del plano» (apagada)
    expect(clave(on).length).toBeGreaterThan(0)
    for (const t of clave(on)) expect(t).toContain('Image 1 is a reference of the client used only for el pan y su corteza. Do not copy la bandeja ni el fondo.')
    for (const t of clave(off)) expect(t).not.toContain('used only for')
  })
})

describe('la mesa de UNA propuesta lee la plantilla: la hoja sin bloque fijo vuelve con la pregunta', () => {
  const pl = (encendido: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...(encendido ? { pedido_como_el_video: true } : {}) } } })
  const SALTO = String.fromCharCode(10)
  const HOJA = PROPUESTA(1, 'El vapor', 12, false).split(SALTO).filter((l) => !l.startsWith('# Propuesta')).join(SALTO)
  const turnos = async (encendido: boolean): Promise<string[]> => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl(encendido) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const vistos: string[] = []
    const responder = (t: Turno) => {
      vistos.push(JSON.stringify(t))
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [HOJA, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO) }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a, responder, 120)
    return vistos
  }
  it('encendida: algún turno de la mesa recibe la pregunta del traductor; apagada, ninguno', async () => {
    const falta = 'Falta «## Lo que no cambia»: es obligatorio, también con un solo plano.'
    expect((await turnos(true)).some((t) => t.includes(falta))).toBe(true)
    expect((await turnos(false)).some((t) => t.includes(falta))).toBe(false)
  })
})
