/**
 * 01-dic · M16 C2 (CC3) · tramo 5: la tarjeta de Propuestas recibe el ensayo de cada propuesta (qué planos y el aviso de costo) para ofrecer «Ensayo 3D».
 * El camino real: hoja de la mesa → `traducirPropuestas` (con la tarifa) → artefacto → `propuestasDeLaDecision`. Puro, US$ 0, sin base.
 */
import { describe, expect, it } from 'vitest'
import { propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import { traducirPropuestas } from '../video/propuestas'

const PASOS = [{ clave: 'mesa', tipo: 'codigo', funcion: 'mesa' }, { clave: 'aprobar_propuestas', tipo: 'codigo', funcion: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } }]
const motor = (propuestas: unknown[]) => ({ vueltas: {}, artefactos: { propuestas_video: { datos: { ronda: 1, propuestas } } } })
const tarjeta = (propuestas: unknown[]) => propuestasDeLaDecision({ id: 'e1', brief_id: 'b1' }, motor(propuestas), PASOS)!.lista
const ESCENA = JSON.stringify({ figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
const hoja = (t: string, ensayo: string) => [`# Propuesta ${t}`, 'Concepto: algo', 'Duración: 8 s', 'Red: Instagram', 'Objetivo: ventas', 'Por qué: porque', '## Plano 1 · 0–4 s', 'Se ve: la clienta entra', ensayo, '## Plano 2 · 4–8 s', 'Se ve: la terraza'].join('\n')

describe('el ensayo de la propuesta llega a la tarjeta', () => {
  it('🔴 el camino real: la propuesta con ensayo lo lleva con su aviso de costo; la otra, no', () => {
    const r = traducirPropuestas([hoja('A', `Ensayo 3D: ${ESCENA}`), hoja('B', 'Ensayo 3D: ninguno')].join('\n\n'), { objetivo: 2, extraEnsayoUsdS: 0.0617 })
    if (!r.ok) throw new Error(r.motivo)
    const l = tarjeta(r.resultado.propuestas)
    expect(l[0].ensayo).toEqual({ planos: [1], segundos: 4, costo_de_lista_usd: 0.25, aviso: r.resultado.propuestas[0].ensayo!.aviso })
    expect(l[0].ensayo!.aviso).toMatch(/^Con ensayo 3D, el plano 1 \(4 s\)/)
    expect(l[1]).not.toHaveProperty('ensayo')
  })
  it('🔴 basura tolerada: sin planos válidos o sin aviso, no va (la tarjeta no ofrece la opción)', () => {
    const p = (ensayo: unknown) => ({ id: 'P1', nombre: 'Uno', guion: { segundos: 8, planos: [] }, ensayo })
    for (const e of [undefined, null, 'sí', {}, { planos: [1] }, { planos: [], aviso: 'a' }, { planos: [0, -2, 1.5, '1'], aviso: 'a' }, { planos: [1], aviso: '   ' }]) {
      expect(tarjeta([p(e)])[0], JSON.stringify(e)).not.toHaveProperty('ensayo')
    }
    expect(tarjeta([p({ planos: [2], aviso: ' a ', segundos: -1, costo_de_lista_usd: 'x' })])[0].ensayo).toEqual({ planos: [2], segundos: null, costo_de_lista_usd: null, aviso: 'a' })
  })
})
