/**
 * 01-dic · Sprint 3 · voz a pedido · V2 (CC3 · DALE de Emilio 11:11Z, adenda 11:14Z y voz de pago por uso 12:16Z): la biblioteca, el perfil con tres motores,
 * los clientes de la voz fija (pedir y sondear) y de OpenAI, el enrutado por motor y el paso `locucion` con costo y tiempo. US$ 0: servicios falsos.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BIBLIOTECA_DE_VOCES, costoDeLaLocucion, estadoDeLaVoz, nombreParaElProveedor, vozDeLaBiblioteca, vozDelMotor, type MotorDeVoz } from '../../voz/biblioteca'
import { claveDeLocucion, DESPERTANDO, encargarVozFija, hablarConVozFija, servicioDeVozFija, SONDEO_DE_LA_VOZ_FIJA } from '../../voz/voz-fija'
import { hablarConOpenAI, URL_DE_LA_VOZ_DE_OPENAI } from '../../voz/openai'
import { adelantarPorMotor, hablarPorMotor, motoresConectados } from '../../voz/enrutar'
import { aPerfilDeVoz } from '../video/perfil-de-voz'
import { pasoDeLocucion, PRESUPUESTO_DE_LA_LOCUCION_MS, type PerfilDeVoz } from '../video/locucion'
import type { Encargo, Puertos } from '../puertos'

function wav(s: number, frecuencia = 24000): Buffer {
  const datos = Buffer.alloc(Math.round(s * frecuencia) * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(frecuencia, 24); h.writeUInt32LE(frecuencia * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos.length, 40)
  return Buffer.concat([h, datos])
}
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
const audio = (s: number) => new Response(new Uint8Array(wav(s)), { status: 200, headers: { 'content-type': 'audio/wav' } })

describe('la biblioteca de voces', () => {
  it('una sola lista, con ids únicos, gratis y de pago juntas', () => {
    const ids = BIBLIOTECA_DE_VOCES.map((v) => v.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(BIBLIOTECA_DE_VOCES.map((v) => v.grupo))).toEqual(new Set(['gratis', 'de_pago']))
    for (const v of BIBLIOTECA_DE_VOCES) expect(v.id, v.id).toMatch(/^[a-z][a-z0-9_-]{1,40}$/)
  })
  it('las voces de cada motor son las que ese servicio conoce', () => {
    const de = (m: MotorDeVoz) => BIBLIOTECA_DE_VOCES.filter((v) => v.motor === m).map((v) => v.id).sort()
    // services/voz/voz/logica.py · VOCES
    expect(de('kokoro')).toEqual(['ef_dora', 'em_alex', 'em_santa'])
    // services/voz-fija/voz_fija/logica.py · VOCES
    expect(de('chatterbox')).toEqual(['cb_hombre_energico', 'cb_locutor_grave', 'cb_mujer_alegre', 'cb_mujer_calma'])
    expect(de('openai')).toEqual(['oa_ash', 'oa_cedar', 'oa_coral', 'oa_marin'])
  })
  it('las nuestras son gratis; OpenAI cobra por uso a US$ 0,015 por minuto; las de pago sin conectar no tienen motor', () => {
    for (const v of BIBLIOTECA_DE_VOCES) {
      if (v.motor === 'kokoro' || v.motor === 'chatterbox') expect([v.grupo, v.costo_por_minuto_usd], v.id).toEqual(['gratis', 0])
      if (v.motor === 'openai') expect([v.grupo, v.costo_por_minuto_usd], v.id).toEqual(['de_pago', 0.015])
    }
    expect(vozDeLaBiblioteca('azure-ec')).toMatchObject({ grupo: 'de_pago', motor: null })
    expect(vozDeLaBiblioteca('elevenlabs')).toMatchObject({ grupo: 'de_pago', motor: null })
    expect(costoDeLaLocucion(vozDeLaBiblioteca('oa_coral')!, 15)).toBe(0.00375)
    expect(costoDeLaLocucion(vozDeLaBiblioteca('oa_coral')!, 60)).toBe(0.015)
    expect(costoDeLaLocucion(vozDeLaBiblioteca('cb_mujer_calma')!, 60)).toBe(0)
    expect(costoDeLaLocucion(vozDeLaBiblioteca('oa_coral')!, -3)).toBe(0)
  })
  it('una voz es del motor que la lee, y de ningún otro', () => {
    expect(vozDelMotor('chatterbox', 'cb_locutor_grave')?.id).toBe('cb_locutor_grave')
    expect(vozDelMotor('kokoro', 'cb_locutor_grave')).toBeNull()
    expect(vozDelMotor('openai', 'piper-ald')).toBeNull()
    expect(vozDelMotor('openai', 'no-existe')).toBeNull()
  })
  it('«conectada» solo si el servicio de su motor está configurado; si no, su grupo', () => {
    const cb = vozDeLaBiblioteca('cb_mujer_alegre')!, oa = vozDeLaBiblioteca('oa_ash')!, piper = vozDeLaBiblioteca('piper-ald')!
    expect(estadoDeLaVoz(cb, new Set(['chatterbox']))).toBe('conectada')
    expect(estadoDeLaVoz(cb, new Set(['kokoro', 'openai']))).toBe('gratis')
    expect(estadoDeLaVoz(oa, new Set(['openai']))).toBe('conectada')
    expect(estadoDeLaVoz(oa, new Set())).toBe('de_pago')
    expect(estadoDeLaVoz(piper, new Set(['kokoro', 'chatterbox', 'openai']))).toBe('gratis')
  })
  it('OpenAI recibe su nombre sin nuestro prefijo; las demás, tal cual', () => {
    expect(nombreParaElProveedor({ id: 'oa_coral', motor: 'openai' })).toBe('coral')
    expect(nombreParaElProveedor({ id: 'cb_mujer_calma', motor: 'chatterbox' })).toBe('cb_mujer_calma')
    expect(nombreParaElProveedor({ id: 'oa_x', motor: 'kokoro' })).toBe('oa_x')
  })
})

const FILA = { velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-01T12:00:00Z' }

describe('el perfil con tres motores', () => {
  it('Chatterbox y OpenAI con su voz de la biblioteca y a velocidad 1', () => {
    expect(aPerfilDeVoz({ ...FILA, motor: 'chatterbox', voz: 'cb_locutor_grave' })).toEqual({ ...FILA, motor: 'chatterbox', voz: 'cb_locutor_grave' })
    expect(aPerfilDeVoz({ ...FILA, motor: 'openai', voz: 'oa_coral' })).toMatchObject({ motor: 'openai', voz: 'oa_coral', velocidad: 1 })
    expect(aPerfilDeVoz({ ...FILA, motor: 'kokoro', voz: 'em_alex', velocidad: 1.2 })).toMatchObject({ motor: 'kokoro', velocidad: 1.2 })
  })
  it('motor y voz que no se corresponden, voces fuera de la biblioteca y velocidades que se ignorarían: no se adivina', () => {
    const casos: Array<[Record<string, unknown>, RegExp]> = [
      [{ ...FILA, motor: 'chatterbox', voz: 'em_alex' }, /no es una voz de chatterbox en la biblioteca/],
      [{ ...FILA, motor: 'kokoro', voz: 'cb_locutor_grave' }, /no es una voz de kokoro en la biblioteca/],
      [{ ...FILA, motor: 'openai', voz: 'coral' }, /no es una voz de openai en la biblioteca/],
      [{ ...FILA, motor: 'kokoro', voz: 'em_inventada' }, /no es una voz de kokoro en la biblioteca/],
      [{ ...FILA, motor: 'openai', voz: 'piper-ald' }, /no es una voz de openai/],
      [{ ...FILA, motor: 'chatterbox', voz: 'cb_mujer_calma', velocidad: 1.1 }, /no cambia de velocidad/],
      [{ ...FILA, motor: 'openai', voz: 'oa_ash', velocidad: 0.9 }, /no cambia de velocidad/],
      [{ ...FILA, motor: 'azure', voz: 'azure-ec' }, /motor de voz desconocido/],
      [{ ...FILA, motor: 'chatterbox', voz: 'CB_LOCUTOR' }, /no es un nombre de voz válido/],
    ]
    for (const [f, re] of casos) expect((aPerfilDeVoz(f) as { error: string }).error, JSON.stringify(f)).toMatch(re)
  })
})

/** un servicio de voz fija falso: responde según un guion por llamada y anota lo que le piden */
function vozFijaFalsa(guion: Array<(url: string, init: RequestInit) => Response | Promise<Response>>) {
  const llamadas: Array<{ url: string; metodo: string; llave: string | undefined; cuerpo: unknown }> = []
  const f = (async (url: string, init: RequestInit = {}) => {
    const h = init.headers as Record<string, string> | undefined
    llamadas.push({ url, metodo: init.method ?? 'GET', llave: h?.['x-voz-key'], cuerpo: init.body ? JSON.parse(String(init.body)) : null })
    const paso = guion[llamadas.length - 1]
    if (!paso) throw new Error(`llamada de más: ${url}`)
    return paso(url, init)
  }) as unknown as typeof fetch
  return { f, llamadas }
}
const S = { url: 'https://voz-fija.x', llave: 'k' }
const reloj = () => { let t = 0; return { ahora: () => t, esperar: async (ms: number) => { t += ms } } }

