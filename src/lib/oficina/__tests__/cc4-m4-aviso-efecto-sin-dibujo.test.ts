/**
 * 21-dic · SPRINT IMPLEMENTAR · M4 (2) · CC4 · decisión de Emilio 21:24Z (raw/refs/RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO-2026-12-21-LENOVO.md):
 * «mientras un efecto no se dibuje, avisar (nada en silencio)».
 * Auditoría de CC6 (21-dic): «la mesa puede escribir "Efecto: Corte de navaja", el director lo juzga y la tarjeta M7 lo muestra con ✦, pero al componer
 * se ignora sin aviso porque no está en EFECTOS_QUE_SE_DIBUJAN».
 * Ahora cada efecto pedido que no sale en el video deja su aviso en la pieza, una vez por plano y con su motivo. Lo que sí se dibuja no cambia.
 * Agnóstico: dos clientes de rubros distintos (panadería, taller).
 */
import { describe, expect, it } from 'vitest'
import { avisoDeEfectosQueNoSalen, avisosDeLoQueNoSeDibuja, movimientosDeLaPieza, type PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { empezarComposicion, pasoDeComposicion, type ContextoDeComposicion, type VideoUnido } from '../video/motor-composicion'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { CATALOGO_DE_EFECTOS, EFECTOS_QUE_SE_DIBUJAN, esperaAM12 } from '../video/efectos'
import { disenoDeAnuncio } from '../composicion'

const plano = (n: number, desde: number, hasta: number, ...ids: string[]): PlanoConMovimiento => ({ n, desde, hasta, efectos: ids.map((id) => ({ id })) })

describe('M4 (2) · nada en silencio: lo que no se dibuja se avisa', () => {
  it('🔴 cada efecto del catálogo sin dibujo deja su aviso con el motivo correcto (los 33 de los reels)', () => {
    const sinDibujo = CATALOGO_DE_EFECTOS.filter((r) => !EFECTOS_QUE_SE_DIBUJAN.has(r.id))
    expect(sinDibujo).toHaveLength(33)
    for (const r of sinDibujo) {
      const a = avisosDeLoQueNoSeDibuja({ n: 4, efectos: [{ id: r.id }] })
      expect(a).toHaveLength(1)
      expect(a[0].startsWith(`plano 4: «${r.nombre}»`)).toBe(true)
      expect(a[0]).toContain(esperaAM12(r) ? '(M12): no sale en el video' : 'todavía no tiene dibujo: no sale en el video')
    }
  })
  it('🔴 los motivos: sin dibujo, espera a M12 (separar a la persona o ubicar la cara) y fuera del catálogo', () => {
    expect(avisosDeLoQueNoSeDibuja({ n: 2, efectos: [{ id: 'Blade slice' }, { id: 'Rack focus' }, { id: 'Impact frame' }, { id: 'Confeti dorado' }] })).toEqual([
      'plano 2: «Corte de navaja» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
      'plano 2: «Foco que cambia» necesita separar a la persona del fondo (M12): no sale en el video',
      'plano 2: «Cuadro de impacto» necesita ubicar la cara (M12): no sale en el video',
      'plano 2: el efecto «Confeti dorado» no está en el catálogo: no sale en el video',
    ])
  })
  it('🔴 lo que sí se dibuja no se avisa; el mismo efecto dos veces en el plano (por su id o por su nombre del reel) se avisa una sola vez', () => {
    expect(avisosDeLoQueNoSeDibuja({ n: 1, efectos: [{ id: 'respira' }, { id: 'tipeo' }] })).toEqual([])
    expect(avisosDeLoQueNoSeDibuja({ n: 1, efectos: [{ id: 'billete' }, { id: 'Banknote' }, { id: 'Billete' }] })).toEqual([
      'plano 1: «Billete» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
    ])
    expect(avisosDeLoQueNoSeDibuja({ n: 1 })).toEqual([])
  })
  it('🔴 en la pieza: el aviso va junto a los movimientos que sí salen, plano por plano; el aviso de una receta (efecto con dibujo) queda aparte', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 3, 'respira', 'portada_de_diario'), plano(2, 3, 6, 'palabra_gigante', 'anillo')], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'respira' }])
    expect(m.avisos).toEqual([
      'plano 1: «Portada de diario» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
      'plano 2: «Palabra gigante» no se dibuja: el plano no tiene texto en pantalla',
      'plano 2: «Anillo que gira» necesita separar a la persona del fondo (M12): no sale en el video',
    ])
    expect(m.animaciones.length).toBeGreaterThan(0)
  })
  it('🔴 llega a los avisos del video compuesto (lo que ve la pieza), en dos rubros distintos', () => {
    for (const [marca, efecto] of [['Panadería La Espiga', 'Comentario que cae'], ['Taller Ruedas', 'Papel que se rasga']] as const) {
      const x: EntradaDelVideoCompuesto = {
        planos: [{ n: 1, texto_en_pantalla: 'Recién hecho', efectos: [{ id: efecto }] }],
        clips: [{ n: 1, cortar_a_s: 5 }],
        relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4',
        logo: null, firma: marca, subtitulos: null,
        diseno: disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: marca }, 'semilla'),
      }
      const r = armarVideoCompuesto(x)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      expect(r.avisos).toContain(`plano 1: «${efecto}» está en el catálogo pero todavía no tiene dibujo: no sale en el video`)
      expect(r.pedido.animaciones).toBeUndefined()
    }
  })
})

