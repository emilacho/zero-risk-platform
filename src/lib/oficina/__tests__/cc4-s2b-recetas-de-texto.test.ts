/**
 * 2-dic · «súmale todo» parte 2b · las recetas de TEXTO de Bang Motion (CC4 · DALE de Emilio 1-dic 08:07Z · US$ 0).
 *  · letra por letra, tipeo, resaltar la palabra y contador: mueven PIEZAS del texto del plano (letras o palabras con su propio id);
 *  · un texto se parte solo si una animación válida lo pide: sin eso la composición sale igual que siempre;
 *  · el contador sube una cifra que el texto YA dice y termina escribiéndola exactamente igual; sin cifra no va y se avisa;
 *  · la palabra a resaltar es la del dato del efecto: sin dato, o si no está en el texto, no va y se avisa;
 *  · una receta de texto por texto. Dos clientes de rubros distintos (panadería, taller).
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import type { AnimacionDeCapa } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import { animacionesValidas } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import { cifraDeLaPalabra, cuantasPiezas, escribirCifra, htmlEnPiezas } from '../../../../packages/carousel-engine/src/texto-en-piezas'
import type { FontEntry } from '../../../../packages/carousel-engine/src'
import { CATALOGO_DE_EFECTOS, DE_BANG_MOTION, EFECTOS_QUE_SE_DIBUJAN, efectoPorNombre } from '../video/efectos'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'
import { movimientosDeLaPieza, SEGUNDOS_DEL_REGRESO, type CapaDeTextoDibujada, type PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { traducirGuion } from '../video/guion'
import { planosParaComponer } from '../orquestador-video'

const NL = String.fromCharCode(10)
const R = SEGUNDOS_DEL_REGRESO
const r4 = (n: number) => Math.round(n * 10000) / 10000
const FUENTES: FontEntry[] = [{ name: 'Inter', data: new Uint8Array([1, 2, 3]).buffer, weight: 400, style: 'normal' }]
const DISENO = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'marca' }, 'semilla-1')
const pedido = (texto: string, animaciones?: AnimacionDeCapa[]): PedidoDeVideoCompuesto => ({
  ancho: 720, alto: 1280, segundos: 8, video: 'unido.mp4', logo: null, firma: 'marca', diseno: DISENO,
  textos: [{ desde: 0, hasta: 4, texto }], cierre: null, ...(animaciones ? { animaciones } : {}),
})
const anim = (capa: string, propiedad: AnimacionDeCapa['propiedad'], de = 0, a = 1, desde = 0, hasta = 1): AnimacionDeCapa => ({ capa, propiedad, desde, hasta, de, a, curva: 'lineal' })

/** corre el `<script>` en una página falsa armada con los ids del documento (con su texto y su `data-cifra`) */
function pagina(html: string) {
  const m = /<script>([\s\S]*)<\/script>/.exec(html)
  if (!m) throw new Error('sin línea')
  const els: Record<string, { style: Record<string, string>; textContent: string; getAttribute: (n: string) => string | null }> = {}
  const des = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  for (const x of html.matchAll(/<span id="([^"]+)" class="pz"(?: data-cifra="([^"]*)")?>([^<]*)<\/span>/g)) {
    const cifra = x[2] === undefined ? null : des(x[2])
    els[x[1]] = { style: {}, textContent: des(x[3]), getAttribute: (n) => (n === 'data-cifra' ? cifra : null) }
  }
  const window: { __timelines?: Record<string, { seek: (t?: number) => unknown }> } = {}
  const document = { getElementById: (id: string) => els[id] ?? null }
  new Function('window', 'document', m[1])(window, document)
  return { linea: window.__timelines!.main, els }
}

