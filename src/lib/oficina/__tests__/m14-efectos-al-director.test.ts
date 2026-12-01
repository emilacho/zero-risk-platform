/**
 * 01-dic · M14 · los efectos llegan al director · OPCIÓN A (LENOVO 08:33Z, al pie del GO M1-M8-M10) · CC1.
 * El director recibe los efectos que pidió la mesa en cada plano, con su ficha entera, y los frenos EXACTOS que no necesitan los hechos del cliente.
 * Lo que necesitaría leer los hechos (la cifra en el material, los datos de la cuenta) va «sin verificar», nunca aprobado a ciegas. US$ 0: puro, sin red.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, procesarValorV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { conDirector, efectosDeLosPlanos, efectosQueQuedan, PASO_CUADROS_DE_LOS_CLIPS, PASO_DIRIGIR_PLANOS, SIN_VERIFICAR } from '../video/director'
import { fichaLegiblePorId } from '../biblioteca-del-estudio'
import type { Estado, Plantilla } from '../tipos'

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const pl: Plantilla = conDirector({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, director: true } } })
const paso = pl.pasos.find((x) => x.clave === PASO_DIRIGIR_PLANOS)!
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }

type Ef = { id: string; dato?: string }
const estado = (efectos: Record<number, Ef[]>) => ({
  artefactos: {
    encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
    guion: { version: 1, datos: { ok: true, segundos: 12, texto: 'guion', planos: [1, 2, 3].map((n) => ({ n, desde: (n - 1) * 4, hasta: n * 4, se_ve: `plano ${n}`, ...(efectos[n] ? { efectos: efectos[n] } : {}) })) } },
    [PASO_CUADROS_DE_LOS_CLIPS]: { version: 1, datos: { hay_cuadros: true, del_video: 'req-v', clips: [1, 2, 3].map((n) => ({ n, lamina: null, cuadros: [{ parte: 'medio', segundo: 2, url: `${ALMACEN}/c${n}.jpg` }] })) } },
  },
  gasto_usd: 2, pasos_ejecutados: 5, fichas: [], vueltas: {}, ultimo: -1,
}) as unknown as Estado

describe('efectosDeLosPlanos (opción A, puro)', () => {
  it('🔴 cada efecto con su ficha ENTERA de la biblioteca, en el orden de los planos', () => {
    const r = efectosDeLosPlanos([{ n: 2, efectos: [{ id: 'corte_de_navaja' }] }, { n: 1, efectos: [{ id: 'palabra_a_lapiz' }, { id: 'portada_de_diario' }] }])
    expect(r.propuestos.map((e) => [e.plano, e.id])).toEqual([[1, 'palabra_a_lapiz'], [1, 'portada_de_diario'], [2, 'corte_de_navaja']])
    expect(r.propuestos[0].ficha_de_uso).toBe(fichaLegiblePorId('palabra_a_lapiz'))
    expect(r.propuestos[0].ficha_de_uso.length).toBeGreaterThan(40)
    expect(r.fichas).toEqual([])
  })
  it('🔴 frena lo que no necesita hechos: fuera del catálogo, espera a M12, y la cifra del material que el plano no trae', () => {
    const r = efectosDeLosPlanos([{ n: 1, efectos: [{ id: 'inventado' }, { id: 'reloj' }, { id: 'billete' }] }])
    expect(r.fichas.map((f) => [f.id, f.regla])).toEqual([['inventado', 'no_se_puede'], ['reloj', 'no_se_puede'], ['billete', 'dato_no_real']])
    expect(r.fichas[2].motivo).toMatch(/no trae el dato/)
  })
  it('🔴 la cifra del material que el plano SÍ trae no se frena: va al director SIN VERIFICAR (nadie leyó los hechos)', () => {
    const r = efectosDeLosPlanos([{ n: 1, efectos: [{ id: 'billete', dato: '35 años en el malecón' }, { id: 'teclas_que_predicen', dato: 'ceviche, encebollado, bolón' }] }])
    expect(r.fichas).toEqual([])
    for (const e of r.propuestos) expect(e.ficha_de_uso).toContain(SIN_VERIFICAR)
    expect(r.propuestos[0].ficha_de_uso).toContain('«35 años en el malecón» (del material del cliente)')
    expect(SIN_VERIFICAR).toMatch(/no lo apruebes sin la cifra a la vista/)
  })
  it('🔴 un dato de la cuenta del cliente tampoco se frena ni se da por bueno: va SIN VERIFICAR, traiga o no el dato escrito', () => {
    const r = efectosDeLosPlanos([{ n: 1, efectos: [{ id: 'muro_de_publicaciones' }] }, { n: 2, efectos: [{ id: 'muro_de_publicaciones', dato: '120 días' }] }])
    expect(r.fichas).toEqual([])
    expect(r.propuestos[0].ficha_de_uso).toContain('(de la cuenta del cliente)')
    expect(r.propuestos[0].ficha_de_uso).toContain(SIN_VERIFICAR)
    expect(r.propuestos[1].ficha_de_uso).toContain('«120 días» (de la cuenta del cliente)')
  })
  it('🔴 el mismo efecto en dos planos: el freno de uno no se pega al otro (CC6 e7)', () => {
    const r = efectosDeLosPlanos([{ n: 2, efectos: [{ id: 'billete' }] }, { n: 5, efectos: [{ id: 'billete', dato: '35 años' }] }])
    expect(r.fichas.map((f) => [f.plano, f.id, f.regla])).toEqual([[2, 'billete', 'dato_no_real']])
    const d = { por_plano: [], rehacer: [], quitar_efecto: [], sin_veredicto: [], para_la_ficha: '', observaciones: '' }
    const q = efectosQueQuedan(r.propuestos, r.fichas, d)
    expect(q.quedan.map((e) => [e.plano, e.id])).toEqual([[5, 'billete']])
    expect(q.quedan[0].ficha_de_uso).toContain(SIN_VERIFICAR)
    expect(q.quitados.map((e) => [e.plano, e.id, e.por])).toEqual([[2, 'billete', 'codigo']])
  })
  it('un efecto sin dato o con dato de la propia pieza no lleva «sin verificar»', () => {
    const r = efectosDeLosPlanos([{ n: 1, efectos: [{ id: 'corte_de_navaja' }, { id: 'indice', dato: 'los tres pasos' }] }])
    expect(r.fichas).toEqual([])
    for (const e of r.propuestos) expect(e.ficha_de_uso).not.toContain('SIN VERIFICAR')
    expect(r.propuestos[1].ficha_de_uso).toContain('Dato que muestra: «los tres pasos».')
  })
  it('un efecto fuera de la biblioteca no se queda sin texto', () => {
    const r = efectosDeLosPlanos([{ n: 1, efectos: [{ id: 'corte_de_navaja' }] }], () => null)
    expect(r.propuestos[0].ficha_de_uso).toMatch(/^«Corte de navaja»: /)
  })
  it('sin efectos, nada', () => {
    expect(efectosDeLosPlanos([{ n: 1 }, { n: 2, efectos: [] }])).toEqual({ propuestos: [], fichas: [] })
  })
})

describe('el turno del director con efectos (cableado)', () => {
  const e = estado({ 1: [{ id: 'corte_de_navaja' }, { id: 'reloj' }], 3: [{ id: 'billete', dato: '35 años' }] })
  it('🔴 el pedido muestra los efectos con su ficha; el que frenó el código va marcado y el de cifra va SIN VERIFICAR', () => {
    const t = armarPedidoV(paso, e)!
    expect(t.task).toContain('## Los efectos que propuso la mesa')
    expect(t.task).toContain(fichaLegiblePorId('corte_de_navaja')!.split('\n')[0])
    expect(t.task).toMatch(/Plano 1 · efecto «reloj»: YA QUITADO \(.*\(M12\)\)\. No lo juzgues\./)
    expect(t.task).not.toMatch(/efecto «corte_de_navaja»: YA QUITADO/)
    expect(t.task).toContain(SIN_VERIFICAR)
  })
  it('sin efectos en el guion, el pedido es el de siempre', () => {
    expect(armarPedidoV(paso, estado({}))!.task).not.toContain('## Los efectos que propuso la mesa')
  })
  it('🔴 se leen los juicios del director sobre los efectos que se le pidió juzgar, y quedan los que no quitó', () => {
    const v = { por_plano: [
      { plano: 1, veredicto: 'aprobado', efectos: [{ id: 'corte_de_navaja', veredicto: 'bien', motivo: '' }, { id: 'reloj', veredicto: 'bien', motivo: '' }] },
      { plano: 2, veredicto: 'aprobado' },
      { plano: 3, veredicto: 'aprobado', efectos: [{ id: 'billete', veredicto: 'quitar', motivo: 'la cifra no se ve en el material' }] },
    ] }
    const a = procesarValorV(paso, v, e, pl)!.res.artefacto as unknown as { quitar_efecto: unknown[]; por_plano: Array<{ efectos?: unknown[] }>; efectos: { quedan: Array<{ id: string }>; quitados: Array<{ id: string; por: string }> } }
    expect(a.quitar_efecto).toEqual([{ plano: 3, id: 'billete', motivo: 'la cifra no se ve en el material' }])
    // el «bien» sobre `reloj` se ignora: lo frenó el código y no se le pidió juzgarlo
    expect(a.por_plano[0].efectos).toEqual([{ id: 'corte_de_navaja', veredicto: 'bien', motivo: '' }])
    expect(a.efectos.quedan.map((x) => x.id)).toEqual(['corte_de_navaja'])
    expect(a.efectos.quitados.map((x) => [x.id, x.por])).toEqual([['reloj', 'codigo'], ['billete', 'director']])
  })
  it('sin efectos, el artefacto no trae la parte de efectos', () => {
    const a = procesarValorV(paso, { por_plano: [{ plano: 1, veredicto: 'aprobado' }] }, estado({}), pl)!.res.artefacto
    expect(a).not.toHaveProperty('efectos')
  })
})
