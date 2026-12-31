/**
 * 21-dic · M5 parte 2 (CC3) · LA VOZ FIJA EL LARGO DE CADA PLANO, antes del borrador y de las propuestas.
 * Decisión de Emilio (21:25Z): «una sola locución por pieza antes del animatic que fija el largo de cada plano».
 * Respuestas de Lenovo (22:05Z): P1 A · P2 voz + 0,4 s hacia arriba, mínimo 4 s, sin recortar, aviso en Riesgos · P3 la fila «Voz» sigue y, si cambia, se regraba · P4 el perfil que exista.
 * US$ 0: servicio y almacén falsos. Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
 */
import { describe, expect, it } from 'vitest'
import { avisoDelLargo, avisosDelPlanoLargo, conLargosDeLaVoz, largoConVoz, RESPIRACION_S } from '../src/lib/oficina/video/largos-de-la-voz'
import { conLocucionEncendida, FUNCION_LOCUCION_PROPUESTAS, pasoDeLocucionDeLasPropuestas, PASO_LOCUCION_FINAL, PASO_LOCUCION_PROPUESTAS } from '../src/lib/oficina/video/locucion-de-las-propuestas'
import { locucionYaGrabada, pasoDeLocucion, type PerfilDeVoz } from '../src/lib/oficina/video/locucion'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS, validarPlantilla } from '../src/lib/oficina/plantilla'
import { VIDEO_MESA, VIDEO_MESA_ENCENDIDA } from '../src/lib/oficina/plantillas/video-mesa'
import { fichaPorOmision } from '../src/lib/video/parametros'
import type { Encargo, Puertos } from '../src/lib/oficina/puertos'
import type { Plano } from '../src/lib/oficina/video/guion'

const MIN = fichaPorOmision().segundos_min

/** un wav PCM16 mono de `s` segundos a 24 kHz */
function wav(s: number): Buffer {
  const datos = Buffer.alloc(Math.round(s * 24000) * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos.length, 40)
  return Buffer.concat([h, datos])
}

describe('M5 · la regla del largo (P2 de Lenovo)', () => {
  it('🔴 el mínimo es el del proveedor (4 s en Seedance 2.5)', () => {
    expect(MIN).toBe(4)
    expect(RESPIRACION_S).toBe(0.4)
  })
  it('🔴 voz + 0,4 s, hacia arriba al segundo; nunca menos de 4 s', () => {
    expect(largoConVoz(1, 4)).toBe(4)
    expect(largoConVoz(3.6, 4)).toBe(4)
    expect(largoConVoz(3.61, 4)).toBe(5)
    expect(largoConVoz(4.6, 4)).toBe(5)
    expect(largoConVoz(5.2, 4)).toBe(6)
    expect(largoConVoz(9.9, 4)).toBe(11)
  })
  it('🔴 un segundo justo no sube al siguiente: 2,6 + 0,4 = 3 (no 4); en todo el rango de milésimas hasta 30 s', () => {
    for (let ms = 1; ms <= 30000; ms++) {
      const v = ms / 1000
      expect(largoConVoz(v, 1)).toBe(Math.max(1, Math.ceil((ms + 400) / 1000)))
    }
    expect(largoConVoz(2.6, 1)).toBe(3)
    expect(largoConVoz(4.6, 1)).toBe(5)
    expect(largoConVoz(0.2, 1)).toBe(1)
  })
  const g = { segundos: 12, planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'a' }, { n: 2, desde: 4, hasta: 8, se_ve: 'b' }, { n: 3, desde: 8, hasta: 12, se_ve: 'c' }] as Plano[] }
  it('🔴 re-encadena los tiempos: los planos con voz cambian, el resto conserva su largo; `segundos` = la suma', () => {
    const r = conLargosDeLaVoz(g, [{ plano: 1, duracion_s: 5.2 }, { plano: 3, duracion_s: 2 }], 4)
    expect(r.guion.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 6], [2, 6, 10], [3, 10, 14]])
    expect(r.guion.segundos).toBe(14)
    expect(r.largos).toEqual([{ plano: 1, antes_s: 4, ahora_s: 6, voz_s: 5.2 }, { plano: 2, antes_s: 4, ahora_s: 4 }, { plano: 3, antes_s: 4, ahora_s: 4, voz_s: 2 }])
  })
  it('🔴 un plano CORTO con voz corta sube al mínimo; lo demás de cada plano no se toca', () => {
    const corto = { segundos: 5, planos: [{ n: 1, desde: 0, hasta: 2, se_ve: 'a', locucion: 'hola', sonido: [{ papel: 'pop', en_s: 1 }] }, { n: 2, desde: 2, hasta: 5, se_ve: 'b' }] as Plano[] }
    const r = conLargosDeLaVoz(corto, [{ plano: 1, duracion_s: 1 }], 4)
    expect(r.guion.planos[0]).toEqual({ n: 1, desde: 0, hasta: 4, se_ve: 'a', locucion: 'hola', sonido: [{ papel: 'pop', en_s: 1 }] })
    expect(r.guion.planos[1]).toMatchObject({ desde: 4, hasta: 7 })
  })
  it('🔴 no muta el guion de entrada; una duración rara o de un plano que no existe se ignora', () => {
    const copia = JSON.parse(JSON.stringify(g))
    const r = conLargosDeLaVoz(g, [{ plano: 9, duracion_s: 3 }, { plano: 2, duracion_s: Number.NaN }, { plano: 1, duracion_s: 0 }], 4)
    expect(g).toEqual(copia)
    expect(r.guion.planos.map((p) => [p.desde, p.hasta])).toEqual([[0, 4], [4, 8], [8, 12]])
  })
  it('🔴 🟡 CC7 (l7) · una voz de 0 s no cuenta: el plano conserva su largo (no baja al mínimo)', () => {
    const largo = { segundos: 10, planos: [{ n: 1, desde: 0, hasta: 7, se_ve: 'a' }, { n: 2, desde: 7, hasta: 10, se_ve: 'b' }] as Plano[] }
    const r = conLargosDeLaVoz(largo, [{ plano: 1, duracion_s: 0 }], 4)
    expect(r.guion.planos.map((p) => [p.desde, p.hasta])).toEqual([[0, 7], [7, 10]])
    expect(r.largos[0]).toEqual({ plano: 1, antes_s: 7, ahora_s: 7 })
  })
  it('🔴 el aviso de Riesgos solo si se pasa del máximo; nombra la propuesta', () => {
    expect(avisoDelLargo(15, 15)).toBeNull()
    expect(avisoDelLargo(16, 15, 'P2')).toBe('P2: con la voz, la pieza dura 16 s y el máximo pedido es 15 s; no se recorta ni se acelera la voz')
  })
})

