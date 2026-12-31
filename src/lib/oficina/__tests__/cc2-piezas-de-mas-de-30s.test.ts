/**
 * 31-dic · Lenovo 04:48Z · PIEZAS DE VIDEO DE MÁS DE 30 s (arreglo, US$ 0). El paso `pedido` validaba la pieza ENTERA contra el máximo por clip del modelo
 * (Seedance 2.5: 4–30 s) antes de partirla por plano, y una pieza de 45 s fallaba con 0 clips. Ahora, plano por plano: cada plano (o cada corrida de planos
 * que continúan, con `corrida_unica`) se mide contra el clip del modelo (`pedidosPorPlano`), y la pieza entera, contra el tope de la plantilla (`segundos_max`,
 * dentro del techo de 120 s). Sin plano por plano (o con un plano), la pieza es un clip y se mide como hoy.
 * Prueba en seco con la FOTO de la plantilla viva (`fixtures/video-mesa-fila-viva-v24-2026-12-31-piezas-de-mas-de-30s.json`, video_mesa v24 de 29 pasos,
 * leída con GET el 31-dic, 0 encargos vivos): el motor entero (mesa en memoria, brazo y render falsos) con piezas de 45 s y de 90 s, de la propuesta al mp4.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { fichaPorOmision } from '@/lib/video/parametros'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { armarPedidoDeLaOficina } from '../video/pedido'
import { traducirGuion } from '../video/guion'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v24-2026-12-31-piezas-de-mas-de-30s.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>
const conVideo = (cambios: Record<string, unknown>): Fila => { const f = viva(); f.limites = { ...f.limites, video: { ...video(f), ...cambios } }; return f }
const CLIP = fichaPorOmision().segundos_max

const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const FIJO = ['## Lo que no cambia', 'Lugar: una panadería de barrio · Luz: mañana lateral · Paleta: madera y blanco · Producto: ninguno · Regla general: física y peso reales']
const PLANO = (n: number, desde: number, hasta: number, continua = false) => [`## Plano ${n} · ${desde}–${hasta} s`, `Se ve: la escena ${n} en la panadería`, 'Producto: sí',
  'Movimiento: cámara fija', ...(continua ? ['Continúa: sí'] : []), 'Foto: ninguna']
/** una propuesta de `planos` planos de `seg` s (dura planos × seg) · `continua` = los planos 2.. dicen que continúan del anterior */
const PROPUESTA = (k: number, planos: number, seg: number, continua = false) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`,
  `Duración: ${planos * seg} s · Red: instagram · Objetivo: que reserven la mesa`, 'Por qué: se ve el pan.', ...FIJO,
  ...Array.from({ length: planos }, (_, i) => PLANO(i + 1, i * seg, (i + 1) * seg, continua && i > 0)).flat(),
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

function servicioDeRender() {
  const R: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return R
}

/** el motor entero con la plantilla dada: la mesa propone (P1 = `planos` × `seg` s), el dueño aprueba P1 y se sigue hasta el final */
async function pieza(pl: Plantilla, planos: number, seg: number, continua = false) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = servicioDeRender()
  M.P.sacarCuadros = async (_b, ps) => ({ duracion_s: 4, cuadros: [0, 2, 4].map((s) => ({ plano: ps[0].n, segundo: s, bytes: Buffer.from('jpg') })) })
  M.P.descargar = async () => MP4
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1, planos, seg, continua), PROPUESTA(2, 3, 4), ...CITAS].join(S) }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 200)
  expect(antes.ultima.cuerpo, JSON.stringify(antes.ultima.cuerpo).slice(0, 600)).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } }) // corte: el mensaje de la prueba
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 200)).ultima
  for (let k = 1; k <= 16 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 200)).ultima
  }
  const enc = M.encargos.get(id)!
  const art = enc.estado_del_motor.artefactos as Record<string, { datos: Record<string, unknown> } | undefined>
  const pv = art.pedido_video?.datos as { pedido?: { segundos: number }; planos?: Array<{ n: number; segundos: number }> } | undefined
  const entrega = art.entrega?.datos as { nombres?: string[] } | undefined
  return { ultima, enc, pv, enviados: b.reg.enviados, mp4: (entrega?.nombres ?? []).some((x) => x.endsWith('.mp4')) }
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v24, 29 pasos, activa, plano por plano y corrida única encendidos, de 8 a 120 s', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 24, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    expect(video(VIVA)).toMatchObject({ plano_por_plano: true, corrida_unica: true, segundos_min: 8, segundos_max: 120 })
    expect(CLIP).toBe(30)
  })
})

describe('el pedido de la pieza entera (puro)', () => {
  const guion = (planos: number, seg: number) => {
    const t = traducirGuion(Array.from({ length: planos }, (_, i) => PLANO(i + 1, i * seg, (i + 1) * seg)).flat().concat(['## Audio', 'ambiente, sin voz']).join(S), { segundosMax: 120 })
    expect(t.planos).toHaveLength(planos)
    return t
  }
  const armar = (planos: number, seg: number, tope?: number) => armarPedidoDeLaOficina({ guion: guion(planos, seg), brief: { formato: 'reel', red: 'instagram' }, fotos: [], clave: 'k', ...(tope !== undefined ? { tope_de_la_pieza_s: tope } : {}) })
  it('🔴 plano por plano, una pieza de 45 s y una de 90 s pasan contra el tope de la plantilla y guardan su duración entera', () => {
    for (const [n, s, total] of [[3, 15, 45], [6, 15, 90]]) {
      const a = armar(n, s, 120)
      expect(a.ok, JSON.stringify(a)).toBe(true)
      expect((a as Extract<typeof a, { ok: true }>).pedido.segundos).toBe(total)
    }
  })
  it('🔴 plano por plano, la pieza entera que pasa del tope de la plantilla no pasa, y el error dice el tope (no el del clip)', () => {
    const a = armar(5, 20, 90)
    expect(a.ok).toBe(false)
    expect((a as { errores: string[] }).errores).toEqual(['la pieza dura 100 s y se filma plano por plano: entera es un entero de 4 a 90 s (el tope de la plantilla)'])
  })
  it('🔴 justo en el tope pasa; un segundo más, no', () => {
    expect(armar(4, 30, 120).ok).toBe(true)
    expect(armar(4, 30, 119).ok).toBe(false)
  })
  it('🔴 plano por plano, los demás campos se siguen validando (una proporción que el modelo no admite no pasa)', () => {
    const a = armarPedidoDeLaOficina({ guion: guion(3, 15), brief: { formato: 'reel', red: 'instagram' }, fotos: [], clave: 'k', relacion: '5:4', tope_de_la_pieza_s: 120 })
    expect(a.ok).toBe(false)
    expect((a as { errores: string[] }).errores).toEqual(['`relacion` es 16:9, 4:3, 1:1, 3:4, 9:16 o 21:9'])
  })
  it('🔴 plano por plano, la pieza entera es un entero y no baja del mínimo del modelo', () => {
    const g = guion(3, 15)
    const con = (segundos: number) => armarPedidoDeLaOficina({ guion: { ...g, segundos }, brief: { formato: 'reel', red: 'instagram' }, fotos: [], clave: 'k', tope_de_la_pieza_s: 120 })
    const min = fichaPorOmision().segundos_min
    for (const s of [45.5, min - 1]) {
      const a = con(s)
      expect(a.ok, String(s)).toBe(false)
      // nunca un rechazo sin su porqué
      expect((a as { errores: string[] }).errores, String(s)).toEqual([`la pieza dura ${s} s y se filma plano por plano: entera es un entero de ${min} a 120 s (el tope de la plantilla)`])
    }
    expect(con(fichaPorOmision().segundos_min).ok).toBe(true)
  })
  it('🔴 sin plano por plano (sin tope), la pieza es un clip: 45 s no pasa contra el máximo del modelo, como hoy; 30 s sí', () => {
    const a = armar(3, 15)
    expect(a.ok).toBe(false)
    expect((a as { errores: string[] }).errores.join(' ')).toContain(`\`segundos\` es un entero de 4 a ${CLIP}`)
    expect(armar(3, 10).ok).toBe(true)
  })
})

