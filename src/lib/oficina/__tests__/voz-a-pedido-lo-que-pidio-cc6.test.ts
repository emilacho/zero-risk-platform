/**
 * 01-dic · 🟡 de CC6 a #1335 (voz a pedido V2): el tope de la voz de pago (a), lo pagado cuando el almacén no devuelve una dirección (m8),
 * el tiempo que espera cada servicio (n4, n5) y un wav sin muestras (o4, f6). US$ 0: servicios falsos.
 */
import { describe, expect, it, vi } from 'vitest'
import { hablarPorMotor, type ServiciosDeVoz } from '../../voz/enrutar'
import { hablarConOpenAI } from '../../voz/openai'
import { hablarConVozFija } from '../../voz/voz-fija'
import { costoEstimadoDeLaLocucion, pasoDeLocucion, CARACTERES_POR_SEGUNDO_AL_ESTIMAR, type PerfilDeVoz } from '../video/locucion'
import { ejecutarCodigoV } from '../orquestador-video'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

function wav(s: number): Buffer {
  const datos = Buffer.alloc(Math.round(s * 24000) * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos.length, 40)
  return Buffer.concat([h, datos])
}

const PLANOS = [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl', locucion: 'En Olón, frente al mar.' }, { n: 2, desde: 4, hasta: 8, se_ve: 'la terraza', locucion: 'Ven a conocernos.' }]
const TEXTOS = PLANOS.map((p) => p.locucion)
const encargo = (gasto_usd = 0): Encargo => ({ id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 3, gasto_usd, artefactos: { guion: { datos: { planos: PLANOS } } } } }) as unknown as Encargo
const OPENAI: PerfilDeVoz = { motor: 'openai', voz: 'oa_coral', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-01T12:00:00Z' }
const KOKORO: PerfilDeVoz = { ...OPENAI, motor: 'kokoro', voz: 'em_alex' }
type Hablar = NonNullable<Puertos['hablar']>
function montar(perfil: PerfilDeVoz, o: { costo?: number; urls?: 'falta_una' } = {}) {
  const vistos: Array<Parameters<Hablar>[0]> = []
  const P = {
    perfilDeVoz: async () => perfil,
    hablar: (async (p) => { vistos.push(p); return { ok: true, wav: wav(2), duracion_s: 2, ...(p.motor === 'openai' ? { costo_usd: o.costo ?? costoEstimadoDeLaLocucion(p.voz, [p.texto]) } : {}) } }) as Hablar,
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      const urls = Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`]))
      if (o.urls === 'falta_una') delete urls[archivos[1].nombre]
      return { ok: true as const, urls }
    },
  } as unknown as Puertos
  return { P, vistos }
}
const art = (s: Awaited<ReturnType<typeof pasoDeLocucion>>) => s.res.artefacto as Record<string, unknown>

describe('(a) la voz de pago no pasa del tope del paso', () => {
  const estimado = costoEstimadoDeLaLocucion('oa_coral', TEXTOS)
  it('lo estimado sale de los caracteres, contados lento, al precio de la biblioteca; una voz gratis o desconocida estima 0', () => {
    const chars = TEXTOS.join('').length
    expect(estimado).toBeCloseTo((chars / CARACTERES_POR_SEGUNDO_AL_ESTIMAR / 60) * 0.015, 6)
    expect(estimado).toBeGreaterThan(0)
    expect(costoEstimadoDeLaLocucion('em_alex', TEXTOS)).toBe(0)
    expect(costoEstimadoDeLaLocucion('cb_mujer_calma', TEXTOS)).toBe(0)
    expect(costoEstimadoDeLaLocucion('no_existe', TEXTOS)).toBe(0)
  })
  it('🔴 tope 0 (o sin tope) → no llama a la voz de pago: sin locución, con ficha y US$ 0', async () => {
    for (const tope of [0, undefined]) {
      const M = montar(OPENAI)
      const s = await pasoDeLocucion(M.P, encargo(), Date.now, tope)
      expect(M.vistos, String(tope)).toEqual([])
      expect(art(s).hay_locucion).toBe(false)
      expect(String(art(s).causa)).toContain('de pago')
      expect(s.res.costo_usd).toBe(0)
      expect(s.res.fichas).toHaveLength(1)
    }
  })
  it('🔴 un tope menor que lo estimado → no llama; uno que alcanza justo → habla', async () => {
    const corto = montar(OPENAI)
    await pasoDeLocucion(corto.P, encargo(), Date.now, estimado * 0.99)
    expect(corto.vistos).toEqual([])
    const justo = montar(OPENAI)
    const s = await pasoDeLocucion(justo.P, encargo(), Date.now, estimado + 1e-6) // + el redondeo a millonésimas de cada tramo
    expect(justo.vistos).toHaveLength(2)
    expect(art(s).hay_locucion).toBe(true)
  })
  it('🔴 si lo real sale más caro que lo estimado, no pide el tramo siguiente que pasaría del tope (y cuenta lo gastado)', async () => {
    const M = montar(OPENAI, { costo: estimado })
    const s = await pasoDeLocucion(M.P, encargo(), Date.now, estimado * 1.2)
    expect(M.vistos).toHaveLength(1)
    expect(art(s).hay_locucion).toBe(false)
    expect(s.res.costo_usd).toBeCloseTo(estimado, 6)
  })
  it('🔴 a7 · la cuenta con números fijos: 120 caracteres = 10 s (12 por segundo) = US$ 0,0025 con OpenAI', () => {
    expect(CARACTERES_POR_SEGUNDO_AL_ESTIMAR).toBe(12)
    expect(costoEstimadoDeLaLocucion('oa_coral', ['x'.repeat(120)])).toBe(0.0025)
    expect(costoEstimadoDeLaLocucion('oa_coral', ['x'.repeat(60), 'x'.repeat(60)])).toBe(0.0025)
  })
  it('🔴 a3 · un tope IGUAL a lo estimado alcanza (habla); uno una millonésima menor, no', async () => {
    const unPlano = { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 3, gasto_usd: 0, artefactos: { guion: { datos: { planos: [{ n: 1, desde: 0, hasta: 12, se_ve: 'x', locucion: 'x'.repeat(120) }] } } } } } as unknown as Encargo
    const igual = montar(OPENAI, { costo: 0.0025 })
    expect(art(await pasoDeLocucion(igual.P, unPlano, Date.now, 0.0025)).hay_locucion).toBe(true)
    expect(igual.vistos).toHaveLength(1)
    const menor = montar(OPENAI)
    await pasoDeLocucion(menor.P, unPlano, Date.now, 0.002499)
    expect(menor.vistos).toEqual([])
  })
  it('🔴 un tope que no es número (NaN) no autoriza gasto', async () => {
    const M = montar(OPENAI)
    await pasoDeLocucion(M.P, encargo(), Date.now, Number.NaN)
    expect(M.vistos).toEqual([])
  })
  it('🔴 una voz gratis habla con tope 0 (no gasta)', async () => {
    const M = montar(KOKORO)
    const s = await pasoDeLocucion(M.P, encargo(), Date.now, 0)
    expect(M.vistos).toHaveLength(2)
    expect(art(s).hay_locucion).toBe(true)
  })
  it('🔴 el motor le pasa al paso su tope, recortado a lo que queda del encargo', async () => {
    const pl = { limites: { tope_encargo_usd: 1 } } as unknown as Plantilla
    const paso = { funcion: 'locucion', tope_usd: 0.5 } as unknown as Paso
    const sinPlata = montar(OPENAI)
    await ejecutarCodigoV(sinPlata.P, encargo(1), pl, paso) // el encargo ya gastó su tope: queda 0
    expect(sinPlata.vistos).toEqual([])
    const conTope0 = montar(OPENAI)
    await ejecutarCodigoV(conTope0.P, encargo(0), pl, { ...paso, tope_usd: 0 } as Paso)
    expect(conTope0.vistos).toEqual([])
    const conPlata = montar(OPENAI)
    await ejecutarCodigoV(conPlata.P, encargo(0), pl, paso)
    expect(conPlata.vistos).toHaveLength(2)
  })
})

describe('m8 · lo pagado se cuenta aunque el almacén no devuelva la dirección de un audio', () => {
  it('🔴 falta la dirección de un tramo → sin locución, y el costo de los dos tramos queda en el paso', async () => {
    const M = montar(OPENAI, { urls: 'falta_una', costo: 0.0005 })
    const s = await pasoDeLocucion(M.P, encargo(), Date.now, 1)
    expect(art(s).hay_locucion).toBe(false)
    expect(String(art(s).causa)).toContain('dirección')
    expect(s.res.costo_usd).toBe(0.001)
  })
})

describe('n4 · n5 · cada servicio espera solo lo que queda del turno', () => {
  const colgado = (vistos: AbortSignal[]) => (async (_u: string, init?: RequestInit) => {
    if (init?.signal) vistos.push(init.signal)
    return new Promise<Response>((_, rechazar) => init?.signal?.addEventListener('abort', () => rechazar(new Error('cortado por tiempo'))))
  }) as unknown as typeof fetch
  const servicios: ServiciosDeVoz = { kokoro: { url: 'https://voz.x', llave: 'k' }, chatterbox: { url: 'https://fija.x', llave: 'k' }, openaiKey: 'sk-falsa' }
  it.each([['kokoro', 'em_alex'], ['openai', 'oa_ash']] as const)('🔴 %s con 300 ms de límite corta la llamada a los 300 ms, no a los 120 s', async (motor, voz) => {
    const senales: AbortSignal[] = []
    const t0 = Date.now()
    const r = await hablarPorMotor(servicios, { texto: 'Hola', voz, velocidad: 1, motor, limite_ms: 300 }, colgado(senales))
    expect(r.ok).toBe(false)
    expect(Date.now() - t0).toBeLessThan(3000)
    expect(senales).toHaveLength(1)
  }, 8000)
  it.each([['kokoro', 'em_alex'], ['openai', 'oa_ash']] as const)('🔴 n4 · %s con un límite grande (690 s) espera como mucho 120 s por llamada', async (motor, voz) => {
    const espera = vi.spyOn(AbortSignal, 'timeout')
    try {
      const f = (async () => new Response('caído', { status: 503 })) as unknown as typeof fetch
      await hablarPorMotor(servicios, { texto: 'Hola', voz, velocidad: 1, motor, limite_ms: 690_000 }, f)
      expect(espera.mock.calls.map((c) => c[0])).toEqual([120_000])
    } finally { espera.mockRestore() }
  })
  it('🔴 la voz fija con 5 s de límite no se queda a sondear (el sondeo es cada 10 s): contesta enseguida que no estuvo a tiempo', async () => {
    let llamadas = 0
    const f = (async () => { llamadas++; return new Response(JSON.stringify({ estado: 'en_cola' }), { status: 202 }) }) as unknown as typeof fetch
    const t0 = Date.now()
    const r = await hablarPorMotor(servicios, { texto: 'Hola', voz: 'cb_mujer_calma', velocidad: 1, motor: 'chatterbox', limite_ms: 5000 }, f)
    expect(r).toMatchObject({ ok: false, reintentar: true })
    expect(Date.now() - t0).toBeLessThan(3000)
    expect(llamadas).toBe(1)
  }, 8000)
})

describe('o4 · f6 · un wav sin muestras no es una locución', () => {
  const vacio = wav(0)
  it('🔴 OpenAI devuelve un wav de 0 s → error, sin costo', async () => {
    const f = (async () => new Response(new Uint8Array(vacio), { status: 200, headers: { 'content-type': 'audio/wav' } })) as unknown as typeof fetch
    const r = await hablarConOpenAI('sk-falsa', { texto: 'Hola', voz: 'coral' }, f)
    expect(r.ok).toBe(false)
  })
  it('🔴 la voz fija devuelve un wav de 0 s → error', async () => {
    const f = (async (url: string) => (url.includes('/audio/')
      ? new Response(new Uint8Array(vacio), { status: 200, headers: { 'content-type': 'audio/wav' } })
      : new Response(JSON.stringify({ estado: 'listo' }), { status: 200 }))) as unknown as typeof fetch
    const r = await hablarConVozFija({ url: 'https://fija.x', llave: 'k' }, { texto: 'Hola', voz: 'cb_mujer_calma' }, f, { limiteMs: 60_000 })
    expect(r.ok).toBe(false)
  })
})
