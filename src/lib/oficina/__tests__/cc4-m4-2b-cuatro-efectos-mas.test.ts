/**
 * 29-dic · M4 (2b) · CC4 · ORDEN DE EMILIO 29-dic («terminar, conectar, probar y publicar»): que se dibujen los efectos con nombre que hoy no salen.
 * De los 10 del reel 17 que van ENCIMA del video (aprobados el 30-nov, «construye los 10 encima»), ya salían 5; aquí van 4 más, con el dibujo del
 * boceto del 21-dic (`raw/evidencia/2026-12-21-cc4-m4-1b-boceto-otros-cuatro/`): índice que corre, teclas que predicen, clavado en la letra y
 * portada de diario. El muro de publicaciones espera los datos de la cuenta del cliente (no hay conexión con la cuenta: no se inventa).
 * Detrás del interruptor `limites.video.efectos_encima` (APAGADO). US$ 0, puro. Se prueba con la vara de 3 eslabones:
 *  · el agente los VE: su ficha dice cómo se ven y cómo se piden (la forma del «dato:»), y `pedir_estudio` la devuelve entera;
 *  · alguien los LEE: de la hoja del guion (`traducirGuion`) a los segundos reales de la pieza, con su dato;
 *  · el documento y su reloj, ejecutados tal cual en una página falsa.
 */
