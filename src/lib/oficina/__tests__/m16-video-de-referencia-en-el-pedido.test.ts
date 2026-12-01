/**
 * 01-dic · M16 paso 2 · tramo C1 (DALE de Emilio 07:50Z · CC3) · EL ENSAYO 3D GRIS VIAJA EN EL PEDIDO DEL CLIP.
 *  · `armarPedidoDePlano` acepta `videos` (el ensayo, con su duración) dentro de lo que admite el modelo (su ficha).
 *  · Con un video, el plano va por `reference-to-video` y el cuerpo lleva `video_urls`.
 *  · `pedidosPorPlano` pone delante el texto de CC1 (`textoDelVideoDeReferencia`): para qué sirve y qué nunca se dibuja.
 *  · La huella cambia con el ensayo (un clip pagado sin ensayo no se reutiliza para uno con ensayo); sin ensayos, todo como hoy.
 * US$ 0: puro (el adaptador se prueba con un fetch falso).
 */
import { describe, expect, it } from 'vitest'
import { armarPedido, armarPedidoDePlano, CATALOGO_POR_OMISION, cuerpoParaHiggsfield, fichaDeModelo, FICHAS_POR_OMISION, rutaDelModelo, type CatalogoDeModelos } from '../../video/parametros'
import { traducirGuion } from '../video/guion'
import { ensayoDelPlano, huellaDelClip, pedidosPorPlano } from '../video/planos'
import { textoDelVideoDeReferencia, type VideoDeReferencia } from '../video/video-de-referencia'
import { crearPuertos } from '../adaptadores'
import type { FotoEtiquetada } from '../fotos'

const U = (x: string) => `https://almacen.example/fotos/${x}.jpg`
const V = (n: number) => `https://almacen.example/ensayos/p${n}.mp4`
const BASE = { prompt: 'una mesera camina hacia la mesa con el plato', formato: 'reel', segundos: 5, relacion: '9:16' }
const REF: VideoDeReferencia = { que_es: 'a grey 3D blocking previs', usos: ['camara', 'tiempos', 'puesta'], nunca_dibujar: ['its grey figures', 'its grey floor'] }

