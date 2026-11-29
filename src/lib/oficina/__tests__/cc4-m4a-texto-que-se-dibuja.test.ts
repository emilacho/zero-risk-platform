/**
 * 29-nov · Sprint 3 · M4a (CC4 · GO Lenovo) · EL TEXTO QUE SE DIBUJA. La mesa escribió el «Texto en pantalla» del reel de prueba como un director:
 * «Playa. · Caveat Regular · turquesa #51d4b4 · 56 px · centrado en ambos ejes · zona segura Reels (fuera de los 200 px superiores…)», «ninguno»,
 * «Línea 1: … / Línea 2: …» y «entra en s7 exacto, sale en s9». Encendida tal cual, la composición dibujaba todo eso. Ahora:
 * solo las palabras, sus líneas y sus segundos dentro del plano; lo de diseño se descarta con un aviso (lo pone el manual). Y en vertical,
 * como mucho 4 palabras por bloque de subtítulo. Las formas de las pruebas son las del registro real (encargo 2a4bf4b5, propuestas 1–3), con textos neutros.
 */
import { describe, expect, it } from 'vitest'
import { avisoDeDiseno, esMarcaInequivoca, esPalabraDudosa, leerTextoEnPantalla } from '../video/texto-en-pantalla'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { disenoDeAnuncio } from '../composicion'
import { traducirGuion } from '../video/guion'
import { agruparPalabras, PALABRAS_MAX_EN_VERTICAL, type PalabraConTiempo } from '../video/subtitulos'
import { esVertical } from '../video/motor-composicion'
import { planosParaComponer } from '../orquestador-video'
import { htmlDeVideo } from '../../../../packages/carousel-engine/src/video-html'

const DIRECTOR_1 = 'Playa. · Caveat Regular · turquesa #51d4b4 · 56 px · centrado en ambos ejes · zona segura Reels (fuera de los 200 px superiores y 250 px inferiores donde la app pone sus controles)'
const DIRECTOR_3 = 'del día. · Caveat Bold · turquesa #51d4b4 · 24 px · zona inferior · zona segura Reels · entra en s7 exacto, sale en s9'
const DIRECTOR_CLIP = 'del día. · Caveat Bold · turquesa #51d4b4 · 24 px · zona inferior · zona segura Reels · entra en s6 de la pieza completa (s5 de este clip), sale en s8 de la pieza (s7 de este clip)'
const DIRECTOR_LINEAS = 'Línea 1: del mismo mar. a tu casa. · Caveat Regular · turquesa #51d4b4 · 52 px · zona central superior / Línea 2: pide en tienda.ec · Inter Semi Bold · blanco · 52 px · zona central media / Línea 3: pagas al recibir. · Inter Regular · blanco · 38 px · bajo la línea 2 · canvas 1080 × 1920'

