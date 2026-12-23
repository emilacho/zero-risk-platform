/**
 * 23-dic · S4-18 (1) · CC4 · visto de Emilio a los 4 del boceto del 22-dic (Lenovo 05:26Z/05:30Z): glitch en el corte, destello blanco, texto con glitch
 * y brillo que cruza. Recetas del registro de HyperFrames (Apache-2.0) reescritas. Detrás del interruptor `limites.video.efectos_encima` (APAGADO). US$ 0, puro.
 * Principio de Emilio (Lenovo 05:32Z): cada efecto con una buena descripción de lo que hace, SIN reglas de uso; la mesa sabe que la biblioteca existe y
 * la consulta cuando quiere. Se prueba:
 *  · el catálogo y sus fichas (qué es, cómo se ve, cuánto dura, ejemplos; ninguna regla de uso);
 *  · la mesa de video los VE: el conteo «a pedido» de su turno y lo que le devuelve `pedir_estudio` por clase (índice) y por id (ficha entera);
 *  · del guion a los segundos reales (los dos golpes en el corte, el brillo a mitad del plano, el texto con su palabra del «dato:»);
 *  · el documento y su reloj, ejecutado tal cual en una página falsa.
 */
import { describe, expect, it } from 'vitest'
import { bibliotecaDelEstudio, fichaLegiblePorId, respuestaDelEstudio, seccionDeLaBibliotecaDelEstudio } from '../biblioteca-del-estudio'
import { disenoDeAnuncio } from '../composicion'
import { CATALOGO_DE_EFECTOS, DE_HYPERFRAMES, efectoPorNombre, LLEVAN_SU_PALABRA } from '../video/efectos'
import { efectosEncimaDeLaPieza, DESTELLO_ANTES_DEL_CORTE, DESTELLO_DESPUES_DEL_CORTE, GLITCH_ANTES_DEL_CORTE, GLITCH_DESPUES_DEL_CORTE } from '../video/efectos-encima-de-la-pieza'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'
import { traducirGuion } from '../video/guion'
import type { PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { BANDAS_DEL_GLITCH, EFECTOS_ENCIMA, efectosEncimaValidos, MOTOR_DE_LOS_EFECTOS, type EfectoEncima } from '../../../../packages/carousel-engine/src/efectos-encima'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'

const CUATRO = ['glitch_en_el_corte', 'destello_blanco', 'texto_con_glitch', 'brillo_que_cruza']
const ficha = (id: string) => FICHAS_DE_EFECTOS.find((f) => f.id === id)!
const plano = (n: number, desde: number, hasta: number, ...efectos: Array<{ id: string; dato?: string }>): PlanoConMovimiento => ({ n, desde, hasta, efectos })

describe('S4-18 (1) · los 4 en el catálogo y sus fichas', () => {
  it('🔴 van al final del catálogo, del registro de HyperFrames, con nombre propio y el de la pieza del registro; se dibujan encima', () => {
    expect(CATALOGO_DE_EFECTOS.slice(-4)).toEqual(DE_HYPERFRAMES)
    expect(DE_HYPERFRAMES.map((r) => [r.id, r.nombre, r.nombre_del_reel, r.reel, r.necesita, r.dato])).toEqual([
      ['glitch_en_el_corte', 'Glitch en el corte', 'blocks/glitch', 'hyperframes', 'encima', null],
      ['destello_blanco', 'Destello blanco', 'blocks/flash-through-white', 'hyperframes', 'encima', null],
      ['texto_con_glitch', 'Texto con glitch', 'components/rgb-glitch-text', 'hyperframes', 'encima', null],
      ['brillo_que_cruza', 'Brillo que cruza', 'components/light-sweep-pass', 'hyperframes', 'encima', null],
    ])
    for (const id of CUATRO) expect(EFECTOS_ENCIMA as readonly string[]).toContain(id)
    expect(efectoPorNombre('Blocks/Flash-Through-White')?.id).toBe('destello_blanco')
    expect(efectoPorNombre('texto con glitch')?.id).toBe('texto_con_glitch')
  })
  it('🔴 cada ficha describe lo que hace: qué logra, cómo se ve, cuánto dura, qué ayuda, riesgos y ejemplos', () => {
    for (const id of CUATRO) {
      const f = ficha(id)
      expect(f.clase, id).toBe('efecto')
      expect(f.que_logra.length, id).toBeGreaterThan(0)
      expect(f.como_se_ve.length, id).toBeGreaterThan(1)
      expect(f.ritmo, id).toMatch(/\d s\b/)
      expect(f.pide.ayuda.length, id).toBeGreaterThan(0)
      expect(f.riesgos.length, id).toBeGreaterThan(0)
      expect(f.ejemplos.length, id).toBeGreaterThan(1)
      expect(f.pide.duro, id).toEqual([])
      expect(f.fuente, id).toContain('HyperFrames')
    }
    expect(ficha('destello_blanco').ritmo).toBe('sube a blanco en 0,12 s antes del corte y se abre al plano siguiente en 0,3 s')
  })
  it('🔴 sin reglas de uso (principio de Emilio 23-dic): ni «cuándo sí/no», ni «solo en», ni «se usa cuando», ni «evita», ni «obligatorio»', () => {
    for (const id of CUATRO) {
      const texto = JSON.stringify(ficha(id)).toLowerCase()
      expect(texto, id).not.toMatch(/cu[aá]ndo (s[ií]|no)\b|\bsolo (en|se usa|si|cuando)\b|\bse usa (cuando|en|para)\b|\bevita|\bobligatori|\bno (lo )?uses\b|\bnunca\b/)
    }
  })
})

describe('S4-18 (1) · la mesa de video los VE (no solo sus nombres)', () => {
  const B = bibliotecaDelEstudio()
  it('🔴 el turno anuncia la clase «efecto» a pedido con su conteo, que sube con los 4', () => {
    const s = seccionDeLaBibliotecaDelEstudio(B)
    expect(s).toContain(`- \`efecto\` · efecto: ${CATALOGO_DE_EFECTOS.length} fichas`)
    expect(CATALOGO_DE_EFECTOS.length).toBe(46)
  })
  it('🔴 `pedir_estudio` por clase: una línea por cada uno, con su nombre y lo que logra', () => {
    const r = respuestaDelEstudio({ clases: ['efecto'] }, B)
    expect(r.ok).toBe(true)
    const texto = r.ok ? r.texto : ''
    for (const id of CUATRO) {
      const f = ficha(id)
      expect(texto, id).toContain(`- \`${id}\` · ${f.nombre} (efecto): ${f.que_logra[0]}`)
    }
  })
  it('🔴 `pedir_estudio` por id: la ficha entera, con cómo se ve, cuánto dura y los ejemplos', () => {
    const r = respuestaDelEstudio({ ids: CUATRO }, B)
    expect(r.ok).toBe(true)
    const texto = r.ok ? r.texto : ''
    for (const id of CUATRO) {
      const f = ficha(id)
      const legible = fichaLegiblePorId(id)!
      expect(texto, id).toContain(legible)
      for (const x of [...f.como_se_ve, f.ritmo!, ...f.ejemplos, ...f.riesgos]) expect(legible, `${id}: ${x}`).toContain(x)
    }
  })
})

describe('S4-18 (1) · del guion a los segundos reales', () => {
  it('🔴 glitch y destello centrados en el corte con el plano siguiente; brillo a mitad del plano; texto con glitch al empezar, con su palabra', () => {
    const r = efectosEncimaDeLaPieza([
      plano(1, 0, 4, { id: 'glitch_en_el_corte' }, { id: 'texto_con_glitch', dato: 'OFERTA DE HOY' }),
      plano(2, 4, 7, { id: 'Destello blanco' }, { id: 'brillo_que_cruza' }),
      plano(3, 7, 10),
    ], 10, true)
    expect(r.avisos).toEqual([])
    expect(r.efectos).toEqual([
      { id: 'glitch_en_el_corte', desde: 4 - GLITCH_ANTES_DEL_CORTE, hasta: 4 + GLITCH_DESPUES_DEL_CORTE },
      { id: 'texto_con_glitch', desde: 0, hasta: 1.5, texto: 'OFERTA DE HOY' },
      { id: 'destello_blanco', desde: 7 - DESTELLO_ANTES_DEL_CORTE, hasta: 7 + DESTELLO_DESPUES_DEL_CORTE },
      { id: 'brillo_que_cruza', desde: 5, hasta: 6 },
    ])
    // y los validados por el motor salen iguales (los golpes duran menos que el mínimo de los demás, a propósito)
    expect(efectosEncimaValidos(r.efectos, 10, true)).toEqual([...r.efectos].sort((a, b) => a.desde - b.desde))
  })
  it('🔴 nada se adivina: en el último plano no hay corte; sin video no hay glitch; sin palabra o con una que no cabe, el texto no va', () => {
    const r = efectosEncimaDeLaPieza([
      plano(1, 0, 3, { id: 'glitch_en_el_corte' }, { id: 'texto_con_glitch' }),
      plano(2, 3, 6, { id: 'texto_con_glitch', dato: 'una frase que ya no cabe' }, { id: 'destello_blanco' }, { id: 'glitch_en_el_corte' }),
    ], 6, false)
    expect(r.efectos).toEqual([])
    expect(r.avisos).toEqual([
      'plano 1: «Glitch en el corte» no se dibuja: mezcla las dos tomas del corte y esta pieza no tiene video',
      'plano 1: «Texto con glitch» no se dibuja: el efecto no dice qué palabra («dato: …»)',
      'plano 2: «Texto con glitch» no se dibuja: el texto pasa de 18 letras y no cabe en una línea',
      'plano 2: «Destello blanco» no se dibuja: va en el corte con el plano siguiente y este es el último plano',
      'plano 2: «Glitch en el corte» no se dibuja: va en el corte con el plano siguiente y este es el último plano',
    ])
  })
  it('🔴 el camino real: la palabra del «dato:» de la hoja llega al texto con glitch', () => {
    expect(LLEVAN_SU_PALABRA.has('texto_con_glitch')).toBe(true)
    const hoja = [
      '## Plano 1 · 0–4 s', 'Se ve: el local abierto', 'Efecto: Texto con glitch · dato: NUEVO; Glitch en el corte',
      '## Plano 2 · 4–8 s', 'Se ve: la vitrina', 'Efecto: Brillo que cruza', '## Pie', 'Ven hoy', '## Etiquetas', '#local',
    ].join('\n')
    const g = traducirGuion(hoja)
    expect(g.planos).toHaveLength(2)
    const planos = g.planos.map((p, i) => plano(i + 1, i * 4, i * 4 + 4, ...(p.efectos ?? [])))
    const r = efectosEncimaDeLaPieza(planos, 8, true)
    expect(r.avisos).toEqual([])
    expect(r.efectos.map((e) => [e.id, e.texto ?? null])).toEqual([['texto_con_glitch', 'NUEVO'], ['glitch_en_el_corte', null], ['brillo_que_cruza', null]])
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

describe('S4-18 (1) · el documento y su reloj', () => {
  const marca = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'Taller El Pistón' }, 'semilla')
  const base = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
    ancho: 720, alto: 1280, segundos: 10, video: 'unido.mp4', logo: null, firma: 'Taller El Pistón', diseno: marca, textos: [], cierre: null, ...o,
  })
  const efectos: EfectoEncima[] = [
    { id: 'texto_con_glitch', desde: 0, hasta: 1.5, texto: 'NUEVO<b>' },
    { id: 'glitch_en_el_corte', desde: 3.8, hasta: 4.2 },
    { id: 'brillo_que_cruza', desde: 5, hasta: 6 },
    { id: 'destello_blanco', desde: 6.88, hasta: 7.3 },
  ]
  it('🔴 las capas: bandas del glitch (cada una su copia del video, con id propio) sobre el video; lo demás encima; el texto escapado', () => {
    const h = htmlDeVideo(base({ efectos_encima: efectos }), [])
    const videos = [...h.matchAll(/<video[^>]*>/g)].map((m) => /\sid="([^"]+)"/.exec(m[0])?.[1] ?? null)
    expect(videos).toHaveLength(1 + BANDAS_DEL_GLITCH)
    expect(new Set(videos).size).toBe(videos.length)
    expect(videos.every((x) => x !== null)).toBe(true)
    expect(h).toContain('class="ef-capa ef-destello"')
    expect(h).toContain('class="ef-capa ef-brillo"')
    expect(h).toContain('NUEVO&lt;b&gt;')
    expect(h).not.toContain('NUEVO<b>')
  })
  it('🔴 sin video no van las bandas (el resto sí)', () => {
    const h = htmlDeVideo(base({ video: '', fondo_pintado: { color: '#112233' }, efectos_encima: efectos }), [])
    expect(h).not.toContain('class="ef-banda"')
    expect(h).toContain('class="ef-capa ef-destello"')
  })
  it('🔴 el reloj: cada capa en su estado del segundo t; fuera de su tramo, oculta', () => {
    const { linea, estilos } = pagina(htmlDeVideo(base({ efectos_encima: efectos }), []))
    linea.seek(0.2) // texto limpio, sin copias
    expect(estilos.ef1.opacity).toBe('1')
    expect(estilos['ef1-r'].opacity).toBe('0')
    linea.seek(0.7) // texto temblando: copias roja y cian
    expect(estilos['ef1-r'].opacity).toBe('1')
    expect(estilos['ef1-c'].opacity).toBe('1')
    linea.seek(4) // glitch en el corte: las bandas visibles, recortadas y corridas al máximo
    for (let i = 1; i <= BANDAS_DEL_GLITCH; i++) {
      expect(estilos[`ef2-g-${i}`].opacity).toBe('1')
      expect(estilos[`ef2-g-${i}`].clipPath).toMatch(/^inset\([\d.]+% 0 [\d.]+% 0\)$/)
      expect(estilos[`ef2-g-${i}`].transform).toMatch(/^translateX\(-?[\d.]+px\)$/)
    }
    expect(estilos.ef1.opacity).toBe('0')
    linea.seek(4.3)
    expect(estilos['ef2-g-1'].opacity).toBe('0')
    linea.seek(5.5) // brillo a mitad de su cruce
    expect(estilos.ef3.opacity).toBe('1')
    expect(estilos['ef3-b'].transform).toBe('translateX(360px) rotate(15deg)')
    linea.seek(7) // destello en el corte: blanco entero
    expect(Number(estilos.ef4.opacity)).toBeGreaterThan(0.99)
    linea.seek(7.29)
    expect(Number(estilos.ef4.opacity)).toBeLessThan(0.01)
    expect(estilos.ef3.opacity).toBe('0')
  })
  it('🔴 el «azar» del glitch es fijo por cuadro: el mismo segundo da el mismo dibujo; dos cuadros distintos, distinto', () => {
    expect(MOTOR_DE_LOS_EFECTOS).not.toMatch(/Math\.random|Date|performance|setTimeout|setInterval|requestAnimationFrame|fetch/)
    const html = htmlDeVideo(base({ efectos_encima: efectos }), [])
    const a = pagina(html), b = pagina(html)
    a.linea.seek(3.9); b.linea.seek(3.9)
    expect(a.estilos['ef2-g-1']).toEqual(b.estilos['ef2-g-1'])
    const uno = { ...a.estilos['ef2-g-1'] }
    a.linea.seek(3.95)
    expect(a.estilos['ef2-g-1'].clipPath).not.toBe(uno.clipPath)
  })
})
