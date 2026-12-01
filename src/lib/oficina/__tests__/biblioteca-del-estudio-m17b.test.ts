/**
 * SPRINT 3 · M17b · la biblioteca crece: 15 fichas de la carpeta de marketing de una marca global (Lenovo 30-nov), los estilos M3 leídos como fichas,
 * las fichas citadas en un «Por qué» y la paleta en cada turno de la mesa de VIDEO. Puro, salvo el último bloque (el turno con puertos falsos).
 */
import { describe, expect, it } from 'vitest'
import {
  COMO_SE_USA_LA_BIBLIOTECA, FICHAS_DEL_ESTUDIO, bibliotecaDelEstudio, fichaDeEstilo, fichasCitadas, fichasDeOtrosCatalogos, indiceDeLaBiblioteca,
  problemasDeLaBiblioteca, seccionDeLaBibliotecaDelEstudio, type FichaDelEstudio,
} from '../biblioteca-del-estudio'
import { CATALOGO_DE_ESTILOS, MAX_PLANOS_DEL_RECURSO } from '../video/estilos'

const DE_LA_CARPETA = [
  'prueba_por_condiciones', 'dato_sobre_la_accion', 'reto_con_numero', 'serie_por_etapas', 'antes_durante_despues', 'un_dia_en_la_vida', 'el_experto_habla',
  'respuesta_a_una_pregunta_real', 'dialogo_de_terceros', 'cinemagraph', 'tema_del_mes', 'micro_trama', 'historia', 'analogia_visual', 'grupo_de_piezas_por_lanzamiento',
]

describe('M17b · las 15 fichas de la carpeta', () => {
  it('🔴 están las 15, más «Motion de producto», y la biblioteca entera entra sin problemas', () => {
    expect(FICHAS_DEL_ESTUDIO.map((f) => f.id)).toEqual(['motion_de_producto', ...DE_LA_CARPETA])
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
  })
  it('🔴 cada una trae al menos un ⛔ de dato real o de no inventar (la carpeta lo pide en todas)', () => {
    for (const id of DE_LA_CARPETA) {
      const f = FICHAS_DEL_ESTUDIO.find((x) => x.id === id)!
      expect(f.pide.duro.length, id).toBeGreaterThan(0)
      expect(f.pide.duro.join(' '), id).toMatch(/\breal(es)?\b|\bse inventa|\bexista\b|\bcorrect[ao]\b|\bciert[ao]\b|\bdebe serlo\b|\bnotarse\b/)
    }
  })
  it('🔴 agnósticas: ninguna nombra a la marca de la carpeta ni a un cliente', () => {
    const todo = JSON.stringify(FICHAS_DEL_ESTUDIO).toLowerCase()
    for (const nombre of ['amazfit', 'zepp', 'naufrago', 'náufrago', 'pérez', 'perez']) expect(todo, nombre).not.toContain(nombre)
  })
  it('🔴 las clases que dice el documento: estructuras, recursos, tipos de pieza, un estilo y un insumo', () => {
    const clase = (id: string) => FICHAS_DEL_ESTUDIO.find((f) => f.id === id)!.clase
    expect([clase('prueba_por_condiciones'), clase('serie_por_etapas'), clase('antes_durante_despues'), clase('grupo_de_piezas_por_lanzamiento')]).toEqual(['estructura', 'estructura', 'estructura', 'estructura'])
    expect([clase('dato_sobre_la_accion'), clase('dialogo_de_terceros'), clase('analogia_visual')]).toEqual(['recurso', 'recurso', 'recurso'])
    expect(clase('cinemagraph')).toBe('estilo')
    expect(clase('tema_del_mes')).toBe('insumo')
    expect(FICHAS_DEL_ESTUDIO.find((f) => f.id === 'micro_trama')!.parientes).toEqual(['historia'])
  })
})

