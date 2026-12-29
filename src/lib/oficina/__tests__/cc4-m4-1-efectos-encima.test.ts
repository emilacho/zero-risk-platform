/**
 * 21-dic · SPRINT IMPLEMENTAR · M4 (1) · CC4 · decisión de Emilio 21:24Z: «construir el dibujo de los efectos con nombre, empezando por los 10 aprobados el 30-nov».
 * Esta tanda: los 5 del boceto que vio Emilio (palabra a lápiz, corte de navaja, papel que se rasga, billete, comentario que cae), detrás del
 * interruptor `limites.video.efectos_encima` (APAGADO). Se prueba:
 *  · apagado, la pieza sale como hoy (mismo pedido, mismo documento) y el efecto se sigue avisando como «sin dibujo»;
 *  · encendido, cada efecto va en sus segundos reales con el texto de su dato; sin dato, sin siguiente plano o sin video, no va y se avisa;
 *  · el documento lleva sus capas y su reloj, que se ejecuta aquí TAL CUAL en una página falsa y pone cada capa en su estado del segundo t;
 *  · el interruptor llega de la plantilla al render (solo el booleano `true`).
 * Agnóstico: dos clientes de rubros distintos (panadería, taller).
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { efectosEncimaEncendidos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { cifraDelBillete, efectosEncimaDeLaPieza, PAPEL_ANTES_DEL_CORTE, PAPEL_DESPUES_DEL_CORTE } from '../video/efectos-encima-de-la-pieza'
import { empezarComposicion, pasoDeComposicion, type ContextoDeComposicion, type VideoUnido } from '../video/motor-composicion'
import type { PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { efectosEncimaValidos, htmlDeLosEfectos, LETRAS_MAXIMAS, MOTOR_DE_LOS_EFECTOS, textoDelEfecto, type EfectoEncima } from '../../../../packages/carousel-engine/src/efectos-encima'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { traducirGuion } from '../video/guion'

const marca = (n: string) => disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: n }, 'semilla')
const plano = (n: number, desde: number, hasta: number, ...efectos: Array<{ id: string; dato?: string }>): PlanoConMovimiento => ({ n, desde, hasta, efectos })

describe('M4 (1) · del guion a los efectos encima (segundos reales, dato, avisos)', () => {
  it('🔴 cada efecto en su lugar: lápiz, billete y comentario al empezar el plano; navaja a mitad; papel en el corte con el siguiente', () => {
    const r = efectosEncimaDeLaPieza([
      plano(1, 0, 4, { id: 'Sketch words', dato: 'casero' }, { id: 'corte_de_navaja' }),
      plano(2, 4, 7, { id: 'billete', dato: '35 años en la costa' }, { id: 'papel_que_se_rasga', dato: 'antes' }),
      plano(3, 7, 10, { id: 'comentario_que_cae', dato: '¿Dónde queda?' }),
    ], 10, true)
    expect(r.efectos).toEqual([
      { id: 'palabra_a_lapiz', desde: 0, hasta: 2.2, texto: 'casero' },
      { id: 'corte_de_navaja', desde: 1, hasta: 3 },
      { id: 'billete', desde: 4, hasta: 6, texto: '35', bajada: 'años en la costa' },
      { id: 'papel_que_se_rasga', desde: 7 - PAPEL_ANTES_DEL_CORTE, hasta: 7 + PAPEL_DESPUES_DEL_CORTE, texto: 'antes' },
      { id: 'comentario_que_cae', desde: 7, hasta: 9.5, texto: '¿Dónde queda?' },
    ])
    expect(r.avisos).toEqual([])
    expect([...r.atendidos]).toEqual(['1 palabra_a_lapiz', '1 corte_de_navaja', '2 billete', '2 papel_que_se_rasga', '3 comentario_que_cae'])
  })
  it('🔴 en un plano corto el efecto dura lo que el plano; más corto que el mínimo, no va', () => {
    const r = efectosEncimaDeLaPieza([plano(1, 0, 1.5, { id: 'comentario_que_cae', dato: 'Hola' }, { id: 'corte_de_navaja' }), plano(2, 1.5, 1.9, { id: 'palabra_a_lapiz', dato: 'ya' })], 1.9, true)
    expect(r.efectos).toEqual([{ id: 'comentario_que_cae', desde: 0, hasta: 1.5, texto: 'Hola' }, { id: 'corte_de_navaja', desde: 0, hasta: 1.5 }])
    expect(r.avisos).toEqual(['plano 2: «Palabra a lápiz» no se dibuja: el plano dura demasiado poco'])
  })
  it('🔴 nada se adivina: sin dato, sin cifra, sin plano siguiente, sin video o texto que no cabe → no va y se avisa (una vez)', () => {
    const r = efectosEncimaDeLaPieza([
      plano(1, 0, 3, { id: 'palabra_a_lapiz' }, { id: 'billete', dato: 'muchos años' }, { id: 'comentario_que_cae', dato: 'Una pregunta larguísima que no cabe' }),
      plano(2, 3, 6, { id: 'corte_de_navaja' }, { id: 'billete', dato: '12 ' + 'x'.repeat(29) }),
      plano(3, 6, 9, { id: 'papel_que_se_rasga', dato: 'fin' }, { id: 'Paper tear', dato: 'fin' }),
    ], 9, false)
    expect(r.efectos).toEqual([])
    expect(r.avisos).toEqual([
      'plano 1: «Palabra a lápiz» no se dibuja: el efecto no dice qué palabra («dato: …»)',
      'plano 1: «Billete» no se dibuja: el dato no empieza con la cifra que muestra el billete',
      'plano 1: «Comentario que cae» no se dibuja: el texto pasa de 18 letras y no cabe en una línea',
      'plano 2: «Corte de navaja» no se dibuja: parte el video en dos y esta pieza no tiene video',
      'plano 2: «Billete» no se dibuja: lo que acompaña a la cifra pasa de 28 letras',
      'plano 3: «Papel que se rasga» no se dibuja: va en el corte con el plano siguiente y este es el último plano',
    ])
  })
  it('🔴 la cifra del billete: el primer tramo con un número; sin número al empezar, null', () => {
    expect(cifraDelBillete('35 años')).toEqual({ cifra: '35', bajada: 'años' })
    expect(cifraDelBillete('$12,50 el menú')).toEqual({ cifra: '$12,50', bajada: 'el menú' })
    expect(cifraDelBillete('1.200')).toEqual({ cifra: '1.200', bajada: '' })
    expect(cifraDelBillete('años: 35')).toBeNull()
  })
  it('los efectos que todavía no se dibujan encima y los de cámara no son de esta parte', () => {
    const r = efectosEncimaDeLaPieza([plano(1, 0, 3, { id: 'respira' }, { id: 'muro_de_publicaciones' }, { id: 'Confeti dorado' })], 3, true)
    expect(r).toEqual({ efectos: [], atendidos: new Set(), avisos: [] })
  })
})

describe('M4 (1) · la validación del motor (lo que no cuadra se descarta)', () => {
  it('🔴 id, segundos, texto y video', () => {
    const lista: unknown[] = [
      { id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'años' },
      { id: 'billete', desde: 1, hasta: 3, texto: '40' },
      { id: 'inventado', desde: 0, hasta: 2, texto: 'x' },
      { id: 'palabra_a_lapiz', desde: 0, hasta: 0.3, texto: 'ya' },
      { id: 'palabra_a_lapiz', desde: Number.NaN, hasta: 2, texto: 'ya' },
      { id: 'palabra_a_lapiz', desde: 3, hasta: 99, texto: '  hola   mundo ' },
      { id: 'comentario_que_cae', desde: 0, hasta: 2 },
      { id: 'billete', desde: 5, hasta: 7, texto: 'sin cifra' },
      { id: 'corte_de_navaja', desde: 2, hasta: 4 },
      null, 'x',
    ]
    expect(efectosEncimaValidos(lista, 6, true)).toEqual([
      { id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'años' },
      { id: 'corte_de_navaja', desde: 2, hasta: 4 },
      { id: 'palabra_a_lapiz', desde: 3, hasta: 6, texto: 'hola mundo' },
    ])
    expect(efectosEncimaValidos(lista, 6, false).map((e) => e.id)).toEqual(['billete', 'palabra_a_lapiz'])
    expect(efectosEncimaValidos('nada', 6, true)).toEqual([])
    // lo que acompaña a la cifra: hasta 28 letras; con 29, el billete no va
    expect(efectosEncimaValidos([{ id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'x'.repeat(28) }], 6, true)).toHaveLength(1)
    expect(efectosEncimaValidos([{ id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'x'.repeat(29) }], 6, true)).toEqual([])
    expect(efectosEncimaValidos(lista, 0, true)).toEqual([])
  })
})

/** corre los `<script>` de un documento en una página falsa: el estilo de cada elemento con id y la línea registrada */
function pagina(html: string) {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  const estilos: Record<string, Record<string, string>> = Object.fromEntries(ids.map((id) => [id, {}]))
  const window: { __timelines?: Record<string, { seek: (t?: number) => unknown }>; __zrAlSeek?: unknown[] } = {}
  const document = { getElementById: (id: string) => (estilos[id] ? { style: estilos[id] } : null) }
  for (const s of scripts) new Function('window', 'document', s)(window, document)
  return { linea: window.__timelines!.main, estilos }
}

