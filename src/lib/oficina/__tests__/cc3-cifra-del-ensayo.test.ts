/**
 * 10-dic · #12 (CC3 · RESPUESTA de Lenovo 19:58Z, opción 2) · LA CIFRA DEL AVISO DEL ENSAYO 3D: el EXTRA real por el video de referencia.
 * Al abrir un encargo con el ensayo encendido se cotiza GRATIS un plano con y sin video de referencia; la diferencia por segundo queda con el encargo y el aviso
 * de la propuesta dice «unos US$ X más por la pieza». El proveedor falso cobra como el real del 10-dic (seedance-2.5, /estimate de reference-to-video):
 * 720p sin video 0,2647/s, con video 0,3264/s. Si algo falla, el encargo abre igual y el aviso va sin cifra. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { abrirEncargo } from '../orquestador'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Paso, Plantilla } from '../tipos'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { extraDelEnsayoGuardado, VIDEO_PARA_COTIZAR } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { conEnsayoEncendido } from '../video/ensayo-del-plano'
import { ensayoDeLaPropuesta } from '../video/propuestas'
import type { Estado } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { CATALOGO_POR_OMISION, type CatalogoDeModelos } from '@/lib/video/parametros'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PLANTILLA_B, brazo, hecho } from './s2-4-arnes'

const SIN = 0.2647, CON = 0.3264

async function abrir(o: { encendido: boolean; falla?: 'con' | 'sin' | 'lanza'; igual?: boolean; catalogo?: CatalogoDeModelos }) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  if (o.catalogo) { const c = o.catalogo; (b.v as { catalogo?: () => Promise<CatalogoDeModelos> }).catalogo = async () => c }
  const pedidos: Array<{ clave: string; videos?: Array<{ url: string; segundos: number }>; fotos: unknown[]; segundos: number; plano?: boolean }> = []
  b.v.cotizar = async (p) => {
    const ped = p.pedido as unknown as (typeof pedidos)[number]
    pedidos.push(ped)
    const con = !!ped.videos?.length
    if (o.falla === 'lanza' && ped.clave.includes(':ensayo_con')) throw new Error('se cortó la red')
    if (o.falla === (con ? 'con' : 'sin') && ped.clave.includes(':ensayo_')) return { ok: false, error: 'proveedor 503' }
    const lista = +(ped.segundos * (con && !o.igual ? CON : SIN)).toFixed(4)
    return { ok: true, costo_estimado_usd: +(lista * 0.9).toFixed(4), costo_lista_usd: lista }
  }
  const pl = o.encendido ? conEnsayoEncendido(PLANTILLA_B) : PLANTILLA_B
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
  M.P.video = b.v
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const enc = M.encargos.get(String(a.cuerpo.encargo_id))!
  return { a, enc, e: enc.estado_del_motor as Estado, pedidos }
}

describe('#12 · al abrir: el extra del ensayo, cotizado gratis', () => {
  it('🔴 encendido: cotiza UN plano solo texto de 4 s sin y con el video de referencia, y guarda la diferencia por segundo (lista, no con descuento)', async () => {
    const x = await abrir({ encendido: true })
    const ensayo = x.pedidos.filter((p) => p.clave.includes(':ensayo_'))
    expect(ensayo.map((p) => p.clave.split(':').at(-1))).toEqual(['ensayo_sin', 'ensayo_con'])
    for (const p of ensayo) expect(p).toMatchObject({ segundos: 4, fotos: [], plano: true })
    expect(ensayo[0].videos).toBeUndefined()
    expect(ensayo[1].videos).toEqual([{ url: VIDEO_PARA_COTIZAR, segundos: 4 }])
    expect(extraDelEnsayoGuardado(x.e)).toBe(0.0617)
  })
  it('🔴 con ese extra, el aviso de la propuesta dice «unos US$ 0,49 más por la pieza» por 8 s (el «unos US$ 0,50» que se le mostró a Emilio)', async () => {
    const x = await abrir({ encendido: true })
    const g = { planos: [{ n: 2, desde: 4, hasta: 8, ensayo: {} }, { n: 4, desde: 12, hasta: 16, ensayo: {} }] }
    expect(ensayoDeLaPropuesta(g as never, extraDelEnsayoGuardado(x.e))!.aviso).toBe('Con ensayo 3D, los planos 2, 4 (8 s) van al modelo con el video gris de referencia, que cuesta unos US$ 0,49 más por la pieza (tarifa de lista); la cifra exacta la da la cotización del proveedor antes de pedir los clips')
  })
  it('🔴 apagado: no hay cotizaciones de más, ni extra guardado', async () => {
    const x = await abrir({ encendido: false })
    expect(x.pedidos.filter((p) => p.clave.includes(':ensayo_'))).toEqual([])
    expect(extraDelEnsayoGuardado(x.e)).toBeNull()
  })
  it('🔴 si una de las dos falla, o con video no sale más caro: el encargo abre igual y no hay extra (el aviso va sin cifra)', async () => {
    for (const o of [{ falla: 'con' as const }, { falla: 'sin' as const }, { falla: 'lanza' as const }, { igual: true }]) {
      const x = await abrir({ encendido: true, ...o })
      // el paso de abrir pasó y guardó su cotización (lo que sigue falla en este arnés por la mesa sin conectar, igual que con el ensayo apagado)
      expect(Array.isArray((x.e.artefactos.encargo?.datos as { cotizacion?: unknown } | undefined)?.cotizacion), JSON.stringify(o)).toBe(true)
      expect(extraDelEnsayoGuardado(x.e), JSON.stringify(o)).toBeNull()
      // ni siquiera un 0 guardado: la llave no está
      expect(Object.keys(x.e.artefactos.encargo!.datos as object), JSON.stringify(o)).not.toContain('extra_ensayo_usd_s')
    }
  })
  it('🔴 e6 · un modelo que NO admite video de referencia: ni una cotización con video, y no queda extra (aunque el proveedor cobrara de más)', async () => {
    const m = CATALOGO_POR_OMISION.por_omision
    for (const sin of [{ videos_max: 0 }, { videos_segundos_max: 0 }, { videos_max: undefined, videos_segundos_max: undefined }]) {
      const catalogo: CatalogoDeModelos = { ...CATALOGO_POR_OMISION, fichas: { ...CATALOGO_POR_OMISION.fichas, [m]: { ...CATALOGO_POR_OMISION.fichas[m], ...sin } } }
      const x = await abrir({ encendido: true, catalogo })
      expect(x.pedidos.filter((p) => p.videos?.length), JSON.stringify(sin)).toEqual([])
      expect(x.pedidos.filter((p) => p.clave.includes(':ensayo_')), JSON.stringify(sin)).toEqual([])
      expect(Object.keys(x.e.artefactos.encargo!.datos as object), JSON.stringify(sin)).not.toContain('extra_ensayo_usd_s')
    }
    // control: con el mismo catálogo pero admitiendo videos, sí se cotiza y queda el extra
    expect(extraDelEnsayoGuardado((await abrir({ encendido: true, catalogo: CATALOGO_POR_OMISION })).e)).toBe(0.0617)
  })
  it('🔴 lo guardado se lee solo si es un número positivo; los encargos de antes no lo traen', () => {
    const e = (v: unknown) => ({ artefactos: { encargo: { version: 1, datos: { extra_ensayo_usd_s: v } } } }) as unknown as Estado
    expect(extraDelEnsayoGuardado(e(0.0617))).toBe(0.0617)
    for (const v of [undefined, null, 0, -1, '0.06', Number.NaN]) expect(extraDelEnsayoGuardado(e(v))).toBeNull()
    expect(extraDelEnsayoGuardado({ artefactos: {} } as unknown as Estado)).toBeNull()
  })
})

// ───────────── el camino real hasta la propuesta: la mesa lee el extra guardado y el aviso lo dice ─────────────
const PASO_APROBAR: Paso = {
  clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
  vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
}
const conAprobacion = (): Plantilla => {
  const i = VIDEO_MESA.pasos.findIndex((p) => p.clave === 'mesa')
  return { ...VIDEO_MESA, pasos: [...VIDEO_MESA.pasos.slice(0, i + 1), PASO_APROBAR, ...VIDEO_MESA.pasos.slice(i + 1)], limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 2 } } }
}
const ESCENA = JSON.stringify({ figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
const prop = (t: string, ensayo: string) => [`# Propuesta ${t}`, 'Concepto: algo', 'Duración: 8 s', 'Red: Instagram', 'Objetivo: ventas', 'Por qué: porque', '## Plano 1 · 0–4 s', 'Se ve: la clienta entra', ensayo, '## Plano 2 · 4–8 s', 'Se ve: la terraza'].join('\n')

async function hastaLasPropuestas(extra: number | undefined) {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: conAprobacion() })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  // lo que habría guardado la cotización al abrir (en seco no se cotiza)
  if (extra !== undefined) (M.encargos.get(id)!.estado_del_motor.artefactos.encargo!.datos as Record<string, unknown>).extra_ensayo_usd_s = extra
  await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la clienta llega.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: la puerta.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [prop('A', `Ensayo 3D: ${ESCENA}`), prop('B', 'Ensayo 3D: ninguno'), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 80)
  const pv = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as { propuestas: Array<{ ensayo?: { aviso: string; costo_de_lista_usd: number | null } }> } | undefined
  return pv?.propuestas ?? []
}

describe('#12 · el camino real: la mesa arma las propuestas con el extra guardado al abrir', () => {
  it('🔴 con el extra guardado, la propuesta con ensayo dice «unos US$ 0,25 más» (4 s × 0,0617); la que no ensaya, nada', async () => {
    const ps = await hastaLasPropuestas(0.0617)
    expect(ps.map((p) => p.ensayo?.costo_de_lista_usd ?? null)).toEqual([0.25, null])
    expect(ps[0].ensayo!.aviso).toBe('Con ensayo 3D, el plano 1 (4 s) va al modelo con el video gris de referencia, que cuesta unos US$ 0,25 más por la pieza (tarifa de lista); la cifra exacta la da la cotización del proveedor antes de pedir los clips')
  })
  it('🔴 un encargo de antes (sin el extra guardado): el aviso va sin cifra', async () => {
    const ps = await hastaLasPropuestas(undefined)
    expect(ps[0].ensayo).toMatchObject({ costo_de_lista_usd: null })
    expect(ps[0].ensayo!.aviso).not.toMatch(/US\$/)
  })
})