describe('M17b · los estilos M3 como fichas (se leen, no se copian)', () => {
  it('🔴 un estilo del catálogo pasa a ficha con su clave, nombre, para qué sirve, ritmo, aspecto, luz y recursos', () => {
    const e = CATALOGO_DE_ESTILOS[0]
    const f = fichaDeEstilo(e)
    expect(f).toEqual({
      id: e.clave, nombre: e.nombre, clase: 'estilo',
      que_es: `${e.nombre}: ${e.aspecto}.`,
      que_logra: [e.cuando],
      ritmo: e.ritmo,
      como_se_ve: [e.aspecto, `luz ${e.luz}`],
      pide: { duro: [], ayuda: [] },
      riesgos: ['la receta pegada igual en cada plano vuelve iguales todas las escenas', `el recurso distintivo en más de ${MAX_PLANOS_DEL_RECURSO} planos deja de distinguir`],
      ejemplos: e.recursos.map((r) => `recurso distintivo: ${r}`),
      fuente: 'catálogo de estilos del estudio (M3)',
    })
  })
  it('🔴 la biblioteca trae todos los estilos del catálogo; si el catálogo cambia, cambian las fichas', () => {
    const ids = bibliotecaDelEstudio().map((f) => f.id)
    for (const e of CATALOGO_DE_ESTILOS) expect(ids).toContain(e.clave)
    expect(fichasDeOtrosCatalogos([{ ...CATALOGO_DE_ESTILOS[1], clave: 'otro_estilo' }]).filter((f) => f.clase === 'estilo').map((f) => f.id)).toEqual(['otro_estilo'])
    expect(problemasDeLaBiblioteca(fichasDeOtrosCatalogos())).toEqual([])
  })
})

describe('M17b · las fichas citadas en un «Por qué» (para el director)', () => {
  const B: FichaDelEstudio[] = bibliotecaDelEstudio()
  it('🔴 en el orden en que aparecen, sin repetir, con o sin comillas', () => {
    expect(fichasCitadas('Por qué: abre con `analogia_visual` y cierra con dato_sobre_la_accion; la analogia_visual sostiene el estilo', B)).toEqual(['analogia_visual', 'dato_sobre_la_accion'])
    expect(fichasCitadas('Por qué: MICRO_TRAMA corta para la red', B)).toEqual(['micro_trama'])
  })
  it('🔴 un id cuenta entero: «historia» no se lee dentro de «historias» ni de «mi_historia»', () => {
    expect(fichasCitadas('dos historias y mi_historia', B)).toEqual([])
    expect(fichasCitadas('una historia, no dos', B)).toEqual(['historia'])
    expect(fichasCitadas('historia_2 y 2historia', B)).toEqual([])
  })
  it('🔴 sin citas o con ids fuera de la biblioteca: vacío; solo busca en las fichas que se le dan', () => {
    expect(fichasCitadas('Por qué: una idea propia, sin fichas', B)).toEqual([])
    expect(fichasCitadas('Por qué: efecto_de_prueba', B)).toEqual([])
    expect(fichasCitadas('Por qué: efecto_de_prueba', [...B, { ...B[0], id: 'efecto_de_prueba' }])).toEqual(['efecto_de_prueba'])
    expect(fichasCitadas('micro_trama')).toEqual(['micro_trama'])
  })
})

describe('M17b · la paleta que recibe la mesa de video', () => {
  it('🔴 título, cómo se usa (paleta, no menú; solo los ⛔ son límites; citar por id en el «Por qué») y el índice', () => {
    const s = seccionDeLaBibliotecaDelEstudio()
    expect(s.split('\n').slice(0, 3)).toEqual(['## Biblioteca del estudio (paleta, no menú)', COMO_SE_USA_LA_BIBLIOTECA, ''])
    // M17e · la paleta ya no termina con el índice entero: lleva el de siempre y, del resto, «A pedido» (lo prueba biblioteca-del-estudio-m17e)
    expect(s).toContain('### A pedido')
    expect(indiceDeLaBiblioteca()).toContain('### Estilo')
    expect(COMO_SE_USA_LA_BIBLIOTECA).toMatch(/no un menú ni un reglamento/)
    expect(COMO_SE_USA_LA_BIBLIOTECA).toMatch(/Solo los ⛔ son límites/)
    expect(COMO_SE_USA_LA_BIBLIOTECA).toMatch(/nómbrala por su id en el «Por qué»/)
    // 🟡 de CC6 (21:53Z) · lo fijo del manual o de la guía de la campaña (M15) gana a la paleta
    expect(COMO_SE_USA_LA_BIBLIOTECA).toMatch(/Lo que el manual del cliente o la guía de la campaña dejan fijo manda sobre la paleta\./)
    expect(seccionDeLaBibliotecaDelEstudio([])).toBe('')
  })
})
