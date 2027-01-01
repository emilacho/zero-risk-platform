/**
 * 01-ene · fila 14 + 10 (ORDEN de Emilio 1-ene 20:00Z · CC3) · las 4 voces naturales de fal (MiniMax y ElevenLabs) en la biblioteca, como fichas, y en la locución.
 * US$ 0: fal falso. Cubre: la biblioteca y su precio por carácter, lo que se le pide a fal (los mismos ajustes que Emilio escuchó), el wav desde PCM, los errores
 * de fal (sin llave, caído, sin audio, dirección rara), el enrutado, los controles que cada modelo admite, el perfil, la ficha, el freno del tope y la migración.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BIBLIOTECA_DE_VOCES, FAL_ENDPOINT, MOTORES_DE_VOZ, costoPorCaracteres, vozDeLaBiblioteca, vozDelMotor } from '../../voz/biblioteca'
import { hablarConFal, pedidoDeFal, wavDesdePcm, URL_DE_FAL, VELOCIDAD_DE_MINIMAX } from '../../voz/fal'
import { hablarPorMotor, motoresConectados } from '../../voz/enrutar'
import { controlesParaElMotor } from '../../voz/controles'
import { duracionDelWav } from '../../voz/cliente'
import { aPerfilDeVoz } from '../video/perfil-de-voz'
import { costoEstimadoDeLaLocucion, grabarTramos, type PerfilDeVoz } from '../video/locucion'
import { fichaDeVoz } from '../biblioteca-del-estudio/voces'
import type { Puertos } from '../puertos'

const ERIC = vozDeLaBiblioteca('el_eric')!
const JOVIAL = vozDeLaBiblioteca('mm_jovial')!
/** 1 s de PCM de 16 bits a 24 kHz, mono (lo que pide el cliente a fal) */
const pcm = (s: number) => Buffer.alloc(Math.round(s * 24_000) * 2, 1)
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
const bytes = (b: Buffer, status = 200) => new Response(new Uint8Array(b), { status })

/** fal falso: guarda cada pedido; responde la dirección del audio y luego los bytes */
function falFalso(o: { audio?: Buffer; status?: number; cuerpo?: unknown; bajada?: number; lanza?: boolean } = {}) {
  const pedidos: { url: string; init?: RequestInit }[] = []
  const f = (async (url: string, init?: RequestInit) => {
    pedidos.push({ url: String(url), init })
    if (o.lanza) throw new Error('se cayó la red')
    if (String(url).startsWith(URL_DE_FAL)) return json(o.cuerpo ?? { audio: { url: 'https://v3.fal.media/files/x/audio.pcm' } }, o.status ?? 200)
    return bytes(o.audio ?? pcm(2), o.bajada ?? 200)
  }) as unknown as typeof fetch
  return { f, pedidos }
}

describe('la biblioteca tiene las 4 voces naturales de fal', () => {
  it('motor fal, modelo y nombre del proveedor, precio por carácter; la voz 4 es Eric', () => {
    const de = BIBLIOTECA_DE_VOCES.filter((v) => v.motor === 'fal')
    expect(de.map((v) => [v.id, v.fal?.modelo, v.fal?.voz])).toEqual([
      ['mm_jovial', 'minimax', 'Spanish_Jovialman'], ['mm_narrador', 'minimax', 'Spanish_Narrator'], ['el_liam', 'elevenlabs', 'Liam'], ['el_eric', 'elevenlabs', 'Eric'],
    ])
    for (const v of de) {
      expect(v.grupo, v.id).toBe('de_pago')
      expect(v.costo_por_mil_caracteres_usd, v.id).toBe(0.1)
      expect(v.costo_por_minuto_usd, v.id).toBe(0)
    }
    expect(ERIC.descripcion).toMatch(/elegida por Emilio/)
  })
  it('el costo por carácter: 240 caracteres (una locución de 15 s) = US$ 0,024; una voz por minuto no cobra por carácter', () => {
    expect(costoPorCaracteres(ERIC, 'x'.repeat(240))).toBe(0.024)
    expect(costoPorCaracteres(vozDeLaBiblioteca('oa_ash')!, 'x'.repeat(240))).toBe(0)
  })
  it('una voz de fal solo la lee fal (no se adivina con otro motor)', () => {
    expect(vozDelMotor('fal', 'el_eric')).toBe(ERIC)
    expect(vozDelMotor('openai', 'el_eric')).toBeNull()
    expect(vozDelMotor('fal', 'oa_ash')).toBeNull()
  })
})

