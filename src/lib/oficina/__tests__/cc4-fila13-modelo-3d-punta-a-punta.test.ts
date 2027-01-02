/**
 * 02-ene-2027 · fila 13 (`video.modelo_3d`) · CC4 · DE PUNTA A PUNTA EN SECO, US$ 0: el paso `modelo_3d` REAL con el puerto REAL que arma `crearPuertos`
 * (llave de fal → `puertoDelModelo3d`, foto propia de `client_social_images`, recorte al almacén de la OFICINA con `guardarArchivos`), sobre una base falsa
 * con la forma del cliente de Supabase y una cola de fal falsa con la forma de su doc. Lo único falso son la red y la base.
 */
import { describe, expect, it } from 'vitest'
import zlib from 'node:zlib'
import { crearPuertos, type Entorno } from '../adaptadores'
import { pasoDelModelo3d, topeDelPasoDelModelo3d, type ModelosDeLaPieza } from '../video/modelo-3d-del-plano'
import { modeloDe3D } from '../../estudio/catalogo'
import type { Encargo } from '../puertos'
import type { Plantilla } from '../tipos'

const CLIENTE = '11111111-2222-3333-4444-555555555555'
const FOTOS = [
  { id: 'foto-botella', client_id: CLIENTE, owner_role: 'propio', papel: 'propio', sin_motivo: false, duplicado_de: null, url: 'https://base.test/storage/v1/object/public/client-social-images/botella.jpg', tipo: 'post', clase: 'foto' },
  { id: 'foto-rival', client_id: CLIENTE, owner_role: 'competidor', papel: 'competidor', sin_motivo: false, duplicado_de: null, url: 'https://base.test/rival.jpg', tipo: 'post', clase: 'foto' },
]

function png10x10MitadLlena(): Buffer {
  const crudo = Buffer.alloc(10 * (1 + 40))
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) crudo[y * 41 + 1 + x * 4 + 3] = x < 5 ? 255 : 0
  const trozo = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t), d, Buffer.alloc(4)]) }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(10, 0); ih.writeUInt32BE(10, 4); ih[8] = 8; ih[9] = 6
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(crudo)), trozo('IEND', Buffer.alloc(0))])
}
const RECORTE = png10x10MitadLlena()
const GLB = Buffer.concat([Buffer.from('glTF'), Buffer.alloc(40, 2)])

function montar(o: { falKey?: string; bucket?: string; tripoFalla?: boolean } = {}) {
  const subidas: Array<{ bucket: string; ruta: string; tipo: unknown }> = []
  const db = {
    from(tabla: string) {
      const filtros: Array<[string, unknown]> = []
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => { filtros.push([c, v]); return q },
        limit: async () => ({ data: tabla === 'client_social_images' ? FOTOS.filter((f) => filtros.every(([c, v]) => (f as Record<string, unknown>)[c] === v)) : [], error: null }),
      }
      return q
    },
    rpc: async () => ({ data: null, error: null }),
    storage: {
      from: (bucket: string) => ({
        upload: async (ruta: string, _b: Buffer, opc: Record<string, unknown>) => { subidas.push({ bucket, ruta, tipo: opc.contentType }); return { error: null } },
        getPublicUrl: (ruta: string) => ({ data: { publicUrl: `https://base.test/storage/v1/object/public/${bucket}/${ruta}` } }),
      }),
    },
  }
  const fal: string[] = []
  const f = (async (url: string, init?: RequestInit) => {
    const u = String(url)
    fal.push(`${init?.method ?? 'GET'} ${u}`)
    const j = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } })
    if (u === 'https://queue.fal.run/fal-ai/birefnet/v2') return j({ request_id: 'rec', status_url: 'https://queue.fal.run/fal-ai/birefnet/requests/rec/status', response_url: 'https://queue.fal.run/fal-ai/birefnet/requests/rec' })
    if (u === 'https://queue.fal.run/tripo3d/h3.1/image-to-3d') return j({ request_id: 'tri', status_url: 'https://queue.fal.run/tripo3d/h3.1/requests/tri/status', response_url: 'https://queue.fal.run/tripo3d/h3.1/requests/tri' })
    if (u.endsWith('/status')) return j(o.tripoFalla && u.includes('tripo') ? { status: 'COMPLETED', error: 'mesh failed', error_type: 'runtime' } : { status: 'COMPLETED' })
    if (u === 'https://queue.fal.run/fal-ai/birefnet/requests/rec') return j({ image: { url: 'https://v3.fal.media/files/a/recorte.png', content_type: 'image/png', width: 10, height: 10 } })
    if (u === 'https://queue.fal.run/tripo3d/h3.1/requests/tri') return j({ model_mesh: { url: 'https://v3.fal.media/files/b/modelo.glb', content_type: 'model/gltf-binary' } })
    if (u === 'https://v3.fal.media/files/a/recorte.png') return new Response(new Uint8Array(RECORTE))
    if (u === 'https://v3.fal.media/files/b/modelo.glb') return new Response(new Uint8Array(GLB))
    throw new Error(`llamada no esperada: ${u}`)
  }) as unknown as typeof fetch
  const env = { baseUrl: 'https://plataforma.test', internalKey: 'k', bucket: o.bucket ?? 'oficina', ...(o.falKey !== undefined ? { falKey: o.falKey } : { falKey: 'llave-fal' }) } as unknown as Entorno
  return { P: crearPuertos(db as never, env, f), subidas, fal }
}

