/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · tramo 2b: la voz aprobada del cliente, el cliente del servicio de voz y el paso `locucion`.
 * El paso NUNCA frena la pieza: lo que falte la deja sin locución con una ficha de sugerencia. Todo o nada. En seco no llama al servicio.
 * Nada de esto está en una plantilla todavía (la mezcla en la unión llega en otra entrega). US$ 0: servicio y base falsos.
 */
import { describe, expect, it } from 'vitest'
import { duracionDelWav, hablar, servicioDeVoz } from '../../voz/cliente'
import { cabeEnSuPlano, pasoDeLocucion, tramosDeLocucion, type PerfilDeVoz } from '../video/locucion'
import { aPerfilDeVoz, leerPerfilDeVoz } from '../video/perfil-de-voz'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS } from '../plantilla'
import type { Db } from '../almacen-supabase'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

/** un wav PCM16 mono de `s` segundos a 24 kHz, como el que arma el servicio */
function wav(s: number, frecuencia = 24000, canales = 1): Buffer {
  const datos = Buffer.alloc(Math.round(s * frecuencia) * 2 * canales)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0, 'ascii'); h.writeUInt32LE(36 + datos.length, 4); h.write('WAVE', 8, 'ascii'); h.write('fmt ', 12, 'ascii')
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(canales, 22); h.writeUInt32LE(frecuencia, 24); h.writeUInt32LE(frecuencia * 2 * canales, 28); h.writeUInt16LE(2 * canales, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36, 'ascii'); h.writeUInt32LE(datos.length, 40)
  return Buffer.concat([h, datos])
}

