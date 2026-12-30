/**
 * 22-dic · S4-14 (2) · CC3 · la limpieza de voz de las tomas del cliente (DeepFilterNet en el unidor): el paso `limpieza_de_voz`, su lugar en la lista,
 * el registro y el adaptador que lee la respuesta del unidor. Decisión: «Código = medir y aplicar; no decide» (Lenovo 18:24Z). Servicios falsos, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { crearPuertos, leerVozLimpia, type Entorno } from '../adaptadores'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS } from '../plantilla'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import {
  ARTEFACTO_LIMPIEZA_DE_VOZ, AVISO_SIN_CONEXION, conElAudioElegido, conLaLimpiezaDeVoz, FUNCION_LIMPIEZA_DE_VOZ, OMITIDO_APAGADO, OMITIDO_SIN_SONIDO, PASO_LIMPIEZA_DE_VOZ,
  pasoDeLimpiezaDeVoz, type LimpiezaDeVozDelEncargo, type MedidaDeLaToma,
} from '../video/limpieza-de-voz'
import { DbFalsa } from './dbfalsa'

const ALM = 'https://almacen.test/oficina'
const HUELLA = '70775e251eee44c0f2451a1e833326cf8bcbbe304d3e7cd12851e6fce72ef7da'
const clip = (video_id: string, tiene_audio = true, nombre = `${video_id}.mov`) => ({ video_id, nombre, url: `${ALM}/material/${video_id}.mov`, duracion_s: 12, tiene_audio })
const MATERIAL = { clips: [clip('IMG_8546'), clip('IMG_9000', false), clip('reel 2/b'), clip('IMG_8546')] }
const medida = (fondo: number): MedidaDeLaToma => ({ fondo_db: fondo, voz_db: -18, distancia_db: -18 - fondo, picos_del_fondo: 41.3, nota_de_picos: 'orientativo: …' })
const enc = (o: { material?: unknown; dry_run?: boolean } = {}) => ({
  id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false,
  estado_del_motor: { pasos_ejecutados: 2, gasto_usd: 0, artefactos: o.material === undefined ? { material_grabado: { version: 1, datos: MATERIAL } } : { material_grabado: { version: 1, datos: o.material } } },
}) as unknown as Encargo
const PL = (video: Record<string, unknown> = { limpiar_voz: true }) => ({ limites: { tope_encargo_usd: 1, video } }) as unknown as Plantilla

function montar(o: { falla?: Record<string, string | 'lanza'>; guardar?: 'falla' | 'sin-url' } = {}) {
  const pedidos: string[] = []
  const guardados: Array<{ ruta: string; nombres: string[]; tipos: string[] }> = []
  const P = {
    video: {
      async limpiarVoz(p: { url: string }) {
        pedidos.push(p.url)
        const id = p.url.split('/').pop()!.replace('.mov', '')
        const f = o.falla?.[id]
        if (f === 'lanza') throw new Error('se cayó la conexión')
        if (f) return { ok: false as const, error: f }
        return { ok: true as const, version: 'deep-filter 0.5.6', huella: HUELLA, medida: medida(id === 'IMG_8546' ? -28.2 : -32.8), salidas: { suave: Buffer.from(`suave-${id}`), limpia: Buffer.from(`limpia-${id}`) } }
      },
    },
    async guardarArchivos(ruta: string, a: Array<{ nombre: string; bytes: Buffer; tipo: string }>) {
      guardados.push({ ruta, nombres: a.map((x) => x.nombre), tipos: a.map((x) => x.tipo) })
      if (o.guardar === 'falla') return { ok: false as const, error: 'el almacén no responde' }
      const urls = Object.fromEntries(a.map((x) => [x.nombre, `${ALM}/${ruta}/${x.nombre}`]))
      if (o.guardar === 'sin-url') delete urls[a[1].nombre]
      return { ok: true as const, urls }
    },
  } as unknown as Puertos
  return { P, pedidos, guardados }
}
const art = (r: { res: { artefacto?: Record<string, unknown> } }) => r.res.artefacto as unknown as LimpiezaDeVozDelEncargo

describe('el paso `limpieza_de_voz`', () => {
  it('🔴 encendido: por cada toma CON sonido (una vez), la medida y las tres salidas; nada = el original; US$ 0', async () => {
    const M = montar()
    const r = await pasoDeLimpiezaDeVoz(M.P, enc(), PL())
    expect(r.res.costo_usd).toBe(0)
    expect(M.pedidos).toEqual([`${ALM}/material/IMG_8546.mov`, `${ALM}/material/reel 2/b.mov`])
    expect(art(r)).toEqual({
      version: 'deep-filter 0.5.6', huella: HUELLA, costo_usd: 0,
      tomas: [
        { toma: 'IMG_8546', nombre: 'IMG_8546.mov', ...medida(-28.2), salidas: { nada: `${ALM}/material/IMG_8546.mov`, suave: `${ALM}/limpieza-de-voz/enc-1/IMG_8546-suave.m4a`, limpia: `${ALM}/limpieza-de-voz/enc-1/IMG_8546-limpia.m4a` } },
        { toma: 'reel 2/b', nombre: 'reel 2/b.mov', ...medida(-32.8), salidas: { nada: `${ALM}/material/reel 2/b.mov`, suave: `${ALM}/limpieza-de-voz/enc-1/reel_2_b-suave.m4a`, limpia: `${ALM}/limpieza-de-voz/enc-1/reel_2_b-limpia.m4a` } },
      ],
    })
    expect(M.guardados).toEqual([
      { ruta: 'limpieza-de-voz/enc-1', nombres: ['IMG_8546-suave.m4a', 'IMG_8546-limpia.m4a'], tipos: ['audio/mp4', 'audio/mp4'] },
      { ruta: 'limpieza-de-voz/enc-1', nombres: ['reel_2_b-suave.m4a', 'reel_2_b-limpia.m4a'], tipos: ['audio/mp4', 'audio/mp4'] },
    ])
  })
  it('🔴 el código NO decide: el artefacto no trae ninguna elección ni nivel por omisión', async () => {
    const r = await pasoDeLimpiezaDeVoz(montar().P, enc(), PL())
    expect(JSON.stringify(art(r))).not.toMatch(/eleccion|elegid|por_omision|recomend/)
  })
  it('🔴 apagado (falta, o cualquier cosa que no sea `true`): no se llama al unidor y queda dicho', async () => {
    for (const v of [{}, { limpiar_voz: 'true' }, { limpiar_voz: 1 }, { limpiar_voz: false }]) {
      const M = montar()
      const r = await pasoDeLimpiezaDeVoz(M.P, enc(), PL(v))
      expect(art(r), JSON.stringify(v)).toEqual({ tomas: [], version: null, huella: null, costo_usd: 0, omitido: OMITIDO_APAGADO })
      expect(M.pedidos).toEqual([])
    }
  })
  it('🔴 sin tomas con sonido (o sin material): pasa de largo', async () => {
    for (const material of [{ clips: [clip('a', false)] }, { clips: [] }, null, { clips: [{ video_id: 'x', tiene_audio: true }] }]) {
      const M = montar()
      const r = await pasoDeLimpiezaDeVoz(M.P, enc({ material }), PL())
      expect(art(r).omitido, JSON.stringify(material)).toBe(OMITIDO_SIN_SONIDO)
      expect(M.pedidos).toEqual([])
    }
  })
  it('🔴 en seco: no se llama al unidor y queda marcado como simulado', async () => {
    const M = montar()
    const r = await pasoDeLimpiezaDeVoz(M.P, enc({ dry_run: true }), PL())
    expect(art(r)).toEqual({ tomas: [], version: null, huella: null, costo_usd: 0, simulado: true })
    expect(M.pedidos).toEqual([])
  })
  it('🔴 el unidor sin el método: las tomas quedan con su sonido original y se avisa', async () => {
    const r = await pasoDeLimpiezaDeVoz({ video: {}, guardarArchivos: async () => ({ ok: true, urls: {} }) } as unknown as Puertos, enc(), PL())
    expect(art(r)).toEqual({ tomas: [], version: null, huella: null, costo_usd: 0, aviso: AVISO_SIN_CONEXION })
  })
  it('🔴 una toma que falla (error o excepción) queda `{ toma, errores }` y las demás siguen; sin ninguna buena, versión y huella en null', async () => {
    const r = await pasoDeLimpiezaDeVoz(montar({ falla: { IMG_8546: 'la toma no trae sonido' } }).P, enc(), PL())
    expect(art(r).tomas[0]).toEqual({ toma: 'IMG_8546', errores: ['no se pudo limpiar: la toma no trae sonido'] })
    expect(art(r).tomas[1]).toMatchObject({ toma: 'reel 2/b', fondo_db: -32.8 })
    expect(art(r).version).toBe('deep-filter 0.5.6')
    const s = await pasoDeLimpiezaDeVoz(montar({ falla: { IMG_8546: 'lanza', 'b': 'DeepFilterNet no pudo limpiar' } }).P, enc(), PL())
    expect(art(s).tomas).toEqual([
      { toma: 'IMG_8546', errores: ['no se pudo limpiar: se cayó la conexión'] },
      { toma: 'reel 2/b', errores: ['no se pudo limpiar: DeepFilterNet no pudo limpiar'] },
    ])
    expect([art(s).version, art(s).huella]).toEqual([null, null])
  })
  it('🔴 si el almacén no guarda las dos versiones, esa toma no ofrece salidas a medias', async () => {
    const r = await pasoDeLimpiezaDeVoz(montar({ guardar: 'falla' }).P, enc(), PL())
    expect(art(r).tomas[0]).toEqual({ toma: 'IMG_8546', errores: ['no se pudo guardar lo limpiado: el almacén no responde'] })
    const s = await pasoDeLimpiezaDeVoz(montar({ guardar: 'sin-url' }).P, enc(), PL())
    expect(art(s).tomas[1]).toEqual({ toma: 'reel 2/b', errores: ['no se pudo guardar lo limpiado: el almacén no devolvió las dos direcciones'] })
  })
})

describe('🔴 por el despacho y la plantilla', () => {
  it('registrado sin gasto; el despacho de video lo corre', async () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_LIMPIEZA_DE_VOZ)
    expect(FUNCIONES_CON_GASTO).not.toContain(FUNCION_LIMPIEZA_DE_VOZ)
    const r = await ejecutarCodigoV(montar().P, enc(), PL(), PASO_LIMPIEZA_DE_VOZ)
    expect(r.res.artefacto).toEqual((await pasoDeLimpiezaDeVoz(montar().P, enc(), PL())).res.artefacto)
    expect(PASO_LIMPIEZA_DE_VOZ).toMatchObject({ funcion: FUNCION_LIMPIEZA_DE_VOZ, tipo: 'codigo', salida_artefacto: ARTEFACTO_LIMPIEZA_DE_VOZ, tope_usd: 0, entrada: ['material_grabado'] })
  })
  it('va justo después de leer el material (antes de las transcripciones), una sola vez; sin ese paso, la lista queda igual; ninguna plantilla viva lo trae', () => {
    const con = conLaLimpiezaDeVoz(VIDEO_GRABADO_BORRADOR.pasos)
    const claves = con.map((p) => p.clave)
    expect(claves.slice(claves.indexOf('leer_material'), claves.indexOf('leer_material') + 3)).toEqual(['leer_material', FUNCION_LIMPIEZA_DE_VOZ, 'transcripciones'])
    expect(con).toHaveLength(VIDEO_GRABADO_BORRADOR.pasos.length + 1)
    expect(conLaLimpiezaDeVoz(con)).toEqual(con)
    const sin = [{ clave: 'abrir', funcion: 'abrir_video' }] as unknown as Paso[]
    expect(conLaLimpiezaDeVoz(sin)).toEqual(sin)
    expect(VIDEO_GRABADO_BORRADOR.pasos.some((p) => p.funcion === FUNCION_LIMPIEZA_DE_VOZ)).toBe(false)
  })
})

describe('🔴 lo que devuelve el unidor, leído sin adivinar', () => {
  const b64 = (s: string) => Buffer.from(s).toString('base64')
  const BUENA = { version: 'deep-filter 0.5.6', huella: HUELLA, medida: { fondo_db: -28.2, voz_db: -18.4, distancia_db: 9.8, picos_del_fondo: 41.3, nota_de_picos: 'orientativo' }, salidas: { suave: { tipo: 'audio/mp4', base64: b64('S') }, limpia: { tipo: 'audio/mp4', base64: b64('L') } } }
  it('una respuesta completa: la medida y las dos versiones en bytes', () => {
    const r = leerVozLimpia(BUENA)
    expect(r).toEqual({ ok: true, version: 'deep-filter 0.5.6', huella: HUELLA, medida: BUENA.medida, salidas: { suave: Buffer.from('S'), limpia: Buffer.from('L') } })
    expect(leerVozLimpia({ ...BUENA, medida: { ...BUENA.medida, picos_del_fondo: null } })).toMatchObject({ ok: true, medida: { picos_del_fondo: null } })
  })
  it('lo incompleto o raro es error con su motivo', () => {
    const casos: Array<[Record<string, unknown>, RegExp]> = [
      [{ ...BUENA, medida: { ...BUENA.medida, fondo_db: 'mucho' } }, /medida incompleta/],
      [{ ...BUENA, medida: { ...BUENA.medida, voz_db: undefined } }, /medida incompleta/],
      [{ ...BUENA, medida: { ...BUENA.medida, distancia_db: Number.NaN } }, /medida incompleta/],
      [{ ...BUENA, medida: { ...BUENA.medida, picos_del_fondo: 'x' } }, /medida incompleta/],
      [{ ...BUENA, salidas: { ...BUENA.salidas, suave: { tipo: 'audio/wav', base64: b64('S') } } }, /dos versiones/],
      [{ ...BUENA, salidas: { ...BUENA.salidas, limpia: { tipo: 'audio/mp4', base64: '' } } }, /dos versiones/],
      [{ ...BUENA, salidas: { suave: BUENA.salidas.suave } }, /dos versiones/],
      [{ ...BUENA, huella: 'abc' }, /qué versión/],
      [{ ...BUENA, version: undefined }, /qué versión/],
    ]
    for (const [j, motivo] of casos) expect(leerVozLimpia(j), JSON.stringify(j).slice(0, 120)).toEqual({ ok: false, error: expect.stringMatching(motivo) })
  })
  it('el adaptador llama a POST /video/limpiar-voz del corredor, con la llave interna, y pasa el motivo de un rechazo', async () => {
    const ENV = { baseUrl: 'https://app.test', internalKey: 'k-interna', runnerUrl: 'https://corredor.test/', bucket: 'oficina-test' } as unknown as Entorno
    const vistas: Array<{ url: string; init?: RequestInit }> = []
    let respuesta: Response = Response.json(BUENA)
    const f = (async (url: string, init?: RequestInit) => { vistas.push({ url, init }); return respuesta }) as unknown as typeof fetch
    const v = crearPuertos(new DbFalsa() as never, ENV, f).video!
    expect(await v.limpiarVoz!({ url: `${ALM}/material/a.mov` })).toMatchObject({ ok: true, version: 'deep-filter 0.5.6' })
    expect(vistas[0].url).toBe('https://corredor.test/video/limpiar-voz')
    expect((vistas[0].init!.headers as Record<string, string>)['x-internal-auth']).toBe('k-interna')
    expect(JSON.parse(String(vistas[0].init!.body))).toEqual({ url: `${ALM}/material/a.mov` })
    respuesta = Response.json({ error: 'no_se_pudo_limpiar', detail: 'la toma no trae sonido' }, { status: 502 })
    expect(await v.limpiarVoz!({ url: 'x' })).toEqual({ ok: false, error: 'la toma no trae sonido' })
    const sin = crearPuertos(new DbFalsa() as never, { ...ENV, runnerUrl: '' } as Entorno, f).video!
    expect(await sin.limpiarVoz!({ url: 'x' })).toEqual({ ok: false, error: expect.stringMatching(/RAILWAY_AGENT_RUNNER_URL/) })
  })
})

describe('🔴 tramo C · la voz elegida en el pedido del unidor', () => {
  const A = `${ALM}/material/a.mov`, B = `${ALM}/material/b.mov`
  const elegidas = { [A]: `${ALM}/limpieza-de-voz/enc-1/a-limpia.m4a` }
  it('solo los cortes (con `desde`) de una toma elegida llevan `audio`; lo demás queda igual, sin la clave', () => {
    const clips = [{ url: A, desde: 2, segundos: 3 }, { url: B, desde: 0, segundos: 2 }, { url: A, segundos: 2 }, { url: A, desde: 9, segundos: 1 }]
    expect(conElAudioElegido(clips, elegidas)).toEqual([
      { url: A, desde: 2, segundos: 3, audio: elegidas[A] }, { url: B, desde: 0, segundos: 2 }, { url: A, segundos: 2 }, { url: A, desde: 9, segundos: 1, audio: elegidas[A] },
    ])
    expect(Object.keys(conElAudioElegido(clips, elegidas)[1])).not.toContain('audio')
  })
  it('sin elección, vacía o rara (no texto, heredada del prototipo): nada cambia', () => {
    const clips = [{ url: 'toString', desde: 0, segundos: 2 }, { url: A, desde: 0, segundos: 2 }]
    expect(conElAudioElegido(clips, {})).toEqual(clips)
    expect(conElAudioElegido(clips, { [A]: '' })).toEqual(clips)
    expect(conElAudioElegido(clips, { [A]: 7 } as unknown as Record<string, string>)).toEqual(clips)
  })
  it('el adaptador manda el `audio` de cada clip al unidor tal cual', async () => {
    const ENV = { baseUrl: 'https://app.test', internalKey: 'k-interna', runnerUrl: 'https://corredor.test', bucket: 'oficina-test' } as unknown as Entorno
    let cuerpo: Record<string, unknown> = {}
    const f = (async (_u: string, init?: RequestInit) => { cuerpo = JSON.parse(String(init!.body)); return new Response(new Uint8Array([1]), { headers: { 'content-type': 'video/mp4' } }) }) as unknown as typeof fetch
    const clips = conElAudioElegido([{ url: A, desde: 2, segundos: 3 }, { url: B, desde: 0, segundos: 2 }], elegidas)
    expect(await crearPuertos(new DbFalsa() as never, ENV, f).video!.unir!({ clips, relacion: '9:16', resolucion: '720p' })).toMatchObject({ ok: true })
    expect(cuerpo.clips).toEqual([{ url: A, desde: 2, segundos: 3, audio: elegidas[A] }, { url: B, desde: 0, segundos: 2 }])
  })
})