/**
 * 🟡 de CC6 y CC7 en #1388 (21-dic 21:53Z/21:54Z): «nada en silencio» se cumple entero solo si también avisan los caminos en que la pieza NO se
 * compone: (a) sin texto ni subtítulos (`orquestador-video.ts`, en `t5-tramo-3-componiendo.test.ts`), (b) solo subtítulos y (c) sin identidad visual.
 */
describe('M4 (2) · cuando la pieza no se compone, los efectos pedidos tampoco salen: un aviso por pieza', () => {
  const marca = (n: string) => disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: n }, 'semilla')
  const entrada = (o: Partial<EntradaDelVideoCompuesto> = {}): EntradaDelVideoCompuesto => ({
    planos: [{ n: 1, texto_en_pantalla: 'Recién hecho', efectos: [{ id: 'billete' }, { id: 'respira' }] }, { n: 2 }, { n: 3, efectos: [{ id: 'Paper tear' }, { id: 'papel_que_se_rasga' }] }],
    clips: [1, 2, 3].map((n) => ({ n, cortar_a_s: 3 })),
    relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4', logo: null, firma: 'Taller Ruedas', diseno: marca('Taller Ruedas'), subtitulos: null, ...o,
  })
  const LISTA = 'plano 1 «Billete», plano 1 «Cámara que respira», plano 3 «Papel que se rasga»'
  const subs = [{ desde: 0, hasta: 2, palabras: [{ texto: 'hola', desde: 0, hasta: 1 }, { texto: 'mundo', desde: 1, hasta: 2 }] }]

  it('🔴 el aviso: cada efecto por plano (también los que sí se dibujarían), sin repetir, con su motivo; sin efectos pedidos, nada', () => {
    expect(avisoDeEfectosQueNoSalen(entrada().planos, 'la pieza no se compone')).toBe(`los efectos pedidos no salen en el video (la pieza no se compone): ${LISTA}`)
    expect(avisoDeEfectosQueNoSalen([{ n: 1 }, { n: 2, efectos: [] }], 'x')).toBeNull()
    expect(avisoDeEfectosQueNoSalen([{ n: 4, efectos: [{ id: 'Confeti dorado' }] }], 'x')).toBe('los efectos pedidos no salen en el video (x): plano 4 «Confeti dorado»')
  })
  it('🔴 (b) solo subtítulos: el pedido no cambia y el aviso lo dice; sin efectos pedidos, sin aviso', () => {
    const con = armarVideoCompuesto(entrada({ solo_subtitulos: true, subtitulos: subs }))
    const sin = armarVideoCompuesto(entrada({ solo_subtitulos: true, subtitulos: subs, planos: [{ n: 1 }, { n: 2 }, { n: 3 }] }))
    if (!con.ok || !sin.ok) throw new Error('no armó')
    expect(con.pedido).toEqual(sin.pedido)
    expect(con.avisos).toEqual([`los efectos pedidos no salen en el video (el dueño pidió solo subtítulos): ${LISTA}`])
    expect(sin.avisos).toEqual([])
  })
  it('🔴 (c) sin identidad visual (y los demás fallos al armar): el motivo de siempre + el aviso de los efectos; sin efectos, igual que siempre', () => {
    expect(armarVideoCompuesto(entrada({ diseno: null }))).toEqual({ ok: false, motivo: 'el cliente no tiene identidad visual legible en el manual: el video sale sin textos ni cierre de la marca', avisos: [`los efectos pedidos no salen en el video (la pieza no se compone): ${LISTA}`] })
    expect(armarVideoCompuesto(entrada({ clips: [] }))).toMatchObject({ ok: false, avisos: [expect.stringContaining(LISTA)] })
    expect(armarVideoCompuesto(entrada({ solo_subtitulos: true }))).toMatchObject({ ok: false, motivo: 'no hay subtítulos que dibujar', avisos: [expect.stringContaining(LISTA)] })
    expect(armarVideoCompuesto(entrada({ diseno: null, planos: [{ n: 1 }] }))).toEqual({ ok: false, motivo: 'el cliente no tiene identidad visual legible en el manual: el video sale sin textos ni cierre de la marca' })
  })
  it('🔴 (c) en el motor: el video unido sale con el aviso de los efectos (no se pierde al no componer)', async () => {
    const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://almacen.test/u.mp4', url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: null, planos: [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_usd: 0, video_url: `https://almacen.test/${n}.mp4` })) }
    const AHORA = new Date('2026-12-21T22:00:00Z')
    const S: PuertoDeComposicionDeVideo = {
      async analizar() { return { ok: true, id: 'an' } },
      async analisis() { return { ok: true, estado: 'en_fila', error: null, resultado: null } },
      async rendir() { throw new Error('no se compone: no debe pedir render') },
      async render() { return { ok: true, estado: 'en_fila', error: null, segundos_de_render: null } },
      async bajar() { return { ok: true, mp4: Buffer.from('mp4') } },
    }
    const ctx: ContextoDeComposicion = {
      planos: entrada().planos, relacion: '9:16', resolucion: '720p', subtitulos: null, idioma: 'es',
      async marca() { return { logo: null, firma: null, diseno: null, avisos: [] } },
    }
    const P = { componerVideo: S, async guardarArchivos() { return { ok: true as const, urls: {} } } }
    const r = await pasoDeComposicion(P, { id: 'enc', client_id: 'cli' }, empezarComposicion(UNIDO, [1, 2, 3].map((n) => ({ n, cortar_a_s: 3 })), false, AHORA), ctx, AHORA)
    if (!('fin' in r)) throw new Error('debía terminar sin componer')
    expect(r.fin.aviso).toContain(`los efectos pedidos no salen en el video (la pieza no se compone): ${LISTA}`)
    expect(r.fin.aviso).toContain('identidad visual')
  })
})