describe('lo que se le pide a fal', () => {
  it('MiniMax: los ajustes con los que Emilio escuchó (1,2 y «happy»), PCM a 24 kHz mono y SIN diccionario de pronunciación', () => {
    const p = pedidoDeFal(JOVIAL, 'Hola')!
    expect(p.endpoint).toBe(FAL_ENDPOINT.minimax)
    expect(p.cuerpo).toEqual({
      prompt: 'Hola', output_format: 'url', language_boost: 'Spanish',
      voice_setting: { voice_id: 'Spanish_Jovialman', speed: VELOCIDAD_DE_MINIMAX, emotion: 'happy', vol: 1, pitch: 0 },
      audio_setting: { format: 'pcm', sample_rate: 24000, channel: 1 },
    })
    expect(JSON.stringify(p.cuerpo)).not.toMatch(/pronunciation/)
  })
  it('ElevenLabs: la voz Eric en español, estabilidad 0,5 y PCM a 24 kHz', () => {
    const p = pedidoDeFal(ERIC, 'Hola')!
    expect(p.endpoint).toBe(FAL_ENDPOINT.elevenlabs)
    expect(p.cuerpo).toEqual({ text: 'Hola', voice: 'Eric', language_code: 'es', stability: 0.5, output_format: 'pcm_24000' })
  })
  it('los controles cambian el pedido: expresión, idioma y ritmo', () => {
    expect(pedidoDeFal(JOVIAL, 'Hi', { expresion: 'sobria', idioma: 'en', ritmo: 0.8 })!.cuerpo).toMatchObject({ language_boost: 'English', voice_setting: { speed: 0.96, emotion: 'neutral' } })
    expect(pedidoDeFal(ERIC, 'Olá', { expresion: 'viva', idioma: 'pt' })!.cuerpo).toMatchObject({ language_code: 'pt', stability: 0.3 })
    expect(pedidoDeFal(ERIC, 'x', { expresion: 'sobria' })!.cuerpo).toMatchObject({ stability: 0.8 })
  })
  it('una voz sin modelo de fal no arma pedido', () => {
    expect(pedidoDeFal(vozDeLaBiblioteca('oa_ash')!, 'Hola')).toBeNull()
  })
})

describe('el wav desde el PCM de fal', () => {
  it('la cabecera dice 24 kHz mono de 16 bits: la duración sale exacta', () => {
    expect(duracionDelWav(wavDesdePcm(pcm(1.5)))).toBe(1.5)
  })
  it('un byte suelto al final (PCM cortado) no rompe la cabecera', () => {
    const w = wavDesdePcm(Buffer.concat([pcm(1), Buffer.from([7])]))
    expect(duracionDelWav(w)).toBe(1)
  })
})

