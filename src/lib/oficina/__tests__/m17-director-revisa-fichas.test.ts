/**
 * 21-dic · SPRINT IMPLEMENTAR · M17 (CC2) · Emilio 21:38Z (literal): «el director revisa TODAS las fichas elegidas (no solo efectos)».
 * Detrás de `limites.video.director_revisa_fichas` (APAGADO salvo `true`): apagado, el pedido del director es idéntico al de hoy. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { bibliotecaDelEstudio, fichaLegiblePorId } from '../biblioteca-del-estudio'
import { parametrosDelVideo } from '../video/propuestas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar } from '../orquestador'
import { armarPedidoV, sondearVideos } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Estado, Plantilla } from '../tipos'
import { conDirector, directorRevisaLasFichas, fichasElegidasDeLaPieza, PASO_CUADROS_DE_LOS_CLIPS, PASO_DIRIGIR_PLANOS, tareaDelDirector } from '../video/director'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, GUION, hecho, PLANTILLA_B } from './s2-4-arnes'

const SECCION = '## Las fichas de la biblioteca que eligió la mesa'
const POR_QUE = 'Por qué: el producto entra como `motion_de_producto` y el arranque es un `reto_con_numero`; el corte va con `corte_de_navaja`.'

describe('fichasElegidasDeLaPieza (puro)', () => {
  it('🔴 las fichas citadas en la propuesta, enteras, en orden y sin repetir', () => {
    const r = fichasElegidasDeLaPieza(`${POR_QUE} Otra vez motion_de_producto.`, [])
    expect(r.map((f) => f.id)).toEqual(['motion_de_producto', 'reto_con_numero', 'corte_de_navaja'])
    expect(r[0].ficha).toBe(fichaLegiblePorId('motion_de_producto'))
  })
  it('🔴 menos los efectos que ya van en su sección propia', () => {
    expect(fichasElegidasDeLaPieza(POR_QUE, ['corte_de_navaja']).map((f) => f.id)).toEqual(['motion_de_producto', 'reto_con_numero'])
  })
  it('una cita que no está en la biblioteca no va (no se adivina)', () => {
    expect(fichasElegidasDeLaPieza('x', [], { citadas: () => ['inexistente', 'motion_de_producto'], fichaPorId: (id) => (id === 'motion_de_producto' ? 'FICHA' : null) })).toEqual([{ id: 'motion_de_producto', ficha: 'FICHA' }])
  })
  it('sin texto, nada', () => {
    expect(fichasElegidasDeLaPieza('', [])).toEqual([])
  })
})

describe('el interruptor', () => {
  it('🔴 solo `true` lo enciende', () => {
    expect(directorRevisaLasFichas({ limites: { video: { director_revisa_fichas: true } } } as never)).toBe(true)
    for (const v of [undefined, false, 'true', 1]) expect(directorRevisaLasFichas({ limites: { video: { director_revisa_fichas: v } } } as never)).toBe(false)
    expect(directorRevisaLasFichas({ limites: {} } as never)).toBe(false)
    expect(directorRevisaLasFichas(undefined)).toBe(false)
  })
})

describe('el pedido del director', () => {
  const base = { planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'el reloj' }] as never, clips: [], red: 'Instagram', formato: 'reel', contrato: '{}', vuelta: 0 }
  it('🔴 con fichas elegidas: la sección con cada ficha entera, para leer (Q2 · 23-dic: ya no juzga si está bien usada ni el porqué)', () => {
    const t = tareaDelDirector({ ...base, fichas_elegidas: [{ id: 'a', ficha: 'FICHA A ENTERA' }, { id: 'b', ficha: 'FICHA B ENTERA' }] }).task
    expect(t).toContain(SECCION)
    expect(t).toContain('Estas son las fichas que eligió la mesa para la pieza. La ficha describe.\n\nFICHA A ENTERA\n\nFICHA B ENTERA')
    const seccion = t.slice(t.indexOf(SECCION), t.indexOf('## Formato de tu respuesta'))
    for (const pedido of [/bien usada/i, /dijo por qué/i, /por qué/i, /ficha por ficha/i, /observaciones/i, /rehacer/i]) expect(seccion).not.toMatch(pedido)
    expect(t.indexOf(SECCION)).toBeLessThan(t.indexOf('## Formato de tu respuesta'))
  })
  it('sin fichas elegidas, idéntico al de siempre', () => {
    expect(tareaDelDirector({ ...base, fichas_elegidas: [] }).task).toBe(tareaDelDirector(base).task)
  })
})

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const conFichas = (on: boolean): Plantilla => conDirector({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, director: true, ...(on ? { director_revisa_fichas: true } : {}) } } })
const estado = (texto: string) => ({
  artefactos: {
    encargo: { version: 1, datos: { brief: { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
    guion: { version: 1, datos: { ok: true, segundos: 8, texto, planos: [1, 2].map((n) => ({ n, desde: (n - 1) * 4, hasta: n * 4, se_ve: `plano ${n}`, ...(n === 2 ? { efectos: [{ id: 'corte_de_navaja' }] } : {}) })) } },
    [PASO_CUADROS_DE_LOS_CLIPS]: { version: 1, datos: { hay_cuadros: true, del_video: 'req-v', clips: [1, 2].map((n) => ({ n, lamina: null, cuadros: [{ parte: 'medio', segundo: 2, url: `${ALMACEN}/c${n}.jpg` }] })) } },
  },
  gasto_usd: 2, pasos_ejecutados: 5, fichas: [], vueltas: {}, ultimo: -1,
}) as unknown as Estado

describe('el turno del director (cableado)', () => {
  const paso = (pl: Plantilla) => pl.pasos.find((x) => x.clave === PASO_DIRIGIR_PLANOS)!
  it('🔴 encendido: el pedido trae las fichas citadas en la propuesta aprobada, sin repetir el efecto', () => {
    const pl = conFichas(true)
    const t = armarPedidoV(paso(pl), estado(POR_QUE), undefined, pl)!.task
    expect(t).toContain(SECCION)
    expect(t).toContain(fichaLegiblePorId('motion_de_producto')!)
    expect(t).toContain(fichaLegiblePorId('reto_con_numero')!)
    const seccion = t.slice(t.indexOf(SECCION), t.indexOf('## Formato de tu respuesta'))
    expect(seccion).not.toContain(fichaLegiblePorId('corte_de_navaja')!.split('\n')[0])
    expect(t).toContain('## Los efectos que propuso la mesa')
  })
  it('🔴 apagado (o sin plantilla): el pedido es idéntico al de hoy', () => {
    const hoy = armarPedidoV(paso(conFichas(false)), estado(POR_QUE))!.task
    expect(armarPedidoV(paso(conFichas(false)), estado(POR_QUE), undefined, conFichas(false))!.task).toBe(hoy)
    expect(hoy).not.toContain(SECCION)
  })
  it('🔴 V1 · 23-dic: la biblioteca es la de ESTA plantilla (la que ve la mesa): un estilo propio citado llega con su ficha entera', () => {
    const base = conFichas(true)
    const video = { ...(base.limites.video as object), estilos: [{ clave: 'neon_de_la_casa', nombre: 'Neón de la casa', receta: 'neon night light, wet street' }] }
    const pl = { ...base, limites: { ...base.limites, video } } as Plantilla
    const propia = fichaLegiblePorId('neon_de_la_casa', bibliotecaDelEstudio([], parametrosDelVideo(pl).estilos))
    expect(propia).toBeTruthy()
    // no está en la biblioteca de siempre: sin la de la plantilla, no llegaría
    expect(fichaLegiblePorId('neon_de_la_casa')).toBeNull()
    const t = armarPedidoV(paso(pl), estado('Por qué: la noche va con `neon_de_la_casa` y abre con un `reto_con_numero`.'), undefined, pl)!.task
    const seccion = t.slice(t.indexOf(SECCION), t.indexOf('## Formato de tu respuesta'))
    expect(seccion).toContain(propia!)
    expect(seccion).toContain(fichaLegiblePorId('reto_con_numero')!)
  })
  it('encendido pero la propuesta no cita fichas: sin sección', () => {
    const pl = conFichas(true)
    expect(armarPedidoV(paso(pl), estado('Por qué: sin citas.'), undefined, pl)!.task).not.toContain(SECCION)
  })
})

// el camino REAL: la mesa integra la propuesta → el brazo → los cuadros → el motor arma el turno del director (orquestador.ts pasa la plantilla)
describe('🔴 por el camino entero (el motor arma el turno del director)', () => {
  async function turnoDelDirector(on: boolean) {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const base = conDirector({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), director: true, ...(on ? { director_revisa_fichas: true } : {}) } } })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: base })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const { ultima } = await jugar(M, id, a, (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: `${GUION}\n\n${POR_QUE}` }
      return { texto: `Respuesta de ${t.agente}.` }
    }, 120)
    M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) })
    M.P.descargar = async () => Buffer.from('mp4')
    const n = Number((ultima.cuerpo.turno as { n: number }).n)
    await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-30T21:50:00Z' }], new Date('2026-11-30T22:00:00Z'))
    // el turno que el motor entrega a n8n (la misma `armarPedido` de orquestador.ts, que pasa la plantilla)
    const r = await avanzar(M.P, id)
    return r.cuerpo.turno as unknown as { paso: string; pedido?: { task?: string } }
  }
  it('encendido: el turno del director lleva las fichas que la mesa citó', async () => {
    const t = await turnoDelDirector(true)
    expect(t.paso).toBe(PASO_DIRIGIR_PLANOS)
    expect(String(t.pedido?.task ?? '')).toContain(SECCION)
    expect(String(t.pedido?.task ?? '')).toContain(fichaLegiblePorId('motion_de_producto')!)
  })
  it('apagado: el mismo turno, sin la sección', async () => {
    const t = await turnoDelDirector(false)
    expect(t.paso).toBe(PASO_DIRIGIR_PLANOS)
    expect(String(t.pedido?.task ?? '')).toContain('## Formato de tu respuesta')
    expect(String(t.pedido?.task ?? '')).not.toContain(SECCION)
  })
})