describe('el cliente del servicio de voz', () => {
  it('sin dirección y llave enteras no hay servicio', () => {
    expect(servicioDeVoz({})).toBeNull()
    expect(servicioDeVoz({ VOZ_URL: 'https://voz.x' })).toBeNull()
    expect(servicioDeVoz({ VOZ_KEY: 'k' })).toBeNull()
    expect(servicioDeVoz({ VOZ_URL: 'voz.x', VOZ_KEY: 'k' })).toBeNull()
    expect(servicioDeVoz({ VOZ_URL: ' https://voz.x/ ', VOZ_KEY: ' k ' })).toEqual({ url: 'https://voz.x', llave: 'k' })
  })
  it('la duración sale del wav mismo (bytes de datos ÷ bytes por segundo)', () => {
    expect(duracionDelWav(wav(1.5))).toBe(1.5)
    expect(duracionDelWav(wav(2, 16000))).toBe(2)
    // estéreo: los bytes por segundo de la cabecera mandan, no la frecuencia sola
    expect(duracionDelWav(wav(1.5, 24000, 2))).toBe(1.5)
    expect(duracionDelWav(Buffer.from('no es un wav, es una página de error de algún lado'))).toBeNull()
    expect(duracionDelWav(Buffer.alloc(10))).toBeNull()
  })
  it('v4 de CC5 · un «data» que declara más de lo que llegó (wav cortado o de flujo, 0xFFFFFFFF) cuenta solo lo que llegó', () => {
    const cortado = wav(2).subarray(0, 44 + 24000 * 2) // la cabecera dice 2 s; llegó 1 s
    expect(duracionDelWav(cortado)).toBe(1)
    const deFlujo = wav(1)
    deFlujo.writeUInt32LE(0xffffffff, 40)
    expect(duracionDelWav(deFlujo)).toBe(1)
  })
  it('v9 de CC5 · sin «RIFF» al principio no es un wav, aunque diga «WAVE» en su lugar', () => {
    for (const cabeza of ['RIFX', 'RIFF'.toLowerCase(), 'xxxx']) {
      const w = wav(1)
      w.write(cabeza, 0, 'ascii')
      expect(duracionDelWav(w), cabeza).toBeNull()
    }
  })
  it('pide /hablar con la llave en x-voz-key y el cuerpo exacto; devuelve el wav y su duración', async () => {
    let visto: { url: string; init: RequestInit } | null = null
    const f = (async (url: string, init: RequestInit) => { visto = { url, init }; return new Response(new Uint8Array(wav(2.25)), { status: 200, headers: { 'content-type': 'audio/wav' } }) }) as unknown as typeof fetch
    const r = await hablar({ url: 'https://voz.x', llave: 'secreta' }, { texto: 'Hola', voz: 'em_alex', velocidad: 1.1 }, f)
    expect(r).toMatchObject({ ok: true, duracion_s: 2.25 })
    expect(visto!.url).toBe('https://voz.x/hablar')
    expect(visto!.init.method).toBe('POST')
    expect((visto!.init.headers as Record<string, string>)['x-voz-key']).toBe('secreta')
    expect(JSON.parse(String(visto!.init.body))).toEqual({ texto: 'Hola', voz: 'em_alex', velocidad: 1.1 })
  })
  it('un 200 que no es un wav con audio es un error; 4xx no se reintenta, 5xx y la red sí; nunca lanza', async () => {
    const con = (r: () => Promise<Response>) => (async () => r()) as unknown as typeof fetch
    const s = { url: 'https://voz.x', llave: 'k' }
    const p = { texto: 'Hola', voz: 'em_alex', velocidad: 1 }
    expect(await hablar(s, p, con(async () => new Response('<html>', { status: 200 })))).toMatchObject({ ok: false, reintentar: false, error: 'el servicio de voz no devolvió un wav con audio' })
    expect(await hablar(s, p, con(async () => new Response(new Uint8Array(wav(0)), { status: 200 })))).toMatchObject({ ok: false, reintentar: false })
    expect(await hablar(s, p, con(async () => new Response(JSON.stringify({ error: 'voz desconocida' }), { status: 400 })))).toEqual({ ok: false, error: 'servicio de voz 400: voz desconocida', reintentar: false })
    expect(await hablar(s, p, con(async () => new Response('x', { status: 401 })))).toMatchObject({ ok: false, reintentar: false })
    expect(await hablar(s, p, con(async () => new Response('x', { status: 503 })))).toMatchObject({ ok: false, reintentar: true })
    expect(await hablar(s, p, con(async () => new Response('x', { status: 429 })))).toMatchObject({ ok: false, reintentar: true })
    expect(await hablar(s, p, con(async () => { throw new Error('ECONNREFUSED') }))).toMatchObject({ ok: false, reintentar: true, error: 'servicio de voz sin respuesta: ECONNREFUSED' })
  })
})

