/**
 * 29-dic · ola 2 (CC7 20:17Z) · #1409 (animatic, CC5) rearmada sobre main con #1408 (M16 C, el gris de cada propuesta, CC4) ya publicada.
 * Los dos meten su paso justo antes de la parada del dueño (`aprobar_propuestas`). Aquí se fija que juntos no se pisan:
 * cada uno entra una vez, los dos quedan antes de la parada y nada de lo que había se pierde. US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { conEnsayoEnLaPropuesta, FUNCION_ENSAYO_3D_PROPUESTAS, PASO_DEL_ENSAYO_3D } from '../video/ensayo-del-plano'
import { conElPasoDelAnimatic, FUNCION_ANIMATIC } from '../video/paso-animatic'
import type { Plantilla } from '../tipos'

const base = (): Plantilla => ({
  familia: 'video_mesa',
  pasos: [
    { clave: 'mesa', tipo: 'codigo', quien: 'sala', funcion: 'mesa' },
    { clave: 'borrador_video', tipo: 'codigo', quien: 'sala', funcion: 'borrador_video' },
    { clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas' },
    structuredClone(PASO_DEL_ENSAYO_3D),
    { clave: 'pedido', tipo: 'codigo', quien: 'sala', funcion: 'pedido_de_video' },
  ],
  limites: { margen: 4, video: { ensayo_3d: true } },
} as unknown as Plantilla)

const funciones = (pl: Plantilla) => pl.pasos.map((p) => p.funcion)

describe('animatic y gris en la propuesta, juntos (#1409 sobre #1408)', () => {
  it('🔴 con el gris ya en la plantilla (como la viva), el animatic entra UNA vez, entre el gris y la parada; lo demás queda igual y en su orden', () => {
    const conGris = conEnsayoEnLaPropuesta(base())
    const conLosDos = { ...conGris, pasos: conElPasoDelAnimatic(conGris.pasos) }
    const f = funciones(conLosDos)
    expect(f.filter((x) => x === FUNCION_ANIMATIC)).toHaveLength(1)
    expect(f.filter((x) => x === FUNCION_ENSAYO_3D_PROPUESTAS)).toHaveLength(1)
    const parada = f.indexOf('aprobar_propuestas')
    expect(f.indexOf(FUNCION_ENSAYO_3D_PROPUESTAS)).toBe(parada - 2)
    expect(f.indexOf(FUNCION_ANIMATIC)).toBe(parada - 1)
    // nada se pierde: sin los dos pasos nuevos, la lista es la de antes
    expect(f.filter((x) => x !== FUNCION_ANIMATIC && x !== FUNCION_ENSAYO_3D_PROPUESTAS)).toEqual(funciones(base()))
    // dos veces no lo duplica
    expect(funciones({ ...conLosDos, pasos: conElPasoDelAnimatic(conLosDos.pasos) })).toEqual(f)
  })

  it('🔴 en el otro orden (primero el animatic) el gris también entra: los dos quedan antes de la parada, una vez cada uno', () => {
    const conAnimatic = { ...base(), pasos: conElPasoDelAnimatic(base().pasos) }
    const f = funciones(conEnsayoEnLaPropuesta(conAnimatic))
    const parada = f.indexOf('aprobar_propuestas')
    expect(f.filter((x) => x === FUNCION_ANIMATIC)).toHaveLength(1)
    expect(f.filter((x) => x === FUNCION_ENSAYO_3D_PROPUESTAS)).toHaveLength(1)
    expect(f.indexOf(FUNCION_ANIMATIC)).toBeLessThan(parada)
    expect(f.indexOf(FUNCION_ENSAYO_3D_PROPUESTAS)).toBeLessThan(parada)
    expect(f.filter((x) => x !== FUNCION_ANIMATIC && x !== FUNCION_ENSAYO_3D_PROPUESTAS)).toEqual(funciones(base()))
  })
})