describe('«súmale todo» 2b · la cifra se vuelve a escribir igual', () => {
  it('🔴 lee el separador de miles, los decimales y lo de antes y después', () => {
    expect(cifraDeLaPalabra('1.200')).toEqual({ valor: 1200, formato: { pre: '', post: '', miles: '.', decimal: '', decimales: 0 } })
    expect(cifraDeLaPalabra('1,200')?.valor).toBe(1200)
    expect(cifraDeLaPalabra('1,5')).toEqual({ valor: 1.5, formato: { pre: '', post: '', miles: '', decimal: ',', decimales: 1 } })
    expect(cifraDeLaPalabra('$49,90')).toEqual({ valor: 49.9, formato: { pre: '$', post: '', miles: '', decimal: ',', decimales: 2 } })
    expect(cifraDeLaPalabra('35%')).toEqual({ valor: 35, formato: { pre: '', post: '%', miles: '', decimal: '', decimales: 0 } })
    expect(cifraDeLaPalabra('1.234.567,89')).toEqual({ valor: 1234567.89, formato: { pre: '', post: '', miles: '.', decimal: ',', decimales: 2 } })
    expect(cifraDeLaPalabra('«12345»')?.valor).toBe(12345)
  })
  it('🔴 lo que no se podría escribir igual no es cifra: ceros adelante, grupos raros, más de 4 decimales, letras en medio, demasiado grande', () => {
    for (const w of ['01', '1.2.3', '12,34567', '2x1', 'hola', '', '1,20,000', '9.999.999.999.999'])
      expect(cifraDeLaPalabra(w), w).toBeNull()
  })
  it('🔴 escribirCifra devuelve la palabra original con su valor (ida y vuelta)', () => {
    for (const w of ['1.200', '$49,90', '35%', '1.234.567,89', '7', '0,5'])
      expect(escribirCifra(cifraDeLaPalabra(w)!.valor, cifraDeLaPalabra(w)!.formato)).toBe(w)
  })
})

describe('«súmale todo» 2b · el texto en piezas', () => {
  it('🔴 por letras: un id por letra (sin espacios ni saltos), agrupadas por palabra; los saltos de línea se conservan', () => {
    expect(cuantasPiezas(`Pan hoy${NL}ya`, 'letras')).toBe(8)
    expect(htmlEnPiezas('texto-1', `Pa y${NL}<b`, 'letras')).toBe('<span class="grupo"><span id="texto-1-l-1" class="pz">P</span><span id="texto-1-l-2" class="pz">a</span></span> <span class="grupo"><span id="texto-1-l-3" class="pz">y</span></span><br><span class="grupo"><span id="texto-1-l-4" class="pz">&lt;</span><span id="texto-1-l-5" class="pz">b</span></span>')
  })
  it('🔴 por palabras: un id por palabra; la que tiene cifra lleva su formato', () => {
    expect(cuantasPiezas('1.200 clientes felices', 'palabras')).toBe(3)
    expect(htmlEnPiezas('texto-2', '1.200 clientes', 'palabras')).toBe('<span id="texto-2-p-1" class="pz" data-cifra="{&quot;pre&quot;:&quot;&quot;,&quot;post&quot;:&quot;&quot;,&quot;miles&quot;:&quot;.&quot;,&quot;decimal&quot;:&quot;&quot;,&quot;decimales&quot;:0}">1.200</span> <span id="texto-2-p-2" class="pz">clientes</span>')
  })
})

describe('«súmale todo» 2b · la composición parte el texto solo si hace falta', () => {
  const sin = htmlDeVideo(pedido('Pan hoy'), FUENTES)
  it('🔴 sin animaciones de piezas: igual que siempre (pieza que no existe, cifra en palabra sin cifra o en la cámara)', () => {
    expect(sin).not.toContain('class="pz"')
    expect(sin).not.toContain('.pz{')
    for (const a of [[anim('texto-1-l-99', 'opacidad')], [anim('texto-1-p-1', 'cifra', 0, 5)], [anim('texto-2-l-1', 'opacidad')], [anim('texto-1-l-1', 'opacidad', 0, 1, 2, 2)]])
      expect(htmlDeVideo(pedido('Pan hoy', a), FUENTES), JSON.stringify(a)).toBe(sin)
    const conCamara = htmlDeVideo(pedido('Pan hoy', [anim('camara', 'cifra', 0, 5), anim('camara', 'escala', 1, 1.1)]), FUENTES)
    expect(conCamara).not.toContain('"propiedad"')
    expect(conCamara).not.toContain('cifra":[')
    expect(conCamara).not.toContain('class="pz"')
  })
  it('🔴 una animación de una letra parte el texto en letras (y suma su estilo); las letras ganan a las palabras', () => {
    const h = htmlDeVideo(pedido('Pan hoy', [anim('texto-1-l-2', 'opacidad'), anim('texto-1-p-1', 'escala', 1, 1.2)]), FUENTES)
    expect(h).toContain('<span id="texto-1-l-2" class="pz">a</span>')
    expect(h).not.toContain('texto-1-p-1')
    expect(h).toContain('.pz{display:inline-block}.grupo{display:inline-block;white-space:nowrap}</style>')
  })
  it('🔴 el motor: al cargar la letra ya está oculta; la cifra arranca en cero y termina exactamente como la escribió el guion', () => {
    const l = pagina(htmlDeVideo(pedido('Pan hoy', [anim('texto-1-l-1', 'opacidad', 0, 1, 1, 2)]), FUENTES))
    expect(l.els['texto-1-l-1'].style.opacity).toBe('0')
    const c = pagina(htmlDeVideo(pedido('Hoy $1.249,90 menos', [{ ...anim('texto-1-p-2', 'cifra', 0, 1249.9, 0, 2), curva: 'lineal' }]), FUENTES))
    expect(c.els['texto-1-p-2'].textContent).toBe('$0,00')
    c.linea.seek(1)
    expect(c.els['texto-1-p-2'].textContent).toBe('$624,95')
    c.linea.seek(8)
    expect(c.els['texto-1-p-2'].textContent).toBe('$1.249,90')
  })
})

