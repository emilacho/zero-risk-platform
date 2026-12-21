/**
 * M8 · LOS BLOQUES CON TIEMPO MANDAN EN LA REVISIÓN DE CALIDAD · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5. Certifican CC6 y CC7.
 * Decisión de Emilio (21-dic 21:28Z): «los bloques con tiempo deben mandar: la revisión de calidad comprueba cada bloque en su tiempo».
 * Reel 26 (literal): «0–3 s Hook…», «3–12 s Problema…», «12–25 s Solución + prueba», «25–30 s CTA».
 * Se prueba por el camino real del paso: `cuadros_video` (lee la llave de la plantilla) → `armarPedidoV` (el pedido a la mirada) → `procesarSalida` (el esquema)
 * → `procesarValorV` (las fichas). US$ 0, sin red: los puertos son de mentira y la estructura es la que escribe la mesa con la plantilla de `mesa/pedidos.ts`.
 *  · APAGADO (la plantilla de hoy): el pedido, el artefacto y las fichas son los de siempre.
 *  · ENCENDIDO: la estructura viaja TAL CUAL a la mirada; cada bloque marcado «no se cumple» BLOQUEA; pedidos y sin respuesta, una sugerencia.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { procesarSalida } from '../salida'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import { bloquesEnLaRevisionEncendido, estructuraParaLaRevision, fichasDeLosBloques, leerPorBloque, } from '../video/bloques'
import { avisoDeLaMiradaALaMesa, leerMirada, miradaLegible, PASO_MIRAR_VIDEO, tareaDeLaMirada } from '../video/mirada'
import type { Plano } from '../video/guion'
import type { Estado, Plantilla } from '../tipos'
import type { Encargo, Puertos } from '../puertos'

// la «## Estructura» como la escribe la mesa con la plantilla de `mesa/pedidos.ts` (sin el encabezado, como la guarda `guion.ts`)
const ESTRUCTURA = [
  'Bloques: Gancho 0–3 s · Problema 3–8 s · Solución 8–13 s · Llamado 13–15 s',
  'Apertura: la mano que abre la caja · Momento clave: el producto encendido · Cierre: el logo sobre la mesa',
  'Sello: la luz naranja que barre el cuadro · en planos: 1 y 4',
].join('\n')
const PLANOS: Plano[] = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'la mano que abre la caja', rol: 'captar' },
  { n: 2, desde: 3, hasta: 8, se_ve: 'la persona frustrada', rol: 'problema' },
  { n: 3, desde: 8, hasta: 13, se_ve: 'el producto encendido', rol: 'solución', producto: true },
  { n: 4, desde: 13, hasta: 15, se_ve: 'el logo sobre la mesa', rol: 'llamado' },
]
const PASO = VIDEO_MESA.pasos.find((p) => p.clave === PASO_MIRAR_VIDEO)!
const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
const cuadrosDe = (planos: Plano[]) => planos.map((p) => ({ plano: p.n, segundo: (p.desde + p.hasta) / 2, parte: 'medio' as const, url: `https://x.test/c${p.n}.jpg` }))
// `gasto` alto = no cabe la vuelta a la mesa (queda la ficha que bloquea); bajo = el video vuelve solo a la mesa
const estadoCon = (cv: Record<string, unknown>, estructura: string | null = ESTRUCTURA, gasto = 999): Estado => ({
  ultimo: 1, pasos_ejecutados: 9, gasto_usd: gasto, vueltas: {}, fichas: [], artefactos: {
    encargo: art({ brief: { texto: 'FILA', red: 'instagram', formato: 'reel' }, proporcion: '9:16', F: { fotos: [] } }),
    guion: art({ planos: PLANOS, segundos: 15, ...(estructura !== null ? { estructura } : {}) }),
    cuadros_video: art({ cuadros: cuadrosDe(PLANOS), hay_cuadros: true, senales: null, ...cv }),
  },
} as unknown as Estado)
const conLlave = (pl: Plantilla, v: boolean): Plantilla => ({ ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video ?? {}), bloques_en_la_revision: v } } } as Plantilla)

describe('la llave', () => {
  it('🔴 la plantilla de hoy la trae APAGADA (nada cambia hasta un dale de Emilio)', () => {
    expect(bloquesEnLaRevisionEncendido(VIDEO_MESA)).toBe(false)
    expect(bloquesEnLaRevisionEncendido(conLlave(VIDEO_MESA, true))).toBe(true)
    // solo `true` enciende (un texto o un 1 no)
    expect(bloquesEnLaRevisionEncendido({ limites: { video: { bloques_en_la_revision: 'true' } } } as unknown as Plantilla)).toBe(false)
    expect(bloquesEnLaRevisionEncendido({ limites: { video: { bloques_en_la_revision: 1 } } } as unknown as Plantilla)).toBe(false) // 🟡 CC7 23:14Z
  })
})

describe('cuadros_video: la estructura viaja con los cuadros SOLO con la llave encendida', () => {
  const puertos = (): Puertos => ({
    descargar: async () => Buffer.from('mp4'),
    sacarCuadros: async (_b: Buffer, planos: Plano[]) => ({ duracion_s: 15, cuadros: planos.map((p) => ({ plano: p.n, segundo: (p.desde + p.hasta) / 2, parte: 'medio', bytes: Buffer.from('jpg') })), senales: null, guion_grafico: [] }),
    guardarArchivos: async (_r: string, xs: Array<{ nombre: string }>) => ({ ok: true, urls: Object.fromEntries(xs.map((x) => [x.nombre, `https://x.test/${x.nombre}`])) }),
  } as unknown as Puertos)
  const encargo = (e: Estado): Encargo => ({ id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { ...e, artefactos: { ...e.artefactos, video: art({ video_url: 'https://x.test/v.mp4' }) } } } as unknown as Encargo)
  const pasoCuadros = VIDEO_MESA.pasos.find((p) => p.funcion === 'cuadros_video')!

  it('🔴 apagada: el artefacto es el de siempre (sin `bloques_del_guion`)', async () => {
    const r = await ejecutarCodigoV(puertos(), encargo(estadoCon({})), VIDEO_MESA, pasoCuadros)
    expect(r.res?.artefacto?.hay_cuadros).toBe(true)
    expect(r.res?.artefacto).not.toHaveProperty('bloques_del_guion')
  })
  it('🔴 encendida: guarda la estructura TAL CUAL la escribió la mesa', async () => {
    const r = await ejecutarCodigoV(puertos(), encargo(estadoCon({})), conLlave(VIDEO_MESA, true), pasoCuadros)
    expect(r.res?.artefacto?.bloques_del_guion).toBe(ESTRUCTURA)
  })
  it('🔴 encendida pero la mesa no escribió estructura: no se inventa una', async () => {
    const r = await ejecutarCodigoV(puertos(), encargo(estadoCon({}, null)), conLlave(VIDEO_MESA, true), pasoCuadros)
    expect(r.res?.artefacto).not.toHaveProperty('bloques_del_guion')
    expect(estructuraParaLaRevision('   ')).toBeNull()
    // entera: no se recorta lo que escribió la mesa (regla G9, sin cortes nuevos)
    expect(estructuraParaLaRevision('x'.repeat(4000))).toHaveLength(4000)
  })
})

describe('el pedido a la mirada', () => {
  it('🔴 sin bloques en los cuadros: el pedido de siempre (ni la sección ni `por_bloque`)', () => {
    const t = armarPedidoV(PASO, estadoCon({}))!
    expect(t.task).not.toContain('## Los bloques del guion')
    expect(t.task).not.toContain('por_bloque')
    // el contrato de siempre no cambia
    expect(CONTRATOS_EN_TEXTO['mirada_video.v1']).not.toContain('por_bloque')
  })
  it('🔴 con bloques: la estructura entera, en su tiempo, después de los planos, y el formato de `por_bloque`', () => {
    const t = armarPedidoV(PASO, estadoCon({ bloques_del_guion: ESTRUCTURA }))!
    expect(t.task).toContain('## Los bloques del guion (cada uno tiene que cumplirse EN SU TIEMPO)')
    expect(t.task).toContain(`<estructura>\n${ESTRUCTURA}\n</estructura>`)
    expect(t.task).toContain('Agrega a tu JSON el campo `por_bloque`')
    expect(t.task.indexOf('## Los planos del guion')).toBeLessThan(t.task.indexOf('## Los bloques del guion'))
    // un solo gancho (decisión de Emilio): el pedido no pide variantes de gancho
    expect(t.task).not.toMatch(/variantes? de(l)? gancho/i)
  })
  it('🔴 la misma sección sale de `tareaDeLaMirada` directo (la usa también el material grabado)', () => {
    const t = tareaDeLaMirada({ cuadros: cuadrosDe(PLANOS), planos: PLANOS, segundos: 15, brief_texto: 'FILA', red: 'instagram', formato: 'reel', contrato: '{}', estructura: ESTRUCTURA })
    expect(t.task).toContain('Gancho 0–3 s · Problema 3–8 s')
  })
})

describe('la respuesta: esquema, lectura y fichas', () => {
  const respuesta = (por_bloque: unknown, coincide = true) => JSON.stringify({ coincide, orden_respetado: true, faltantes: coincide ? [] : [{ plano: 1, que_falta: 'el gancho no frena' }], por_plano: [{ plano: 1, se_ve: 'una caja' }], para_la_mesa: '', ...(por_bloque !== undefined ? { por_bloque } : {}) })
  const BLOQUES = [
    { bloque: 'Gancho', desde: 0, hasta: 3, cumple: false, motivo: 'los 3 primeros segundos son una caja cerrada: nada frena el dedo' },
    { bloque: 'Problema', desde: 3, hasta: 8, cumple: true, motivo: 'la persona frustrada' },
    { bloque: 'Solución', desde: 8, hasta: 13, cumple: true, motivo: 'el producto encendido' },
    { bloque: 'Llamado', desde: 13, hasta: 15, cumple: true, motivo: 'el logo y el pedido' },
  ]
  const valor = (texto: string) => {
    const s = procesarSalida(texto, 'mirada_video.v1', 0, 1)
    expect(s.ok).toBe(true)
    return (s as { valor: Record<string, unknown> }).valor
  }

  it('🔴 el esquema acepta `por_bloque` y sigue aceptando la respuesta de siempre; un bloque sin `cumple` falla el formato', () => {
    expect(procesarSalida(respuesta(BLOQUES), 'mirada_video.v1', 0, 1).ok).toBe(true)
    expect(procesarSalida(respuesta(undefined), 'mirada_video.v1', 0, 1).ok).toBe(true)
    expect(procesarSalida(respuesta([{ bloque: 'Gancho', desde: 0, hasta: 3 }]), 'mirada_video.v1', 0, 1).ok).toBe(false)
  })
  it('🔴 leer: nada se inventa (sin nombre o sin `cumple` no cuenta); sin bloques, la mirada de siempre', () => {
    expect(leerPorBloque([{ bloque: '', cumple: true }, { bloque: 'X' }, { bloque: 'Gancho', cumple: false, desde: '0', hasta: 3 }])).toEqual([{ bloque: 'Gancho', desde: 0, hasta: 3, cumple: false, motivo: '' }])
    expect(leerMirada(JSON.parse(respuesta(undefined)))).not.toHaveProperty('por_bloque')
  })
  it('🔴 un bloque que NO se cumple cuenta como «no coincide»: si cabe, el video vuelve SOLO a la mesa con el bloque en el aviso', () => {
    const r = procesarValorV(PASO, valor(respuesta(BLOQUES, true)), estadoCon({ bloques_del_guion: ESTRUCTURA }, ESTRUCTURA, 0), VIDEO_MESA)!.res
    expect(r.artefacto?.vuelve_a_la_mesa).toBe(true)
    expect(String(r.artefacto?.aviso_a_la_mesa)).toContain('- bloque «Gancho» (0–3 s): no se cumple en su tiempo')
    // todo cumple y coincide: no vuelve
    const ok = procesarValorV(PASO, valor(respuesta(BLOQUES.map((b) => ({ ...b, cumple: true })))), estadoCon({ bloques_del_guion: ESTRUCTURA }, ESTRUCTURA, 0), VIDEO_MESA)!.res
    expect(ok.artefacto?.vuelve_a_la_mesa).toBe(false)
  })
  it('🔴 un bloque que NO se cumple BLOQUEA aunque el agente diga que el video coincide, si ya no cabe volver (los bloques mandan)', () => {
    const e = estadoCon({ bloques_del_guion: ESTRUCTURA })
    const r = procesarValorV(PASO, valor(respuesta(BLOQUES, true)), e, VIDEO_MESA)!.res
    const f = r.fichas ?? []
    expect(f).toHaveLength(1)
    expect(f[0].gravedad).toBe('bloquea')
    expect(f[0].que).toContain('el bloque «Gancho» (0–3 s) no se cumple en su tiempo')
    expect(f[0].que).toContain('nada frena el dedo')
    expect(miradaLegible(leerMirada(valor(respuesta(BLOQUES))))).toContain('«Gancho» (0–3 s): NO se cumple')
  })
  it('🔴 si el video tampoco coincide: la ficha de siempre MÁS la del bloque', () => {
    const e = estadoCon({ bloques_del_guion: ESTRUCTURA })
    const r = procesarValorV(PASO, valor(respuesta(BLOQUES, false)), e, VIDEO_MESA)!.res
    const que = (r.fichas ?? []).map((x) => String(x.que))
    expect(que.some((x) => x.startsWith('el agente que miró el video dice que no cuenta'))).toBe(true)
    expect(que.some((x) => x.startsWith('el bloque «Gancho»'))).toBe(true)
  })
  it('🔴 todos los bloques se cumplen: ninguna ficha', () => {
    const e = estadoCon({ bloques_del_guion: ESTRUCTURA })
    const r = procesarValorV(PASO, valor(respuesta(BLOQUES.map((b) => ({ ...b, cumple: true })))), e, VIDEO_MESA)!.res
    expect(r.fichas ?? []).toEqual([])
  })
  it('🔴 se pidieron los bloques y el agente no devolvió ninguno: SUGERENCIA (nadie los comprobó, no se da por bueno en silencio)', () => {
    const r = procesarValorV(PASO, valor(respuesta(undefined)), estadoCon({ bloques_del_guion: ESTRUCTURA }), VIDEO_MESA)!.res
    expect((r.fichas ?? []).map((x) => [x.gravedad, x.que])).toEqual([['sugerencia', 'la revisión del video no comprobó los bloques del guion: el agente no devolvió ningún bloque']])
  })
  it('🔴 apagada (no se pidieron): aunque el agente mande `por_bloque`, las fichas son las de siempre', () => {
    const r = procesarValorV(PASO, valor(respuesta(BLOQUES, true)), estadoCon({}), VIDEO_MESA)!.res
    expect(r.fichas ?? []).toEqual([])
    expect(fichasDeLosBloques(leerPorBloque(BLOQUES), false)).toEqual([])
    // y aunque quepa volver a la mesa, un bloque que nadie pidió no la hace volver
    const conEspacio = procesarValorV(PASO, valor(respuesta(BLOQUES, true)), estadoCon({}, ESTRUCTURA, 0), VIDEO_MESA)!.res
    expect(conEspacio.artefacto?.vuelve_a_la_mesa).toBe(false)
  })
  it('🔴 cuando el video vuelve a la mesa, el aviso nombra el bloque que no se cumplió', () => {
    const aviso = avisoDeLaMiradaALaMesa(leerMirada(valor(respuesta(BLOQUES, false))))
    expect(aviso).toContain('- bloque «Gancho» (0–3 s): no se cumple en su tiempo · los 3 primeros segundos son una caja cerrada')
  })
})
