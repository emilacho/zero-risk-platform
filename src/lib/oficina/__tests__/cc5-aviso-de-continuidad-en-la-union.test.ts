/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · fila 4 · arreglo previo a la llave (Lenovo 05:34Z, la (a): «primero el arreglo del aviso en una PR aparte, con su prueba,
 * y después la llave, porque así pasa la vara entera») · CC5.
 * El defecto (lo vi en la prueba en seco de la fila 4): con `ultimo_cuadro_continua`, si el último cuadro del anterior no sale, el plano que continúa sale con su
 * cuadro de siempre y el aviso queda en el envío (`avisos_de_continuidad`). Pero la unión dirigida (`enviarUnirDirigido`) arma un envío NUEVO con `enviarPlanos`, y
 * ese envío no traía los avisos del anterior: el video final (que los lee del envío vigente, `envioDe`) salía sin el aviso, en silencio.
 * El arreglo: `enviarPlanos` recibe `avisosPrevios` y los guarda junto con los suyos, sin repetir; la unión dirigida le pasa los del envío anterior.
 * Prueba en seco con la plantilla viva v24 (la foto de la fila 5, ya en main) y la llave puesta EN LA PRUEBA (la migración de la llave es otra PR). US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { enviarVideo, sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo, PuertoDeVideo } from '../puertos'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { conDirector, PASO_UNIR_DIRIGIDO, type DictamenDelDirector } from '../video/director'
import { pedidosPorPlano, type PedidoDePlano } from '../video/planos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v24-2026-12-31-escalera-de-la-historia.json'), 'utf8')) as Plantilla
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>
/** la viva con la llave del último cuadro (solo en la prueba) */
const encendida = (): Plantilla => ({ ...structuredClone(VIVA), limites: { ...structuredClone(VIVA.limites), video: { ...video(VIVA), ultimo_cuadro_continua: true } } })