describe('armarPedidoDePlano · los videos de referencia', () => {
  it('acepta el ensayo con su duración; sin repetir; sin `videos`, el pedido de siempre', () => {
    const r = armarPedidoDePlano({ ...BASE, videos: [{ url: V(1), segundos: 5 }, { url: V(1), segundos: 5 }] })
    expect(r).toMatchObject({ ok: true, pedido: { videos: [{ url: V(1), segundos: 5 }] } })
    const sin = armarPedidoDePlano(BASE)
    expect(sin.ok && 'videos' in sin.pedido).toBe(false)
    const vacia = armarPedidoDePlano({ ...BASE, videos: [] })
    expect(vacia.ok && 'videos' in vacia.pedido).toBe(false)
  })
  it('rechaza lo mal formado: no https, sin duración, duración 0 o negativa, no lista', () => {
    for (const mal of [[{ url: 'http://x.example/a.mp4', segundos: 5 }], [{ url: V(1) }], [{ url: V(1), segundos: 0 }], [{ url: V(1), segundos: -2 }], [{ url: V(1), segundos: Number.NaN }], [V(1)], 'x', null]) {
      expect(armarPedidoDePlano({ ...BASE, videos: mal }), JSON.stringify(mal)).toMatchObject({ ok: false, errores: [expect.stringContaining('`videos` es una lista')] })
    }
  })
  it('los topes son los del modelo: 10 videos y 30 s en total en Seedance 2.5 (justo en el borde, pasa)', () => {
    const f = FICHAS_POR_OMISION['bytedance/seedance-2.5']
    expect([f.videos_max, f.videos_segundos_max]).toEqual([10, 30])
    const diez = Array.from({ length: 10 }, (_, i) => ({ url: V(i + 1), segundos: 2 }))
    expect(armarPedidoDePlano({ ...BASE, videos: diez }).ok).toBe(true)
    expect(armarPedidoDePlano({ ...BASE, videos: [...diez, { url: V(11), segundos: 0.5 }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('como mucho 10 videos')] })
    expect(armarPedidoDePlano({ ...BASE, videos: [{ url: V(1), segundos: 30 }] }).ok).toBe(true)
    expect(armarPedidoDePlano({ ...BASE, videos: [{ url: V(1), segundos: 20 }, { url: V(2), segundos: 10.5 }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('suman como mucho 30 s')] })
  })
  it('un modelo sin topes de video en su ficha no admite videos (Seedance 2.0)', () => {
    expect(armarPedidoDePlano({ ...BASE, modelo: 'bytedance/seedance-2.0', videos: [{ url: V(1), segundos: 5 }] })).toMatchObject({ ok: false, errores: ['bytedance/seedance-2.0 no admite videos de referencia'] })
    expect(armarPedidoDePlano({ ...BASE, modelo: 'bytedance/seedance-2.0', videos: [] }).ok).toBe(true)
  })
  it('la configuración del brazo puede dar o corregir los topes; un tope inválido no inventa uno', () => {
    expect(fichaDeModelo({ videos_max: 2, videos_segundos_max: 12 }, FICHAS_POR_OMISION['bytedance/seedance-2.0'])).toMatchObject({ videos_max: 2, videos_segundos_max: 12 })
    expect(fichaDeModelo({ videos_max: 4 }, FICHAS_POR_OMISION['bytedance/seedance-2.5'])).toMatchObject({ videos_max: 4, videos_segundos_max: 30 })
    const sinTopes = fichaDeModelo({ videos_max: 0 }, FICHAS_POR_OMISION['bytedance/seedance-2.0'])!
    expect('videos_max' in sinTopes).toBe(false)
    const cat: CatalogoDeModelos = { fichas: { ...CATALOGO_POR_OMISION.fichas, 'bytedance/seedance-2.5': { ...FICHAS_POR_OMISION['bytedance/seedance-2.5'], videos_max: 1 } }, por_omision: 'bytedance/seedance-2.5' }
    expect(armarPedidoDePlano({ ...BASE, videos: [{ url: V(1), segundos: 2 }, { url: V(2), segundos: 2 }] }, cat)).toMatchObject({ ok: false, errores: [expect.stringContaining('como mucho 1 videos')] })
  })
  it('un video de una sola toma (no es un plano) no lleva videos de referencia', () => {
    expect(armarPedido({ ...BASE, videos: [{ url: V(1), segundos: 5 }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('va solo en el pedido de un plano')] })
  })
})

describe('la ruta y el cuerpo al proveedor', () => {
  const base = { prompt: 'p', segundos: 5, resolucion: '720p', relacion: '9:16', modelo: 'bytedance/seedance-2.5', audio: true, formato: 'reel' }
  it('un plano con ensayo va por reference-to-video y lleva video_urls; sin imágenes, no manda image_urls vacío', () => {
    const p = { ...base, fotos: [], videos: [{ url: V(1), segundos: 5 }], plano: true }
    expect(rutaDelModelo(p)).toBe('bytedance/seedance-2.5/reference-to-video')
    const c = cuerpoParaHiggsfield(p)
    expect(c.video_urls).toEqual([V(1)])
    expect('image_urls' in c).toBe(false)
    expect('image_url' in c).toBe(false)
    expect(c.aspect_ratio).toBe('9:16')
  })
  it('con su foto y la ficha de personajes: primero la foto, después la ficha, y el ensayo aparte', () => {
    const p = { ...base, fotos: [U('f1')], referencias: [U('ana')], videos: [{ url: V(1), segundos: 5 }], plano: true }
    const c = cuerpoParaHiggsfield(p)
    expect(c.image_urls).toEqual([U('f1'), U('ana')])
    expect(c.video_urls).toEqual([V(1)])
    // solo con la foto (sin ficha) y ensayo: la foto va como imagen de referencia, no como image_url de imagen a video
    const soloFoto = cuerpoParaHiggsfield({ ...base, fotos: [U('f1')], videos: [{ url: V(1), segundos: 5 }], plano: true })
    expect(soloFoto.image_urls).toEqual([U('f1')])
    expect(rutaDelModelo({ ...base, fotos: [U('f1')], videos: [{ url: V(1), segundos: 5 }], plano: true })).toBe('bytedance/seedance-2.5/reference-to-video')
  })
  it('sin ensayo, todo como hoy (foto → imagen a video; sin nada → texto a video)', () => {
    expect(rutaDelModelo({ ...base, fotos: [U('f1')], plano: true })).toBe('bytedance/seedance-2.5/image-to-video')
    expect(rutaDelModelo({ ...base, fotos: [], plano: true })).toBe('bytedance/seedance-2.5/text-to-video')
    expect('video_urls' in cuerpoParaHiggsfield({ ...base, fotos: [U('f1')], plano: true })).toBe(false)
  })
})

describe('pedidosPorPlano · el ensayo del plano que lo lleva', () => {
  const g = traducirGuion(['## Plano 1 · 0–5 s', 'Se ve: la mesera camina hacia la mesa', '## Plano 2 · 5–9 s', 'Se ve: el plato de cerca', '## Audio', 'olas'].join('\n'))
  const fotos: FotoEtiquetada[] = []
  const arma = (ensayos?: Parameters<typeof pedidosPorPlano>[0]['ensayos']) => pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' }, fotos, clave: 'k', relacion: '9:16', ...(ensayos ? { ensayos } : {}) })
  it('solo el plano con ensayo lleva el video y el texto de CC1 delante; el otro queda como hoy', () => {
    const sin = arma()
    const con = arma([{ n: 1, url: V(1), segundos: 5, referencia: REF }])
    if (!sin.ok || !con.ok) throw new Error('debía armarse')
    const t = textoDelVideoDeReferencia({ ...REF, indice: 1 })
    if (!t.ok) throw new Error('texto')
    expect(con.pedidos[0].videos).toEqual([{ url: V(1), segundos: 5 }])
    expect(con.pedidos[0].prompt.startsWith(`${t.texto}\n\n`)).toBe(true)
    expect(con.pedidos[0].prompt.endsWith(sin.pedidos[0].prompt)).toBe(true)
    expect(con.pedidos[1]).toEqual(sin.pedidos[1])
    expect('videos' in sin.pedidos[0]).toBe(false)
  })
  it('la huella cambia con el ensayo y con su duración; sin ensayo es la de siempre', () => {
    const c = { fuente: null, prompt: 'p', formato: 'reel', segundos: 5, resolucion: '720p', relacion: '9:16', audio: true }
    expect(huellaDelClip({ ...c, videos: [] })).toBe(huellaDelClip(c))
    const una = huellaDelClip({ ...c, videos: [{ url: V(1), segundos: 5 }] })
    expect(una).not.toBe(huellaDelClip(c))
    expect(una).not.toBe(huellaDelClip({ ...c, videos: [{ url: V(1), segundos: 4 }] }))
    expect(una).not.toBe(huellaDelClip({ ...c, videos: [{ url: V(2), segundos: 5 }] }))
    const con = arma([{ n: 1, url: V(1), segundos: 5, referencia: REF }])
    const sin = arma()
    if (!sin.ok || !con.ok) throw new Error('debía armarse')
    expect(con.pedidos[0].huella).not.toBe(sin.pedidos[0].huella)
  })
  it('un ensayo incompleto o dos para el mismo plano: el plano no sale y se dice por qué', () => {
    const mal = arma([{ n: 1, url: V(1), segundos: 5, referencia: { ...REF, nunca_dibujar: [] } }])
    expect(mal).toMatchObject({ ok: false, errores: [expect.stringMatching(/^plano 1: ensayo 3D: falta qué no se dibuja/)] })
    const dos = arma([{ n: 1, url: V(1), segundos: 5, referencia: REF }, { n: 1, url: V(2), segundos: 5, referencia: REF }])
    expect(dos).toMatchObject({ ok: false, errores: ['plano 1: hay 2 ensayos para el mismo plano'] })
    expect(ensayoDelPlano(2, [{ n: 1, url: V(1), segundos: 5, referencia: REF }])).toBeNull()
    expect(ensayoDelPlano(1, undefined)).toBeNull()
  })
  it('🟡 h4 de CC6 · la huella DEL PEDIDO cambia con el video del ensayo aunque el texto sea el mismo (un clip pagado con otro ensayo no se reutiliza)', () => {
    // mismo plano, misma referencia (mismo texto delante): solo cambia el video o su duración → la huella que sale en el pedido tiene que cambiar
    const a = arma([{ n: 1, url: V(1), segundos: 5, referencia: REF }])
    const otraDuracion = arma([{ n: 1, url: V(1), segundos: 4, referencia: REF }])
    const otroVideo = arma([{ n: 1, url: V(2), segundos: 5, referencia: REF }])
    if (!a.ok || !otraDuracion.ok || !otroVideo.ok) throw new Error('debía armarse')
    expect(otraDuracion.pedidos[0].prompt).toBe(a.pedidos[0].prompt)
    expect(otroVideo.pedidos[0].prompt).toBe(a.pedidos[0].prompt)
    expect(otraDuracion.pedidos[0].huella).not.toBe(a.pedidos[0].huella)
    expect(otroVideo.pedidos[0].huella).not.toBe(a.pedidos[0].huella)
    // y es la huella que dan sus propios datos (con los videos dentro)
    const p = a.pedidos[0]
    expect(p.huella).toBe(huellaDelClip({ fuente: null, prompt: p.prompt, formato: p.formato, segundos: p.segundos, resolucion: p.resolucion, relacion: p.relacion, audio: true, referencias: [], modelo: p.modelo, videos: [{ url: V(1), segundos: 5 }] }))
    // el plano sin ensayo de la misma pieza no se mueve
    expect(otroVideo.pedidos[1].huella).toBe(a.pedidos[1].huella)
  })
  it('🟡 e7 de CC6 · un plano que solo cabe soltando la cabecera: sale con `fuera` declarado y el texto del ensayo ENTERO delante, no con error', () => {
    const t = textoDelVideoDeReferencia({ ...REF, indice: 1 })
    if (!t.ok) throw new Error('texto')
    // un plano largo (~3,5 mil caracteres) y «lo que no cambia» de la pieza, que crece hasta que la cabecera entera ya no deja sitio al ensayo
    const plano = traducirGuion([`## Plano 1 · 0–5 s`, `Se ve: la mesera camina hacia la mesa ${'y sonríe '.repeat(380)}`, '## Audio', 'olas'].join('\n'))
    const armaCon = (k: number, ensayos?: Parameters<typeof pedidosPorPlano>[0]['ensayos']) => pedidosPorPlano({ guion: { ...plano, no_cambia: `la terraza de madera frente al mar ${'y la luz de la tarde '.repeat(k)}` }, brief: { formato: 'reel', red: 'Instagram' }, fotos, clave: 'k', relacion: '9:16', ...(ensayos ? { ensayos } : {}) })
    // el más corto que SIN ensayo cabe con la cabecera entera, pero con el texto del ensayo delante ya no
    let k = 0
    for (; k < 60; k++) {
      const sin = armaCon(k)
      if (sin.ok && !sin.pedidos[0].fuera_del_texto && sin.pedidos[0].prompt.length + t.texto.length + 2 > 4000) break
    }
    expect(k).toBeLessThan(60)
    const sin = armaCon(k)
    const con = armaCon(k, [{ n: 1, url: V(1), segundos: 5, referencia: REF }])
    if (!sin.ok) throw new Error('sin ensayo debía armarse')
    expect(sin.pedidos[0].fuera_del_texto).toBeUndefined()
    expect(con.ok).toBe(true)
    if (!con.ok) return
    expect(con.pedidos[0].fuera_del_texto?.length).toBeGreaterThan(0)
    expect(con.pedidos[0].prompt.startsWith(`${t.texto}\n\n`)).toBe(true)
    expect(con.pedidos[0].prompt.length).toBeLessThanOrEqual(4000)
    expect(con.pedidos[0].videos).toEqual([{ url: V(1), segundos: 5 }])
  })
  it('un ensayo que el modelo no admite (más largo que el tope) se rechaza en el plano, no se recorta', () => {
    expect(arma([{ n: 1, url: V(1), segundos: 31, referencia: REF }])).toMatchObject({ ok: false, errores: [expect.stringMatching(/^plano 1: .*suman como mucho 30 s/)] })
  })
})

describe('el adaptador manda los videos a la ruta del brazo (enviar y cotizar)', () => {
  it('el cuerpo del POST lleva `videos` solo si el plano tiene ensayo', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: { body?: string }) => { cuerpos.push(JSON.parse(String(init?.body))); return new Response(JSON.stringify({ ok: true, request_id: 'r', status: 'enviado', costo_estimado_usd: 1, cost_usd: 1, dentro_del_tope: true }), { status: 200, headers: { 'content-type': 'application/json' } }) }) as unknown as typeof fetch
    const puertos = crearPuertos({} as never, { baseUrl: 'https://app.example', internalKey: 'k', bucket: 'oficina', runnerUrl: 'https://runner.example' } as never, f)
    const pedido = { prompt: 'p'.repeat(20), formato: 'reel', segundos: 5, resolucion: '720p', relacion: '9:16', audio: true as const, fotos: [], fotos_no_halladas: [], clave: 'k:p1', prompt_recortado: false, plano: true, videos: [{ url: V(1), segundos: 5 }] }
    const comun = { client_id: 'c', encargo_id: 'e', dry_run: false, tope_usd: 5, workflow_id: 'oficina:video', workflow_execution_id: 'x' }
    await puertos.video!.enviar({ ...comun, pedido })
    await puertos.video!.cotizar!({ ...comun, pedido } as never)
    await puertos.video!.enviar({ ...comun, pedido: { ...pedido, videos: undefined } })
    expect(cuerpos[0].videos).toEqual([{ url: V(1), segundos: 5 }])
    expect(cuerpos[1].videos).toEqual([{ url: V(1), segundos: 5 }])
    expect('videos' in cuerpos[2]).toBe(false)
  })
})
