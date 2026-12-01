/**
 * 1-dic · Sprint 3 · M4c-5 (CC4) · encargo de Lenovo 07:41Z, dale de Emilio: 13 efectos más del reel 08 (`DgOekXhp5zm`).
 * 9 se dibujan encima (como los 10 primeros) y 4 esperan a M12. ⛔ de dato solo en los que lo muestran: Prompt bar, Search suggest, Incoming call.
 * Cada uno con su ficha (describe, no ordena) y su línea «Efecto:». US$ 0, puro.
 */
import { describe, expect, it } from 'vitest'
import { CATALOGO_DE_EFECTOS, DEL_REEL_08, DEL_REEL_17, efectoPorNombre, esperaAM12, frenosDeLosEfectos, leerEfecto, leerEfectos } from '../video/efectos'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'
import { traducirGuion } from '../video/guion'
import { bibliotecaDelEstudio, fichaLegiblePorId, indiceDeLaBiblioteca, problemasDeLaBiblioteca, problemasDeLaFicha } from '../biblioteca-del-estudio'

const ficha = (id: string) => FICHAS_DE_EFECTOS.find((f) => f.id === id)!

describe('M4c-5 · los 13 del reel 08 en el catálogo', () => {
  it('🔴 son 13, del reel 08, en el orden de su índice, y van después de los 20 del reel 17', () => {
    expect(DEL_REEL_08.map((r) => r.nombre_del_reel)).toEqual(['Keycaps', 'Prompt bar', 'Search suggest', 'Incoming call', 'Film look', 'Grease pencil sheet', 'Lens ring', 'Icon strike', 'Reel cascade', 'Knockout captions', 'Picture dive', 'Room doors', 'Blow away'])
    expect(DEL_REEL_08.every((r) => r.reel === '08')).toBe(true)
    // «súmale todo» parte 2a: detrás de los 33 de los reels van las recetas de cámara (su prueba es cc4-s2a)
    expect(CATALOGO_DE_EFECTOS.slice(0, 33)).toEqual([...DEL_REEL_17, ...DEL_REEL_08])
  })
  it('🔴 id, nombre, nombre del reel y receta únicos en todo el catálogo (ninguno pisa a uno del reel 17)', () => {
    for (const k of ['id', 'nombre', 'nombre_del_reel', 'receta'] as const) expect(new Set(CATALOGO_DE_EFECTOS.map((r) => r[k])).size, k).toBe(CATALOGO_DE_EFECTOS.length)
  })
  it('🔴 cada nombre lleva a su propio efecto: el nuestro, el del reel y el id (sin choques al quitar tildes y mayúsculas)', () => {
    for (const r of CATALOGO_DE_EFECTOS) for (const n of [r.nombre, r.nombre_del_reel, r.id]) expect(efectoPorNombre(n)?.id, n).toBe(r.id)
    expect(efectoPorNombre('KEYCAPS')?.id).toBe('teclas_que_flotan')
    expect(efectoPorNombre('icono tachado')?.id).toBe('icono_tachado')
    expect(efectoPorNombre('blow-away')?.id).toBe('se_la_lleva_el_viento')
  })
  it('🔴 4 esperan a M12 (separar a la persona) y 9 se dibujan encima', () => {
    expect(DEL_REEL_08.filter(esperaAM12).map((r) => r.nombre_del_reel)).toEqual(['Knockout captions', 'Picture dive', 'Room doors', 'Blow away'])
    expect(DEL_REEL_08.filter(esperaAM12).every((r) => r.necesita === 'separar_persona')).toBe(true)
    expect(DEL_REEL_08.filter((r) => !esperaAM12(r)).map((r) => r.nombre_del_reel)).toEqual(['Keycaps', 'Prompt bar', 'Search suggest', 'Incoming call', 'Film look', 'Grease pencil sheet', 'Lens ring', 'Icon strike', 'Reel cascade'])
  })
  it('🔴 «el dato es real»: solo los 3 que muestran un dato lo llevan, cada uno con su fuente', () => {
    const conDato = Object.fromEntries(DEL_REEL_08.filter((r) => r.dato).map((r) => [r.nombre_del_reel, r.dato!.fuente]))
    expect(conDato).toEqual({ 'Prompt bar': 'la_pieza', 'Search suggest': 'material', 'Incoming call': 'material' })
  })
})

