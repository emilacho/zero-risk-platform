/**
 * 10-dic · sprint de mejoras · fila #18 (ENCARGO Lenovo a CC4) · el criterio de composición en la hoja de la mesa.
 * Ideas adaptadas de las guías de hyperframes (HeyGen · Apache-2.0): subtítulos encima sin franja, texto en pantalla escaso que no repite la voz,
 * efectos que hacen algo, una dirección de movimiento, un respiro antes del momento clave.
 * Va SOLO cuando la pieza puede componerse (la misma condición que los subtítulos); apagada, la hoja es la de siempre.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, CRITERIO_DE_COMPOSICION } from '../mesa/pedidos'
import { traducirGuion } from '../video/guion'

const v = { segundos_min: 6, segundos_max: 15, propuestas: 1 }
const titulo = CRITERIO_DE_COMPOSICION[0]

describe('fila #18 · el criterio de composición en la hoja', () => {
  it('🔴 apagada (sin componer y con una propuesta) la hoja no lo trae', () => {
    expect(convencionDelGuion(v)).not.toContain(titulo)
    expect(convencionDelGuion({ ...v, componer: false })).not.toContain(titulo)
  })

  it('🔴 con `componer` lo trae entero, una vez, justo después de los subtítulos y antes del pie', () => {
    const h = convencionDelGuion({ ...v, componer: true })
    expect(h).toContain(CRITERIO_DE_COMPOSICION.join('\n'))
    expect(h.split(titulo).length).toBe(2)
    const sub = h.indexOf('## Subtítulos'), cri = h.indexOf(titulo), pie = h.indexOf('## Pie')
    expect(sub).toBeGreaterThan(-1)
    expect(cri).toBeGreaterThan(sub)
    expect(pie).toBeGreaterThan(cri)
  })

  it('🔴 con varias propuestas (el dueño puede elegir «con texto animado») también lo trae', () => {
    expect(convencionDelGuion({ ...v, propuestas: 2 })).toContain(CRITERIO_DE_COMPOSICION.join('\n'))
  })

  it('🔴 cubre las 5 ideas: subtítulos encima sin franja, texto escaso que no repite la voz, efecto que hace algo, un solo lado, un respiro', () => {
    const t = CRITERIO_DE_COMPOSICION.join('\n')
    expect(t).toMatch(/ENCIMA del video/)
    expect(t).toMatch(/no reserves una franja/)
    expect(t).toMatch(/no las repite/)
    expect(t).toMatch(/nunca en dos planos seguidos/)
    expect(t).toMatch(/tiene que HACER algo/)
    expect(t).toMatch(/hacia un mismo lado/)
    expect(t).toMatch(/medio segundo/)
  })

  it('🔴 si la mesa copia la sección en su guion, el traductor la ignora: no cambia planos, subtítulos ni pie', () => {
    const base = ['## Plano 1 · 0–3 s', 'Rol: captar', 'Dice: hola', 'Se ve: una mesa', '## Subtítulos', 'sí · Energía: alta', '## Pie', 'un pie', '## Etiquetas', '#a #b']
    const conCriterio = [...base.slice(0, 6), ...CRITERIO_DE_COMPOSICION, ...base.slice(6)]
    const a = traducirGuion(base.join('\n'), {})
    const b = traducirGuion(conCriterio.join('\n'), {})
    expect(b.subtitulos).toEqual(a.subtitulos)
    expect(b.subtitulos).toEqual({ energia: 'alta' })
    expect(JSON.stringify(b)).toBe(JSON.stringify(a))
  })
})