// ───────────────────────── el paso ─────────────────────────
const PERFIL: PerfilDeVoz = { motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-11-29T15:00:00Z' }
const guionDe = (textos: Array<string | null>) => ({ ok: true, segundos: textos.length * 4, audio: 'mar', planos: textos.map((t, i) => ({ n: i + 1, desde: i * 4, hasta: i * 4 + 4, se_ve: `plano ${i + 1}`, ...(t ? { locucion: t } : {}) })) })
const PROPUESTAS = {
  ronda: 1,
  propuestas: [
    { id: 'P1', nombre: 'Mar', concepto: 'c', segundos: 12, red: 'instagram', objetivo: 'o', por_que: 'p', texto: 't1', guion: guionDe(['En Olón, frente al mar.', null, 'Ven a conocernos.']) },
    { id: 'P2', nombre: 'Terraza', concepto: 'c', segundos: 8, red: 'instagram', objetivo: 'o', por_que: 'p', texto: 't2', guion: guionDe(['La terraza te espera.', 'Reserva hoy.']) },
  ],
  avisos: [],
}
const ENCENDIDA = { limites: { tope_encargo_usd: 58, video: { locucion: true, segundos_max: 15 } } } as never
const APAGADA = { limites: { tope_encargo_usd: 58, video: { segundos_max: 15 } } } as never

function encargo(o: { dry_run?: boolean; propuestas?: unknown; artefactos?: Record<string, unknown> } = {}): Encargo {
  return { id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false, estado_del_motor: { pasos_ejecutados: 5, artefactos: { propuestas_video: { version: 1, datos: o.propuestas ?? PROPUESTAS }, ...(o.artefactos ?? {}) } } } as unknown as Encargo
}
function puertos(o: { perfil?: PerfilDeVoz | null; duraciones?: Record<string, number>; fallaCon?: string; sinVoz?: boolean } = {}) {
  const pedidos: string[] = []
  const adelantos: string[][] = []
  const guardados: string[] = []
  const P = {
    perfilDeVoz: async () => (o.perfil === undefined ? PERFIL : o.perfil),
    adelantarVoz: async (p: { textos: string[] }) => { adelantos.push(p.textos) },
    ...(o.sinVoz ? {} : {
      hablar: async (p: { texto: string }) => {
        pedidos.push(p.texto)
        if (o.fallaCon === p.texto) return { ok: false as const, error: 'servicio de voz 503', reintentar: true }
        const d = o.duraciones?.[p.texto] ?? 2
        return { ok: true as const, wav: wav(d), duracion_s: d }
      },
    }),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      guardados.push(ruta)
      return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return { P, pedidos, adelantos, guardados }
}
type Art = { hay_locucion: boolean; causa?: string; avisos: string[]; propuestas: Array<{ id: string; segundos: number; largos: unknown[]; tramos: Array<{ plano: number; desde: number; hasta: number; duracion_s: number; url: string; cabe: boolean }> }>; voz?: unknown; simulado?: boolean }
const art = (s: Awaited<ReturnType<typeof pasoDeLocucionDeLasPropuestas>>) => s.res.artefacto as unknown as Art
const nuevas = (s: Awaited<ReturnType<typeof pasoDeLocucionDeLasPropuestas>>) => s.res.otros_artefactos?.propuestas_video as unknown as typeof PROPUESTAS | undefined

describe('M5 · el paso `locucion_propuestas`: la voz de CADA propuesta fija sus planos antes del borrador', () => {
  it('🔴 graba la voz de cada propuesta, re-mide sus planos y deja las propuestas re-medidas (versión nueva de `propuestas_video`) · US$ 0', async () => {
    const x = puertos({ duraciones: { 'En Olón, frente al mar.': 5.2, 'Reserva hoy.': 1.1 } })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    expect(s.res.costo_usd).toBe(0)
    expect(x.pedidos).toEqual(['En Olón, frente al mar.', 'Ven a conocernos.', 'La terraza te espera.', 'Reserva hoy.'])
    // P1 = una sola voz para toda la pieza: todos los textos se adelantan JUNTOS, una vez
    expect(x.adelantos).toEqual([['En Olón, frente al mar.', 'Ven a conocernos.', 'La terraza te espera.', 'Reserva hoy.']])
    expect(x.guardados).toEqual(['oficina/cli-1/enc-1/locucion-propuestas-5/P1', 'oficina/cli-1/enc-1/locucion-propuestas-5/P2'])
    const n = nuevas(s)!
    expect(n.propuestas[0].guion.planos.map((p) => [p.n, p.desde, p.hasta])).toEqual([[1, 0, 6], [2, 6, 10], [3, 10, 14]])
    expect(n.propuestas[0].guion.segundos).toBe(14)
    expect(n.propuestas[0].segundos).toBe(14)
    expect(n.propuestas[1].guion.planos.map((p) => [p.desde, p.hasta])).toEqual([[0, 4], [4, 8]])
    // lo demás de las propuestas, igual
    expect({ ...n, propuestas: n.propuestas.map((p) => ({ ...p, guion: undefined, segundos: undefined })) }).toEqual({ ...PROPUESTAS, propuestas: PROPUESTAS.propuestas.map((p) => ({ ...p, guion: undefined, segundos: undefined })) })
    const a = art(s)
    expect(a.hay_locucion).toBe(true)
    expect(a.voz).toEqual({ motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez' })
    // los tramos quedan con los tiempos NUEVOS de su plano
    expect(a.propuestas[0].tramos.map((t) => [t.plano, t.desde, t.hasta, t.duracion_s, t.cabe])).toEqual([[1, 0, 6, 5.2, true], [3, 10, 14, 2, true]])
    expect(a.propuestas[0].tramos[0].url).toBe('https://almacen/oficina/cli-1/enc-1/locucion-propuestas-5/P1/locucion-plano-1.wav')
    expect(a.avisos).toEqual([])
    expect(s.res.fichas).toBeUndefined()
    expect(s.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: 'locucion_propuestas' })
  })
  it('🔴 si la voz alarga una propuesta por encima del máximo de la plantilla: NO se recorta, se avisa en Riesgos (ficha de sugerencia)', async () => {
    const x = puertos({ duraciones: { 'En Olón, frente al mar.': 5.2, 'Ven a conocernos.': 4.1 } })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    expect(nuevas(s)!.propuestas[0].guion.segundos).toBe(15) // 6 + 4 + 5: justo el máximo, sin aviso
    expect(art(s).avisos).toEqual([])
    const y = puertos({ duraciones: { 'En Olón, frente al mar.': 5.7, 'Ven a conocernos.': 4.7 } })
    const t = await pasoDeLocucionDeLasPropuestas(y.P, encargo(), ENCENDIDA, MIN)
    // 5,7 + 0,4 = 6,1 → 7 · 4 (sin voz) · 4,7 + 0,4 = 5,1 → 6 · total 17
    expect(nuevas(t)!.propuestas[0].guion.segundos).toBe(17)
    expect(art(t).avisos).toEqual(['P1: con la voz, la pieza dura 17 s y el máximo pedido es 15 s; no se recorta ni se acelera la voz'])
    expect(t.res.fichas).toEqual([expect.objectContaining({ gravedad: 'sugerencia', origen: 'chequeo', donde: 'locucion_propuestas', que: 'riesgo: P1: con la voz, la pieza dura 17 s y el máximo pedido es 15 s; no se recorta ni se acelera la voz' })])
  })
  it('🔴 🟡 de CC7 · un plano que con su voz pasa lo que el modelo admite por plano: aviso en Riesgos (no se recorta; la pieza se caería al pedir los clips)', async () => {
    const x = puertos({ duraciones: { 'La terraza te espera.': 15.2 } })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN, Date.now, 0, 15)
    expect(nuevas(s)!.propuestas[1].guion.planos[0]).toMatchObject({ desde: 0, hasta: 16 })
    expect(art(s).avisos).toEqual([
      'P2: con la voz, la pieza dura 20 s y el máximo pedido es 15 s; no se recorta ni se acelera la voz',
      'P2: el plano 1 con la voz dura 16 s y el modelo admite hasta 15 s por plano; no se recorta la voz',
    ])
    expect(s.res.fichas).toHaveLength(1)
    // justo en el máximo del modelo: sin aviso del plano
    const y = await pasoDeLocucionDeLasPropuestas(puertos({ duraciones: { 'La terraza te espera.': 14.6 } }).P, encargo(), ENCENDIDA, MIN, Date.now, 0, 15)
    expect(art(y).avisos.filter((a) => a.includes('el modelo admite'))).toEqual([])
    // sin máximo (llamador viejo): sin aviso del plano
    const z = await pasoDeLocucionDeLasPropuestas(puertos({ duraciones: { 'La terraza te espera.': 15.2 } }).P, encargo(), ENCENDIDA, MIN)
    expect(art(z).avisos.filter((a) => a.includes('el modelo admite'))).toEqual([])
  })
  it('🔴 el aviso del plano largo solo mira los planos CON voz', () => {
    expect(avisosDelPlanoLargo([{ plano: 1, antes_s: 20, ahora_s: 20 }, { plano: 2, antes_s: 4, ahora_s: 16, voz_s: 15.2 }], 15, 'P1')).toEqual(['P1: el plano 2 con la voz dura 16 s y el modelo admite hasta 15 s por plano; no se recorta la voz'])
    expect(avisosDelPlanoLargo([{ plano: 2, antes_s: 4, ahora_s: 16, voz_s: 15.2 }], undefined)).toEqual([])
  })
  it('🔴 APAGADA (sin `locucion: true`): pasa de largo; no llama a nada ni toca las propuestas', async () => {
    const x = puertos()
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), APAGADA, MIN)
    expect(art(s)).toEqual({ hay_locucion: false, propuestas: [], causa: 'la locución está apagada en la plantilla', avisos: [] })
    expect(x.pedidos).toEqual([])
    expect(s.res.otros_artefactos).toBeUndefined()
    expect(s.res.fichas).toBeUndefined()
  })
  it('🔴 sin propuestas o sin ningún plano con locución: pasa de largo sin ficha', async () => {
    for (const propuestas of [{ ronda: 1, propuestas: [] }, { ronda: 1, propuestas: [{ ...PROPUESTAS.propuestas[0], guion: guionDe([null, null]) }] }]) {
      const x = puertos()
      const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo({ propuestas }), ENCENDIDA, MIN)
      expect(art(s)).toMatchObject({ hay_locucion: false, causa: 'ninguna propuesta trae locución' })
      expect(x.pedidos).toEqual([])
      expect(s.res.otros_artefactos).toBeUndefined()
    }
  })
  it('🔴 en seco no llama al servicio ni toca las propuestas', async () => {
    const x = puertos()
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo({ dry_run: true }), ENCENDIDA, MIN)
    expect(art(s)).toMatchObject({ hay_locucion: false, simulado: true })
    expect(x.pedidos).toEqual([])
    expect(x.adelantos).toEqual([])
    expect(s.res.otros_artefactos).toBeUndefined()
  })
  it('🔴 TODO O NADA: si la voz de UNA propuesta falla, NINGUNA se re-mide y queda la ficha', async () => {
    const x = puertos({ fallaCon: 'Reserva hoy.' })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    expect(s.res.otros_artefactos).toBeUndefined()
    expect(art(s)).toMatchObject({ hay_locucion: false, propuestas: [], causa: 'P2: el plano 2 no se pudo grabar (servicio de voz 503)' })
    expect(s.res.fichas).toEqual([expect.objectContaining({ gravedad: 'sugerencia', donde: 'locucion_propuestas', que: 'las propuestas salen sin locución y con el largo del guion: P2: el plano 2 no se pudo grabar (servicio de voz 503)' })])
  })
  it('🔴 sin voz del cliente (P4: el perfil que exista) o sin servicio: no se re-mide nada y queda la ficha', async () => {
    const sinPerfil = await pasoDeLocucionDeLasPropuestas(puertos({ perfil: null }).P, encargo(), ENCENDIDA, MIN)
    expect(sinPerfil.res.otros_artefactos).toBeUndefined()
    expect(art(sinPerfil).causa).toBe('el cliente no tiene una voz aprobada')
    expect(sinPerfil.res.fichas).toHaveLength(1)
    const sinServicio = await pasoDeLocucionDeLasPropuestas(puertos({ sinVoz: true }).P, encargo(), ENCENDIDA, MIN)
    expect(sinServicio.res.otros_artefactos).toBeUndefined()
    expect(art(sinServicio).causa).toBe('P1: el servicio de voz no está conectado en este entorno')
  })
  it('🔴 US$ 0: con tope 0, una voz de pago no se pide', async () => {
    const pago: PerfilDeVoz = { ...PERFIL, motor: 'openai', voz: 'oa_marin' } as PerfilDeVoz
    const x = puertos({ perfil: pago })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN, Date.now, 0)
    expect(x.pedidos).toEqual([])
    expect(s.res.costo_usd).toBe(0)
    expect(s.res.otros_artefactos).toBeUndefined()
  })
  it('🔴 una propuesta sin locución queda igual mientras las otras se re-miden', async () => {
    const propuestas = { ...PROPUESTAS, propuestas: [PROPUESTAS.propuestas[0], { ...PROPUESTAS.propuestas[1], guion: guionDe([null, null]) }] }
    const s = await pasoDeLocucionDeLasPropuestas(puertos({ duraciones: { 'En Olón, frente al mar.': 5.2 } }).P, encargo({ propuestas }), ENCENDIDA, MIN)
    expect(nuevas(s)!.propuestas[0].guion.segundos).toBe(14)
    expect(nuevas(s)!.propuestas[1]).toEqual(propuestas.propuestas[1])
  })
})