describe('la prueba en seco con la plantilla viva · el motor entero', () => {
  it('🔴 45 s (3 planos de 15 s): la pieza cierra con su mp4; 3 clips, cada uno de 15 s; el pedido entero guarda 45 s', async () => {
    const r = await pieza(viva(), 3, 15)
    expect(r.pv?.pedido?.segundos).toBe(45)
    expect(r.pv?.planos?.map((p) => p.segundos)).toEqual([15, 15, 15])
    expect(r.enviados).toHaveLength(3)
    expect(r.mp4, JSON.stringify(r.ultima.cuerpo).slice(0, 600)).toBe(true) // corte: el mensaje de la prueba
  })
  it('🔴 90 s (6 planos de 15 s): la pieza cierra con su mp4; 6 clips de 15 s; el pedido entero guarda 90 s', async () => {
    const r = await pieza(viva(), 6, 15)
    expect(r.pv?.pedido?.segundos).toBe(90)
    expect(r.pv?.planos?.map((p) => p.segundos)).toEqual([15, 15, 15, 15, 15, 15])
    expect(r.enviados).toHaveLength(6)
    expect(r.mp4, JSON.stringify(r.ultima.cuerpo).slice(0, 600)).toBe(true) // corte: el mensaje de la prueba
  })
  it('🔴 con corrida única: 45 s en 3 planos de 15 s que continúan → la corrida de 2 planos cabe en un clip (30 s) y el tercero va aparte', async () => {
    const r = await pieza(viva(), 3, 15, true)
    expect(r.pv?.pedido?.segundos).toBe(45)
    expect(r.pv?.planos?.map((p) => p.segundos)).toEqual([30, 15])
    expect(r.mp4, JSON.stringify(r.ultima.cuerpo).slice(0, 600)).toBe(true) // corte: el mensaje de la prueba
  })
  it('🔴 un plano de más de 30 s sigue sin pasar: falla nombrando el plano, sin gastar', async () => {
    const r = await pieza(viva(), 2, 35)
    expect(r.enviados).toHaveLength(0)
    expect(r.enc.estado).toBe('fallido')
    expect(JSON.stringify(r.enc.estado_del_motor)).toContain(`el plano 1 dura 35 s y el modelo admite hasta ${CLIP} s por plano`)
  })
  it('🔴 con una plantilla de 60 s, la pieza que la mesa pide de 90 s nunca pasa de 60: el pedido entero y la suma de los clips quedan en el tope', async () => {
    const r = await pieza(conVideo({ segundos_max: 60 }), 6, 15)
    expect(r.pv?.pedido?.segundos).toBe(60)
    expect((r.pv?.planos ?? []).reduce((s, p) => s + p.segundos, 0)).toBeLessThanOrEqual(60)
    expect(r.mp4).toBe(true)
  })
  it('🔴 con plano por plano pero UN solo plano de 40 s, la pieza es un clip: falla como hoy, sin gastar', async () => {
    const r = await pieza(viva(), 1, 40)
    expect(r.enviados).toHaveLength(0)
    expect(JSON.stringify(r.enc.estado_del_motor)).toContain(`\`segundos\` es un entero de 4 a ${CLIP}`)
  })
  it('🔴 sin plano por plano, la de 45 s falla como hoy (la pieza es un clip), sin gastar', async () => {
    const r = await pieza(conVideo({ plano_por_plano: false }), 3, 15)
    expect(r.enviados).toHaveLength(0)
    expect(JSON.stringify(r.enc.estado_del_motor)).toContain(`\`segundos\` es un entero de 4 a ${CLIP}`)
  })
})
