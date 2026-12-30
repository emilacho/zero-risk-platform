/**
 * 29-dic · ola 2 (CC7 20:17Z) · #1409 (animatic, CC5) rearmada sobre main con #1408 (M16 C, el gris de cada propuesta, CC4) ya publicada.
 * Los dos meten su paso justo antes de la parada del dueño (`aprobar_propuestas`). Aquí se fija que juntos no se pisan:
 * cada uno entra una vez, los dos quedan antes de la parada y nada de lo que había se pierde. US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { conEnsayoEnLaPropuesta, FUNCION_ENSAYO_3D_PROPUESTAS, PASO_DEL_ENSAYO_3D } from '../video/ensayo-del-plano'
import { conElPasoDelAnimatic, FUNCION_ANIMATIC } from '../video/paso-animatic'
import { conLocucionEncendida, FUNCION_LOCUCION_PROPUESTAS } from '../video/locucion-de-las-propuestas'
import { FUNCIONES_REGISTRADAS } from '../plantilla'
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

/**
 * 29-dic · #1409 rearmada sobre main `f774be8` (ya con #1392, M5 parte 2 de CC3): el choque fue la lista de funciones registradas
 * (`'animatic'` contra `'locucion_propuestas'`) y quedan las dos. Aquí se fija el orden de los PASOS cuando las dos piezas están encendidas:
 * la voz de las propuestas va antes del borrador (lo primero que se paga) y el animatic justo antes de la parada, así que la voz llega primero.
 */
describe('animatic y voz de las propuestas, juntos (#1409 sobre #1392)', () => {
  const conStoryboard = (): Plantilla => {
    const b = base()
    return { ...b, pasos: [b.pasos[0], { clave: 'imagenes_clave', tipo: 'codigo', quien: 'sala', funcion: 'imagenes_clave' }, ...b.pasos.slice(1)] } as unknown as Plantilla
  }
  const conVoz = (pl: Plantilla) => conLocucionEncendida(pl)!

  it('🔴 las dos funciones están registradas', () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_ANIMATIC)
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_LOCUCION_PROPUESTAS)
  })

  it('🔴 en los dos órdenes: la voz antes del borrador, el animatic antes de la parada y DESPUÉS de la voz; cada uno una vez; nada se pierde', () => {
    const vozPrimero = (() => { const v = conVoz(conStoryboard()); return { ...v, pasos: conElPasoDelAnimatic(v.pasos) } })()
    const animaticPrimero = conVoz({ ...conStoryboard(), pasos: conElPasoDelAnimatic(conStoryboard().pasos) })
    for (const pl of [vozPrimero, animaticPrimero]) {
      const f = funciones(pl)
      expect(f.filter((x) => x === FUNCION_ANIMATIC)).toHaveLength(1)
      expect(f.filter((x) => x === FUNCION_LOCUCION_PROPUESTAS)).toHaveLength(1)
      expect(f.indexOf(FUNCION_LOCUCION_PROPUESTAS)).toBe(f.indexOf('borrador_video') - 1)
      expect(f.indexOf(FUNCION_ANIMATIC)).toBe(f.indexOf('aprobar_propuestas') - 1)
      expect(f.indexOf(FUNCION_LOCUCION_PROPUESTAS)).toBeLessThan(f.indexOf(FUNCION_ANIMATIC))
      expect(f.filter((x) => x !== FUNCION_ANIMATIC && x !== FUNCION_LOCUCION_PROPUESTAS && x !== 'locucion')).toEqual(funciones(conStoryboard()))
    }
    expect(funciones(vozPrimero)).toEqual(funciones(animaticPrimero))
    // encender otra vez cualquiera de los dos no duplica nada
    expect(funciones(conVoz(vozPrimero))).toEqual(funciones(vozPrimero))
    expect(funciones({ ...vozPrimero, pasos: conElPasoDelAnimatic(vozPrimero.pasos) })).toEqual(funciones(vozPrimero))
  })
})
