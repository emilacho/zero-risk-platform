/**
 * 30-nov · Sprint 3 · M4c (CC4) · el catálogo de efectos con nombre (las 20 recetas del reel 17) y cómo lo pide el guion. US$ 0, puro.
 */
import { describe, expect, it } from 'vitest'
import { CATALOGO_DE_EFECTOS, DE_BANG_MOTION, DEL_REEL_08, DEL_REEL_17, EFECTOS_QUE_SE_DIBUJAN, datoEnElMaterial, efectoPorNombre, esperaAM12, leerEfecto } from '../video/efectos'
import { traducirGuion } from '../video/guion'

describe('M4c · el catálogo', () => {
  it('trae las 20 recetas del reel 17, cada una con id, nombres y receta únicos', () => {
    expect(DEL_REEL_17).toHaveLength(20)
    expect(DEL_REEL_17.every((r) => r.reel === '17')).toBe(true)
    expect(CATALOGO_DE_EFECTOS.slice(0, 20)).toEqual(DEL_REEL_17)
    for (const k of ['id', 'nombre', 'nombre_del_reel', 'receta'] as const) expect(new Set(DEL_REEL_17.map((r) => r[k])).size).toBe(20)
    expect(DEL_REEL_17.map((r) => r.nombre_del_reel)).toEqual(['Running list', 'Live cursor', 'Clone row', 'Day dial', 'Predict keys', 'Orbit ring', 'Code body', 'Post wall', 'Letter dive', 'Comment drop', 'Layer explode', 'Sketch words', 'Blade slice', 'Head stack', 'Rack focus', 'Banknote', 'Impact frame', 'Dolly zoom', 'Press front', 'Paper tear'])
  })
  it('🔴 «Orbit ring» y «Rack focus» esperan a M12 (Emilio); en total son 10 los que separan a la persona o ubican la cara', () => {
    expect(esperaAM12(efectoPorNombre('Orbit ring')!)).toBe(true)
    expect(esperaAM12(efectoPorNombre('Rack focus')!)).toBe(true)
    expect(DEL_REEL_17.filter(esperaAM12).map((r) => r.id).sort()).toEqual(['anillo', 'capas_que_se_abren', 'cuadro_de_impacto', 'cuerpo_de_codigo', 'cursor_vivo', 'fila_de_clones', 'foco_que_cambia', 'reloj', 'torre_en_la_cabeza', 'zoom_de_vertigo'])
  })
  it('🔴 los que muestran un dato dicen de dónde sale («el dato es real»)', () => {
    const conDato = Object.fromEntries(DEL_REEL_17.filter((r) => r.dato).map((r) => [r.nombre_del_reel, r.dato!.fuente]))
    expect(conDato).toEqual({ 'Running list': 'la_pieza', 'Predict keys': 'material', 'Code body': 'la_pieza', 'Post wall': 'cuenta_del_cliente', Banknote: 'material' })
  })
  it('los de los reels todavía no se dibujan (esperan su boceto); «súmale todo» parte 2a: solo las recetas de cámara de Bang Motion', () => {
    expect([...DEL_REEL_17, ...DEL_REEL_08].filter((r) => EFECTOS_QUE_SE_DIBUJAN.has(r.id))).toEqual([])
    expect([...EFECTOS_QUE_SE_DIBUJAN]).toEqual(DE_BANG_MOTION.map((r) => r.id))
  })
  it('se encuentra por nuestro nombre, por el del reel o por su id, sin importar tildes ni mayúsculas; lo demás no se adivina', () => {
    expect(efectoPorNombre('Corte de navaja')?.id).toBe('corte_de_navaja')
    expect(efectoPorNombre('BLADE SLICE')?.id).toBe('corte_de_navaja')
    expect(efectoPorNombre('blade-slice')?.id).toBe('corte_de_navaja')
    expect(efectoPorNombre('Papel que se rasgá')?.id).toBe('papel_que_se_rasga')
    expect(efectoPorNombre('corte')).toBeNull()
    expect(efectoPorNombre('Glitch')).toBeNull()
  })
})

describe('M4c · la línea «Efecto:» de un plano', () => {
  it('vacío o «ninguno» → nada y sin aviso', () => {
    for (const x of [undefined, '', 'ninguno', 'Sin efecto', '—']) expect(leerEfecto(1, x)).toEqual({ efecto: null, aviso: null })
  })
  it('un efecto que se dibuja encima y no lleva dato → va', () => {
    expect(leerEfecto(2, 'Corte de navaja')).toEqual({ efecto: { id: 'corte_de_navaja' }, aviso: null })
  })
  it('🔴 fuera del catálogo → no va y se avisa', () => {
    expect(leerEfecto(3, 'Glitch neón')).toEqual({ efecto: null, aviso: 'plano 3: el efecto «Glitch neón» no está en el catálogo y no se adivina' })
  })
  it('🔴 lo que espera a M12 → no va y se dice qué le falta', () => {
    expect(leerEfecto(1, 'Rack focus')).toEqual({ efecto: null, aviso: 'plano 1: «Foco que cambia» necesita separar a la persona del fondo (M12): no se dibuja todavía' })
    expect(leerEfecto(1, 'Impact frame').aviso).toMatch(/necesita ubicar la cara \(M12\)/)
  })
  it('🔴 un efecto con dato del material sin dato → no va: no se inventa', () => {
    expect(leerEfecto(4, 'Billete')).toEqual({ efecto: null, aviso: 'plano 4: «Billete» muestra la cifra, real y el plano no trae el dato: no se inventa' })
  })
  it('con su dato → va con el dato tal cual (se comprueba al dibujar)', () => {
    expect(leerEfecto(4, 'Billete · dato: 1.200 clientes atendidos')).toEqual({ efecto: { id: 'billete', dato: '1.200 clientes atendidos' }, aviso: null })
    expect(leerEfecto(4, 'Banknote (dato: 35 años)')).toEqual({ efecto: { id: 'billete', dato: '35 años' }, aviso: null })
  })
  it('un dato que el efecto no muestra se ignora', () => {
    expect(leerEfecto(5, 'Corte de navaja · dato: 7')).toEqual({ efecto: { id: 'corte_de_navaja' }, aviso: null })
  })
})