describe('M4 (1) · el documento: capas, orden y reloj', () => {
  const base = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
    ancho: 720, alto: 1280, segundos: 10, video: 'unido.mp4', logo: null, firma: 'Panadería La Espiga', diseno: marca('Panadería La Espiga'),
    textos: [{ desde: 0, hasta: 4, texto: 'Pan del día' }], cierre: null, ...o,
  })
  const efectos: EfectoEncima[] = [
    { id: 'palabra_a_lapiz', desde: 0, hasta: 2.2, texto: 'casero' },
    { id: 'corte_de_navaja', desde: 2.5, hasta: 4.5 },
    { id: 'papel_que_se_rasga', desde: 4.4, hasta: 5.8, texto: 'a tu mesa' },
    { id: 'billete', desde: 5.9, hasta: 7.9, texto: '25', bajada: 'años en la costa' },
    { id: 'comentario_que_cae', desde: 7.5, hasta: 10, texto: '¿Dónde<b>' },
  ]
  it('🔴 sin efectos (o ninguno que cuadre) el documento es el de siempre', () => {
    expect(htmlDeVideo(base({ efectos_encima: [] }), [])).toBe(htmlDeVideo(base(), []))
    expect(htmlDeVideo(base({ efectos_encima: [{ id: 'inventado' } as never] }), [])).toBe(htmlDeVideo(base(), []))
  })
  it('🔴 dos cortes de navaja: cada copia del video con su id, ninguno repetido (el render congela un <video> sin id o con id ajeno)', () => {
    const h = htmlDeVideo(base({ efectos_encima: [{ id: 'corte_de_navaja', desde: 1, hasta: 3 }, { id: 'corte_de_navaja', desde: 5, hasta: 7 }] }), [])
    const videos = [...h.matchAll(/<video[^>]*>/g)].map((m) => /\sid="([^"]+)"/.exec(m[0])?.[1] ?? null)
    expect(videos).toHaveLength(5)
    expect(videos.every((x) => x !== null)).toBe(true)
    expect(new Set(videos).size).toBe(5)
  })
  it('🔴 con efectos: las mitades del corte sobre el video y bajo los textos; lo demás sobre los textos; el reloj antes de la línea; el texto escapado', () => {
    const h = htmlDeVideo(base({ efectos_encima: efectos }), [])
    expect(h).not.toContain('data-no-timeline')
    const pos = (x: string) => h.indexOf(x)
    expect(pos('id="base"')).toBeLessThan(pos('id="ef2-a"'))
    expect(pos('id="ef2-b"')).toBeLessThan(pos('id="texto-1"'))
    expect(pos('id="texto-1"')).toBeLessThan(pos('id="ef1"'))
    expect(pos('__zrAlSeek')).toBeLessThan(pos('__timelines'))
    // las dos mitades son copias MUDAS del mismo video, cada una en su pista
    expect(h.match(/<video id="ef2-[ab]-video" class="clip" src="unido\.mp4" data-start="0" data-duration="10" data-track-index="1[23]" muted playsinline>/g)).toHaveLength(2)
    // el render (hyperframes) solo mueve un <video> con id: sin él, la mitad queda CONGELADA (lo halló el render real de M4 (4)). Todos con id, sin repetir
    const videos = [...h.matchAll(/<video[^>]*>/g)].map((m) => /\sid="([^"]+)"/.exec(m[0])?.[1] ?? null)
    expect(videos.every((x) => x !== null)).toBe(true)
    expect(new Set(videos).size).toBe(videos.length)
    // cada letra del comentario va en su capa, escapada: «<» y «>» nunca abren una etiqueta
    expect(h).toContain('<span id="ef5-l-7" class="l">&lt;</span><span id="ef5-l-8" class="l">b</span><span id="ef5-l-9" class="l">&gt;</span>')
    // la tipografía es la del titular del manual (no la del boceto)
    expect(h).toContain("font-family:'Inter',serif")
    expect(h).not.toContain('Georgia')
  })
  it('🔴 una pieza sin video (fondo pintado) no lleva el corte de navaja; lo demás sí', () => {
    const h = htmlDeVideo(base({ video: '', fondo_pintado: { color: '#112233' }, efectos_encima: efectos }), [])
    expect(h).not.toContain('ef-mitad"')
    expect(h).toContain('class="ef-capa ef-billete"')
  })
  it('🔴 el reloj: cada capa en su estado del segundo t (lápiz, navaja, papel, billete, comentario); fuera de su tramo, oculta', () => {
    const { linea, estilos } = pagina(htmlDeVideo(base({ efectos_encima: efectos }), []))
    linea.seek(0)
    expect(estilos.ef1.opacity).toBe('1')
    expect(Number(estilos['ef1-t'].strokeDashoffset)).toBeGreaterThan(0)
    expect(estilos['ef2-a'].opacity).toBe('0')
    linea.seek(1.8)
    expect(estilos['ef1-t'].strokeDashoffset).toBe('0')
    expect(Number(estilos['ef1-t'].fillOpacity)).toBeGreaterThan(0.9)
    linea.seek(3.9) // navaja al 70 %: las mitades separadas
    expect(estilos['ef2-a'].opacity).toBe('1')
    expect(estilos['ef2-a'].transform).toBe('translate(-26px,-46px)')
    expect(estilos['ef2-b'].transform).toBe('translate(26px,46px)')
    expect(estilos.ef1.opacity).toBe('0')
    linea.seek(5.7) // papel casi rasgado
    expect(estilos['ef3-i'].transform).toMatch(/^translateX\(-5\d\d(\.\d+)?px\) rotate\(-6\.\d+deg\)$/)
    linea.seek(7.3) // billete con la cifra y lo que la acompaña ya enteros
    expect(estilos.ef4.opacity).toBe('1')
    expect(estilos['ef4-cifra'].opacity).toBe('1')
    expect(estilos['ef4-que'].opacity).toBe('1')
    linea.seek(9.9) // comentario: todas las letras en la caja
    expect(estilos.ef5.opacity).toBe('1')
    for (let i = 1; i <= 9; i++) expect(estilos[`ef5-l-${i}`].transform).toBe('translateY(0px) rotate(0deg)')
    linea.seek(10)
    expect(estilos.ef5.opacity).toBe('0')
  })
  it('el reloj no depende del azar, del reloj real ni de la red', () => {
    expect(MOTOR_DE_LOS_EFECTOS).not.toMatch(/Math\.random|Date|performance|setTimeout|setInterval|requestAnimationFrame|fetch/)
    const a = htmlDeLosEfectos(efectos, { ancho: 1080, alto: 1920, segundos: 10, video: 'unido.mp4', titular: 'Lora' })
    expect(a).toEqual(htmlDeLosEfectos(efectos, { ancho: 1080, alto: 1920, segundos: 10, video: 'unido.mp4', titular: 'Lora' }))
  })
})