describe('M5 · después de aprobar (P3): la voz se reusa si no cambió; si el dueño la cambió, se graba de nuevo antes de filmar', () => {
  const lp = { hay_locucion: true, voz: { motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez' }, avisos: [], propuestas: [{ id: 'P1', segundos: 14, largos: [], tramos: [
    { plano: 1, desde: 0, hasta: 6, texto: 'En Olón, frente al mar.', url: 'https://almacen/p1-1.wav', duracion_s: 5.2, cabe: true },
    { plano: 3, desde: 10, hasta: 14, texto: 'Ven a conocernos.', url: 'https://almacen/p1-3.wav', duracion_s: 2, cabe: true },
  ] }] }
  const guionAprobado = { planos: [{ n: 1, desde: 0, hasta: 6, se_ve: 'a', locucion: 'En Olón, frente al mar.' }, { n: 2, desde: 6, hasta: 10, se_ve: 'b' }, { n: 3, desde: 10, hasta: 14, se_ve: 'c', locucion: 'Ven a conocernos.' }] }
  const enc = (aprobacion: Record<string, unknown>, conLp = true) => ({ id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 9, artefactos: { guion: { datos: guionAprobado }, aprobacion_propuestas: { datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...aprobacion } }, ...(conLp ? { locucion_propuestas: { datos: lp } } : {}) } } }) as unknown as Encargo
  it('🔴 misma voz y mismos textos: reusa los audios (no llama al servicio) y los ubica en el guion aprobado', async () => {
    const x = puertos()
    const s = await pasoDeLocucion(x.P, enc({}))
    expect(x.pedidos).toEqual([])
    expect(s.res.artefacto).toMatchObject({ hay_locucion: true, avisos: [], tramos: [
      { plano: 1, desde: 0, hasta: 6, url: 'https://almacen/p1-1.wav', duracion_s: 5.2, cabe: true },
      { plano: 3, desde: 10, hasta: 14, url: 'https://almacen/p1-3.wav', duracion_s: 2, cabe: true },
    ] })
    expect(s.res.costo_usd).toBe(0)
  })
  it('🔴 el dueño eligió OTRA voz al aprobar: se graba de nuevo con esa voz (US$ 0 con las nuestras)', async () => {
    const x = puertos()
    await pasoDeLocucion(x.P, enc({ voz: 'em_alex' }))
    expect(x.pedidos).toEqual(['En Olón, frente al mar.', 'Ven a conocernos.'])
  })
  it('🔴 eligió «Sin voz»: no hay locución (como hoy)', async () => {
    const x = puertos()
    const s = await pasoDeLocucion(x.P, enc({ voz: null }))
    expect(s.res.artefacto).toMatchObject({ hay_locucion: false })
    expect(x.pedidos).toEqual([])
  })
  it('🔴 sin la voz de antes (plantilla de siempre): se graba como hoy', async () => {
    const x = puertos()
    await pasoDeLocucion(x.P, enc({}, false))
    expect(x.pedidos).toEqual(['En Olón, frente al mar.', 'Ven a conocernos.'])
  })
  it('🔴 cualquier diferencia anula el reuso: otro texto, otra velocidad, otra propuesta, un tramo de menos, sin dirección', () => {
    const e = (cambio: (l: typeof lp) => unknown, ap: Record<string, unknown> = {}) => {
      const l = JSON.parse(JSON.stringify(lp))
      const otro = cambio(l) ?? l
      return { artefactos: { guion: { datos: guionAprobado }, aprobacion_propuestas: { datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...ap } }, locucion_propuestas: { datos: otro } } } as never
    }
    const tr = [{ plano: 1, desde: 0, hasta: 6, texto: 'En Olón, frente al mar.' }, { plano: 3, desde: 10, hasta: 14, texto: 'Ven a conocernos.' }]
    expect(locucionYaGrabada(e(() => undefined), PERFIL, tr)).toHaveLength(2)
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos[1].texto = 'Ven ya.' }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e(() => undefined), { ...PERFIL, velocidad: 1 }, tr)).toBeNull()
    expect(locucionYaGrabada(e(() => undefined), { ...PERFIL, voz: 'em_alex' }, tr)).toBeNull()
    expect(locucionYaGrabada(e(() => undefined), { ...PERFIL, motor: 'chatterbox' } as never, tr)).toBeNull()
    expect(locucionYaGrabada(e(() => undefined, { propuesta_id: 'P2' }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos.pop() }), PERFIL, tr)).toBeNull()
    // 🟡 CC7 (c4) · un tramo DE MÁS en lo grabado antes (el guion aprobado perdió una frase): cualquier diferencia anula el reuso
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos.push({ ...l.propuestas[0].tramos[0], plano: 99 }) }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos[0].url = '' }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos[0].duracion_s = 0 }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e((l) => { l.hay_locucion = false }), PERFIL, tr)).toBeNull()
    expect(locucionYaGrabada(e((l) => { l.propuestas[0].tramos[0].plano = 2 }), PERFIL, tr)).toBeNull()
  })
  it('🔴 un tramo reusado que no cabe en el guion aprobado se avisa (como hoy)', async () => {
    const x = puertos()
    const g = { planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'a', locucion: 'En Olón, frente al mar.' }, { n: 3, desde: 4, hasta: 8, se_ve: 'c', locucion: 'Ven a conocernos.' }] }
    const e = enc({}) as unknown as { estado_del_motor: { artefactos: Record<string, unknown> } }
    e.estado_del_motor.artefactos.guion = { datos: g }
    const s = await pasoDeLocucion(x.P, e as unknown as Encargo)
    expect(x.pedidos).toEqual([])
    expect((s.res.artefacto as { avisos: string[] }).avisos).toEqual(['plano 1: la voz dura 5.2 s y el plano 4.0 s'])
  })
})

