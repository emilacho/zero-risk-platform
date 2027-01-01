/**
 * Fila 29 · la forma de arriba de los dos turnos del director (`salida.ts`, `documento_vision.v1` y `documento_planos.v1`) · CC1 · 1-ene-2027. Puro, US$ 0.
 * Lo de adentro lo valida `leerRespuestaDelDirector` (ver `documento-maestro-sala.test.ts` y compañía); aquí, que falte lo de arriba falla el formato.
 */
import { describe, expect, it } from 'vitest'
import { ESQUEMAS, validar } from '../../salida'
import { ESQUEMAS_REGISTRADOS } from '../../plantilla'
import { CONTRATOS_EN_TEXTO } from '../../pedidos'

const vision = {
  tratamiento: { objetivo: 'o', publico: 'p', idea: 'i', tono: 't', estilo_visual: 'e', sonido: 's', fuentes: [{ que: 'q', origen: 'manual' }], casting: [] },
  referencias: { elementos: [{ id: 'r1', tipo: 'producto', nombre: 'el producto', origen: 'material_del_dueno', detalle: 'foto f1' }] },
}
const planos = {
  lista_de_planos: { filas: [{ plano: 1, herramienta: 'A6', encuadre: 'plano medio', duracion_s: 3 }] },
  faltantes: [{ que: 'el horario', origen: 'falta_dato', a_quien_se_pide: 'el dueño' }],
}

describe('fila 29 · la forma de los dos turnos del director', () => {
  it('están registrados y tienen su contrato en texto', () => {
    for (const k of ['documento_vision.v1', 'documento_planos.v1']) {
      expect(ESQUEMAS_REGISTRADOS as readonly string[]).toContain(k)
      expect(ESQUEMAS[k]).toBeDefined()
      expect(CONTRATOS_EN_TEXTO[k]).toBeTruthy()
    }
  })

  it('la visión completa pasa; sin tratamiento, sin referencias o sin «fuentes» falla', () => {
    const e = ESQUEMAS['documento_vision.v1']
    expect(validar(e, vision)).toEqual([])
    expect(validar(e, { referencias: vision.referencias })).toContain('$.tratamiento: falta')
    expect(validar(e, { tratamiento: vision.tratamiento })).toContain('$.referencias: falta')
    const { fuentes: _f, ...sinFuentes } = vision.tratamiento
    expect(validar(e, { ...vision, tratamiento: sinFuentes })).toContain('$.tratamiento.fuentes: falta')
    expect(validar(e, { ...vision, referencias: { elementos: [{ id: 'r1', tipo: 'producto', nombre: 'x' }] } })).toContain('$.referencias.elementos[0].origen: falta')
  })

  it('los planos completos pasan; sin filas, con la lista vacía o con un faltante sin a quién se pide falla', () => {
    const e = ESQUEMAS['documento_planos.v1']
    expect(validar(e, planos)).toEqual([])
    expect(validar(e, { lista_de_planos: planos.lista_de_planos })).toEqual([])
    expect(validar(e, { faltantes: [] })).toContain('$.lista_de_planos: falta')
    expect(validar(e, { lista_de_planos: { filas: [] } })).toContain('$.lista_de_planos.filas: faltan elementos (mín. 1)')
    expect(validar(e, { ...planos, faltantes: [{ que: 'x', origen: 'falta_dato' }] })).toContain('$.faltantes[0].a_quien_se_pide: falta')
    expect(validar(e, { lista_de_planos: { filas: [{ plano: 1 }] } })).toContain('$.lista_de_planos.filas[0].herramienta: falta')
  })
})