describe('M4a · leer el texto en pantalla: solo las palabras', () => {
  it('descarta tipografía, peso, color, tamaño, zona y medidas, y lo dice en un aviso', () => {
    const l = leerTextoEnPantalla(DIRECTOR_1, { desde: 0, hasta: 1 })
    expect(l.texto).toBe('Playa.')
    expect(l.entra_s).toBeNull()
    expect(l.sale_s).toBeNull()
    expect(l.descartado).toEqual(['Caveat Regular', 'turquesa #51d4b4', '56 px', 'centrado en ambos ejes', 'zona segura Reels'])
    expect(avisoDeDiseno(1, l)).toMatch(/^plano 1: el texto en pantalla traía indicaciones de diseño \(«Caveat Regular · turquesa #51d4b4 · 56 px · centrado en ambos ejes · zona segura Reels»\) que no se dibujan: .*manual/)
  })
  it('«ninguno», «nada», «sin texto», «—» = el plano no lleva texto (sin aviso)', () => {
    for (const v of ['ninguno', 'Ninguna.', 'nada', 'sin texto', 'no lleva texto', '—', '', null, undefined]) {
      const l = leerTextoEnPantalla(v)
      expect(l.texto).toBeNull()
      expect(avisoDeDiseno(2, l)).toBeNull()
    }
  })
  it('«Línea N: … / Línea M: …» = varias líneas, en orden, cada una sin su diseño', () => {
    const l = leerTextoEnPantalla(DIRECTOR_LINEAS, { desde: 16, hasta: 20 })
    expect(l.texto).toBe('del mismo mar. a tu casa.\npide en tienda.ec\npagas al recibir.')
    expect(l.descartado).toContain('blanco')
    expect(l.descartado).toContain('bajo la línea 2')
    expect(l.descartado).toContain('canvas 1080 × 1920')
    // una línea «ninguno» dentro de varias se quita; si todas lo son, no hay texto
    expect(leerTextoEnPantalla('Línea 1: Hola · 40 px / Línea 2: ninguno').texto).toBe('Hola')
    expect(leerTextoEnPantalla('Línea 1: ninguno / Línea 2: nada').texto).toBeNull()
    // un salto de línea también separa líneas
    expect(leerTextoEnPantalla('Uno · 40 px\nDos').texto).toBe('Uno\nDos')
  })
  it('«entra en s7, sale en s9» dentro de un plano 5–9 de la pieza = de 2 s a 4 s del plano', () => {
    const l = leerTextoEnPantalla(DIRECTOR_3, { desde: 5, hasta: 9 })
    expect(l.texto).toBe('del día.')
    expect([l.entra_s, l.sale_s]).toEqual([2, 4])
  })
  it('«(s5 de este clip)» manda sobre el segundo de la pieza; un número que no cabe en la pieza se cuenta desde el plano', () => {
    const l = leerTextoEnPantalla(DIRECTOR_CLIP, { desde: 1, hasta: 12 })
    expect([l.entra_s, l.sale_s]).toEqual([5, 7])
    expect(leerTextoEnPantalla('Hola · entra en s1, sale en s3', { desde: 10, hasta: 15 })).toMatchObject({ texto: 'Hola', entra_s: 1, sale_s: 3 })
    // fuera del plano y más largo que él: no se inventa un tiempo
    expect(leerTextoEnPantalla('Hola · entra en s40', { desde: 10, hasta: 15 })).toMatchObject({ entra_s: null })
    // una salida antes de la entrada se ignora (el texto dura hasta el fin del plano)
    expect(leerTextoEnPantalla('Hola · entra en s3, sale en s2', { desde: 0, hasta: 5 })).toMatchObject({ entra_s: 3, sale_s: null })
  })
  it('el texto real que lleva « · » o palabras de color dentro de una frase se conserva', () => {
    expect(leerTextoEnPantalla('2x1 · solo hoy').texto).toBe('2x1 · solo hoy')
    expect(leerTextoEnPantalla('¿Hambre? · pide ya').texto).toBe('¿Hambre? · pide ya')
    expect(leerTextoEnPantalla('Ven al Bar Rojo').texto).toBe('Ven al Bar Rojo')
    expect(leerTextoEnPantalla('El viernes negro llega').texto).toBe('El viernes negro llega')
    expect(esPalabraDudosa('rojo')).toBe(true)
    expect(esPalabraDudosa('Ven al Bar Rojo')).toBe(false)
    expect(esMarcaInequivoca('rojo')).toBe(false)
    expect(esMarcaInequivoca('turquesa #51d4b4')).toBe(true)
  })
  // 🔴 CC6 29-nov (#1297): frases de anuncio comunes que el filtro viejo borraba ENTERAS
  it.each([
    'Black Friday',
    'Coca-Cola Light',
    '¡Arriba Ecuador!',
    'Tacos al centro de Quito',
    'Nuevo sabor Regular y Grande',
    'Sale el pan a las 7',
    'Rojo',
    'Oferta (pieza única)',
  ])('el texto de anuncio «%s» llega entero y sin aviso', (frase) => {
    const l = leerTextoEnPantalla(frase, { desde: 0, hasta: 4 })
    expect(l.texto).toBe(frase)
    expect(l.descartado).toEqual([])
    expect(avisoDeDiseno(1, l)).toBeNull()
  })
  // 🟡 t6 de CC6 · un porcentaje es texto de anuncio, nunca una medida
  it('«Hasta 50% off» llega entero, y junto a una medida solo se quita la medida', () => {
    expect(leerTextoEnPantalla('Hasta 50% off', { desde: 0, hasta: 4 })).toMatchObject({ texto: 'Hasta 50% off', descartado: [] })
    expect(leerTextoEnPantalla('50%', { desde: 0, hasta: 4 }).texto).toBe('50%')
    // pegado a una letra («50%OFF») el «%» con límite de palabra sí haría de medida: debe llegar entero
    expect(leerTextoEnPantalla('50%OFF', { desde: 0, hasta: 4 })).toMatchObject({ texto: '50%OFF', descartado: [] })
    expect(leerTextoEnPantalla('Hasta 50% off · 48 px', { desde: 0, hasta: 4 })).toMatchObject({ texto: 'Hasta 50% off', descartado: ['48 px'] })
    expect(leerTextoEnPantalla('-30% · #ff0000', { desde: 0, hasta: 4 })).toMatchObject({ texto: '-30%', descartado: ['#ff0000'] })
  })
  it('una palabra dudosa solo se descarta en una línea con marca inequívoca, y nunca si es el primer tramo', () => {
    // con marca (#hex): «Black» como peso se descarta; la frase del primer tramo queda aunque diga «Black»
    expect(leerTextoEnPantalla('Black Friday · Inter Black · #000000').texto).toBe('Black Friday')
    expect(leerTextoEnPantalla('Oferta · Black · 56 px')).toMatchObject({ texto: 'Oferta', descartado: ['Black', '56 px'] })
    // sin marca inequívoca, «arriba» y «Rojo» son texto aunque vayan después de « · »
    expect(leerTextoEnPantalla('Oferta · arriba · Rojo').texto).toBe('Oferta · arriba · Rojo')
    // el tiempo inequívoco se lee y se descarta; la frase con «Sale … 7» queda
    expect(leerTextoEnPantalla('Sale el pan a las 7 · entra en s1', { desde: 0, hasta: 4 })).toMatchObject({ texto: 'Sale el pan a las 7', entra_s: 1 })
  })
  it('es idempotente: leer lo ya leído no cambia nada ni avisa', () => {
    for (const v of [DIRECTOR_1, DIRECTOR_3, DIRECTOR_LINEAS]) {
      const una = leerTextoEnPantalla(v, { desde: 0, hasta: 20 })
      const dos = leerTextoEnPantalla(una.texto, { desde: 0, hasta: 20 })
      expect(dos.texto).toBe(una.texto)
      expect(dos.descartado).toEqual([])
    }
  })
})

describe('M4a · el traductor del guion guarda solo las palabras y sus tiempos', () => {
  it('la hoja del director sale limpia, con avisos, y el plano sin texto no lleva texto', () => {
    const g = traducirGuion([
      '## Plano 1 · 0–5 s', 'Rol: captar', 'Se ve: la playa al amanecer', `Texto en pantalla: ${DIRECTOR_1}`,
      '## Plano 2 · 5–9 s', 'Rol: informar', 'Se ve: el plato servido', `Texto en pantalla: ${DIRECTOR_3}`,
      '## Plano 3 · 9–12 s', 'Rol: informar', 'Se ve: la mesa', 'Texto en pantalla: ninguno',
      '## Plano 4 · 12–15 s', 'Rol: llamado', 'Se ve: la puerta', `Texto en pantalla: ${DIRECTOR_LINEAS}`,
    ].join('\n'))
    expect(g.ok).toBe(true)
    const [p1, p2, p3, p4] = g.planos
    expect(p1.texto_en_pantalla).toBe('Playa.')
    expect(p1.texto_entra_s).toBeUndefined()
    expect(p2).toMatchObject({ texto_en_pantalla: 'del día.', texto_entra_s: 2, texto_sale_s: 4 })
    expect(p3.texto_en_pantalla).toBeUndefined()
    expect(p4.texto_en_pantalla).toBe('del mismo mar. a tu casa.\npide en tienda.ec\npagas al recibir.')
    const avisos = g.avisos.join(' | ')
    expect(avisos).toMatch(/plano 1: el texto en pantalla traía indicaciones de diseño/)
    expect(avisos).toMatch(/plano 4: el texto en pantalla traía indicaciones de diseño/)
    expect(avisos).not.toMatch(/plano 3: el texto/)
  })
  // 🟡 c4 de CC6 · el camino REAL: guion de la mesa → traductor → lo que el orquestador pasa a la composición → el pedido del render
  it('por el orquestador: los segundos del texto llegan a la composición (no se dibuja todo el plano)', () => {
    const g = traducirGuion([
      '## Plano 1 · 0–5 s', 'Rol: captar', 'Se ve: la playa', 'Texto en pantalla: Playa.',
      '## Plano 2 · 5–9 s', 'Rol: informar', 'Se ve: el plato', `Texto en pantalla: ${DIRECTOR_3}`,
    ].join('\n'))
    expect(g.ok).toBe(true)
    const planos = planosParaComponer(g)
    expect(planos[1]).toMatchObject({ n: 2, desde: 5, hasta: 9, texto_entra_s: 2, texto_sale_s: 4, texto_en_pantalla: 'del día.' })
    const a = armarVideoCompuesto(base({ planos, clips: [{ n: 1, cortar_a_s: 5 }, { n: 2, cortar_a_s: 4 }] }))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.textos).toEqual([{ desde: 0, hasta: 5, texto: 'Playa.' }, { desde: 7, hasta: 9, texto: 'del día.' }])
    expect(planosParaComponer(undefined)).toEqual([])
  })
})

const diseno = disenoDeAnuncio({ colors: { primary: '#1a0828', accent: '#51d4b4' }, fonts: { family: 'Inter' } }, 'semilla')
const base = (o: Partial<EntradaDelVideoCompuesto> = {}): EntradaDelVideoCompuesto => ({
  planos: [
    { n: 1, texto_en_pantalla: DIRECTOR_1, rol: 'captar', desde: 0, hasta: 5 },
    { n: 2, texto_en_pantalla: DIRECTOR_3, rol: 'informar', desde: 5, hasta: 9 },
    { n: 3, texto_en_pantalla: 'ninguno', rol: 'informar', desde: 9, hasta: 12 },
    { n: 4, texto_en_pantalla: DIRECTOR_LINEAS, rol: 'llamado', desde: 12, hasta: 16 },
  ],
  clips: [{ n: 1, cortar_a_s: 5 }, { n: 2, cortar_a_s: 4 }, { n: 3, cortar_a_s: 3 }, { n: 4, cortar_a_s: 4 }],
  relacion: '9:16', resolucion: '720p', nombre_del_video: 'video-unido.mp4',
  logo: 'data:image/png;base64,iVBORw0KGgo=', firma: '@marca', diseno, subtitulos: null,
  ...o,
})

describe('M4a · la composición dibuja solo las palabras, en sus segundos', () => {
  it('un guion guardado ANTES de M4a (texto sucio) se compone igual de limpio, con sus avisos', () => {
    const a = armarVideoCompuesto(base())
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.textos).toEqual([
      { desde: 0, hasta: 5, texto: 'Playa.' },
      // «entra en s7, sale en s9» de un plano 5–9 → de 7 a 9 en la pieza
      { desde: 7, hasta: 9, texto: 'del día.' },
    ])
    // el remate de 3 líneas: la primera es el titular y las demás la bajada
    expect(a.pedido.cierre).toMatchObject({ titular: 'del mismo mar. a tu casa.', bajada: 'pide en tienda.ec\npagas al recibir.' })
    expect(a.avisos.filter((x) => /indicaciones de diseño/.test(x))).toHaveLength(3)
    const html = htmlDeVideo(a.pedido, [])
    // lo DIBUJADO (el cuerpo; el color de la marca sí está en la hoja de estilo, como debe)
    const dibujado = html.slice(html.indexOf('</style>'))
    for (const basura of ['Caveat', '#51d4b4', '56 px', 'zona segura', 'ninguno', 'Línea 1', 'entra en']) expect(dibujado).not.toContain(basura)
    expect(html).toContain('pide en tienda.ec<br>pagas al recibir.')
  })
  it('el guion ya limpio (con sus segundos guardados) da el mismo pedido', () => {
    const limpio = base({ planos: [
      { n: 1, texto_en_pantalla: 'Playa.', rol: 'captar', desde: 0, hasta: 5 },
      { n: 2, texto_en_pantalla: 'del día.', rol: 'informar', desde: 5, hasta: 9, texto_entra_s: 2, texto_sale_s: 4 },
      { n: 3, rol: 'informar', desde: 9, hasta: 12 },
      { n: 4, texto_en_pantalla: 'del mismo mar. a tu casa.\npide en tienda.ec\npagas al recibir.', rol: 'llamado', desde: 12, hasta: 16 },
    ] })
    const a = armarVideoCompuesto(limpio)
    const b = armarVideoCompuesto(base())
    if (!a.ok || !b.ok) throw new Error('no armó')
    expect(a.pedido).toEqual(b.pedido)
    expect(a.avisos.filter((x) => /indicaciones de diseño/.test(x))).toEqual([])
  })
  it('un texto que sale ANTES de que termine el plano se va en su segundo (no dura todo el plano)', () => {
    const a = armarVideoCompuesto(base({ planos: [{ n: 1, texto_en_pantalla: 'Hoy · entra en s1, sale en s3', desde: 0, hasta: 5 }] }))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.textos[0]).toEqual({ desde: 1, hasta: 3, texto: 'Hoy' })
  })
  it('los segundos de entrada se recortan al corte REAL del clip (más corto que el guion)', () => {
    const a = armarVideoCompuesto(base({ clips: [{ n: 1, cortar_a_s: 5 }, { n: 2, cortar_a_s: 3 }, { n: 3, cortar_a_s: 3 }, { n: 4, cortar_a_s: 4 }] }))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.textos[1]).toEqual({ desde: 7, hasta: 8, texto: 'del día.' })
  })
  // 🟡 v3 de CC6 · el tamaño de letra sale de la línea MÁS LARGA, no del texto entero: dos líneas cortas no achican la letra
  it('con varias líneas, la letra tiene el tamaño de su línea más larga (igual que esa línea sola)', () => {
    const letra = (texto: string) => {
      const a = armarVideoCompuesto(base({ planos: [{ n: 1, texto_en_pantalla: texto, desde: 0, hasta: 5 }] }))
      if (!a.ok) throw new Error(a.motivo)
      const html = htmlDeVideo(a.pedido, [])
      const m = /id="texto-1"[^>]*style="[^"]*font-size:(\d+)px/.exec(html) ?? /font-size:(\d+)px[^"]*"[^>]*id="texto-1"/.exec(html)
      if (!m) throw new Error('no hallé la capa texto-1')
      return Number(m[1])
    }
    expect(letra('Ven hoy\nAbierto 24 h')).toBe(letra('Abierto 24 h'))
    // dos líneas de 30 letras: juntas (61) achicarían la letra; cada línea sola cabe en el tamaño mayor
    expect(letra('Abierto todos los días del año\nPide en la tienda de tu barrio')).toBe(letra('Abierto todos los días del año'))
    // y una sola línea larga sí la achica (la medida no es fija)
    expect(letra('Abierto todos los días del año de 9 a 18 h')).toBeLessThan(letra('Abierto 24 h'))
  })
  it('un texto de varias líneas sobre un plano se dibuja con sus saltos, escapado', () => {
    const a = armarVideoCompuesto(base({ planos: [{ n: 1, texto_en_pantalla: 'Línea 1: <b>uno</b> · 40 px / Línea 2: dos & tres', desde: 0, hasta: 5 }] }))
    if (!a.ok) throw new Error(a.motivo)
    expect(a.pedido.textos[0].texto).toBe('<b>uno</b>\ndos & tres')
    const html = htmlDeVideo(a.pedido, [])
    expect(html).toContain('&lt;b&gt;uno&lt;/b&gt;<br>dos &amp; tres')
  })
})

