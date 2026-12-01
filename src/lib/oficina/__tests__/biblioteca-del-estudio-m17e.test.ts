/**
 * SPRINT 3 · M17e · visto de Emilio (Lenovo 30-nov 22:20Z): la mesa recibe SIEMPRE el índice de tipos de pieza, estructuras y ganchos;
 * los estilos, recursos y demás los pide cuando los necesita (`pedir_estudio`). Puro.
 */
import { describe, expect, it } from 'vitest'
import {
  CLASES_DE_FICHA, CLASES_SIEMPRE, COMO_SE_PIDE_EL_RESTO, COMO_SE_USA_LA_BIBLIOTECA, MAX_DEL_PEDIDO_AL_ESTUDIO, bibliotecaDelEstudio, fichaLegible,
  indiceDeLaBiblioteca, respuestaDelEstudio, seccionDeLaBibliotecaDelEstudio, type FichaDelEstudio,
} from '../biblioteca-del-estudio'

const B = bibliotecaDelEstudio()
const ficha = (id: string, clase: FichaDelEstudio['clase']): FichaDelEstudio => ({
  id, nombre: `Nombre ${id}`, clase, que_es: 'algo', que_logra: ['algo'], como_se_ve: ['algo'], pide: { duro: [], ayuda: [] }, riesgos: ['algo'], ejemplos: ['algo'], fuente: 'prueba',
})

describe('M17e · lo que llega siempre al turno', () => {
  it('🔴 las clases de siempre son tipos de pieza, estructuras y ganchos', () => {
    expect([...CLASES_SIEMPRE]).toEqual(['tipo_de_pieza', 'estructura', 'gancho'])
  })
  it('🔴 la sección lleva el índice entero de las clases de siempre y ninguna línea de ficha de las demás', () => {
    const s = seccionDeLaBibliotecaDelEstudio()
    expect(s.split('\n').slice(0, 2)).toEqual(['## Biblioteca del estudio (paleta, no menú)', COMO_SE_USA_LA_BIBLIOTECA])
    expect(s).toContain(indiceDeLaBiblioteca(B.filter((f) => CLASES_SIEMPRE.includes(f.clase))))
    for (const f of B) {
      const linea = `- \`${f.id}\` · `
      expect(s.includes(linea), f.id).toBe(CLASES_SIEMPRE.includes(f.clase))
    }
  })
  it('🔴 del resto, una línea por clase con fichas, con su conteo; cómo se pide; sin clases vacías', () => {
    const fichas = [ficha('pieza_a', 'tipo_de_pieza'), ficha('estilo_a', 'estilo'), ficha('estilo_b', 'estilo'), ficha('voz_a', 'voz')]
    const s = seccionDeLaBibliotecaDelEstudio(fichas)
    const resto = s.slice(s.indexOf('### A pedido')).split('\n')
    expect(resto).toEqual(['### A pedido', COMO_SE_PIDE_EL_RESTO, '- `estilo` · estilo: 2 fichas', '- `voz` · voz: 1 ficha'])
    expect(COMO_SE_PIDE_EL_RESTO).toMatch(/`pedir_estudio`/)
    expect(s).not.toContain('`efecto`')
  })
  it('🔴 sin fichas de siempre: el «A pedido» igual; solo de siempre: sin «A pedido»; sin fichas: vacía', () => {
    expect(seccionDeLaBibliotecaDelEstudio([ficha('estilo_a', 'estilo')])).toBe(['## Biblioteca del estudio (paleta, no menú)', COMO_SE_USA_LA_BIBLIOTECA, '', '### A pedido', COMO_SE_PIDE_EL_RESTO, '- `estilo` · estilo: 1 ficha'].join('\n'))
    expect(seccionDeLaBibliotecaDelEstudio([ficha('pieza_a', 'tipo_de_pieza')])).not.toContain('### A pedido')
    expect(seccionDeLaBibliotecaDelEstudio([])).toBe('')
  })
  it('🔴 la paleta de siempre es más corta que la biblioteca entera (lo que pidió Emilio)', () => {
    expect(seccionDeLaBibliotecaDelEstudio().split('\n').length).toBeLessThan(indiceDeLaBiblioteca().split('\n').length)
  })
})

describe('M17e · pedir_estudio', () => {
  const fichas = [ficha('pieza_a', 'tipo_de_pieza'), ficha('estilo_a', 'estilo'), ficha('estilo_b', 'estilo'), ficha('voz_a', 'voz')]
  it('🔴 por clase: el índice de esa clase (sin mayúsculas ni espacios de más)', () => {
    expect(respuestaDelEstudio({ clases: [' Estilo '] }, fichas)).toEqual({ ok: true, texto: indiceDeLaBiblioteca(fichas.filter((f) => f.clase === 'estilo')) })
  })
  it('🔴 por id: la ficha entera; lo que no está, «no consta»; sin repetir', () => {
    const r = respuestaDelEstudio({ ids: ['voz_a', 'nada', 'VOZ_A'] }, fichas)
    expect(r).toEqual({ ok: true, texto: [fichaLegible(fichas[3]), '`nada`: no consta en la biblioteca.'].join('\n\n') })
  })
  it('🔴 clase desconocida o sin fichas: lo dice con las clases que hay', () => {
    const r = respuestaDelEstudio({ clases: ['colores', 'efecto'] }, fichas)
    expect(r).toEqual({ ok: true, texto: [`La clase «colores» no consta. Las clases son: ${CLASES_DE_FICHA.join(', ')}.`, 'La clase «efecto» no tiene fichas.'].join('\n\n') })
  })
  it('🔴 clases primero, ids después, en el orden pedido', () => {
    const r = respuestaDelEstudio({ ids: ['pieza_a'], clases: ['voz'] }, fichas)
    expect(r.ok && r.texto).toBe([indiceDeLaBiblioteca([fichas[3]]), fichaLegible(fichas[0])].join('\n\n'))
  })
  it('🔴 sin pedido, o con basura: no procede y dice cómo pedir', () => {
    for (const p of [{}, { clases: [], ids: [] }, { clases: 'estilo' }, { ids: [3, null, '  '] }]) {
      const r = respuestaDelEstudio(p as never, fichas)
      expect(r.ok, JSON.stringify(p)).toBe(false)
      expect(!r.ok && r.motivo).toMatch(/las clases son: tipo_de_pieza/)
    }
  })
  it('🔴 tope por llamada: más clases o más ids de la cuenta no proceden; justo en el tope, sí', () => {
    const muchos = Array.from({ length: MAX_DEL_PEDIDO_AL_ESTUDIO + 1 }, (_, i) => `x_${i}`)
    expect(respuestaDelEstudio({ ids: muchos }, fichas).ok).toBe(false)
    expect(respuestaDelEstudio({ clases: muchos }, fichas).ok).toBe(false)
    expect(respuestaDelEstudio({ ids: muchos.slice(1) }, fichas).ok).toBe(true)
  })
  it('🔴 por omisión lee la biblioteca entera', () => {
    const r = respuestaDelEstudio({ ids: ['micro_trama'] })
    expect(r).toEqual({ ok: true, texto: fichaLegible(B.find((f) => f.id === 'micro_trama')!) })
  })
})
