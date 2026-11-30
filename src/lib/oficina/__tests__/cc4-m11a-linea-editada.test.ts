/**
 * 29-nov · Sprint 3 · M11a (CC4) · LA LÍNEA EDITADA: rearmar es gratis solo si usa los clips ya pagados, sin alargarlos ni agregar planos.
 * Todo lo que el dueño corrige (orden, cortes, textos, cierre) se revisa contra la línea que guardó la composición. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { siguientePaso } from '../motor'
import { ARTEFACTO_REARMADO, estadoInicial, type Estado, type Plantilla } from '../tipos'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { empezarRearmado, lineaDeLaPieza, pasoDeComposicion, type ContextoDeComposicion, type LineaDeLaPieza, type VideoUnido } from '../video/motor-composicion'
import { revisarLineaEditada, SEGUNDOS_MINIMOS_DEL_CLIP } from '../video/linea-editada'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'

const U = (n: number) => `https://almacen.test/videos/req-${n}.mp4`
const ORIGINAL: LineaDeLaPieza = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [1, 2, 3].map((n) => ({ n, url: U(n), cortar_a_s: 4 })),
  textos: [{ desde: 0, hasta: 4, texto: 'Pan del día' }],
  cierre: { titular: 'Reserva hoy', desde: 9.5 },
  subtitulos: [{ desde: 0, hasta: 1, palabras: [{ texto: 'Hola', desde: 0, hasta: 1 }] }],
}
const igual = () => structuredClone(ORIGINAL)

describe('M11a · la línea sin cambios pasa tal cual', () => {
  it('la misma línea: ok, 12 s, los clips no cambian y los subtítulos se conservan', () => {
    const r = revisarLineaEditada(ORIGINAL, igual())
    expect(r).toEqual({ ok: true, linea: ORIGINAL, segundos: 12, cambian_los_clips: false, avisos: [] })
  })
  it('la dirección puede no venir: se toma la del clip pagado', () => {
    const e = igual(); e.clips = e.clips.map(({ n, cortar_a_s }) => ({ n, cortar_a_s }) as never)
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && r.linea.clips.map((c) => c.url)).toEqual([U(1), U(2), U(3)])
  })
})

describe('M11a · reordenar, acortar y quitar: sí, y los subtítulos se vuelven a sacar', () => {
  it('reordenado (3,1,2): ok, cambian los clips, subtítulos fuera con su aviso', () => {
    const e = igual(); e.clips = [e.clips[2], e.clips[0], e.clips[1]]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.linea.clips.map((c) => c.n)).toEqual([3, 1, 2])
    expect(r.cambian_los_clips).toBe(true)
    expect(r.linea.subtitulos).toBeNull()
    expect(r.avisos).toEqual([expect.stringMatching(/subtítulos se vuelven a sacar/)])
  })
  it('acortado el plano 2 a 2.5 s y quitado el 3: 6.5 s', () => {
    const e = igual(); e.clips = [e.clips[0], { ...e.clips[1], cortar_a_s: 2.5 }]; e.cierre = { titular: 'Reserva hoy', desde: 5 }
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && [r.segundos, r.cambian_los_clips]).toEqual([6.5, true])
  })
  it('solo cambian los textos: los clips no cambian y los subtítulos se quedan', () => {
    const e = igual(); e.textos = [{ desde: 1, hasta: 3, texto: '  Pan recién horneado  ' }]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && [r.cambian_los_clips, r.linea.subtitulos, r.linea.textos]).toEqual([false, ORIGINAL.subtitulos, [{ desde: 1, hasta: 3, texto: 'Pan recién horneado' }]])
  })
  it('sin cierre (null): se compone sin cierre', () => {
    const e = igual(); e.cierre = null
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok && r.linea.cierre).toBeNull()
  })
  it('el cierre conserva lo de la marca que no se editó (solo cambian titular y segundo)', () => {
    const o = { ...ORIGINAL, cierre: { titular: 'Reserva hoy', desde: 9.5, cuerpo: 'Abierto todo el día' } as LineaDeLaPieza['cierre'] }
    const r = revisarLineaEditada(o, { ...structuredClone(o), cierre: { titular: 'Ven ya', desde: 10 } })
    expect(r.ok && r.linea.cierre).toEqual({ titular: 'Ven ya', desde: 10, cuerpo: 'Abierto todo el día' })
  })
})

describe('M11a · lo que costaría plata o rompe la pieza: no, con todas las razones', () => {
  it('🔴 un plano que no se filmó (n: 4): no', () => {
    const e = igual(); e.clips.push({ n: 4, url: U(4), cortar_a_s: 3 })
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r).toEqual({ ok: false, errores: [expect.stringMatching(/clip 4 no es uno de los ya filmados/)] })
  })
  it('🔴 alargar un clip más allá de lo pagado: no (filmar de nuevo)', () => {
    const e = igual(); e.clips[0].cortar_a_s = 4.5
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/plano 1 pide 4.5 s y su clip pagado da 4 s/)])
  })
  it('🔴 el mismo clip dos veces: no', () => {
    const e = igual(); e.clips = [e.clips[0], e.clips[0]]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores.some((x) => /plano 1 aparece dos veces/.test(x))).toBe(true)
  })
  it('🔴 otra dirección para un clip pagado: no (no se une un archivo ajeno)', () => {
    const e = igual(); e.clips[1].url = 'https://otro.test/x.mp4'
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/plano 2 no trae la dirección de su clip pagado/)])
  })
  it('🔴 un clip pagado sin dirección guardada: no se puede rearmar', () => {
    const o = { ...ORIGINAL, clips: [{ n: 1, url: null, cortar_a_s: 4 }] }
    const r = revisarLineaEditada(o, { ...structuredClone(o), textos: [], cierre: null })
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/no tiene guardada la dirección/)])
  })
  it(`🔴 un clip de menos de ${SEGUNDOS_MINIMOS_DEL_CLIP} s, o sin segundos: no`, () => {
    const e = igual(); e.clips[0].cortar_a_s = 0.5; (e.clips[1] as { cortar_a_s: unknown }).cortar_a_s = 'tres'
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores.length).toBe(2)
  })
  it('🔴 sin clips, o con algo que no es una línea: no', () => {
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), clips: [] }).ok).toBe(false)
    expect(revisarLineaEditada(ORIGINAL, null)).toEqual({ ok: false, errores: [expect.stringMatching(/al menos un clip/)] })
  })
  it('🔴 un texto que pasa del final, vacío o al revés: no, y las tres razones juntas', () => {
    const e = igual(); e.textos = [{ desde: 10, hasta: 13, texto: 'Tarde' }, { desde: 0, hasta: 2, texto: '   ' }, { desde: 3, hasta: 2, texto: 'Al revés' }]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/«Tarde».*termina en 13 s y la pieza dura 12 s/), expect.stringMatching(/texto 2 está vacío/), expect.stringMatching(/«Al revés».*no tiene un tramo válido/)])
  })
  it('🔴 un texto que calzaba en 12 s y deja de calzar al quitar un clip: no', () => {
    const e = igual(); e.clips = [e.clips[0], e.clips[1]]; e.textos = [{ desde: 7, hasta: 9, texto: 'Fin' }]; e.cierre = null
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/termina en 9 s y la pieza dura 8 s/)])
  })
  it('🔴 el cierre en el final o después, o sin titular: no', () => {
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), cierre: { titular: 'Reserva hoy', desde: 12 } }).ok).toBe(false)
    expect(revisarLineaEditada(ORIGINAL, { ...igual(), cierre: { titular: ' ', desde: 9 } }).ok).toBe(false)
  })
})

// ── el rearmado por el motor de la composición: se dibuja lo del dueño, no lo del guion
const DISENO = disenoDeAnuncio({ colors: { primary: '#1a0828', accent: '#51d4b4' }, fonts: { family: 'Inter' } }, 'semilla')
function servicioFalso() {
  const reg = { analizar: 0, rendir: [] as PedidoDeVideoCompuesto[] }
  const S: PuertoDeComposicionDeVideo = {
    async analizar() { reg.analizar++; return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'en_fila', error: null, resultado: null } },
    async rendir(p) { reg.rendir.push(p.pedido); return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 3 } },
    async bajar() { return { ok: true, mp4: Buffer.from('mp4') } },
  }
  return { S, reg }
}
const ctx = (planosDelGuion: ContextoDeComposicion['planos'] = [{ n: 1, texto_en_pantalla: 'TEXTO DEL GUION', rol: 'gancho' }]): ContextoDeComposicion => ({
  planos: planosDelGuion, relacion: '9:16', resolucion: '720p', subtitulos: 'conversacion', idioma: 'es',
  async marca() { return { logo: null, firma: '@marca', diseno: DISENO, avisos: [] } },
})
const unido = (url: string): VideoUnido => ({ ok: true, status: 'completed', video_url: url, url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: null, planos: ORIGINAL.clips.map((c) => ({ n: c.n, request_id: `req-${c.n}`, costo_usd: 0, video_url: c.url! })) })
const P = (S: PuertoDeComposicionDeVideo) => ({ componerVideo: S, async guardarArchivos(_c: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: 'https://almacen.test/compuesto.mp4' } } } })
const AHORA = new Date('2026-11-29T16:00:00Z')

describe('M11a · el rearmado por el motor de la composición', () => {
  it('🔴 se dibujan los textos y el cierre del dueño, NUNCA los del guion; y la línea nueva lo guarda', async () => {
    const e = igual(); e.clips = [e.clips[2], e.clips[0]]; e.textos = [{ desde: 1, hasta: 3, texto: 'Recién horneado' }]; e.cierre = { titular: 'Ven hoy', desde: 6 }
    const r = revisarLineaEditada(ORIGINAL, e)
    if (!r.ok) throw new Error(r.errores.join('; '))
    const { S, reg } = servicioFalso()
    const c = empezarRearmado(unido('https://almacen.test/rearmado.mp4'), r.linea, false, AHORA)
    const p1 = await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, c, ctx(), AHORA)
    if (!('sigue' in p1)) throw new Error('debía pedir el render')
    expect(reg.rendir[0]).toMatchObject({ segundos: 8, textos: [{ desde: 1, hasta: 3, texto: 'Recién horneado' }], cierre: { titular: 'Ven hoy', desde: 6 } })
    expect(JSON.stringify(reg.rendir[0])).not.toContain('TEXTO DEL GUION')
    const p2 = await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, p1.sigue, ctx(), AHORA)
    if (!('fin' in p2) || !p2.fin.compuesto?.compuesto) throw new Error('debía terminar compuesto')
    expect(p2.fin.compuesto.linea).toMatchObject({ clips: [{ n: 3, cortar_a_s: 4 }, { n: 1, cortar_a_s: 4 }], textos: r.linea.textos, cierre: r.linea.cierre })
  })
  it('🔴 sin cambiar los clips: se dibujan los subtítulos que ya había y NO se vuelve a transcribir', async () => {
    const r = revisarLineaEditada(ORIGINAL, { ...igual(), textos: [] })
    if (!r.ok) throw new Error('debía pasar')
    const { S, reg } = servicioFalso()
    await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, empezarRearmado(unido('https://almacen.test/r.mp4'), r.linea, true, AHORA), ctx(), AHORA)
    expect(reg.analizar).toBe(0)
    expect(reg.rendir[0].subtitulos).toEqual(ORIGINAL.subtitulos)
    expect(reg.rendir[0].textos).toEqual([])
  })
  it('🔴 con los clips cambiados y la pieza con subtítulos: se vuelven a sacar de la voz (se pide la transcripción, no el render)', async () => {
    const e = igual(); e.clips = [e.clips[1], e.clips[0], e.clips[2]]
    const r = revisarLineaEditada(ORIGINAL, e)
    if (!r.ok) throw new Error('debía pasar')
    const { S, reg } = servicioFalso()
    const p = await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, empezarRearmado(unido('https://almacen.test/r.mp4'), r.linea, true, AHORA), ctx(), AHORA)
    expect(reg.analizar).toBe(1)
    expect(reg.rendir).toHaveLength(0)
    expect('sigue' in p && p.sigue.fase).toBe('analizando')
  })
  it('sin cierre (el dueño lo quitó): el pedido va sin cierre aunque la marca exista', async () => {
    const r = revisarLineaEditada(ORIGINAL, { ...igual(), cierre: null })
    if (!r.ok) throw new Error('debía pasar')
    const { S, reg } = servicioFalso()
    await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, empezarRearmado(unido('https://almacen.test/r.mp4'), r.linea, false, AHORA), ctx(), AHORA)
    expect(reg.rendir[0].cierre).toBeNull()
  })
  it('la línea de la pieza sale de la composición: cada clip con la dirección que dejó el unidor por plano (null si no la dejó)', () => {
    const u = unido('https://almacen.test/u.mp4'); u.planos = u.planos!.filter((p) => p.n !== 2)
    const l = lineaDeLaPieza({ clips: ORIGINAL.clips.map(({ n, cortar_a_s }) => ({ n, cortar_a_s })), unido: u, subtitulos: null, dibujado: { textos: [], cierre: null } }, { relacion: '9:16', resolucion: '720p' })
    expect(l.clips.map((c) => c.url)).toEqual([U(1), null, U(3)])
  })
})

// ── decisión de Emilio 29-nov 16:25Z (opción A): el rearmado salta agentes y jefatura; lo de código sigue
describe('M11a · el motor con una versión rearmada', () => {
  const paso = (clave: string, tipo: string) => ({ clave, tipo, quien: 'x', condicion: { tipo: 'siempre' as const }, entrada: [], salida_artefacto: clave, tope_usd: 0 })
  const PL = { pasos: [paso('video', 'codigo'), paso('mirar_video', 'agente'), paso('chequeos', 'codigo'), paso('jefatura', 'jefatura'), paso('entrega', 'codigo')], limites: { tope_encargo_usd: 5, margen: 10 } } as unknown as Plantilla
  const recorrido = (rearmado: boolean) => {
    let e: Estado = { ...estadoInicial(), artefactos: rearmado ? { [ARTEFACTO_REARMADO]: { version: 1, version_consumida: 0, datos: {} } } : {} }
    const claves: string[] = []
    for (let i = 0; i < 10; i++) {
      const s = siguientePaso(e, PL)
      if (s.accion !== 'ejecutar') break
      claves.push(s.paso.clave)
      e = { ...e, ultimo: s.indice, pasos_ejecutados: e.pasos_ejecutados + 1 }
    }
    return claves
  }
  it('🔴 sin rearmado: todos los pasos, como siempre', () => {
    expect(recorrido(false)).toEqual(['video', 'mirar_video', 'chequeos', 'jefatura', 'entrega'])
  })
  it('🔴 rearmado: sin agentes ni jefatura (US$ 0); los de código siguen', () => {
    expect(recorrido(true)).toEqual(['video', 'chequeos', 'entrega'])
  })
})

// ───── 🟡 de CC5 (30-nov · e9, e12, d2): cada guarda con su prueba
describe('M11a · lo que faltaba probar (🟡 CC5)', () => {
  it('🔴 (e9) acortar un clip SIN reordenar también cambia los clips: los subtítulos viejos ya no calzan y se vuelven a sacar', () => {
    const e = igual(); e.clips = [e.clips[0], { ...e.clips[1], cortar_a_s: 3 }, e.clips[2]]; e.cierre = { titular: 'Reserva hoy', desde: 8.5 }
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.linea.clips.map((c) => [c.n, c.cortar_a_s])).toEqual([[1, 4], [2, 3], [3, 4]])
    expect(r.cambian_los_clips).toBe(true)
    expect(r.linea.subtitulos).toBeNull()
    expect(r.avisos).toEqual([expect.stringMatching(/subtítulos se vuelven a sacar/)])
  })
  it('🔴 (e12) un texto que empieza antes del segundo 0: no', () => {
    const e = igual(); e.textos = [{ desde: -1, hasta: 2, texto: 'Antes de tiempo' }]
    const r = revisarLineaEditada(ORIGINAL, e)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errores).toEqual([expect.stringMatching(/«Antes de tiempo».*no tiene un tramo válido/)])
  })
  it('🔴 (d2) el dueño deja el cierre pero el manual no trae logo ni nombre: el pedido va SIN cierre y lo avisa', async () => {
    const r = revisarLineaEditada(ORIGINAL, igual())
    if (!r.ok) throw new Error('debía pasar')
    const { S, reg } = servicioFalso()
    const sinMarca: ContextoDeComposicion = { ...ctx(), async marca() { return { logo: null, firma: null, diseno: DISENO, avisos: [] } } }
    const p1 = await pasoDeComposicion(P(S), { id: 'enc', client_id: 'cli' }, empezarRearmado(unido('https://almacen.test/r.mp4'), r.linea, false, AHORA), sinMarca, AHORA)
    expect(reg.rendir).toHaveLength(1)
    expect(reg.rendir[0].cierre).toBeNull()
    expect(JSON.stringify(p1)).toMatch(/sale sin cierre de marca/)
  })
})