describe('M4 (1) · el interruptor (apagado = como hoy)', () => {
  const entrada = (marcaNombre: string, o: Partial<EntradaDelVideoCompuesto> = {}): EntradaDelVideoCompuesto => ({
    planos: [{ n: 1, texto_en_pantalla: 'Recién hecho', efectos: [{ id: 'billete', dato: '35 años' }] }, { n: 2, efectos: [{ id: 'papel_que_se_rasga', dato: 'hoy' }] }],
    clips: [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 3 }],
    relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4', logo: null, firma: marcaNombre, diseno: marca(marcaNombre), subtitulos: null, ...o,
  })
  for (const nombre of ['Panadería La Espiga', 'Taller Ruedas']) {
    it(`🔴 ${nombre}: apagado, el pedido es el de siempre y los efectos se avisan «sin dibujo»; encendido, van en el pedido y no se avisan`, () => {
      const sin = armarVideoCompuesto(entrada(nombre))
      const apagado = armarVideoCompuesto(entrada(nombre, { efectos_encima: false }))
      const con = armarVideoCompuesto(entrada(nombre, { efectos_encima: true }))
      if (!sin.ok || !apagado.ok || !con.ok) throw new Error('armar')
      expect(apagado).toEqual(sin)
      expect('efectos_encima' in sin.pedido).toBe(false)
      expect(sin.avisos).toEqual([
        'plano 1: «Billete» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
        'plano 2: «Papel que se rasga» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
      ])
      const { efectos_encima, ...resto } = con.pedido
      expect(resto).toEqual(sin.pedido)
      expect(efectos_encima).toEqual([{ id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'años' }])
      expect(con.avisos).toEqual(['plano 2: «Papel que se rasga» no se dibuja: va en el corte con el plano siguiente y este es el último plano'])
    })
  }
  it('🔴 pedido con otro nombre del catálogo («Banknote», «Sketch words»): encendido, se dibuja y NO se avisa «sin dibujo»', () => {
    const r = armarVideoCompuesto(entrada('Taller Ruedas', { efectos_encima: true, planos: [{ n: 1, texto_en_pantalla: 'Recién hecho', efectos: [{ id: 'Banknote', dato: '35 años' }, { id: 'Sketch words', dato: 'casero' }] }, { n: 2 }] }))
    if (!r.ok) throw new Error('armar')
    expect(r.pedido.efectos_encima?.map((e) => e.id)).toEqual(['billete', 'palabra_a_lapiz'])
    expect(r.avisos.filter((a) => a.includes('sin dibujo') || a.includes('todavía no tiene dibujo'))).toEqual([])
  })
  it('🔴 de la plantilla: solo `efectos_encima: true` (booleano) lo enciende', () => {
    const pl = (v: unknown) => ({ limites: { video: { efectos_encima: v } } }) as unknown as Plantilla
    expect(efectosEncimaEncendidos(pl(true))).toBe(true)
    for (const v of [false, 'true', 1, null, undefined]) expect(efectosEncimaEncendidos(pl(v))).toBe(false)
    expect(efectosEncimaEncendidos({ limites: {} } as unknown as Plantilla)).toBe(false)
  })
  it('🔴 del motor al render: sin el interruptor, apagado o si no se puede leer, el pedido no trae `efectos_encima`; encendido, sí', async () => {
    const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://almacen.test/u.mp4', url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: null, planos: [1, 2].map((n) => ({ n, request_id: `req-${n}`, costo_usd: 0, video_url: `https://almacen.test/${n}.mp4` })) }
    const AHORA = new Date('2026-12-21T23:00:00Z')
    async function rendirCon(efectosEncima?: () => Promise<boolean>) {
      const pedidos: PedidoDeVideoCompuesto[] = []
      const S: PuertoDeComposicionDeVideo = {
        async analizar() { return { ok: true, id: 'an' } },
        async analisis() { return { ok: true, estado: 'en_fila', error: null, resultado: null } },
        async rendir(x) { pedidos.push(x.pedido); return { ok: true, id: 'r-1', fonts_faltantes: [] } },
        async render() { return { ok: true, estado: 'en_fila', error: null, segundos_de_render: null } },
        async bajar() { return { ok: true, mp4: Buffer.from('mp4') } },
      }
      const ctx: ContextoDeComposicion = {
        planos: entrada('Taller Ruedas').planos, relacion: '9:16', resolucion: '720p', subtitulos: null, idioma: 'es',
        async marca() { return { logo: null, firma: 'Taller Ruedas', diseno: marca('Taller Ruedas'), avisos: [] } },
        ...(efectosEncima ? { efectosEncima } : {}),
      }
      const P = { componerVideo: S, async guardarArchivos() { return { ok: true as const, urls: {} } } }
      await pasoDeComposicion(P, { id: 'enc', client_id: 'cli' }, empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 3 }], false, AHORA), ctx, AHORA)
      expect(pedidos).toHaveLength(1)
      return pedidos[0]
    }
    expect('efectos_encima' in (await rendirCon())).toBe(false)
    expect('efectos_encima' in (await rendirCon(async () => false))).toBe(false)
    expect('efectos_encima' in (await rendirCon(async () => { throw new Error('sin base') }))).toBe(false)
    expect((await rendirCon(async () => true)).efectos_encima).toEqual([{ id: 'billete', desde: 0, hasta: 2, texto: '35', bajada: 'años' }])
  })
})