const textos = (texto: string, desde = 0, hasta = 4): CapaDeTextoDibujada[] => [{ desde, hasta, texto }]
const plano = (n: number, desde: number, hasta: number, ...efs: Array<string | { id: string; dato?: string }>): PlanoConMovimiento =>
  ({ n, desde, hasta, efectos: efs.map((e) => (typeof e === 'string' ? { id: e } : e)) })
const resumen = (m: ReturnType<typeof movimientosDeLaPieza>) => m.animaciones.map((a) => `${a.capa}:${a.propiedad}:${a.desde}-${a.hasta}:${a.de}→${a.a}:${a.curva}`)

describe('«súmale todo» 2b · las cuatro recetas en el catálogo', () => {
  it('🔴 cuatro de texto, después de las de cámara, con su nombre y el del original; todas se dibujan', () => {
    expect(DE_BANG_MOTION.slice(5).map((r) => [r.id, r.nombre_del_reel])).toEqual([['letra_por_letra', 'Letter by letter'], ['tipeo', 'Typewriter'], ['resaltar_la_palabra', 'Highlight word'], ['contador', 'Counter']])
    expect(CATALOGO_DE_EFECTOS.slice(-8, -4).map((r) => r.id)).toEqual(['letra_por_letra', 'tipeo', 'resaltar_la_palabra', 'contador']) // 23-dic · S4-18 (1): detrás, los 4 del registro
    expect(['letra_por_letra', 'tipeo', 'resaltar_la_palabra', 'contador'].every((id) => EFECTOS_QUE_SE_DIBUJAN.has(id))).toBe(true)
    expect(['Typewriter', 'contador', 'Resaltar la palabra', 'letter by letter'].map((x) => efectoPorNombre(x)?.id)).toEqual(['tipeo', 'contador', 'resaltar_la_palabra', 'letra_por_letra'])
  })
  it('🔴 cada una con su ficha; el contador y resaltar dicen que su dato sale de la propia pieza', () => {
    for (const id of ['letra_por_letra', 'tipeo', 'resaltar_la_palabra', 'contador']) expect(FICHAS_DE_EFECTOS.find((f) => f.id === id)?.pide.ayuda.length, id).toBeGreaterThan(0)
    expect(FICHAS_DE_EFECTOS.find((f) => f.id === 'contador')!.pide.duro).toEqual(['la cifra: tiene que estar en la propia pieza (lo que de verdad sale en ella); sin ese dato el efecto no va (no se inventa)'])
    expect(FICHAS_DE_EFECTOS.find((f) => f.id === 'resaltar_la_palabra')!.pide.duro).toEqual(['la palabra a resaltar: tiene que estar en la propia pieza (lo que de verdad sale en ella); sin ese dato el efecto no va (no se inventa)'])
    expect(FICHAS_DE_EFECTOS.find((f) => f.id === 'tipeo')!.fuente).toBe('recetas de cámara y de texto de Bang Motion (MIT, reescritas) («Typewriter») · catálogo M4c (`video/efectos.ts`)')
  })
})