describe('hablarConFal', () => {
  it('pide con la llave en la cabecera, baja el audio y devuelve wav, duración y el costo exacto por carácter', async () => {
    const { f, pedidos } = falFalso({ audio: pcm(2) })
    const r = await hablarConFal('llave-fal', { texto: 'Pide en Náufrago punto e ce.', voz: ERIC }, f)
    expect(r).toMatchObject({ ok: true, duracion_s: 2, costo_usd: costoPorCaracteres(ERIC, 'Pide en Náufrago punto e ce.') })
    expect(pedidos.map((p) => p.url)).toEqual([`${URL_DE_FAL}/${FAL_ENDPOINT.elevenlabs}`, 'https://v3.fal.media/files/x/audio.pcm'])
    expect((pedidos[0].init?.headers as Record<string, string>).authorization).toBe('Key llave-fal')
  })
  it('si fal devuelve un wav entero, se usa tal cual', async () => {
    const w = wavDesdePcm(pcm(3))
    const r = await hablarConFal('k', { texto: 'Hola', voz: JOVIAL }, falFalso({ audio: w }).f)
    expect(r).toMatchObject({ ok: true, duracion_s: 3 })
    if (r.ok) expect(r.wav.equals(w)).toBe(true)
  })
  it('sin llave no llama a nadie ni gasta', async () => {
    const { f, pedidos } = falFalso()
    expect(await hablarConFal('  ', { texto: 'Hola', voz: ERIC }, f)).toEqual({ ok: false, error: 'la voz de fal no está conectada en este entorno', reintentar: false })
    expect(pedidos).toEqual([])
  })
  it('sin texto, o con una voz que no es de fal, no llama', async () => {
    const { f, pedidos } = falFalso()
    expect(await hablarConFal('k', { texto: '   ', voz: ERIC }, f)).toMatchObject({ ok: false, error: 'la voz de fal no recibió texto' })
    expect(await hablarConFal('k', { texto: 'Hola', voz: vozDeLaBiblioteca('oa_ash')! }, f)).toMatchObject({ ok: false, error: 'la voz oa_ash no dice qué modelo de fal la lee' })
    expect(pedidos).toEqual([])
  })
  it('fal caído (500) se reintenta; un pedido rechazado (422) no, y dice por qué', async () => {
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ status: 500, cuerpo: { detail: 'upstream' } }).f)).toEqual({ ok: false, error: 'voz de fal 500: upstream', reintentar: true })
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ status: 429, cuerpo: {} }).f)).toEqual({ ok: false, error: 'voz de fal 429', reintentar: true })
    const r = await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ status: 422, cuerpo: { detail: [{ msg: 'voice not found' }] } }).f)
    expect(r).toMatchObject({ ok: false, reintentar: false })
    if (!r.ok) expect(r.error).toMatch(/^voz de fal 422: .*voice not found/)
  })
  it('un 200 sin dirección de audio, o con una dirección que no es https, no baja nada', async () => {
    const a = falFalso({ cuerpo: { audio: {} } })
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, a.f)).toEqual({ ok: false, error: 'la voz de fal no devolvió la dirección del audio', reintentar: false })
    expect(a.pedidos).toHaveLength(1)
    const b = falFalso({ cuerpo: { audio: { url: 'http://raro.x/a.pcm' } } })
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, b.f)).toMatchObject({ ok: false, error: 'la voz de fal no devolvió la dirección del audio' })
    expect(b.pedidos).toHaveLength(1)
  })
  it('el audio que no se baja, o que llega vacío, no se da por bueno', async () => {
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ bajada: 503 }).f)).toEqual({ ok: false, error: 'el audio de fal no se pudo bajar (503)', reintentar: true })
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ audio: Buffer.alloc(0) }).f)).toEqual({ ok: false, error: 'la voz de fal no devolvió audio', reintentar: false })
  })
  it('la red que se cae no lanza: vuelve como error que se reintenta', async () => {
    expect(await hablarConFal('k', { texto: 'Hola', voz: ERIC }, falFalso({ lanza: true }).f)).toEqual({ ok: false, error: 'voz de fal sin respuesta: se cayó la red', reintentar: true })
  })
})

describe('el enrutado por motor', () => {
  it('con la llave de fal, fal está conectado; sin ella, no', () => {
    expect(motoresConectados({ kokoro: null, chatterbox: null, openaiKey: '', falKey: 'k' })).toEqual(new Set(['fal']))
    expect(motoresConectados({ kokoro: null, chatterbox: null, openaiKey: '' })).toEqual(new Set())
  })
  it('el motor fal llega a fal; sin llave responde «no conectada» sin llamar', async () => {
    const a = falFalso()
    expect(await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: '', falKey: 'k' }, { texto: 'Hola', voz: 'el_eric', velocidad: 1, motor: 'fal', limite_ms: 60_000 }, a.f)).toMatchObject({ ok: true })
    const b = falFalso()
    expect(await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: 'k' }, { texto: 'Hola', voz: 'el_eric', velocidad: 1, motor: 'fal', limite_ms: 60_000 }, b.f)).toEqual({ ok: false, error: 'la voz de fal no está conectada en este entorno', reintentar: false })
    expect(b.pedidos).toEqual([])
  })
  it('una voz de fal pedida con otro motor no llama a nadie', async () => {
    const a = falFalso()
    expect(await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: 'k', falKey: 'k' }, { texto: 'Hola', voz: 'el_eric', velocidad: 1, motor: 'openai', limite_ms: 60_000 }, a.f)).toEqual({ ok: false, error: 'la voz el_eric no es una voz de openai en la biblioteca', reintentar: false })
    expect(a.pedidos).toEqual([])
  })
  it('los controles llegan a fal', async () => {
    const a = falFalso()
    await hablarPorMotor({ kokoro: null, chatterbox: null, openaiKey: '', falKey: 'k' }, { texto: 'Hola', voz: 'mm_jovial', velocidad: 1, motor: 'fal', limite_ms: 60_000, controles: { ritmo: 1.1 } }, a.f)
    expect(JSON.parse(String(a.pedidos[0].init?.body)).voice_setting.speed).toBe(1.32)
  })
})

