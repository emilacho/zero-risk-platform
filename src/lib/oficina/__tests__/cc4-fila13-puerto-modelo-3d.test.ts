/**
 * 02-ene-2027 · fila 13 (`video.modelo_3d`) · CC4 · el puerto REAL del 3D (`video/puerto-modelo-3d.ts`). US$ 0: fal y el almacén son falsos,
 * con la FORMA REAL de las respuestas de la cola de fal (doc de la cola, la misma que sigue `estudio/fal.ts`). Los PNG de la cobertura son de ffmpeg real.
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { ALFA_MINIMO, COSTO_DEL_RECORTE_USD, DE_FAL, ENTRADA_DEL_RECORTE, MODELOS_QUE_NO_CABEN, TOPE_DEL_GLB_BYTES, coberturaDelPng, puertoDelModelo3d, type DepsDelModelo3d } from '../video/puerto-modelo-3d'
import { codificarPng } from '../encaje'
import { modeloDe3D } from '../../estudio/catalogo'

const FIX = path.join(__dirname, '..', '__fixtures__')

// ── PNG de prueba con cualquier filtro por fila (ffmpeg solo da uno por archivo) ─────────────────
function trozo(tipo: string, d: Buffer) {
  const l = Buffer.alloc(4); l.writeUInt32BE(d.length)
  return Buffer.concat([l, Buffer.from(tipo, 'ascii'), d, Buffer.alloc(4)])
}
function pngConFiltros(ancho: number, alto: number, alfa: (x: number, y: number) => number, filtros: number[], color = 6): Buffer {
  const can = color === 6 ? 4 : 2
  const fila = ancho * can
  const filas: Buffer[] = []
  for (let y = 0; y < alto; y++) { const f = Buffer.alloc(fila); for (let x = 0; x < ancho; x++) { f[x * can] = (x * 7 + y * 3) & 255; if (can === 4) { f[x * can + 1] = y & 255; f[x * can + 2] = 200 } f[x * can + can - 1] = alfa(x, y) } filas.push(f) }
  const crudo: Buffer[] = []
  for (let y = 0; y < alto; y++) {
    const t = filtros[y % filtros.length], f = filas[y], p = y ? filas[y - 1] : Buffer.alloc(fila), o = Buffer.alloc(fila)
    for (let x = 0; x < fila; x++) {
      const a = x >= can ? f[x - can] : 0, b = p[x], c = x >= can ? p[x - can] : 0
      const pr = t === 0 ? 0 : t === 1 ? a : t === 2 ? b : t === 3 ? (a + b) >> 1 : (() => { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c })()
      o[x] = (f[x] - pr) & 255
    }
    crudo.push(Buffer.from([t]), o)
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(ancho, 0); ih.writeUInt32BE(alto, 4); ih[8] = 8; ih[9] = color
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(Buffer.concat(crudo))), trozo('IEND', Buffer.alloc(0))])
}

describe('fila 13 · la cobertura del recorte (lector de PNG propio)', () => {
  it('PNG REAL de ffmpeg (RGBA, filtros mixtos por fila): un círculo de radio 30 en 96×128 = 2809 píxeles', () => {
    expect(coberturaDelPng(fs.readFileSync(path.join(FIX, 'recorte-circulo-96x128-ffmpeg-mixto.png')))).toBeCloseTo(2809 / (96 * 128), 6)
  })
  it('PNG REAL de ffmpeg (gris + alfa, Paeth): las primeras 24 columnas = 25 %', () => {
    expect(coberturaDelPng(fs.readFileSync(path.join(FIX, 'recorte-gris-96x128-ffmpeg-paeth.png')))).toBeCloseTo(0.25, 6)
  })
  it('los 5 filtros, cada uno solo y mezclados, dan la misma cobertura exacta', () => {
    const alfa = (x: number, y: number) => ((x - 20) ** 2 + (y - 15) ** 2 < 144 ? 255 : 0)
    let esperado = 0
    for (let y = 0; y < 31; y++) for (let x = 0; x < 41; x++) if (alfa(x, y) > ALFA_MINIMO) esperado++
    for (const filtros of [[0], [1], [2], [3], [4], [0, 1, 2, 3, 4], [4, 3, 2, 1]]) {
      expect(coberturaDelPng(pngConFiltros(41, 31, alfa, filtros))).toBeCloseTo(esperado / (41 * 31), 9)
      expect(coberturaDelPng(pngConFiltros(41, 31, alfa, filtros, 4))).toBeCloseTo(esperado / (41 * 31), 9)
    }
  })
  it('el borde suave: solo cuenta lo que pasa de ALFA_MINIMO', () => {
    expect(coberturaDelPng(pngConFiltros(10, 10, (x) => (x < 5 ? ALFA_MINIMO : ALFA_MINIMO + 1), [0]))).toBe(0.5)
  })
  it('con el codificador de la oficina: todo transparente = 0, todo opaco (sin canal alfa) = 1', () => {
    expect(coberturaDelPng(codificarPng({ ancho: 8, alto: 8, datos: new Uint8Array(8 * 8 * 4) } as never))).toBe(0)
    expect(coberturaDelPng(codificarPng({ ancho: 8, alto: 8, datos: new Uint8Array(8 * 8 * 4).fill(255) } as never))).toBe(1)
  })
  it('lo que no es PNG, o viene roto, no da número', () => {
    const bueno = pngConFiltros(8, 8, () => 255, [0])
    for (const x of [Buffer.alloc(0), Buffer.from('hola mundo, no soy un png de verdad'), bueno.subarray(0, 40), Buffer.concat([Buffer.from('xxxxxxxx'), bueno.subarray(8)])]) expect(coberturaDelPng(x)).toBeNull()
    const filtroMalo = pngConFiltros(8, 8, () => 255, [0]); const ih = filtroMalo.indexOf('IDAT')
    const crudo = zlib.inflateSync(filtroMalo.subarray(ih + 4, filtroMalo.length - 16)); crudo[0] = 9
    const d = zlib.deflateSync(crudo); const l = Buffer.alloc(4); l.writeUInt32BE(d.length)
    expect(coberturaDelPng(Buffer.concat([filtroMalo.subarray(0, ih - 4), l, Buffer.from('IDAT'), d, Buffer.alloc(4), trozo('IEND', Buffer.alloc(0))]))).toBeNull()
  })
})

// ── fal falso con la forma real de la cola ──────────────────────────────────────────────────────
const GLB = Buffer.concat([Buffer.from('glTF'), Buffer.alloc(60, 1)])
const COLA = 'https://queue.fal.run/tripo3d/h3.1/requests/req-1'
type Paso = { url: RegExp; status?: number; json?: unknown; cuerpo?: Buffer }
function falFalso(guion: Paso[]) {
  const llamadas: Array<{ url: string; init?: RequestInit }> = []
  const f = (async (url: string, init?: RequestInit) => {
    llamadas.push({ url, init })
    const p = guion.find((g) => g.url.test(url))
    if (!p) throw new Error(`llamada no esperada: ${url}`)
    if (p.cuerpo) return new Response(new Uint8Array(p.cuerpo), { status: p.status ?? 200 })
    return new Response(JSON.stringify(p.json ?? {}), { status: p.status ?? 200, headers: { 'content-type': 'application/json' } })
  }) as unknown as typeof fetch
  return { f, llamadas }
}
const ENVIO: Paso = { url: /^https:\/\/queue\.fal\.run\/tripo3d\/h3\.1\/image-to-3d$/, json: { request_id: 'req-1', status_url: `${COLA}/status`, response_url: COLA } }
const LISTO: Paso = { url: /\/status$/, json: { status: 'COMPLETED' } }
const RESULTADO: Paso = { url: /requests\/req-1$/, json: { model_mesh: { url: 'https://v3.fal.media/files/zebra/modelo.glb', content_type: 'model/gltf-binary', file_name: 'modelo.glb' } } }
const BAJADA: Paso = { url: /^https:\/\/v3\.fal\.media\//, cuerpo: GLB }

function deps(f: typeof fetch, extra: Partial<DepsDelModelo3d> = {}): DepsDelModelo3d {
  let t = 0
  return {
    fetch: f, llaveFal: 'llave-de-prueba',
    subir: async (ruta) => ({ ok: true, url: `https://almacen.test/${ruta}` }),
    fotoPropia: async (c, id) => (c === 'cli-1' && id === 'foto-propia' ? { ok: true, url: 'https://almacen.test/foto.jpg' } : { ok: false, error: 'la foto no es propia de este cliente' }),
    dormir: async () => { t += 5000 }, ahora: () => t,
    ...extra,
  }
}
const PNG = pngConFiltros(4, 4, () => 255, [0])

describe('fila 13 · crear: el 3D en la cola de fal', () => {
  it('camino feliz: envía a la cola con la entrada del catálogo, espera, lee el resultado y baja el GLB · cobra el precio de lista', async () => {
    const { f, llamadas } = falFalso([ENVIO, { url: /\/status$/, json: { status: 'IN_QUEUE' } }, RESULTADO, BAJADA])
    let preguntas = 0
    const f2 = (async (u: string, i?: RequestInit) => (/\/status$/.test(u) && ++preguntas >= 3 ? new Response(JSON.stringify({ status: 'COMPLETED' })) : f(u, i))) as unknown as typeof fetch
    const r = await puertoDelModelo3d(deps(f2)).crear({ png: PNG, modelo: 'tripo-h3.1' })
    expect(r).toEqual({ ok: true, glb: GLB, costo_usd: 0.3 })
    const envio = llamadas.find((l) => /image-to-3d$/.test(l.url))!
    expect(envio.init?.method).toBe('POST')
    expect((envio.init?.headers as Record<string, string>)['X-Fal-No-Retry']).toBe('1')
    expect((envio.init?.headers as Record<string, string>).Authorization).toBe('Key llave-de-prueba')
    const cuerpo = JSON.parse(String(envio.init?.body))
    expect(cuerpo.image_url).toMatch(/^https:\/\/almacen\.test\/modelo-3d\/recortes\/.+\.png$/)
    expect(cuerpo).toMatchObject({ texture: true, texture_quality: 'standard', face_limit: 300_000 })
    expect(preguntas).toBe(3)
  })
  it('Hunyuan usa SU campo de imagen y cobra su precio', async () => {
    const { f, llamadas } = falFalso([{ ...ENVIO, url: /hunyuan-3d\/v3\.1\/pro\/image-to-3d$/ }, LISTO, RESULTADO, BAJADA])
    const r = await puertoDelModelo3d(deps(f)).crear({ png: PNG, modelo: 'hunyuan-3d-v3.1-pro' })
    expect(r).toMatchObject({ ok: true, costo_usd: modeloDe3D('hunyuan-3d-v3.1-pro')!.precio.normal })
    expect(JSON.parse(String(llamadas[0].init?.body)).input_image_url).toBeDefined()
  })
  it('Meshy 6 (5–10 min) no cabe en la espera del paso: se rechaza SIN enviar, US$ 0', async () => {
    expect(MODELOS_QUE_NO_CABEN).toContain('meshy-6')
    const { f, llamadas } = falFalso([])
    const r = await puertoDelModelo3d(deps(f)).crear({ png: PNG, modelo: 'meshy-6' })
    expect(r).toMatchObject({ ok: false, costo_usd: 0 })
    expect(llamadas).toHaveLength(0)
  })
  it('un modelo que no está en el catálogo no se envía', async () => {
    const { f, llamadas } = falFalso([])
    expect(await puertoDelModelo3d(deps(f)).crear({ png: PNG, modelo: 'otro' })).toMatchObject({ ok: false, costo_usd: 0 })
    expect(llamadas).toHaveLength(0)
  })
})

describe('fila 13 · crear: sabotajes (fallan limpio, con el porqué y lo cobrado)', () => {
  const casos: Array<[string, Paso[], Partial<DepsDelModelo3d>, RegExp, number]> = [
    ['el almacén no sube el recorte → no se envía nada', [], { subir: async () => ({ ok: false, error: 'OFICINA_BUCKET no configurado' }) }, /no se pudo subir el recorte.*OFICINA_BUCKET/, 0],
    ['fal 401 (llave mala) al enviar → no cobra', [{ ...ENVIO, status: 401, json: { detail: 'Unauthorized' } }], {}, /^fal 401/, 0],
    ['fal 500 al enviar → no cobra', [{ ...ENVIO, status: 500, json: {} }], {}, /^fal 500/, 0],
    ['envío sin request_id → no cobra', [{ ...ENVIO, json: { ok: true } }], {}, /sin request_id/, 0],
    ['COMPLETED con error → cobra el intento', [ENVIO, { url: /\/status$/, json: { status: 'COMPLETED', error: 'imagen inválida', error_type: 'validation' } }], {}, /^fal: validation · imagen inválida/, 0.3],
    ['el estado responde 500 → cobra el intento', [ENVIO, { url: /\/status$/, status: 500, json: {} }], {}, /al preguntar el estado/, 0.3],
    ['el resultado responde 404 → cobra', [ENVIO, LISTO, { ...RESULTADO, status: 404, json: {} }], {}, /al leer el resultado/, 0.3],
    ['el resultado sin archivo 3D → cobra', [ENVIO, LISTO, { ...RESULTADO, json: { seed: 3 } }], {}, /sin archivo 3D/, 0.3],
    ['el GLB viene de una dirección ajena a fal → NO se baja', [ENVIO, LISTO, { ...RESULTADO, json: { model_glb: { url: 'https://evilfal.media/x.glb' } } }], {}, /ajena a fal/, 0.3],
    ['la bajada del GLB da 403 → cobra', [ENVIO, LISTO, RESULTADO, { ...BAJADA, status: 403, cuerpo: Buffer.from('no') }], {}, /HTTP 403/, 0.3],
    ['lo que baja no es un GLB → cobra', [ENVIO, LISTO, RESULTADO, { ...BAJADA, cuerpo: Buffer.from('<html>error</html>') }], {}, /no es un GLB/, 0.3],
    ['la red se cae a mitad (lanza) → no revienta, cobra', [ENVIO], {}, /llamada no esperada/, 0.3],
  ]
  for (const [nombre, guion, extra, error, cobro] of casos) {
    it(nombre, async () => {
      const { f } = falFalso(guion)
      const r = await puertoDelModelo3d(deps(f, extra)).crear({ png: PNG, modelo: 'tripo-h3.1' })
      expect(r.ok).toBe(false)
      if (!r.ok) { expect(r.error).toMatch(error); expect(r.costo_usd).toBe(cobro) }
    })
  }
  it('fal no termina: corta al tope de espera y dice el pedido (cobra el intento)', async () => {
    const { f, llamadas } = falFalso([ENVIO, { url: /\/status$/, json: { status: 'IN_PROGRESS' } }])
    const r = await puertoDelModelo3d(deps(f, { topeMs: 20_000 })).crear({ png: PNG, modelo: 'tripo-h3.1' })
    expect(r).toMatchObject({ ok: false, costo_usd: 0.3 })
    if (!r.ok) expect(r.error).toMatch(/no terminó en 20 s \(pedido req-1\)/)
    expect(llamadas.filter((l) => /\/status$/.test(l.url)).length).toBe(5)
  })
  it('un GLB que pasa del tope de tamaño no se devuelve', async () => {
    const gordo = Buffer.alloc(TOPE_DEL_GLB_BYTES + 1); gordo.write('glTF')
    const { f } = falFalso([ENVIO, LISTO, RESULTADO, { ...BAJADA, cuerpo: gordo }])
    const r = await puertoDelModelo3d(deps(f)).crear({ png: PNG, modelo: 'tripo-h3.1' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/el GLB pesa/)
  })
  it('solo se acepta bajar del almacén de fal', () => {
    for (const u of ['https://v3.fal.media/files/a.glb', 'https://fal.media/files/a.glb', 'https://storage.fal.run/a.glb']) expect(DE_FAL.test(u)).toBe(true)
    for (const u of ['http://v3.fal.media/a.glb', 'https://evilfal.media/a.glb', 'https://fal.media.evil.com/a.glb', 'https://x.com/?u=https://fal.media/', 'https://user@fal.media/a']) expect(DE_FAL.test(u)).toBe(false)
  })
})

// el quitafondos de fal (BiRefNet v2), con la forma de su doc (02-ene): envío a `fal-ai/birefnet/v2`, resultado `{ image: { url, content_type, width, height } }`
const COLA_R = 'https://queue.fal.run/fal-ai/birefnet/requests/rec-1'
const RECORTE_PNG = pngConFiltros(10, 10, (x) => (x < 3 ? 255 : 0), [0, 4])
const R_ENVIO: Paso = { url: /^https:\/\/queue\.fal\.run\/fal-ai\/birefnet\/v2$/, json: { request_id: 'rec-1', status_url: `${COLA_R}/status`, response_url: COLA_R } }
const R_LISTO: Paso = { url: /birefnet\/requests\/rec-1\/status$/, json: { status: 'COMPLETED' } }
const R_RES: Paso = { url: /birefnet\/requests\/rec-1$/, json: { image: { file_name: 'birefnet-output.png', content_type: 'image/png', height: 10, width: 10, url: 'https://v3.fal.media/files/koala/recorte.png' } } }
const R_BAJA: Paso = { url: /^https:\/\/v3\.fal\.media\/files\/koala\//, cuerpo: RECORTE_PNG }
const FOTO = { client_id: 'cli-1', foto_id: 'foto-propia' }

describe('fila 13 · quitarFondo: la foto PROPIA → el quitafondos de fal → la cobertura', () => {
  it('camino feliz: envía la dirección de la foto propia con la entrada fija, baja el PNG, cuenta 3 de 10 columnas = 30 % y anota US$ 0,02', async () => {
    const { f, llamadas } = falFalso([R_ENVIO, R_LISTO, R_RES, R_BAJA])
    const r = await puertoDelModelo3d(deps(f)).quitarFondo(FOTO)
    expect(r).toEqual({ ok: true, png: RECORTE_PNG, cobertura: 0.3, costo_usd: COSTO_DEL_RECORTE_USD })
    expect(COSTO_DEL_RECORTE_USD).toBe(0.02)
    const envio = llamadas[0]
    expect((envio.init?.headers as Record<string, string>)['X-Fal-No-Retry']).toBe('1')
    expect(JSON.parse(String(envio.init?.body))).toEqual({ image_url: 'https://almacen.test/foto.jpg', ...ENTRADA_DEL_RECORTE })
    expect(ENTRADA_DEL_RECORTE).toEqual({ model: 'General Use (Light)', operating_resolution: '1024x1024', output_format: 'png', refine_foreground: true })
  })
  it('una foto que no es propia de ESE cliente no llega al quitafondos (US$ 0, ninguna llamada)', async () => {
    const { f, llamadas } = falFalso([R_ENVIO, R_LISTO, R_RES, R_BAJA])
    for (const [c, id] of [['cli-2', 'foto-propia'], ['cli-1', 'foto-de-la-competencia'], ['cli-1', '']]) expect(await puertoDelModelo3d(deps(f)).quitarFondo({ client_id: c, foto_id: id })).toMatchObject({ ok: false, costo_usd: 0 })
    expect(llamadas).toHaveLength(0)
  })
  const casos: Array<[string, Paso[], RegExp, number]> = [
    ['fal rechaza el envío (401) → no cobra', [{ ...R_ENVIO, status: 401, json: { detail: 'Unauthorized' } }], /^el quitafondos: fal 401/, 0],
    ['COMPLETED con error → cobra el intento', [R_ENVIO, { ...R_LISTO, json: { status: 'COMPLETED', error: 'no image', error_type: 'validation' } }], /^el quitafondos: fal: validation/, 0.02],
    ['el resultado sin imagen → cobra', [R_ENVIO, R_LISTO, { ...R_RES, json: { mask_image: null } }], /terminó sin imagen/, 0.02],
    ['la imagen viene de una dirección ajena → no se baja', [R_ENVIO, R_LISTO, { ...R_RES, json: { image: { url: 'https://otro.sitio/r.png' } } }], /el recorte viene de una dirección ajena a fal/, 0.02],
    ['la bajada da 404 → cobra', [R_ENVIO, R_LISTO, R_RES, { ...R_BAJA, status: 404, cuerpo: Buffer.from('x') }], /no se pudo bajar el recorte \(HTTP 404\)/, 0.02],
    ['lo bajado no es PNG → cobra', [R_ENVIO, R_LISTO, R_RES, { ...R_BAJA, cuerpo: Buffer.from('\xff\xd8 jpeg') }], /no es un PNG legible/, 0.02],
    ['la red se cae a mitad → no revienta, cobra', [R_ENVIO], /llamada no esperada/, 0.02],
  ]
  for (const [nombre, guion, error, cobro] of casos) {
    it(nombre, async () => {
      const r = await puertoDelModelo3d(deps(falFalso(guion).f)).quitarFondo(FOTO)
      expect(r.ok).toBe(false)
      if (!r.ok) { expect(r.error).toMatch(error); expect(r.costo_usd).toBe(cobro) }
    })
  }
  it('si la base lanza, no revienta y no cobra', async () => {
    const r = await puertoDelModelo3d(deps(falFalso([]).f, { fotoPropia: async () => { throw new Error('base caída') } })).quitarFondo(FOTO)
    expect(r).toEqual({ ok: false, error: 'base caída', costo_usd: 0 })
  })
})

// ── la foto propia en la base (adaptador real, base falsa con la forma del cliente de Supabase) ─────────────
import { fotoPropiaDelCliente } from '../adaptadores'
import REAL from '../__fixtures__/mesa-reel-olon-57101e2a-fotos-real.json'

/** la primera foto PROPIA de un registro real de la mesa (18-nov): la forma exacta de la fila de `client_social_images` */
const FILA_REAL = (() => {
  const buscar = (x: unknown): Record<string, unknown> | null => {
    if (Array.isArray(x)) { for (const y of x) { const r = buscar(y); if (r) return r } return null }
    if (x && typeof x === 'object') { const o = x as Record<string, unknown>; if (o.owner_role === 'propio' && typeof o.url === 'string' && typeof o.id === 'string') return o; for (const v of Object.values(o)) { const r = buscar(v); if (r) return r } }
    return null
  }
  return buscar(REAL)!
})()
const CLIENTE_REAL = /client-social-images\/([0-9a-f-]{36})\//.exec(String(FILA_REAL.url))![1]

