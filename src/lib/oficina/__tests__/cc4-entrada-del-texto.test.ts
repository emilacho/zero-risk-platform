/**
 * 16-dic · CC4 · OBSERVACIÓN de Emilio sobre la muestra 06 («no tiene ningún tipo de animación ese texto»): el texto de un plano sin receta aparecía
 * fijo de golpe. Con el interruptor de la plantilla `limites.video.entrada_del_texto: true`, cada texto de plano ENTRA (sube un poco y aparece),
 * salvo el que ya entra por su receta. APAGADO (regla de la noche, Lenovo 19:25Z): todo igual que siempre. US$ 0, puertos falsos.
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { entradaDelTextoEncendida } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { empezarComposicion, pasoDeComposicion, type ContextoDeComposicion, type VideoUnido } from '../video/motor-composicion'
import { ENTRADA_DEL_TEXTO, entradasDeLosTextos } from '../video/recetas-de-movimiento'
import { animacionesValidas } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'

const PLANOS = [{ n: 1, desde: 0, hasta: 2.5 }, { n: 2, desde: 2.5, hasta: 5 }, { n: 3, desde: 5, hasta: 7.5 }]
const TEXTOS = [{ desde: 0, hasta: 2.5, texto: 'Ya llegó' }, { desde: 5, hasta: 5.9, texto: 'Pídelo' }]
const entrada = (capa: string, desde: number, hasta: number) => [
  { capa, propiedad: 'opacidad', desde, hasta, de: 0, a: 1, curva: 'sale' },
  { capa, propiedad: 'mover_y', desde, hasta, de: ENTRADA_DEL_TEXTO.sube, a: 0, curva: 'sale' },
]

describe('la entrada de cada texto de plano', () => {
  it('🔑 cada texto sube y aparece en sus primeros 0,4 s (a lo sumo un tercio de lo que se ve)', () => {
    expect(ENTRADA_DEL_TEXTO).toEqual({ segundos: 0.4, sube: 0.035 })
    expect(entradasDeLosTextos(PLANOS, TEXTOS, [])).toEqual([...entrada('texto-1', 0, 0.4), ...entrada('texto-2', 5, 5.3)])
  })
  it('🔴 no va en el texto que ya entra por su receta (palabra gigante, letra por letra, tipeo); sí con las que no lo hacen entrar', () => {
    for (const id of ['palabra_gigante', 'letra_por_letra', 'tipeo']) {
      expect(entradasDeLosTextos(PLANOS, TEXTOS, [{ n: 1, id }]), id).toEqual(entrada('texto-2', 5, 5.3))
      expect(entradasDeLosTextos(PLANOS, TEXTOS, [{ n: 3, id }]), id).toEqual(entrada('texto-1', 0, 0.4))
    }
    for (const id of ['respira', 'resaltar_la_palabra', 'contador', 'empuje_motivado']) {
      expect(entradasDeLosTextos(PLANOS, TEXTOS, [{ n: 1, id }]), id).toHaveLength(4)
    }
    // un plano que no existe no tapa nada
    expect(entradasDeLosTextos(PLANOS, TEXTOS, [{ n: 9, id: 'tipeo' }])).toHaveLength(4)
  })
  it('🔴 un texto que dura casi nada o al revés no entra (sería un destello)', () => {
    expect(entradasDeLosTextos(PLANOS, [{ desde: 1, hasta: 1.04 }, { desde: 3, hasta: 3 }, { desde: 4, hasta: 3 }], [])).toEqual([])
    expect(entradasDeLosTextos(PLANOS, [{ desde: 1, hasta: 1.06 }], [])).toEqual(entrada('texto-1', 1, 1.02))
  })
  it('todo lo que arma pasa la validación de la línea de animación tal cual', () => {
    const a = entradasDeLosTextos(PLANOS, TEXTOS, [])
    // la validación las ordena por capa y propiedad: no descarta ni cambia ninguna
    expect(animacionesValidas(a, new Set(['camara', 'texto-1', 'texto-2']), 7.5)).toEqual(expect.arrayContaining(a))
    expect(animacionesValidas(a, new Set(['camara', 'texto-1', 'texto-2']), 7.5)).toHaveLength(a.length)
  })
})

describe('la composición: el interruptor', () => {
  const base: EntradaDelVideoCompuesto = {
    planos: [{ n: 1, texto_en_pantalla: 'Ya llegó', rol: 'gancho' }, { n: 2, texto_en_pantalla: '', rol: 'producto' }, { n: 3, texto_en_pantalla: 'Pídelo por delivery', rol: 'producto' }],
    clips: [1, 2, 3].map((n) => ({ n, cortar_a_s: 2.5 })), relacion: '9:16', resolucion: '720p', nombre_del_video: 'u.mp4', logo: null, firma: null,
    diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), subtitulos: [],
  }
  it('🔑 APAGADO (sin el campo o con false): el pedido es el de siempre, sin `animaciones`', () => {
    const sin = armarVideoCompuesto(base)
    const apagado = armarVideoCompuesto({ ...base, entrada_del_texto: false })
    expect(sin.ok && apagado.ok).toBe(true)
    if (!sin.ok || !apagado.ok) return
    expect('animaciones' in sin.pedido).toBe(false)
    expect(apagado).toEqual(sin)
  })
  it('🔑 ENCENDIDO: cada texto del pedido entra en sus segundos; lo demás del pedido no cambia', () => {
    const sin = armarVideoCompuesto(base)
    const con = armarVideoCompuesto({ ...base, entrada_del_texto: true })
    if (!sin.ok || !con.ok) throw new Error('armar')
    const { animaciones, ...resto } = con.pedido
    expect(resto).toEqual(sin.pedido)
    const textos = con.pedido.textos
    expect(textos.length).toBeGreaterThan(0)
    expect(animaciones).toEqual(textos.flatMap((t, i) => entrada(`texto-${i + 1}`, t.desde, Math.round((t.desde + Math.min(0.4, (t.hasta - t.desde) / 3)) * 10000) / 10000)))
  })
  it('con una receta que hace entrar el texto, ese texto no entra dos veces', () => {
    const con = armarVideoCompuesto({ ...base, entrada_del_texto: true, planos: base.planos.map((p) => (p.n === 1 ? { ...p, efectos: [{ id: 'palabra_gigante' }] } : p)) })
    if (!con.ok) throw new Error('armar')
    const deTexto1 = (con.pedido.animaciones ?? []).filter((a) => a.capa === 'texto-1')
    expect(deTexto1.map((a) => a.propiedad)).toEqual(['escala'])
    expect((con.pedido.animaciones ?? []).filter((a) => a.capa === 'texto-2').map((a) => a.propiedad)).toEqual(['opacidad', 'mover_y'])
  })
})

describe('el interruptor llega del motor al render', () => {
  const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://almacen.test/u.mp4', url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: null, planos: [1, 2].map((n) => ({ n, request_id: `req-${n}`, costo_usd: 0, video_url: `https://almacen.test/${n}.mp4` })) }
  const AHORA = new Date('2026-12-16T21:00:00Z')
  async function rendirCon(entradaDelTexto?: () => Promise<boolean>) {
    const pedidos: PedidoDeVideoCompuesto[] = []
    const S: PuertoDeComposicionDeVideo = {
      async analizar() { return { ok: true, id: 'an' } },
      async analisis() { return { ok: true, estado: 'en_fila', error: null, resultado: null } },
      async rendir(x) { pedidos.push(x.pedido); return { ok: true, id: 'r-1', fonts_faltantes: [] } },
      async render() { return { ok: true, estado: 'en_fila', error: null, segundos_de_render: null } },
      async bajar() { return { ok: true, mp4: Buffer.from('mp4') } },
    }
    const ctx: ContextoDeComposicion = {
      planos: [{ n: 1, texto_en_pantalla: 'Ya llegó', rol: 'gancho' }, { n: 2, texto_en_pantalla: 'Pídelo', rol: 'producto' }], relacion: '9:16', resolucion: '720p', subtitulos: null, idioma: 'es',
      async marca() { return { logo: null, firma: null, diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), avisos: [] } },
      ...(entradaDelTexto ? { entradaDelTexto } : {}),
    }
    const P = { componerVideo: S, async guardarArchivos() { return { ok: true as const, urls: {} } } }
    await pasoDeComposicion(P, { id: 'enc', client_id: 'cli' }, empezarComposicion(UNIDO, [1, 2].map((n) => ({ n, cortar_a_s: 3 })), false, AHORA), ctx, AHORA)
    expect(pedidos).toHaveLength(1)
    return pedidos[0]
  }
  it('🔑 sin el interruptor, apagado o si no se puede leer: el pedido del render no trae `animaciones`', async () => {
    expect('animaciones' in (await rendirCon())).toBe(false)
    expect('animaciones' in (await rendirCon(async () => false))).toBe(false)
    expect('animaciones' in (await rendirCon(async () => { throw new Error('sin base') }))).toBe(false)
  })
  it('🔑 encendido: los dos textos entran', async () => {
    const p = await rendirCon(async () => true)
    expect((p.animaciones ?? []).map((a) => `${a.capa}:${a.propiedad}`)).toEqual(['texto-1:opacidad', 'texto-1:mover_y', 'texto-2:opacidad', 'texto-2:mover_y'])
  })
  it('el interruptor se lee de la plantilla: solo `true` lo enciende', () => {
    const pl = (video: Record<string, unknown> | undefined) => ({ limites: { video } }) as unknown as Plantilla
    expect(entradaDelTextoEncendida(pl({ entrada_del_texto: true }))).toBe(true)
    for (const v of [undefined, {}, { entrada_del_texto: false }, { entrada_del_texto: 'true' }, { entrada_del_texto: 1 }]) expect(entradaDelTextoEncendida(pl(v as never))).toBe(false)
  })
})
