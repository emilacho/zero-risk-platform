/**
 * 30-nov · Sprint 3 · M4c-2 (CC4) · las fichas de los 20 efectos con la forma de la biblioteca (M17a de CC2), varios efectos por plano sin tope,
 * y los frenos EXACTOS que usa el director de CC1 (solo «dato real» y «no se puede»: decisión de Emilio 17:31Z/17:32Z). US$ 0, puro.
 */
import { describe, expect, it } from 'vitest'
import { bibliotecaDelEstudio, fichaLegiblePorId, indiceDeLaBiblioteca, problemasDeLaBiblioteca, problemasDeLaFicha } from '../biblioteca-del-estudio'
import { CATALOGO_DE_EFECTOS, esperaAM12, frenosDeLosEfectos, leerEfectos } from '../video/efectos'
import { FICHAS_DE_EFECTOS, fichaDelEfecto } from '../video/fichas-de-efectos'
import { traducirGuion } from '../video/guion'

const ficha = (id: string) => FICHAS_DE_EFECTOS.find((f) => f.id === id)!

describe('M4c-2 · las fichas de efectos, con la forma de la biblioteca', () => {
  it('🔴 una ficha por efecto del catálogo, mismo id y nombre, clase «efecto», y la biblioteca las acepta sin problemas', () => {
    expect(FICHAS_DE_EFECTOS.map((f) => f.id)).toEqual(CATALOGO_DE_EFECTOS.map((r) => r.id))
    expect(FICHAS_DE_EFECTOS.map((f) => f.nombre)).toEqual(CATALOGO_DE_EFECTOS.map((r) => r.nombre))
    expect(FICHAS_DE_EFECTOS.every((f) => f.clase === 'efecto')).toBe(true)
    expect(FICHAS_DE_EFECTOS.flatMap(problemasDeLaFicha)).toEqual([])
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
  })
  it('🔴 «qué es» es la receta del catálogo (no se copia ni se reescribe)', () => {
    for (const r of CATALOGO_DE_EFECTOS) expect(ficha(r.id).que_es).toBe(r.receta)
  })
  it('🔴 los ⛔ salen del catálogo: los que muestran un dato lo piden real; los de M12 dicen que hoy no se puede; el resto no tiene ninguno', () => {
    for (const r of CATALOGO_DE_EFECTOS) {
      const duro = ficha(r.id).pide.duro
      expect(duro.length, r.id).toBe((r.dato ? 1 : 0) + (esperaAM12(r) ? 1 : 0))
      if (r.dato) expect(duro.join(' '), r.id).toMatch(/no se inventa/)
      if (esperaAM12(r)) expect(duro.join(' '), r.id).toMatch(/hoy no se puede \(espera a M12\)/)
    }
    expect(ficha('billete').pide.duro).toEqual(['la cifra, real: tiene que estar en el material del cliente (lo que guardó el portero); sin ese dato el efecto no va (no se inventa)'])
    expect(ficha('corte_de_navaja').pide.duro).toEqual([])
  })
  it('🔴 describen, no ordenan: ninguna habla como reglamento (la misma vara de la biblioteca)', () => {
    const conReglamento = { ...ficha('corte_de_navaja'), ejemplos: ['Cuándo no: en un tema triste'] }
    expect(problemasDeLaFicha(conReglamento).join(' ')).toMatch(/reglamento/)
    expect(FICHAS_DE_EFECTOS.flatMap(problemasDeLaFicha)).toEqual([])
  })
  it('los parientes existen y la ficha se lee entera por su id (lo que recibe el director)', () => {
    const lib = bibliotecaDelEstudio()
    expect(fichaLegiblePorId('billete', lib)).toMatch(/\*\*FICHA · Billete\*\* · efecto \(`billete`\)/)
    expect(fichaLegiblePorId('billete', lib)).toMatch(/⛔ la cifra, real/)
    expect(indiceDeLaBiblioteca(lib)).toMatch(/### Efecto\n- `indice` · Índice que corre/)
  })
  it('un efecto sin ficha no se publica en silencio: falla al armar', () => {
    expect(() => fichaDelEfecto({ id: 'nuevo', nombre: 'Nuevo', nombre_del_reel: 'New', receta: 'x', necesita: 'encima', dato: null, reel: '08' })).toThrow(/no tiene ficha/)
  })
})

describe('M4c-2 · varios efectos por plano, sin tope (Emilio 17:32Z)', () => {
  it('🔴 «;», «·» y «+» separan; «dato:» se queda con su efecto; la coma no separa', () => {
    expect(leerEfectos(1, 'Corte de navaja; Palabra a lápiz')).toEqual({ efectos: [{ id: 'corte_de_navaja' }, { id: 'palabra_a_lapiz' }], avisos: [] })
    expect(leerEfectos(2, 'Billete · dato: 35 años + Paper tear')).toEqual({ efectos: [{ id: 'billete', dato: '35 años' }, { id: 'papel_que_se_rasga' }], avisos: [] })
    expect(leerEfectos(3, 'Billete · dato: 12, 15 o 18 dólares')).toEqual({ efectos: [{ id: 'billete', dato: '12, 15 o 18 dólares' }], avisos: [] })
    // 🟡 CC5 e2: dos efectos separados SOLO por «·»
    expect(leerEfectos(4, 'Corte de navaja · Palabra a lápiz')).toEqual({ efectos: [{ id: 'corte_de_navaja' }, { id: 'palabra_a_lapiz' }], avisos: [] })
  })
  it('🔴 sin tope: cinco efectos en un plano quedan los cinco (el exceso lo juzga el director)', () => {
    const r = leerEfectos(1, 'Corte de navaja; Palabra a lápiz; Papel que se rasga; Portada de diario; Comentario que cae')
    expect(r.efectos).toHaveLength(5)
    expect(r.avisos).toEqual([])
  })
  it('🔴 lo que no va se avisa uno por uno y no tumba a los demás; un repetido cuenta una vez', () => {
    const r = leerEfectos(4, 'Glitch; Orbit ring; Billete; Corte de navaja; Blade slice')
    expect(r.efectos).toEqual([{ id: 'corte_de_navaja' }])
    expect(r.avisos).toEqual([
      'plano 4: el efecto «Glitch» no está en el catálogo y no se adivina',
      'plano 4: «Anillo que gira» necesita separar a la persona del fondo (M12): no se dibuja todavía',
      'plano 4: «Billete» muestra la cifra, real y el plano no trae el dato: no se inventa',
    ])
  })
  it('vacío o «ninguno» → nada', () => {
    expect(leerEfectos(1, '')).toEqual({ efectos: [], avisos: [] })
    expect(leerEfectos(1, 'ninguno')).toEqual({ efectos: [], avisos: [] })
  })
  it('🔴 el guion guarda la lista en el plano', () => {
    const t = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el dueño sonríe', 'Efecto: Corte de navaja; Billete · dato: **35** años', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(t.ok).toBe(true)
    expect(t.planos[0].efectos).toEqual([{ id: 'corte_de_navaja' }, { id: 'billete', dato: '35 años' }])
  })
})

describe('M4c-2 · los frenos exactos para el director (CC1 · M14): solo «dato real» y «no se puede»', () => {
  const material = { hechos: [{ texto: 'Abierto desde 1990, con 35 años de cocina', fuente: 'historia' }, { texto: 'Ya son 1200 clientes' }] }
  it('🔴 un dato que está en un mismo hecho pasa; uno que no está, o que falta, frena con `dato_no_real`', () => {
    const f = frenosDeLosEfectos([
      { n: 1, efectos: [{ id: 'billete', dato: '35 años' }] },
      { n: 2, efectos: [{ id: 'billete', dato: '40 años' }] },
      { n: 3, efectos: [{ id: 'billete' }] },
      // 29-dic · M4 (2b) · las teclas llevan lo que se escribe y tres sugerencias; cada sugerencia está en un hecho
      { n: 4, efectos: [{ id: 'teclas_que_predicen', dato: 'clientes / 1.200 clientes / 35 años de cocina / desde 1990' }] },
    ], material)
    expect(f).toEqual([
      { plano: 2, efecto: 'billete', regla: 'dato_no_real', motivo: '«Billete»: «40 años» no está en el material del cliente' },
      { plano: 3, efecto: 'billete', regla: 'dato_no_real', motivo: '«Billete» muestra la cifra, real y el plano no trae el dato' },
    ])
  })
  it('🔴 `no_se_puede`: fuera del catálogo, espera a M12, o pide datos de la cuenta que no hay', () => {
    const f = frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'glitch' }, { id: 'anillo' }, { id: 'reloj' }, { id: 'muro_de_publicaciones' }] }], material)
    expect(f.map((x) => [x.efecto, x.regla])).toEqual([['glitch', 'no_se_puede'], ['anillo', 'no_se_puede'], ['reloj', 'no_se_puede'], ['muro_de_publicaciones', 'no_se_puede']])
    expect(f[2].motivo).toMatch(/ubicar la cara/)
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'muro_de_publicaciones' }] }], { ...material, hay_datos_de_la_cuenta: true })).toEqual([])
  })
  it('🔴 lo demás NO frena: varios efectos en un plano, sin dato, o con dato de la propia pieza (el exceso es criterio del director)', () => {
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'corte_de_navaja' }, { id: 'palabra_a_lapiz' }, { id: 'papel_que_se_rasga' }, { id: 'indice' }] }, { n: 2 }], material)).toEqual([])
  })
})