const FILA = { motor: 'kokoro', voz: 'ef_dora', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-11-29T15:00:00Z' }

describe('la voz aprobada del cliente', () => {
  it('una fila buena es el perfil', () => {
    expect(aPerfilDeVoz(FILA)).toEqual({ motor: 'kokoro', voz: 'ef_dora', velocidad: 1, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-11-29T15:00:00Z' })
    expect(aPerfilDeVoz({ ...FILA, velocidad: '0.7' })).toMatchObject({ velocidad: 0.7 })
    expect(aPerfilDeVoz({ ...FILA, velocidad: 1.3 })).toMatchObject({ velocidad: 1.3 })
  })
  it('una fila rara no se adivina: vuelve el motivo', () => {
    const casos: Array<[Record<string, unknown>, RegExp]> = [
      [{ ...FILA, motor: 'elevenlabs' }, /motor de voz desconocido/],
      [{ ...FILA, voz: 'Dora' }, /no es un nombre de voz válido/],
      [{ ...FILA, voz: null }, /no es un nombre de voz válido/],
      [{ ...FILA, velocidad: 1.31 }, /va de 0.7 a 1.3/],
      [{ ...FILA, velocidad: 0.69 }, /va de 0.7 a 1.3/],
      [{ ...FILA, velocidad: 'rápido' }, /va de 0.7 a 1.3/],
      [{ ...FILA, aprobado_por: '  ' }, /quién lo aprobó/],
      [{ ...FILA, aprobado_en: null }, /quién lo aprobó/],
    ]
    for (const [f, re] of casos) expect((aPerfilDeVoz(f) as { error: string }).error, JSON.stringify(f)).toMatch(re)
  })
  /** una base falsa que anota los filtros y responde lo que se le da */
  const base = (resp: { data?: unknown; error?: { message: string } | null }) => {
    const filtros: Array<[string, unknown]> = []
    let tabla = '', limite = 0
    const q = { select: () => q, eq: (c: string, v: unknown) => { filtros.push([c, v]); return q }, limit: (n: number) => { limite = n; return Promise.resolve({ data: resp.data ?? null, error: resp.error ?? null }) } }
    const db = { from: (t: string) => { tabla = t; return q } } as unknown as Db
    return { db, visto: () => ({ tabla, filtros, limite }) }
  }
  it('lee solo la fila activa del cliente, de su tabla (no del cerebro)', async () => {
    const b = base({ data: [FILA] })
    expect(await leerPerfilDeVoz(b.db, 'c1')).toMatchObject({ voz: 'ef_dora' })
    expect(b.visto()).toEqual({ tabla: 'oficina_perfiles_de_voz', filtros: [['client_id', 'c1'], ['activo', true]], limite: 2 })
  })
  it('sin fila → null; dos activas → error; error de la base → error en palabras', async () => {
    expect(await leerPerfilDeVoz(base({ data: [] }).db, 'c1')).toBeNull()
    expect(await leerPerfilDeVoz(base({ data: [FILA, FILA] }).db, 'c1')).toEqual({ error: 'el cliente tiene más de una voz activa' })
    expect(await leerPerfilDeVoz(base({ error: { message: 'relation does not exist' } }).db, 'c1')).toEqual({ error: 'relation does not exist' })
  })
})

describe('los tramos', () => {
  it('solo los planos con locución, en orden, con sus tiempos', () => {
    expect(tramosDeLocucion([{ n: 1, desde: 0, hasta: 3, locucion: 'Hola.' }, { n: 2, desde: 3, hasta: 6 }, { n: 3, desde: 6, hasta: 9, locucion: '  ' }, { n: 4, desde: 9, hasta: 12, locucion: ' Ven. ' }]))
      .toEqual([{ plano: 1, desde: 0, hasta: 3, texto: 'Hola.' }, { plano: 4, desde: 9, hasta: 12, texto: 'Ven.' }])
  })
  it('cabe con la holgura de una respiración (0,3 s), no más', () => {
    expect(cabeEnSuPlano({ desde: 0, hasta: 3 }, 3.3)).toBe(true)
    expect(cabeEnSuPlano({ desde: 0, hasta: 3 }, 3.31)).toBe(false)
  })
})

const PERFIL: PerfilDeVoz = { motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez', aprobado_en: '2026-11-29T15:00:00Z' }
const PLANOS = [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl', locucion: 'En Olón, frente al mar.' }, { n: 2, desde: 4, hasta: 8, se_ve: 'la terraza' }, { n: 3, desde: 8, hasta: 10, se_ve: 'el logo', locucion: 'Ven a conocernos.' }]

function encargo(o: { dry_run?: boolean; planos?: unknown[] } = {}): Encargo {
  return { id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false, estado_del_motor: { pasos_ejecutados: 7, artefactos: { guion: { datos: { planos: o.planos ?? PLANOS } } } } } as unknown as Encargo
}
function puertos(o: { perfil?: PerfilDeVoz | null | { error: string }; sinPerfil?: boolean; sinVoz?: boolean; duraciones?: number[]; fallaEn?: number; guardar?: 'ok' | 'falla' | 'sin_url' } = {}) {
  const pedidos: Array<{ texto: string; voz: string; velocidad: number }> = []
  const guardados: Array<{ ruta: string; nombres: string[]; tipos: string[] }> = []
  const P = {
    ...(o.sinPerfil ? {} : { perfilDeVoz: async () => (o.perfil === undefined ? PERFIL : o.perfil) }),
    ...(o.sinVoz ? {} : {
      hablar: async (p: { texto: string; voz: string; velocidad: number }) => {
        pedidos.push(p)
        if (o.fallaEn === pedidos.length) return { ok: false as const, error: 'servicio de voz 503', reintentar: true }
        const d = o.duraciones?.[pedidos.length - 1] ?? 2
        return { ok: true as const, wav: wav(d), duracion_s: d }
      },
    }),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string; bytes: Buffer; tipo: string }>) {
      guardados.push({ ruta, nombres: archivos.map((a) => a.nombre), tipos: archivos.map((a) => a.tipo) })
      if (o.guardar === 'falla') return { ok: false as const, error: 'bucket caído' }
      const urls = Object.fromEntries(archivos.filter((_a, i) => !(o.guardar === 'sin_url' && i === 1)).map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`]))
      return { ok: true as const, urls }
    },
  } as unknown as Puertos
  return { P, pedidos, guardados }
}
const art = (s: Awaited<ReturnType<typeof pasoDeLocucion>>) => s.res.artefacto as Record<string, unknown>

describe('el paso de locución', () => {
  it('graba cada tramo con la voz aprobada, guarda los wav y devuelve sus direcciones · US$ 0 · sin fichas', async () => {
    const x = puertos()
    const s = await pasoDeLocucion(x.P, encargo())
    expect(s.res.costo_usd).toBe(0)
    // 01-dic · voz a pedido: además van el motor del perfil y lo que puede esperar cada tramo
    expect(x.pedidos).toEqual([{ texto: 'En Olón, frente al mar.', voz: 'ef_dora', velocidad: 0.95, motor: 'kokoro', limite_ms: expect.any(Number) }, { texto: 'Ven a conocernos.', voz: 'ef_dora', velocidad: 0.95, motor: 'kokoro', limite_ms: expect.any(Number) }])
    expect(x.guardados).toEqual([{ ruta: 'oficina/cli-1/enc-1/locucion-7', nombres: ['locucion-plano-1.wav', 'locucion-plano-3.wav'], tipos: ['audio/wav', 'audio/wav'] }])
    expect(art(s)).toEqual({
      hay_locucion: true, avisos: [],
      voz: { motor: 'kokoro', voz: 'ef_dora', velocidad: 0.95, aprobado_por: 'Emilio Pérez' },
      tramos: [
        { plano: 1, desde: 0, hasta: 4, texto: 'En Olón, frente al mar.', duracion_s: 2, cabe: true, url: 'https://almacen/oficina/cli-1/enc-1/locucion-7/locucion-plano-1.wav' },
        { plano: 3, desde: 8, hasta: 10, texto: 'Ven a conocernos.', duracion_s: 2, cabe: true, url: 'https://almacen/oficina/cli-1/enc-1/locucion-7/locucion-plano-3.wav' },
      ],
    })
    expect(s.res.fichas).toBeUndefined()
    expect(s.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: 'locucion' })
    expect(JSON.stringify(art(s))).not.toMatch(/"wav"/)
  })
  it('una voz más larga que su plano se avisa (ficha de sugerencia), no se recorta', async () => {
    const s = await pasoDeLocucion(puertos({ duraciones: [2, 2.6] }).P, encargo())
    expect(art(s).hay_locucion).toBe(true)
    expect((art(s).tramos as Array<{ cabe: boolean; duracion_s: number }>).map((t) => [t.cabe, t.duracion_s])).toEqual([[true, 2], [false, 2.6]])
    expect(art(s).avisos).toEqual(['plano 3: la voz dura 2.6 s y el plano 2.0 s'])
    expect(s.res.fichas).toHaveLength(1)
    expect(s.res.fichas![0]).toMatchObject({ gravedad: 'sugerencia', origen: 'chequeo', donde: 'locucion', que: 'la voz no cabe en su plano: plano 3: la voz dura 2.6 s y el plano 2.0 s' })
  })
  it('sin ningún plano con locución: no llama a nada y no deja ficha', async () => {
    const x = puertos()
    const s = await pasoDeLocucion(x.P, encargo({ planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'el bowl' }] }))
    expect(art(s)).toEqual({ hay_locucion: false, tramos: [], causa: 'ningún plano trae locución', avisos: [] })
    expect(x.pedidos).toEqual([])
    expect(s.res.fichas).toBeUndefined()
    const sinGuion = { ...encargo(), estado_del_motor: { pasos_ejecutados: 7, artefactos: {} } } as unknown as Encargo
    expect(art(await pasoDeLocucion(x.P, sinGuion))).toMatchObject({ hay_locucion: false, causa: 'ningún plano trae locución' })
    expect(x.pedidos).toEqual([])
  })
  it('en seco no llama al servicio ni guarda nada', async () => {
    const x = puertos()
    const s = await pasoDeLocucion(x.P, encargo({ dry_run: true }))
    expect(art(s)).toMatchObject({ hay_locucion: false, simulado: true })
    expect(x.pedidos).toEqual([])
    expect(x.guardados).toEqual([])
    expect(s.res.fichas).toBeUndefined()
  })
  it.each([
    ['sin la lectura del perfil', { sinPerfil: true }, 'la lectura de la voz del cliente no está conectada en este entorno'],
    ['sin voz aprobada', { perfil: null }, 'el cliente no tiene una voz aprobada'],
    ['perfil ilegible', { perfil: { error: 'el cliente tiene más de una voz activa' } }, 'no se pudo leer la voz del cliente: el cliente tiene más de una voz activa'],
    ['sin servicio de voz', { sinVoz: true }, 'el servicio de voz no está conectado en este entorno'],
    ['un tramo falla (todo o nada)', { fallaEn: 2 }, 'el plano 3 no se pudo grabar (servicio de voz 503)'],
    ['el almacén falla', { guardar: 'falla' as const }, 'no se pudieron guardar los audios: bucket caído'],
    ['el almacén no da una dirección', { guardar: 'sin_url' as const }, 'el almacén no devolvió la dirección del audio de el plano 3'],
  ])('%s: la pieza sigue SIN locución, con una ficha de sugerencia que lo dice', async (_n, o, causa) => {
    const s = await pasoDeLocucion(puertos(o).P, encargo())
    expect(art(s)).toEqual({ hay_locucion: false, tramos: [], causa, avisos: [] })
    expect(s.res.costo_usd).toBe(0)
    expect(s.res.fichas).toHaveLength(1)
    expect(s.res.fichas![0]).toMatchObject({ gravedad: 'sugerencia', origen: 'chequeo', donde: 'locucion', que: `la pieza sale sin locución: ${causa}` })
    expect(s).not.toHaveProperty('fallido')
  })
  it('sin voz aprobada no se elige una por el cliente: no se llama al servicio', async () => {
    const x = puertos({ perfil: null })
    await pasoDeLocucion(x.P, encargo())
    expect(x.pedidos).toEqual([])
  })
})

describe('registro', () => {
  it('«locucion» es una función de código registrada que PUEDE gastar (01-dic: voz de pago por uso) y el orquestador del video la ejecuta', async () => {
    expect(FUNCIONES_REGISTRADAS).toContain('locucion')
    expect(FUNCIONES_CON_GASTO as readonly string[]).toContain('locucion')
    const x = puertos()
    const s = await ejecutarCodigoV(x.P, encargo(), { limites: { tope_encargo_usd: 1 } } as unknown as Plantilla, { clave: 'locucion', tipo: 'codigo', quien: 'sala', funcion: 'locucion' } as unknown as Paso)
    expect((s.res.artefacto as Record<string, unknown>).hay_locucion).toBe(true)
    expect(x.pedidos).toHaveLength(2)
  })
})