describe('M4 (1) · guardas del documento (pedidas por CC6 en la certificación de #1391)', () => {
  const lienzo = { ancho: 720, alto: 1280, segundos: 10, video: 'unido.mp4', titular: 'Inter' }
  it('🔴 h1 · todo texto de un efecto va escapado: lápiz, papel (sus dos mitades), billete (cifra y bajada) y comentario', () => {
    const { encima } = htmlDeLosEfectos([
      { id: 'palabra_a_lapiz', desde: 0, hasta: 2, texto: 'a<i>&b' },
      { id: 'papel_que_se_rasga', desde: 2, hasta: 3.5, texto: 'c<i>&d' },
      { id: 'billete', desde: 4, hasta: 6, texto: '9<i>&', bajada: 'e<i>&f' },
      { id: 'comentario_que_cae', desde: 7, hasta: 9, texto: '<i>' },
    ], lienzo)
    expect(encima).not.toContain('<i>')
    expect(encima).toContain('a&lt;i&gt;&amp;b</text>')
    expect(encima.split('<b>c&lt;i&gt;&amp;d</b>')).toHaveLength(3)
    expect(encima).toContain('class="cifra">9&lt;i&gt;&amp;</div>')
    expect(encima).toContain('class="que">e&lt;i&gt;&amp;f</div>')
    expect(encima).toContain('class="l">&lt;</span>')
  })
  it('🔴 h9 · nada que llegue al reloj cierra su <script>: el JSON va con «<» escapado', () => {
    const { script } = htmlDeLosEfectos([{ id: '</script><i>' as never, desde: 0, hasta: 2, texto: 'x' }], lienzo)
    expect(script.startsWith('<script>')).toBe(true)
    expect(script.indexOf('</')).toBe(script.length - '</script>'.length)
    expect(script).toContain('\\u003c/script>')
  })
  it('🔴 h3 · el validador del paquete descarta un billete sin cifra (la guarda del motor, aunque la planificación lo frene antes)', () => {
    expect(efectosEncimaValidos([{ id: 'billete', desde: 0, hasta: 2, texto: 'muchos' }], 10, true)).toEqual([])
    expect(efectosEncimaValidos([{ id: 'billete', desde: 0, hasta: 2, texto: '35' }], 10, true)).toHaveLength(1)
  })
  it('🔴 v2 · el orden de las capas: textos < efectos encima < subtítulos < cierre', () => {
    const h = htmlDeVideo({
      ancho: 720, alto: 1280, segundos: 10, video: 'unido.mp4', logo: null, firma: 'Taller El Pistón', diseno: marca('Taller El Pistón'),
      textos: [{ desde: 0, hasta: 3, texto: 'Frenos al día' }],
      subtitulos: [{ desde: 1, hasta: 2, palabras: [{ texto: 'hola', desde: 1, hasta: 2 }] }],
      cierre: { desde: 8, etiqueta: '', titular: 'Agenda hoy', bajada: '', boton: 'Escríbenos' } as never,
      efectos_encima: [{ id: 'palabra_a_lapiz', desde: 3, hasta: 5, texto: 'seguro' }],
    }, [])
    const pos = (x: string) => { const i = h.indexOf(x); expect(i).toBeGreaterThan(-1); return i }
    expect(pos('id="texto-1"')).toBeLessThan(pos('id="ef1"'))
    expect(pos('id="ef1"')).toBeLessThan(pos('id="sub-1"'))
    expect(pos('id="sub-1"')).toBeLessThan(pos('id="cierre"'))
  })
})