describe('M5 · la plantilla (gemela de la migración NO aplicada)', () => {
  it('🔴 la función nueva está registrada y NO gasta (tope 0)', () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_LOCUCION_PROPUESTAS)
    expect(FUNCIONES_CON_GASTO as readonly string[]).not.toContain(FUNCION_LOCUCION_PROPUESTAS)
    expect(PASO_LOCUCION_PROPUESTAS.tope_usd).toBe(0)
    expect(PASO_LOCUCION_FINAL.tope_usd).toBe(0)
  })
  it('🔴 enciende: `locucion: true`, la voz ANTES del borrador (después del storyboard) y la de después de aprobar; la plantilla sigue válida', () => {
    const pl = conLocucionEncendida(VIDEO_MESA_ENCENDIDA)!
    const f = pl.pasos.map((p) => p.funcion)
    expect(f.indexOf('imagenes_clave')).toBeLessThan(f.indexOf('locucion_propuestas'))
    expect(f.indexOf('locucion_propuestas')).toBe(f.indexOf('borrador_video') - 1)
    expect(f.indexOf('locucion')).toBe(f.indexOf('aprobar_propuestas') + 1)
    expect((pl.limites.video as { locucion?: unknown }).locucion).toBe(true)
    // los mismos avisos que la plantilla vigente (la mesa y copy_video viven fuera del registro de código): los pasos nuevos no suman ninguno
    expect(validarPlantilla(pl)).toEqual(validarPlantilla(VIDEO_MESA_ENCENDIDA))
    // no toca nada más
    const sinLosPasos = { ...pl, pasos: pl.pasos.filter((p) => p.funcion !== 'locucion' && p.funcion !== 'locucion_propuestas'), limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), locucion: undefined } } }
    const base = { ...VIDEO_MESA_ENCENDIDA, limites: { ...VIDEO_MESA_ENCENDIDA.limites, video: { ...(VIDEO_MESA_ENCENDIDA.limites.video as Record<string, unknown>), locucion: undefined } } }
    expect(sinLosPasos).toEqual(base)
  })
  it('🔴 idempotente: encender dos veces deja UN paso de cada uno', () => {
    const dos = conLocucionEncendida(conLocucionEncendida(VIDEO_MESA_ENCENDIDA)!)!
    expect(dos.pasos.filter((p) => p.funcion === 'locucion_propuestas')).toHaveLength(1)
    expect(dos.pasos.filter((p) => p.funcion === 'locucion')).toHaveLength(1)
    expect(dos).toEqual(conLocucionEncendida(VIDEO_MESA_ENCENDIDA))
  })
  it('🔴 sin propuestas ni borrador (la plantilla de un solo guion): no se puede fijar el largo antes de pagar → null', () => {
    expect(conLocucionEncendida(VIDEO_MESA)).toBeNull()
  })
  it('🔴 el storyboard tiene que ir ANTES del borrador (la voz va entre los dos); sin storyboard o en otro orden → null', () => {
    const pl = VIDEO_MESA_ENCENDIDA
    const sinIc = { ...pl, pasos: pl.pasos.filter((p) => p.funcion !== 'imagenes_clave') }
    expect(conLocucionEncendida(sinIc)).toBeNull()
    const iB = pl.pasos.findIndex((p) => p.funcion === 'borrador_video')
    const ic = pl.pasos.find((p) => p.funcion === 'imagenes_clave')!
    const resto = pl.pasos.filter((p) => p !== ic)
    const despues = { ...pl, pasos: [...resto.slice(0, iB), ic, ...resto.slice(iB)] }
    expect(despues.pasos.findIndex((p) => p.funcion === 'imagenes_clave')).toBeGreaterThan(despues.pasos.findIndex((p) => p.funcion === 'borrador_video'))
    expect(conLocucionEncendida(despues)).toBeNull()
  })
  it('🔴 la plantilla vigente NO cambia: la locución sigue apagada y sin pasos de voz', () => {
    expect((VIDEO_MESA_ENCENDIDA.limites.video as { locucion?: unknown }).locucion).toBeUndefined()
    expect(VIDEO_MESA_ENCENDIDA.pasos.some((p) => p.funcion === 'locucion' || p.funcion === 'locucion_propuestas')).toBe(false)
  })
})