// ── el motor entero con la viva (la forma de la prueba de la fila 2 de CC1) + un servicio de render falso + un sacador del último cuadro falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string, continua?: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...(continua ? [`Continúa: ${continua}`] : []), ...extra]
/** la escena del ensayo 3D del plano 2 (la forma de `m16-c2-ensayo-en-la-hoja`), en UNA línea */
const ESCENA = JSON.stringify({ figuras: [{ es: 'la panadera', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } }], objetos: [{ es: 'la mesa', forma: 'caja', en: { x: 0, y: 4 }, ancho_m: 1.2, fondo_m: 0.8, alto_m: 0.75 }], camara: { desde: { x: 0, y: -2, z: 1.6 }, hasta: { x: 0, y: 0, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
/**
 * con la corrida única (encendida en la viva), los planos que continúan y caben en un clip ya van en UNA toma; toda pieza que la viva puede pedir cabe en un
 * clip (el pedido entero se valida contra lo que admite el modelo por clip). Lo que abre una toma nueva que CONTINÚA es un plano aparte: el del ensayo 3D
 * (su video de referencia es de ese plano). Aquí el 2 lleva ensayo 3D y el 3 dice «Continúa: sí»: el 3 abre su toma y es el que arranca del último cuadro del 2.
 */
const QUE_CONTINUA = [...PLANO(1, '0–4 s', 'la masa cruda sobre la tabla'), ...PLANO(2, '4–8 s', 'la panadera amasa la masa', 'no', [`Ensayo 3D: ${ESCENA}`]), ...PLANO(3, '8–12 s', 'el pan sale dorado del horno', 'sí')]
/** la misma pieza con cortes: ningún plano continúa */
const CON_CORTES = [...PLANO(1, '0–4 s', 'la masa cruda sobre la tabla'), ...PLANO(2, '4–8 s', 'la panadera amasa la masa', 'no', [`Ensayo 3D: ${ESCENA}`]), ...PLANO(3, '8–12 s', 'el pan sale dorado del horno', 'no')]
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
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

type Pedido = { clave: string; fotos: string[]; tope_usd: number; costo: number }
async function conLaViva(pl: Plantilla, p1: string[], o: { ultimoCuadro?: 'ok' | 'falla' } = {}) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { const r = await enviar(p); pedidos.push({ clave: p.pedido.clave, fotos: [...(p.pedido.fotos ?? [])], tope_usd: p.tope_usd, costo: Number((r as { costo_estimado_usd?: number }).costo_estimado_usd ?? 0) }); return r } }
  M.P.componerVideo = servicioDeRender()
  M.P.ensayo3d = { rendir: async () => ({ ok: true, id: 'e3d-1' }), render: async () => ({ ok: true, estado: 'listo', error: null, segundos_de_render: 9 }), bajar: async () => ({ ok: true, mp4: MP4 }) } as never
  const cuadros: Array<number | null> = []
  M.P.ultimoCuadro = async (_bytes, hasta_s) => { cuadros.push(hasta_s); return o.ultimoCuadro === 'falla' ? { ok: false as const, causa: 'ffmpeg no está' } : { ok: true as const, bytes: Buffer.from('jpg') } }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, CON_CORTES), PROPUESTA(3, CON_CORTES), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  // el dueño aprueba P1 con «ensayo 3D» (el botón de la aprobación): así el plano 2 sale con su ensayo y va aparte de la corrida
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', ensayo_3d: true })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  const primera = structuredClone(ultima.cuerpo)
  const enElPrimerEnvio = pedidos.length
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  return { M, id, ultima, primera, enElPrimerEnvio, integrar, pedidos, cuadros, art, b, todo: () => JSON.stringify(M.encargos.get(id)!.estado_del_motor) }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const deContinuidad = (r: Corrida) => r.pedidos.filter((p) => p.fotos.some((f) => f.includes('/continuidad/')))
const AVISO_DEL_RESPALDO = /no se pudo usar el último cuadro/

type Envio = { avisos_de_continuidad?: string[]; director?: unknown }
const envioFinal = (r: Corrida) => (r.art('pedido_video')?.envio ?? {}) as Envio
const avisoDelVideo = (r: Corrida) => String((r.art('video') as { aviso?: unknown } | undefined)?.aviso ?? '')

describe('fila 4 · el aviso de continuidad llega al video final después de la unión dirigida', () => {
  it('la plantilla de la prueba: la viva v24 con la unión dirigida y la corrida única, y la llave puesta solo aquí', () => {
    expect(VIVA.pasos.map((p) => p.clave)).toContain('unir_dirigido')
    expect(video(VIVA).corrida_unica).toBe(true)
    expect('ultimo_cuadro_continua' in video(VIVA)).toBe(false)
    expect(video(encendida()).ultimo_cuadro_continua).toBe(true)
  })
  it('🔴 si el último cuadro no sale: el envío de la unión dirigida conserva el aviso, el video final lo dice y la pieza cierra', async () => {
    const r = await conLaViva(encendida(), QUE_CONTINUA, { ultimoCuadro: 'falla' })
    expect(r.cuadros).toHaveLength(1)
    expect(deContinuidad(r)).toHaveLength(0)
    // el envío vigente es el de la unión dirigida (lleva lo que hizo el director) y trae el aviso de la primera vuelta, una sola vez
    const env = envioFinal(r)
    expect(env.director).toBeDefined()
    expect((env.avisos_de_continuidad ?? []).filter((x) => AVISO_DEL_RESPALDO.test(x))).toHaveLength(1)
    expect(avisoDelVideo(r)).toMatch(AVISO_DEL_RESPALDO)
    cerro(r)
  }, 120_000)
  it('🔴 si el último cuadro sale: ni el envío ni el video traen aviso de continuidad (el arreglo no inventa avisos)', async () => {
    const r = await conLaViva(encendida(), QUE_CONTINUA)
    expect(deContinuidad(r)).toHaveLength(1)
    expect(envioFinal(r).avisos_de_continuidad).toBeUndefined()
    expect(avisoDelVideo(r)).not.toMatch(AVISO_DEL_RESPALDO)
    cerro(r)
  }, 120_000)
  it('🔴 con la llave apagada (la viva de hoy): todo como hoy, sin avisos de continuidad', async () => {
    const r = await conLaViva(VIVA, QUE_CONTINUA, { ultimoCuadro: 'falla' })
    expect(r.cuadros).toHaveLength(0)
    expect(envioFinal(r).avisos_de_continuidad).toBeUndefined()
    expect(avisoDelVideo(r)).not.toMatch(AVISO_DEL_RESPALDO)
    cerro(r)
  }, 120_000)
})

// ── cada camino de la unión dirigida, con el estado armado a mano (los ayudantes de `m14-director-cableado.test.ts`, copiados) ──
const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const GUION = { ok: true, segundos: 12, audio: 'olas', pie_de_foto: 'pie', hashtags: ['#a'], fotos_ids: [], avisos: [], texto: 'guion', planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'Fachada al amanecer' }, { n: 2, desde: 3, hasta: 7, se_ve: 'Olla hirviendo' }, { n: 3, desde: 7, hasta: 12, se_ve: 'Cierre con el logo' }] }
const BRIEF = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const PLANOS_M14: PedidoDePlano[] = (pedidosPorPlano({ guion: GUION, brief: BRIEF, fotos: [], clave: 'enc1:F1:v1', relacion: '9:16' }) as { ok: true; pedidos: PedidoDePlano[] }).pedidos
const conElDirector = (): Plantilla => {
  const base = conDirector({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, director: true } } })
  return { ...base, pasos: base.pasos.map((p) => (p.clave === PASO_UNIR_DIRIGIDO ? { ...p, tope_usd: 5 } : p)) }
}
const SUELTOS = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_usd: 1.06, video_url: `${ALMACEN}/videos/req-${n}.mp4` }))
const PREVIO = 'el plano 3 continúa del 2: no se pudo usar el último cuadro del 2 (ffmpeg no está); salió con su cuadro de siempre'
/** el estado del motor al llegar a `unir_dirigido`: los clips sueltos, el dictamen y el envío de la primera vuelta (con o sin avisos de continuidad) */
const alUnir = (o: { avisos?: string[]; rehacer?: number[] } = {}) => {
  const rehacer = o.rehacer ?? [2]
  return {
    id: 'enc1', client_id: 'cli1', brief_id: BRIEF.id, familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief: BRIEF, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: structuredClone(GUION) },
        pedido_video: { version: 1, datos: { pedido: { formato: 'reel', segundos: 12, resolucion: '720p', relacion: '9:16', fotos: [], prompt: 'x' }, planos: structuredClone(PLANOS_M14),
          envio: { request_id: 'req-1', status: 'completed', costo_estimado_usd: 3.18, enviado_en: '2026-11-30T21:00:00Z', n: 4, planos: [], solo_clips: true, ...(o.avisos ? { avisos_de_continuidad: o.avisos } : {}) } } },
        video: { version: 1, datos: { request_id: 'req-v', status: 'completed', simulado: false, video_url: null, por_unir: true, planos: structuredClone(SUELTOS) } },
        director_planos: { version: 1, datos: { por_plano: [1, 2, 3].map((n) => ({ plano: n, veredicto: rehacer.includes(n) ? 'rehacer' : 'aprobado', motivo: rehacer.includes(n) ? 'the pot is empty; it must be boiling' : '' })), rehacer, quitar_efecto: [], sin_veredicto: [], para_la_ficha: '', observaciones: '', del_video: 'req-v' } as unknown as DictamenDelDirector },
      },
      gasto_usd: 2, pasos_ejecutados: 3, fichas: [], vueltas: {}, ultimo: -1,
    },
  }
}
function brazoM14(o: { falla_envio_en?: number } = {}) {
  let k = 0
  const video: PuertoDeVideo = {
    async cotizar() { return { ok: true, costo_estimado_usd: 1.06 } },
    async enviar() { k++; if (o.falla_envio_en === k) return { ok: false, error: 'rechazado' }; return { ok: true, request_id: `rehecho-${k}`, status: 'queued', costo_estimado_usd: 1.06, simulado: false } },
    async estado() { return { ok: true, terminal: false, status: 'in_progress' } },
    async encuadrar() { return { ok: true as const, bytes: Buffer.from('jpg') } },
    async unir() { return { ok: true as const, bytes: Buffer.from('mp4') } },
  }
  const guardados: Array<Record<string, unknown>> = []
  const P = {
    video, ahora: () => new Date('2026-11-30T22:00:00Z'),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) { return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `${ALMACEN}/${ruta}/${a.nombre}`])) } },
    almacen: { async guardar(c: Record<string, unknown>) { guardados.push(c); return { ok: true } } },
  }
  return { P, guardados }
}
type EnvioM14 = { avisos_de_continuidad?: string[]; lote_incompleto?: string; director?: { rehechos: number[]; sin_rehacer: Array<{ n: number; porque: string }> } }
const envioDeLaUnion = (g: Array<Record<string, unknown>>) => (g[0].estado_del_motor as { artefactos: { pedido_video: { datos: { envio: EnvioM14 } } } }).artefactos.pedido_video.datos.envio
const unir = async (o: { avisos?: string[]; rehacer?: number[]; falla_envio_en?: number }) => {
  const { P, guardados } = brazoM14(o)
  const pl = conElDirector()
  const r = await enviarVideo(P as never, alUnir(o) as never, pl, pl.pasos.find((x) => x.clave === PASO_UNIR_DIRIGIDO)!)
  expect(r.fallido).toBeUndefined()
  return envioDeLaUnion(guardados)
}