describe('M4c · «el dato es real»: comprobación exacta contra el material del portero', () => {
  const hechos = [{ texto: 'Atendieron a 1 200 clientes en 2025', fuente: 'informe anual' }, { texto: 'Abierto desde 1990' }, { texto: 'Precio del menú: 12, 15 o 18 dólares' }]
  it('cada cifra del dato está en un mismo hecho, con los miles escritos de cualquier forma', () => {
    expect(datoEnElMaterial('1.200 clientes', hechos)).toEqual({ ok: true, hecho: 'Atendieron a 1 200 clientes en 2025', fuente: 'informe anual' })
    expect(datoEnElMaterial('1,200 clientes en 2025', hechos)).toMatchObject({ ok: true })
    expect(datoEnElMaterial('desde 1990', hechos)).toEqual({ ok: true, hecho: 'Abierto desde 1990', fuente: null })
  })
  it('🔴 una cifra que no está, o cifras repartidas en hechos distintos → no', () => {
    expect(datoEnElMaterial('1.300 clientes', hechos)).toEqual({ ok: false })
    expect(datoEnElMaterial('1.200 clientes desde 1990', hechos)).toEqual({ ok: false })
    expect(datoEnElMaterial('', hechos)).toEqual({ ok: false })
  })
  it('🔴 «12, 15» son dos cifras, no «1215»', () => {
    expect(datoEnElMaterial('1215', hechos)).toEqual({ ok: false })
    expect(datoEnElMaterial('de 12 a 18 dólares', hechos)).toMatchObject({ ok: true })
  })
  it('un dato sin cifras debe estar escrito en un hecho', () => {
    expect(datoEnElMaterial('abierto desde', hechos)).toMatchObject({ ok: true })
    expect(datoEnElMaterial('el mejor de la ciudad', hechos)).toEqual({ ok: false })
  })
})

describe('M4c · el guion lee el efecto de cada plano', () => {
  const hoja = [
    '## Plano 1 · 0–3 s', 'Se ve: una puerta que se abre', 'Efecto: Blade slice',
    '## Plano 2 · 3–6 s', 'Se ve: la barra del local', 'Efecto: Orbit ring',
    '## Plano 3 · 6–9 s', 'Se ve: el dueño sonríe', 'Efecto: Billete · dato: 35 años',
    '## Plano 4 · 9–12 s', 'Se ve: el logo en la pared', 'Efecto: Glitch',
    '## Pie', 'Ven hoy', '## Etiquetas', '#local',
  ].join('\n')
  it('🔴 lo que va queda en el plano; lo que no, como aviso; el video no cambia', () => {
    const t = traducirGuion(hoja)
    expect(t.ok).toBe(true)
    expect(t.planos.map((p) => p.efectos ?? null)).toEqual([[{ id: 'corte_de_navaja' }], null, [{ id: 'billete', dato: '35 años' }], null])
    expect(t.avisos).toEqual(expect.arrayContaining([
      'plano 2: «Anillo que gira» necesita separar a la persona del fondo (M12): no se dibuja todavía',
      'plano 4: el efecto «Glitch» no está en el catálogo y no se adivina',
    ]))
  })
  it('sin la línea «Efecto:» los planos salen como siempre', () => {
    const t = traducirGuion(hoja.replace(/\nEfecto: [^\n]+/g, ''))
    expect(t.planos.every((p) => p.efectos === undefined)).toBe(true)
    expect(t.avisos.some((a) => /efecto|M12/.test(a))).toBe(false)
  })
})

// ───── 🟡 de CC5 (30-nov · f17, f11, g4): cada guarda con su prueba
describe('M4c · lo que faltaba probar (🟡 CC5)', () => {
  it('🔴 (f17) los miles se juntan: «1.200» está en «1200 clientes», pero NO en «1 local y 200 empleados»', () => {
    expect(datoEnElMaterial('1.200 clientes', [{ texto: 'Ya son 1200 clientes' }])).toMatchObject({ ok: true, hecho: 'Ya son 1200 clientes' })
    expect(datoEnElMaterial('1.200 clientes', [{ texto: 'Tenemos 1 local y 200 empleados' }])).toEqual({ ok: false })
  })
  it('🔴 (f11) se encuentra por su id aunque difiera del nombre (el id compuesto, con guion bajo)', () => {
    expect(efectoPorNombre('corte_de_navaja')?.id).toBe('corte_de_navaja')
    expect(efectoPorNombre('teclas_que_predicen')?.id).toBe('teclas_que_predicen')
    expect(efectoPorNombre('fila_de_clones')?.id).toBe('fila_de_clones')
  })
  it('🔴 (g4) la línea «Efecto:» se limpia de markdown: el dato queda sin asteriscos', () => {
    const t = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el dueño sonríe', 'Efecto: Billete · dato: **1.200** clientes', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(t.ok).toBe(true)
    expect(t.planos[0].efectos).toEqual([{ id: 'billete', dato: '1.200 clientes' }])
  })
})
