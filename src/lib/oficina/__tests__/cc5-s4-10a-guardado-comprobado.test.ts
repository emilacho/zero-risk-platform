/**
 * 22-dic · SPRINT 4 · S4-10 (a) · «comprobar que cada archivo generado existe antes de dar el paso por hecho, y reintentar una vez»
 * (la comprobación HEAD de `buscarPagados`). Un solo lugar: el guardado de la oficina. APAGADO sin `OFICINA_COMPROBAR_ARCHIVOS=1`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { existePorHead, guardarComprobando, type AlmacenComprobable } from '../guardado-comprobado'
import { crearPuertos, type Entorno } from '../adaptadores'
import { entornoConBase } from '../ruta'

type Subida = { ruta: string; reemplazar: boolean; tipo: string; bytes: number }
/** un almacén de mentira: `responde` dice, por cada pregunta, si la dirección existe (en orden); se acaba la lista → true */
function almacen(o: { responde?: boolean[]; fallaSubida?: Array<string | null> } = {}) {
  const subidas: Subida[] = []
  const preguntas: string[] = []
  const responde = [...(o.responde ?? [])]
  const falla = [...(o.fallaSubida ?? [])]
  const a: AlmacenComprobable = {
    subir: async (ruta, bytes, tipo, reemplazar) => { subidas.push({ ruta, reemplazar, tipo, bytes: bytes.length }); return falla.length ? falla.shift()! : null },
    urlPublica: (ruta) => `https://almacen.test/${ruta}`,
    existe: async (url) => { preguntas.push(url); return responde.length ? responde.shift()! : true },
  }
  return { a, subidas, preguntas }
}
const ARCH = [{ nombre: 'a.mp4', bytes: Buffer.from('aaa'), tipo: 'video/mp4' }, { nombre: 'b.png', bytes: Buffer.from('bb'), tipo: 'image/png' }]

describe('S4-10 (a) · guardar comprobando', () => {
  it('apagado: sube cada archivo UNA vez, sin reemplazar y sin preguntar nada (como antes)', async () => {
    const { a, subidas, preguntas } = almacen({ responde: [false, false, false, false] })
    const r = await guardarComprobando(a, 'oficina/c/e', ARCH, false)
    expect(r).toEqual({ ok: true, urls: { 'a.mp4': 'https://almacen.test/oficina/c/e/a.mp4', 'b.png': 'https://almacen.test/oficina/c/e/b.png' } })
    expect(subidas).toEqual([{ ruta: 'oficina/c/e/a.mp4', reemplazar: false, tipo: 'video/mp4', bytes: 3 }, { ruta: 'oficina/c/e/b.png', reemplazar: false, tipo: 'image/png', bytes: 2 }])
    expect(preguntas).toEqual([])
  })

  it('encendido y todo responde: pregunta por cada dirección una vez y no vuelve a subir', async () => {
    const { a, subidas, preguntas } = almacen()
    const r = await guardarComprobando(a, 'oficina/c/e', ARCH, true)
    expect(r.ok).toBe(true)
    expect(preguntas).toEqual(['https://almacen.test/oficina/c/e/a.mp4', 'https://almacen.test/oficina/c/e/b.png'])
    expect(subidas.map((s) => s.reemplazar)).toEqual([false, false])
  })

  it('encendido, el primero no responde: se sube UNA vez más (reemplazando, mismos bytes y tipo) y vuelve a preguntar; si ya responde, sigue', async () => {
    const { a, subidas, preguntas } = almacen({ responde: [false, true, true] })
    const r = await guardarComprobando(a, 'oficina/c/e', ARCH, true)
    expect(r).toEqual({ ok: true, urls: { 'a.mp4': 'https://almacen.test/oficina/c/e/a.mp4', 'b.png': 'https://almacen.test/oficina/c/e/b.png' } })
    expect(subidas).toEqual([
      { ruta: 'oficina/c/e/a.mp4', reemplazar: false, tipo: 'video/mp4', bytes: 3 },
      { ruta: 'oficina/c/e/a.mp4', reemplazar: true, tipo: 'video/mp4', bytes: 3 },
      { ruta: 'oficina/c/e/b.png', reemplazar: false, tipo: 'image/png', bytes: 2 },
    ])
    expect(preguntas).toEqual(['https://almacen.test/oficina/c/e/a.mp4', 'https://almacen.test/oficina/c/e/a.mp4', 'https://almacen.test/oficina/c/e/b.png'])
  })

  it('encendido, sigue sin responder tras el reintento: falla con su motivo y NO sigue con los demás (el paso no se da por hecho)', async () => {
    const { a, subidas } = almacen({ responde: [false, false] })
    const r = await guardarComprobando(a, 'oficina/c/e', ARCH, true)
    expect(r).toEqual({ ok: false, error: 'a.mp4: se guardó dos veces y su dirección no responde' })
    expect(subidas).toHaveLength(2)
  })

  it('el reintento solo es UNO: nunca una tercera subida', async () => {
    const { a, subidas, preguntas } = almacen({ responde: [false, false, false, false] })
    await guardarComprobando(a, 'oficina/c/e', ARCH.slice(0, 1), true)
    expect(subidas).toHaveLength(2)
    expect(preguntas).toHaveLength(2)
  })

  it('el segundo intento de subida falla: lo dice con el motivo del almacén', async () => {
    const { a } = almacen({ responde: [false], fallaSubida: [null, 'cuota llena'] })
    expect(await guardarComprobando(a, 'oficina/c/e', ARCH, true)).toEqual({ ok: false, error: 'a.mp4: se guardó pero no responde, y el segundo intento falló: cuota llena' })
  })

  it('el primer intento de subida falla: como antes, sin reintento ni pregunta', async () => {
    const { a, subidas, preguntas } = almacen({ fallaSubida: ['ya existe'] })
    expect(await guardarComprobando(a, 'oficina/c/e', ARCH, true)).toEqual({ ok: false, error: 'a.mp4: ya existe' })
    expect(subidas).toHaveLength(1)
    expect(preguntas).toEqual([])
  })

  it('el segundo archivo es el que no responde: el primero ya quedó y el guardado falla en el segundo', async () => {
    const { a, subidas } = almacen({ responde: [true, false, false] })
    expect(await guardarComprobando(a, 'oficina/c/e', ARCH, true)).toEqual({ ok: false, error: 'b.png: se guardó dos veces y su dirección no responde' })
    expect(subidas.map((s) => `${s.ruta}:${s.reemplazar}`)).toEqual(['oficina/c/e/a.mp4:false', 'oficina/c/e/b.png:false', 'oficina/c/e/b.png:true'])
  })
})