const plano = (n: number, objeto: string, foto_id: string) => ({ n, desde: (n - 1) * 4, hasta: n * 4, se_ve: `plano ${n}`, producto: true, modelo_3d: { objeto, uso: 'gira', foto_id } })
const encargo = (planos: unknown[]): Encargo =>
  ({ id: 'enc-9', client_id: CLIENTE, dry_run: false, estado_del_motor: { pasos_ejecutados: 4, gasto_usd: 0, artefactos: { guion: { datos: { planos } } } } }) as unknown as Encargo
const SIN_DATO = { limites: { video: {} } } as unknown as Pick<Plantilla, 'limites'>
const TOPE = topeDelPasoDelModelo3d(modeloDe3D('tripo-h3.1')!)

describe('fila 13 · el paso modelo_3d con el puerto REAL de crearPuertos (en seco)', () => {
  it('la botella (foto propia) sale en 3D: recorte + Tripo = US$ 0,32; el objeto de la foto del rival NO se recorta ni se paga', async () => {
    const m = montar()
    expect(m.P.modelo3d).toBeDefined()
    const r = await pasoDelModelo3d(m.P, encargo([plano(1, 'la botella', 'foto-botella'), plano(2, 'el termo del rival', 'foto-rival')]), SIN_DATO, TOPE)
    const a = r.res.artefacto as unknown as ModelosDeLaPieza
    expect(a.modelos).toHaveLength(1)
    expect(a.modelos[0]).toMatchObject({ objeto: 'la botella', foto_id: 'foto-botella', modelo: 'tripo-h3.1', costo_usd: 0.3 })
    expect(a.modelos[0].url).toBe('https://base.test/storage/v1/object/public/oficina/oficina/' + CLIENTE + '/enc-9/modelo-3d-4/modelo-1.glb')
    expect(a.sin_modelo).toEqual([{ objeto: 'el termo del rival', planos: [2], porque: expect.stringMatching(/^no se pudo recortar la foto \(la foto foto-rival no es propia del cliente/) }])
    expect(r.res.costo_usd).toBe(0.32)
    expect(a.costo_usd).toBe(0.32)
    // a fal solo va la foto propia; el recorte y el GLB quedan en el almacén de la OFICINA (nunca en el de la web del cliente)
    expect(m.fal.filter((x) => x.startsWith('POST'))).toEqual(['POST https://queue.fal.run/fal-ai/birefnet/v2', 'POST https://queue.fal.run/tripo3d/h3.1/image-to-3d'])
    expect(m.subidas.map((s) => s.bucket)).toEqual(['oficina', 'oficina'])
    expect(m.subidas[0].ruta).toMatch(/^oficina\/modelo-3d\/recortes\/.+\.png$/)
    expect(m.subidas[1]).toMatchObject({ tipo: 'model/gltf-binary' })
  })
  it('sin FAL_KEY no hay puerto: todo «no conectado», US$ 0 y ninguna llamada', async () => {
    for (const falKey of ['', '   ']) {
      const m = montar({ falKey })
      expect(m.P.modelo3d).toBeUndefined()
      const r = await pasoDelModelo3d(m.P, encargo([plano(1, 'la botella', 'foto-botella')]), SIN_DATO, TOPE)
      expect((r.res.artefacto as unknown as ModelosDeLaPieza).sin_modelo[0].porque).toBe('el recorte y el 3D no están conectados en este entorno')
      expect(r.res.costo_usd).toBe(0)
      expect(m.fal).toEqual([])
    }
  })
  it('sin OFICINA_BUCKET: el recorte no se sube, el 3D no se pide; solo se anota el recorte que ya hizo fal (US$ 0,02)', async () => {
    const m = montar({ bucket: '' })
    const r = await pasoDelModelo3d(m.P, encargo([plano(1, 'la botella', 'foto-botella')]), SIN_DATO, TOPE)
    expect((r.res.artefacto as unknown as ModelosDeLaPieza).sin_modelo[0].porque).toMatch(/^el 3D falló \(no se pudo subir el recorte: OFICINA_BUCKET no configurado/)
    expect(m.fal.some((x) => x.includes('tripo'))).toBe(false)
    expect(r.res.costo_usd).toBe(0.02)
  })
  it('Tripo falla después de aceptar: la pieza sigue, el objeto queda sin modelo y se anota lo cobrado (0,02 + 0,30)', async () => {
    const m = montar({ tripoFalla: true })
    const r = await pasoDelModelo3d(m.P, encargo([plano(1, 'la botella', 'foto-botella')]), SIN_DATO, TOPE)
    expect((r.res.artefacto as unknown as ModelosDeLaPieza).sin_modelo[0].porque).toMatch(/^el 3D falló \(fal: runtime · mesh failed\)$/)
    expect(r.res.costo_usd).toBe(0.32)
  })
  it('el tope del paso con el recorte: con US$ 0,31 no se pide nada (ni el recorte)', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo([plano(1, 'la botella', 'foto-botella')]), SIN_DATO, 0.31)
    expect((r.res.artefacto as unknown as ModelosDeLaPieza).sin_modelo[0].porque).toMatch(/^no cabe en el tope del paso/)
    expect(m.fal).toEqual([])
    expect(r.res.costo_usd).toBe(0)
  })
})
