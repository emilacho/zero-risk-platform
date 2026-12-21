/**
 * REVISIÓN DE CADA CLIP · el cableado por el camino ENTERO · sprint IMPLEMENTAR · CC5. Certifican CC6 y CC7.
 * Lenovo 22:30Z: **A** (una llamada por ronda, un veredicto propio por clip) + la segunda revisión SOLO de los repetidos; si sigue sin pasar → `revision_humana`
 * y la pieza llega bloqueada con su ficha (22:05Z resp. 4: sin parada nueva). Revisa la mirada; los efectos siguen con el director (resp. 1).
 * El arnés de M14 (la mesa → el brazo falso → el vigía → el motor), US$ 0: video → cuadros → **revisar_cada_clip** → director → unir_dirigido (repite lo marcado)
 * → **cuadros_de_los_repetidos** → **revisar_los_repetidos**.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, recibirResultado } from '../orquestador'
import { armarPedidoV, revisionVigente, sondearVideos, type VideoDelEncargo } from '../orquestador-video'
import { clipsRepetidos } from '../video/cada-clip'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { conDirector, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO } from '../video/director'
import {
  AGENTE_QUE_REVISA_CADA_CLIP, conRevisionDeCadaClip, dictamenConLaRevision, PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_CADA_CLIP, PASO_REVISAR_LOS_REPETIDOS,
  revisionDeCadaClipEncendida, TOPE_DE_UNA_RONDA_USD,
} from '../video/cada-clip'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, GUION, hecho, PLANTILLA_B } from './s2-4-arnes'

const LAMINA = (n: number) => `https://bucket.test/laminas/plano-${n}.png`
const conDirectorEncendido = (): Plantilla => {
  const base = conDirector({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), director: true } } })
  return { ...base, limites: { ...base.limites, tope_encargo_usd: 50 }, pasos: base.pasos.map((p) => (p.clave === PASO_UNIR_DIRIGIDO ? { ...p, tope_usd: 5 } : p)) }
}

async function hastaLaRevision(pl: Plantilla) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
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
  const enc = M.encargos.get(id)!
  enc.estado_del_motor = { ...enc.estado_del_motor, artefactos: { ...enc.estado_del_motor.artefactos, imagenes_clave: { version: 1, version_consumida: 0, datos: { fase: 'final', calidad: 'alta', planos: [1, 2, 3].map((n) => ({ n, url: LAMINA(n), prompt: `plano ${n}` })) } } } } as typeof enc.estado_del_motor
  const sacados: number[][] = []
  M.P.sacarCuadros = async (_b, planos) => { sacados.push(planos.map((p) => p.n)); return { duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) } }
  M.P.descargar = async () => Buffer.from('mp4')
  const n = Number((ultima.cuerpo.turno as { n: number }).n)
  await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
  return { M, id, b, sacados }
}
const art = (M: ReturnType<typeof crearMemoria>, id: string, k: string) => M.encargos.get(id)!.estado_del_motor.artefactos[k]?.datos as Record<string, unknown> | undefined
const turno = async (M: ReturnType<typeof crearMemoria>, id: string) => (await M.P.almacen.turnoAbierto(id))!
const responder = (M: ReturnType<typeof crearMemoria>, id: string, n: number, v: unknown, ex: string) => recibirResultado(M.P, id, n, { texto: typeof v === 'string' ? v : JSON.stringify(v), workflow_execution_id: ex, costo_usd: 0.05 })
const DIRECTOR_TODO_BIEN = { por_plano: [1, 2, 3].map((plano) => ({ plano, veredicto: plano === 3 ? 'rehacer' : 'aprobado', motivo: plano === 3 ? 'el director también quería rehacer el 3' : '' })), para_la_ficha: '', observaciones: '' }

describe('encender: la plantilla', () => {
  it('🔴 apagada no cambia nada (la de hoy no trae la llave ni los pasos)', () => {
    const pl = conDirectorEncendido()
    expect(revisionDeCadaClipEncendida(pl)).toBe(false)
    expect(pl.pasos.map((p) => p.clave)).not.toContain(PASO_REVISAR_CADA_CLIP)
  })
  it('🔴 encendida: los 3 pasos en su sitio, la mirada revisa, margen +3 y tope +2 rondas; sin director encendido no se enciende', () => {
    const base = conDirectorEncendido()
    const pl = conRevisionDeCadaClip(base)
    const claves = pl.pasos.map((p) => p.clave)
    const i = claves.indexOf('cuadros_de_los_clips')
    expect(claves.slice(i, i + 6)).toEqual(['cuadros_de_los_clips', PASO_REVISAR_CADA_CLIP, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO, PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_LOS_REPETIDOS])
    expect(pl.pasos.find((p) => p.clave === PASO_REVISAR_CADA_CLIP)?.quien).toBe(AGENTE_QUE_REVISA_CADA_CLIP)
    expect(AGENTE_QUE_REVISA_CADA_CLIP).toBe('marketing_video_optimization_specialist')
    // +3 por pasada: la de siempre + la vuelta de la mirada a la mesa (antes de `video`, máx 1) = 2 pasadas → +6 (la misma cuenta que el director)
    expect(pl.limites.margen).toBe(base.limites.margen + 6)
    expect(pl.pasos.find((p) => p.clave === PASO_REVISAR_CADA_CLIP)?.salida).toMatchObject({ esquema: 'revision_clips.v1', reintento_formato: 1 })
    expect(pl.limites.tope_encargo_usd).toBe(+(base.limites.tope_encargo_usd + 2 * TOPE_DE_UNA_RONDA_USD).toFixed(4))
    expect(revisionDeCadaClipEncendida(pl)).toBe(true)
    expect(() => conRevisionDeCadaClip(pl)).toThrow(/ya tiene/)
    expect(() => conRevisionDeCadaClip(conDirector(PLANTILLA_B))).toThrow(/no tiene al director encendido/)
    expect(() => conRevisionDeCadaClip(PLANTILLA_B)).toThrow(/no tiene al director cableado/)
  })
})

describe('🔴 el camino entero, encendido', () => {
  it('ronda 1 → el 2 se repite (con la nota de la revisión) y el «rehacer» del director se ignora; ronda 2 solo del 2 → no pasa → la pieza sigue BLOQUEADA con su ficha', async () => {
    const pl = conRevisionDeCadaClip(conDirectorEncendido())
    const { M, id, b, sacados } = await hastaLaRevision(pl)
    // la primera ronda: un turno de la mirada con los 3 clips (lámina + cuadros)
    const t1 = await turno(M, id)
    expect(t1.paso).toBe(PASO_REVISAR_CADA_CLIP)
    expect(t1.agente).toBe(AGENTE_QUE_REVISA_CADA_CLIP)
    const pedido1 = armarPedidoV(pl.pasos.find((p) => p.clave === PASO_REVISAR_CADA_CLIP)!, M.encargos.get(id)!.estado_del_motor, undefined, pl)!
    for (const n of [1, 2, 3]) expect(pedido1.images).toContain(LAMINA(n))
    expect(pedido1.esquema).toBe('revision_clips.v1')
    const r1 = await responder(M, id, t1.n, { por_clip: [{ clip: 1, veredicto: 'pasa', motivo: '' }, { clip: 2, veredicto: 'volver_a_generar', motivo: 'la mano no parte el pan' }, { clip: 3, veredicto: 'pasa', motivo: '' }] }, 'ex-r1')
    expect(r1.cuerpo).toMatchObject({ accion: 'esperar' })
    const v0 = art(M, id, 'video') as unknown as VideoDelEncargo
    expect(art(M, id, 'revision_clips')).toMatchObject({ volver_a_generar: [2], revision_humana: [], hay_repetidos: true, del_video: v0.request_id })
    // el director: sigue corriendo (los efectos son suyos), pero su «rehacer» del 3 no manda
    const t2 = await turno(M, id)
    expect(t2.paso).toBe(PASO_DIRIGIR_PLANOS)
    const enviadosAntes = b.reg.enviados.length
    const r2 = await responder(M, id, t2.n, DIRECTOR_TODO_BIEN, 'ex-dir')
    expect(r2.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
    expect(b.reg.enviados.length - enviadosAntes).toBe(1)
    expect(b.reg.enviados.at(-1)).toMatch(/2/)
    // se une; la segunda ronda saca cuadros SOLO del 2
    const t3 = await turno(M, id)
    expect(t3.paso).toBe(PASO_UNIR_DIRIGIDO)
    await sondearVideos(M.P, [{ encargo_id: id, n: t3.n, paso: PASO_UNIR_DIRIGIDO, inicio: '2026-11-30T22:00:00Z' }], new Date('2026-11-30T22:01:00Z'))
    expect(b.reg.uniones).toBe(1)
    expect((art(M, id, 'video') as unknown as VideoDelEncargo).director?.rehechos).toEqual([2])
    expect(sacados.at(-1)).toEqual([2])
    expect((art(M, id, PASO_CUADROS_DE_LOS_REPETIDOS)?.clips as Array<{ n: number }>).map((c) => c.n)).toEqual([2])
    const t4 = await turno(M, id)
    expect(t4.paso).toBe(PASO_REVISAR_LOS_REPETIDOS)
    const pedido2 = armarPedidoV(pl.pasos.find((p) => p.clave === PASO_REVISAR_LOS_REPETIDOS)!, M.encargos.get(id)!.estado_del_motor, undefined, pl)!
    expect(pedido2.task).toMatch(/SEGUNDA revisión/)
    expect(pedido2.images).toEqual(expect.arrayContaining([LAMINA(2)]))
    expect(pedido2.images).not.toContain(LAMINA(1))
    // a la segunda pide repetir otra vez: ya no se puede → revisión humana, ficha que BLOQUEA, y la pieza no se cae
    await responder(M, id, t4.n, { por_clip: [{ clip: 2, veredicto: 'volver_a_generar', motivo: 'sigue sin partirse' }] }, 'ex-r2')
    expect(art(M, id, 'revision_de_los_repetidos')).toMatchObject({ volver_a_generar: [], revision_humana: [2], hay_repetidos: false })
    const enc = M.encargos.get(id)!
    expect(enc.estado).not.toBe('fallido')
    const ficha = enc.estado_del_motor.fichas.find((f) => f.donde === 'revision_de_clips')
    expect(ficha).toMatchObject({ gravedad: 'bloquea' })
    expect(ficha?.que).toContain('el clip 2 necesita revisión humana')
    expect(b.reg.enviados.length - enviadosAntes).toBe(1)
  })

  it('🔴 sin cuadros del clip repetido: no hay segunda ronda, pero queda un aviso (nunca en silencio)', async () => {
    const pl = conRevisionDeCadaClip(conDirectorEncendido())
    const { M, id } = await hastaLaRevision(pl)
    const t1 = await turno(M, id)
    await responder(M, id, t1.n, { por_clip: [{ clip: 1, veredicto: 'pasa', motivo: '' }, { clip: 2, veredicto: 'volver_a_generar', motivo: 'la mano no parte el pan' }, { clip: 3, veredicto: 'pasa', motivo: '' }] }, 'ex-r1')
    const t2 = await turno(M, id)
    await responder(M, id, t2.n, DIRECTOR_TODO_BIEN, 'ex-dir')
    M.P.sacarCuadros = async () => ({ duracion_s: 4, cuadros: [] })
    const t3 = await turno(M, id)
    await sondearVideos(M.P, [{ encargo_id: id, n: t3.n, paso: PASO_UNIR_DIRIGIDO, inicio: '2026-11-30T22:00:00Z' }], new Date('2026-11-30T22:01:00Z'))
    expect(art(M, id, PASO_CUADROS_DE_LOS_REPETIDOS)).toMatchObject({ hay_cuadros: false })
    expect(art(M, id, 'revision_de_los_repetidos')).toBeUndefined()
    const f = M.encargos.get(id)!.estado_del_motor.fichas.find((x) => x.donde === 'revision_de_clips')
    expect(f).toMatchObject({ gravedad: 'sugerencia' })
    expect(f?.que).toContain('no se pudo revisar otra vez el clip 2')
  })

  it('ronda 1 todo «pasa»: nada se repite, no hay segunda ronda ni ficha', async () => {
    const pl = conRevisionDeCadaClip(conDirectorEncendido())
    const { M, id, b } = await hastaLaRevision(pl)
    const t1 = await turno(M, id)
    await responder(M, id, t1.n, { por_clip: [1, 2, 3].map((clip) => ({ clip, veredicto: 'pasa', motivo: '' })) }, 'ex-r1')
    const enviadosAntes = b.reg.enviados.length
    const t2 = await turno(M, id)
    await responder(M, id, t2.n, DIRECTOR_TODO_BIEN, 'ex-dir')
    expect(b.reg.enviados.length - enviadosAntes).toBe(0)
    const t3 = await turno(M, id)
    await sondearVideos(M.P, [{ encargo_id: id, n: t3.n, paso: PASO_UNIR_DIRIGIDO, inicio: '2026-11-30T22:00:00Z' }], new Date('2026-11-30T22:01:00Z'))
    expect(art(M, id, PASO_CUADROS_DE_LOS_REPETIDOS)).toBeUndefined()
    expect(art(M, id, 'revision_de_los_repetidos')).toBeUndefined()
    expect(M.encargos.get(id)!.estado_del_motor.fichas.some((f) => f.donde === 'revision_de_clips')).toBe(false)
  })

  it('🔴 la revisión ilegible dos veces: no tumba el encargo; cada clip queda para una persona (bloquea) y nada se repite', async () => {
    const pl = conRevisionDeCadaClip(conDirectorEncendido())
    const { M, id } = await hastaLaRevision(pl)
    const t1 = await turno(M, id)
    const r1 = await responder(M, id, t1.n, 'no es json', 'ex-r1')
    expect(r1.cuerpo).toMatchObject({ reintento_de_formato: true })
    await responder(M, id, Number((r1.cuerpo.turno as { n: number }).n), 'tampoco', 'ex-r1b')
    const enc = M.encargos.get(id)!
    expect(enc.estado).not.toBe('fallido')
    expect(art(M, id, 'revision_clips')).toMatchObject({ volver_a_generar: [], revision_humana: [1, 2, 3], hay_repetidos: false })
    expect(enc.estado_del_motor.fichas.filter((f) => f.donde === 'revision_de_clips' && f.gravedad === 'bloquea')).toHaveLength(3)
    expect((await turno(M, id)).paso).toBe(PASO_DIRIGIR_PLANOS)
  })
})

describe('revisionVigente: solo la de ESTOS clips sueltos', () => {
  const est = (del_video: string) => ({ artefactos: { video: { datos: { request_id: 'req-v' } }, revision_clips: { datos: { del_video, por_clip: [], volver_a_generar: [2] } } } }) as never
  it('🔴 una revisión de otro video (vieja) no vale: no repite nada', () => {
    expect(revisionVigente(est('req-v'))).toMatchObject({ volver_a_generar: [2] })
    expect(revisionVigente(est('req-viejo'))).toBeNull()
  })
})

describe('dictamenConLaRevision (puro)', () => {
  const D = { por_plano: [{ plano: 1, veredicto: 'rehacer' as const, motivo: 'del director', efectos: [] }, { plano: 2, veredicto: 'aprobado' as const, motivo: '' }], rehacer: [1], quitar_efecto: [{ plano: 2, id: 'x', motivo: 'm' }], sin_veredicto: [], para_la_ficha: 'f', observaciones: 'o' }
  it('🔴 manda la revisión (con su motivo), los efectos del director se quedan; sin revisión no se repite nada', () => {
    const d = dictamenConLaRevision(D, { por_clip: [{ clip: 2, veredicto: 'volver_a_generar', intento: 0, motivo: 'corrige X' }, { clip: 3, veredicto: 'volver_a_generar', intento: 0, motivo: 'corrige Y' }], volver_a_generar: [2, 3] })
    expect(d.rehacer).toEqual([2, 3])
    expect(d.por_plano.map((x) => [x.plano, x.veredicto, x.motivo])).toEqual([[1, 'aprobado', 'del director'], [2, 'rehacer', 'corrige X'], [3, 'rehacer', 'corrige Y']])
    expect(d.quitar_efecto).toEqual(D.quitar_efecto)
    expect(dictamenConLaRevision(D, null).rehacer).toEqual([])
    expect(dictamenConLaRevision(null, null)).toMatchObject({ rehacer: [], por_plano: [] })
  })
})

// 🟡 CC7 22-dic 23:14Z (c18, defensa) · los clips repetidos salen solo de números enteros: nada raro entra a la segunda ronda
describe('clips repetidos', () => {
  it('🔴 solo enteros; sin director o sin lista, ninguno', () => {
    expect(clipsRepetidos({ director: { rehechos: [2, 2.5, '3', null, 4, NaN] } })).toEqual([2, 4])
    expect(clipsRepetidos({ director: { rehechos: 'todos' } })).toEqual([])
    expect(clipsRepetidos({})).toEqual([])
    expect(clipsRepetidos(undefined)).toEqual([])
  })
})