import { describe, expect, it } from 'vitest'
import { bibliotecaDelEstudio, fichaLegiblePorId, respuestaDelEstudio } from '../biblioteca-del-estudio'
import { disenoDeAnuncio } from '../composicion'
import { frenosDeLosEfectos, LLEVAN_SU_PALABRA, partesDeLaPortada, partesDeLasTeclas } from '../video/efectos'
import { efectosEncimaDeLaPieza } from '../video/efectos-encima-de-la-pieza'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'
import { traducirGuion } from '../video/guion'
import type { PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { EFECTOS_ENCIMA, efectosEncimaValidos, MOTOR_DE_LOS_EFECTOS, type EfectoEncima } from '../../../../packages/carousel-engine/src/efectos-encima'
import { htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'

const CUATRO = ['indice', 'teclas_que_predicen', 'clavado_en_la_letra', 'portada_de_diario']
const ficha = (id: string) => FICHAS_DE_EFECTOS.find((f) => f.id === id)!
const plano = (n: number, desde: number, hasta: number, ...efectos: Array<{ id: string; dato?: string }>): PlanoConMovimiento => ({ n, desde, hasta, efectos })
const TECLAS = 'almuerzo / almuerzo casero / almuerzo cerca / almuerzo hoy'
const PORTADA = 'Diario de la Costa / ABRIMOS EN LA PLAYA'

describe('M4 (2b) · eslabón 1: el agente los ve', () => {
  it('🔴 los 4 se dibujan encima; el muro y los 10 que separan a la persona, todavía no', () => {
    for (const id of CUATRO) expect(EFECTOS_ENCIMA as readonly string[]).toContain(id)
    for (const id of ['muro_de_publicaciones', 'anillo', 'reloj', 'foco_que_cambia']) expect(EFECTOS_ENCIMA as readonly string[]).not.toContain(id)
  })
  it('🔴 cada ficha dice cuánto dura, cómo se ve y, los que llevan dato, cómo se escribe su «dato:»', () => {
    for (const id of CUATRO) {
      const f = ficha(id)
      expect(f.ritmo, id).toBeTruthy()
      expect(f.como_se_ve.length, id).toBeGreaterThan(2)
    }
    expect(ficha('teclas_que_predicen').como_se_ve.join(' ')).toContain(`«Teclas que predicen · dato: ${TECLAS}» (hasta 16 letras lo escrito y 22 cada sugerencia)`)
    expect(ficha('clavado_en_la_letra').como_se_ve.join(' ')).toContain('«Clavado en la letra · dato: E» (una letra)')
    expect(ficha('portada_de_diario').como_se_ve.join(' ')).toContain(`«Portada de diario · dato: ${PORTADA}» (hasta 24 letras la cabecera y 40 el titular)`)
    expect(ficha('indice').como_se_ve.join(' ')).toContain('la lista la arma la propia pieza')
    expect(ficha('indice').como_se_ve.join(' ')).toContain('«en este video»')
  })
  it('🔴 `pedir_estudio` por id devuelve la ficha entera, con cómo se ve y su ritmo', () => {
    const r = respuestaDelEstudio({ ids: CUATRO }, bibliotecaDelEstudio())
    expect(r.ok).toBe(true)
    const texto = r.ok ? r.texto : ''
    for (const id of CUATRO) {
      const legible = fichaLegiblePorId(id)!
      expect(texto, id).toContain(legible)
      for (const x of [...ficha(id).como_se_ve, ficha(id).ritmo!]) expect(legible, `${id}: ${x}`).toContain(x)
    }
  })
  it('🔴 sin reglas de uso: ni «cuándo sí/no», ni «solo en», ni «se usa cuando», ni «evita», ni «obligatorio»', () => {
    for (const id of CUATRO) {
      const texto = JSON.stringify(ficha(id)).toLowerCase()
      expect(texto, id).not.toMatch(/cu[aá]ndo (s[ií]|no)\b|\bsolo (en|se usa|si|cuando)\b|\bse usa (cuando|en|para)\b|\bevita|\bobligatori|\bno (lo )?uses\b|\bnunca\b/)
    }
  })
})

describe('M4 (2b) · eslabón 2: de la hoja a los segundos reales', () => {
  it('🔴 el camino real: la hoja pide los 4 y cada uno llega con su dato y sus segundos', () => {
    expect(LLEVAN_SU_PALABRA.has('clavado_en_la_letra')).toBe(true)
    expect(LLEVAN_SU_PALABRA.has('portada_de_diario')).toBe(true)
    const hoja = [
      '## Plano 1 · 0–4 s', 'Se ve: la fachada', 'Efecto: Clavado en la letra · dato: H; Índice que corre',
      '## Plano 2 · 4–8 s', 'Se ve: el mostrador', `Efecto: Teclas que predicen · dato: ${TECLAS}`,
      '## Plano 3 · 8–12 s', 'Se ve: el plato servido', `Efecto: Portada de diario · dato: ${PORTADA}`,
      '## Pie', 'Ven hoy', '## Etiquetas', '#local',
    ].join('\n')
    const g = traducirGuion(hoja)
    expect(g.planos).toHaveLength(3)
    const planos = g.planos.map((p, i) => plano(i + 1, i * 4, i * 4 + 4, ...(p.efectos ?? [])))
    const r = efectosEncimaDeLaPieza(planos, 12, true)
    expect(r.avisos).toEqual([])
    expect(r.efectos).toEqual([
      { id: 'clavado_en_la_letra', desde: 0, hasta: 1.8, texto: 'H' },
      { id: 'indice', desde: 0, hasta: 12, lista: [
        { texto: 'Clavado en la letra', desde: 0 },
        { texto: 'Teclas que predicen', desde: 4 },
        { texto: 'Portada de diario', desde: 8 },
      ] },
      { id: 'teclas_que_predicen', desde: 4, hasta: 6.6, texto: 'almuerzo', sugerencias: ['almuerzo casero', 'almuerzo cerca', 'almuerzo hoy'] },
      { id: 'portada_de_diario', desde: 8, hasta: 10.6, texto: 'ABRIMOS EN LA PLAYA', bajada: 'Diario de la Costa' },
    ])
    // y el motor los acepta tal cual
    expect(efectosEncimaValidos(r.efectos, 12, true)).toEqual(r.efectos)
  })
  it('🔴 nada se adivina: sin letra, sin las partes, sin otros efectos o lo que no cabe → no va y se avisa', () => {
    const r = efectosEncimaDeLaPieza([
      plano(1, 0, 3, { id: 'clavado_en_la_letra' }, { id: 'indice' }),
      plano(2, 3, 6, { id: 'teclas_que_predicen', dato: 'almuerzo / casero' }, { id: 'portada_de_diario', dato: 'ABRIMOS' }),
      plano(3, 6, 9, { id: 'clavado_en_la_letra', dato: 'HOY' }, { id: 'teclas_que_predicen', dato: 'a / b / c / una sugerencia que no cabe' }),
    ], 9, true)
    expect(r.efectos).toEqual([])
    expect(r.avisos).toEqual([
      'plano 1: «Clavado en la letra» no se dibuja: el dato no es una sola letra («dato: E»)',
      'plano 2: «Teclas que predicen» no se dibuja: el dato no trae lo que se escribe y tres sugerencias («dato: … / … / … / …»)',
      'plano 2: «Portada de diario» no se dibuja: el dato no trae la cabecera y el titular («dato: cabecera / titular»)',
      'plano 3: «Clavado en la letra» no se dibuja: el dato no es una sola letra («dato: E»)',
      'plano 3: «Teclas que predicen» no se dibuja: alguna sugerencia pasa de 22 letras',
      'plano 1: «Índice que corre» no se dibuja: no hay otros efectos en la pieza que listar',
    ])
  })
  it('🔴 sin video no van ni el clavado ni la portada (los dos son el video); la cabecera larga tampoco', () => {
    const sin = efectosEncimaDeLaPieza([plano(1, 0, 3, { id: 'clavado_en_la_letra', dato: 'E' }), plano(2, 3, 6, { id: 'portada_de_diario', dato: PORTADA })], 6, false)
    expect(sin.efectos).toEqual([])
    expect(sin.avisos).toEqual([
      'plano 1: «Clavado en la letra» no se dibuja: se entra por la letra al video y esta pieza no tiene video',
      'plano 2: «Portada de diario» no se dibuja: la foto de la portada es el video y esta pieza no tiene video',
    ])
    const larga = efectosEncimaDeLaPieza([plano(1, 0, 3, { id: 'portada_de_diario', dato: 'El Gran Diario de Toda la Costa / ABRIMOS' })], 3, true)
    expect(larga.avisos).toEqual(['plano 1: «Portada de diario» no se dibuja: la cabecera pasa de 24 letras'])
  })
  it('🔴 el índice lista de 2 a 6 efectos: con 1 o con 7, no va y se avisa', () => {
    const siete = Array.from({ length: 7 }, (_, i) => (i === 0 ? plano(1, 0, 2, { id: 'brillo_que_cruza' }, { id: 'indice' }) : plano(i + 1, i * 2, i * 2 + 2, { id: 'brillo_que_cruza' })))
    const r = efectosEncimaDeLaPieza(siete, 14, true)
    expect(r.efectos.some((e) => e.id === 'indice')).toBe(false)
    expect(r.avisos).toEqual(['plano 1: «Índice que corre» no se dibuja: la pieza tiene 7 efectos y el índice lista hasta 6'])
    const uno = efectosEncimaDeLaPieza([plano(1, 0, 2, { id: 'indice' }), plano(2, 2, 4, { id: 'brillo_que_cruza' })], 4, true)
    expect(uno.avisos).toEqual(['plano 1: «Índice que corre» no se dibuja: la pieza tiene un solo efecto más y el índice lista desde 2'])
  })
  it('🔴 los datos partidos: teclas en 4 partes, portada en 2; y las sugerencias tienen que estar en el material', () => {
    expect(partesDeLasTeclas(TECLAS)).toEqual({ escribe: 'almuerzo', sugerencias: ['almuerzo casero', 'almuerzo cerca', 'almuerzo hoy'] })
    expect(partesDeLasTeclas('a / b / c')).toBeNull()
    expect(partesDeLasTeclas('a / b /  / d')).toBeNull()
    expect(partesDeLaPortada(PORTADA)).toEqual({ cabecera: 'Diario de la Costa', titular: 'ABRIMOS EN LA PLAYA' })
    expect(partesDeLaPortada('ABRIMOS')).toBeNull()
    expect(partesDeLaPortada(' / ABRIMOS')).toBeNull()
    const material = { hechos: [{ texto: 'Lo más pedido: almuerzo casero y almuerzo hoy' }, { texto: 'Preguntan por un almuerzo cerca de la playa' }] }
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'teclas_que_predicen', dato: TECLAS }] }], material)).toEqual([])
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'teclas_que_predicen', dato: 'almuerzo / almuerzo casero / almuerzo barato / almuerzo hoy' }] }], material)).toEqual([
      { plano: 1, efecto: 'teclas_que_predicen', regla: 'dato_no_real', motivo: '«Teclas que predicen»: «almuerzo barato» no está en el material del cliente' },
    ])
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'teclas_que_predicen', dato: 'almuerzo casero' }] }], material)[0].motivo).toContain('tres sugerencias')
  })
})