describe('M4c-5 · la línea «Efecto:» con los nuevos', () => {
  it('🔴 un efecto encima sin dato entra; el que espera a M12 se pide pero no va', () => {
    expect(leerEfecto(2, 'Aspecto de película')).toEqual({ efecto: { id: 'aspecto_de_pelicula' }, aviso: null })
    expect(leerEfecto(2, 'Lens ring')).toEqual({ efecto: { id: 'anillo_del_lente' }, aviso: null })
    expect(leerEfecto(5, 'Blow away')).toEqual({ efecto: null, aviso: 'plano 5: «Se la lleva el viento» necesita separar a la persona del fondo (M12): no se dibuja todavía' })
  })
  it('🔴 los que muestran un dato del material lo piden en el plano: sin él no van (no se inventa)', () => {
    expect(leerEfecto(3, 'Buscador que sugiere')).toEqual({ efecto: null, aviso: 'plano 3: «Buscador que sugiere» muestra las sugerencias, reales y el plano no trae el dato: no se inventa' })
    expect(leerEfecto(3, 'Incoming call')).toEqual({ efecto: null, aviso: 'plano 3: «Llamada entrante» muestra quién llama, real y el plano no trae el dato: no se inventa' })
    expect(leerEfecto(3, 'Llamada entrante · dato: Atención al cliente')).toEqual({ efecto: { id: 'llamada_entrante', dato: 'Atención al cliente' }, aviso: null })
  })
  it('🔴 la barra de pedido escribe la frase del guion: el dato sale de la pieza y no se pide en el plano', () => {
    expect(leerEfecto(1, 'Prompt bar')).toEqual({ efecto: { id: 'barra_de_pedido' }, aviso: null })
    expect(frenosDeLosEfectos([{ n: 1, efectos: [{ id: 'barra_de_pedido' }] }], { hechos: [] })).toEqual([])
  })
  it('varios en un plano, mezclados con los del reel 17', () => {
    expect(leerEfectos(4, 'Film look + Papel que se rasga; Teclas que flotan').efectos.map((e) => e.id)).toEqual(['aspecto_de_pelicula', 'papel_que_se_rasga', 'teclas_que_flotan'])
  })
  it('🔴 los frenos exactos: quién llama tiene que estar en el material; lo de M12 no se puede', () => {
    const material = { hechos: [{ texto: 'Línea de atención al cliente abierta todo el día', fuente: 'sitio' }] }
    expect(frenosDeLosEfectos([{ n: 2, efectos: [{ id: 'llamada_entrante', dato: 'Atención al cliente' }] }], material)).toEqual([])
    expect(frenosDeLosEfectos([{ n: 2, efectos: [{ id: 'llamada_entrante', dato: 'Mamá' }] }], material)).toEqual([{ plano: 2, efecto: 'llamada_entrante', regla: 'dato_no_real', motivo: '«Llamada entrante»: «Mamá» no está en el material del cliente' }])
    expect(frenosDeLosEfectos([{ n: 2, efectos: [{ id: 'buscador_que_sugiere' }] }], material)).toEqual([{ plano: 2, efecto: 'buscador_que_sugiere', regla: 'dato_no_real', motivo: '«Buscador que sugiere» muestra las sugerencias, reales y el plano no trae el dato' }])
    expect(frenosDeLosEfectos([{ n: 6, efectos: [{ id: 'puertas_del_cuarto' }] }], material)).toEqual([{ plano: 6, efecto: 'puertas_del_cuarto', regla: 'no_se_puede', motivo: '«Puertas del cuarto» necesita separar a la persona del fondo: hoy no se puede (M12)' }])
  })
  it('el guion los trae por plano', () => {
    const t = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el local', 'Efecto: Keycaps; Llamada entrante · dato: Atención al cliente', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(t.planos[0].efectos).toEqual([{ id: 'teclas_que_flotan' }, { id: 'llamada_entrante', dato: 'Atención al cliente' }])
  })
})

describe('M4c-5 · sus 13 fichas', () => {
  it('🔴 una ficha por efecto, con la forma de la biblioteca y sin reglamento; la biblioteca entera sigue sana', () => {
    const nuevas = DEL_REEL_08.map((r) => ficha(r.id))
    expect(nuevas.every((f) => f && f.clase === 'efecto')).toBe(true)
    expect(nuevas.flatMap(problemasDeLaFicha)).toEqual([])
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    for (const f of nuevas) { expect(f.pide.ayuda.length, f.id).toBeGreaterThan(0); expect(f.riesgos.length, f.id).toBeGreaterThan(0); expect(f.ejemplos.length, f.id).toBeGreaterThan(0) }
  })
  it('🔴 dicen de dónde salen: el reel 08 y su nombre en el índice', () => {
    for (const r of DEL_REEL_08) expect(ficha(r.id).fuente, r.id).toBe(`reel 08, índice «In this video» («${r.nombre_del_reel}») · catálogo M4c (\`video/efectos.ts\`)`)
    expect(ficha('billete').fuente).toBe('reel 17, portada de diario («Banknote») · catálogo M4c (`video/efectos.ts`)')
  })
  it('🔴 los ⛔ exactos: el dato real en los 3 que lo muestran, M12 en los 4 que esperan, ninguno en el resto', () => {
    expect(ficha('buscador_que_sugiere').pide.duro).toEqual(['las sugerencias, reales: tiene que estar en el material del cliente (lo que guardó el portero); sin ese dato el efecto no va (no se inventa)'])
    expect(ficha('llamada_entrante').pide.duro).toEqual(['quién llama, real: tiene que estar en el material del cliente (lo que guardó el portero); sin ese dato el efecto no va (no se inventa)'])
    expect(ficha('barra_de_pedido').pide.duro).toEqual(['la frase que se escribe, la del guion: tiene que estar en la propia pieza (lo que de verdad sale en ella); sin ese dato el efecto no va (no se inventa)'])
    for (const id of ['subtitulo_calado', 'clavado_en_el_cuadro', 'puertas_del_cuarto', 'se_la_lleva_el_viento']) expect(ficha(id).pide.duro, id).toEqual(['separar a la persona del fondo: hoy no se puede (espera a M12)'])
    for (const id of ['teclas_que_flotan', 'aspecto_de_pelicula', 'hoja_de_contactos', 'anillo_del_lente', 'icono_tachado', 'cascada_de_reels']) expect(ficha(id).pide.duro, id).toEqual([])
  })
  it('🔴 la mesa los ve en su paleta y el director lee la ficha entera por su id', () => {
    const lib = bibliotecaDelEstudio()
    const indice = indiceDeLaBiblioteca(lib.filter((f) => f.clase === 'efecto'))
    for (const r of DEL_REEL_08) expect(indice, r.id).toContain(`\`${r.id}\` · ${r.nombre}`)
    expect(fichaLegiblePorId('llamada_entrante', lib)).toMatch(/\*\*FICHA · Llamada entrante\*\* · efecto \(`llamada_entrante`\)/)
    expect(fichaLegiblePorId('llamada_entrante', lib)).toMatch(/⛔ quién llama, real/)
  })
})