describe('M5 · el camino real: el orquestador despacha el paso nuevo con el mínimo del modelo del encargo', async () => {
  const { ejecutarCodigoV } = await import('../src/lib/oficina/orquestador-video')
  it('🔴 `locucion_propuestas` llega al paso y usa el mínimo del catálogo que guardó el encargo (no el del código)', async () => {
    const x = puertos({ duraciones: { 'En Olón, frente al mar.': 1 } })
    const e = encargo() as unknown as { estado_del_motor: { artefactos: Record<string, unknown> } }
    // el encargo guardó al abrir un catálogo cuyo modelo pide 6 s como mínimo
    e.estado_del_motor.artefactos.encargo = { version: 1, datos: { catalogo_de_modelos: { por_omision: 'm6', fichas: { m6: { segundos_min: 6, segundos_max: 30, referencias_max: 9, audio: true, precio_usd_s: null, fuente: 'prueba' } } } } }
    const s = await ejecutarCodigoV(x.P, e as unknown as Encargo, ENCENDIDA, PASO_LOCUCION_PROPUESTAS)
    const r = (s as { res: { otros_artefactos?: { propuestas_video?: typeof PROPUESTAS } } }).res
    expect(r.otros_artefactos?.propuestas_video?.propuestas[0].guion.planos.map((p) => p.hasta - p.desde)).toEqual([6, 4, 6])
  })
  it('🔴 🟡 CC7 (p5) · US$ 0 por el ORQUESTADOR: con una voz de pago, no se pide y no se gasta (el tope que pasa es 0)', async () => {
    const pago = { ...PERFIL, motor: 'openai', voz: 'oa_marin' } as unknown as PerfilDeVoz
    const x = puertos({ perfil: pago })
    const s = await ejecutarCodigoV(x.P, encargo(), ENCENDIDA, PASO_LOCUCION_PROPUESTAS)
    const r = (s as unknown as { res: { costo_usd: number; otros_artefactos?: unknown; artefacto: { hay_locucion: boolean; causa?: string } } }).res
    expect(x.pedidos).toEqual([])
    expect(r.costo_usd).toBe(0)
    expect(r.otros_artefactos).toBeUndefined()
    expect(r.artefacto.hay_locucion).toBe(false)
    expect(r.artefacto.causa).toMatch(/pago/)
  })
  it('🔴 🟡 CC7 · el orquestador pasa también el MÁXIMO por plano del modelo del encargo', async () => {
    const x = puertos({ duraciones: { 'En Olón, frente al mar.': 9.8 } })
    const e = encargo() as unknown as { estado_del_motor: { artefactos: Record<string, unknown> } }
    e.estado_del_motor.artefactos.encargo = { version: 1, datos: { catalogo_de_modelos: { por_omision: 'm8', fichas: { m8: { segundos_min: 4, segundos_max: 8, referencias_max: 9, audio: true, precio_usd_s: null, fuente: 'prueba' } } } } }
    const s = await ejecutarCodigoV(x.P, e as unknown as Encargo, ENCENDIDA, PASO_LOCUCION_PROPUESTAS)
    const a = (s as unknown as { res: { artefacto: { avisos: string[] } } }).res.artefacto.avisos
    expect(a).toContain('P1: el plano 1 con la voz dura 11 s y el modelo admite hasta 8 s por plano; no se recorta la voz')
  })
})