describe('«súmale todo» 2b · de la receta al movimiento', () => {
  it('🔴 letra por letra: cada letra aparece y sube en 0,3 s, escalonadas en 0,8 s', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 4, 'letra_por_letra')], textos('Pan hoy'))
    expect(resumen(m).filter((x) => x.includes(':opacidad:'))).toEqual([0, 1, 2, 3, 4, 5].map((i) => `texto-1-l-${i + 1}:opacidad:${r4(i * 0.1)}-${r4(i * 0.1 + 0.3)}:0→1:sale`))
    expect(resumen(m).filter((x) => x.includes(':mover_y:'))[5]).toBe('texto-1-l-6:mover_y:0.5-0.8:0.02→0:sale')
    expect(m.dibujados).toEqual([{ n: 1, id: 'letra_por_letra' }])
  })
  it('🔴 tipeo: una letra cada 0,06 s, de golpe; un texto largo se acelera para caber en el 60 % del texto', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 4, 'tipeo')], textos('Ya')))).toEqual([`texto-1-l-1:opacidad:0-${r4(R)}:0→1:lineal`, `texto-1-l-2:opacidad:0.06-${r4(0.06 + R)}:0→1:lineal`])
    const largo = movimientosDeLaPieza([plano(1, 0, 1, 'tipeo')], textos('x'.repeat(20), 0, 1))
    expect(largo.animaciones.at(-1)!.desde).toBe(r4((19 * 0.6) / 20))
  })
  it('🔴 resaltar la palabra: la del dato (sin importar mayúsculas ni tildes); sin dato o si el dato no está, no va y se avisa', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 4, { id: 'resaltar_la_palabra', dato: 'GRATIS' })], textos('Envío gratis hoy')))).toEqual(['texto-1-p-2:escala:0.3-0.65:1→1.2:sale'])
    expect(movimientosDeLaPieza([plano(1, 0, 4, { id: 'resaltar_la_palabra', dato: 'envio' })], textos('Envío gratis hoy')).animaciones[0].capa).toBe('texto-1-p-1')
    const sinDato = movimientosDeLaPieza([plano(1, 0, 4, 'resaltar_la_palabra'), plano(2, 4, 8, { id: 'resaltar_la_palabra', dato: ' ¡! ' })], [...textos('Abrimos el domingo'), { desde: 4, hasta: 8, texto: 'Ven' }])
    expect(sinDato.animaciones).toEqual([])
    expect(sinDato.avisos).toEqual(['plano 1: «Resaltar la palabra» no se dibuja: el efecto no dice qué palabra resaltar («dato: la palabra»)', 'plano 2: «Resaltar la palabra» no se dibuja: el efecto no dice qué palabra resaltar («dato: la palabra»)'])
    const no = movimientosDeLaPieza([plano(1, 0, 4, { id: 'resaltar_la_palabra', dato: 'lunes' })], textos('Abrimos el domingo'))
    expect(no.animaciones).toEqual([])
    expect(no.avisos).toEqual(['plano 1: «Resaltar la palabra» no se dibuja: «lunes» no está en el texto del plano'])
  })
  it('🔴 contador: la primera cifra del texto sube de 0 a su valor en 1,2 s; sin cifra no va y se avisa', () => {
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 4, 'contador')], textos('Más de 1.200 clientes')))).toEqual(['texto-1-p-3:cifra:0-1.2:0→1200:sale'])
    // un texto corto: el contador cabe en el 60 % del texto (1 s → 0,6 s), nunca lo pasa
    expect(resumen(movimientosDeLaPieza([plano(1, 0, 1, 'contador')], textos('35%', 0, 1)))).toEqual(['texto-1-p-1:cifra:0-0.6:0→35:sale'])
    const sinCifra = movimientosDeLaPieza([plano(1, 0, 4, 'contador')], textos('Muchos clientes'))
    expect(sinCifra.avisos).toEqual(['plano 1: «Contador» no se dibuja: el texto del plano no tiene una cifra que se pueda contar'])
  })
  it('🔴 sin texto, o con un texto que dura muy poco, no va y se avisa', () => {
    expect(movimientosDeLaPieza([plano(1, 0, 4, 'tipeo')], []).avisos).toEqual(['plano 1: «Tipeo» no se dibuja: el plano no tiene texto en pantalla'])
    expect(movimientosDeLaPieza([plano(1, 0, 4, 'tipeo')], textos('Ya', 3.95, 4)).avisos).toEqual(['plano 1: «Tipeo» no se dibuja: el texto del plano dura demasiado poco'])
  })
  it('🔴 🟡 de CC5 (x3) · un texto en blanco cuenta como sin texto: no se dibuja, se avisa y no toma el texto', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 2, 'letra_por_letra'), plano(2, 2, 4, 'tipeo')], textos(' ' + NL + '  '))
    expect(m.dibujados).toEqual([])
    expect(m.animaciones).toEqual([])
    expect(m.avisos).toEqual([
      'plano 1: «Letra por letra» no se dibuja: el plano no tiene texto en pantalla',
      'plano 2: «Tipeo» no se dibuja: el plano no tiene texto en pantalla',
    ])
  })
  it('🔴 una receta de texto por texto (en el mismo plano o en otro que comparte el texto); convive con la cámara', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 2, 'palabra_gigante', 'tipeo', 'contador'), plano(2, 2, 4, 'letra_por_letra')], textos('1.200 hoy'))
    expect(m.dibujados).toEqual([{ n: 1, id: 'palabra_gigante' }, { n: 1, id: 'tipeo' }])
    expect(m.avisos).toEqual([
      'plano 1: «Contador» no se dibuja: ese texto ya hace «Tipeo» (va una sola por texto)',
      'plano 2: «Letra por letra» no se dibuja: ese texto ya hace «Tipeo» (va una sola por texto)',
    ])
  })
  it('🔴 todo lo que arman las recetas de texto pasa la validación de la línea (con las piezas que el texto tiene)', () => {
    const t = textos('Envío gratis 35%')
    for (const id of ['letra_por_letra', 'tipeo', 'resaltar_la_palabra', 'contador']) {
      const m = movimientosDeLaPieza([plano(1, 0, 4, id === 'resaltar_la_palabra' ? { id, dato: 'gratis' } : id)], t)
      expect(m.animaciones.length, id).toBeGreaterThan(0)
      const modo = id === 'letra_por_letra' || id === 'tipeo' ? 'letras' : 'palabras'
      const ids = new Set(Array.from({ length: cuantasPiezas(t[0].texto!, modo) }, (_, k) => `texto-1-${modo === 'letras' ? 'l' : 'p'}-${k + 1}`))
      expect(animacionesValidas(m.animaciones, ids, 8), id).toHaveLength(m.animaciones.length)
    }
  })
})