describe('el cliente de la voz fija (pedir y sondear)', () => {
  it('sin dirección y llave enteras no hay servicio', () => {
    expect(servicioDeVozFija({})).toBeNull()
    expect(servicioDeVozFija({ VOZ_FIJA_URL: 'https://x' })).toBeNull()
    expect(servicioDeVozFija({ VOZ_FIJA_KEY: 'k' })).toBeNull()
    expect(servicioDeVozFija({ VOZ_FIJA_URL: 'x.com', VOZ_FIJA_KEY: 'k' })).toBeNull()
    expect(servicioDeVozFija({ VOZ_FIJA_URL: ' https://x/ ', VOZ_FIJA_KEY: ' k ' })).toEqual({ url: 'https://x', llave: 'k' })
  })
  it('la clave sale del contenido: igual para el mismo texto y voz, distinta si cambia cualquiera; cabe en la regla del servicio', () => {
    const a = claveDeLocucion('cb_mujer_calma', 'Hola')
    expect(a).toBe(claveDeLocucion('cb_mujer_calma', 'Hola'))
    expect(a).not.toBe(claveDeLocucion('cb_mujer_alegre', 'Hola'))
    expect(a).not.toBe(claveDeLocucion('cb_mujer_calma', 'Hola.'))
    // la voz y el texto no se pueden «correr» de uno al otro
    expect(claveDeLocucion('a', 'b\nc')).not.toBe(claveDeLocucion('a\nb', 'c'))
    expect(a).toMatch(/^loc-[0-9a-f]{64}$/)
    expect(a).toMatch(/^[A-Za-z0-9:._-]{1,200}$/)
  })
  it('pide, pregunta cada 10 s hasta que está listo y trae el wav (con la llave en cada llamada)', async () => {
    const r = reloj()
    const v = vozFijaFalsa([
      () => json({ estado: 'en_cola', delante: 1 }, 202),
      () => json({ estado: 'generando' }),
      () => json({ estado: 'listo', duracion_s: 2.5 }),
      () => audio(2.5),
    ])
    const res = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 60_000, ...r })
    expect(res).toMatchObject({ ok: true, duracion_s: 2.5 })
    expect(res).not.toHaveProperty('costo_usd')
    const clave = claveDeLocucion('cb_mujer_calma', 'Hola')
    expect(v.llamadas.map((l) => [l.metodo, l.url])).toEqual([
      ['POST', 'https://voz-fija.x/pedir'], ['GET', `https://voz-fija.x/estado/${clave}`], ['GET', `https://voz-fija.x/estado/${clave}`], ['GET', `https://voz-fija.x/audio/${clave}`],
    ])
    expect(v.llamadas[0].cuerpo).toEqual({ clave, texto: 'Hola', voz: 'cb_mujer_calma' })
    expect(v.llamadas.every((l) => l.llave === 'k')).toBe(true)
    expect(r.ahora()).toBe(2 * SONDEO_DE_LA_VOZ_FIJA.intervaloMs)
  })
  it('si ya estaba listo (otro turno lo pidió), lo recoge sin esperar', async () => {
    const r = reloj()
    const v = vozFijaFalsa([() => json({ estado: 'listo' }, 202), () => audio(1)])
    expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 1, ...r })).toMatchObject({ ok: true, duracion_s: 1 })
    expect(r.ahora()).toBe(0)
  })
  it('si el servicio se durmió y olvidó la clave (404), la vuelve a pedir', async () => {
    const r = reloj()
    const v = vozFijaFalsa([() => json({ estado: 'en_cola' }, 202), () => json({ error: 'no hay pedido' }, 404), () => json({ estado: 'listo' }, 202), () => audio(1)])
    expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 60_000, ...r })).toMatchObject({ ok: true })
    expect(v.llamadas.map((l) => l.metodo + ' ' + l.url.replace(/\/[^/]+$/, ''))).toEqual(['POST https://voz-fija.x', 'GET https://voz-fija.x/estado', 'POST https://voz-fija.x', 'GET https://voz-fija.x/audio'])
  })
  it('se acaba el tiempo: error que se puede reintentar (el servicio sigue y al volver se recoge), sin esperar de más', async () => {
    const r = reloj()
    const v = vozFijaFalsa([() => json({ estado: 'en_cola' }, 202), () => json({ estado: 'generando' }), () => json({ estado: 'generando' })])
    const res = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 25_000, ...r })
    expect(res).toEqual({ ok: false, error: 'la voz fija no estuvo lista a tiempo (el servicio sigue trabajando: al volver a armar la pieza se recoge)', reintentar: true })
    expect(r.ahora()).toBeLessThanOrEqual(25_000)
    expect(v.llamadas).toHaveLength(3)
  })
  it('fallo del motor, 4xx, 5xx, la red y un audio que no es wav: nunca lanza', async () => {
    const corre = (guion: Parameters<typeof vozFijaFalsa>[0]) => hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, vozFijaFalsa(guion).f, { limiteMs: 60_000, ...reloj() })
    expect(await corre([() => json({ estado: 'fallo', error: 'el motor no pudo hablar (ValueError)' }, 202)])).toEqual({ ok: false, error: 'el servicio de voz fija no pudo hablar (el motor no pudo hablar (ValueError))', reintentar: true })
    expect(await corre([() => json({ error: 'voz desconocida' }, 400)])).toEqual({ ok: false, error: 'servicio de voz fija 400: voz desconocida', reintentar: false })
    expect(await corre([() => json({ error: 'no autorizado' }, 401)])).toMatchObject({ ok: false, reintentar: false })
    expect(await corre([() => json({ error: 'esa clave ya es de otro pedido' }, 409)])).toMatchObject({ ok: false, reintentar: false })
    expect(await corre([() => json({ error: 'la cola está llena' }, 429)])).toMatchObject({ ok: false, reintentar: true })
    expect(await corre([() => new Response('x', { status: 500 })])).toEqual({ ok: false, error: 'servicio de voz fija 500', reintentar: true })
    expect(await corre([() => json({ estado: 'listo' }, 202), () => new Response('<html>', { status: 200 })])).toEqual({ ok: false, error: 'el servicio de voz fija no devolvió un wav con audio', reintentar: false })
    expect(await corre([() => json({ estado: 'listo' }, 202), () => json({ error: 'todavía no' }, 409)])).toMatchObject({ ok: false, reintentar: true })
    expect(await corre([() => json({ estado: 'listo' }, 202), () => { throw new Error('se cortó') }])).toMatchObject({ ok: false, reintentar: true, error: 'servicio de voz fija sin respuesta: se cortó' })
  })
  // 16-dic (CC3 · GO Lenovo 18:29Z) · la voz a pedido «caída»: dormía y tardó ≈2 min en despertar; el frente de Railway daba 502 y se cortaba
  describe('16-dic · despertar: 502/503/504 o sin respuesta mientras arranca → espera y vuelve a pedir', () => {
    // 🟡 de CC6 a #1373: si el bucle gira SIN esperar (el reloj de prueba no avanza), a la llamada 20 el servicio «responde» 400 y la prueba termina en ROJO en vez de colgarse
    const TOPE_SIN_ESPERA = 20
    const siempre = (hacer: () => Response) => { const llamadas: string[] = []; const f = (async (url: string, init: RequestInit = {}) => { llamadas.push(`${init.method ?? 'GET'} ${url}`); return llamadas.length >= TOPE_SIN_ESPERA ? new Response('{"error":"bucle sin espera"}', { status: 400 }) : hacer() }) as unknown as typeof fetch; return { f, llamadas } }
    it('502, 503, sin respuesta y 504 al despertar; después en cola, listo y el wav: sale bien, todo dentro del límite', async () => {
      const r = reloj()
      const v = vozFijaFalsa([
        () => new Response('Application failed to respond', { status: 502 }),
        () => new Response('x', { status: 503 }),
        () => { throw new Error('The operation was aborted due to timeout') },
        () => new Response('x', { status: 504 }),
        () => json({ estado: 'en_cola' }, 202),
        () => json({ estado: 'listo' }),
        () => audio(2),
      ])
      expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 180_000, ...r })).toMatchObject({ ok: true, duracion_s: 2 })
      // mientras despierta, cada reintento es un PEDIR (idempotente), no un estado
      expect(v.llamadas.map((l) => l.metodo)).toEqual(['POST', 'POST', 'POST', 'POST', 'POST', 'GET', 'GET'])
      expect(v.llamadas[4].cuerpo).toEqual({ clave: claveDeLocucion('cb_mujer_calma', 'Hola'), texto: 'Hola', voz: 'cb_mujer_calma' })
      expect(r.ahora()).toBe(5 * SONDEO_DE_LA_VOZ_FIJA.intervaloMs)
    })
    it('si se reinicia a mitad (502 al preguntar el estado), vuelve a pedir y recoge', async () => {
      const v = vozFijaFalsa([() => json({ estado: 'generando' }, 202), () => new Response('x', { status: 502 }), () => json({ estado: 'listo' }, 202), () => audio(1)])
      expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 60_000, ...reloj() })).toMatchObject({ ok: true })
      expect(v.llamadas.map((l) => l.metodo + ' ' + l.url.replace(/\/[^/]+$/, ''))).toEqual(['POST https://voz-fija.x', 'GET https://voz-fija.x/estado', 'POST https://voz-fija.x', 'GET https://voz-fija.x/audio'])
    })
    it('si no despierta a tiempo: error reintentable que lo dice, sin pasarse del límite', async () => {
      for (const [hacer, msg] of [
        [() => new Response('x', { status: 503 }), 'servicio de voz fija 503 (despertando): no despertó a tiempo'],
        [() => { throw new Error('ECONNREFUSED') }, 'servicio de voz fija sin respuesta: ECONNREFUSED: no despertó a tiempo'],
      ] as const) {
        const r = reloj()
        const v = siempre(hacer as () => Response)
        expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 35_000, ...r })).toEqual({ ok: false, error: msg, reintentar: true })
        expect(r.ahora()).toBeLessThanOrEqual(35_000)
        expect(v.llamadas).toHaveLength(4) // 0, 10, 20 y 30 s: la siguiente (40 s) ya no entra
      }
    })
    it('el 500 (error del propio servicio) y el 4xx no se esperan: cortan enseguida', async () => {
      for (const st of [500, 400, 401]) {
        const r = reloj()
        const v = siempre(() => new Response('{}', { status: st }))
        expect((await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 180_000, ...r })).ok).toBe(false)
        expect(v.llamadas).toHaveLength(1)
        expect(r.ahora()).toBe(0)
      }
    })
    it('después de un 404 (olvidó la clave), si al volver a pedir está despertando, también espera', async () => {
      const v = vozFijaFalsa([() => json({ estado: 'en_cola' }, 202), () => json({}, 404), () => new Response('x', { status: 502 }), () => json({ estado: 'listo' }, 202), () => audio(1)])
      expect(await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 60_000, ...reloj() })).toMatchObject({ ok: true })
      expect(v.llamadas.map((l) => l.metodo)).toEqual(['POST', 'GET', 'POST', 'POST', 'GET'])
    })
    it('🟡 CC6 · cada reintento del despertar ESPERA 10 s: 4 llamadas en 35 s con el reloj avanzando 30 s (sin espera, el tope de 20 llamadas lo pone en rojo)', async () => {
      for (const st of [502, 503, 504]) {
        const r = reloj()
        const v = siempre(() => new Response('x', { status: st }))
        const res = await hablarConVozFija(S, { texto: 'Hola', voz: 'cb_mujer_calma' }, v.f, { limiteMs: 35_000, ...r })
        expect(res).toEqual({ ok: false, error: `servicio de voz fija ${st} (despertando): no despertó a tiempo`, reintentar: true })
        expect(v.llamadas).toEqual(Array(4).fill('POST https://voz-fija.x/pedir'))
        expect(r.ahora()).toBe(3 * SONDEO_DE_LA_VOZ_FIJA.intervaloMs)
      }
    })
    it('🟡 CC6 · encargar NO espera al servicio dormido: con 502, 503 o 504 dice «no quedó pedido» con 1 sola llamada', async () => {
      for (const st of [502, 503, 504]) {
        const v = siempre(() => new Response('Application failed to respond', { status: st }))
        expect(await encargarVozFija(S, { texto: 'A', voz: 'cb_mujer_calma' }, v.f)).toBe(false)
        expect(v.llamadas).toEqual(['POST https://voz-fija.x/pedir'])
      }
    })
    it('los tres códigos de «despertando» son 502, 503 y 504', () => {
      expect([...DESPERTANDO].sort()).toEqual([502, 503, 504])
    })
  })
  it('encargar pide sin esperar y dice si quedó pedido', async () => {
    const v = vozFijaFalsa([() => json({ estado: 'en_cola' }, 202), () => json({ error: 'la cola está llena' }, 429), () => { throw new Error('caído') }])
    expect(await encargarVozFija(S, { texto: 'A', voz: 'cb_mujer_calma' }, v.f)).toBe(true)
    expect(await encargarVozFija(S, { texto: 'B', voz: 'cb_mujer_calma' }, v.f)).toBe(false)
    expect(await encargarVozFija(S, { texto: 'C', voz: 'cb_mujer_calma' }, v.f)).toBe(false)
    expect(v.llamadas[0].cuerpo).toEqual({ clave: claveDeLocucion('cb_mujer_calma', 'A'), texto: 'A', voz: 'cb_mujer_calma' })
  })
})