describe('M4 (1) · bordes que pidió CC7 en la certificación de #1391', () => {
  it('🔴 a1 · el texto en el borde: con el tope de letras pasa, con una más se descarta', () => {
    const tope = LETRAS_MAXIMAS.palabra_a_lapiz
    expect(textoDelEfecto('palabra_a_lapiz', 'a'.repeat(tope))).toBe('a'.repeat(tope))
    expect(textoDelEfecto('palabra_a_lapiz', 'a'.repeat(tope + 1))).toBeNull()
  })
  it('🔴 a3 · un efecto que empieza antes del segundo 0 se recorta a 0', () => {
    expect(efectosEncimaValidos([{ id: 'palabra_a_lapiz', desde: -1, hasta: 2, texto: 'casero' }], 10, true)).toEqual([{ id: 'palabra_a_lapiz', desde: 0, hasta: 2, texto: 'casero' }])
  })
  it('🔴 a13 · el trazo del lápiz tiene grosor en el reloj (nunca NaN): el dato viaja en el JSON', () => {
    const h = htmlDeVideo({ ancho: 720, alto: 1280, segundos: 10, video: 'unido.mp4', logo: null, firma: 'Taller El Pistón', diseno: marca('Taller El Pistón'), textos: [], cierre: null, efectos_encima: [{ id: 'palabra_a_lapiz', desde: 0, hasta: 2.2, texto: 'seguro' }] }, [])
    const { linea, estilos } = pagina(h)
    linea.seek(0.5)
    const grosor = Number(estilos['ef1-t'].strokeWidth)
    expect(Number.isFinite(grosor)).toBe(true)
    expect(grosor).toBeGreaterThan(0)
  })
  it('🔴 p2 · el papel empieza 0,6 s antes del corte y termina 0,8 s después (los segundos fijos de la receta)', () => {
    const r = efectosEncimaDeLaPieza([plano(1, 0, 4, { id: 'papel_que_se_rasga', dato: 'antes' }), plano(2, 4, 8)], 8, true)
    expect(r.efectos).toEqual([{ id: 'papel_que_se_rasga', desde: 3.4, hasta: 4.8, texto: 'antes' }])
  })
})

