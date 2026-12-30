/**
 * 30-dic · ORDEN paso 3 (CC7 01:59Z) · LA VARA DE 3 ESLABONES de las tres mejoras de M10, con la plantilla VIVA (video_mesa v13, 27 pasos,
 * leída de la base en solo lectura el 30-dic: `fixtures/video-mesa-viva-v13-2026-12-30.json`). Cada interruptor se enciende solo en memoria.
 *  (1) LO VE: la línea que recibe el director de la mesa al integrar la hoja.
 *  (2) LO LEE: la hoja pasa por propuestas → la aprobación del dueño → imágenes clave → pedido → video, y la mejora llega al brazo (falso).
 *  (3) CAMINO: la pieza generada. La grabada no pide clips al generador (no hay corrida, ni cuadro que continúe, ni imagen guía que dibujar);
 *      la mixta no existe en el código.
 * M10 (a) `corrida_unica` (#1414) · M10 (b) `serie_por_etapas` (#1401) · M10 (c) `ultimo_cuadro_continua` (#1411). Apagado = la viva de hoy.
 * US$ 0: mesa en memoria, brazo falso, sin red.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { SERIE_POR_ETAPAS, VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { LINEA_DE_CONTINUIDAD_DE_LA_HOJA } from '../video/continuidad'
import { PASO_IMAGENES_CLAVE_FINAL } from '../video/imagen-clave'
import { idDeLaGuia, promptDeLaGuia, type SerieDeEtapas } from '../video/serie'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const VIVA = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'video-mesa-viva-v13-2026-12-30.json'), 'utf-8')) as Plantilla & { version: number }
const conVideo = (video: Record<string, unknown>): Plantilla => ({ ...VIVA, limites: { ...VIVA.limites, video: { ...(VIVA.limites.video as Record<string, unknown>), ...video } } })

const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...extra]
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
/** la escena sigue: los planos 2 y 3 dicen «Continúa: sí» */
const QUE_CONTINUA = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan', ['Continúa: sí']), ...PLANO(3, '8–12 s', 'la mesa puesta', ['Continúa: sí'])]
const SUELTOS = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan'), ...PLANO(3, '8–12 s', 'la mesa puesta')]
const SERIE: SerieDeEtapas = { guia: { generar: 'the finished wooden table, drawn as a pencil outline' }, encuadre: 'cámara fija a la altura de la mesa, de frente', luz: 'luz de ventana de la mañana, desde la izquierda' }
const CON_SERIE = ['## Serie por etapas', `Imagen guía: generar: ${SERIE.guia.generar}`, `Encuadre: ${SERIE.encuadre}`, `Luz: ${SERIE.luz}`,
  ...PLANO(1, '0–4 s', 'las patas de madera sueltas sobre el piso', ['Etapa: 1 de 3 · las patas sueltas en el piso']),
  ...PLANO(2, '4–8 s', 'el marco de la mesa armado', ['Etapa: 2 de 3 · el marco armado']),
  ...PLANO(3, '8–12 s', 'la mesa terminada con el pan encima', ['Etapa: 3 de 3 · la mesa terminada con el pan encima'])]
const LUZ_DE_LA_SERIE = `Same light in every stage (keep it identical): ${SERIE.luz}.`

type Pedido = { clave: string; fotos: string[]; prompt: string }
/** el motor entero con la viva: la mesa presenta 3 propuestas (la 1 con `p1`, las otras con `resto`), el dueño aprueba la 1 y sigue hasta el brazo */
async function conLaViva(video: Record<string, unknown>, p1: string[], resto: string[] = SUELTOS) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: conVideo(video) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { pedidos.push({ clave: p.pedido.clave, fotos: [...(p.pedido.fotos ?? [])], prompt: String((p.pedido as { prompt?: unknown }).prompt ?? '') }); return enviar(p) } }
  M.P.ultimoCuadro = async () => ({ ok: true as const, bytes: Buffer.from('jpg') })
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, resto), PROPUESTA(3, resto), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  const { ultima } = await jugar(M, id, d, responder, 150)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown>
  const seguir = async () => jugar(M, id, await avanzar(M.P, id), responder, 150)
  /** el vigía da vueltas (cada 5 min de reloj falso) y el motor sigue hasta que deja de esperar al brazo */
  const hastaElFinal = async () => {
    let r = ultima
    for (let k = 1; k <= 12 && r.cuerpo.accion === 'esperar_brazo'; k++) {
      const t = r.cuerpo.turno as { n: number; paso: string }
      await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
      r = (await seguir()).ultima
    }
    return r
  }
  return { M, id, b, pedidos, integrar, ultima, hastaElFinal, art }
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 30-dic: video_mesa v13, 27 pasos, activa, clase video, y ninguna de las tres de M10 encendida', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 13, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    const v = VIVA.limites.video as Record<string, unknown>
    for (const k of ['corrida_unica', 'serie_por_etapas', 'ultimo_cuadro_continua']) expect(k in v, k).toBe(false)
  })
})

