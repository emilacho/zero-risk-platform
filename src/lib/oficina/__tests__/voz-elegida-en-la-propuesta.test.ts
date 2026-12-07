/**
 * 01-dic · Sprint 3 · voz a pedido · V3 parte plataforma (CC3 · boceto aprobado por Emilio 07:56Z: «en cada pieza se puede cambiar la voz desde la biblioteca»).
 * El dueño elige la voz al aprobar la propuesta (`voz`: id de la biblioteca, o null = «Sin voz»); el paso `locucion` la usa para ESA pieza.
 * Sin el dato (aprobaciones de antes), todo sigue como hoy: la voz aprobada del cliente. US$ 0: servicios falsos.
 */
import { describe, expect, it } from 'vitest'
import { pasoDeLocucion, type PerfilDeVoz } from '../video/locucion'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Encargo, Puertos } from '../puertos'

function wav(s: number): Buffer {
  const datos = Buffer.alloc(Math.round(s * 24000) * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos.length, 40)
  return Buffer.concat([h, datos])
}

const PLANOS = [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl', locucion: 'En Olón, frente al mar.' }, { n: 2, desde: 4, hasta: 8, se_ve: 'la terraza', locucion: 'Ven a conocernos.' }]
const PERFIL: PerfilDeVoz = { motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-11-29T15:00:00Z' }
type Hablar = NonNullable<Puertos['hablar']>

function encargo(aprobacion?: Record<string, unknown>): Encargo {
  const artefactos: Record<string, unknown> = { guion: { datos: { planos: PLANOS } } }
  if (aprobacion) artefactos.aprobacion_propuestas = { datos: aprobacion }
  return { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 3, artefactos } } as unknown as Encargo
}
function montar(o: { sinPerfil?: boolean } = {}) {
  const vistos: Array<Parameters<Hablar>[0]> = []
  let perfilLeido = 0
  const P = {
    ...(o.sinPerfil ? {} : { perfilDeVoz: async () => { perfilLeido++; return PERFIL } }),
    hablar: (async (p) => { vistos.push(p); return { ok: true, wav: wav(2), duracion_s: 2, ...(p.motor === 'openai' ? { costo_usd: 0.0005 } : {}) } }) as Hablar,
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return { P, vistos, perfilLeido: () => perfilLeido }
}
const artefacto = (s: Awaited<ReturnType<typeof pasoDeLocucion>>) => s.res.artefacto as Record<string, unknown>

describe('el paso de locución usa la voz que el dueño eligió al aprobar', () => {
  it.each([
    ['cb_mujer_alegre', 'chatterbox', 0],
    ['oa_marin', 'openai', 0.001],
    ['em_alex', 'kokoro', 0],
  ] as const)('🔴 elegida «%s» → habla con esa voz y su motor, a velocidad 1, sin leer la voz del cliente', async (voz, motor, costo) => {
    const M = montar()
    const s = await pasoDeLocucion(M.P, encargo({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, voz }), Date.now, 1)
    expect(M.vistos.map((v) => [v.motor, v.voz, v.velocidad])).toEqual([[motor, voz, 1], [motor, voz, 1]])
    expect(M.perfilLeido()).toBe(0)
    expect(artefacto(s)).toMatchObject({ hay_locucion: true, voz: { motor, voz, velocidad: 1, aprobado_por: 'el dueño, al aprobar la propuesta' } })
    expect(s.res.costo_usd).toBe(costo)
  })
  it('🔴 la voz de pago elegida por el dueño respeta el tope del paso: con tope 0 no se llama y la pieza sale sin locución, con ficha', async () => {
    const M = montar()
    const s = await pasoDeLocucion(M.P, encargo({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, voz: 'oa_marin' }), Date.now, 0)
    expect(M.vistos).toEqual([])
    expect(artefacto(s).hay_locucion).toBe(false)
    expect(String(artefacto(s).causa)).toContain('de pago')
    expect(s.res.costo_usd).toBe(0)
    expect(s.res.fichas).toHaveLength(1)
  })
  it('🔴 la elegida manda aunque el cliente no tenga voz aprobada ni lectura de perfil', async () => {
    const M = montar({ sinPerfil: true })
    const s = await pasoDeLocucion(M.P, encargo({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, voz: 'cb_locutor_grave' }))
    expect(artefacto(s).hay_locucion).toBe(true)
    expect(M.vistos).toHaveLength(2)
  })
  it('🔴 «Sin voz» (null) → la pieza sale sin locución, sin llamar al servicio y SIN ficha (lo eligió el dueño, no es una falla)', async () => {
    const M = montar()
    const s = await pasoDeLocucion(M.P, encargo({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, voz: null }))
    expect(artefacto(s)).toMatchObject({ hay_locucion: false, tramos: [], causa: 'el dueño eligió «Sin voz» para esta pieza' })
    expect(s.res.fichas).toBeUndefined()
    expect(M.vistos).toEqual([])
    expect(M.perfilLeido()).toBe(0)
  })
  it('🔴 sin el dato (aprobación de antes) o sin aprobación → la voz aprobada del cliente, como hoy', async () => {
    for (const ap of [{ estado: 'aprobada', propuesta_id: 'P1', ronda: 1 }, undefined]) {
      const M = montar()
      const s = await pasoDeLocucion(M.P, encargo(ap))
      expect(M.perfilLeido(), JSON.stringify(ap)).toBe(1)
      expect(M.vistos.map((v) => [v.motor, v.voz, v.velocidad])).toEqual([['kokoro', 'ef_dora', 0.95], ['kokoro', 'ef_dora', 0.95]])
      expect(artefacto(s).voz).toMatchObject({ aprobado_por: 'Emilio Pérez' })
    }
  })
  it('🔴 una elección en una aprobación que NO es «aprobada» (observaciones) no cuenta', async () => {
    const M = montar()
    await pasoDeLocucion(M.P, encargo({ estado: 'observaciones', ronda: 1, observaciones: 'x', voz: null }))
    expect(M.perfilLeido()).toBe(1)
    expect(M.vistos).toHaveLength(2)
  })
  it('🔴 una voz guardada que ya no está en la biblioteca, o sin servicio → sin locución con ficha, sin adivinar otra', async () => {
    for (const voz of ['no_existe', 'piper-claude', 'elevenlabs']) {
      const M = montar()
      const s = await pasoDeLocucion(M.P, encargo({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, voz }))
      expect(artefacto(s).hay_locucion, voz).toBe(false)
      expect(String(artefacto(s).causa)).toContain(voz)
      expect(s.res.fichas).toHaveLength(1)
      expect(M.vistos).toEqual([])
    }
  })
})

describe('la ruta del tablero acepta la voz al aprobar', () => {
  const ENC = '11111111-1111-4111-8111-111111111111'
  const ctx = () => ({ db: { from: () => { throw new Error('no') } }, puertos: () => { throw new Error('no debía llegar al motor') }, ahora: () => new Date() }) as never
  it('🔴 una voz que no existe, sin servicio, o que no es texto → 400 `entrada_invalida` antes de tocar el encargo', async () => {
    for (const voz of ['no_existe', 'elevenlabs', 'piper-claude', 7, true, {}, '']) {
      const s = await propuestasAprobar(ctx(), { cuerpo: { encargo_id: ENC, ronda: 1, propuesta_id: 'P1', voz }, reviewer: 'emilio' } as never)
      expect(s.status, JSON.stringify(voz)).toBe(400)
      expect(s.cuerpo.error).toBe('entrada_invalida')
    }
  })
})