describe('el cliente de la voz de OpenAI (de pago por uso)', () => {
  it('pide gpt-4o-mini-tts en wav, sin velocidad, con la llave en authorization; devuelve el wav, su duración y su costo', async () => {
    let visto: { url: string; init: RequestInit } | null = null
    const f = (async (url: string, init: RequestInit) => { visto = { url, init }; return audio(15) }) as unknown as typeof fetch
    const r = await hablarConOpenAI(' secreta ', { texto: 'Hola', voz: 'coral' }, f)
    expect(r).toMatchObject({ ok: true, duracion_s: 15, costo_usd: 0.00375 })
    expect(visto!.url).toBe(URL_DE_LA_VOZ_DE_OPENAI)
    expect(visto!.init.method).toBe('POST')
    expect((visto!.init.headers as Record<string, string>).authorization).toBe('Bearer secreta')
    expect(JSON.parse(String(visto!.init.body))).toEqual({ model: 'gpt-4o-mini-tts', input: 'Hola', voice: 'coral', response_format: 'wav' })
  })
  it('sin llave no llama; 4xx no se reintenta, 429/5xx y la red sí; un 200 sin wav es error; nunca lanza', async () => {
    let llamadas = 0
    const con = (r: () => Response | Promise<Response>) => (async () => { llamadas++; return r() }) as unknown as typeof fetch
    expect(await hablarConOpenAI('  ', { texto: 'Hola', voz: 'coral' }, con(() => audio(1)))).toEqual({ ok: false, error: 'la voz de OpenAI no está conectada en este entorno', reintentar: false })
    expect(llamadas).toBe(0)
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => json({ error: { message: 'Invalid voice' } }, 400)))).toEqual({ ok: false, error: 'voz de OpenAI 400: Invalid voice', reintentar: false })
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => json({}, 401)))).toMatchObject({ ok: false, reintentar: false })
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => json({}, 429)))).toMatchObject({ ok: false, reintentar: true })
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => new Response('x', { status: 500 })))).toMatchObject({ ok: false, reintentar: true })
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => new Response('<html>', { status: 200 })))).toEqual({ ok: false, error: 'la voz de OpenAI no devolvió un wav con audio', reintentar: false })
    expect(await hablarConOpenAI('k', { texto: 'Hola', voz: 'coral' }, con(() => { throw new Error('ETIMEDOUT') }))).toEqual({ ok: false, error: 'voz de OpenAI sin respuesta: ETIMEDOUT', reintentar: true })
  })
})

