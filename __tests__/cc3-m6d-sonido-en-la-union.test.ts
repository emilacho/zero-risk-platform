/**
 * 10-dic · M6d (CC3 · RESPUESTA de Lenovo 17:14Z, la (b)) · EL SONIDO EN LA UNIÓN: el kit sonoro del cliente (fabricado UNA vez y guardado) y los efectos de la hoja
 * ubicados en el video unido, en la `mezcla` que el unidor ya acepta (M6c). Si algo falla, la pieza sale con el sonido de hoy y un aviso.
 * Fixtures REALES: el `kit.lock.json` del kit que fabricó el servicio `voz` en producción hoy, y un zip escrito como lo escribe el servicio, con 2 de sus tomas.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { abrirZip, carpetaDelKit, kitDelCliente, leerLock, pedidoDelCliente, semillaDelCliente, SEMILLA_MAX, type LockDelKit } from '../src/lib/voz/kit'
import { AVISO_SIN_MUSICA, BASE_DE_LOS_EFECTOS_DB, mezclaDeLaPieza, mezclaDeLosEfectos, sonidoEncendido, type MezclaDelUnidor } from '../src/lib/oficina/video/mezcla'
import { unirClips } from '../src/lib/oficina/video/motor-planos'
import { avisoDelSonido } from '../src/lib/oficina/orquestador-video'
import { crearPuertos } from '../src/lib/oficina/adaptadores'

const FIX = path.join(__dirname, 'fixtures')
const LOCK_REAL = JSON.parse(fs.readFileSync(path.join(FIX, 'kit-launch-0.lock.json'), 'utf8'))
const ZIP_COMPLETO = fs.readFileSync(path.join(FIX, 'kit-mini-completo.zip'))
const ZIP_SIN_TOMAS = fs.readFileSync(path.join(FIX, 'kit-mini-2-tomas.zip'))
const L = leerLock(LOCK_REAL)
const ALM = 'https://almacen.test/storage/v1/object/public/oficina'
const url = (a: string) => `${ALM}/${a}`

describe('M6d · el kit sonoro (src/lib/voz/kit.ts)', () => {
  it('🔴 abre el zip que escribe el servicio (desinflado, orden y fecha fijos): las tomas reales salen intactas', () => {
    const z = abrirZip(ZIP_COMPLETO)
    expect([...z.keys()]).toEqual(['hit_1.wav', 'kit.lock.json', 'pop_1.wav'])
    expect(z.get('hit_1.wav')!.length).toBe(81344)
    expect(z.get('pop_1.wav')!.length).toBe(52016)
    expect(z.get('hit_1.wav')!.toString('ascii', 0, 4)).toBe('RIFF')
    expect(Object.keys(JSON.parse(z.get('kit.lock.json')!.toString('utf8')).roles)).toEqual(['hit', 'pop'])
  })
  it('🔴 un zip cortado o con otra cosa no se abre (lanza: quien lo usa devuelve el error en palabras)', () => {
    expect(() => abrirZip(ZIP_COMPLETO.subarray(0, ZIP_COMPLETO.length - 30))).toThrow()
    expect(() => abrirZip(Buffer.from('no es un zip, es texto cualquiera de prueba'))).toThrow(/directorio central/)
    const roto = Buffer.from(ZIP_COMPLETO)
    const i = roto.lastIndexOf(Buffer.from('hit_1.wav')) // el del directorio central (el que manda)
    roto.write('../_1.wav', i, 'utf8')
    expect(() => abrirZip(roto)).toThrow(/nombre no permitido/)
  })
  it('🔴 lee del lock REAL lo que la mezcla necesita: adelanto, volumen, distancia mínima y tomas · los 21 papeles con el logo', () => {
    expect(Object.keys(L).sort()).toEqual(['bell', 'click', 'click.confirm', 'drop', 'hit', 'key', 'key.return', 'key.space', 'land', 'land.light', 'logo', 'pop', 'riser', 'snap', 'swell', 'text', 'tick', 'tick.crisp', 'tock', 'whoosh.long', 'whoosh.short'])
    expect(L['whoosh.short']).toEqual({ offset_ms: 37, level_db: -5.5, min_gap_ms: 0, tomas: ['whoosh-short_1.wav', 'whoosh-short_2.wav', 'whoosh-short_3.wav'] })
    expect(L.tock).toMatchObject({ offset_ms: -40, level_db: -1.5, min_gap_ms: 100 })
    expect(L.logo).toEqual({ offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['logo_1.wav'] })
  })
  it('🔴 el lock sin papeles, o sin ninguno con tomas, no sirve · un papel apagado (null) o con una toma de nombre raro no entra', () => {
    expect(() => leerLock({})).toThrow(/no trae papeles/)
    expect(() => leerLock({ roles: { suck: null } })).toThrow(/ningún papel con tomas/)
    expect(leerLock({ roles: { suck: null, hit: { takes: [{ file: '../x.wav' }, { file: 'hit_1.wav' }] } } })).toEqual({ hit: { offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['hit_1.wav'] } })
  })
  it('🔴 cada cliente su semilla (fija por id, 1..1.000.000, nunca la 0 de fábrica) y su carpeta en el almacén', () => {
    const a = semillaDelCliente('cliente-a'), b = semillaDelCliente('cliente-b')
    expect(semillaDelCliente('cliente-a')).toBe(a)
    expect(a).not.toBe(b)
    for (const s of [a, b]) { expect(s).toBeGreaterThanOrEqual(1); expect(s).toBeLessThanOrEqual(SEMILLA_MAX) }
    expect(pedidoDelCliente('cliente-a')).toEqual({ estilo: 'launch', semilla: a, logo: 'logo_sting/soft_bloom' })
    expect(carpetaDelKit('c1', { estilo: 'launch', semilla: 7, logo: 'logo_sting/soft_bloom' })).toBe('oficina/c1/kit-sonoro/launch-7-logo_sting_soft_bloom')
  })
})

type Guardado = { carpeta: string; nombres: string[] }
function dependencias(o: { guardado?: boolean; zip?: Buffer; kitStatus?: number; servicio?: boolean; yaExiste?: string[] } = {}) {
  const llamadas: string[] = []
  const guardados: Guardado[] = []
  const cuerpos: unknown[] = []
  const f = vi.fn(async (u: string, init?: RequestInit) => {
    llamadas.push(`${init?.method ?? 'GET'} ${u}`)
    if (u.endsWith('/kit.lock.json')) return o.guardado ? new Response(JSON.stringify(LOCK_REAL), { status: 200 }) : new Response('{"error":"not found"}', { status: 400 })
    if (u.endsWith('/kit')) { cuerpos.push(JSON.parse(String(init?.body))); return o.kitStatus ? new Response('{"error":"motor caído"}', { status: o.kitStatus }) : new Response(new Uint8Array(o.zip ?? ZIP_COMPLETO), { status: 200, headers: { 'content-type': 'application/zip' } }) }
    return new Response('', { status: 404 })
  }) as unknown as typeof fetch
  const d = {
    servicio: o.servicio === false ? null : { url: 'https://voz.test', llave: 'k' },
    urlPublica: (ruta: string) => `${ALM}/${ruta}`,
    guardar: async (carpeta: string, archivos: Array<{ nombre: string }>) => {
      guardados.push({ carpeta, nombres: archivos.map((a) => a.nombre) })
      return archivos.some((a) => o.yaExiste?.includes(a.nombre)) ? { ok: false as const, error: 'The resource already exists' } : { ok: true as const, urls: {} }
    },
    f,
  }
  return { d, llamadas, guardados, cuerpos }
}

describe('M6d · el kit del cliente: el guardado, o se fabrica UNA vez', () => {
  const carpeta = carpetaDelKit('cli1', pedidoDelCliente('cli1'))
  it('🔴 si su lock ya está en el almacén, se usa ese: NO se llama al servicio y cada toma apunta a su carpeta', async () => {
    const x = dependencias({ guardado: true })
    const k = await kitDelCliente('cli1', x.d)
    expect(k).toMatchObject({ ok: true, nuevo: false, carpeta })
    expect(x.llamadas).toEqual([`GET ${ALM}/${carpeta}/kit.lock.json`])
    if (!k.ok) throw new Error('debía estar')
    expect(k.urls['hit_3.wav']).toBe(`${ALM}/${carpeta}/hit_3.wav`)
    expect(Object.keys(k.urls)).toHaveLength(73)
  })
  it('🔴 si no está, lo pide con la semilla del cliente, guarda cada toma de a una y el lock AL FINAL (lock guardado = kit completo)', async () => {
    const x = dependencias()
    const k = await kitDelCliente('cli1', x.d)
    expect(k).toMatchObject({ ok: true, nuevo: true, carpeta })
    expect(x.cuerpos).toEqual([pedidoDelCliente('cli1')])
    expect(x.guardados).toEqual([{ carpeta, nombres: ['hit_1.wav'] }, { carpeta, nombres: ['pop_1.wav'] }, { carpeta, nombres: ['kit.lock.json'] }])
    if (!k.ok) throw new Error('debía estar')
    expect(k.urls).toEqual({ 'hit_1.wav': `${ALM}/${carpeta}/hit_1.wav`, 'pop_1.wav': `${ALM}/${carpeta}/pop_1.wav` })
  })
  it('🔴 una toma que ya existe (de un intento cortado) no corta: se siguen guardando las demás y el lock', async () => {
    const x = dependencias({ yaExiste: ['hit_1.wav'] })
    expect(await kitDelCliente('cli1', x.d)).toMatchObject({ ok: true, nuevo: true })
    expect(x.guardados.map((g) => g.nombres[0])).toEqual(['hit_1.wav', 'pop_1.wav', 'kit.lock.json'])
  })
  it('🔴 un kit cuyo lock nombra tomas que no trae: error y NO se guarda el lock (la próxima vez se vuelve a fabricar)', async () => {
    const x = dependencias({ zip: ZIP_SIN_TOMAS })
    const k = await kitDelCliente('cli1', x.d)
    expect(k).toMatchObject({ ok: false })
    expect(!k.ok && k.error).toMatch(/no trae 71 toma\(s\)/)
    expect(x.guardados).toEqual([])
  })
  it('🔴 sin servicio y sin kit guardado, o con el servicio fallando: error en palabras, nada guardado', async () => {
    const sin = dependencias({ servicio: false })
    expect(await kitDelCliente('cli1', sin.d)).toEqual({ ok: false, error: expect.stringMatching(/VOZ_URL \+ VOZ_KEY/) })
    const cae = dependencias({ kitStatus: 503 })
    expect(await kitDelCliente('cli1', cae.d)).toEqual({ ok: false, error: 'servicio de voz 503 al pedir el kit: motor caído' })
    expect(cae.guardados).toEqual([])
  })
})

const efecto = (papel: string, en_s: number) => ({ papel, en_s }) as never

describe('M6d · los efectos en el video unido (src/lib/oficina/video/mezcla.ts)', () => {
  it('🔴 cada efecto cae en: inicio de su plano + su segundo + el adelanto del kit · toma rotando por plano · volumen base + el del papel', () => {
    const r = mezclaDeLosEfectos(
      [{ n: 1, sonido: [efecto('whoosh.short', 0.2)] }, { n: 2, sonido: [efecto('pop', 1), efecto('hit', 2)] }],
      [{ n: 1, cortar_a_s: 3 }, { n: 2, cortar_a_s: 4 }], L, url)
    expect(r.avisos).toEqual([])
    expect(r.mezcla).toEqual({ voz: [], musica: null, efectos: [
      { url: url('whoosh-short_1.wav'), en_s: 0.237, volumen_db: BASE_DE_LOS_EFECTOS_DB - 5.5 },
      { url: url('pop_2.wav'), en_s: 4.004, volumen_db: BASE_DE_LOS_EFECTOS_DB - 8 },
      { url: url('hit_3.wav'), en_s: 5, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 },
    ] })
  })
  it('🔴 el orden es el de la UNIÓN (rearmado): el plano 2 primero empieza en 0', () => {
    const r = mezclaDeLosEfectos([{ n: 1, sonido: [efecto('hit', 0)] }, { n: 2, sonido: [efecto('hit', 0)] }], [{ n: 2, cortar_a_s: 4 }, { n: 1, cortar_a_s: 3 }], L, url)
    expect(r.mezcla.efectos.map((e) => e.en_s)).toEqual([0, 4])
  })
  it('🔴 un adelanto negativo no cae antes del 0, y nada cae al final del video', () => {
    const r = mezclaDeLosEfectos([{ n: 1, sonido: [efecto('tock', 0)] }, { n: 2, sonido: [efecto('swell', 3)] }], [{ n: 1, cortar_a_s: 3 }, { n: 2, cortar_a_s: 3 }], L, url)
    expect(r.mezcla.efectos.map((e) => e.en_s)).toEqual([0, 5.95])
  })
  it('🔴 no entra, con aviso: el plano que no está en la unión, el papel que el kit no trae, el que cae después del corte, y el que se encima', () => {
    const sinBell: LockDelKit = Object.fromEntries(Object.entries(L).filter(([k]) => k !== 'bell'))
    const r = mezclaDeLosEfectos([
      { n: 1, sonido: [efecto('bell', 0.5), efecto('tick', 3)] },
      { n: 2, sonido: [efecto('tick', 0), efecto('pop', 5)] },
      { n: 3, sonido: [efecto('hit', 1)] },
    ], [{ n: 1, cortar_a_s: 3 }, { n: 2, cortar_a_s: 4 }], sinBell, url)
    expect(r.mezcla.efectos.map((e) => e.url)).toEqual([url('tick_2.wav')]) // 2.º efecto del plano 1 → 2.ª toma
    expect(r.avisos).toEqual([
      'plano 1: el kit del cliente no trae «bell»; el efecto no se usa',
      'plano 2: «pop» cae en 5 s y el plano se corta en 4 s; no se usa',
      'plano 3: no está en el video unido; sus efectos no se usan',
      'plano 2: «tick» se encima con «tick» del plano 1; no se usa',
    ])
  })
  it('🔴 la distancia mínima es la del papel: a 100 ms dos «tock» (pide 100) sí entran; a 90 ms, no', () => {
    const dos = (b: number) => mezclaDeLosEfectos([{ n: 1, sonido: [efecto('tock', 1), efecto('tock', b)] }], [{ n: 1, cortar_a_s: 3 }], L, url).mezcla.efectos.length
    expect(dos(1.1)).toBe(2)
    expect(dos(1.09)).toBe(1)
  })
  it('🔴 solo `limites.video.sonido === true` enciende los efectos', () => {
    expect(sonidoEncendido({ limites: { video: { sonido: true } } } as never)).toBe(true)
    for (const v of [{}, { sonido: 'true' }, { sonido: 1 }, { sonido: false }]) expect(sonidoEncendido({ limites: { video: v } } as never)).toBe(false)
    expect(sonidoEncendido({ limites: {} } as never)).toBe(false)
    expect(sonidoEncendido(null)).toBe(false)
  })
})

describe('M6d · la mezcla de una pieza: el kit solo si hace falta, y nunca se pierde el sonido de hoy', () => {
  const planos = [{ n: 1, sonido: [efecto('hit', 0.5)] }]
  const clips = [{ n: 1, cortar_a_s: 3 }]
  const kitOk = () => Promise.resolve({ ok: true as const, lock: L, urls: Object.fromEntries(Object.values(L).flatMap((p) => p.tomas).map((t) => [t, url(t)])) })
  it('🔴 apagada, o sin efectos en la hoja: ni se pide el kit', async () => {
    const kit = vi.fn(kitOk)
    expect(await mezclaDeLaPieza({ encendido: false, musicaPropia: false, planos, clips, kit })).toEqual({ avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos: [{ n: 1 }, { n: 2, sonido: [] }], clips, kit })).toEqual({ avisos: [] })
    expect(kit).not.toHaveBeenCalled()
  })
  it('🔴 encendida con efectos: la mezcla, sin aviso', async () => {
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips, kit: kitOk })
    expect(r).toEqual({ mezcla: { voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 0.5, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }] }, avisos: [] })
  })
  it('🔴 sin kit (no conectado, falla o lanza): sin mezcla y con aviso «sale con el sonido de los clips»', async () => {
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: el kit sonoro no está conectado', avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips, kit: async () => ({ ok: false, error: 'servicio caído' }) })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay kit sonoro (servicio caído)', avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips, kit: async () => { throw new Error('boom') } })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay kit sonoro (boom)', avisos: [] })
  })
  it('🔴 ningún efecto entra: sin mezcla, con aviso y los motivos', async () => {
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos: [{ n: 9, sonido: [efecto('hit', 0)] }], clips, kit: kitOk })
    expect(r).toEqual({ aviso: 'el video sale con el sonido de los clips: ningún efecto de la hoja entró en la mezcla', avisos: ['plano 9: no está en el video unido; sus efectos no se usan'] })
  })
  it('🔴 música propia encendida sin biblioteca: lo avisa SIEMPRE (también apagada o sin efectos), para que no salga un reel sin música en silencio', async () => {
    expect(await mezclaDeLaPieza({ encendido: false, musicaPropia: true, planos, clips })).toEqual({ aviso: AVISO_SIN_MUSICA, avisos: [] })
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: true, planos, clips, kit: kitOk })
    expect(r.aviso).toBe(AVISO_SIN_MUSICA)
    expect(r.mezcla?.efectos).toHaveLength(1)
  })
})

describe('M6d · unir con la mezcla, y sin ella si falla', () => {
  const clips = [{ video_url: `${ALM}/c1.mp4`, cortar_a_s: 3 }]
  const mezcla: MezclaDelUnidor = { voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 0.5, volumen_db: -15 }] }
  const puertos = (falla: (p: { mezcla?: unknown }) => boolean) => {
    const pedidos: Array<{ mezcla?: unknown }> = []
    const P = {
      video: { async unir(p: { mezcla?: unknown }) { pedidos.push(p); return falla(p) ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: Buffer.from('mp4') } } },
      async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALM}/unido.mp4` } } },
    }
    return { P: P as never, pedidos }
  }
  it('🔴 con mezcla: UNA unión que la lleva, sin aviso', async () => {
    const x = puertos(() => false)
    expect(await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', mezcla)).toEqual({ ok: true, video_url: `${ALM}/unido.mp4` })
    expect(x.pedidos.map((p) => p.mezcla)).toEqual([mezcla])
  })
  it('🔴 la unión CON mezcla falla: se une otra vez SIN ella y vuelve el aviso', async () => {
    const x = puertos((p) => !!p.mezcla)
    expect(await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', mezcla)).toEqual({ ok: true, video_url: `${ALM}/unido.mp4`, aviso_de_sonido: 'el video sale con el sonido de los clips, sin los efectos: la mezcla falló (ffmpeg 1)' })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([true, false])
  })
  it('🔴 sin mezcla, o vacía: una sola unión como la de hoy (sin el campo); si esa falla, falla como hoy', async () => {
    const x = puertos(() => false)
    await unirClips(x.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1, 'video-unido', { voz: [], musica: null, efectos: [] })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
    const y = puertos(() => true)
    expect(await unirClips(y.P, { id: 'e', client_id: 'c' }, clips, '9:16', '720p', 1)).toEqual({ ok: false, error: 'no se pudieron unir los clips: ffmpeg 1' })
    expect(y.pedidos).toHaveLength(1)
  })
  it('🔴 el aviso del unido: el fallo al unir manda sobre el de la mezcla, y suma cuántos efectos no entraron', () => {
    expect(avisoDelSonido({ avisos: [] })).toBeNull()
    expect(avisoDelSonido({ aviso: 'a', avisos: [] }, 'b')).toBe('b')
    expect(avisoDelSonido({ aviso: 'a', avisos: ['x', 'y', 'z', 'w'] })).toBe('a · 4 efecto(s) de la hoja no entraron: x · y · z · w')
    expect(avisoDelSonido({ avisos: ['x'] })).toBe('1 efecto(s) de la hoja no entraron: x')
  })
})

describe('M6d · el adaptador: la mezcla viaja al unidor solo si trae algo', () => {
  const armar = () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: string, init?: RequestInit) => { cuerpos.push(JSON.parse(String(init?.body))); return new Response(new Uint8Array(Buffer.from("mp4")), { status: 200, headers: { "content-type": "video/mp4" } }) }) as unknown as typeof fetch
    const P = crearPuertos({} as never, { baseUrl: 'https://x.test', internalKey: 'k', runnerUrl: 'https://runner.test' }, f)
    return { P, cuerpos }
  }
  it('🔴 con efectos va `mezcla`; vacía o sin ella, el cuerpo de siempre', async () => {
    const x = armar()
    const clips = [{ url: `${ALM}/c1.mp4`, segundos: 3 }]
    const m: MezclaDelUnidor = { voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 0.5, volumen_db: -15 }] }
    await x.P.video!.unir!({ clips, relacion: '9:16', resolucion: '720p', mezcla: m })
    await x.P.video!.unir!({ clips, relacion: '9:16', resolucion: '720p', mezcla: { voz: [], musica: null, efectos: [] } })
    await x.P.video!.unir!({ clips, relacion: '9:16', resolucion: '720p' })
    expect(x.cuerpos).toEqual([{ clips, relacion: '9:16', corto: 720, mezcla: m }, { clips, relacion: '9:16', corto: 720 }, { clips, relacion: '9:16', corto: 720 }])
  })
  it('🔴 sin bucket de la oficina no hay kit (no escribe en otro lado)', async () => {
    const x = armar()
    expect(await x.P.video!.kitSonoro!('cli1')).toEqual({ ok: false, error: 'OFICINA_BUCKET no configurado: el kit sonoro no tiene dónde guardarse' })
  })
})

describe('M6d · el orquestador: el paso final de unir lleva la mezcla y deja el aviso (camino real, puertos falsos)', async () => {
  const { sondearPlanos } = await import('../src/lib/oficina/orquestador-video')
  const { VIDEO_MESA } = await import('../src/lib/oficina/plantillas/video-mesa')
  // lo mínimo del arnés de S2-4 (sin importarlo: trae consigo las pruebas de la mesa T8)
  const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
  const enviados3 = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_estimado_usd: 1, segundos: 4, cortar_a_s: 4 }))
  const hecho = (n: number) => ({ ok: true, terminal: true, status: 'completed', video_url: `${ALMACEN}/videos/req-${n}.mp4`, url_proveedor: null, costo_usd: 1.06, expires_at: null, copia: 'bucket', aviso: null })
  const brazo = (o: { estados: (id: string) => unknown }) => ({ v: { async estado(id: string) { return o.estados(id) } } as { estado(id: string): Promise<unknown>; unir?: (p: { mezcla?: MezclaDelUnidor }) => Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string }> } })
  const video: Record<string, unknown> = { ...(VIDEO_MESA.limites.video as Record<string, unknown>), plano_por_plano: true }
  delete video.componer
  const conSonido = (on: boolean) => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...video, ...(on ? { sonido: true } : {}) } } })
  const urls = Object.fromEntries(Object.values(L).flatMap((p) => p.tomas).map((t) => [t, url(t)]))
  async function correr(o: { sonido: boolean; kit?: 'ok' | 'falla'; mezclaFalla?: boolean; componer?: boolean }) {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const pedidos: Array<{ mezcla?: MezclaDelUnidor }> = []
    const kits: string[] = []
    const v = b.v as typeof b.v & { kitSonoro?: unknown }
    v.unir = async (p) => { pedidos.push(p); return o.mezclaFalla && p.mezcla ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: Buffer.from('mp4') } }
    if (o.kit) v.kitSonoro = async (c: string) => { kits.push(c); return o.kit === 'ok' ? { ok: true as const, lock: L, urls, carpeta: 'k', nuevo: false } : { ok: false as const, error: 'servicio caído' } }
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', familia: 'video_mesa', estado_del_motor: { gasto_usd: 0, artefactos: { guion: { version: 1, datos: { planos: [{ n: 1, desde: 0, hasta: 4, sonido: [{ papel: 'hit', en_s: 1 }] }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12, sonido: [{ papel: 'pop', en_s: 0.5 }] }] } } } } }
    const P = { video: v, ahora: () => new Date('2026-11-18T03:00:00Z'), almacen: { async leerPlantilla() { const pl = conSonido(o.sonido); return { plantilla: o.componer ? { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), componer: true } } } : pl } } }, async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALMACEN}/x.mp4` } } } }
    const r = await sondearPlanos(P as never, enc as never, enviados3, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    return { r: r as { ok: boolean; aviso?: string | null; video_url?: string }, pedidos, kits }
  }
  it('🔴 encendido: pide el kit del cliente y la unión lleva los efectos en su segundo del video (plano 3 empieza en 8 s)', async () => {
    const x = await correr({ sonido: true, kit: 'ok' })
    expect(x.kits).toEqual(['cli1'])
    expect(x.r).toMatchObject({ ok: true, aviso: null, video_url: `${ALMACEN}/x.mp4` })
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].mezcla).toEqual({ voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 1, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }, { url: url('pop_3.wav'), en_s: 8.504, volumen_db: BASE_DE_LOS_EFECTOS_DB - 8 }] })
  })
  it('🔴 apagado: ni kit ni mezcla, la unión de siempre y sin aviso', async () => {
    const x = await correr({ sonido: false, kit: 'ok' })
    expect(x.kits).toEqual([])
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
    expect(x.r).toMatchObject({ ok: true, aviso: null })
  })
  it('🔴 sin kit: la unión de siempre y el aviso en el video', async () => {
    const x = await correr({ sonido: true, kit: 'falla' })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([false])
    expect(x.r).toMatchObject({ ok: true, aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay kit sonoro (servicio caído)' })
  })
  it('🔴 la unión con mezcla falla: se une sin ella, el video sale y el aviso lo dice', async () => {
    const x = await correr({ sonido: true, kit: 'ok', mezclaFalla: true })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([true, false])
    expect(x.r).toMatchObject({ ok: true, video_url: `${ALMACEN}/x.mp4`, aviso: 'el video sale con el sonido de los clips, sin los efectos: la mezcla falló (ffmpeg 1)' })
  })
  it('🔴 sin kit y sin servicio de render: el video sale con LOS DOS avisos (el del sonido no se pierde)', async () => {
    const x = await correr({ sonido: true, kit: 'falla', componer: true })
    expect(x.r).toMatchObject({ ok: true, aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay kit sonoro (servicio caído) · el video sale sin textos ni cierre de marca: el servicio de render no está configurado' })
  })
})
