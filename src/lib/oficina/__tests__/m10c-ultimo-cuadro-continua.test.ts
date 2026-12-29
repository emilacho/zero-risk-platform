/**
 * 22-dic · Sprint 3 · M10 (c) (CC1) · «último cuadro de un plano = inicio del siguiente cuando la escena sigue» (Emilio 21-dic 21:30Z) · respuesta de Lenovo
 * (ORDEN 22-dic 07:22Z): «A, el último cuadro REAL del clip anterior (literal de Emilio), con B como respaldo si el anterior falla».
 * Interruptor `limites.video.ultimo_cuadro_continua` (solo `true` exacto). US$ 0: todo con puertos falsos.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { rutaDeFfmpeg } from '@/lib/portero-alimenta/videos-del-cerebro'
import { VOZ_DEL_GANCHO, convencionDelGuion } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { conAvisosDeContinuidad, primerCuadroDelEslabon, sondearPlanos, sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { traducirGuion } from '../video/guion'
import { cotizarYEnviar } from '../video/motor-planos'
import { conPrimerCuadro, huellaDelClip, pedidosPorPlano, type PedidoDePlano } from '../video/planos'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import { clipAnteriorDe, eslabonesDeLaCadena, esperaEnLaCadena, LINEA_DE_CONTINUIDAD_DE_LA_HOJA, plazoDeLaCadena, queHacerConElEslabon, respaldoDelEslabon, ultimoCuadroContinuaEncendido } from '../video/continuidad'
import { argumentosDelUltimoCuadro, esJpeg, sacarUltimoCuadro } from '../video/ultimo-cuadro'
import { crearPuertos } from '../adaptadores'
import { DbFalsa } from './dbfalsa'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, enCurso, fallo, hecho, PLANTILLA_B } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
// o3 (CC6) · un plano que continúa pero no tiene primer cuadro y lleva fichas de personajes: el motor lo recibe así de pedidosPorPlano (solo cuando la prueba lo pide)
const FICHAS = vi.hoisted(() => ({ en: [] as number[] }))
vi.mock('../video/planos', async (orig) => {
  const m = await orig<typeof import('../video/planos')>()
  return { ...m, pedidosPorPlano: (o: Parameters<typeof m.pedidosPorPlano>[0]) => { const r = m.pedidosPorPlano(o); if (r.ok && FICHAS.en.length) r.pedidos = r.pedidos.map((x) => (FICHAS.en.includes(x.n) ? { ...x, fotos: [], referencias: ['https://x/ficha.png'] } : x)); return r } }
})
// a01 (CC7) · el sacador real, espiado: el adaptador debe pasarle el segundo del corte (las demás pruebas lo usan tal cual)
vi.mock('../video/ultimo-cuadro', async (orig) => {
  const m = await orig<typeof import('../video/ultimo-cuadro')>()
  return { ...m, sacarUltimoCuadro: vi.fn(m.sacarUltimoCuadro) }
})
const PLANO = (n: number, t: string, se_ve: string, continua?: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...(continua ? [`Continúa: ${continua}`] : [])]
const HOJA = (c: [string?, string?, string?] = [undefined, 'sí', 'sí']) => [
  ...PLANO(1, '0–4 s', 'el pan sale del horno', c[0]), ...PLANO(2, '4–8 s', 'una mano parte el pan', c[1]), ...PLANO(3, '8–12 s', 'la mesa puesta', c[2]),
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join(SALTO)
const BRIEF = { formato: 'reel', red: 'Instagram' } as never

describe('M10 (c) · el interruptor y la hoja', () => {
  it('🔴 solo `limites.video.ultimo_cuadro_continua: true` exacto', () => {
    expect(ultimoCuadroContinuaEncendido({ video: { ultimo_cuadro_continua: true } })).toBe(true)
    for (const x of [undefined, null, {}, { video: {} }, { video: { ultimo_cuadro_continua: 'true' } }, { video: { ultimo_cuadro_continua: 1 } }, { ultimo_cuadro_continua: true }]) expect(ultimoCuadroContinuaEncendido(x), JSON.stringify(x)).toBe(false)
    expect(parametrosDelVideo({ limites: { video: { ultimo_cuadro_continua: true } } } as never).ultimo_cuadro_continua).toBe(true)
    expect('ultimo_cuadro_continua' in parametrosDelVideo({ limites: { video: { ultimo_cuadro_continua: 'true' } } } as never)).toBe(false)
  })
  it('🔴 la mesa recibe la línea «Continúa» en la hoja solo con el interruptor (una pieza y varias propuestas)', () => {
    for (const propuestas of [1, 2]) {
      const base = { ...parametrosDelVideo({ limites: { video: {} } } as never), propuestas }
      expect(convencionDelGuion({ ...base, ultimo_cuadro_continua: true }), String(propuestas)).toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
      expect(convencionDelGuion(base), String(propuestas)).not.toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
    }
  })
  it('🔴 la hoja: «Continúa: sí» marca el plano; apagado, se ignora', () => {
    const on = traducirGuion(HOJA(), { ultimoCuadroContinua: true })
    expect(on.ok).toBe(true)
    expect(on.planos.map((p) => p.continua ?? false)).toEqual([false, true, true])
    const off = traducirGuion(HOJA(), {})
    expect(off.planos.some((p) => 'continua' in p)).toBe(false)
  })
  it('🔴 el plano 1 no continúa de nadie; un valor que no es sí/no se avisa y no continúa; «no» no continúa', () => {
    const g = traducirGuion(HOJA(['sí', 'quizás', 'no']), { ultimoCuadroContinua: true })
    expect(g.planos.map((p) => p.continua ?? false)).toEqual([false, false, false])
    expect(g.avisos).toContain('el plano 1 no puede continuar de otro plano: arranca de su propio cuadro')
    expect(g.avisos).toContain('plano 2: «Continúa» va como sí o no; el plano arranca de su propio cuadro')
  })
})

describe('M10 (c) · el pedido por plano', () => {
  const g = traducirGuion(HOJA(), { ultimoCuadroContinua: true })
  it('🔴 con continuidad: cada plano que continúa nombra al anterior y lleva su imagen de cierre (respaldo B) si la hay', () => {
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', continuidad: { cierres: [{ n: 1, url: 'https://x/cierre-1.png' }, { n: 2, url: '  ' }] } })
    if (!r.ok) throw new Error('sin pedido')
    expect(r.pedidos.map((p) => p.continua_de)).toEqual([undefined, 1, 2])
    expect(r.pedidos.map((p) => p.respaldo_de_cierre)).toEqual([undefined, 'https://x/cierre-1.png', undefined])
  })
  it('🔴 sin la opción `continuidad` (interruptor apagado en el motor), nadie espera', () => {
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k' })
    if (!r.ok) throw new Error('sin pedido')
    expect(r.pedidos.some((p) => 'continua_de' in p)).toBe(false)
  })
  it('🔴 conPrimerCuadro: el cuadro nuevo abre el clip, cambia la huella (no se reutiliza un clip pagado con otro arranque)', () => {
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', continuidad: { cierres: [] } })
    if (!r.ok) throw new Error('sin pedido')
    const p = r.pedidos[1]
    const q = conPrimerCuadro(p, 'https://x/ultimo.jpg', 'ultimo_cuadro_del_anterior')
    expect(q).toMatchObject({ fotos: ['https://x/ultimo.jpg'], primer_cuadro: 'ultimo_cuadro_del_anterior', foto_no_hallada: null, continua_de: 1 })
    expect(q.huella).not.toBe(p.huella)
    expect(conPrimerCuadro(p, 'https://x/otro.jpg', 'ultimo_cuadro_del_anterior').huella).not.toBe(q.huella)
  })
})

describe('M10 (c) · las reglas de la cadena (puras)', () => {
  const x = { segundos: 5, cortar_a_s: 4 }
  it('🔴 clipAnteriorDe: listo solo con copia en el almacén; cortado por la unión → el segundo del corte', () => {
    expect(clipAnteriorDe(x, hecho(1), false)).toEqual({ estado: 'listo', video_url: expect.stringMatching(/req-1\.mp4$/), hasta_s: 4 })
    expect(clipAnteriorDe({ segundos: 4, cortar_a_s: 4 }, hecho(1), false)).toMatchObject({ hasta_s: null })
    expect(clipAnteriorDe(x, enCurso, false)).toEqual({ estado: 'en_curso' })
    expect(clipAnteriorDe(x, hecho(1, { simulado: true }), false)).toEqual({ estado: 'en_curso' })
    expect(clipAnteriorDe(x, fallo, false)).toEqual({ estado: 'fallo' })
    expect(clipAnteriorDe(x, hecho(1, { copia: 'solo_proveedor' }), false)).toEqual({ estado: 'fallo' })
    expect(clipAnteriorDe({ ...x, reutilizado: { video_url: 'https://x/pagado.mp4' } } as never, undefined, false)).toEqual({ estado: 'listo', video_url: 'https://x/pagado.mp4', hasta_s: 4 })
    expect(clipAnteriorDe(undefined, undefined, true)).toEqual({ estado: 'en_curso' })
    expect(clipAnteriorDe(undefined, undefined, false)).toBeUndefined()
  })
  it('🔴 queHacerConElEslabon', () => {
    expect(queHacerConElEslabon({ estado: 'listo', video_url: 'u', hasta_s: null })).toBe('abrir')
    expect(queHacerConElEslabon({ estado: 'en_curso' })).toBe('esperar')
    expect(queHacerConElEslabon({ estado: 'fallo' })).toBe('abandonar')
    expect(queHacerConElEslabon(undefined)).toBe('abandonar')
  })
  it('🔴 esperaEnLaCadena: no espera el plano sin primer cuadro que lleva fichas de personajes', () => {
    expect(esperaEnLaCadena({ continua_de: 1, fotos: [], referencias: [] })).toBe(true)
    expect(esperaEnLaCadena({ continua_de: 1, fotos: ['f'], referencias: ['r'] })).toBe(true)
    expect(esperaEnLaCadena({ continua_de: 1, fotos: [], referencias: ['r'] })).toBe(false)
    expect(esperaEnLaCadena({ fotos: [], referencias: [] })).toBe(false)
  })
  it('🔴 respaldo B: la imagen de cierre del anterior; sin ella, el de siempre; siempre con aviso', () => {
    expect(respaldoDelEslabon(2, 1, 'sin ffmpeg', 'https://x/c.png')).toEqual({ fuente: 'cierre_del_anterior', url: 'https://x/c.png', aviso: 'plano 2: no se pudo usar el último cuadro real del plano 1 (sin ffmpeg); arrancó de la imagen de cierre del plano 1' })
    expect(respaldoDelEslabon(2, 1, 'sin ffmpeg', undefined)).toMatchObject({ fuente: 'el_de_siempre', aviso: expect.stringContaining('no tiene imagen de cierre') })
  })
  it('🔴 el plazo crece una tanda por eslabón de la cadena más larga', () => {
    expect(eslabonesDeLaCadena([{ n: 1 }, { n: 2, continua_de: 1 }, { n: 3, continua_de: 2 }, { n: 4 }, { n: 5, continua_de: 4 }])).toBe(2)
    expect(eslabonesDeLaCadena([{ n: 1 }, { n: 2 }])).toBe(0)
    expect(plazoDeLaCadena(45, 2)).toBe(135)
    expect(plazoDeLaCadena(45, 0)).toBe(45)
    expect(plazoDeLaCadena(45, 1.5)).toBe(45)
    expect(plazoDeLaCadena(45, -1)).toBe(45)
  })
  it('🔴 los avisos de la cadena se suman al del video', () => {
    expect(conAvisosDeContinuidad(null, undefined)).toBeNull()
    expect(conAvisosDeContinuidad('sonido', ['plano 2: x'])).toBe('sonido · plano 2: x')
    expect(conAvisosDeContinuidad(null, ['a', 'b'])).toBe('a · b')
  })
})

describe('M10 (c) · el último cuadro (ffmpeg inyectado)', () => {
  it('🔴 los argumentos: el segundo del corte si la unión corta el clip; si no, el final del archivo', () => {
    expect(argumentosDelUltimoCuadro('in.mp4', 'out.jpg', 4)).toEqual(['-v', 'error', '-ss', '3.920', '-i', 'in.mp4', '-frames:v', '1', '-q:v', '2', '-y', 'out.jpg'])
    expect(argumentosDelUltimoCuadro('in.mp4', 'out.jpg', null)).toEqual(['-v', 'error', '-sseof', '-0.08', '-i', 'in.mp4', '-frames:v', '1', '-q:v', '2', '-y', 'out.jpg'])
    expect(argumentosDelUltimoCuadro('in.mp4', 'out.jpg', 0.05)).toContain('-sseof')
  })
  it('🔴 nunca lanza: ffmpeg que falla o que no deja un JPEG vuelve como causa (la última línea del error, entera)', async () => {
    const lanza = await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: null, ffmpeg: 'ffmpeg', ejecutar: async () => { throw new Error('no existe') } })
    expect(lanza).toEqual({ ok: false, causa: 'no se pudo sacar el último cuadro: no existe' })
    const falla = await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: null, ffmpeg: 'ffmpeg', ejecutar: async () => ({ ok: false, salida: `aviso uno${SALTO}clip.mp4: Invalid data found when processing input${SALTO}` }) })
    expect(falla).toEqual({ ok: false, causa: 'ffmpeg no pudo sacar el último cuadro (clip.mp4: Invalid data found when processing input)' })
    const vacio = await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: null, ffmpeg: 'ffmpeg', ejecutar: async () => ({ ok: true, salida: '' }) })
    expect(vacio).toEqual({ ok: false, causa: 'ffmpeg no dejó el último cuadro' })
    expect(await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: null, ffmpeg: null })).toEqual({ ok: false, causa: 'ffmpeg no está disponible en este servidor' })
  })
  it('🔴 un JPEG liso (escena oscura, menos de 1 KB) vale; lo que no empieza como JPEG, no', () => {
    expect(esJpeg(Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(400)]))).toBe(true)
    expect(esJpeg(Buffer.concat([Buffer.from('89504e47', 'hex'), Buffer.alloc(4000)]))).toBe(false)
    expect(esJpeg(Buffer.from('ffd8ffe0', 'hex'))).toBe(false)
  })
  it('🔴 u3 de CC7 · ffmpeg «sale bien» pero deja un archivo que no es JPEG (un PNG): ok:false con su causa, nunca un primer cuadro roto', async () => {
    // el ejecutar falso escribe en la salida (el último argumento) lo que se le da: así se prueba la revisión de `sacarUltimoCuadro`, no solo `esJpeg`
    const deja = (b: Buffer) => async (_ff: string, args: string[]) => { writeFileSync(args[args.length - 1], b); return { ok: true as const, salida: '' } }
    const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(4000)])
    expect(await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: 2, ffmpeg: 'ffmpeg', ejecutar: deja(png) })).toEqual({ ok: false, causa: 'el último cuadro no salió como imagen' })
    // control: el mismo ejecutar con un JPEG sí lo entrega, con sus bytes
    const jpg = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(400)])
    expect(await sacarUltimoCuadro({ bytes: Buffer.from('mp4'), hasta_s: 2, ffmpeg: 'ffmpeg', ejecutar: deja(jpg) })).toEqual({ ok: true, bytes: jpg })
  })
  const ff = process.env.FFMPEG_PATH || rutaDeFfmpeg()
  it.skipIf(!ff)('🔴 ffmpeg REAL: azul 2 s + rojo 2 s · cortado en el segundo 2 da el último cuadro AZUL; entero, el ROJO', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'm10c-'))
    try {
      const mp4 = join(dir, 'clip.mp4')
      execFileSync(ff!, ['-v', 'error', '-f', 'lavfi', '-i', 'color=blue:s=320x240:d=2:r=25', '-f', 'lavfi', '-i', 'color=red:s=320x240:d=2:r=25', '-filter_complex', '[0][1]concat=n=2:v=1:a=0,format=yuv420p', '-y', mp4])
      const color = (jpg: Buffer) => { const f = join(dir, 'c.jpg'); writeFileSync(f, jpg); const rgb = execFileSync(ff!, ['-v', 'error', '-i', f, '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']); return [...rgb.subarray(0, 3)] }
      const bytes = readFileSync(mp4)
      const corte = await sacarUltimoCuadro({ bytes, hasta_s: 2, ffmpeg: ff })
      const entero = await sacarUltimoCuadro({ bytes, hasta_s: null, ffmpeg: ff })
      if (!corte.ok || !entero.ok) throw new Error(JSON.stringify([corte, entero]))
      const [r1, , b1] = color(corte.bytes)
      const [r2, , b2] = color(entero.bytes)
      expect(b1).toBeGreaterThan(200)
      expect(r1).toBeLessThan(50)
      expect(r2).toBeGreaterThan(200)
      expect(b2).toBeLessThan(50)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
})

describe('M10 (c) · el primer cuadro del eslabón (A, o el respaldo B con su aviso)', () => {
  const enc = { id: 'enc1', client_id: 'cli1', dry_run: false } as never
  const ahora = new Date(1_700_000_000_000)
  const p = { n: 2, continua_de: 1, fotos: [], relacion: '9:16', respaldo_de_cierre: 'https://x/cierre-1.png' } as unknown as PedidoDePlano
  const P = (o: { ultimo?: 'ok' | 'falla' | 'sin'; descarga?: boolean; guarda?: boolean; encuadra?: boolean } = {}) => {
    const reg = { descargados: [] as string[], hasta: [] as Array<number | null>, guardados: [] as string[], encuadrados: [] as string[] }
    return {
      reg,
      P: {
        descargar: async (url: string) => { reg.descargados.push(url); if (o.descarga === false) throw new Error('404'); return Buffer.from('mp4') },
        ...(o.ultimo === 'sin' ? {} : { ultimoCuadro: async (_b: Buffer, h: number | null) => { reg.hasta.push(h); return o.ultimo === 'falla' ? { ok: false as const, causa: 'ffmpeg murió' } : { ok: true as const, bytes: Buffer.from('jpg') } } }),
        guardarArchivos: async (ruta: string, a: Array<{ nombre: string }>) => { reg.guardados.push(`${ruta}/${a[0].nombre}`); return o.guarda === false && ruta.endsWith('/continuidad') ? { ok: false as const, error: 'sin espacio' } : { ok: true as const, urls: { [a[0].nombre]: `https://bucket/${ruta}/${a[0].nombre}` } } },
        video: { encuadrar: async (x: { url: string }) => { reg.encuadrados.push(x.url); return o.encuadra === false ? { ok: false as const, error: 'no abre' } : { ok: true as const, bytes: Buffer.from('jpg') } } },
      } as never,
    }
  }
  it('🔴 A: descarga el clip anterior, saca su último cuadro en el segundo del corte y lo guarda en la carpeta de continuidad', async () => {
    const f = P()
    expect(await primerCuadroDelEslabon(f.P, enc, p, 'https://x/clip-1.mp4', 4, ahora)).toEqual({ fuente: 'ultimo_cuadro_real', url: 'https://bucket/oficina/cli1/enc1/continuidad/p2-desde-p1-1700000000000.jpg' })
    expect(f.reg.descargados).toEqual(['https://x/clip-1.mp4'])
    expect(f.reg.hasta).toEqual([4])
    expect(f.reg.encuadrados).toEqual([])
  })
  it('🔴 B: si el cuadro no sale (sin sacador, descarga, ffmpeg o almacén), la imagen de cierre del anterior ENCUADRADA, con la causa en el aviso', async () => {
    for (const [o, causa] of [[{ ultimo: 'sin' }, 'el sacador del último cuadro no está conectado en este entorno'], [{ descarga: false }, 'no se pudo descargar el clip del plano anterior'], [{ ultimo: 'falla' }, 'ffmpeg murió'], [{ guarda: false }, 'no se pudo guardar el cuadro: sin espacio']] as const) {
      const f = P(o)
      const r = await primerCuadroDelEslabon(f.P, enc, p, 'https://x/clip-1.mp4', null, ahora)
      expect(r, causa).toEqual({ fuente: 'cierre_del_anterior', url: expect.stringMatching(/\/encuadres\/p2-1700000000000\.jpg$/), aviso: `plano 2: no se pudo usar el último cuadro real del plano 1 (${causa}); arrancó de la imagen de cierre del plano 1` })
      expect(f.reg.encuadrados, causa).toEqual(['https://x/cierre-1.png'])
    }
  })
  it('🔴 el almacén dice «ok» pero no devuelve la dirección: no se usa una dirección vacía, va al respaldo', async () => {
    const f = P()
    const sinUrl = { ...(f.P as Record<string, unknown>), guardarArchivos: async (ruta: string, a: Array<{ nombre: string }>) => (ruta.endsWith('/continuidad') ? { ok: true as const, urls: {} } : { ok: true as const, urls: { [a[0].nombre]: `https://bucket/${ruta}/${a[0].nombre}` } }) }
    const r = await primerCuadroDelEslabon(sinUrl as never, enc, p, 'u', null, ahora)
    expect(r).toMatchObject({ fuente: 'cierre_del_anterior', aviso: expect.stringContaining('(el almacén no devolvió la dirección del cuadro)') })
  })
  it('🔴 el adaptador real conecta el sacador del último cuadro (con bytes que no son video, vuelve la causa; nunca lanza)', async () => {
    const P = crearPuertos(new DbFalsa(), { baseUrl: 'https://app.test', internalKey: 'k', openaiKey: 'sk', revisorModelo: 'm', revisorPrecioEntrada: 1, revisorPrecioSalida: 1, slackToken: 'x', bucket: 'b' }, (async () => new Response('')) as never)
    expect(typeof P.ultimoCuadro).toBe('function')
    const r = await P.ultimoCuadro!(Buffer.from('no es un video'), null)
    expect(r.ok).toBe(false)
  }, 60_000)
  it('🔴 B sin imagen de cierre, o que no se puede encuadrar: el cuadro de siempre, con aviso', async () => {
    const sinCierre = await primerCuadroDelEslabon(P({ ultimo: 'falla' }).P, enc, { ...p, respaldo_de_cierre: undefined } as PedidoDePlano, 'u', null, ahora)
    expect(sinCierre).toMatchObject({ fuente: 'el_de_siempre', aviso: expect.stringContaining('no tiene imagen de cierre') })
    const noEncuadra = await primerCuadroDelEslabon(P({ ultimo: 'falla', encuadra: false }).P, enc, p, 'u', null, ahora)
    expect(noEncuadra).toMatchObject({ fuente: 'el_de_siempre', aviso: expect.stringMatching(/arrancó de la imagen de cierre del plano 1, pero no se pudo encuadrar \(.*no abre.*\); arrancó de su primer cuadro de siempre$/) })
  })
})

describe('M10 (c) · las propuestas también', () => {
  const md = ['# Propuesta 1 · El horno', 'Concepto: el pan sale', HOJA(), '# Propuesta 2 · La mesa', 'Concepto: la mesa', HOJA()].join(SALTO)
  it('🔴 traducirPropuestas lee «Continúa» solo si se lo piden', () => {
    const on = traducirPropuestas(md, { objetivo: 2, ultimoCuadroContinua: true })
    const off = traducirPropuestas(md, { objetivo: 2 })
    if (!on.ok || !off.ok) throw new Error('sin propuestas')
    expect(on.resultado.propuestas.map((x) => x.guion.planos.map((p) => p.continua ?? false))).toEqual([[false, true, true], [false, true, true]])
    expect(off.resultado.propuestas.some((x) => x.guion.planos.some((p) => p.continua))).toBe(false)
  })
})

describe('M10 (c) · cotizarYEnviar aparta lo que espera', () => {
  it('🔴 cotiza los 3 contra el tope, envía solo el que no espera y le reserva al resto su parte', async () => {
    const b = brazo({ estados: () => enCurso })
    const topes: number[] = []
    const enviar = b.v.enviar.bind(b.v)
    b.v.enviar = async (p) => { topes.push(p.tope_usd); return enviar(p) }
    const planos = [1, 2, 3].map((n) => ({ n, fotos: [], referencias: [], segundos: 4, cortar_a_s: 4, clave: `k${n}`, prompt: 'p', formato: 'reel', resolucion: '720p', relacion: '9:16', ...(n > 1 ? { continua_de: n - 1 } : {}) })) as unknown as PedidoDePlano[]
    const r = await cotizarYEnviar({ video: b.v }, { id: 'e', client_id: 'c', dry_run: false }, planos, 10, 1, esperaEnLaCadena)
    if (!r.ok) throw new Error(JSON.stringify(r))
    expect(b.reg.cotizados).toEqual(['k1', 'k2', 'k3'])
    expect(b.reg.enviados).toEqual(['k1'])
    expect(r.retenidos?.map((x) => x.pedido.n)).toEqual([2, 3])
    expect(r.costo_estimado_usd).toBeCloseTo(3 * 1.06, 6)
    // el tope con que sale el plano 1 ya descuenta lo reservado para el 2 y el 3
    expect(topes).toHaveLength(1)
    expect(topes[0]).toBeCloseTo(10 - 2 * 1.06, 4)
    const sin = await cotizarYEnviar({ video: brazo({ estados: () => enCurso }).v }, { id: 'e', client_id: 'c', dry_run: false }, planos, 10, 1)
    expect(sin.ok && 'retenidos' in sin).toBe(false)
  })
})

// ───────────────────────── el camino ENTERO: la mesa → el pedido → solo el plano 1 sale → el vigía suelta el 2 con el último cuadro del 1 → el 3 con el del 2 → une
const PLANTILLA_M10 = (on = true): Plantilla => ({ ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), ...(on ? { ultimo_cuadro_continua: true } : {}) } } })
async function hastaElBrazoM10(b: ReturnType<typeof brazo>, o: { on?: boolean; ultimoCuadro?: 'ok' | 'falla' | 'sin'; hoja?: string; video?: Record<string, unknown>; seco?: boolean } = {}) {
  const pl = PLANTILLA_M10(o.on !== false)
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: o.video ? { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), ...o.video } } } : pl })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Array<{ clave: string; fotos: string[]; tope_usd: number }> = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { pedidos.push({ clave: p.pedido.clave, fotos: [...(p.pedido.fotos ?? [])], tope_usd: p.tope_usd }); return enviar(p) } }
  const cuadros: Array<number | null> = []
  if (o.ultimoCuadro !== 'sin') M.P.ultimoCuadro = async (_bytes, hasta_s) => { cuadros.push(hasta_s); return o.ultimoCuadro === 'falla' ? { ok: false as const, causa: 'ffmpeg no está' } : { ok: true as const, bytes: Buffer.from('jpg') } }
  else delete M.P.ultimoCuadro
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: o.seco === true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: o.hoja ?? HOJA() }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  const n = Number((ultima.cuerpo.turno as { n?: number } | undefined)?.n)
  const sondear = (min: number) => sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + min * 60_000))
  const envio = () => (M.encargos.get(id)!.estado_del_motor as unknown as { artefactos: { pedido_video: { datos: { envio: Record<string, unknown> } } } }).artefactos.pedido_video.datos.envio
  return { M, id, ultima, pedidos, cuadros, sondear, envio }
}

describe('M10 (c) · por el motor entero (puertos falsos, US$ 0)', () => {
  it('🔴 encendido: sale solo el plano 1; cada vuelta del vigía suelta el siguiente con el último cuadro REAL del anterior; al final une los 3', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, ultima, pedidos, cuadros, sondear, envio } = await hastaElBrazoM10(b)
    expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { esperan_al_anterior: [2, 3], plazo_min: 135 } })
    // los 3 se cotizan (contra el tope) antes de enviar el primero
    expect(b.reg.cotizados.filter((c) => /:v\d+:p\d+$/.test(c)).map((c) => c.split(':').at(-1))).toEqual(['p1', 'p2', 'p3'])
    expect(pedidos).toHaveLength(1)
    expect((envio().en_cadena as unknown[]).length).toBe(2)
    const tope = Number(envio().tope_usd)
    expect(tope).toBeGreaterThan(0)
    // el plano 1 salió con el tope menos lo reservado para el 2 y el 3
    expect(pedidos[0].tope_usd).toBeCloseTo(tope - 2 * 1.06, 4)
    await sondear(5)
    expect(pedidos).toHaveLength(2)
    expect(pedidos[1].fotos).toEqual([expect.stringMatching(new RegExp(`/oficina/${CLIENTE}/${id}/continuidad/p2-desde-p1-\\d+\\.jpg$`))])
    // el plano 2 sale con lo que queda: sin lo del 1 ni lo que sigue reservado para el 3
    expect(pedidos[1].tope_usd).toBeCloseTo(tope - 1.06 - 1.06, 4)
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
    await sondear(10)
    expect(pedidos).toHaveLength(3)
    expect(pedidos[2].fotos[0]).toMatch(/continuidad\/p3-desde-p2-/)
    expect(cuadros).toHaveLength(2)
    expect('en_cadena' in envio()).toBe(false)
    expect(b.reg.uniones).toBe(0)
    await sondear(15)
    expect(b.reg.uniones).toBe(1)
    expect(b.reg.unidos[0]).toHaveLength(3)
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
    expect(JSON.stringify(M.encargos.get(id)!.estado_del_motor)).not.toMatch(/no se pudo usar el último cuadro/)
  })
  it('🔴 apagado: los 3 salen juntos, como hoy', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { ultima, pedidos, envio } = await hastaElBrazoM10(b, { on: false })
    expect(pedidos).toHaveLength(3)
    expect(ultima.cuerpo).toMatchObject({ video: { plazo_min: 45 } })
    expect('en_cadena' in envio()).toBe(false)
  })
  it('🔴 respaldo: sin sacador del último cuadro (o si falla), el plano sale igual con su cuadro de siempre y el aviso queda en el video', async () => {
    for (const modo of ['sin', 'falla'] as const) {
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const { M, id, pedidos, sondear, envio } = await hastaElBrazoM10(b, { ultimoCuadro: modo })
      await sondear(5)
      await sondear(10)
      expect(pedidos.map((p) => p.fotos.some((f) => f.includes('/continuidad/'))), modo).toEqual([false, false, false])
      expect(envio().avisos_de_continuidad, modo).toEqual([expect.stringMatching(/^plano 2: no se pudo usar el último cuadro real del plano 1 \(/), expect.stringMatching(/^plano 3: no se pudo usar el último cuadro real del plano 2 \(/)])
      await sondear(15)
      expect(b.reg.uniones, modo).toBe(1)
      // el aviso queda en el envío Y en el video que vuelve (nunca en silencio)
      expect(JSON.stringify(M.encargos.get(id)!.estado_del_motor).split('plano 2: no se pudo usar el último cuadro real del plano 1').length - 1, modo).toBeGreaterThanOrEqual(2)
    }
  })
  it('🔴 si el anterior vuelve pasado el plazo y esta vuelta suelta un plano, NO se cierra por vencido: se espera al que acaba de salir', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { M, id, pedidos, sondear } = await hastaElBrazoM10(b)
    await sondear(140)
    expect(pedidos).toHaveLength(2)
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
  })
  it('🔴 si el plano anterior falla, los que continúan NO se envían (nada se cobra por ellos) y el encargo falla con lo cobrado', async () => {
    const b = brazo({ estados: () => fallo })
    const { M, id, pedidos, sondear, envio } = await hastaElBrazoM10(b)
    await sondear(5)
    expect(pedidos).toHaveLength(1)
    expect(envio().avisos_de_continuidad).toEqual(['los planos 2, 3 no se enviaron: continuaban de un plano que no se generó (no se cobró nada por ellos)'])
    await sondear(10)
    expect(pedidos).toHaveLength(1)
    expect(M.encargos.get(id)!.estado).toBe('fallido')
    expect(b.reg.uniones).toBe(0)
  })
  it('🔴 mientras el anterior sigue en curso, nada sale; vencido el plazo de la cadena, falla diciendo qué planos no salieron', async () => {
    const b = brazo({ estados: () => enCurso })
    const { M, id, pedidos, sondear } = await hastaElBrazoM10(b)
    await sondear(60)
    expect(pedidos).toHaveLength(1)
    expect(M.encargos.get(id)!.estado).not.toBe('fallido')
    await sondear(136)
    expect(M.encargos.get(id)!.estado).toBe('fallido')
    expect(JSON.stringify(M.encargos.get(id)!.estado_del_motor)).toMatch(/los planos 2, 3 esperaban a su plano anterior y no salieron en 135 min/)
  })
  it('🔴 el brazo rechaza el plano que continúa: lote incompleto (no se une) y espera a lo enviado para anotar lo cobrado', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))), falla_envio_en: 2 })
    const { M, id, pedidos, sondear, envio } = await hastaElBrazoM10(b)
    await sondear(5)
    expect(pedidos).toHaveLength(2)
    expect(String(envio().lote_incompleto)).toMatch(/no aceptó el plano 2 \(continuaba del plano 1\)/)
    await sondear(10)
    expect(M.encargos.get(id)!.estado).toBe('fallido')
    expect(b.reg.uniones).toBe(0)
  })
})

describe('M10 (c) · lo que dejaron vivo los sabotajes (m46, m10)', () => {
  it('🔴 m46 · el brazo rechaza un eslabón: las OTRAS cadenas tampoco salen (el lote ya no se une; no se gasta más)', async () => {
    // planos 1 y 3 salen; el 2 continúa del 1 y el 4 del 3 · el brazo rechaza el 3.er envío (el plano 2)
    const hoja = [
      ...PLANO(1, '0–3 s', 'el pan sale del horno'), ...PLANO(2, '3–6 s', 'una mano parte el pan', 'sí'), ...PLANO(3, '6–9 s', 'la puerta abierta'), ...PLANO(4, '9–12 s', 'la mesa puesta', 'sí'),
      '## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
      '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
    ].join(SALTO)
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))), falla_envio_en: 3 })
    const { M, id, pedidos, sondear, envio } = await hastaElBrazoM10(b, { hoja })
    expect(pedidos).toHaveLength(2)
    await sondear(5)
    expect(pedidos).toHaveLength(3)
    expect(String(envio().lote_incompleto)).toMatch(/no aceptó el plano 2/)
    expect('en_cadena' in envio()).toBe(false)
    await sondear(10)
    expect(pedidos).toHaveLength(3)
    expect(M.encargos.get(id)!.estado).toBe('fallido')
  })
  it('🔴 m10 · la mesa de VARIAS propuestas lee «Continúa» con el interruptor; apagada, no', async () => {
    const PROPUESTA = (k: number, nombre: string) => [`# Propuesta ${k} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 12 s · Red: instagram · Objetivo: que vengan', 'Por qué: el pan', HOJA()].join(SALTO)
    const texto = [PROPUESTA(1, 'El horno'), PROPUESTA(2, 'La mesa')].join(SALTO)
    for (const on of [true, false]) {
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const { M, id } = await hastaElBrazoM10(b, { on, hoja: texto, video: { propuestas: 2, segundos_min: 6, segundos_max: 15 } })
      const pv = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as { propuestas: Array<{ guion: { planos: Array<{ continua?: true }> } }> } | undefined
      expect(pv?.propuestas.length, String(on)).toBe(2)
      expect(pv!.propuestas.map((x) => x.guion.planos.map((q) => q.continua ?? false)), String(on)).toEqual(on ? [[false, true, true], [false, true, true]] : [[false, false, false], [false, false, false]])
    }
  })
})

describe('M10 (c) · lo que CC6 vio sin prueba (o2, o11, o20, o3, g3)', () => {
  it('🔴 o2 · en seco no hay cadena: con el interruptor encendido, los 3 salen en el primer envío (el ensayo nunca espera; lo guardan el orquestador y el camino en seco de cotizarYEnviar)', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const { ultima, pedidos } = await hastaElBrazoM10(b, { seco: true })
    expect(pedidos).toHaveLength(3)
    // en seco el brazo simulado vuelve al instante: el ensayo cierra sin quedarse esperando a la cadena
    expect(ultima.cuerpo.accion).toBe('cerrado')
  })
  it('🔴 o11 · el brazo dice US$ 0 al enviar un eslabón: se conserva su cotización y el siguiente sale sin contar con esa plata', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const enviar = b.v.enviar.bind(b.v)
    let k = 0
    b.v.enviar = async (p) => { k++; const r = await enviar(p); return r.ok && k === 2 ? { ...r, costo_estimado_usd: 0 } : r }
    const { pedidos, sondear, envio } = await hastaElBrazoM10(b)
    const tope = Number(envio().tope_usd)
    await sondear(5)
    const p2 = (envio().planos as Array<{ n: number; costo_estimado_usd: number }>).find((x) => x.n === 2)
    expect(p2?.costo_estimado_usd).toBeCloseTo(1.06, 6)
    await sondear(10)
    expect(pedidos).toHaveLength(3)
    // el plano 3 sale con el tope menos lo del 1 y lo del 2 (su cotización, no el 0 del brazo)
    expect(pedidos[2].tope_usd).toBeCloseTo(tope - 2 * 1.06, 4)
  })
  it('🔴 o20 · vence la cadena con un plano ya cobrado: la falla lo devuelve en lo cobrado (queda en el gasto del encargo)', async () => {
    // el plano 1 vuelve; el 2 sale y nunca vuelve; el 3 espera al 2 hasta vencer
    const b = brazo({ estados: (id) => (id === 'req-1' ? hecho(1) : enCurso) })
    const { M, id, pedidos, sondear } = await hastaElBrazoM10(b)
    await sondear(5)
    expect(pedidos).toHaveLength(2)
    const antes = M.encargos.get(id)!.gasto_usd
    await sondear(136)
    const enc = M.encargos.get(id)!
    expect(enc.estado).toBe('fallido')
    expect(JSON.stringify(enc.estado_del_motor)).toMatch(/el plano 3 esperaba a su plano anterior y no salió en 135 min/)
    expect(enc.gasto_usd - antes).toBeCloseTo(1.06, 4)
  })
  it('🔴 o3 · el plano sin primer cuadro y con fichas no espera: sale con los demás y su aviso queda en el envío', async () => {
    FICHAS.en = [3]
    try {
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const { pedidos, envio } = await hastaElBrazoM10(b)
      expect(pedidos).toHaveLength(2)
      expect((envio().en_cadena as Array<{ pedido: { n: number } }>).map((x) => x.pedido.n)).toEqual([2])
      expect(envio().avisos_de_continuidad).toEqual(['plano 3: no arranca del último cuadro del plano 2: no tiene primer cuadro y lleva fichas de personajes (con un cuadro nuevo cambiarían de número); sale como siempre'])
    } finally { FICHAS.en = [] }
  })
  it('🔴 g3 · el plano que continúa y tiene foto: se avisa que su foto ya no abre el clip; sin foto, o apagado, no', () => {
    const conFoto = HOJA().replace(['Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna'].join(SALTO), ['Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: foto-pan-02'].join(SALTO))
    expect(conFoto).not.toBe(HOJA())
    const aviso = 'plano 2: continúa del plano anterior, así que su foto no abre el clip (lo abre el último cuadro del plano anterior)'
    expect(traducirGuion(conFoto, { ultimoCuadroContinua: true }).avisos).toContain(aviso)
    expect(traducirGuion(conFoto, {}).avisos).not.toContain(aviso)
    expect(traducirGuion(HOJA(), { ultimoCuadroContinua: true }).avisos.some((x) => x.includes('su foto no abre el clip'))).toBe(false)
  })
})

describe('M10 (c) · lo que CC7 vio sin prueba (l04, a01, o04, o10, s06)', () => {
  it('🔴 l04 · el plano que continúa y YA trae foto: su huella es la del cuadro nuevo, no la de su foto (nunca se reutiliza un clip pagado con otro arranque)', () => {
    const g = traducirGuion(HOJA(), { ultimoCuadroContinua: true })
    const r = pedidosPorPlano({ guion: g, brief: BRIEF, fotos: [], clave: 'k', continuidad: { cierres: [] } })
    if (!r.ok) throw new Error('sin pedido')
    const base = r.pedidos[1]
    const huella = (fuente: string) => huellaDelClip({ fuente, prompt: base.prompt, formato: base.formato, segundos: base.segundos, resolucion: base.resolucion, relacion: base.relacion, audio: true, referencias: [], modelo: base.modelo, videos: [] })
    const conFoto = { ...base, fotos: ['https://x/foto-pan.jpg'], huella: huella('https://x/foto-pan.jpg') }
    const q = conPrimerCuadro(conFoto, 'https://x/ultimo.jpg', 'ultimo_cuadro_del_anterior')
    expect(q.fotos).toEqual(['https://x/ultimo.jpg'])
    expect(q.huella).toBe(huella('https://x/ultimo.jpg'))
    expect(q.huella).not.toBe(conFoto.huella)
  })
  it('🔴 a01 · el adaptador real pasa el segundo del corte (o el final) al sacador del último cuadro', async () => {
    const P = crearPuertos(new DbFalsa(), { baseUrl: 'https://app.test', internalKey: 'k', openaiKey: 'sk', revisorModelo: 'm', revisorPrecioEntrada: 1, revisorPrecioSalida: 1, slackToken: 'x', bucket: 'b' }, (async () => new Response('')) as never)
    const espia = vi.mocked(sacarUltimoCuadro)
    espia.mockClear()
    const bytes = Buffer.from('no es un video')
    await P.ultimoCuadro!(bytes, 4)
    await P.ultimoCuadro!(bytes, null)
    expect(espia.mock.calls.map((c) => c[0])).toEqual([{ bytes, hasta_s: 4 }, { bytes, hasta_s: null }])
  }, 60_000)
  it('🔴 o04 · dos cadenas sueltas (2←1 y 4←3): el plazo crece por la cadena más larga (1 eslabón → 90 min), no por cuántos esperan', async () => {
    const hoja = [
      ...PLANO(1, '0–3 s', 'el pan sale del horno'), ...PLANO(2, '3–6 s', 'una mano parte el pan', 'sí'), ...PLANO(3, '6–9 s', 'la puerta abierta'), ...PLANO(4, '9–12 s', 'la mesa puesta', 'sí'),
      '## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
      '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
    ].join(SALTO)
    const b = brazo({ estados: () => enCurso })
    const { ultima, pedidos, envio } = await hastaElBrazoM10(b, { hoja })
    expect(pedidos).toHaveLength(2)
    expect(envio().eslabones).toBe(1)
    expect(ultima.cuerpo).toMatchObject({ video: { esperan_al_anterior: [2, 4], plazo_min: 90 } })
  })
  it('🔴 o10 · el brazo devuelve un costo distinto de la cotización al enviar un eslabón: el plano guarda el del brazo', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const enviar = b.v.enviar.bind(b.v)
    let k = 0
    b.v.enviar = async (p) => { k++; const r = await enviar(p); return r.ok && k === 2 ? { ...r, costo_estimado_usd: 2.5 } : r }
    const { sondear, envio } = await hastaElBrazoM10(b)
    await sondear(5)
    const p2 = (envio().planos as Array<{ n: number; costo_estimado_usd: number }>).find((x) => x.n === 2)
    expect(p2?.costo_estimado_usd).toBe(2.5)
  })
  it('🔴 s06 · con el director (clips «por unir»), los avisos de la cadena también vuelven con los clips sueltos', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const enviados = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_estimado_usd: 1, segundos: 4, cortar_a_s: 4 }))
    const enc = { id: 'e', client_id: 'c', dry_run: false, estado_del_motor: { artefactos: { pedido_video: { version: 2, datos: { pedido: { relacion: '9:16', resolucion: '720p' }, envio: { n: 1, planos: enviados, solo_clips: true, avisos_de_continuidad: ['plano 2: no se pudo usar el último cuadro real del plano 1 (x); arrancó de la imagen de cierre del plano 1'] } } } } } }
    const r = await sondearPlanos({ video: b.v } as never, enc as never, enviados, '2026-11-17T02:50:00Z', new Date('2026-11-17T03:00:00Z'))
    expect(r).toMatchObject({ ok: true, por_unir: true, aviso: 'plano 2: no se pudo usar el último cuadro real del plano 1 (x); arrancó de la imagen de cierre del plano 1' })
    expect(b.reg.uniones).toBe(0)
  })
})
