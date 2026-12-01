/**
 * M14 · el director por el camino ENTERO (el arnés de S2-4: la mesa → el envío real con un brazo falso → el vigía → `recibirVideo` → el motor). US$ 0.
 * Encendido: los clips vuelven SUELTOS y se registran «por unir» (con su gasto, una vez); sin cuadros no hay director; `unir_dirigido` los une sin pagarlos de nuevo.
 * Apagado: el mismo camino de hoy (une en la primera vuelta del vigía).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { sessionIdDeVideo } from '../../video/libro'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, recibirResultado } from '../orquestador'
import { armarPedidoV, sondearVideos, type VideoDelEncargo } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { conDirector, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO } from '../video/director'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, GUION, hecho, PLANTILLA_B } from './s2-4-arnes'

const conLlave = (on: boolean, sinCotizar = false): { pl: Plantilla; sinCotizar: boolean } => {
  const base = conDirector({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), ...(on ? { director: true } : {}) } } })
  return { pl: base, sinCotizar }
}

async function hastaElBrazo(pl: Plantilla, b: ReturnType<typeof brazo>) {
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
  return { M, id, ultima }
}
const turnoDelBrazo = async (M: ReturnType<typeof crearMemoria>, id: string) => {
  const t = await M.P.almacen.turnoAbierto(id)
  return t && t.tipo === 'brazo' ? t : null
}
const videoDe = (M: ReturnType<typeof crearMemoria>, id: string) => M.encargos.get(id)!.estado_del_motor.artefactos.video?.datos as unknown as VideoDelEncargo | undefined

describe('🔴 M14 encendido, por el camino entero', () => {
  it('vuelta 1: los 3 clips vuelven y se registran SUELTOS (por unir, sin video unido) con su gasto una vez; no se une nada', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, ultima } = await hastaElBrazo(conLlave(true).pl, b)
    expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    // lo que el código manda a guardar (el puerto real del almacén), para ver el registro del paso `video` antes de que `unir_dirigido` lo reemplace
    const guardados: Array<{ tipo: string; contenido: Record<string, unknown>; autor: string }> = []
    const guardar = M.P.almacen.guardar.bind(M.P.almacen)
    M.P.almacen.guardar = async (c) => { if (c.artefacto) guardados.push(c.artefacto as never); return guardar(c) }
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    expect(b.reg.uniones).toBe(0)
    const pasos = M.encargos.get(id)!.estado_del_motor
    const suelto = guardados.find((x) => x.tipo === 'video' && x.autor === 'brazo-video')
    expect(suelto?.contenido).toMatchObject({ por_unir: true, video_url: null })
    expect((suelto?.contenido.planos as Array<{ n: number }>).map((x) => x.n)).toEqual([1, 2, 3])
    expect(M.gastos.filter((g) => g.concepto === 'video').map((g) => g.ref_id)).toEqual([1, 2, 3].map((k) => sessionIdDeVideo(`req-${k}`)))
    // sin sacador de cuadros no hay director; el motor siguió a `unir_dirigido`, que ya dejó al brazo esperando (US$ 0: nada se volvió a pedir)
    const t2 = await turnoDelBrazo(M, id)
    expect(t2?.paso).toBe(PASO_UNIR_DIRIGIDO)
    expect(b.reg.enviados).toHaveLength(3)
    expect(pasos).toBeTruthy()
  })
  it('vuelta 2: `unir_dirigido` une los 3 clips YA HECHOS (sin preguntarlos ni pagarlos de nuevo) y el video queda unido, con lo que hizo el director', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, ultima } = await hastaElBrazo(conLlave(true).pl, b)
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    const t2 = (await turnoDelBrazo(M, id))!
    const preguntadosAntes = b.reg.preguntados.length
    await sondearVideos(M.P, [{ encargo_id: id, n: t2.n, paso: PASO_UNIR_DIRIGIDO, inicio: '2026-11-30T22:00:00Z' }], new Date('2026-11-30T22:01:00Z'))
    expect(b.reg.uniones).toBe(1)
    expect(b.reg.unidos[0]).toEqual([1, 2, 3].map((k) => `https://abcd.supabase.co/storage/v1/object/public/oficina/videos/req-${k}.mp4`))
    expect(b.reg.preguntados.length).toBe(preguntadosAntes)
    expect(b.reg.enviados).toHaveLength(3)
    const v = videoDe(M, id)!
    expect(v.por_unir).toBeUndefined()
    expect(v.video_url).toMatch(/video-unido/)
    expect(v.director).toMatchObject({ rehechos: [], sin_rehacer: [] })
    expect(v.director?.legible).toMatch(/no dejó dictamen/)
    // el libro: los 3 clips, una sola vez
    expect(M.gastos.filter((g) => g.concepto === 'video')).toHaveLength(3)
  })
})

describe('🔴 M14 apagado, por el camino entero: une en la primera vuelta, como hoy', () => {
  it('el vigía une los 3 clips de una y el video queda unido sin «por unir» ni rastro del director', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, ultima } = await hastaElBrazo(conLlave(false).pl, b)
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    expect(b.reg.uniones).toBe(1)
    const v = videoDe(M, id)!
    expect(v.video_url).toMatch(/video-unido/)
    expect(v.por_unir).toBeUndefined()
    expect(v.director).toBeUndefined()
    expect((await turnoDelBrazo(M, id))?.paso).not.toBe(PASO_UNIR_DIRIGIDO)
  })
})

describe('🔴 M14 encendido, con cuadros: el director corre y su respuesta ilegible NO tumba el encargo', () => {
  async function hastaElDirector() {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, ultima } = await hastaElBrazo(conLlave(true).pl, b)
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) })
    M.P.descargar = async () => Buffer.from('mp4')
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    const t = (await M.P.almacen.turnoAbierto(id))!
    return { M, id, b, t }
  }
  it('con los cuadros sale el turno del director (agente), no el de unir', async () => {
    const { t, b } = await hastaElDirector()
    expect(t.paso).toBe(PASO_DIRIGIR_PLANOS)
    expect(b.reg.uniones).toBe(0)
  })
  it('🔴 ilegible dos veces (respuesta y su reintento): el encargo sigue, el dictamen queda «sin lectura» y se pasa a unir lo que hay', async () => {
    const { M, id, t } = await hastaElDirector()
    const r1 = await recibirResultado(M.P, id, t.n, { texto: 'no es json', workflow_execution_id: 'ex-d1', costo_usd: 0.05 })
    expect(r1.cuerpo).toMatchObject({ accion: 'esperar', reintento_de_formato: true })
    const n2 = Number((r1.cuerpo.turno as { n: number }).n)
    const r2 = await recibirResultado(M.P, id, n2, { texto: 'tampoco', workflow_execution_id: 'ex-d2', costo_usd: 0.05 })
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
    expect(M.encargos.get(id)!.estado_del_motor.artefactos.director_planos?.datos).toMatchObject({ sin_lectura: true, rehacer: [] })
    expect(r2.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
    expect((await M.P.almacen.turnoAbierto(id))?.paso).toBe(PASO_UNIR_DIRIGIDO)
  })
})

// 01-dic · CC6 🟡 (q2 y q3): ninguna prueba recorría cuadros reales → dictamen → rehacer, ni miraba que la lámina aprobada llegue al director
describe('🔴 M14 encendido, cuadros reales → director → rehacer (CC6 q2 y q3)', () => {
  const LAMINA = (n: number) => `https://bucket.test/laminas/plano-${n}.png`
  async function hastaElDirectorConLaminas(topeRehacer = 5) {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const base = conLlave(true).pl
    const pl: Plantilla = { ...base, limites: { ...base.limites, tope_encargo_usd: 50 }, pasos: base.pasos.map((p) => (p.clave === PASO_UNIR_DIRIGIDO ? { ...p, tope_usd: topeRehacer } : p)) }
    const { M, id, ultima } = await hastaElBrazo(pl, b)
    // las imágenes clave aprobadas (final) de los 3 planos, como las deja el paso `imagenes_clave`
    const enc = M.encargos.get(id)!
    enc.estado_del_motor = { ...enc.estado_del_motor, artefactos: { ...enc.estado_del_motor.artefactos, imagenes_clave: { version: 1, version_consumida: 0, datos: { fase: 'final', calidad: 'alta', planos: [1, 2, 3].map((n) => ({ n, url: LAMINA(n), prompt: `plano ${n}` })) } } } } as typeof enc.estado_del_motor
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) })
    M.P.descargar = async () => Buffer.from('mp4')
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    const t = (await M.P.almacen.turnoAbierto(id))!
    return { M, id, b, t }
  }
  it('🔴 q2 · cada clip del artefacto de cuadros lleva la lámina de SU plano, y el pedido al director la muestra como «LÁMINA APROBADA del plano N»', async () => {
    const { M, id, t } = await hastaElDirectorConLaminas()
    expect(t.paso).toBe(PASO_DIRIGIR_PLANOS)
    const cc = M.encargos.get(id)!.estado_del_motor.artefactos.cuadros_de_los_clips?.datos as { clips: Array<{ n: number; lamina: string | null }>; del_video: string }
    expect(cc.clips.map((c) => [c.n, c.lamina])).toEqual([1, 2, 3].map((n) => [n, LAMINA(n)]))
    // el pedido que el motor arma para el turno del director (la misma función que usa `orquestador.ts`)
    const paso = conLlave(true).pl.pasos.find((p) => p.clave === PASO_DIRIGIR_PLANOS)!
    const pedido = armarPedidoV(paso, M.encargos.get(id)!.estado_del_motor)!
    for (const n of [1, 2, 3]) expect(pedido.task).toContain(`LÁMINA APROBADA del plano ${n}`)
    for (const n of [1, 2, 3]) expect(pedido.images).toContain(LAMINA(n))
  })
  it('🔴 q3 · el director marca el plano 2: el dictamen queda atado a los clips que vio y `unir_dirigido` vuelve a pedir SOLO el 2 (1 y 3 entran ya hechos)', async () => {
    const { M, id, b, t } = await hastaElDirectorConLaminas()
    const cc = M.encargos.get(id)!.estado_del_motor.artefactos.cuadros_de_los_clips?.datos as { del_video: string }
    const videoSuelto = M.encargos.get(id)!.estado_del_motor.artefactos.video?.datos as unknown as VideoDelEncargo
    expect(cc.del_video).toBe(videoSuelto.request_id)
    expect(cc.del_video).not.toBe('')
    const dictamen = { por_plano: [{ plano: 1, veredicto: 'aprobado', motivo: '' }, { plano: 2, veredicto: 'rehacer', motivo: 'la mano no parte el pan; solo lo toca' }, { plano: 3, veredicto: 'aprobado', motivo: '' }], para_la_ficha: '', observaciones: '' }
    const enviadosAntes = b.reg.enviados.length
    const r = await recibirResultado(M.P, id, t.n, { texto: JSON.stringify(dictamen), workflow_execution_id: 'ex-dir', costo_usd: 0.05 })
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
    expect(M.encargos.get(id)!.estado_del_motor.artefactos.director_planos?.datos).toMatchObject({ rehacer: [2], del_video: videoSuelto.request_id })
    expect((await M.P.almacen.turnoAbierto(id))?.paso).toBe(PASO_UNIR_DIRIGIDO)
    // UN pedido nuevo al proveedor: el plano 2 (los otros dos no se vuelven a pagar)
    expect(b.reg.enviados.length - enviadosAntes).toBe(1)
    expect(b.reg.enviados.at(-1)).toMatch(/2/)
  })
})