// 23-dic · arreglo del camino real (CC4): la prueba entra por la HOJA (lo que escribe la mesa), no por el efecto ya armado
describe('M4 (1) · el camino real: la palabra de la hoja llega al dibujo', () => {
  it('🔴 r1 · «Efecto: Palabra a lápiz · dato: casero» en la hoja dibuja «casero» (también el papel y el comentario)', () => {
    const t = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: el horno abierto', 'Efecto: Palabra a lápiz · dato: casero; Comentario que cae · dato: ¿Dónde queda?', '## Plano 2 · 4–8 s', 'Se ve: la vitrina', 'Efecto: Papel que se rasga · dato: antes', '## Plano 3 · 8–12 s', 'Se ve: la puerta', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    const planos = t.planos.map((p, i) => plano(i + 1, i * 4, i * 4 + 4, ...(p.efectos ?? [])))
    const r = efectosEncimaDeLaPieza(planos, 12, true)
    expect(r.avisos).toEqual([])
    expect(r.efectos.map((e) => [e.id, e.texto])).toEqual([['palabra_a_lapiz', 'casero'], ['comentario_que_cae', '¿Dónde queda?'], ['papel_que_se_rasga', 'antes']])
  })
  it('🔴 r2 · un efecto sin palabra propia no gana un dato por escribirlo (el corte de navaja lo suelta)', () => {
    const t = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el taller', 'Efecto: Corte de navaja · dato: zas', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(t.planos[0].efectos).toEqual([{ id: 'corte_de_navaja' }])
  })
})