describe('el motor elige el servicio', () => {
  const llamadas: string[] = []
  const f = (async (url: string, init: RequestInit = {}) => {
    llamadas.push(`${init.method ?? 'GET'} ${url}${init.body ? ` ${String(init.body)}` : ''}`)
    if (url.endsWith('/pedir')) return json({ estado: 'listo' }, 202)
    return audio(1)
  }) as unknown as typeof fetch
  const todos = { kokoro: { url: 'https://kokoro.x', llave: 'k1' }, chatterbox: { url: 'https://fija.x', llave: 'k2' }, openaiKey: 'k3' }
  const p = (motor: MotorDeVoz, voz: string) => ({ texto: 'Hola', voz, velocidad: 1, motor, limite_ms: 60_000 })

  it('cada motor va a su servicio; OpenAI recibe el nombre sin prefijo', async () => {
    llamadas.length = 0
    expect(await hablarPorMotor(todos, p('kokoro', 'em_alex'), f)).toMatchObject({ ok: true })
    expect(await hablarPorMotor(todos, p('chatterbox', 'cb_locutor_grave'), f)).toMatchObject({ ok: true })
    expect(await hablarPorMotor(todos, p('openai', 'oa_ash'), f)).toMatchObject({ ok: true, costo_usd: 0.00025 })
    expect(llamadas[0]).toMatch(/^POST https:\/\/kokoro\.x\/hablar /)
    expect(llamadas[1]).toMatch(/^POST https:\/\/fija\.x\/pedir /)
    expect(llamadas[2]).toMatch(/^GET https:\/\/fija\.x\/audio\/loc-/)
    expect(llamadas[3]).toContain(URL_DE_LA_VOZ_DE_OPENAI)
    expect(JSON.parse(llamadas[3].slice(llamadas[3].indexOf('{')))).toMatchObject({ voice: 'ash' })
    expect(llamadas).toHaveLength(4)
  })
  it('motor sin su servicio: «no conectada», sin llamar a nadie', async () => {
    llamadas.length = 0
    const nada = { kokoro: null, chatterbox: null, openaiKey: '' }
    expect(await hablarPorMotor(nada, p('kokoro', 'em_alex'), f)).toEqual({ ok: false, error: 'la voz de kokoro no está conectada en este entorno', reintentar: false })
    expect(await hablarPorMotor(nada, p('chatterbox', 'cb_locutor_grave'), f)).toEqual({ ok: false, error: 'la voz de chatterbox no está conectada en este entorno', reintentar: false })
    expect(await hablarPorMotor(nada, p('openai', 'oa_ash'), f)).toEqual({ ok: false, error: 'la voz de openai no está conectada en este entorno', reintentar: false })
    expect(llamadas).toEqual([])
  })
  it('una voz que no es de ese motor no se manda a nadie', async () => {
    llamadas.length = 0
    expect(await hablarPorMotor(todos, p('openai', 'em_alex'), f)).toEqual({ ok: false, error: 'la voz em_alex no es una voz de openai en la biblioteca', reintentar: false })
    expect(await hablarPorMotor(todos, p('chatterbox', 'oa_ash'), f)).toMatchObject({ ok: false, reintentar: false })
    expect(llamadas).toEqual([])
  })
  it('los motores conectados salen de lo configurado', () => {
    expect(motoresConectados(todos)).toEqual(new Set(['kokoro', 'chatterbox', 'openai']))
    expect(motoresConectados({ kokoro: null, chatterbox: todos.chatterbox, openaiKey: '  ' })).toEqual(new Set(['chatterbox']))
  })
  it('adelantar: solo la voz fija, un pedido por tramo; las otras no llaman', async () => {
    llamadas.length = 0
    await adelantarPorMotor(todos, { motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['A', 'B'] }, f)
    expect(llamadas.map((l) => l.split(' ').slice(0, 2).join(' '))).toEqual(['POST https://fija.x/pedir', 'POST https://fija.x/pedir'])
    llamadas.length = 0
    await adelantarPorMotor(todos, { motor: 'openai', voz: 'oa_ash', textos: ['A'] }, f)
    await adelantarPorMotor(todos, { motor: 'kokoro', voz: 'em_alex', textos: ['A'] }, f)
    await adelantarPorMotor({ ...todos, chatterbox: null }, { motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['A'] }, f)
    await adelantarPorMotor(todos, { motor: 'chatterbox', voz: 'em_alex', textos: ['A'] }, f)
    expect(llamadas).toEqual([])
  })
})

