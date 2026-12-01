/**
 * 1-dic · Sprint 3 · M7 · el efecto por plano en la tarjeta de propuestas (CC4 · boceto `raw/evidencia/2026-12-01-boceto-m7-efecto-por-plano/` · DALE de Emilio 08:05Z).
 * La plataforma manda `efectos: [{ id, nombre, dato }]` por plano, salidos del guion que guardó la mesa; el tablero los dibuja. Puro, US$ 0, sin base.
 */
import { describe, expect, it } from 'vitest'
import { efectosDeLaTarjeta, propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import { traducirGuion } from '../video/guion'

const PASOS = [{ clave: 'mesa', tipo: 'codigo', funcion: 'mesa' }, { clave: 'aprobar_propuestas', tipo: 'codigo', funcion: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } }]
const plano = (n: number, efectos?: unknown) => ({ n, desde: (n - 1) * 4, hasta: n * 4, se_ve: `plano ${n}`, ...(efectos === undefined ? {} : { efectos }) })
const motor = (planos: unknown[]) => ({ vueltas: {}, artefactos: { propuestas_video: { datos: { ronda: 1, propuestas: [{ id: 'P1', nombre: 'Uno', guion: { segundos: 12, planos } }] } } } })
const tarjeta = (planos: unknown[]) => propuestasDeLaDecision({ id: 'e1', brief_id: 'b1' }, motor(planos), PASOS)!.lista[0].planos

describe('M7 · el efecto por plano en la tarjeta', () => {
  it('🔴 cada plano lleva sus efectos con el nombre del catálogo y su dato; sin efecto, lista vacía', () => {
    const p = tarjeta([
      plano(1, [{ id: 'corte_de_navaja' }]),
      plano(2, [{ id: 'billete', dato: '1.200 clientes' }, { id: 'palabra_a_lapiz' }]),
      plano(3),
    ])
    expect(p.map((x) => x.efectos)).toEqual([
      [{ id: 'corte_de_navaja', nombre: 'Corte de navaja', dato: null }],
      [{ id: 'billete', nombre: 'Billete', dato: '1.200 clientes' }, { id: 'palabra_a_lapiz', nombre: 'Palabra a lápiz', dato: null }],
      [],
    ])
  })
  it('🔴 el camino real: lo que escribe la mesa en «Efecto:» llega igual a la tarjeta', () => {
    const g = traducirGuion(['## Plano 1 · 0–4 s', 'Se ve: el local', 'Efecto: Blade slice; Banknote · dato: 1.200 clientes', '## Plano 2 · 4–8 s', 'Se ve: el plato', 'Efecto: ninguno', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(tarjeta(g.planos).map((x) => x.efectos)).toEqual([
      [{ id: 'corte_de_navaja', nombre: 'Corte de navaja', dato: null }, { id: 'billete', nombre: 'Billete', dato: '1.200 clientes' }],
      [],
    ])
  })
  it('🔴 lo que no está en el catálogo, o viene por un nombre que no es su id, no se muestra (no se adivina)', () => {
    expect(efectosDeLaTarjeta([{ id: 'inventado' }, { id: 'Blade slice' }, { id: 'corte_de_navaja' }])).toEqual([{ id: 'corte_de_navaja', nombre: 'Corte de navaja', dato: null }])
  })
  it('🔴 basura tolerada: no es lista, elementos sin id o con id que no es texto, dato vacío', () => {
    for (const x of [undefined, null, 'corte_de_navaja', { id: 'corte_de_navaja' }, 3]) expect(efectosDeLaTarjeta(x), String(x)).toEqual([])
    expect(efectosDeLaTarjeta([null, 'x', { id: 7 }, { dato: '1' }, { id: 'corte_de_navaja', dato: '   ' }])).toEqual([{ id: 'corte_de_navaja', nombre: 'Corte de navaja', dato: null }])
  })
  it('🔴 el dato llega tal como lo guardó el guion (recortado), sin tocar sus cifras', () => {
    expect(efectosDeLaTarjeta([{ id: 'billete', dato: '  35 años  ' }])).toEqual([{ id: 'billete', nombre: 'Billete', dato: '35 años' }])
  })
  it('el orden de los efectos es el del guion', () => {
    expect(efectosDeLaTarjeta([{ id: 'palabra_a_lapiz' }, { id: 'corte_de_navaja' }]).map((e) => e.id)).toEqual(['palabra_a_lapiz', 'corte_de_navaja'])
  })
})
