/**
 * M11 · «Pedir cambios» por dentro · parte 1 (lo puro) · sprint IMPLEMENTAR · CC5. Certifican CC6 y CC7.
 * Emilio 21:33Z: el agente aplica el cambio por dentro con el rearmar a US$ 0 (solo se paga interpretar) · vista previa antes de aplicar.
 * Lenovo 22:30Z: generado y grabado · tope de interpretar 0,45. «Qué cambió» sale del CÓDIGO (acordado CC1/CC4 16-dic), nunca del texto del agente.
 * Por el esquema real (`procesarSalida`) y la lectura; US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { procesarSalida } from '../salida'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import type { Plantilla } from '../tipos'
import {
  cambiosPorDentroEncendidos, ESQUEMA_CAMBIO, leerCambio, lineaParaRevisar, queCambioDeLaLinea, queCambioDeLaLista, tareaDelCambio, TOPE_DE_INTERPRETAR_USD,
} from '../video/cambio'
import { revisarLineaEditada } from '../video/linea-editada'
import type { ListaDeCortes } from '../video/montajista'
import type { LineaDeLaPieza } from '../video/motor-composicion'

const LINEA: LineaDeLaPieza = {
  version: 1, relacion: '9:16', resolucion: '720p',
  clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4.2 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 6 }, { n: 3, url: 'https://b.test/3.mp4', cortar_a_s: 1.8 }],
  textos: [{ desde: 0, hasta: 2, texto: '¿Ya probaste el encocado?' }] as LineaDeLaPieza['textos'],
  cierre: { titular: 'Ven a vernos', desde: 10 } as LineaDeLaPieza['cierre'],
  subtitulos: null,
}
const tramo = (orden: number, desde: number, hasta: number, dice?: string) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x', ...(dice ? { dice } : {}) })
const LISTA: ListaDeCortes = { duracion_s: null, linea: [tramo(1, 0, 4, 'Hola'), tramo(2, 10, 16, 'el plato'), tramo(3, 20, 22, 'la cocina')], encima: [], gancho: { en_s: 0, texto: 'Mira esto' }, cierre: { texto: 'Te esperamos' }, notas: [], faltantes: [] }
const leer = (v: unknown) => {
  const r = procesarSalida(JSON.stringify(v), ESQUEMA_CAMBIO, 1, 0)
  return r.ok ? { ok: true as const, valor: r.valor } : { ok: false as const }
}

describe('lo apagado y los números', () => {
  it('🔴 apagado por plantilla; solo `true` enciende; tope de interpretar 0,45 (Lenovo 22:30Z)', () => {
    expect(cambiosPorDentroEncendidos(undefined)).toBe(false)
    expect(cambiosPorDentroEncendidos({ limites: { video: {} } } as unknown as Plantilla)).toBe(false)
    expect(cambiosPorDentroEncendidos({ limites: { video: { cambios_por_dentro: 'true' } } } as unknown as Plantilla)).toBe(false)
    expect(cambiosPorDentroEncendidos({ limites: { video: { cambios_por_dentro: 1 } } } as unknown as Plantilla)).toBe(false) // lección del 🟡 de CC7 a #1395
    expect(cambiosPorDentroEncendidos({ limites: { video: { cambios_por_dentro: true } } } as unknown as Plantilla)).toBe(true)
    expect(TOPE_DE_INTERPRETAR_USD).toBe(0.45)
    expect(CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO]).toContain('"camino"')
  })
})

describe('la respuesta del editor (esquema + lectura)', () => {
  it('🔴 montaje en el generado: la línea nueva; sin línea, error visible', () => {
    const v = leer({ camino: 'montaje', que_hace: ['acorto el gancho'], linea: { clips: [{ n: 1, cortar_a_s: 2.1 }, { n: 2, cortar_a_s: 6 }], textos: [], cierre: { titular: 'Te esperamos en el Malecón', desde: 7 } } })
    expect(v.ok).toBe(true)
    const c = leerCambio(v.ok ? v.valor : {}, 'generado')
    expect(c).toMatchObject({ ok: true, camino: 'montaje', linea: { clips: [{ n: 1, cortar_a_s: 2.1 }, { n: 2, cortar_a_s: 6 }], cierre: { titular: 'Te esperamos en el Malecón', desde: 7 } } })
    expect(leerCambio({ camino: 'montaje', que_hace: ['x'] }, 'generado')).toEqual({ ok: false, error: 'el editor dice que lo hace en el montaje pero no devolvió la línea nueva' })
  })
  it('🔴 montaje en el grabado: la lista nueva; el esquema la valida con el de la lista de cortes', () => {
    const v = leer({ camino: 'montaje', que_hace: ['quito la cocina'], lista: { linea: [tramo(1, 0, 4, 'Hola'), tramo(2, 10, 16, 'el plato')], encima: [] } })
    expect(v.ok).toBe(true)
    const c = leerCambio(v.ok ? v.valor : {}, 'grabado')
    expect(c.ok && c.camino === 'montaje' ? c.lista?.linea.map((x) => x.orden) : null).toEqual([1, 2])
    expect(leer({ camino: 'montaje', que_hace: ['x'], lista: { linea: [] } }).ok).toBe(false)
    expect(leerCambio({ camino: 'montaje', que_hace: ['x'], linea: { clips: [] } }, 'grabado')).toMatchObject({ ok: false })
  })
  it('🔴 encargo y mesa exigen lo suyo; sin camino o sin «qué hace», error', () => {
    expect(leerCambio({ camino: 'encargo', que_hace: ['falta una toma'], encargo: { que: 'el chef sirviendo', para_que: 'mostrar el plato' } }, 'grabado')).toMatchObject({ ok: true, camino: 'encargo', encargo: { que: 'el chef sirviendo' } })
    expect(leerCambio({ camino: 'encargo', que_hace: ['x'], encargo: { que: 'algo' } }, 'grabado')).toMatchObject({ ok: false })
    expect(leerCambio({ camino: 'mesa', que_hace: ['otra idea'], motivo: 'cambia la idea' }, 'generado')).toMatchObject({ ok: true, camino: 'mesa', motivo: 'cambia la idea' })
    expect(leerCambio({ camino: 'mesa', que_hace: ['x'] }, 'generado')).toMatchObject({ ok: false })
    expect(leerCambio({ camino: 'otro', que_hace: ['x'] }, 'generado')).toMatchObject({ ok: false })
    expect(leerCambio({ camino: 'mesa', que_hace: [], motivo: 'm' }, 'generado')).toMatchObject({ ok: false })
    expect(leer({ camino: 'montaje', que_hace: [] }).ok).toBe(false)
    expect(leer({ camino: 'reparar', que_hace: ['x'] }).ok).toBe(false)
  })
  it('🔴 la dirección de cada clip la pone el código (de la línea compuesta), y la revisión de siempre la acepta', () => {
    const p = { clips: [{ n: 2, cortar_a_s: 5 }, { n: 1, cortar_a_s: 2.1 }], textos: [], cierre: null }
    const r = lineaParaRevisar(LINEA, p)
    expect(r.clips).toEqual([{ n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 5 }, { n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 2.1 }])
    expect(revisarLineaEditada(LINEA, r)).toMatchObject({ ok: true, segundos: 7.1 })
    expect(revisarLineaEditada(LINEA, lineaParaRevisar(LINEA, { clips: [{ n: 9, cortar_a_s: 2 }], textos: [], cierre: null })).ok).toBe(false)
  })
})

describe('«qué cambió» (en código)', () => {
  it('🔴 generado: quitado, orden, cortes, textos, cierre y duración', () => {
    const nueva = { clips: [{ n: 2, url: 'u2', cortar_a_s: 6 }, { n: 1, url: 'u1', cortar_a_s: 2.1 }], textos: [{ desde: 0, hasta: 2, texto: 'Mira el plato' }], cierre: { titular: 'Te esperamos en el Malecón', desde: 7 } } as unknown as LineaDeLaPieza
    expect(queCambioDeLaLinea(LINEA, nueva)).toEqual([
      'se quitó el plano 3 (1,8 s)',
      'cambió el orden de los planos: 2, 1',
      'plano 1: de 4,2 s a 2,1 s',
      'texto nuevo: «Mira el plato» (0–2 s)',
      'se quitó el texto «¿Ya probaste el encocado?»',
      'cierre: de «Ven a vernos» a «Te esperamos en el Malecón»',
      'duración: de 12 s a 8,1 s',
    ])
    expect(queCambioDeLaLinea(LINEA, LINEA)).toEqual([])
    expect(queCambioDeLaLinea(LINEA, { ...LINEA, cierre: null })).toEqual(['se quitó el cierre'])
    expect(queCambioDeLaLinea({ ...LINEA, cierre: null }, LINEA)).toEqual(['cierre nuevo: «Ven a vernos»'])
  })
  it('🔴 quitar un plano del medio no cuenta como «cambio de orden»', () => {
    expect(queCambioDeLaLinea(LINEA, { ...LINEA, clips: [LINEA.clips[0], LINEA.clips[2]] })).toEqual(['se quitó el plano 2 (6 s)', 'duración: de 12 s a 6 s'])
  })
  it('🔴 grabado: tramos quitados y nuevos (con lo que se dice), orden, gancho, cierre y duración', () => {
    const nueva: ListaDeCortes = { ...LISTA, linea: [tramo(1, 10, 16, 'el plato'), tramo(2, 0, 3, 'Hola')], gancho: { en_s: 0, texto: 'El plato primero' }, cierre: { texto: 'Te esperamos en el Malecón' } }
    expect(queCambioDeLaLista(LISTA, nueva)).toEqual([
      'se quitó el tramo 1 (toma, 0–4 s): «Hola»',
      'se quitó el tramo 3 (toma, 20–22 s): «la cocina»',
      'tramo nuevo 2 (toma, 0–3 s): «Hola»',
      'gancho: de «Mira esto» a «El plato primero»',
      'cierre: de «Te esperamos» a «Te esperamos en el Malecón»',
      'duración: de 12 s a 9 s',
    ])
    expect(queCambioDeLaLista(LISTA, { ...LISTA, linea: [LISTA.linea[1], LISTA.linea[0], LISTA.linea[2]] })).toEqual(['cambió el orden de los tramos que se quedan'])
    expect(queCambioDeLaLista(LISTA, LISTA)).toEqual([])
  })
})

describe('el pedido al editor', () => {
  it('🔴 generado: el pedido del dueño tal cual, la línea vigente legible, el camino montaje SIN alargar ni agregar, y sin costos', () => {
    const t = tareaDelCambio({ pedido: '  El gancho es muy largo.  ', red: 'instagram', formato: 'reel', contrato: CONTRATOS_EN_TEXTO[ESQUEMA_CAMBIO], linea: LINEA })
    expect(t).toContain('«El gancho es muy largo.»')
    expect(t).toContain('- Clips ya pagados, en su orden (plano · segundos): 1 · 4,2 s → 2 · 6 s → 3 · 1,8 s (total 12 s)')
    expect(t).toContain('- Cierre: «Ven a vernos» desde 10 s')
    expect(t).toMatch(/nunca alargar ni agregar uno nuevo/)
    expect(t).toContain('No pongas costos')
    expect(t).not.toContain('## El material grabado')
  })
  it('🔴 grabado: la lista vigente y el material; el camino montaje devuelve `lista`', () => {
    const t = tareaDelCambio({ pedido: 'Quita la cocina', red: 'tiktok', formato: 'reel', contrato: 'X', lista: LISTA, material: [{ video_id: 'toma', nombre: 'IMG_1.MOV', duracion_s: 30, tiene_audio: true, transcripcion: [], descripcion: [] }] })
    expect(t).toContain('## La lista de cortes vigente')
    expect(t).toContain('"dice":"la cocina"')
    expect(t).toContain('## El material grabado (1 clips)')
    expect(t).toContain('Devuelve la lista de cortes NUEVA y entera en `lista`')
  })
})
