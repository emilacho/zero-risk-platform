/**
 * Fila 29 · EL DOCUMENTO MAESTRO EN video_mesa, punta a punta EN SECO con la plantilla VIVA (v28, leída de la base en solo lectura el 1-ene: idéntica a
 * `fixtures/video-mesa-fila-viva-v28-2026-12-31-critica-dura.json`) encendida con la gemela en código de 202701012130 (`conDocumentoMaestroEncendido`).
 *  (1) LO VE: el director recibe sus dos turnos (visión antes de las imágenes finales; lista de planos después, con ellas).
 *  (2) LO LEE: el documento es el de la propuesta APROBADA, su storyboard (5) toma las imágenes finales, y la dirección de la lista de planos (8)
 *      llega al final del texto de cada plano del video. El dueño solo ve las propuestas: el documento no existe en su parada.
 *  (3) CADA CAMINO: apagada (la viva de hoy), nada; los pasos sin la llave, pasan de largo; un director que no cumple, la pieza sigue y queda anotado.
 * US$ 0: mesa en memoria, brazo falso, sin red. CC1 · 1-ene-2027.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { PASO_REVISAR_IMAGENES_CLAVE } from '../video/imagen-clave'
import { ARTEFACTO_DOCUMENTO_MAESTRO, conDocumentoMaestroEncendido, PASO_DIRECTOR_PLANOS, PASO_DIRECTOR_VISION, type DocumentoDelEncargo } from '../documento-maestro/en-video-mesa'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-critica-dura.json'), 'utf8')) as Plantilla
const ENCENDIDA = conDocumentoMaestroEncendido(VIVA)
const COINCIDE = { coincide: true, por_plano: [1, 2, 3].map((plano) => ({ plano, coincide: true, correccion: '' })), para_la_mesa: '' }
const LIMPIA = JSON.stringify({ ...COINCIDE, critica: [] })

// ── el motor entero con la viva (la forma de las filas 2, 5 y 7) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan en el horno', 'el pan dorado sobre la mesa']
const CAMARAS = ['cámara fija', 'acercamiento lento', 'paneo a la derecha']
const PV = ['[0–4 s] the hands stretch the dough on the board', '[0–4 s] the oven door opens and the bread is inside', '[0–4 s] a hand sets the golden bread on the table']
const SUJETOS = ['la mano estira la masa · anticipa 0,5 · arranca 1 · frena 3', 'la puerta del horno se abre · anticipa 0 · arranca 0,5 · frena 2', 'la mano deja el pan en la mesa · anticipa 0,5 · arranca 1 · frena 3,5']
const LUCES = ['la ventana · desde la izquierda · la masa y las manos', 'el horno encendido · desde adentro · el pan', 'una lámpara de techo · desde arriba · la mesa']
const PLANO = (k: number) => [`## Plano ${k + 1} · ${k * 4}–${k * 4 + 4} s`, `Se ve: ${CAMBIA[k]}`, 'Producto: sí', `Movimiento: ${CAMARAS[k]}`, `Sujeto: ${SUJETOS[k]}`, `Punto de luz: ${LUCES[k]}`,
  `Texto en pantalla: ${CAMBIA[k]}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${CAMBIA[k]}, quieto`, `Prompt de video: ${PV[k]}`]
const PLANOS = [0, 1, 2].flatMap(PLANO)
const COLA = ['## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Pie del camino 1.', '## Etiquetas', '#pan']
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  '## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...PLANOS, ...COLA].join(S)
/** la hoja de UNA pieza (la aprobada) que el director reescribe cuando la crítica la devuelve a la mesa */
const HOJA_DE_LA_APROBADA = ['## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...PLANOS, ...COLA, ...CITAS].join(S)
/** el pedido del director en la vuelta: el guion de la aprobada, no las propuestas */
const PIDE_LA_HOJA = 'Tu respuesta ES el guion y nada más'
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

function servicioDeRender(): PuertoDeComposicionDeVideo {
  return {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
}

type Pedido = { clave: string; prompt: string; segundos: number }
/** abre por la puerta real, juega la mesa, el dueño aprueba la P1 UNA vez y el brazo filma; `revision(k)` es lo que contesta el revisor la k-ésima vez */
async function conLaViva(pl: Plantilla, director: (t: Turno) => { texto?: string; error?: string; costo_usd?: number } | undefined = () => undefined) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  const MS = crearMesaEnMemoria(TRAS_2012)
  M.P.mesa = MS
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { const x = p.pedido as unknown as Record<string, unknown>; pedidos.push({ clave: p.pedido.clave, prompt: String(x.prompt ?? ''), segundos: Number(x.segundos) }); return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const revisiones: string[] = []
  const turnos: string[] = []
  let duenos = 0
  const responder = (t: Turno) => {
    turnos.push(t.tipo)
    if (t.paso === PASO_REVISAR_IMAGENES_CLAVE) { revisiones.push(t.task); return { texto: LIMPIA, costo_usd: 0.11 } }
    const dd = director(t)
    if (dd) return dd
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: t.task.includes(PIDE_LA_HOJA) ? HOJA_DE_LA_APROBADA : [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  duenos++
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  // tras aprobar, la pieza llega al brazo sin volver a pedir al dueño (con o sin la vuelta de la crítica)
  if (ultima.cuerpo.accion === 'esperar_dueno') duenos++
  // (b) de CC6 01:09Z · una caída por causa externa deja la pieza EN PAUSA antes del brazo: se devuelve tal cual, para que la prueba la mire
  if (ultima.cuerpo.accion !== 'en_pausa_por_causa_externa') expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const enc = M.encargos.get(id)!
  const art = (clave: string) => (enc.estado_del_motor.artefactos as Record<string, { datos: unknown; version?: number } | undefined>)[clave]
  const avisos = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'devuelve' && x.de === 'oficina-creativa').map((x) => String(x.texto))
  const fichas = enc.estado_del_motor.fichas
  const imagenes = M.llamadas.imagenCalidades.length
  return { ultima, integrar, revisiones, turnos, duenos, art, avisos, fichas, pedidos, imagenes, gasto: enc.estado_del_motor.gasto_usd, vueltas: enc.estado_del_motor.vueltas ?? {}, estado: enc.estado }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const doc = (r: Corrida) => r.art(ARTEFACTO_DOCUMENTO_MAESTRO)?.datos as DocumentoDelEncargo | undefined
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect((((r.art('entrega')?.datos as { nombres?: string[] } | undefined)?.nombres) ?? []).some((x) => x.endsWith('.mp4'))).toBe(true)
}

const VISION = {
  tratamiento: { objetivo: 'que reserven la mesa', publico: 'vecinos del barrio', idea: 'el pan hecho a mano', tono: 'cálido', estilo_visual: 'luz de ventana', sonido: 'ambiente de cocina',
    fuentes: [{ que: 'el tono', origen: 'manual' }], casting: [{ papel: 'las manos', tipo: 'personaje_creado' }], vestuario: 'delantal', direccion_de_arte: { locacion: 'cocina', utileria: 'tabla', ambientacion: 'mañana' } },
  referencias: { elementos: [{ id: 'pan', tipo: 'producto', nombre: 'el pan', origen: 'material_del_dueno', detalle: 'el pan del guion', estado: 'fijada' }] },
}
const FILA = (plano: number) => ({ plano, encuadre: `encuadre ${plano}`, movimiento: `movimiento ${plano}`, accion: `acción ${plano}`, duracion_s: 4, dialogo_o_sonido: 'ambiente', herramienta: 'A6',
  insumos: [{ que: 'la imagen clave', origen: 'material_del_dueno' }], referencias: ['pan'], quien_ejecuta: 'la sala', entrega: 'clip', sigue_a: plano === 1 ? 'nada' : `plano ${plano - 1}`, si_falla: 'se vuelve a pedir' })
const PLANOS_DEL_DIRECTOR = { lista_de_planos: { filas: [FILA(1), FILA(2), FILA(3)] }, faltantes: [] }
const pedidosAlDirector: Turno[] = []
const esDel = (t: Turno, paso: string) => t.paso === paso || t.paso.endsWith(`:${paso}`) || t.tipo === paso
const dirige = (t: Turno) => {
  if (esDel(t, PASO_DIRECTOR_VISION)) { pedidosAlDirector.push(t); return { texto: JSON.stringify(VISION), costo_usd: 0.3 } }
  if (esDel(t, PASO_DIRECTOR_PLANOS)) { pedidosAlDirector.push(t); return { texto: JSON.stringify(PLANOS_DEL_DIRECTOR), costo_usd: 0.3 } }
  return undefined
}
const NOTA = (n: number) => `Dirección del plano (lista de planos): encuadre encuadre ${n} · movimiento movimiento ${n} · acción: acción ${n}.`

describe('fila 29 · el documento maestro con la viva encendida · los 3 eslabones', () => {
  it('🔴 (1)+(2) el director da sus dos turnos, el documento es el de la aprobada con las imágenes finales, y cada plano del video lleva su dirección; cierra', async () => {
    pedidosAlDirector.length = 0
    const r = await conLaViva(ENCENDIDA, dirige)
    cerro(r)
    expect(r.duenos).toBe(1)
    expect(pedidosAlDirector.map((t) => (esDel(t, PASO_DIRECTOR_VISION) ? 'vision' : 'planos'))).toEqual(['vision', 'planos'])
    expect(pedidosAlDirector[0].task).toContain('la sección 2 (tratamiento) y la 4 (referencias fijas)')
    expect(pedidosAlDirector[1].task).toContain('escribe SOLO la sección 8 (lista de planos)')
    expect(pedidosAlDirector[1].task).not.toContain('la sección 2 (tratamiento) y la 4 (referencias fijas)')
    const d = doc(r)!
    expect(d).toMatchObject({ abierto: true, propuesta_id: 'P1', turnos: ['vision', 'planos'] })
    expect(d.problemas ?? []).toEqual([])
    const s = d.documento!.secciones
    expect(s.tratamiento?.idea).toBe('el pan hecho a mano')
    expect(s.lista_de_planos?.filas.map((f) => f.plano)).toEqual([1, 2, 3])
    expect(s.guion?.planos.map((p) => p.numero)).toEqual([1, 2, 3])
    const finales = (r.art('imagenes_clave_final')?.datos as { planos: Array<{ n: number; url: string }> }).planos
    expect(s.storyboard?.cuadros).toEqual(finales.map((p) => ({ plano: p.n, imagen: p.url })))
    expect(r.pedidos).toHaveLength(3)
    r.pedidos.forEach((p, k) => { expect(p.prompt, `plano ${k + 1}`).toContain(PV[k]); expect(p.prompt.endsWith(NOTA(k + 1)), `plano ${k + 1}: ${p.prompt.slice(-160)}`).toBe(true) })
  })

  it('🔴 el dueño solo ve las propuestas: en su parada el documento todavía no existe (se abre después de aprobar)', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(ENCENDIDA) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const responder = (t: Turno) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) } : t.tipo === 'dirigir' ? { texto: 'Idea rectora: el pan.' } : undefined)
    const p = await jugar(M, id, a, responder, 150)
    expect(p.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
    expect((M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, unknown>)[ARTEFACTO_DOCUMENTO_MAESTRO]).toBeUndefined()
    expect(JSON.stringify(p.ultima.cuerpo)).not.toContain('documento_maestro')
  })

  it('🔴 (3) en ensayo (dry_run): el motor le pasa el ensayo al paso, el documento no se abre y el director no corre', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(ENCENDIDA) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    M.P.componerVideo = servicioDeRender()
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const turnos: Turno[] = []
    const responder = (t: Turno) => { turnos.push(t); return t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) } : t.tipo === 'dirigir' ? { texto: 'Idea rectora: el pan.' } : t.paso === PASO_REVISAR_IMAGENES_CLAVE ? { texto: LIMPIA } : dirige(t) }
    const p = await jugar(M, id, a, responder, 150)
    expect(p.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
    await jugar(M, id, await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' }), responder, 150)
    const d = (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[ARTEFACTO_DOCUMENTO_MAESTRO]?.datos
    expect(d).toEqual({ abierto: false, omitido: 'ensayo' })
    expect(turnos.filter((t) => esDel(t, PASO_DIRECTOR_VISION) || esDel(t, PASO_DIRECTOR_PLANOS))).toEqual([])
  })

  it('🔴 (3) apagada (la viva de hoy): ningún turno del director, ningún documento y los planos como hoy', async () => {
    pedidosAlDirector.length = 0
    const r = await conLaViva(VIVA, dirige)
    cerro(r)
    expect(pedidosAlDirector).toEqual([])
    expect(doc(r)).toBeUndefined()
    r.pedidos.forEach((p) => expect(p.prompt).not.toContain('Dirección del plano'))
  })

  it('🔴 (3) los pasos sin la llave (una migración a medias): pasan de largo, el director no corre y los planos salen como hoy', async () => {
    pedidosAlDirector.length = 0
    const { documento_maestro: _k, ...sinLlave } = ENCENDIDA.limites as unknown as Record<string, unknown>
    const r = await conLaViva({ ...ENCENDIDA, limites: sinLlave as unknown as Plantilla['limites'] }, dirige)
    cerro(r)
    expect(pedidosAlDirector).toEqual([])
    expect(doc(r)).toMatchObject({ abierto: false, omitido: 'apagado' })
    r.pedidos.forEach((p) => expect(p.prompt).not.toContain('Dirección del plano'))
  })

  it('🔴 (3) un director que no cumple el formato: la pieza sigue y cierra, el documento queda con el problema anotado y los planos salen sin dirección', async () => {
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_VISION) || esDel(t, PASO_DIRECTOR_PLANOS) ? { texto: 'no sé', costo_usd: 0.3 } : undefined))
    cerro(r)
    const d = doc(r)!
    expect(d.abierto).toBe(true)
    expect(d.turnos ?? []).toEqual([])
    expect(d.problemas).toEqual([expect.stringContaining('el director entregó su turno «vision» ilegible'), expect.stringContaining('el director entregó su turno «planos» ilegible')])
    r.pedidos.forEach((p) => expect(p.prompt).not.toContain('Dirección del plano'))
  })

  it('🔴 (3) un director que vuelve SIN respuesta (CC5 00:46Z): la pieza sigue y cierra, cobra lo del turno, el documento lo anota y los planos salen sin dirección', async () => {
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_VISION) || esDel(t, PASO_DIRECTOR_PLANOS) ? { error: 'el agente cortó por su tope de gasto', costo_usd: 0.2 } : undefined))
    cerro(r)
    const d = doc(r)!
    expect(d.abierto).toBe(true)
    expect(d.turnos ?? []).toEqual([])
    expect(d.problemas).toEqual([expect.stringContaining('el director no respondió su turno «vision»: el agente cortó por su tope de gasto'), expect.stringContaining('el director no respondió su turno «planos»: el agente cortó por su tope de gasto')])
    d.problemas!.forEach((x) => expect(x).not.toContain('ilegible'))
    r.pedidos.forEach((p) => expect(p.prompt).not.toContain('Dirección del plano'))
    const off = await conLaViva(VIVA, dirige)
    expect(r.gasto - off.gasto).toBeCloseTo(0.4, 6)
  })

  it('🔴 (3) sin respuesta solo en la visión (antes de las imágenes finales): la pieza cierra; sin las secciones 2 y 4 la lista de planos no valida, así que no se integra y los planos salen sin dirección (nunca una dirección que cita lo que no existe)', async () => {
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_VISION) ? { error: 'el agente cortó por su tope de gasto' } : dirige(t)))
    cerro(r)
    const d = doc(r)!
    expect(d.turnos ?? []).toEqual([])
    expect(d.problemas![0]).toBe('el director no respondió su turno «vision»: el agente cortó por su tope de gasto')
    expect(d.problemas).toEqual(expect.arrayContaining(['planos: falta la sección «tratamiento» (la escribe el director)', 'planos: falta la sección «referencias» (la escribe el director)']))
    r.pedidos.forEach((p) => expect(p.prompt).not.toContain('Dirección del plano'))
  })

  it('🔴 (3) sin respuesta solo en la lista de planos (cae DESPUÉS de aprobar y pagar las imágenes finales): la pieza igual cierra y la visión queda integrada', async () => {
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_PLANOS) ? { error: 'el agente cortó por su tope de gasto' } : dirige(t)))
    cerro(r)
    const d = doc(r)!
    expect(d.turnos).toEqual(['vision'])
    expect(d.problemas).toEqual([expect.stringContaining('el director no respondió su turno «planos»')])
  })

  it('🔴 (3) k11 (CC5 01:01Z) · una respuesta VACÍA sin `error` (sin texto) en cada turno: pasa por la rama «sin respuesta», la pieza cierra y cobra los dos turnos', async () => {
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_VISION) || esDel(t, PASO_DIRECTOR_PLANOS) ? { costo_usd: 0.2 } : dirige(t)))
    const off = await conLaViva(VIVA, dirige)
    cerro(r)
    const d = doc(r)!
    expect(d.turnos).toEqual([])
    expect(d.problemas).toEqual(expect.arrayContaining([expect.stringContaining('el director no respondió su turno «vision»: respuesta vacía'), expect.stringContaining('el director no respondió su turno «planos»: respuesta vacía')]))
    expect(r.gasto - off.gasto).toBeCloseTo(0.4, 6)
  })

  it('🔴 (3) k9 (CC5 01:01Z) · un turno que primero vuelve ilegible y después SIN respuesta no deja puesto su contador de reintento de formato', async () => {
    let planos = 0
    const r = await conLaViva(ENCENDIDA, (t) => {
      if (!esDel(t, PASO_DIRECTOR_PLANOS)) return dirige(t)
      planos++
      return planos === 1 ? { texto: 'no sé', costo_usd: 0.1 } : { error: 'el agente cortó por su tope de gasto', costo_usd: 0.1 }
    })
    cerro(r)
    expect(planos).toBe(2)
    expect(Object.keys(r.vueltas).filter((k) => k.startsWith('fmt:'))).toEqual([])
    expect(doc(r)!.problemas).toEqual([expect.stringContaining('el director no respondió su turno «planos»: el agente cortó por su tope de gasto')])
  })

  it('🔴 (b) de CC6 01:09Z · un director que cae por causa EXTERNA (sin saldo) deja la pieza EN PAUSA: no sigue, no cierra y no anota «no respondió»', async () => {
    const SIN_SALDO = 'el agente FALLÓ · el empleado FALLÓ · Credit balance is too low · gastado ≈ US$ 0.0000 · lo escrito hasta ahí es PARCIAL y no se da por respuesta'
    for (const paso of [PASO_DIRECTOR_VISION, PASO_DIRECTOR_PLANOS]) {
      const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, paso) ? { error: SIN_SALDO, costo_usd: 0 } : dirige(t)))
      expect(r.ultima.cuerpo).toMatchObject({ accion: 'en_pausa_por_causa_externa', causa: 'saldo' })
      expect(r.estado).toBe('en_paso')
      expect(r.pedidos).toEqual([])
      expect(JSON.stringify(doc(r) ?? {})).not.toContain('no respondió')
    }
  })

  it('🔴 (3) «falló pero cobró» (CC6 21:28Z, o2): los intentos ilegibles del director se cobran igual (2 turnos × 2 intentos × 0,3 = 1,2 más que apagada)', async () => {
    const ilegible = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_VISION) || esDel(t, PASO_DIRECTOR_PLANOS) ? { texto: 'no sé', costo_usd: 0.3 } : undefined))
    const off = await conLaViva(VIVA, dirige)
    cerro(ilegible)
    expect(ilegible.gasto - off.gasto).toBeCloseTo(1.2, 6)
  })

  it('🔴 (2) la dirección que no entra en el texto del clip (CC6 21:28Z, v2): ese plano sale sin ella y queda la ficha que lo dice; los demás la llevan', async () => {
    const larga = { lista_de_planos: { filas: [FILA(1), { ...FILA(2), accion: 'x'.repeat(4000) }, FILA(3)] }, faltantes: [] }
    const r = await conLaViva(ENCENDIDA, (t) => (esDel(t, PASO_DIRECTOR_PLANOS) ? { texto: JSON.stringify(larga), costo_usd: 0.3 } : dirige(t)))
    cerro(r)
    expect(doc(r)!.turnos).toEqual(['vision', 'planos'])
    expect(r.pedidos[0].prompt.endsWith(NOTA(1))).toBe(true)
    expect(r.pedidos[1].prompt).not.toContain('Dirección del plano')
    expect(r.pedidos[2].prompt.endsWith(NOTA(3))).toBe(true)
    const fichas = r.fichas.filter((f) => f.id.startsWith('video-direccion-sin-entrar-'))
    expect(fichas).toHaveLength(1)
    expect(fichas[0]).toMatchObject({ origen: 'chequeo', donde: 'video', gravedad: 'sugerencia' })
    expect(fichas[0].que).toContain('de los planos 2:')
  })

  it('🔴 el gasto: encendida cuesta los dos turnos del director y nada más frente a apagada', async () => {
    const on = await conLaViva(ENCENDIDA, dirige)
    const off = await conLaViva(VIVA, dirige)
    expect(on.gasto - off.gasto).toBeCloseTo(0.6, 6)
    expect(on.imagenes).toBe(off.imagenes)
    expect(on.pedidos.length).toBe(off.pedidos.length)
  })
})