const PLANOS = [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl', locucion: 'En Olón, frente al mar.' }, { n: 2, desde: 4, hasta: 8, se_ve: 'la terraza', locucion: 'Ven a conocernos.' }]
const encargo = (): Encargo => ({ id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 3, artefactos: { guion: { datos: { planos: PLANOS } } } } }) as unknown as Encargo
type Hablar = NonNullable<Puertos['hablar']>
function puertos(perfil: PerfilDeVoz, hablar: Hablar, o: { adelantar?: (p: unknown) => Promise<void>; guardar?: 'falla' } = {}) {
  const P = {
    perfilDeVoz: async () => perfil,
    hablar,
    ...(o.adelantar ? { adelantarVoz: o.adelantar } : {}),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      if (o.guardar === 'falla') return { ok: false as const, error: 'bucket caído' }
      return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return P
}
const OPENAI: PerfilDeVoz = { motor: 'openai', voz: 'oa_coral', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-12-01T12:00:00Z' }
const FIJA: PerfilDeVoz = { ...OPENAI, motor: 'chatterbox', voz: 'cb_mujer_calma' }

describe('el paso de locución con voz a pedido', () => {
  it('manda el motor del perfil; el costo de la voz de pago entra en el paso', async () => {
    const vistos: Array<Parameters<Hablar>[0]> = []
    const s = await pasoDeLocucion(puertos(OPENAI, async (p) => { vistos.push(p); return { ok: true, wav: wav(2), duracion_s: 2, costo_usd: 0.0005 } }), encargo(), Date.now, 1)
    expect(vistos.map((v) => [v.motor, v.voz, v.velocidad])).toEqual([['openai', 'oa_coral', 1], ['openai', 'oa_coral', 1]])
    expect(s.res.costo_usd).toBe(0.001)
    expect((s.res.artefacto as Record<string, unknown>).voz).toEqual({ motor: 'openai', voz: 'oa_coral', velocidad: 1, aprobado_por: 'Emilio Pérez' })
  })
  it('lo gastado se cuenta aunque después un tramo o el almacén fallen (ya se pagó)', async () => {
    let n = 0
    const falla2 = async () => (++n === 1 ? { ok: true as const, wav: wav(2), duracion_s: 2, costo_usd: 0.0005 } : { ok: false as const, error: 'voz de OpenAI 500', reintentar: true })
    const s = await pasoDeLocucion(puertos(OPENAI, falla2), encargo(), Date.now, 1)
    expect([s.res.costo_usd, (s.res.artefacto as Record<string, unknown>).hay_locucion]).toEqual([0.0005, false])
    const s2 = await pasoDeLocucion(puertos(OPENAI, async () => ({ ok: true, wav: wav(2), duracion_s: 2, costo_usd: 0.0005 }), { guardar: 'falla' }), encargo(), Date.now, 1)
    expect([s2.res.costo_usd, (s2.res.artefacto as Record<string, unknown>).causa]).toEqual([0.001, 'no se pudieron guardar los audios: bucket caído'])
  })
  it('cada tramo recibe lo que queda del presupuesto del turno; si se acaba, la pieza sale sin locución y lo dice', async () => {
    let t = 1_000
    const limites: number[] = []
    const lento: Hablar = async (p) => { limites.push(p.limite_ms); t += 400_000; return { ok: true, wav: wav(2), duracion_s: 2 } }
    const s = await pasoDeLocucion(puertos(FIJA, lento), encargo(), () => t)
    expect(limites).toEqual([PRESUPUESTO_DE_LA_LOCUCION_MS, PRESUPUESTO_DE_LA_LOCUCION_MS - 400_000])
    expect((s.res.artefacto as Record<string, unknown>).hay_locucion).toBe(true)
    t = 1_000
    limites.length = 0
    const muyLento: Hablar = async (p) => { limites.push(p.limite_ms); t += PRESUPUESTO_DE_LA_LOCUCION_MS; return { ok: true, wav: wav(2), duracion_s: 2 } }
    const s2 = await pasoDeLocucion(puertos(FIJA, muyLento), encargo(), () => t)
    expect(limites).toEqual([PRESUPUESTO_DE_LA_LOCUCION_MS])
    expect((s2.res.artefacto as Record<string, unknown>).causa).toBe('se acabó el tiempo del turno antes del plano 2 (el servicio sigue trabajando: al volver a armar la pieza se recoge)')
    expect(s2.res.fichas?.[0]).toMatchObject({ gravedad: 'sugerencia', donde: 'locucion' })
    expect(PRESUPUESTO_DE_LA_LOCUCION_MS).toBeLessThan(800_000)
  })
  it('adelanta todos los tramos al servicio antes de recoger el primero; si adelantar falla, sigue igual', async () => {
    const orden: string[] = []
    const adelantar = async (p: unknown) => { orden.push(`adelantar ${JSON.stringify(p)}`) }
    const hablar: Hablar = async (p) => { orden.push(`hablar ${p.texto}`); return { ok: true, wav: wav(2), duracion_s: 2 } }
    await pasoDeLocucion(puertos(FIJA, hablar, { adelantar }), encargo())
    expect(orden).toEqual([`adelantar ${JSON.stringify({ motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['En Olón, frente al mar.', 'Ven a conocernos.'] })}`, 'hablar En Olón, frente al mar.', 'hablar Ven a conocernos.'])
    const s = await pasoDeLocucion(puertos(FIJA, hablar, { adelantar: async () => { throw new Error('caído') } }), encargo())
    expect((s.res.artefacto as Record<string, unknown>).hay_locucion).toBe(true)
  })
})

describe('la migración de la voz aprobada (sin aplicar) se ensanchó a los tres motores', () => {
  const sql = readFileSync(join(process.cwd(), 'supabase/migrations/202611291600_oficina_perfiles_de_voz.sql'), 'utf8')
  it('motor, nombre de voz y velocidad solo en Kokoro', () => {
    expect(sql).toContain("CHECK (motor IN ('kokoro', 'chatterbox', 'openai'))")
    expect(sql).toContain("CHECK (voz ~ '^[a-z][a-z0-9_-]{1,40}$')")
    expect(sql).toContain("CHECK (motor = 'kokoro' OR velocidad = 1.0)")
  })
  it('toda voz de la biblioteca con motor cabe en la regla de la base', () => {
    const regla = /^[a-z][a-z0-9_-]{1,40}$/
    for (const v of BIBLIOTECA_DE_VOCES.filter((x) => x.motor)) expect(v.id, v.id).toMatch(regla)
  })
})

describe('los puertos de la oficina conectan la voz por motor', () => {
  const nuevoFetch = () => {
    const urls: string[] = []
    const f = (async (url: string) => { urls.push(String(url)); return String(url).endsWith('/pedir') ? json({ estado: 'listo' }, 202) : audio(1) }) as unknown as typeof fetch
    return { f, urls }
  }
  it('con la voz fija y OpenAI configuradas, cada motor llega a su servicio y la voz fija se adelanta', async () => {
    const { f, urls } = nuevoFetch()
    const { crearPuertos } = await import('../adaptadores')
    const P = crearPuertos({} as never, { baseUrl: 'https://plataforma.x', internalKey: 'k', vozFija: { url: 'https://fija.x', llave: 'k2' }, openaiKey: 'k3' } as never, f)
    expect(await P.hablar!({ texto: 'Hola', voz: 'cb_mujer_calma', velocidad: 1, motor: 'chatterbox', limite_ms: 60_000 })).toMatchObject({ ok: true })
    expect(await P.hablar!({ texto: 'Hola', voz: 'oa_coral', velocidad: 1, motor: 'openai', limite_ms: 60_000 })).toMatchObject({ ok: true })
    expect(await P.hablar!({ texto: 'Hola', voz: 'em_alex', velocidad: 1, motor: 'kokoro', limite_ms: 60_000 })).toEqual({ ok: false, error: 'la voz de kokoro no está conectada en este entorno', reintentar: false })
    await P.adelantarVoz!({ motor: 'chatterbox', voz: 'cb_mujer_calma', textos: ['A'] })
    expect(urls.map((u) => u.replace(/loc-[0-9a-f]+/, 'loc-…'))).toEqual(['https://fija.x/pedir', 'https://fija.x/audio/loc-…', URL_DE_LA_VOZ_DE_OPENAI, 'https://fija.x/pedir'])
  })
  it('sin ningún servicio de voz configurado, la oficina no tiene voz (la pieza sale sin locución)', async () => {
    const { f } = nuevoFetch()
    const { crearPuertos } = await import('../adaptadores')
    const P = crearPuertos({} as never, { baseUrl: 'https://plataforma.x', internalKey: 'k' } as never, f)
    expect(P.hablar).toBeUndefined()
    expect(P.adelantarVoz).toBeUndefined()
  })
})