/** lo que sale al final: el encargo cierra, la entrega trae el mp4 y el video dice de qué clips se armó */
async function salida(on: Awaited<ReturnType<typeof conLaViva>>) {
  const fin = await on.hastaElFinal()
  expect(fin.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect((on.art('entrega').nombres as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
  return (on.art('video').planos as Array<{ n: number }>).map((p) => p.n)
}

describe('M10 (a) · corrida única (#1414) · los 3 eslabones con la viva', () => {
  it('🔴 (1) lo ve: encendida, el director recibe la línea «Continúa» al integrar; apagada, no', async () => {
    const on = await conLaViva({ corrida_unica: true }, QUE_CONTINUA)
    expect(on.integrar.length).toBeGreaterThan(0)
    expect(on.integrar.every((t) => t.includes(LINEA_DE_CONTINUIDAD_DE_LA_HOJA))).toBe(true)
    const off = await conLaViva({}, QUE_CONTINUA)
    expect(off.integrar.some((t) => t.includes(LINEA_DE_CONTINUIDAD_DE_LA_HOJA))).toBe(false)
  })
  it('🔴 (2) lo lee hasta la salida: encendida, los 3 planos de la elegida van en UN clip de 12 s y el video entregado se arma de ese único clip', async () => {
    const on = await conLaViva({ corrida_unica: true }, QUE_CONTINUA)
    expect(on.ultima.cuerpo).toMatchObject({ video: { planos: 1 } })
    expect(on.pedidos).toHaveLength(1)
    expect(await salida(on)).toEqual([1])
    expect((on.art('pedido_video').envio as { planos: Array<{ segundos: number }> }).planos.map((p) => p.segundos)).toEqual([12])
  })
  it('🔴 (2) apagada: un clip por plano y el video entregado se arma de los 3', async () => {
    const off = await conLaViva({}, QUE_CONTINUA)
    expect(off.pedidos).toHaveLength(3)
    expect(await salida(off)).toEqual([1, 2, 3])
  })
})

describe('M10 (c) · el último cuadro continúa (#1411) · los 3 eslabones con la viva', () => {
  it('🔴 (1) lo ve: encendida, el director recibe la línea «Continúa» al integrar; apagada, no', async () => {
    const on = await conLaViva({ ultimo_cuadro_continua: true }, QUE_CONTINUA)
    expect(on.integrar.length).toBeGreaterThan(0)
    expect(on.integrar.every((t) => t.includes(LINEA_DE_CONTINUIDAD_DE_LA_HOJA))).toBe(true)
    const off = await conLaViva({}, QUE_CONTINUA)
    expect(off.integrar.some((t) => t.includes(LINEA_DE_CONTINUIDAD_DE_LA_HOJA))).toBe(false)
  })
  it('🔴 (2) lo lee hasta la salida: encendida, sale solo el plano 1; los planos 2 y 3 arrancan del último cuadro REAL del anterior y el video entregado une los 3', async () => {
    const on = await conLaViva({ ultimo_cuadro_continua: true }, QUE_CONTINUA)
    expect(on.ultima.cuerpo).toMatchObject({ video: { esperan_al_anterior: [2, 3] } })
    expect(on.pedidos).toHaveLength(1)
    expect(await salida(on)).toEqual([1, 2, 3])
    expect(on.pedidos).toHaveLength(3)
    expect(on.pedidos[1].fotos).toEqual([expect.stringMatching(new RegExp(`/oficina/${CLIENTE}/${on.id}/continuidad/p2-desde-p1-[0-9]+[.]jpg$`))])
    expect(on.pedidos[2].fotos).toEqual([expect.stringMatching(/\/continuidad\/p3-desde-p2-\d+\.jpg$/)])
  })
  it('🔴 (2) apagada: los 3 planos salen juntos, ninguno arranca de un cuadro de continuidad, y el video entregado une los 3', async () => {
    const off = await conLaViva({}, QUE_CONTINUA)
    expect(off.pedidos).toHaveLength(3)
    expect(off.pedidos.some((p) => p.fotos.some((f) => f.includes('/continuidad/')))).toBe(false)
    expect(await salida(off)).toEqual([1, 2, 3])
  })
})

describe('M10 (b) · la serie por etapas (#1401) · los 3 eslabones con la viva', () => {
  it('🔴 (1) lo ve: encendida, el director recibe «## Serie por etapas» al integrar; apagada, no', async () => {
    const on = await conLaViva({ serie_por_etapas: true }, CON_SERIE)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const l of SERIE_POR_ETAPAS) expect(on.integrar.every((t) => t.includes(l)), l).toBe(true)
    const off = await conLaViva({}, CON_SERIE)
    expect(off.integrar.some((t) => t.includes(SERIE_POR_ETAPAS[0]))).toBe(false)
  })
  it('🔴 (2) lo lee hasta la salida: la guía se dibuja UNA vez; las imágenes clave finales la llevan de referencia, los 3 clips llevan la luz fija y el video entregado se arma de ellos', async () => {
    const on = await conLaViva({ serie_por_etapas: true }, CON_SERIE)
    expect(on.M.llamadas.imagenCalidades.filter((x) => String(x.prompt) === promptDeLaGuia(SERIE))).toHaveLength(1)
    const final = on.art(PASO_IMAGENES_CLAVE_FINAL) as { planos?: Array<{ foto_referencia_id: string | null }> }
    expect(final.planos?.map((p) => p.foto_referencia_id)).toEqual([idDeLaGuia(null), idDeLaGuia(null), idDeLaGuia(null)])
    expect(on.pedidos).toHaveLength(3)
    expect(on.pedidos.every((p) => p.prompt.includes(LUZ_DE_LA_SERIE))).toBe(true)
    expect(await salida(on)).toEqual([1, 2, 3])
  })
  it('🔴 (2) apagada: ni guía ni luz fija; la viva de hoy', async () => {
    const off = await conLaViva({}, CON_SERIE)
    expect(off.M.llamadas.imagenCalidades.some((x) => String(x.prompt) === promptDeLaGuia(SERIE))).toBe(false)
    const final = off.art(PASO_IMAGENES_CLAVE_FINAL) as { planos?: Array<{ foto_referencia_id: string | null }> }
    expect((final.planos ?? []).some((p) => p.foto_referencia_id === idDeLaGuia(null))).toBe(false)
    expect(off.pedidos.some((p) => p.prompt.includes(LUZ_DE_LA_SERIE))).toBe(false)
    expect(await salida(off)).toEqual([1, 2, 3])
  })
})