describe('los controles que admite cada modelo de fal', () => {
  it('ElevenLabs no tiene ritmo: aviso; expresión e idioma sí', () => {
    expect(controlesParaElMotor('fal', { ritmo: 1.1, expresion: 'viva', idioma: 'pt' }, 'el_eric')).toEqual({ aplicados: { expresion: 'viva', idioma: 'pt' }, avisos: [expect.stringMatching(/^ritmo: la voz de ElevenLabs no cambia de velocidad; el ritmo 1,1 no se aplicó/)] })
  })
  it('MiniMax: ritmo sí; «viva» no existe (aviso); un idioma que no lee, aviso', () => {
    expect(controlesParaElMotor('fal', { ritmo: 0.9 }, 'mm_narrador')).toEqual({ aplicados: { ritmo: 0.9 }, avisos: [] })
    const r = controlesParaElMotor('fal', { expresion: 'viva', idioma: 'sw' }, 'mm_jovial')
    expect(r.aplicados).toEqual({})
    expect(r.avisos).toEqual([expect.stringMatching(/^expresión: la voz de MiniMax no tiene una expresión más viva/), expect.stringMatching(/^idioma: la voz de MiniMax no lee en «sw»/)])
  })
  it('lo de siempre (media, español, 1) no manda nada', () => {
    for (const v of ['mm_jovial', 'el_eric']) expect(controlesParaElMotor('fal', { expresion: 'media', idioma: 'es', ritmo: 1 }, v)).toEqual({ aplicados: {}, avisos: [] })
  })
})

