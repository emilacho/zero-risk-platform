/**
 * 22-dic · Sprint 4 · S4-16 (b) · CC3 · los controles de la voz AL LEER: expresión e idioma del perfil del cliente (el ritmo ya es la `velocidad`).
 * Lenovo (16:55Z): «(2) sí: edad y tono se fijan al crear la voz; ritmo, expresión e idioma al leer».
 *  · Sin los campos = la locución de hoy, idéntica (mismo pedido, misma clave de la voz fija, mismo cuerpo a OpenAI).
 *  · Cada motor recibe solo lo que admite; lo que no admite sale igual y queda un aviso con el nombre del control.
 * US$ 0: servicios falsos.
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { controlesParaElMotor, esRitmo, IDIOMAS_DE_CHATTERBOX, instruccionParaOpenAI, RITMO_DE_CHATTERBOX, RITMO_DEL_PERFIL } from '../../voz/controles'
import { claveDeLocucion, hablarConVozFija } from '../../voz/voz-fija'
import { hablarConOpenAI } from '../../voz/openai'
import { adelantarPorMotor, hablarPorMotor } from '../../voz/enrutar'
import { pasoDeLocucion, type PerfilDeVoz } from '../video/locucion'
import { aPerfilDeVoz, leerPerfilDeVoz } from '../video/perfil-de-voz'
import type { Db } from '../almacen-supabase'
import type { Encargo, Puertos } from '../puertos'

function wav(s: number): Buffer {
  const n = Math.round(s * 24000), b = Buffer.alloc(44 + n * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40)
  return b
}
const FILA = { motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-22T17:00:00Z' }

describe('qué control admite cada motor', () => {
  it('🔴 sin campos, o con los de siempre (media, es): nada que mandar y ningún aviso, en los tres motores', () => {
    for (const m of ['kokoro', 'chatterbox', 'openai'] as const) {
      expect(controlesParaElMotor(m, {})).toEqual({ aplicados: {}, avisos: [] })
      expect(controlesParaElMotor(m, { expresion: 'media', idioma: 'es' })).toEqual({ aplicados: {}, avisos: [] })
    }
  })
  it('🔴 Kokoro no cambia expresión ni idioma: lee igual y avisa con el nombre de cada control', () => {
    const r = controlesParaElMotor('kokoro', { expresion: 'viva', idioma: 'en' })
    expect(r.aplicados).toEqual({})
    expect(r.avisos).toHaveLength(2)
    expect(r.avisos[0]).toMatch(/^expresión: .*«viva»/)
    expect(r.avisos[1]).toMatch(/^idioma: .*inglés/)
  })
  it('🔴 Chatterbox: expresión y sus 23 idiomas; un idioma que no tiene → aviso y lee en español', () => {
    expect(IDIOMAS_DE_CHATTERBOX).toHaveLength(23)
    expect(controlesParaElMotor('chatterbox', { expresion: 'sobria', idioma: 'pt' })).toEqual({ aplicados: { expresion: 'sobria', idioma: 'pt' }, avisos: [] })
    const r = controlesParaElMotor('chatterbox', { idioma: 'qu' })
    expect(r.aplicados).toEqual({})
    expect(r.avisos).toEqual([expect.stringMatching(/^idioma: .*«qu»/)])
  })
  it('🔴 OpenAI: los dos, como instrucción de lectura', () => {
    expect(controlesParaElMotor('openai', { expresion: 'viva', idioma: 'en' })).toEqual({ aplicados: { expresion: 'viva', idioma: 'en' }, avisos: [] })
    expect(instruccionParaOpenAI({})).toBe('')
    expect(instruccionParaOpenAI({ idioma: 'en', expresion: 'viva' })).toBe('Lee en inglés. Lee con energía, animado y expresivo.')
    expect(instruccionParaOpenAI({ expresion: 'sobria' })).toBe('Lee con tono sobrio, sereno y contenido.')
  })
  it('🔴 RITMO (Lenovo 18:55Z) · 1 o sin él: nada que mandar ni aviso, en los tres motores', () => {
    for (const m of ['kokoro', 'chatterbox', 'openai'] as const) expect(controlesParaElMotor(m, { ritmo: 1 })).toEqual({ aplicados: {}, avisos: [] })
  })
  it('🔴 RITMO · Kokoro: no se aplica (usa su velocidad) y avisa con el nombre del control', () => {
    expect(controlesParaElMotor('kokoro', { ritmo: 1.1 })).toEqual({ aplicados: {}, avisos: [expect.stringMatching(/^ritmo: .*velocidad.*1,1 no se aplicó/)] })
  })
  it('🔴 RITMO · Chatterbox: solo entre 0,9 y 1,1 (bordes incluidos); fuera → aviso y lee al de siempre', () => {
    expect(RITMO_DE_CHATTERBOX).toEqual({ min: 0.9, max: 1.1 })
    for (const r of [0.9, 0.95, 1.05, 1.1]) expect(controlesParaElMotor('chatterbox', { ritmo: r }), String(r)).toEqual({ aplicados: { ritmo: r }, avisos: [] })
    for (const r of [0.89, 0.7, 1.11, 1.3]) {
      const x = controlesParaElMotor('chatterbox', { ritmo: r })
      expect(x.aplicados, String(r)).toEqual({})
      expect(x.avisos, String(r)).toEqual([expect.stringMatching(new RegExp(`^ritmo: .*entre 0,9 y 1,1.*no a ${String(r).replace('.', ',')}$`))])
    }
    expect(controlesParaElMotor('chatterbox', { expresion: 'viva', ritmo: 1.2 }).aplicados).toEqual({ expresion: 'viva' })
  })
  it('🔴 RITMO · OpenAI: como instrucción («más pausado / más ágil»), con lo demás', () => {
    expect(controlesParaElMotor('openai', { ritmo: 0.8 })).toEqual({ aplicados: { ritmo: 0.8 }, avisos: [] })
    expect(instruccionParaOpenAI({ ritmo: 0.8 })).toBe('Lee más pausado.')
    expect(instruccionParaOpenAI({ ritmo: 1.2 })).toBe('Lee más ágil.')
    expect(instruccionParaOpenAI({ ritmo: 1 })).toBe('')
    expect(instruccionParaOpenAI({ idioma: 'en', expresion: 'sobria', ritmo: 0.9 })).toBe('Lee en inglés. Lee con tono sobrio, sereno y contenido. Lee más pausado.')
  })
  it('🔴 RITMO · el perfil admite de 0,7 a 1,3 y nada que no sea un número', () => {
    expect(RITMO_DEL_PERFIL).toEqual({ min: 0.7, max: 1.3 })
    for (const x of [0.7, 1, 1.3]) expect(esRitmo(x), String(x)).toBe(true)
    for (const x of [0.69, 1.31, Number.NaN, Number.POSITIVE_INFINITY, '1', null, true]) expect(esRitmo(x), String(x)).toBe(false)
  })
})

describe('el perfil del cliente', () => {
  it('🔴 sin columnas, o vacías: el perfil de hoy, sin llaves nuevas', () => {
    const hoy = { motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-22T17:00:00Z' }
    expect(aPerfilDeVoz(FILA)).toEqual(hoy)
    expect(aPerfilDeVoz({ ...FILA, expresion: null, idioma: null })).toEqual(hoy)
    expect(aPerfilDeVoz({ ...FILA, expresion: '', idioma: '' })).toEqual(hoy)
  })
  it('🔴 con expresión e idioma; lo que no se entiende es error (no se adivina)', () => {
    expect(aPerfilDeVoz({ ...FILA, expresion: 'viva', idioma: 'en' })).toMatchObject({ expresion: 'viva', idioma: 'en' })
    expect(aPerfilDeVoz({ ...FILA, expresion: 'alegre' })).toEqual({ error: expect.stringMatching(/expresión/) })
    expect(aPerfilDeVoz({ ...FILA, idioma: 'inglés' })).toEqual({ error: expect.stringMatching(/idioma/) })
    expect(aPerfilDeVoz({ ...FILA, idioma: 'EN' })).toEqual({ error: expect.stringMatching(/idioma/) })
  })
  it('🔴 RITMO del perfil: la base lo da como número o texto (numeric); vacío = sin él; fuera de 0,7–1,3 o no numérico = error', () => {
    expect(aPerfilDeVoz({ ...FILA, ritmo: 1.1 })).toMatchObject({ ritmo: 1.1 })
    expect(aPerfilDeVoz({ ...FILA, ritmo: '0.9' })).toMatchObject({ ritmo: 0.9 })
    for (const v of [null, undefined, '']) expect('ritmo' in (aPerfilDeVoz({ ...FILA, ritmo: v }) as object), String(v)).toBe(false)
    for (const v of [1.5, 0.5, 'rápido', '1,1']) expect(aPerfilDeVoz({ ...FILA, ritmo: v }), String(v)).toEqual({ error: expect.stringMatching(/ritmo/) })
  })
  it('🔴 la lectura pide la fila entera (con o sin las columnas nuevas) y las devuelve', async () => {
    let cols = ''
    const q = { select: (c: string) => { cols = c; return q }, eq: () => q, limit: () => Promise.resolve({ data: [{ ...FILA, expresion: 'sobria', idioma: 'pt' }], error: null }) }
    const db = { from: () => q } as unknown as Db
    expect(await leerPerfilDeVoz(db, 'c1')).toMatchObject({ expresion: 'sobria', idioma: 'pt' })
    expect(cols).toBe('*')
  })
})

describe('la voz fija con controles', () => {
  const S = { url: 'https://voz-fija.test', llave: 'k' }
  function servicio(eco: (cuerpo: Record<string, unknown>) => Record<string, unknown>) {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (url: string, init?: RequestInit) => {
      if (url.endsWith('/pedir')) { const c = JSON.parse(String(init!.body)); cuerpos.push(c); return Response.json({ clave: c.clave, estado: 'listo', ...eco(c) }, { status: 202 }) }
      return new Response(new Uint8Array(wav(1)), { status: 200 })
    }) as unknown as typeof fetch
    return { f, cuerpos }
  }
  it('🔴 sin controles: la clave y el cuerpo de siempre (lo ya generado se sigue recogiendo)', async () => {
    const antes = `loc-${createHash('sha256').update(JSON.stringify(['cb_mujer_calma', 'Hola'])).digest('hex')}`
    expect(claveDeLocucion('cb_mujer_calma', 'Hola')).toBe(antes)
    expect(claveDeLocucion('cb_mujer_calma', 'Hola', {})).toBe(antes)
    const s = servicio(() => ({}))
    expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, s.f, { limiteMs: 60_000, esperar: async () => {} })).toMatchObject({ ok: true })
    expect(s.cuerpos).toEqual([{ clave: antes, texto: 'Hola', voz: 'cb_mujer_calma' }])
  })
  it('🔴 con controles: otra clave, van en el pedido, y el servicio que los devuelve iguales se acepta', async () => {
    const c = { idioma: 'en', expresion: 'viva' as const }
    expect(claveDeLocucion('cb_mujer_calma', 'Hola', c)).not.toBe(claveDeLocucion('cb_mujer_calma', 'Hola'))
    expect(claveDeLocucion('cb_mujer_calma', 'Hola', { idioma: 'en' })).not.toBe(claveDeLocucion('cb_mujer_calma', 'Hola', { expresion: 'viva' }))
    const s = servicio((b) => ({ idioma: b.idioma ?? 'es', expresion: b.expresion ?? 'media' }))
    expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma', controles: c }, s.f, { limiteMs: 60_000, esperar: async () => {} })).toMatchObject({ ok: true })
    expect(s.cuerpos).toEqual([{ clave: claveDeLocucion('cb_mujer_calma', 'Hola', c), texto: 'Hola', voz: 'cb_mujer_calma', idioma: 'en', expresion: 'viva' }])
  })
  it('🔴 (v29/v30 de CC7) cambiar SOLO la expresión cambia la clave; cambiar SOLO el idioma, también', () => {
    const k = (c: { idioma?: string; expresion?: 'sobria' | 'media' | 'viva' }) => claveDeLocucion('cb_mujer_calma', 'Hola', c)
    expect(k({ expresion: 'viva' })).not.toBe(k({ expresion: 'sobria' }))
    expect(k({ idioma: 'en', expresion: 'viva' })).not.toBe(k({ idioma: 'en', expresion: 'sobria' }))
    expect(k({ idioma: 'en' })).not.toBe(k({ idioma: 'pt' }))
    expect(k({ idioma: 'en', expresion: 'viva' })).not.toBe(k({ idioma: 'pt', expresion: 'viva' }))
  })
  it('🔴 (v36 de CC7) con controles, el sondeo pregunta por la MISMA clave del pedido y recoge su audio', async () => {
    const c = { idioma: 'en', expresion: 'viva' as const }
    const urls: string[] = []
    let pedida = ''
    const f = (async (url: string, init?: RequestInit) => {
      urls.push(url)
      if (url.endsWith('/pedir')) { pedida = JSON.parse(String(init!.body)).clave; return Response.json({ estado: 'en_cola' }, { status: 202 }) }
      if (url.includes('/estado/')) return url.endsWith(`/estado/${pedida}`) ? Response.json({ estado: 'listo', idioma: 'en', expresion: 'viva' }) : Response.json({ error: 'no existe' }, { status: 404 })
      return url.endsWith(`/audio/${pedida}`) ? new Response(new Uint8Array(wav(1)), { status: 200 }) : new Response('', { status: 404 })
    }) as unknown as typeof fetch
    let reloj = 0 // avanza 10 s por consulta: con la clave equivocada, se acaba el tiempo y falla con nombre (no gira para siempre)
    const r = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma', controles: c }, f, { limiteMs: 60_000, esperar: async () => {}, ahora: () => (reloj += 10_000) })
    expect(r).toMatchObject({ ok: true })
    expect(pedida).toBe(claveDeLocucion('cb_mujer_calma', 'Hola', c))
    expect(urls).toEqual([`${S.url}/pedir`, `${S.url}/estado/${pedida}`, `${S.url}/audio/${pedida}`])
  })
  it('🔴 (v26 de CC7 · n3 de CC6) el adelanto lleva los mismos controles: encarga la misma clave que después se recoge', async () => {
    const c = { idioma: 'pt', expresion: 'sobria' as const }
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init!.body))); return Response.json({ estado: 'en_cola' }, { status: 202 }) }) as unknown as typeof fetch
    await adelantarPorMotor({ kokoro: null, chatterbox: S, openaiKey: '' }, { motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['Olá', 'Tchau'], controles: c }, f)
    expect(cuerpos).toEqual([
      { clave: claveDeLocucion('cb_mujer_calma', 'Olá', c), texto: 'Olá', voz: 'cb_mujer_calma', idioma: 'pt', expresion: 'sobria' },
      { clave: claveDeLocucion('cb_mujer_calma', 'Tchau', c), texto: 'Tchau', voz: 'cb_mujer_calma', idioma: 'pt', expresion: 'sobria' },
    ])
  })
  it('🔴 un servicio viejo (no devuelve los controles) o que lee otros: su audio NO se acepta', async () => {
    const c = { expresion: 'sobria' as const }
    for (const eco of [() => ({}), () => ({ idioma: 'es', expresion: 'media' }), () => ({ idioma: 'en', expresion: 'sobria' })]) {
      const r = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma', controles: c }, servicio(eco).f, { limiteMs: 60_000, esperar: async () => {} })
      expect(r, JSON.stringify(eco())).toEqual({ ok: false, error: expect.stringMatching(/no aplicó la expresión, el idioma o el ritmo/), reintentar: false })
    }
  })
  it('🔴 RITMO · otra clave (sin él, la de 14d91f9 no cambia), va en el pedido, y el servicio que lo devuelve igual se acepta', async () => {
    const k = (c: Record<string, unknown>) => claveDeLocucion('cb_mujer_calma', 'Hola', c)
    const h = (x: unknown[]) => `loc-${createHash('sha256').update(JSON.stringify(x)).digest('hex')}`
    expect(k({ expresion: 'viva' })).toBe(h(['cb_mujer_calma', 'Hola', 'es', 'viva']))
    expect(k({ ritmo: 1.1 })).toBe(h(['cb_mujer_calma', 'Hola', 'es', 'media', 1.1]))
    expect(k({ ritmo: 1.1 })).not.toBe(k({ ritmo: 0.9 }))
    expect(k({ expresion: 'viva', ritmo: 1.1 })).not.toBe(k({ expresion: 'viva' }))
    const s = servicio((b) => ({ idioma: b.idioma ?? 'es', expresion: b.expresion ?? 'media', ritmo: b.ritmo ?? 1 }))
    expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma', controles: { ritmo: 1.1 } }, s.f, { limiteMs: 60_000, esperar: async () => {} })).toMatchObject({ ok: true })
    expect(s.cuerpos).toEqual([{ clave: k({ ritmo: 1.1 }), texto: 'Hola', voz: 'cb_mujer_calma', ritmo: 1.1 }])
  })
  it('🔴 RITMO · un servicio que no lo devuelve, o devuelve otro: su audio NO se acepta (no sale al ritmo de siempre callado)', async () => {
    for (const eco of [() => ({ idioma: 'es', expresion: 'media' }), () => ({ idioma: 'es', expresion: 'media', ritmo: 1 }), () => ({ idioma: 'es', expresion: 'media', ritmo: 0.9 })]) {
      const r = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma', controles: { ritmo: 1.1 } }, servicio(eco).f, { limiteMs: 60_000, esperar: async () => {} })
      expect(r, JSON.stringify(eco())).toEqual({ ok: false, error: expect.stringMatching(/ritmo/), reintentar: false })
    }
  })
})

describe('OpenAI y el enrutador', () => {
  function openai() {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init!.body))); return new Response(new Uint8Array(wav(1)), { status: 200 }) }) as unknown as typeof fetch
    return { f, cuerpos }
  }
  it('🔴 sin instrucción, el cuerpo de siempre; con ella, `instructions`', async () => {
    const o = openai()
    await hablarConOpenAI('llave', { texto: 'Hola', voz: 'coral' }, o.f)
    await hablarConOpenAI('llave', { texto: 'Hola', voz: 'coral', instrucciones: '  ' }, o.f)
    await hablarConOpenAI('llave', { texto: 'Hello', voz: 'coral', instrucciones: 'Lee en inglés.' }, o.f)
    expect(o.cuerpos[0]).toEqual({ model: 'gpt-4o-mini-tts', input: 'Hola', voice: 'coral', response_format: 'wav' })
    expect(o.cuerpos[1]).toEqual(o.cuerpos[0])
    expect(o.cuerpos[2]).toEqual({ model: 'gpt-4o-mini-tts', input: 'Hello', voice: 'coral', response_format: 'wav', instructions: 'Lee en inglés.' })
  })
  it('🔴 el enrutador: OpenAI recibe los controles como instrucción', async () => {
    const o = openai()
    await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: 'llave' }, { texto: 'Hello', voz: 'oa_coral', velocidad: 1, motor: 'openai', limite_ms: 60_000, controles: { idioma: 'en', expresion: 'viva' } }, o.f)
    expect(o.cuerpos[0].instructions).toBe('Lee en inglés. Lee con energía, animado y expresivo.')
  })
  it('🔴 RITMO · el enrutador: OpenAI lo recibe como instrucción', async () => {
    const o = openai()
    await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: 'llave' }, { texto: 'Hola', voz: 'oa_coral', velocidad: 1, motor: 'openai', limite_ms: 60_000, controles: { ritmo: 0.9 } }, o.f)
    expect(o.cuerpos[0].instructions).toBe('Lee más pausado.')
  })
  it('🔴 el enrutador: la voz fija recibe los controles en su pedido', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (url: string, init?: RequestInit) => {
      if (url.endsWith('/pedir')) { const c = JSON.parse(String(init!.body)); cuerpos.push(c); return Response.json({ estado: 'listo', idioma: c.idioma ?? 'es', expresion: c.expresion ?? 'media' }, { status: 202 }) }
      return new Response(new Uint8Array(wav(1)), { status: 200 })
    }) as unknown as typeof fetch
    const r = await hablarPorMotor({ kokoro: null, chatterbox: { url: 'https://vf.test', llave: 'k' }, openaiKey: '' }, { texto: 'Olá', voz: 'cb_mujer_calma', velocidad: 1, motor: 'chatterbox', limite_ms: 60_000, controles: { idioma: 'pt' } }, f)
    expect(r).toMatchObject({ ok: true })
    expect(cuerpos[0]).toMatchObject({ idioma: 'pt' })
    expect('expresion' in cuerpos[0]).toBe(false)
  })
})

describe('el paso de locución con los controles del perfil', () => {
  const PLANOS = [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl', locucion: 'En Olón, frente al mar.' }]
  const enc = { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 7, artefactos: { guion: { datos: { planos: PLANOS } } } } } as unknown as Encargo
  function puertos(perfil: PerfilDeVoz) {
    const pedidos: Array<Record<string, unknown>> = []
    const adelantos: Array<Record<string, unknown>> = []
    const P = {
      perfilDeVoz: async () => perfil,
      hablar: async (p: Record<string, unknown>) => { pedidos.push(p); return { ok: true as const, wav: wav(2), duracion_s: 2 } },
      adelantarVoz: async (p: Record<string, unknown>) => { adelantos.push(p) },
      guardarArchivos: async (ruta: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `https://almacen/${ruta}/${x.nombre}`])) }),
    } as unknown as Puertos
    return { P, pedidos, adelantos }
  }
  const base: PerfilDeVoz = { motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-22T17:00:00Z' }
  const art = (s: Awaited<ReturnType<typeof pasoDeLocucion>>) => s.res.artefacto as { voz: Record<string, unknown>; avisos: string[] }

  it('🔴 sin campos: el pedido y el artefacto de hoy (sin `controles`)', async () => {
    const x = puertos(base)
    const s = await pasoDeLocucion(x.P, enc)
    expect(x.pedidos).toEqual([{ texto: 'En Olón, frente al mar.', voz: 'cb_mujer_calma', velocidad: 1, motor: 'chatterbox', limite_ms: expect.any(Number) }])
    expect(x.adelantos).toEqual([{ motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['En Olón, frente al mar.'] }])
    expect(art(s).voz).toEqual({ motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1, aprobado_por: 'Emilio Pérez' })
    expect(art(s).avisos).toEqual([])
  })
  it('🔴 Chatterbox con expresión e idioma: llegan al pedido, al adelanto y al artefacto', async () => {
    const x = puertos({ ...base, expresion: 'viva', idioma: 'en' })
    const s = await pasoDeLocucion(x.P, enc)
    expect(x.pedidos[0].controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect(x.adelantos[0].controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect(art(s).voz.controles).toEqual({ expresion: 'viva', idioma: 'en' })
    expect(art(s).avisos).toEqual([])
  })
  it('🔴 Kokoro con expresión: la locución sale igual, sin controles, y el aviso nombra el control', async () => {
    const x = puertos({ ...base, motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, expresion: 'sobria' })
    const s = await pasoDeLocucion(x.P, enc)
    expect('controles' in x.pedidos[0]).toBe(false)
    expect(s.res.artefacto).toMatchObject({ hay_locucion: true })
    expect(art(s).voz.controles).toBeUndefined()
    expect(art(s).avisos).toEqual([expect.stringMatching(/^expresión: /)])
  })
  it('🔴 RITMO · Chatterbox con ritmo 1,1: llega al pedido, al adelanto y al artefacto', async () => {
    const x = puertos({ ...base, ritmo: 1.1 })
    const s = await pasoDeLocucion(x.P, enc)
    expect(x.pedidos[0].controles).toEqual({ ritmo: 1.1 })
    expect(x.adelantos[0].controles).toEqual({ ritmo: 1.1 })
    expect(art(s).voz.controles).toEqual({ ritmo: 1.1 })
    expect(art(s).avisos).toEqual([])
  })
  it('🔴 RITMO · Chatterbox con 1,2 (fuera de 0,9–1,1) o Kokoro con ritmo: sale al de siempre y el aviso lo dice', async () => {
    for (const perfil of [{ ...base, ritmo: 1.2 }, { ...base, motor: 'kokoro', voz: 'ef_dora', ritmo: 1.1 }] as PerfilDeVoz[]) {
      const x = puertos(perfil)
      const s = await pasoDeLocucion(x.P, enc)
      expect('controles' in x.pedidos[0], perfil.motor).toBe(false)
      expect(art(s).avisos, perfil.motor).toEqual([expect.stringMatching(/^ritmo: /)])
    }
  })
})