// ───────────────────────── la migración 202612212300 (ESCRITA, NO APLICADA) ─────────────────────────
describe('M5 · la migración 202612212300 y su gemela en código (ensayada en un Postgres en memoria: 24/24, raw/evidencia/2026-12-21-cc3-m5-locucion/)', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const RAIZ = path.resolve(__dirname, '..')
  const NOMBRE = '202612212300_oficina_video_locucion_encendida'
  const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
  const sqlCrudo = fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8')
  const sql = sinComentarios(sqlCrudo)
  const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
  const { _origen, ...V12 } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures/video-mesa-v12-kit-202612131200.json'), 'utf8')) as Record<string, unknown>
  const v12 = V12 as unknown as Parameters<typeof conLocucionEncendida>[0] & { version: number }
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const guarda = (cond: string, msg: string) => new RegExp(`${esc(cond)}[^;]*?THEN\\s*RAISE EXCEPTION '[^']*${esc(msg)}`)
  const ifsQueLanzan = (s: string) => ({ ifs: (s.match(/(?<!END )\bIF\b/g) ?? []).length, lanzan: (s.match(/(?<!END )\bIF\b[^;]*?THEN\s*RAISE EXCEPTION/g) ?? []).length })

  it('🔴 dice en su cabecera que NO se aplica (base inactiva, decisión de Emilio)', () => {
    expect(sqlCrudo.split('\n')[0]).toContain('ESCRITA, NO APLICADA')
    expect(sqlCrudo).toContain('NO APLICAR')
  })
  it('🔴 número único: ninguna otra migración usa 202612212300', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612212300'))).toEqual([`${NOMBRE}.sql`])
  })
  it('🔴 los 2 pasos que escribe son EXACTAMENTE los del código', () => {
    const lits = [...sql.matchAll(/'(\{"clave": "locucion[^']*)'::jsonb/g)].map((m) => JSON.parse(m[1]))
    expect(lits).toEqual([PASO_LOCUCION_PROPUESTAS, PASO_LOCUCION_FINAL])
    expect(sql).toMatch(/e\.o \* 10 - 5 FROM [^;]*?WHERE e\.p->>'funcion' = 'borrador_video'/)
    expect(sql).toMatch(/e\.o \* 10 \+ 5 FROM [^;]*?WHERE e\.p->>'funcion' = 'aprobar_propuestas'/)
    expect(sql).toContain(`(t.limites->'video') || '{"locucion": true}'::jsonb`)
  })
  it('🔴 los pasos SIN función (los de agentes) no se pierden: el filtro usa coalesce (NULL NOT IN no es verdadero; el ensayo lo cazó)', () => {
    expect(rev).toContain(`WHERE coalesce(e.p->>'funcion', '') NOT IN ('locucion', 'locucion_propuestas')`)
    expect(sql).toContain(`coalesce(x.p->>'funcion', '') NOT IN ('locucion', 'locucion_propuestas')`)
    expect(`${sql}\n${rev}`).not.toMatch(/(?<!coalesce\()[ex]\.p->>'funcion' NOT IN/)
  })
  it('🔴 la gemela sobre la última plantilla conocida (v12): la voz entre la segunda mirada y el borrador, y después de aprobar', () => {
    const g = conLocucionEncendida(structuredClone(v12))!
    const c = g.pasos.map((p) => p.clave)
    expect(c.slice(c.indexOf('segunda_mirada'), c.indexOf('imagenes_clave_final') + 1)).toEqual(['segunda_mirada', 'locucion_propuestas', 'borrador_video', 'aprobar_propuestas', 'locucion', 'imagenes_clave_final'])
    const { locucion, ...resto } = g.limites.video as Record<string, unknown>
    expect(locucion).toBe(true)
    expect(resto).toEqual(v12.limites.video)
    expect(g.pasos.filter((p) => p.clave !== 'locucion' && p.clave !== 'locucion_propuestas')).toEqual(v12.pasos)
    expect(validarPlantilla(g as never)).toEqual(validarPlantilla(structuredClone(v12) as never))
    expect((v12.limites.video as { musica_propia?: unknown }).musica_propia).toBeUndefined()
  })
  const TIPO = "FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')"
  it('🔴 la ida: sus 7 guardas y sus 6 post-chequeos LANZAN', () => {
    expect(sql).toMatch(guarda("e.estado IN ('abierto', 'en_paso')", 'hay encargos de la oficina vivos'))
    expect(sql).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(sql).toMatch(guarda("jsonb_typeof(limites->'video')", 'limites.video no es un objeto'))
    expect(sql).toMatch(guarda("limites->'video' ? 'locucion'", 'limites.video.locucion ya existe; no se pisa'))
    expect(sql).toMatch(guarda("p->>'funcion' IN ('locucion', 'locucion_propuestas')) > 0", 'ya hay un paso de locución'))
    expect(sql).toMatch(guarda("p->>'funcion' = 'aprobar_propuestas') IS DISTINCT FROM 1", 'no hay exactamente un borrador_video y un aprobar_propuestas'))
    expect(sql).toMatch(guarda('IS NOT TRUE', 'el orden no es storyboard, borrador, aprobar'))
    expect(sql).toMatch(guarda(`limites->'video'->'locucion' ${TIPO} IS DISTINCT FROM 'true'::jsonb`, 'la locución no quedó encendida'))
    expect(sql).toMatch(guarda("(limites->'video') - 'locucion')", 'limites cambió en algo más que video.locucion'))
    expect(sql).toMatch(guarda('(SELECT pasos FROM antes_202612212300)', 'cambiaron los demás pasos o las indicaciones'))
    expect(sql).toMatch(guarda('jsonb_array_length(pasos) + 2', 'no quedaron exactamente 2 pasos nuevos'))
    expect(sql).toMatch(guarda("'aprobar_propuestas' END)", 'los pasos de la voz no quedaron junto al borrador y a la aprobación'))
    expect(sql).toMatch(guarda(`SELECT version ${TIPO} IS DISTINCT FROM (SELECT version + 1 FROM antes_202612212300)`, 'la versión no subió exactamente 1'))
    expect(ifsQueLanzan(sql)).toEqual({ ifs: 13, lanzan: 13 })
  })
  it('🔴 la reversa: sus 3 guardas y sus 4 post-chequeos LANZAN; sube la versión 1', () => {
    expect(rev).toMatch(guarda("e.estado IN ('abierto', 'en_paso')", 'hay encargos de la oficina vivos'))
    expect(rev).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(rev).toMatch(guarda(`limites->'video'->'locucion' ${TIPO} IS DISTINCT FROM 'true'::jsonb`, 'la locución no está encendida; nada que apagar'))
    expect(rev).toMatch(guarda("limites->'video' ? 'locucion'", 'la locución no quedó apagada'))
    expect(rev).toMatch(guarda("IN ('locucion', 'locucion_propuestas')) > 0", 'quedó un paso de locución'))
    expect(rev).toMatch(guarda(`SELECT limites ${TIPO} IS DISTINCT FROM`, 'cambió algo más que la locución'))
    expect(rev).toMatch(guarda('(SELECT version + 1 FROM antes_r202612212300)', 'la versión no subió exactamente 1'))
    expect(ifsQueLanzan(rev)).toEqual({ ifs: 7, lanzan: 7 })
    expect(rev).toMatch(/version = t\.version \+ 1/)
  })
  // 31-dic · CC6 (30-dic 21:38Z) y CC7 (21:41Z): mete/saca 2 pasos y el motor cuenta la posición por número → un encargo parado esperando
  // al dueño quedaría corrido. Ensayo en pglite (raw/evidencia/2026-12-31-cc3-locucion-guarda-estricta/): con uno que espera al dueño, las dos se niegan.
  it('🔴 la guarda de vivos es ESTRICTA en la ida y la reversa: sin la excepción del dueño, con la tabla bloqueada y repetida dentro del UPDATE', () => {
    for (const s of [sql, rev]) {
      expect(s).not.toMatch(/oficina_turnos/)
      expect(s).not.toMatch(/'dueno'/)
      expect(s).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)\) THEN\s*RAISE EXCEPTION/)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(s).toMatch(/WHERE t\.familia = 'video_mesa'\s+AND NOT EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)\);/)
    }
  })
})