function baseFalsa(filas: Array<Record<string, unknown>>, error?: string) {
  const filtros: Array<[string, unknown]> = []
  const tablas: string[] = []
  const db = {
    from(t: string) {
      tablas.push(t)
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => { filtros.push([c, v]); return q },
        limit: async () => (error ? { data: null, error: { message: error } } : { data: filas.filter((f) => filtros.every(([c, v]) => f[c] === v)), error: null }),
      }
      return q
    },
    rpc: () => { throw new Error('no') },
  }
  return { db: db as never, filtros, tablas }
}

describe('fila 13 · fotoPropiaDelCliente: la regla del origen de la oficina, sobre una fila REAL', () => {
  const propia = { ...FILA_REAL, client_id: CLIENTE_REAL }
  it('la foto propia del cliente → su dirección; filtra por cliente Y por id en client_social_images', async () => {
    const b = baseFalsa([propia])
    expect(await fotoPropiaDelCliente(b.db, CLIENTE_REAL, String(FILA_REAL.id))).toEqual({ ok: true, url: FILA_REAL.url })
    expect(b.tablas).toEqual(['client_social_images'])
    expect(b.filtros).toEqual([['client_id', CLIENTE_REAL], ['id', FILA_REAL.id]])
  })
  const no: Array<[string, Record<string, unknown>]> = [
    ['de la competencia', { owner_role: 'competidor', papel: 'competidor' }],
    ['referencia de estilo', { owner_role: 'referencia', papel: 'referencia' }],
    ['propia por owner_role pero el papel dice competencia (manda el papel)', { papel: 'competidor' }],
    ['una copia de otra', { duplicado_de: 'otra-foto' }],
    ['captura de la web del cliente (clase)', { clase: 'captura_web' }],
    ['captura de la web del cliente (tipo)', { tipo: 'web_captura' }],
    ['sin dirección pública', { url: 'ftp://x/y.jpg' }],
  ]
  for (const [nombre, cambio] of no) {
    it(`NO: ${nombre}`, async () => {
      const r = await fotoPropiaDelCliente(baseFalsa([{ ...propia, ...cambio }]).db, CLIENTE_REAL, String(FILA_REAL.id))
      expect(r.ok).toBe(false)
    })
  }
  it('NO: la misma foto pedida desde OTRO cliente (no aparece en su filtro)', async () => {
    expect((await fotoPropiaDelCliente(baseFalsa([propia]).db, '00000000-0000-0000-0000-000000000000', String(FILA_REAL.id))).ok).toBe(false)
  })
  it('sin cliente o sin foto no consulta; la base con error o que lanza → falla limpio', async () => {
    const b = baseFalsa([propia])
    expect((await fotoPropiaDelCliente(b.db, '', 'x')).ok).toBe(false)
    expect((await fotoPropiaDelCliente(b.db, CLIENTE_REAL, '')).ok).toBe(false)
    expect(b.tablas).toEqual([])
    expect(await fotoPropiaDelCliente(baseFalsa([], 'permiso denegado').db, CLIENTE_REAL, 'x')).toEqual({ ok: false, error: 'fotos: permiso denegado' })
    expect((await fotoPropiaDelCliente({ from: () => { throw new Error('caída') } } as never, CLIENTE_REAL, 'x'))).toEqual({ ok: false, error: 'caída' })
  })
})