describe('el perfil de voz con fal', () => {
  const fila = { motor: 'fal', voz: 'el_eric', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2027-01-01T20:00:00Z' }
  it('Eric por fal, a 1,0, aprobado por Emilio: sirve', () => {
    expect(aPerfilDeVoz(fila)).toEqual({ motor: 'fal', voz: 'el_eric', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2027-01-01T20:00:00Z' })
  })
  it('una velocidad distinta de 1, o Eric con otro motor, no sirve', () => {
    expect(aPerfilDeVoz({ ...fila, velocidad: 1.1 })).toEqual({ error: 'la voz de fal no cambia de velocidad: el perfil va a 1,0' })
    expect(aPerfilDeVoz({ ...fila, motor: 'openai' })).toEqual({ error: 'la voz el_eric no es una voz de openai en la biblioteca' })
    expect(aPerfilDeVoz({ ...fila, voz: 'oa_ash' })).toEqual({ error: 'la voz oa_ash no es una voz de fal en la biblioteca' })
  })
})

describe('la ficha de la voz en la biblioteca del estudio', () => {
  it('Eric se puede usar y dice su precio por carácter', () => {
    const f = fichaDeVoz(ERIC)
    expect(f.id).toBe('voz_el_eric')
    expect(f.pide.duro).toEqual([])
    expect(f.como_se_ve).toContain('proveedor: ElevenLabs por fal (de pago por uso) · de pago por uso: US$ 0.1 por cada 1000 caracteres del texto (una locución de 15 s ≈ US$ 0.024)')
  })
})

describe('el freno del gasto en la locución', () => {
  const PERFIL: PerfilDeVoz = { motor: 'fal', voz: 'el_eric', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2027-01-01T20:00:00Z' }
  const TRAMOS = [{ plano: 1, desde: 0, hasta: 3.5, texto: 'Bienvenido a la isla de Náufrago.' }, { plano: 2, desde: 3.5, hasta: 7, texto: 'Pide en Náufrago punto e ce.' }]
  it('el estimado de una voz de fal es EXACTO (por carácter), no por segundos', () => {
    expect(costoEstimadoDeLaLocucion('el_eric', TRAMOS.map((t) => t.texto))).toBe(costoPorCaracteres(ERIC, TRAMOS.map((t) => t.texto).join('')))
  })
  it('con el tope del paso en 0 (como hoy), Eric no se pide: la pieza sale sin voz y lo dice', async () => {
    let llamadas = 0
    const P = { hablar: async () => { llamadas++; return { ok: true as const, wav: wavDesdePcm(pcm(1)), duracion_s: 1 } } } as unknown as Puertos
    const r = await grabarTramos(P, { client_id: 'c', id: 'e' }, 'oficina/c/e/locucion-1', PERFIL, TRAMOS, Date.now() + 60_000, Date.now, 0)
    expect(r).toMatchObject({ ok: false, costo: 0 })
    if (!r.ok) expect(r.causa).toMatch(/^la voz el_eric es de pago: costaría hasta US\$ 0\.00\d+ y el tope del paso es US\$ 0\.0000/)
    expect(llamadas).toBe(0)
  })
})

describe('la migración 202701012230 (ESCRITA, NO APLICADA; ensayada en un Postgres en memoria: 32/32) y el código dicen lo mismo', () => {
  const RAIZ = join(__dirname, '..', '..', '..', '..')
  const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
  const crudo = readFileSync(join(RAIZ, 'supabase/migrations/202701012230_oficina_voces_de_fal_y_voz_de_naufrago.sql'), 'utf8')
  const sql = sinComentarios(crudo)
  const rev = sinComentarios(readFileSync(join(RAIZ, 'supabase/reversas/202701012230_oficina_voces_de_fal_y_voz_de_naufrago_REVERSA.sql'), 'utf8'))
  it('dice en su cabecera que NO está aplicada y no edita la 202611291600', () => {
    expect(crudo.split('\n')[1]).toMatch(/ESCRITA, NO APLICADA/)
    expect(sql).not.toMatch(/202611291600_oficina_perfiles_de_voz/)
  })
  it('los motores que admite la tabla son los del código', () => {
    const lista = /ADD CONSTRAINT oficina_perfiles_de_voz_motor CHECK \(motor IN \(([^)]*)\)\)/.exec(sql)![1].split(',').map((x) => x.trim().replace(/'/g, ''))
    expect(lista).toEqual(['kokoro', 'chatterbox', 'openai', 'fal'])
    expect([...MOTORES_DE_VOZ]).toEqual(lista)
  })
  it('la voz sembrada es una voz de fal de la biblioteca, a 1,0, y su fila la acepta el lector del perfil', () => {
    const m = /SELECT c\.id, '([a-z]+)', '([a-z_]+)', ([0-9.]+), '([^']+)', '([^']+)'::timestamptz, true,/.exec(sql)!
    expect([m[1], m[2], Number(m[3]), m[4], m[5]]).toEqual(['fal', 'el_eric', 1, 'Emilio Pérez', '2027-01-01T20:00:00Z'])
    expect(vozDelMotor('fal', m[2])).toBe(ERIC)
    expect(aPerfilDeVoz({ motor: m[1], voz: m[2], velocidad: Number(m[3]), aprobado_por: m[4], aprobado_en: m[5] })).not.toHaveProperty('error')
  })
  it('la llave que enciende es la que lee la mesa (`limites.video.voces_en_la_biblioteca`)', () => {
    expect(sql).toMatch(/'\{"voces_en_la_biblioteca": true\}'::jsonb/)
    const mesa = readFileSync(join(RAIZ, 'src/lib/oficina/mesa/orquestador.ts'), 'utf8')
    expect(mesa).toMatch(/est\.video\?\.voces_en_la_biblioteca \? fichasDeVoces\(\)/)
  })
  it('cada IF de la ida y de la reversa lanza (ninguna guarda callada) y la tabla de encargos se bloquea antes de cambiar nada', () => {
    for (const s of [sql, rev]) {
      // «DROP CONSTRAINT IF EXISTS» no es una guarda
      const ifs = (s.match(/(?<!END |DROP CONSTRAINT )\bIF\b/g) ?? []).length
      const lanzan = (s.match(/(?<!END |DROP CONSTRAINT )\bIF\b[^;]*?THEN\s*RAISE EXCEPTION/g) ?? []).length
      expect(ifs).toBeGreaterThanOrEqual(4)
      expect(lanzan).toBe(ifs)
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect((s.match(/\bDO \$\$/g) ?? []).length).toBe((s.match(/END \$\$;/g) ?? []).length)
    }
  })
  it('la reversa solo borra la voz que sembró la ida (por su nota)', () => {
    expect(rev).toMatch(/p\.nota LIKE '202701012230 ·%'/)
    expect(sql).toMatch(/'202701012230 · fila 14 \+ 10 ·/)
  })
})

describe('los puertos de la oficina conectan fal con FAL_KEY', () => {
  it('con solo la llave de fal, la oficina tiene voz y Eric llega a fal', async () => {
    const a = falFalso()
    const { crearPuertos } = await import('../adaptadores')
    const P = crearPuertos({} as never, { baseUrl: 'https://plataforma.x', internalKey: 'k', falKey: 'k-fal' } as never, a.f)
    expect(await P.hablar!({ texto: 'Hola', voz: 'el_eric', velocidad: 1, motor: 'fal', limite_ms: 60_000 })).toMatchObject({ ok: true })
    expect(a.pedidos[0].url).toBe(`${URL_DE_FAL}/${FAL_ENDPOINT.elevenlabs}`)
  })
  it('la ruta lee FAL_KEY del entorno', () => {
    expect(readFileSync(join(__dirname, '..', 'ruta.ts'), 'utf8')).toMatch(/falKey: process\.env\.FAL_KEY,/)
  })
})