describe('ola 2 · M5 parte 2 con los controles de la voz (S4-16 b): los dos pasos que graban los mandan, y la voz grabada con otros controles no se reusa', () => {
  const CHATTERBOX: PerfilDeVoz = { motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-22T17:00:00Z' }
  function conPedidos(perfil: PerfilDeVoz) {
    const pedidos: Array<Record<string, unknown>> = []
    const adelantos: Array<Record<string, unknown>> = []
    const P = {
      perfilDeVoz: async () => perfil,
      adelantarVoz: async (p: Record<string, unknown>) => { adelantos.push(p) },
      hablar: async (p: Record<string, unknown>) => { pedidos.push(p); return { ok: true as const, wav: wav(2), duracion_s: 2 } },
      guardarArchivos: async (ruta: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `https://almacen/${ruta}/${x.nombre}`])) }),
    } as unknown as Puertos
    return { P, pedidos, adelantos }
  }
  it('🔴 `locucion_propuestas` con Chatterbox, expresión e idioma: van al adelanto, a CADA pedido y a la voz del artefacto; sin avisos', async () => {
    const x = conPedidos({ ...CHATTERBOX, expresion: 'viva', idioma: 'en' })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    expect(art(s).hay_locucion).toBe(true)
    expect(x.adelantos).toHaveLength(1)
    expect(x.adelantos[0].controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect(x.pedidos.length).toBeGreaterThan(1)
    for (const p of x.pedidos) expect(p.controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect((art(s).voz as Record<string, unknown>).controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect(art(s).avisos).toEqual([])
  })
  it('🔴 `locucion_propuestas` con Kokoro y expresión: sale igual, sin controles, y el aviso nombra el control', async () => {
    const x = conPedidos({ ...PERFIL, expresion: 'sobria' })
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    expect(art(s).hay_locucion).toBe(true)
    for (const p of x.pedidos) expect('controles' in p).toBe(false)
    expect('controles' in x.adelantos[0]).toBe(false)
    expect((art(s).voz as Record<string, unknown>).controles).toBeUndefined()
    expect(art(s).avisos).toEqual([expect.stringMatching(/^expresión: /)])
  })
  it('🔴 sin controles: el pedido y la voz del artefacto de siempre (sin la llave `controles`)', async () => {
    const x = conPedidos(CHATTERBOX)
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN)
    for (const p of x.pedidos) expect('controles' in p).toBe(false)
    expect(art(s).voz).toEqual({ motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez' })
  })
  const tramos = [{ plano: 1, desde: 0, hasta: 6, texto: 'En Olón, frente al mar.' }]
  const grabada = (controles?: Record<string, unknown>) => ({ hay_locucion: true, voz: { motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez', ...(controles ? { controles } : {}) }, avisos: [], propuestas: [{ id: 'P1', segundos: 6, largos: [], tramos: [{ ...tramos[0], url: 'https://almacen/p1-1.wav', duracion_s: 5.2, cabe: true }] }] })
  const estado = (lp: unknown) => ({ pasos_ejecutados: 9, artefactos: { aprobacion_propuestas: { datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1 } }, locucion_propuestas: { datos: lp } } }) as unknown as Encargo['estado_del_motor']
  it('🔴 reuso: con los MISMOS controles se reusa; con otros (o con controles nuevos sobre una grabada sin ellos) se graba de nuevo', () => {
    expect(locucionYaGrabada(estado(grabada({ expresion: 'viva' })), { ...CHATTERBOX, expresion: 'viva' }, tramos)).not.toBeNull()
    expect(locucionYaGrabada(estado(grabada()), CHATTERBOX, tramos)).not.toBeNull()
    expect(locucionYaGrabada(estado(grabada({ expresion: 'viva' })), { ...CHATTERBOX, expresion: 'sobria' }, tramos)).toBeNull()
    expect(locucionYaGrabada(estado(grabada()), { ...CHATTERBOX, idioma: 'en' }, tramos)).toBeNull()
    expect(locucionYaGrabada(estado(grabada({ ritmo: 1.1 })), CHATTERBOX, tramos)).toBeNull()
  })
  it('🔴 de punta a punta: la locución de después de aprobar regraba si el perfil cambió de controles, y los manda', async () => {
    const x = conPedidos({ ...CHATTERBOX, expresion: 'viva' })
    const enc = { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { ...estado(grabada()), artefactos: { ...estado(grabada()).artefactos, guion: { datos: { planos: [{ n: 1, desde: 0, hasta: 6, se_ve: 'a', locucion: 'En Olón, frente al mar.' }] } } } } } as unknown as Encargo
    const s = await pasoDeLocucion(x.P, enc)
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].controles).toEqual({ expresion: 'viva' })
    expect((s.res.artefacto as { voz: Record<string, unknown> }).voz.controles).toEqual({ expresion: 'viva' })
  })
})

describe('🟡 CC7 (p4) · lo que cobra la voz de cada propuesta se SUMA en el costo del paso (también cuando una falla)', () => {
  const PAGO: PerfilDeVoz = { ...PERFIL, motor: 'openai', voz: 'oa_marin' } as PerfilDeVoz
  /** el servicio de voz cobra 0,01 por tramo grabado; `falla` = ese texto no se graba (y no cobra) */
  function cobrando(falla?: string) {
    const pedidos: string[] = []
    const P = {
      perfilDeVoz: async () => PAGO,
      adelantarVoz: async () => {},
      hablar: async (p: { texto: string }) => {
        pedidos.push(p.texto)
        if (p.texto === falla) return { ok: false as const, error: 'servicio de voz 503', reintentar: true }
        return { ok: true as const, wav: wav(2), duracion_s: 2, costo_usd: 0.01 }
      },
      guardarArchivos: async (ruta: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `https://almacen/${ruta}/${x.nombre}`])) }),
    } as unknown as Puertos
    return { P, pedidos }
  }
  it('🔴 las dos propuestas se graban (P1: 2 tramos, P2: 2 tramos): el paso cuesta la SUMA, US$ 0,04', async () => {
    const x = cobrando()
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN, Date.now, 1)
    expect(art(s).hay_locucion).toBe(true)
    expect(x.pedidos).toHaveLength(4)
    expect(s.res.costo_usd).toBe(0.04)
  })
  it('🔴 falla la SEGUNDA propuesta (su primer tramo): sale sin voz, pero el costo trae lo ya cobrado de la primera, US$ 0,02', async () => {
    const x = cobrando('La terraza te espera.')
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN, Date.now, 1)
    expect(art(s).hay_locucion).toBe(false)
    expect(nuevas(s)).toBeUndefined()
    expect(s.res.costo_usd).toBe(0.02)
  })
  it('🔴 falla el SEGUNDO tramo de la segunda propuesta: lo cobrado de los tres anteriores, US$ 0,03', async () => {
    const x = cobrando('Reserva hoy.')
    const s = await pasoDeLocucionDeLasPropuestas(x.P, encargo(), ENCENDIDA, MIN, Date.now, 1)
    expect(art(s).hay_locucion).toBe(false)
    expect(s.res.costo_usd).toBe(0.03)
  })
})