describe('fila 4 · cada camino de la unión dirigida conserva los avisos del envío anterior', () => {
  it('🔴 rehace el 2 con dinero: el envío nuevo trae el aviso de la primera vuelta', async () => {
    const env = await unir({ avisos: [PREVIO] })
    expect(env.director?.rehechos).toEqual([2])
    expect(env.avisos_de_continuidad).toEqual([PREVIO])
  })
  it('🔴 el proveedor rechaza rehacer el 2 (la segunda llamada, que une lo que hay): también lo trae', async () => {
    const env = await unir({ avisos: [PREVIO], falla_envio_en: 1 })
    expect(env.director?.sin_rehacer).toEqual([{ n: 2, porque: expect.stringMatching(/^no se pudo pedir de nuevo/) }])
    expect(env.avisos_de_continuidad).toEqual([PREVIO])
  })
  it('🔴 nada que rehacer: une lo que hay y lo trae', async () => {
    const env = await unir({ avisos: [PREVIO], rehacer: [] })
    expect(env.director?.rehechos).toEqual([])
    expect(env.avisos_de_continuidad).toEqual([PREVIO])
  })
  it('🔴 el lote queda incompleto (rehace el 2 y el 3, y el 3 se rechaza): el envío incompleto también lo trae', async () => {
    const env = await unir({ avisos: [PREVIO], rehacer: [2, 3], falla_envio_en: 2 })
    expect(env.lote_incompleto).toBeTruthy()
    expect(env.avisos_de_continuidad).toEqual([PREVIO])
  })
  it('🔴 dos avisos iguales en el anterior quedan en uno; sin avisos en el anterior, el envío no lleva el campo', async () => {
    expect((await unir({ avisos: [PREVIO, PREVIO] })).avisos_de_continuidad).toEqual([PREVIO])
    expect((await unir({})).avisos_de_continuidad).toBeUndefined()
  })
})
