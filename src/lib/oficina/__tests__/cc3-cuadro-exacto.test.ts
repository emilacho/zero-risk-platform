/**
 * 22-dic · CC3 · CUADRO EXACTO, la plataforma: `limites.video.cuadro_exacto` (APAGADO) → el pedido al unidor lleva `cuadro_exacto: true`.
 * Lenovo (22-dic 00:12Z): «de noche va detrás de su propio interruptor, APAGADO, certificado, con su prueba. Emilio decide si queda siempre encendido».
 * Apagado (o sin la llave), el pedido es EXACTAMENTE el de hoy, por los tres caminos: la pieza, los borradores y el material grabado.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { crearPuertos } from '../adaptadores'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { cuadroExactoEncendido } from '../video/cuadro-exacto'
import { unirElGrabado } from '../video/motor-grabado'
import { unirClips } from '../video/motor-planos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, GUION, hecho, PLANTILLA_B } from './s2-4-arnes'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Paso } from '../tipos'
import { pasoDelBorradorDeVideo } from '../video/borradores'
import { PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, PASO_REVISAR_IMAGENES_CLAVE } from '../video/imagen-clave'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'
import type { Estado } from '../tipos'
import { VERSION_DE_LA_LISTA_DE_CORTES } from '../video/cortes'
import { cortarYComponer } from '../video/paso-grabado'

const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'

describe('el interruptor', () => {
  it('🔴 solo `true` lo enciende; sin la llave, con otra cosa o sin plantilla, apagado', () => {
    const pl = (v: unknown) => ({ limites: { video: { cuadro_exacto: v } } }) as unknown as Plantilla
    expect(cuadroExactoEncendido(pl(true))).toBe(true)
    for (const v of [false, 'true', 1, null, undefined, {}]) expect(cuadroExactoEncendido(pl(v)), String(v)).toBe(false)
    expect(cuadroExactoEncendido({ limites: {} } as unknown as Plantilla)).toBe(false)
    expect(cuadroExactoEncendido(null)).toBe(false)
    expect(cuadroExactoEncendido(PLANTILLA_B)).toBe(false)
  })
})

describe('unir los clips y el grabado: el pedido lleva `cuadro_exacto` solo encendido', () => {
  const puertos = () => {
    const pedidos: Array<Record<string, unknown>> = []
    const P = {
      video: { unir: async (p: Record<string, unknown>) => { pedidos.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } } },
      guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }),
    }
    return { P: P as never, pedidos }
  }
  const enc = { id: 'e1', client_id: 'c1' }
  const clips = [{ video_url: `${ALM}/c1.mp4`, cortar_a_s: 4 }, { video_url: `${ALM}/c2.mp4`, cortar_a_s: 3 }]
  it('🔴 los clips: encendido lleva la llave; apagado (o por omisión), el pedido de hoy', async () => {
    const x = puertos()
    await unirClips(x.P, enc, clips, '9:16', '720p', 1, 'video-unido', undefined, true)
    await unirClips(x.P, enc, clips, '9:16', '720p', 2, 'video-unido', undefined, false)
    await unirClips(x.P, enc, clips, '9:16', '720p', 3)
    const hoy = { clips: [{ url: `${ALM}/c1.mp4`, segundos: 4 }, { url: `${ALM}/c2.mp4`, segundos: 3 }], relacion: '9:16', resolucion: '720p' }
    expect(x.pedidos).toEqual([{ ...hoy, cuadro_exacto: true }, hoy, hoy])
  })
  it('🔴 si la mezcla falla, el segundo intento (sin mezcla) también va con cuadro exacto', async () => {
    const pedidos: Array<Record<string, unknown>> = []
    const respuestas = [{ ok: false as const, error: 'mezcla rota' }, { ok: true as const, bytes: Buffer.from('mp4') }]
    const P = { video: { unir: async (p: Record<string, unknown>) => { pedidos.push(p); return respuestas.shift()! } }, guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }) }
    await unirClips(P as never, enc, clips, '9:16', '720p', 1, 'video-unido', { voz: [], musica: null, efectos: [{ url: `${ALM}/hit.wav`, en_s: 1, volumen_db: -6 }] }, true)
    expect(pedidos.map((p) => [!!p.mezcla, p.cuadro_exacto])).toEqual([[true, true], [false, true]])
  })
  it('🔴 el material grabado: igual', async () => {
    const x = puertos()
    const pedido = { clips: [{ url: `${ALM}/toma.mov`, desde: 9.9, segundos: 1.2 }], encima: [], cola_s: 0 }
    await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 1, undefined, true)
    await unirElGrabado(x.P, enc, pedido, '9:16', '720p', 2)
    expect(x.pedidos).toEqual([{ clips: pedido.clips, relacion: '9:16', resolucion: '720p', cuadro_exacto: true }, { clips: pedido.clips, relacion: '9:16', resolucion: '720p' }])
  })
  it('🔴 g3 de CC6 · el material grabado: si la mezcla falla, el segundo intento (sin mezcla) también va con cuadro exacto', async () => {
    const pedidos: Array<Record<string, unknown>> = []
    const respuestas = [{ ok: false as const, error: 'mezcla rota' }, { ok: true as const, bytes: Buffer.from('mp4') }]
    const P = { video: { unir: async (p: Record<string, unknown>) => { pedidos.push(p); return respuestas.shift()! } }, guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }) }
    const pedido = { clips: [{ url: `${ALM}/toma.mov`, desde: 9.9, segundos: 1.2 }], encima: [], cola_s: 0 }
    const r = await unirElGrabado(P as never, enc, pedido, '9:16', '720p', 1, { voz: [], musica: null, efectos: [{ url: `${ALM}/hit.wav`, en_s: 1, volumen_db: -6 }] }, true)
    expect(r.ok).toBe(true)
    expect(pedidos.map((p) => [!!p.mezcla, p.cuadro_exacto])).toEqual([[true, true], [false, true]])
  })
  it('🔴 el adaptador: la llave viaja al unidor solo si viene; el cuerpo de siempre no cambia', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init?.body))); return new Response(new Uint8Array(Buffer.from('mp4')), { status: 200, headers: { 'content-type': 'video/mp4' } }) }) as unknown as typeof fetch
    const P = crearPuertos({} as never, { baseUrl: 'https://x.test', internalKey: 'k', runnerUrl: 'https://runner.test' }, f)
    const c = [{ url: `${ALM}/c1.mp4`, segundos: 3 }]
    await P.video!.unir!({ clips: c, relacion: '9:16', resolucion: '720p', cuadro_exacto: true })
    await P.video!.unir!({ clips: c, relacion: '9:16', resolucion: '720p' })
    expect(cuerpos).toEqual([{ clips: c, relacion: '9:16', corto: 720, cuadro_exacto: true }, { clips: c, relacion: '9:16', corto: 720 }])
  })
})

describe('🔴 por el camino ENTERO del encargo (la mesa → el brazo → el vigía une)', () => {
  async function unirPorElCamino(on: boolean | undefined) {
    const pl: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), ...(on === undefined ? {} : { cuadro_exacto: on }) } } }
    const b = brazo({ estados: (id) => hecho(Number(id.split('-')[1])) })
    const pedidos: Array<Record<string, unknown>> = []
    const unir = b.v.unir!.bind(b.v)
    b.v.unir = async (p) => { pedidos.push(p as unknown as Record<string, unknown>); return unir(p) }
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const { ultima } = await jugar(M, id, a, (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION }
      return { texto: `Respuesta de ${t.agente}.` }
    }, 120)
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-12-22T00:00:00Z' }], new Date('2026-12-22T00:10:00Z'))
    return pedidos
  }
  it('encendido: el unidor recibe `cuadro_exacto: true`', async () => {
    const p = await unirPorElCamino(true)
    expect(p).toHaveLength(1)
    expect(p[0].cuadro_exacto).toBe(true)
  })
  it('apagado o sin la llave: el pedido NO la trae (como hoy)', async () => {
    for (const on of [false, undefined]) {
      const p = await unirPorElCamino(on)
      expect(p).toHaveLength(1)
      expect(p[0]).not.toHaveProperty('cuadro_exacto')
    }
  })
})

describe('🔴 por el camino ENTERO de los borradores (3 propuestas, una unión por propuesta)', () => {
  // el mismo armado que s2-4-borradores.test.ts (la plantilla del orden acordado + el borrador en video)
  const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PASO_FINAL: Paso = { ...PASO_IC, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
  const PASO_APROBAR: Paso = {
    clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
    vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
  }
  const PASO_BORRADOR = pasoDelBorradorDeVideo(10)
  const conBorradores = (cx: boolean | undefined): Plantilla => {
    const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
    const rev = VIDEO_MESA.pasos.find((p) => p.clave === PASO_REVISAR_IMAGENES_CLAVE)!
    const i = sin.findIndex((p) => p.clave === 'mesa')
    const revFinal: Paso = { ...rev, condicion: { tipo: 'si_artefacto', artefacto: PASO_IMAGENES_CLAVE_FINAL, campo: 'hay_imagenes', igual: true }, entrada: [PASO_IMAGENES_CLAVE_FINAL, 'guion'] }
    return {
      ...VIDEO_MESA,
      pasos: [...sin.flatMap((p, k) => (k === i ? [p, PASO_IC, PASO_BORRADOR, PASO_APROBAR, PASO_FINAL, revFinal] : [p]))],
      limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3, ...(cx === undefined ? {} : { cuadro_exacto: cx }) } },
    }
  }
  async function borradoresPorElCamino(cx: boolean | undefined, plantillaFalla = false) {
    const b = brazo({ estados: (id) => hecho(Number(id.split('-')[1])) })
    const pedidos: Array<Record<string, unknown>> = []
    const unir = b.v.unir!.bind(b.v)
    b.v.unir = async (p) => { pedidos.push(p as unknown as Record<string, unknown>); return unir(p) }
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: conBorradores(cx) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const TRES = [PROPUESTA(1, 'El vapor', 12), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10)].join('\n')
    const { ultima } = await jugar(M, id, a, (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: tres caminos para el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [TRES, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
      return { texto: `Respuesta de ${t.agente}.` }
    }, 120)
    expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    // o5 de CC7 · la base falla justo al leer la plantilla en el vigía: el borrador no se rompe, sale como hoy
    //   (solo la PRIMERA lectura: la del interruptor; después responde, para que recibir el video, que ya la leía antes de este arreglo, siga igual)
    if (plantillaFalla) { const leer = M.P.almacen.leerPlantilla.bind(M.P.almacen); let veces = 0; M.P.almacen.leerPlantilla = async (...a: Parameters<typeof leer>) => { if (veces++ === 0) throw new Error('la base no responde'); return leer(...a) } }
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: PASO_BORRADOR.clave, inicio: '2026-12-22T00:00:00Z' }], new Date('2026-12-22T00:10:00Z'))
    return plantillaFalla ? Object.assign(pedidos, { borrador: M.encargos.get(id)!.estado_del_motor.artefactos[PASO_BORRADOR.salida_artefacto]?.datos }) : pedidos
  }
  it('encendido: los 3 borradores se piden con `cuadro_exacto: true`', async () => {
    const p = await borradoresPorElCamino(true)
    expect(p.map((x) => x.cuadro_exacto)).toEqual([true, true, true])
  })
  it('o5 · encendido pero la plantilla no se puede leer en el vigía: los 3 borradores se unen como hoy (sin la llave) y no se rompen', async () => {
    const p = await borradoresPorElCamino(true, true)
    expect(p).toHaveLength(3)
    for (const x of p) expect(x).not.toHaveProperty('cuadro_exacto')
    const b = (p as unknown as { borrador?: { propuestas?: Array<{ url?: string | null; error?: string }> } }).borrador
    expect(b?.propuestas?.map((x) => [typeof x.url, x.error ?? null])).toEqual([['string', null], ['string', null], ['string', null]])
  })
  it('apagado o sin la llave: ninguno la trae (como hoy)', async () => {
    for (const cx of [false, undefined]) {
      const p = await borradoresPorElCamino(cx)
      expect(p).toHaveLength(3)
      for (const x of p) expect(x).not.toHaveProperty('cuadro_exacto')
    }
  })
})

describe('🔴 por el paso del material grabado (`cortar_y_componer`, el que une la lista de cortes)', () => {
  // el mismo material y la misma lista que cc4-s4-cortar-y-componer.test.ts
  const GR = 'https://abcd.supabase.co/storage/v1/object/public/oficina/grabado'
  const MATERIAL = { clips: [
    { video_id: 'toma-2', nombre: 'IMG_2.MOV', url: `${GR}/toma-2.mov`, duracion_s: 112.4, tiene_audio: true },
    { video_id: 'plato', nombre: 'IMG_9.MOV', url: `${GR}/plato.mov`, duracion_s: 21, tiene_audio: true },
  ], faltantes: [] }
  const LISTA = {
    version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: 3.4, verificada: true,
    linea: [
      { orden: 1, video_id: 'toma-2', desde: 9.9, hasta: 11.1, para_que: 'el dato', dice: 'Oye, ya llegó' },
      { orden: 2, video_id: 'toma-2', desde: 30.1, hasta: 32.3, para_que: 'la promesa', dice: 'con la brisa' },
    ],
    encima: [{ video_id: 'plato', desde: 4, hasta: 5, en_s: 2.2, para_que: 'la comida cuando se nombra la brisa' }],
    gancho: { en_s: 0, texto: '¿Ya sabes?' }, cierre: { texto: 'Pide el tuyo' },
  }
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
  const enc = { id: 'e1', client_id: 'c1', estado_del_motor: { artefactos: { lista_de_cortes: { version: 1, datos: LISTA }, material_grabado: { version: 1, datos: MATERIAL } } } as unknown as Estado }
  const P = (unidos: Array<Record<string, unknown>>) => ({
    ahora: () => new Date('2026-12-22T00:00:00Z'),
    video: { unir: async (p: Record<string, unknown>) => { unidos.push(p); return { ok: true as const, bytes: MP4 } } },
    guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${GR}/${a[0].nombre}` } }),
  }) as never
  it('encendido: el unidor recibe `cuadro_exacto: true`; apagado o sin la llave, el pedido de hoy', async () => {
    const u: Array<Record<string, unknown>> = []
    for (const v of [{ cuadro_exacto: true }, { cuadro_exacto: false }, {}]) {
      const r = await cortarYComponer(P(u), enc as never, { limites: { video: v } } as never)
      expect(r.fallido).toBeUndefined()
    }
    expect(u.map((x) => x.cuadro_exacto)).toEqual([true, undefined, undefined])
    expect(u[1]).toEqual(u[2])
    expect(u[0]).toEqual({ ...u[2], cuadro_exacto: true })
  })
})