describe('M4 (2b) · la segunda guarda: el dibujo descarta solo lo que no cuadra (para cualquier otro llamador)', () => {
  const ok = (e: unknown) => efectosEncimaValidos([e], 12, true)
  it('🔴 teclas: exactamente 3 sugerencias, cada una que quepa', () => {
    const base = { id: 'teclas_que_predicen', desde: 0, hasta: 2.6, texto: 'pan' }
    expect(ok({ ...base, sugerencias: ['a', 'b', 'c'] })).toHaveLength(1)
    expect(ok({ ...base, sugerencias: ['a', 'b'] })).toEqual([])
    expect(ok({ ...base, sugerencias: ['a', 'b', 'c', 'd'] })).toEqual([])
    expect(ok({ ...base, sugerencias: ['a', 'b', 'una sugerencia que no cabe'] })).toEqual([])
  })
  it('🔴 portada: sin cabecera no va; con cabecera, sí', () => {
    const base = { id: 'portada_de_diario', desde: 0, hasta: 2.6, texto: 'ABRIMOS' }
    expect(ok({ ...base, bajada: 'El Sol' })).toHaveLength(1)
    expect(ok(base)).toEqual([])
    expect(ok({ ...base, bajada: '   ' })).toEqual([])
  })
  it('🔴 índice: renglones en orden creciente y de 2 a 6', () => {
    const base = { id: 'indice', desde: 0, hasta: 12 }
    expect(ok({ ...base, lista: [{ texto: 'uno', desde: 0 }, { texto: 'dos', desde: 4 }] })).toHaveLength(1)
    expect(ok({ ...base, lista: [{ texto: 'uno', desde: 4 }, { texto: 'dos', desde: 0 }] })).toEqual([])
    expect(ok({ ...base, lista: [{ texto: 'uno', desde: 0 }, { texto: 'dos', desde: 0 }] })).toEqual([])
    expect(ok({ ...base, lista: [{ texto: 'uno', desde: 0 }] })).toEqual([])
  })
  it('🔴 clavado: una sola letra; «EO» no va, ni en el dibujo ni desde la hoja (y se avisa)', () => {
    const base = { id: 'clavado_en_la_letra', desde: 0, hasta: 1.8 }
    expect(ok({ ...base, texto: 'E' })).toHaveLength(1)
    expect(ok({ ...base, texto: 'EO' })).toEqual([])
    expect(ok({ ...base, texto: '5' })).toEqual([])
    const r = efectosEncimaDeLaPieza([plano(1, 0, 3, { id: 'clavado_en_la_letra', dato: 'EO' })], 3, true)
    expect(r.efectos).toEqual([])
    expect(r.avisos).toEqual(['plano 1: «Clavado en la letra» no se dibuja: el dato no es una sola letra («dato: E»)'])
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

describe('M4 (2b) · el documento y su reloj', () => {
  const marca = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'Taller El Pistón' }, 'semilla')
  const base = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
    ancho: 720, alto: 1280, segundos: 12, video: 'unido.mp4', logo: null, firma: 'Taller El Pistón', diseno: marca, textos: [], cierre: null, ...o,
  })
  const efectos: EfectoEncima[] = [
    { id: 'clavado_en_la_letra', desde: 0, hasta: 1.8, texto: 'H' },
    { id: 'indice', desde: 0, hasta: 12, lista: [{ texto: 'Clavado en la letra', desde: 0 }, { texto: 'Teclas <b>', desde: 4 }] },
    { id: 'teclas_que_predicen', desde: 4, hasta: 6.6, texto: 'pan', sugerencias: ['pan casero', 'pan <i>', 'pan hoy'] },
    { id: 'portada_de_diario', desde: 8, hasta: 10.6, texto: 'ABRIMOS <b>', bajada: 'Diario <i>' },
  ]
  it('🔴 las capas: el clavado y la portada calan el video con su máscara; el texto escapado; el teclado completo', () => {
    const h = htmlDeVideo(base({ efectos_encima: efectos }), [])
    expect([...h.matchAll(/<video[^>]*>/g)]).toHaveLength(1)
    // el clavado: la letra calada en el color de la marca (el botón del manual), no en un negro fijo
    expect(h).toContain(`fill="${marca!.boton.fondo.toLowerCase()}" mask="url(#ef1-m)"`)
    expect(marca!.boton.fondo.toLowerCase()).not.toBe('#111111')
    expect(h).toContain('mask="url(#ef4-m)"')
    expect(h).toContain('<i>en este video</i>')
    for (const x of ['Teclas &lt;b&gt;', 'pan &lt;i&gt;', 'ABRIMOS &lt;b&gt;', 'Diario &lt;i&gt;']) expect(h).toContain(x)
    for (const x of ['Teclas <b>', 'pan <i>', 'ABRIMOS <b>', 'Diario <i>']) expect(h).not.toContain(x)
    expect(h).toContain('id="ef3-k-27">m</span>')
    expect(h).not.toContain('id="ef3-k-28"')
  })
  it('🔴 nada se sale: la cabecera larga y las sugerencias largas achican su letra para entrar (no se recortan)', () => {
    const corto = htmlDeVideo(base({ efectos_encima: [{ id: 'portada_de_diario', desde: 0, hasta: 2.6, texto: 'ABRIMOS', bajada: 'El Sol' }, { id: 'teclas_que_predicen', desde: 3, hasta: 5.6, texto: 'pan', sugerencias: ['pan', 'pan casero', 'pan hoy'] }] }), [])
    expect(corto).toContain('class="ef-cabecera" style="font-size:78px"')
    expect(corto).toContain('class="ef-sug" style="font-size:30px"')
    const largo = htmlDeVideo(base({ efectos_encima: [{ id: 'portada_de_diario', desde: 0, hasta: 2.6, texto: 'ABRIMOS', bajada: 'Noticias de la Esquina 9' }, { id: 'teclas_que_predicen', desde: 3, hasta: 5.6, texto: 'pan', sugerencias: ['pan casero del barrio', 'b', 'c'] }] }), [])
    // 600 px de página / (24 letras × 0,6) = 42 px · columna (720 − 16) / 3 − 12 = 222,7 px / (21 × 0,6) = 18 px
    expect(largo).toContain('class="ef-cabecera" style="font-size:42px"')
    expect(largo).toContain('class="ef-sug" style="font-size:18px"')
  })
  it('🔴 la letra: el índice y el teclado con la del CUERPO del manual; la portada con la del titular', () => {
    const otra = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Lato', headline_family: 'Oswald' }, brand_handle: 'Taller El Pistón' }, 'semilla')
    const h = htmlDeVideo(base({ diseno: otra, efectos_encima: efectos }), [])
    const regla = (clase: string) => h.split(`.${clase}{`)[1]?.split('}')[0] ?? ''
    for (const clase of ['ef-indice', 'ef-campo', 'ef-teclado']) expect(regla(clase), clase).toContain("font-family:'Lato',sans-serif")
    for (const clase of ['ef-cabecera', 'ef-titular']) expect(regla(clase), clase).toContain("font-family:'Oswald',serif")
  })
  it('🔴 sin video no van el clavado ni la portada (el resto sí)', () => {
    const h = htmlDeVideo(base({ video: '', fondo_pintado: { color: '#112233' }, efectos_encima: efectos }), [])
    expect(h).not.toContain('<mask')
    expect(h).not.toContain('class="ef-cabecera"')
    expect(h).not.toContain('<video')
    expect(h).toContain('<i>en este video</i>')
    expect(h).toContain('class="ef-teclado"')
  })
  it('🔴 el reloj: cada capa en su estado del segundo t; fuera de su tramo, oculta', () => {
    const { linea, estilos } = pagina(htmlDeVideo(base({ efectos_encima: efectos }), []))
    linea.seek(0.1) // la letra quieta, sin acercar
    expect(estilos['ef1-g'].transform).toBe('scale(1)')
    expect(Number(estilos.ef1.opacity)).toBeGreaterThan(0.5)
    linea.seek(1.7) // la cámara ya entró por la letra: muy cerca y desvaneciéndose
    expect(Number(/scale\(([\d.]+)\)/.exec(estilos['ef1-g'].transform)![1])).toBeGreaterThan(20)
    expect(Number(estilos.ef1.opacity)).toBeLessThan(0.5)
    linea.seek(1) // el índice: suena el primer renglón, el segundo atenuado
    expect(estilos['ef2-r-1'].opacity).toBe('1')
    expect(estilos['ef2-r-1'].transform).toBe('translateX(14px)')
    expect(estilos['ef2-r-2'].opacity).toBe('0.45')
    linea.seek(4) // el teclado todavía abajo, fuera de la pantalla
    expect(estilos['ef3-tec'].transform).toBe('translateY(560px)')
    linea.seek(4.8) // una letra de tres, con su tecla encendida; sin sugerencias
    expect(estilos['ef3-l-1'].opacity).toBe('1')
    expect(estilos['ef3-l-2'].opacity).toBe('0')
    expect(estilos['ef3-k-10'].background).toBe('#9aa0aa') // la «p»
    expect(estilos['ef3-k-1'].background).toBe('')
    expect(estilos['ef3-s-1'].opacity).toBe('0')
    expect(estilos.ef1.opacity).toBe('0')
    expect(estilos['ef2-r-1'].opacity).toBe('0.45') // el índice ya cambió al segundo renglón
    expect(estilos['ef2-r-2'].opacity).toBe('1')
    linea.seek(6.3) // todo escrito, las tres sugerencias arriba, ninguna tecla encendida
    for (let i = 1; i <= 3; i++) expect(estilos[`ef3-l-${i}`].opacity).toBe('1')
    for (let i = 1; i <= 3; i++) expect(estilos[`ef3-s-${i}`].opacity).toBe('1')
    expect(estilos['ef3-k-10'].background).toBe('')
    linea.seek(8) // la portada entra un poco grande
    expect(estilos['ef4-pag'].transform).toBe('scale(1.12)')
    linea.seek(9) // asentada, para leerse
    expect(estilos['ef4-pag'].transform).toBe('scale(1)')
    expect(estilos.ef3.opacity).toBe('0')
    linea.seek(10.5) // la cámara se acerca a la foto y la trama de imprenta se va
    expect(Number(/scale\(([\d.]+)\)/.exec(estilos['ef4-pag'].transform)![1])).toBeGreaterThan(2)
    expect(Number(estilos['ef4-tinta'].opacity)).toBeLessThan(0.5)
    linea.seek(11) // fuera de su tramo, la portada se oculta; el índice sigue
    expect(estilos.ef4.opacity).toBe('0')
    expect(Number(estilos.ef2.opacity)).toBeGreaterThan(0)
  })
  it('🔴 el reloj es puro: ni azar ni hora', () => {
    expect(MOTOR_DE_LOS_EFECTOS).not.toMatch(/Math\.random|Date|performance|setTimeout|setInterval|requestAnimationFrame|fetch/)
  })
})