describe('M4c-2 · el texto exacto de los ⛔ y lo que la ficha describe (🟡 de CC5 01-dic: d3, d4, d6, d7)', () => {
  const ficha = (id: string) => FICHAS_DE_EFECTOS.find((f) => f.id === id)!
  it('🔴 d3 · lo que espera a M12 dice qué falta: ubicar la cara o separar a la persona, no al revés', () => {
    expect(ficha('reloj').pide.duro).toEqual(['ubicar la cara de la persona en cada cuadro: hoy no se puede (espera a M12)'])
    expect(ficha('cursor_vivo').pide.duro).toEqual(['separar a la persona del fondo: hoy no se puede (espera a M12)'])
  })
  it('🔴 d4 · el ⛔ del dato nombra SU fuente: el material, la propia pieza o la cuenta del cliente', () => {
    expect(ficha('billete').pide.duro).toEqual(['la cifra, real: tiene que estar en el material del cliente (lo que guardó el portero); sin ese dato el efecto no va (no se inventa)'])
    expect(ficha('indice').pide.duro).toEqual(['los efectos que de verdad salen en la pieza, en su orden: tiene que estar en la propia pieza (lo que de verdad sale en ella); sin ese dato el efecto no va (no se inventa)'])
    expect(ficha('muro_de_publicaciones').pide.duro).toEqual(['los días que la cuenta de verdad publicó: tiene que estar en la cuenta del cliente; sin ese dato el efecto no va (no se inventa)'])
  })
  it('🔴 d6 · los parientes llegan a la ficha (y van de ida y vuelta)', () => {
    expect(FICHAS_DE_EFECTOS.filter((f) => f.parientes?.length).map((f) => [f.id, f.parientes])).toEqual([
      ['cursor_vivo', ['fila_de_clones']],
      ['fila_de_clones', ['cursor_vivo']],
      ['teclas_que_predicen', ['buscador_que_sugiere']],
      ['clavado_en_la_letra', ['papel_que_se_rasga', 'clavado_en_el_cuadro']],
      ['corte_de_navaja', ['papel_que_se_rasga']],
      ['papel_que_se_rasga', ['corte_de_navaja', 'clavado_en_la_letra']],
      ['barra_de_pedido', ['buscador_que_sugiere']],
      ['buscador_que_sugiere', ['teclas_que_predicen', 'barra_de_pedido']],
      ['clavado_en_el_cuadro', ['clavado_en_la_letra']],
      ['respira', ['empuje_motivado']],
      ['empuje_motivado', ['respira', 'palabra_gigante']],
      ['palabra_gigante', ['empuje_motivado', 'resaltar_la_palabra']],
      ['letra_por_letra', ['tipeo']],
      ['tipeo', ['letra_por_letra']],
      ['resaltar_la_palabra', ['palabra_gigante', 'contador']],
      ['contador', ['resaltar_la_palabra']],
      ['glitch_en_el_corte', ['destello_blanco', 'texto_con_glitch']],
      ['destello_blanco', ['glitch_en_el_corte']],
      ['texto_con_glitch', ['glitch_en_el_corte']],
    ])
  })
  it('🔴 d7 · cada ficha trae lo que AYUDA (no solo los ⛔): ninguna llega vacía', () => {
    for (const f of FICHAS_DE_EFECTOS) expect(f.pide.ayuda.length, f.id).toBeGreaterThan(0)
    expect(ficha('billete').pide.ayuda).toEqual(['un retrato de frente con buena luz'])
  })
})