describe('M4a · subtítulos: en vertical, como mucho 4 palabras por bloque', () => {
  const palabras: PalabraConTiempo[] = 'una dos tres cuatro cinco seis siete ocho'.split(' ').map((texto, i) => ({ texto, desde: i * 0.3, hasta: i * 0.3 + 0.28 }))
  it('calma (hasta 6) en vertical queda en 4; en horizontal sigue en 6', () => {
    expect(PALABRAS_MAX_EN_VERTICAL).toBe(4)
    expect(agruparPalabras(palabras, 'calma', { vertical: true }).map((g) => g.palabras.length)).toEqual([4, 4])
    expect(agruparPalabras(palabras, 'calma').map((g) => g.palabras.length)).toEqual([6, 2])
    // alta (hasta 3) no sube
    expect(agruparPalabras(palabras, 'alta', { vertical: true }).map((g) => g.palabras.length)).toEqual([3, 3, 2])
  })
  it('vertical = más alto que ancho; lo ilegible cae en vertical (el formato por omisión)', () => {
    expect(esVertical('9:16')).toBe(true)
    expect(esVertical('4:5')).toBe(true)
    expect(esVertical('16:9')).toBe(false)
    expect(esVertical('1:1')).toBe(false)
    expect(esVertical('raro')).toBe(true)
  })
})