describe('S4-10 (a) · la pregunta es la misma de `buscarPagados` (HEAD, 15 s)', () => {
  it('HEAD 2xx = existe; 404 o error de red = no existe', async () => {
    const llamadas: Array<{ url: string; method?: string; signal: boolean }> = []
    const f = (async (url: string, init?: RequestInit) => {
      llamadas.push({ url, method: init?.method, signal: !!init?.signal })
      if (url.includes('red')) throw new Error('sin red')
      return new Response(null, { status: url.includes('falta') ? 404 : 200 })
    }) as unknown as typeof fetch
    const existe = existePorHead(f)
    expect(await existe('https://x.test/ok.mp4')).toBe(true)
    expect(await existe('https://x.test/falta.mp4')).toBe(false)
    expect(await existe('https://x.test/red.mp4')).toBe(false)
    expect(llamadas).toEqual([
      { url: 'https://x.test/ok.mp4', method: 'HEAD', signal: true },
      { url: 'https://x.test/falta.mp4', method: 'HEAD', signal: true },
      { url: 'https://x.test/red.mp4', method: 'HEAD', signal: true },
    ])
  })
  it('el tope es de 15 s', async () => {
    const espia = vi.spyOn(AbortSignal, 'timeout')
    await existePorHead((async () => new Response(null, { status: 200 })) as unknown as typeof fetch)('https://x.test/a')
    expect(espia).toHaveBeenCalledWith(15000)
    espia.mockRestore()
  })
})