describe.each([['panadería', 'Panadería La Espiga', 'Más de 1.200 panes'], ['taller', 'Taller El Pistón', 'Garantía de 12 meses']])('«súmale todo» 2b · el camino real · %s', (_r, marca, texto) => {
  const diseno = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: marca }, 'semilla')
  const entrada = (planos: EntradaDelVideoCompuesto['planos']): EntradaDelVideoCompuesto => ({
    planos, clips: [{ n: 1, cortar_a_s: 3.5 }, { n: 2, cortar_a_s: 4 }], relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4', logo: null, firma: marca, diseno, subtitulos: null,
  })
  it('🔴 «Efecto: Contador» del guion: el pedido trae la cifra y el documento la escribe igual al terminar', () => {
    const g = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: el mostrador', `Texto en pantalla: ${texto}`, 'Efecto: Contador', '## Plano 2 · 4–8 s', 'Se ve: la puerta', '## Pie', 'Ven', '## Etiquetas', '#hoy'].join(NL))
    const a = armarVideoCompuesto(entrada(planosParaComponer(g)))
    if (!a.ok) throw new Error(a.motivo)
    const cifra = texto.split(' ').find((w) => cifraDeLaPalabra(w))!
    expect(a.pedido.animaciones).toEqual([{ capa: `texto-1-p-${texto.split(' ').indexOf(cifra) + 1}`, propiedad: 'cifra', desde: 0, hasta: 1.2, de: 0, a: cifraDeLaPalabra(cifra)!.valor, curva: 'sale' }])
    const p = pagina(htmlDeVideo(a.pedido, FUENTES))
    const id = a.pedido.animaciones![0].capa
    expect(p.els[id].textContent).toMatch(/^0/)
    p.linea.seek(3)
    expect(p.els[id].textContent).toBe(cifra)
  })
  it('🔴 «Efecto: Resaltar la palabra · dato: …» del guion llega como la escala de esa palabra', () => {
    const palabra = texto.split(' ').at(-1)!
    const g = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: el mostrador', `Texto en pantalla: ${texto}`, `Efecto: Resaltar la palabra · dato: ${palabra}`, '## Plano 2 · 4–8 s', 'Se ve: la puerta', '## Pie', 'Ven', '## Etiquetas', '#hoy'].join(NL))
    const a = armarVideoCompuesto(entrada(planosParaComponer(g)))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.animaciones?.map((x) => `${x.capa}:${x.propiedad}`)).toEqual([`texto-1-p-${texto.split(' ').length}:escala`])
    expect(htmlDeVideo(a.pedido, FUENTES)).toContain(`<span id="texto-1-p-${texto.split(' ').length}" class="pz">${palabra}</span>`)
  })
})
