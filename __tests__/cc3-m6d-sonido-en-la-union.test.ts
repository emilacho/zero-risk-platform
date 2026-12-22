/**
 * 10-dic · M6d (CC3 · RESPUESTA de Lenovo 17:14Z, la (b)) · EL SONIDO EN LA UNIÓN: el kit sonoro del cliente (fabricado UNA vez y guardado) y los efectos de la hoja
 * ubicados en el video unido, en la `mezcla` que el unidor ya acepta (M6c). Si algo falla, la pieza sale con el sonido de hoy y un aviso.
 * Fixtures REALES: el `kit.lock.json` del kit que fabricó el servicio `voz` en producción hoy, y un zip escrito como lo escribe el servicio, con 2 de sus tomas.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { abrirZip, carpetaDelKit, kitDelCliente, leerLock, pedidoDelCliente, semillaDelCliente, SEMILLA_MAX, ZIP_MAX_BYTES, type LockDelKit } from '../src/lib/voz/kit'
import { AVISO_GANA_LA_MEDIDA, AVISO_SIN_MUSICA, BASE_DE_LOS_EFECTOS_DB, MAX_EFECTOS, VOLUMEN_DB_MAX, VOLUMEN_DB_MIN, mezclaDeLaPieza, mezclaDeLosEfectos, NIVELES_DE_LOS_EFECTOS, refuerzoDeLosEfectos, sonidoEncendido, type MezclaDelUnidor } from '../src/lib/oficina/video/mezcla'
import { unirClips } from '../src/lib/oficina/video/motor-planos'
import { avisoDelSonido } from '../src/lib/oficina/orquestador-video'
import { crearPuertos } from '../src/lib/oficina/adaptadores'
import { componerConPalabras, empezarComposicion, pasoDeComposicion, type ComposicionGuardada, type ContextoDeComposicion, type VideoUnido } from '../src/lib/oficina/video/motor-composicion'
import type { EstadoDelTrabajoDeRender, PuertoDeComposicionDeVideo } from '../src/lib/oficina/puertos'
import { disenoDeAnuncio } from '../src/lib/oficina/composicion'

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
function dependencias(o: { guardado?: boolean; zip?: Buffer; kitStatus?: number; servicio?: boolean; yaExiste?: string[]; fallaAlGuardar?: string } = {}) {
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
      if (archivos.some((a) => a.nombre === o.fallaAlGuardar)) return { ok: false as const, error: 'storage 500' }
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
  it('🔴 16-dic · el nivel de los efectos: APAGADO salvo un nombre exacto de la lista (las opciones 3 y 4 de la muestra 02b)', () => {
    expect(NIVELES_DE_LOS_EFECTOS).toEqual({ sin_bajar: 0, sin_bajar_mas6: 6 })
    expect(refuerzoDeLosEfectos({ limites: { video: { efectos_nivel: 'sin_bajar' } } } as never)).toBe(0)
    expect(refuerzoDeLosEfectos({ limites: { video: { efectos_nivel: 'sin_bajar_mas6' } } } as never)).toBe(6)
    for (const v of [{}, { efectos_nivel: 6 }, { efectos_nivel: 'SIN_BAJAR' }, { efectos_nivel: 'toString' }, { efectos_nivel: '__proto__' }, { efectos_nivel: true }, { efectos_nivel: null }])
      expect(refuerzoDeLosEfectos({ limites: { video: v } } as never)).toBeNull()
    expect(refuerzoDeLosEfectos({ limites: {} } as never)).toBeNull()
    expect(refuerzoDeLosEfectos(null)).toBeNull()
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
  it('🔴 16-dic · el nivel: con refuerzo, la mezcla pide los efectos sin bajar; sin refuerzo (null o ausente), exactamente la de hoy', async () => {
    const hoy = { voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 0.5, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }] }
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, refuerzo: 6, planos, clips, kit: kitOk })).toEqual({ mezcla: { ...hoy, efectos_sin_bajar: { refuerzo_db: 6 } }, avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, refuerzo: 0, planos, clips, kit: kitOk })).toEqual({ mezcla: { ...hoy, efectos_sin_bajar: { refuerzo_db: 0 } }, avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, refuerzo: null, planos, clips, kit: kitOk })).toEqual({ mezcla: hoy, avisos: [] })
    // apagado el sonido, el nivel no enciende nada
    expect(await mezclaDeLaPieza({ encendido: false, musicaPropia: false, refuerzo: 6, planos, clips, kit: kitOk })).toEqual({ avisos: [] })
  })
  it('🔴 sin kit (no conectado, falla o lanza): sin mezcla y con aviso «sale con el sonido de los clips»', async () => {
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: la biblioteca de efectos sonoros no está conectada', avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips, kit: async () => ({ ok: false, error: 'servicio caído' }) })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (servicio caído)', avisos: [] })
    expect(await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos, clips, kit: async () => { throw new Error('boom') } })).toEqual({ aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (boom)', avisos: [] })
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
    expect(await x.P.video!.kitSonoro!('cli1')).toEqual({ ok: false, error: 'OFICINA_BUCKET no configurado: la biblioteca de efectos sonoros no tiene dónde guardarse' })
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
  const conSonido = (on: boolean, nivel?: string, medidos?: unknown) => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...video, ...(on ? { sonido: true } : {}), ...(nivel ? { efectos_nivel: nivel } : {}), ...(medidos !== undefined ? { efectos_medidos: medidos } : {}) } } })
  const urls = Object.fromEntries(Object.values(L).flatMap((p) => p.tomas).map((t) => [t, url(t)]))
  async function correr(o: { sonido: boolean; kit?: 'ok' | 'falla'; mezclaFalla?: boolean; componer?: boolean; enSeco?: boolean; nivel?: string; medidos?: unknown; medida?: unknown }) {
    const b = brazo({ estados: (id) => (o.enSeco ? { ...hecho(Number(id.slice(4))), video_url: `https://dry.invalid/videos/${id}.mp4` } : hecho(Number(id.slice(4)))) })
    let lecturas = 0
    const pedidos: Array<{ mezcla?: MezclaDelUnidor }> = []
    const kits: string[] = []
    const v = b.v as typeof b.v & { kitSonoro?: unknown }
    v.unir = async (p) => { pedidos.push(p); return o.mezclaFalla && p.mezcla ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: Buffer.from('mp4'), ...(o.medida && p.mezcla ? { medida: o.medida } : {}) } as { ok: true; bytes: Buffer } }
    if (o.kit) v.kitSonoro = async (c: string) => { kits.push(c); return o.kit === 'ok' ? { ok: true as const, lock: L, urls, carpeta: 'k', nuevo: false } : { ok: false as const, error: 'servicio caído' } }
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', familia: 'video_mesa', estado_del_motor: { gasto_usd: 0, artefactos: { guion: { version: 1, datos: { planos: [{ n: 1, desde: 0, hasta: 4, sonido: [{ papel: 'hit', en_s: 1 }] }, { n: 2, desde: 4, hasta: 8 }, { n: 3, desde: 8, hasta: 12, sonido: [{ papel: 'pop', en_s: 0.5 }] }] } } } } }
    const P = { video: v, ahora: () => new Date('2026-11-18T03:00:00Z'), almacen: { async leerPlantilla() { lecturas++; const pl = conSonido(o.sonido, o.nivel, o.medidos); return { plantilla: o.componer ? { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), componer: true } } } : pl } } }, async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALMACEN}/x.mp4` } } } }
    const r = await sondearPlanos(P as never, enc as never, enviados3, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    return { r: r as { ok: boolean; aviso?: string | null; video_url?: string; medida_del_sonido?: unknown }, pedidos, kits, lecturas }
  }
  it('🔴 encendido: pide el kit del cliente y la unión lleva los efectos en su segundo del video (plano 3 empieza en 8 s)', async () => {
    const x = await correr({ sonido: true, kit: 'ok' })
    expect(x.kits).toEqual(['cli1'])
    expect(x.r).toMatchObject({ ok: true, aviso: null, video_url: `${ALMACEN}/x.mp4` })
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].mezcla).toEqual({ voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 1, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }, { url: url('pop_3.wav'), en_s: 8.504, volumen_db: BASE_DE_LOS_EFECTOS_DB - 8 }] })
  })
  it('🔴 16-dic · con `efectos_nivel` en la plantilla, la unión pide los efectos SIN bajar y con su refuerzo · sin él, la mezcla de hoy (sin la llave)', async () => {
    const mas6 = await correr({ sonido: true, kit: 'ok', nivel: 'sin_bajar_mas6' })
    expect(mas6.pedidos[0].mezcla?.efectos_sin_bajar).toEqual({ refuerzo_db: 6 })
    expect(mas6.pedidos[0].mezcla?.efectos).toHaveLength(2)
    const cero = await correr({ sonido: true, kit: 'ok', nivel: 'sin_bajar' })
    expect(cero.pedidos[0].mezcla?.efectos_sin_bajar).toEqual({ refuerzo_db: 0 })
    for (const nivel of [undefined, 'fuerte']) {
      const x = await correr({ sonido: true, kit: 'ok', nivel })
      expect(x.pedidos[0].mezcla).toBeDefined()
      expect('efectos_sin_bajar' in x.pedidos[0].mezcla!).toBe(false)
    }
  })
  it('🔴 21-dic · M6 · `efectos_medidos: true`: la unión pide la medida (6 dB bajo la voz), sin `efectos_sin_bajar`, y la medida vuelve en el video', async () => {
    const MEDIDA = { abajo_db: 6, video_lufs: -18, efectos: [{ i: 0, en_s: 1, toma_lufs: -20, referencia: { lufs: -16, de: 'voz' }, ganancia_db: -2, alcanza: true, medido: { efecto_lufs: -22, referencia_lufs: -16, debajo_db: 6, en_rango: true } }] }
    const x = await correr({ sonido: true, kit: 'ok', medidos: true, medida: MEDIDA })
    expect(x.pedidos).toHaveLength(1)
    expect(x.pedidos[0].mezcla?.efectos_medidos).toEqual({ abajo_db: 6 })
    expect('efectos_sin_bajar' in x.pedidos[0].mezcla!).toBe(false)
    expect(x.pedidos[0].mezcla?.efectos).toHaveLength(2)
    expect(x.r).toMatchObject({ ok: true, aviso: null, medida_del_sonido: MEDIDA })
  })
  it('🔴 21-dic · M6 · medida Y nivel de oído: gana la medida y el video lo avisa', async () => {
    const x = await correr({ sonido: true, kit: 'ok', medidos: true, nivel: 'sin_bajar_mas6' })
    expect(x.pedidos[0].mezcla?.efectos_medidos).toEqual({ abajo_db: 6 })
    expect('efectos_sin_bajar' in x.pedidos[0].mezcla!).toBe(false)
    expect(x.r.aviso).toBe(AVISO_GANA_LA_MEDIDA)
  })
  it('🔴 21-dic · M6 · apagado (sin la llave, false o "true" en texto): la mezcla de hoy, sin la llave nueva ni medida', async () => {
    for (const medidos of [undefined, false, 'true', 1]) {
      const x = await correr({ sonido: true, kit: 'ok', medidos, medida: { abajo_db: 6, video_lufs: null, efectos: [] } })
      expect(x.pedidos[0].mezcla).toEqual({ voz: [], musica: null, efectos: [{ url: url('hit_1.wav'), en_s: 1, volumen_db: BASE_DE_LOS_EFECTOS_DB - 9 }, { url: url('pop_3.wav'), en_s: 8.504, volumen_db: BASE_DE_LOS_EFECTOS_DB - 8 }] })
    }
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
    expect(x.r).toMatchObject({ ok: true, aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (servicio caído)' })
  })
  it('🔴 la unión con mezcla falla: se une sin ella, el video sale y el aviso lo dice', async () => {
    const x = await correr({ sonido: true, kit: 'ok', mezclaFalla: true })
    expect(x.pedidos.map((p) => 'mezcla' in p)).toEqual([true, false])
    expect(x.r).toMatchObject({ ok: true, video_url: `${ALMACEN}/x.mp4`, aviso: 'el video sale con el sonido de los clips, sin los efectos: la mezcla falló (ffmpeg 1)' })
  })
  it('🔴 sin kit y sin servicio de render: el video sale con LOS DOS avisos (el del sonido no se pierde)', async () => {
    const x = await correr({ sonido: true, kit: 'falla', componer: true })
    expect(x.r).toMatchObject({ ok: true, aviso: 'el video sale con el sonido de los clips, sin los efectos: no hay biblioteca de efectos sonoros (servicio caído) · el video sale sin textos ni cierre de marca: el servicio de render no está configurado' })
  })
  it('🔴 o6 · en seco no sale a nada: ni lee la plantilla, ni pide el kit, ni une', async () => {
    const x = await correr({ sonido: true, kit: 'ok', enSeco: true })
    expect(x.lecturas).toBe(0)
    expect(x.kits).toEqual([])
    expect(x.pedidos).toEqual([])
  })
})

describe('M6d · lo que faltaba probar (🟡 de CC6, 19:54Z): los bordes del kit y de la mezcla', () => {
  const zipCon = (cambiar: (z: Buffer, central: number) => void) => {
    const z = Buffer.from(ZIP_COMPLETO)
    const central = z.lastIndexOf(Buffer.from('hit_1.wav')) - 46 // el registro de hit_1.wav en el directorio central
    expect(z.readUInt32LE(central)).toBe(0x02014b50)
    cambiar(z, central)
    return z
  }
  it('🔴 k1 · la semilla nunca es 0, ni con un id cuyo hash da justo un múltiplo del máximo', () => {
    expect(semillaDelCliente('cliente-67451')).toBe(1)
  })
  it('🔴 k4 · si falla guardar el LOCK (no por «ya existe»), no hay kit; si falla una toma, tampoco', async () => {
    const x = dependencias({ fallaAlGuardar: 'kit.lock.json' })
    expect(await kitDelCliente('cli1', x.d)).toEqual({ ok: false, error: 'no se pudo guardar el lock del kit: storage 500' })
    const y = dependencias({ fallaAlGuardar: 'pop_1.wav' })
    expect(await kitDelCliente('cli1', y.d)).toEqual({ ok: false, error: 'no se pudo guardar la toma pop_1.wav del kit: storage 500' })
    expect(y.guardados.map((g) => g.nombres[0])).toEqual(['hit_1.wav', 'pop_1.wav'])
  })
  it('🔴 k7 · un zip con una entrada cifrada no se abre', () => {
    expect(() => abrirZip(zipCon((z, c) => z.writeUInt16LE(z.readUInt16LE(c + 8) | 1, c + 8)))).toThrow('hit_1.wav: cifrado')
  })
  it('🔴 k8 · si el largo desinflado no es el que dice el zip, no se abre', () => {
    expect(() => abrirZip(zipCon((z, c) => z.writeUInt32LE(z.readUInt32LE(c + 24) + 1, c + 24)))).toThrow('hit_1.wav: el largo no coincide')
  })
  it('🔴 k9 · un papel con TODAS sus tomas inválidas no entra al lock (nunca una toma vacía en la mezcla)', () => {
    expect(leerLock({ roles: { hit: { takes: [{ file: '../x.wav' }, { file: 'y.mp3' }, {}] }, pop: { takes: [{ file: 'pop_1.wav' }] } } })).toEqual({ pop: { offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['pop_1.wav'] } })
  })
  it('🔴 k10 · una distancia mínima negativa queda en 0', () => {
    expect(leerLock({ roles: { pop: { min_gap_ms: -50, takes: [{ file: 'pop_1.wav' }] } } }).pop.min_gap_ms).toBe(0)
  })
  it('🔴 k12 · una respuesta de menos de 22 bytes o de más de 40 MB no es un kit', async () => {
    const chico = dependencias({ zip: Buffer.alloc(10) })
    expect(await kitDelCliente('cli1', chico.d)).toEqual({ ok: false, error: 'el kit no es un zip de tamaño válido (10 bytes)' })
    const grande = dependencias({ zip: Buffer.alloc(ZIP_MAX_BYTES + 1) })
    expect(await kitDelCliente('cli1', grande.d)).toEqual({ ok: false, error: `el kit no es un zip de tamaño válido (${ZIP_MAX_BYTES + 1} bytes)` })
    expect([...chico.guardados, ...grande.guardados]).toEqual([])
  })
  const un = (papel: Partial<LockDelKit[string]>): LockDelKit[string] => ({ offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['t.wav'], ...papel })
  it('🔴 m5 · el volumen queda dentro de lo que acepta el unidor (-40 a 6)', () => {
    const r = mezclaDeLosEfectos([{ n: 1, sonido: [efecto('fuerte', 0), efecto('bajo', 1)] }], [{ n: 1, cortar_a_s: 3 }], { fuerte: un({ level_db: 30 }), bajo: un({ level_db: -80 }) }, url)
    expect(r.mezcla.efectos.map((e) => e.volumen_db)).toEqual([VOLUMEN_DB_MAX, VOLUMEN_DB_MIN])
  })
  it('🔴 m7 · manda la distancia MAYOR de los dos: previo sin distancia y el siguiente pide 100 ms → a 50 ms no entra', () => {
    const r = mezclaDeLosEfectos([{ n: 1, sonido: [efecto('a', 1), efecto('b', 1.05)] }], [{ n: 1, cortar_a_s: 3 }], { a: un({}), b: un({ min_gap_ms: 100 }) }, url)
    expect(r.mezcla.efectos.map((e) => e.en_s)).toEqual([1])
    expect(r.avisos).toEqual(['plano 1: «b» se encima con «a» del plano 1; no se usa'])
  })
  it('🔴 m8 · nunca más de 90 efectos: los que sobran no entran y cada uno se avisa', () => {
    const r = mezclaDeLosEfectos([{ n: 1, sonido: Array.from({ length: MAX_EFECTOS + 2 }, (_, i) => efecto('a', i / 10)) }], [{ n: 1, cortar_a_s: 10 }], { a: un({}) }, url)
    expect(r.mezcla.efectos).toHaveLength(MAX_EFECTOS)
    expect(r.avisos).toEqual([`más de ${MAX_EFECTOS} efectos en la pieza; «a» del plano 1 no se usa`, `más de ${MAX_EFECTOS} efectos en la pieza; «a» del plano 1 no se usa`])
  })
})

// ───────────── u1 de CC6 (22:45Z) · con E2 en main y la plantilla viva v10, todo video con subtítulos pasa por el camino del agente:
// el aviso del sonido viaja SOLO dentro de `unido.aviso`; si ese camino lo suelta, el dueño ve un video sin sonido y sin explicación
describe('u1 · el aviso del sonido sobrevive el camino del agente (oír → agente → componer con sus palabras → render)', () => {
  const SONIDO = avisoDelSonido({ aviso: AVISO_SIN_MUSICA, avisos: ['tick_9'] })!
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
  const AHORA = new Date('2026-12-10T20:00:00Z')
  const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://x/unido.mp4', url_proveedor: null, costo_usd: 3.5, expires_at: null, copia: 'bucket', aviso: SONIDO, planos: [{ n: 1, request_id: 'req-1', costo_usd: 3.5, video_url: 'https://x/1.mp4' }] }
  const ctx: ContextoDeComposicion = { planos: [], relacion: '9:16', resolucion: '720p', subtitulos: 'conversacion', idioma: 'es', async marca() { return { logo: null, firma: '@marca', diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), avisos: [] } } }
  const S: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, resultado: { palabras: [{ text: 'Pasa,', start: 0.6, end: 0.9 }, { text: 'hoy.', start: 1, end: 1.4 }], inicio_de_voz: 0.6, motor: 'whisper', golpes: null, bpm: null } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, segundos_de_render: 9 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  const P = { componerVideo: S, guardarArchivos: async (_carpeta: string, archivos: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, 'https://x/compuesto.mp4'])) }) }
  async function hastaElFinal(palabras: Array<{ texto: string; desde: number; hasta: number }>, avisosDelAgente: string[]) {
    const c0: ComposicionGuardada = { ...empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }], true, AHORA), para_el_agente: true }
    const p1 = await pasoDeComposicion(P as never, { id: 'e', client_id: 'c' }, c0, ctx, AHORA)
    if (!('sigue' in p1)) throw new Error('debía pedir el análisis')
    const p2 = await pasoDeComposicion(P as never, { id: 'e', client_id: 'c' }, p1.sigue, ctx, AHORA)
    if (!('fin' in p2) || !('por_subtitular' in p2.fin)) throw new Error('debía quedar por subtitular')
    // lo que el paso del agente deja mientras espera: el video unido, todavía con el aviso
    expect(p2.fin.aviso).toContain(SONIDO)
    let c: ComposicionGuardada = componerConPalabras(p2.fin.subtitulado_pendiente, palabras, avisosDelAgente, { energia: 'conversacion', relacion: '9:16' }, AHORA)
    for (let i = 0; i < 6; i++) {
      const p = await pasoDeComposicion(P as never, { id: 'e', client_id: 'c' }, c, ctx, AHORA)
      if ('fin' in p) return p.fin
      c = p.sigue
    }
    throw new Error('la composición no terminó')
  }
  it('🔴 con las palabras del agente: el video final sale compuesto y su aviso TRAE el del sonido', async () => {
    const fin = await hastaElFinal([{ texto: 'Pasa,', desde: 0.6, hasta: 0.9 }, { texto: 'hoy', desde: 1, hasta: 1.4 }], [])
    expect(fin.compuesto, JSON.stringify(fin.compuesto)).toMatchObject({ compuesto: true })
    expect(fin.video_url).toBe('https://x/compuesto.mp4')
    expect(fin.aviso).toContain(SONIDO)
  })
  it('🔴 sin palabras que subtitular (o con las del oído y el aviso del agente): igual trae el del sonido, junto a los demás', async () => {
    const fin = await hastaElFinal([], ['subtítulos con las palabras del oído: el agente no corrigió este video'])
    expect(fin.aviso).toContain(SONIDO)
    expect(fin.aviso).toContain('el agente no corrigió este video')
  })
})