describe('S4-10 (a) · el guardado real de la oficina (adaptador)', () => {
  /** el almacén de Supabase de mentira: guarda los `upsert` que recibe; `faltan` = direcciones que no responden al HEAD */
  function puertos(comprobarArchivos: boolean | undefined, faltan: string[] = []) {
    const subidas: Array<{ bucket: string; ruta: string; upsert: unknown; contentType: unknown }> = []
    const heads: string[] = []
    const db = {
      storage: {
        from: (bucket: string) => ({
          upload: async (ruta: string, _b: Buffer, o: Record<string, unknown>) => { subidas.push({ bucket, ruta, upsert: o.upsert, contentType: o.contentType }); return { error: null } },
          getPublicUrl: (ruta: string) => ({ data: { publicUrl: `https://storage.test/${bucket}/${ruta}` } }),
        }),
      },
    }
    const f = (async (url: string, init?: RequestInit) => {
      if (init?.method === 'HEAD') heads.push(url)
      return new Response(null, { status: faltan.includes(url) ? 404 : 200 })
    }) as unknown as typeof fetch
    const env: Entorno = { baseUrl: 'https://base.test', internalKey: 'k', bucket: 'oficina-b', ...(comprobarArchivos === undefined ? {} : { comprobarArchivos }) }
    return { P: crearPuertos(db as never, env, f), subidas, heads }
  }
  const A = [{ nombre: 'v.mp4', bytes: Buffer.from('v'), tipo: 'video/mp4' }]

  it('sin el interruptor (por omisión) no pregunta nada y sube sin reemplazar', async () => {
    const { P, subidas, heads } = puertos(undefined, ['https://storage.test/oficina-b/oficina/c/e/v.mp4'])
    expect(await P.guardarArchivos('oficina/c/e', A)).toEqual({ ok: true, urls: { 'v.mp4': 'https://storage.test/oficina-b/oficina/c/e/v.mp4' } })
    expect(heads).toEqual([])
    expect(subidas).toEqual([{ bucket: 'oficina-b', ruta: 'oficina/c/e/v.mp4', upsert: false, contentType: 'video/mp4' }])
  })
  it('con el interruptor en false, igual', async () => {
    const { P, heads } = puertos(false, ['https://storage.test/oficina-b/oficina/c/e/v.mp4'])
    expect((await P.guardarArchivos('oficina/c/e', A)).ok).toBe(true)
    expect(heads).toEqual([])
  })
  it('encendido: pregunta por la dirección pública; si no responde, la segunda subida va con upsert true y el guardado falla con su motivo', async () => {
    const { P, subidas, heads } = puertos(true, ['https://storage.test/oficina-b/oficina/c/e/v.mp4'])
    expect(await P.guardarArchivos('oficina/c/e', A)).toEqual({ ok: false, error: 'v.mp4: se guardó dos veces y su dirección no responde' })
    expect(heads).toEqual(['https://storage.test/oficina-b/oficina/c/e/v.mp4', 'https://storage.test/oficina-b/oficina/c/e/v.mp4'])
    expect(subidas.map((s) => s.upsert)).toEqual([false, true])
  })
  it('encendido y responde: una sola subida y una sola pregunta', async () => {
    const { P, subidas, heads } = puertos(true)
    expect((await P.guardarArchivos('oficina/c/e', A)).ok).toBe(true)
    expect(heads).toHaveLength(1)
    expect(subidas).toHaveLength(1)
  })
  it('sin bucket sigue fallando visible, sin preguntar', async () => {
    const { heads } = puertos(true)
    const db = { storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: 'x' } }) }) } }
    const P = crearPuertos(db as never, { baseUrl: 'b', internalKey: 'k', comprobarArchivos: true }, (async () => new Response(null)) as unknown as typeof fetch)
    expect(await P.guardarArchivos('oficina/c/e', A)).toMatchObject({ ok: false, error: expect.stringMatching(/OFICINA_BUCKET/) })
    expect(heads).toEqual([])
  })
})

describe('S4-10 (a) · el interruptor', () => {
  afterEach(() => { vi.unstubAllEnvs() })
  it('solo `OFICINA_COMPROBAR_ARCHIVOS=1` lo enciende', () => {
    for (const [v, esperado] of [['1', true], ['true', false], ['0', false], ['', false]] as const) {
      vi.stubEnv('OFICINA_COMPROBAR_ARCHIVOS', v)
      expect(entornoConBase('https://b.test').comprobarArchivos).toBe(esperado)
    }
    vi.unstubAllEnvs()
    delete process.env.OFICINA_COMPROBAR_ARCHIVOS
    expect(entornoConBase('https://b.test').comprobarArchivos).toBe(false)
  })
})
