/**
 * 30-dic · ORDEN de Emilio (C) · CC4 · el WHOOSH EN LOS CORTES como opción de estilo (S4-18 (b), 22-dic) · vara de 3 eslabones:
 *  (1) el director lo VE en su hoja, con su ficha, solo con el interruptor y los efectos encendidos;
 *  (2) la plataforma LEE lo que eligió la propuesta (o que no lo eligió);
 *  (3) cada camino: la primera unión, los efectos que van después (M6 A), la corrida (sin corte adentro), y punta a punta en seco con puertos falsos.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO, convencionDelGuion } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { ejecutarCodigoV, entradaDeLosEfectos, sondearVideos } from '../orquestador-video'
import { PASO_PONER_EFECTOS, conEfectosMirando } from '../video/efectos-mirando'
import { VIDEO_MESA_ANTES_DE_S2_3 as VIDEO_MESA_PL } from './video-mesa-antes-de-s2-3'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Estado, Plantilla } from '../tipos'
import type { PuertoDeComposicionDeVideo, Puertos } from '../puertos'
import { traducirGuion } from '../video/guion'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import { PARA_DEL_GOLPE, SONIDO_DE_LOS_CORTES, VENTANA_DEL_CORTE_S, conElGolpeEnLosCortes, golpeDeLaPieza, golpeEnLosCortesEncendido, leerGolpeDelCorte } from '../video/golpe-del-corte'
import { MAX_EFECTOS_POR_PLANO, type EfectoDelPlano } from '../video/sonido'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho, PLANTILLA_B } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
const PLANO = (n: number, t: string, se_ve: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...extra]
const CIERRE = ['## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan', '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const CORTES = (que: string) => ['## Sonido de los cortes', que]
const HOJA = (cortes: string[] = CORTES('Sí: whoosh.short'), extra2: string[] = []) =>
  [...cortes, ...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan', extra2), ...PLANO(3, '8–12 s', 'la mesa puesta'), ...CIERRE].join(SALTO)
const ON = { sonido: true, golpe_en_los_cortes: true }
const LIM = (video: Record<string, unknown>) => ({ limites: { video } }) as never

describe('el interruptor', () => {
  it('🔴 solo con `golpe_en_los_cortes: true` exacto Y los efectos encendidos (`sonido: true`)', () => {
    expect(golpeEnLosCortesEncendido(LIM(ON))).toBe(true)
    for (const v of [{}, { golpe_en_los_cortes: true }, { sonido: true }, { ...ON, golpe_en_los_cortes: 'true' }, { ...ON, golpe_en_los_cortes: 1 }, { ...ON, sonido: 'true' }]) expect(golpeEnLosCortesEncendido(LIM(v)), JSON.stringify(v)).toBe(false)
    for (const x of [null, undefined, { limites: {} }]) expect(golpeEnLosCortesEncendido(x as never)).toBe(false)
    expect(parametrosDelVideo(LIM(ON)).golpe_en_los_cortes).toBe(true)
    for (const v of [{ golpe_en_los_cortes: true }, { ...ON, golpe_en_los_cortes: 'true' }]) expect('golpe_en_los_cortes' in parametrosDelVideo(LIM(v)), JSON.stringify(v)).toBe(false)
  })
})

describe('(1) el director lo ve en su hoja, con su ficha', () => {
  it('🔴 encendido: la sección con los 2 papeles y la ficha de 5 partes (qué, para qué, cómo, resultado, quién lo ejecuta), en una pieza y en varias propuestas', () => {
    for (const propuestas of [1, 2]) {
      const t = convencionDelGuion({ ...parametrosDelVideo(LIM(ON)), propuestas })
      for (const [k, l] of SONIDO_DE_LOS_CORTES.entries()) expect(t, `${propuestas}: línea ${k}`).toContain(l)
    }
    const ficha = SONIDO_DE_LOS_CORTES.join(' ')
    for (const parte of ['Qué es:', 'Para qué:', 'Cómo:', 'Resultado:', 'Quién lo ejecuta:', 'whoosh.short', 'whoosh.long', 'opcional']) expect(ficha, parte).toContain(parte)
  })
  it('🔴 (CC7 f2) la ficha describe y no obliga: sin «siempre», «debe», «obligatorio» ni «nunca»; el director decide', () => {
    const MANDA = /(?<!\p{L})(siempre|deb[eo]\p{L}*|obligatori\p{L}*|nunca)(?!\p{L})/iu
    for (const [k, l] of SONIDO_DE_LOS_CORTES.entries()) expect(MANDA.exec(l)?.[0] ?? null, `línea ${k}`).toBeNull()
    // la guarda misma: si alguien le mete una orden, la ve
    for (const orden of ['usa siempre el golpe', 'debe llevarlo', 'Obligatorio', 'nunca lo quites', 'debes elegir']) expect(MANDA.test(orden), orden).toBe(true)
  })
  it('🔴 apagado, o con los efectos apagados: la hoja no la ofrece', () => {
    for (const propuestas of [1, 2]) for (const v of [{ sonido: true }, { golpe_en_los_cortes: true }, {}]) {
      const t = convencionDelGuion({ ...parametrosDelVideo(LIM(v)), propuestas })
      expect(t, `${propuestas} ${JSON.stringify(v)}`).not.toContain('Sonido de los cortes')
    }
    // aunque alguien arme los parámetros a mano sin los efectos, no se ofrece (el golpe necesita el kit)
    for (const propuestas of [1, 2]) expect(convencionDelGuion({ ...parametrosDelVideo(LIM({})), propuestas, golpe_en_los_cortes: true }), String(propuestas)).not.toContain('Sonido de los cortes')
  })
})

describe('(2) la plataforma lee lo que eligió la propuesta', () => {
  it('🔴 «sí» con un papel → ese papel; «no», o sin sección → nada', () => {
    expect(leerGolpeDelCorte(['Sí: whoosh.short'])).toEqual({ papel: 'whoosh.short' })
    expect(leerGolpeDelCorte(['**sí** · whoosh.long'])).toEqual({ papel: 'whoosh.long' })
    expect(leerGolpeDelCorte(['No'])).toEqual({ papel: null })
    expect(leerGolpeDelCorte([])).toEqual({ papel: null })
  })
  it('🔴 lo que no se adivina vuelve con aviso: «sí» sin papel, los dos papeles, o un papel que no es del golpe', () => {
    for (const l of [['Sí'], ['Sí: whoosh.short | whoosh.long'], ['Sí: hit'], ['Sí: whoosh.shorter']]) {
      const r = leerGolpeDelCorte(l)
      expect(r.papel, l[0]).toBeNull()
      expect(r.aviso, l[0]).toMatch(/sin golpe en los cortes/)
    }
  })
  it('🔴 la ficha copiada entre paréntesis no cuenta (nombra los dos papeles)', () => {
    expect(leerGolpeDelCorte(['Sí: whoosh.long', SONIDO_DE_LOS_CORTES[2]])).toEqual({ papel: 'whoosh.long' })
  })
  it('🔴 el guion: encendido trae `golpe_del_corte`; el aviso de lo ilegible va a sus avisos; apagado no lo lee', () => {
    expect(traducirGuion(HOJA(), { golpeEnLosCortes: true }).golpe_del_corte).toBe('whoosh.short')
    const malo = traducirGuion(HOJA(CORTES('Sí')), { golpeEnLosCortes: true })
    expect(malo.golpe_del_corte).toBeUndefined()
    expect(malo.avisos.join(' · ')).toMatch(/sonido de los cortes: la hoja dice «sí»/)
    expect(traducirGuion(HOJA(CORTES('No')), { golpeEnLosCortes: true }).golpe_del_corte).toBeUndefined()
    expect('golpe_del_corte' in traducirGuion(HOJA(), {})).toBe(false)
    // la sección no tapa el audio de la pieza
    expect(traducirGuion(HOJA(), { golpeEnLosCortes: true }).audio).toBe('ambiente de cocina, sin voz')
    // tampoco si la mesa la escribe DESPUÉS del audio (con «Sonido…» en el título, el audio la tomaría)
    const despues = traducirGuion([HOJA([]), ...CORTES('Sí: whoosh.long')].join(SALTO), { golpeEnLosCortes: true })
    expect([despues.audio, despues.golpe_del_corte]).toEqual(['ambiente de cocina, sin voz', 'whoosh.long'])
  })
  it('🔴 cada propuesta trae la suya (una sí, otra no)', () => {
    const md = ['# Propuesta 1 · El horno', 'Duración: 12 s · Red: Instagram · Objetivo: ventas', HOJA(), '# Propuesta 2 · La mesa', 'Duración: 12 s · Red: Instagram · Objetivo: ventas', HOJA(CORTES('No'))].join(SALTO)
    const r = traducirPropuestas(md, { objetivo: 2, golpeEnLosCortes: true })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.resultado.propuestas.map((p) => p.guion.golpe_del_corte ?? null)).toEqual(['whoosh.short', null])
  })
})

const P = (n: number, sonido?: EfectoDelPlano[]) => ({ n, ...(sonido ? { sonido } : {}) })
describe('(3) el golpe en cada corte (puro)', () => {
  it('🔴 en el segundo 0 del plano que ENTRA en cada corte; el primero no lleva', () => {
    const r = conElGolpeEnLosCortes([P(1), P(2), P(3)], [{ n: 1 }, { n: 2 }, { n: 3 }], 'whoosh.short')
    expect(r.planos.map((p) => p.sonido ?? [])).toEqual([[], [{ papel: 'whoosh.short', en_s: 0, para: PARA_DEL_GOLPE }], [{ papel: 'whoosh.short', en_s: 0, para: PARA_DEL_GOLPE }]])
    expect(r.avisos).toEqual([])
  })
  it('🔴 sin papel (apagado o «no»): los planos quedan como están', () => {
    for (const papel of [null, undefined, 'hit' as never]) expect(conElGolpeEnLosCortes([P(1), P(2)], [{ n: 1 }, { n: 2 }], papel).planos.map((p) => p.sonido)).toEqual([undefined, undefined])
  })
  it('🔴 (CC6 g4) un plano partido en dos clips seguidos (el animatic): entre sus dos partes no hay corte; el primero sigue sin golpe', () => {
    const a = conElGolpeEnLosCortes([P(1), P(2)], [{ n: 1 }, { n: 1 }, { n: 2 }], 'whoosh.short')
    expect(a.planos.map((p) => (p.sonido ?? []).map((e) => e.papel))).toEqual([[], ['whoosh.short']])
    const b = conElGolpeEnLosCortes([P(1), P(2), P(3)], [{ n: 1 }, { n: 2 }, { n: 2 }, { n: 3 }], 'whoosh.short')
    expect(b.planos.map((p) => (p.sonido ?? []).length)).toEqual([0, 1, 1])
    expect([a.avisos, b.avisos]).toEqual([[], []])
  })
  it('🔴 la corrida es UN clip: adentro no hay corte (clips 1 y 3 → solo el plano 3)', () => {
    const r = conElGolpeEnLosCortes([P(1), P(2), P(3)], [{ n: 1 }, { n: 3 }], 'whoosh.long')
    expect(r.planos.map((p) => (p.sonido ?? []).length)).toEqual([0, 0, 1])
  })
  it('🔴 si el plano ya trae su efecto en el corte, gana ese y se avisa; uno más tarde no lo impide', () => {
    const r = conElGolpeEnLosCortes([P(1), P(2, [{ papel: 'hit', en_s: VENTANA_DEL_CORTE_S - 0.01 }]), P(3, [{ papel: 'pop', en_s: VENTANA_DEL_CORTE_S }])], [{ n: 1 }, { n: 2 }, { n: 3 }], 'whoosh.short')
    expect(r.planos[1].sonido).toEqual([{ papel: 'hit', en_s: VENTANA_DEL_CORTE_S - 0.01 }])
    expect(r.planos[2].sonido!.map((e) => e.papel)).toEqual(['whoosh.short', 'pop'])
    expect(r.avisos).toEqual(['sonido de los cortes: el plano 2 ya trae «hit» en el corte; va ese y no el whoosh.short'])
  })
  it('🔴 un plano con el máximo de efectos no recibe otro, y se avisa', () => {
    const llenos = Array.from({ length: MAX_EFECTOS_POR_PLANO }, (_, k) => ({ papel: 'tick' as const, en_s: 1 + k }))
    const r = conElGolpeEnLosCortes([P(1), P(2, llenos)], [{ n: 1 }, { n: 2 }], 'whoosh.short')
    expect(r.planos[1].sonido).toHaveLength(MAX_EFECTOS_POR_PLANO)
    expect(r.avisos.join()).toMatch(/plano 2 ya tiene 3 efectos/)
  })
  it('🔴 un corte a un plano que no está en el guion se avisa; un plano repetido en la línea recibe un solo golpe; no toca la entrada', () => {
    const entrada = [P(1), P(2)]
    const r = conElGolpeEnLosCortes(entrada, [{ n: 1 }, { n: 2 }, { n: 1 }, { n: 2 }, { n: 9 }], 'whoosh.short')
    expect(r.planos[1].sonido).toHaveLength(1)
    expect(r.planos[0].sonido).toHaveLength(1)
    expect(r.avisos).toEqual(['sonido de los cortes: el plano 9 no está en el guion; su corte va sin golpe'])
    expect(entrada.map((p) => p.sonido)).toEqual([undefined, undefined])
  })
})

describe('(3) los efectos que van después (M6 A): la misma entrada lleva el golpe', () => {
  const estado = (golpe?: string) => ({ pasos_ejecutados: 0, artefactos: { guion: { datos: { planos: [P(1), P(2)], ...(golpe ? { golpe_del_corte: golpe } : {}) } }, pedido_video: { datos: { envio: { n: 1, planos: [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }] } } } } }) as never
  it('🔴 encendido y elegido: el plano 2 lleva el golpe; apagado o sin elegir, como hoy', () => {
    const con = entradaDeLosEfectos(estado('whoosh.short'), LIM(ON))
    expect(con.clips).toEqual([{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }])
    expect(con.planos.map((p) => (p.sonido ?? []).map((e) => e.papel))).toEqual([[], ['whoosh.short']])
    expect(entradaDeLosEfectos(estado('whoosh.short'), LIM({ sonido: true })).planos.map((p) => p.sonido)).toEqual([undefined, undefined])
    expect(entradaDeLosEfectos(estado('whoosh.short')).planos.map((p) => p.sonido)).toEqual([undefined, undefined])
    expect(entradaDeLosEfectos(estado(), LIM(ON)).planos.map((p) => p.sonido)).toEqual([undefined, undefined])
  })
  it('🔴 la pieza: el guion lo eligió, pero la plantilla lo apagó después → sin golpe; encendida → con golpe', () => {
    const g = { planos: [P(1), P(2)], golpe_del_corte: 'whoosh.long' as const }
    expect(golpeDeLaPieza(g, [{ n: 1 }, { n: 2 }], LIM(ON)).planos[1].sonido?.[0]?.papel).toBe('whoosh.long')
    for (const pl of [LIM({ sonido: true }), LIM({ golpe_en_los_cortes: true }), null]) expect(golpeDeLaPieza(g, [{ n: 1 }, { n: 2 }], pl).planos.map((p) => p.sonido)).toEqual([undefined, undefined])
    expect(golpeDeLaPieza(undefined, [{ n: 1 }, { n: 2 }], LIM(ON))).toEqual({ planos: [], avisos: [] })
  })
})

// ── punta a punta en seco: la mesa escribe la hoja, el brazo filma (falso), el vigía une con la mezcla del kit (falso) · US$ 0 ──
const PLANTILLA = (video: Record<string, unknown>): Plantilla => ({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), ...video } } })
const KIT = async () => ({ ok: true, lock: { 'whoosh.short': { offset_ms: 0, level_db: -3, min_gap_ms: 300, tomas: ['whoosh_1.wav'] }, hit: { offset_ms: 0, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav'] } }, urls: { 'whoosh_1.wav': 'https://x/kit/whoosh_1.wav', 'hit_1.wav': 'https://x/kit/hit_1.wav' }, carpeta: 'k', nuevo: false })
async function hastaElUnidor(video: Record<string, unknown>, hoja: string) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4)), { costo_usd: 1.4 }) })
  const alUnidor: Array<{ mezcla?: { efectos: Array<{ url: string; en_s: number }> } }> = []
  const unir0 = b.v.unir!.bind(b.v)
  b.v = { ...b.v, unir: async (p: never) => { alUnidor.push(p); return unir0(p) }, kitSonoro: KIT } as never
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA(video) })
  M.P.componerVideo = { async analizar() { return { ok: true, id: 'an' } }, async analisis() { return { ok: false, reintentar: false, error: 'no' } }, async rendir() { return { ok: true, id: 'r', fonts_faltantes: [] } }, async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 1 } }, async bajar() { return { ok: false, error: 'no' } } } as unknown as PuertoDeComposicionDeVideo
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.ultimoCuadro = async () => ({ ok: true as const, bytes: Buffer.from('jpg') })
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const pedidos: string[] = []
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { pedidos.push(t.task); return { texto: hoja } }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  const n = Number((ultima.cuerpo.turno as { n?: number } | undefined)?.n)
  await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + 5 * 60_000))
  return { M, id, alUnidor, pedidos }
}
const efectos = (u: Array<{ mezcla?: { efectos: Array<{ url: string; en_s: number }> } }>) => (u[0]?.mezcla?.efectos ?? []).map((e) => [e.url.split('/').at(-1), e.en_s])

describe('(3) punta a punta en seco (puertos falsos, US$ 0)', () => {
  it('🔴 encendido y la propuesta lo eligió: el unidor recibe el whoosh en cada corte (4 s y 8 s), en el segundo exacto', async () => {
    const { alUnidor, M, id, pedidos } = await hastaElUnidor(ON, HOJA())
    // (1) por el camino real: el pedido que integra la hoja le ofrece la sección al director
    expect(pedidos.some((p) => p.includes(SONIDO_DE_LOS_CORTES[0]) && p.includes(SONIDO_DE_LOS_CORTES[2])), 'la mesa recibe la sección con su ficha').toBe(true)
    expect(alUnidor).toHaveLength(1)
    expect(efectos(alUnidor)).toEqual([['whoosh_1.wav', 4], ['whoosh_1.wav', 8]])
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
  })
  it('🔴 la propuesta dijo «no»: sin golpe (y sin efectos, el unidor va sin mezcla)', async () => {
    const { alUnidor } = await hastaElUnidor(ON, HOJA(CORTES('No')))
    expect(efectos(alUnidor)).toEqual([])
  })
  it('🔴 apagado: aunque la hoja traiga la sección, la pieza va como hoy', async () => {
    const { alUnidor, pedidos } = await hastaElUnidor({ sonido: true }, HOJA())
    expect(pedidos.length).toBeGreaterThan(0)
    // (la hoja de prueba trae la sección, y el pedido de citas la devuelve; la ficha solo la pone la plataforma)
    expect(pedidos.some((p) => p.includes(SONIDO_DE_LOS_CORTES[2]) || p.includes(SONIDO_DE_LOS_CORTES[0])), 'apagado, la mesa no la recibe').toBe(false)
    expect(efectos(alUnidor)).toEqual([])
  })
  it('🔴 el efecto propio del plano en el corte gana: el plano 2 suena con su «hit» y el 3 con el whoosh', async () => {
    const { alUnidor, M, id } = await hastaElUnidor(ON, HOJA(undefined, ['Sonido: hit en 0,2 s · el pan cruje']))
    expect(efectos(alUnidor)).toEqual([['hit_1.wav', 4.2], ['whoosh_1.wav', 8]])
    // nada en silencio: el aviso de que ese corte va con su propio efecto llega a la pieza
    expect(JSON.stringify(M.encargos.get(id)!.estado_del_motor)).toContain('el plano 2 ya trae «hit» en el corte; va ese y no el whoosh.short')
  })
  it('🔴 con la corrida encendida (un solo clip para los 3 planos): no hay cortes, no hay golpe', async () => {
    const hoja = HOJA().replace('Termina en: una mano parte el pan, quieto', ['Termina en: una mano parte el pan, quieto', 'Continúa: sí'].join(SALTO)).replace('Termina en: la mesa puesta, quieto', ['Termina en: la mesa puesta, quieto', 'Continúa: sí'].join(SALTO))
    const { alUnidor } = await hastaElUnidor({ ...ON, corrida_unica: true }, hoja)
    expect(alUnidor).toHaveLength(1)
    expect(efectos(alUnidor)).toEqual([])
  })
  it('🔴 la mesa de VARIAS propuestas: cada propuesta guarda su elección (la tarjeta del dueño la trae); apagado, ninguna', async () => {
    const PROPUESTA = (k: number, nombre: string, cortes: string) => [`# Propuesta ${k} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 12 s · Red: instagram · Objetivo: que vengan', 'Por qué: el pan', HOJA(CORTES(cortes))].join(SALTO)
    const texto = [PROPUESTA(1, 'El horno', 'Sí: whoosh.long'), PROPUESTA(2, 'La mesa', 'No')].join(SALTO)
    for (const on of [true, false]) {
      const { M, id } = await hastaElUnidor({ ...(on ? ON : { sonido: true }), propuestas: 2, segundos_min: 6, segundos_max: 15 }, texto)
      const pv = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as { propuestas: Array<{ guion: { golpe_del_corte?: string } }> } | undefined
      expect(pv?.propuestas.length, String(on)).toBe(2)
      expect(pv!.propuestas.map((x) => x.guion.golpe_del_corte ?? null), String(on)).toEqual(on ? ['whoosh.long', null] : [null, null])
    }
  })
})

// ── los efectos que van al final (M6 A), por el paso real `poner_efectos` en la mesa: lee la plantilla de AHORA ──
describe('(3) por el paso `poner_efectos` (puertos falsos, US$ 0)', () => {
  const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
  const mesa = (golpe: boolean): Plantilla => { const c = conEfectosMirando(VIDEO_MESA_PL, 'creative-director-mesa'); return { ...c, limites: { ...c.limites, video: { ...(c.limites.video ?? {}), sonido: true, efectos_mirando: true, ...(golpe ? { golpe_en_los_cortes: true } : {}) } } } }
  const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
  const enc = () => ({ id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { ultimo: -1, pasos_ejecutados: 20, gasto_usd: 0, fichas: [], vueltas: {}, artefactos: {
    guion: art({ planos: [P(1), P(2), P(3)], golpe_del_corte: 'whoosh.short' }),
    pedido_video: art({ envio: { n: 1, planos: [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 4 }] } }),
    video: art({ ok: true, video_url: `${ALM}/mesa/video-final.mp4`, simulado: false, aviso: null }),
  } } as unknown as Estado })
  const correr = async (pl: Plantilla) => {
    const unidos: Array<{ mezcla?: { efectos: Array<{ url: string; en_s: number }> } }> = []
    const P0 = {
      ahora: () => new Date('2026-12-30T12:00:00Z'),
      guardarArchivos: async (c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `${ALM}/${c}/${x.nombre}`])) }),
      video: { kitSonoro: KIT, unir: async (p: never) => { unidos.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } } },
    } as unknown as Puertos
    const paso = pl.pasos.find((p) => p.clave === PASO_PONER_EFECTOS)!
    await ejecutarCodigoV(P0, enc() as never, pl, paso)
    return unidos
  }
  it('🔴 encendido: el whoosh suena en cada corte del video terminado (4 s y 8 s)', async () => {
    expect(efectos(await correr(mesa(true)))).toEqual([['whoosh_1.wav', 4], ['whoosh_1.wav', 8]])
  })
  it('🔴 el guion lo eligió pero la plantilla ya no lo tiene encendido: no suena (no hay otros efectos, no se une nada)', async () => {
    expect(await correr(mesa(false))).toEqual([])
  })
})
