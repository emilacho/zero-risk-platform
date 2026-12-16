/**
 * 13-dic · Sprint 4 (CC4) · cortes y composición del material grabado: el unidor corta cada toma DESDE su segundo (leída por rango, sin bajar el
 * original entero), pone las tomas de apoyo ENCIMA (solo imagen, en su segundo y solo mientras duran) y agrega la COLA para la placa final.
 * Sin esos campos, el unidor hace EXACTAMENTE lo de antes (mismos argumentos de ffmpeg).
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  FUNDIDO_DE_AUDIO_S, MAX_COLA_S, MIN_SEGUNDOS_DE_UN_CORTE, SIN_GRABADO, SIN_MEZCLA, argumentosDeUnir, atenderUnir, comprobarLecturaPorRango, ejecutar, leerInforme, unir,
  validarGrabado, validarUnir, type ClipParaUnir,
} from '../video-unir.js'

const ALMACEN = 'abcd.supabase.co'
const url = (n: string) => `https://${ALMACEN}/storage/v1/object/public/oficina/grabado/${n}.mov`
const corte = (n: string, desde: number, segundos: number): ClipParaUnir => ({ url: url(n), desde, segundos })

describe('validar el material grabado', () => {
  it('un corte con `desde` se acepta desde 0,4 s; sin `desde` sigue el mínimo de 1 s', () => {
    const v = validarUnir({ clips: [corte('a', 12.5, 0.6), corte('b', 0, 3)], relacion: '9:16' }, ALMACEN)
    expect(v.ok && v.clips).toEqual([corte('a', 12.5, 0.6), corte('b', 0, 3)])
    expect(validarUnir({ clips: [{ url: url('a'), segundos: 0.6 }], relacion: '9:16' }, ALMACEN).ok).toBe(false)
    expect(validarUnir({ clips: [corte('a', 1, MIN_SEGUNDOS_DE_UN_CORTE - 0.01)], relacion: '9:16' }, ALMACEN).ok).toBe(false)
  })
  it('`desde` negativo o que no es número: error con el número del clip', () => {
    const v = validarUnir({ clips: [corte('a', 0, 2), { url: url('b'), desde: -1, segundos: 2 }], relacion: '9:16' }, ALMACEN)
    expect(v.ok).toBe(false)
    expect(!v.ok && v.errores.join(' ')).toContain('clip 2: `desde`')
    expect(validarUnir({ clips: [{ url: url('a'), desde: 'x', segundos: 2 }], relacion: '9:16' }, ALMACEN).ok).toBe(false)
  })
  it('sin `encima` ni `cola_s`: grabado vacío (lo de siempre)', () => {
    const v = validarUnir({ clips: [{ url: url('a'), segundos: 3 }], relacion: '9:16' }, ALMACEN)
    expect(v.ok && v.grabado).toEqual(SIN_GRABADO)
  })
  it('las tomas de apoyo se ordenan por su segundo; una que cae fuera de la línea o pisa a otra es error', () => {
    const g = validarGrabado([{ url: url('c'), desde: 0, segundos: 1, en_s: 3 }, { url: url('d'), desde: 2, segundos: 1, en_s: 1 }], 1.5, 5, ALMACEN)
    expect(g.errores).toEqual([])
    expect(g.grabado.encima.map((e) => e.en_s)).toEqual([1, 3])
    expect(g.grabado.cola_s).toBe(1.5)
    expect(validarGrabado([{ url: url('c'), desde: 0, segundos: 2, en_s: 4 }], 0, 5, ALMACEN).errores.join(' ')).toContain('fuera de la línea')
    expect(validarGrabado([{ url: url('c'), desde: 0, segundos: 2, en_s: 1 }, { url: url('d'), desde: 0, segundos: 2, en_s: 2 }], 0, 5, ALMACEN).errores.join(' ')).toContain('pisa')
    // tocarse justo en el borde no es pisarse
    expect(validarGrabado([{ url: url('c'), desde: 0, segundos: 2, en_s: 1 }, { url: url('d'), desde: 0, segundos: 2, en_s: 3 }], 0, 5, ALMACEN).errores).toEqual([])
  })
  it('una toma de apoyo de otro anfitrión, cola fuera de rango o `encima` que no es lista: error', () => {
    expect(validarGrabado([{ url: 'https://evil.example/x.mov', desde: 0, segundos: 1, en_s: 0 }], 0, 5, ALMACEN).errores.length).toBeGreaterThan(0)
    expect(validarGrabado([], MAX_COLA_S + 0.1, 5, ALMACEN).errores.join(' ')).toContain('cola_s')
    expect(validarGrabado([], -1, 5, ALMACEN).errores.join(' ')).toContain('cola_s')
    expect(validarGrabado('nada', 0, 5, ALMACEN).errores.join(' ')).toContain('`encima`')
  })
  it('la mezcla se mide contra la línea MÁS la cola (un efecto en la placa es válido)', () => {
    const fx = (en_s: number) => ({ clips: [corte('a', 0, 4)], relacion: '9:16', cola_s: 2, mezcla: { voz: [], efectos: [{ url: url('fx'), en_s }] } })
    expect(validarUnir(fx(5), ALMACEN).ok).toBe(true)
    expect(validarUnir(fx(6.5), ALMACEN).ok).toBe(false)
  })
})

describe('argumentos de unir el material grabado', () => {
  const clips = [corte('a', 12.5, 3), corte('b', 40, 2)]
  const g = { g: { encima: [{ url: url('c'), desde: 7, segundos: 1.5, en_s: 1 }], cola_s: 2.5 }, encima: ['C'] }
  const a = argumentosDeUnir(['A', 'B'], clips, [true, false], 720, 1280, 'out.mp4', undefined, g)
  const grafo = a[a.indexOf('-filter_complex') + 1]
  it('cada corte se lee desde su segundo y solo lo que dura (más la cola del fundido, salvo el último)', () => {
    expect(a.slice(a.indexOf('A') - 5, a.indexOf('A') + 1)).toEqual(['-ss', '12.5', '-t', String(3 + FUNDIDO_DE_AUDIO_S), '-i', 'A'])
    expect(a.slice(a.indexOf('B') - 5, a.indexOf('B') + 1)).toEqual(['-ss', '40', '-t', '2', '-i', 'B'])
  })
  it('la toma de apoyo: leída por rango y sin sonido, a pantalla completa, solo entre su segundo y su fin', () => {
    expect(a.slice(a.indexOf('C') - 6, a.indexOf('C') + 1)).toEqual(['-ss', '7', '-t', '1.5', '-an', '-i', 'C'])
    expect(grafo).toContain('[3:v]trim=duration=1.5,setpts=PTS-STARTPTS+1/TB,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280')
    expect(grafo).toContain("overlay=0:0:enable='between(t,1,2.5)':eof_action=pass")
    expect(grafo).not.toContain('[3:a]')
  })
  it('la cola: el último cuadro quieto, el sonido de la línea se apaga donde termina la línea y el total es línea + cola', () => {
    expect(grafo).toContain('concat=n=2:v=1:a=0[base]')
    expect(grafo).toContain('color=c=black:s=720x1280:r=30:d=7.5,format=yuv420p[fondo]')
    expect(grafo).toContain('[fondo][base]overlay=0:0:eof_action=repeat[conCola]')
    expect(grafo).toContain('null[v]')
    expect(grafo).toContain('afade=t=out:st=4.5:d=0.5,apad,')
    expect(grafo).toContain('atrim=duration=7.5[a]')
    expect(a[a.indexOf('-t', a.indexOf('-filter_complex')) + 1]).toBe('7.5')
  })
  it('sin desde, sin encima y sin cola: los argumentos son IDÉNTICOS a los de antes', () => {
    const viejos = [{ url: url('a'), segundos: 3 }, { url: url('b'), segundos: 2 }]
    const antes = argumentosDeUnir(['A', 'B'], viejos, [true, true], 720, 1280, 'o.mp4')
    expect(argumentosDeUnir(['A', 'B'], viejos, [true, true], 720, 1280, 'o.mp4', undefined, { g: SIN_GRABADO, encima: [] })).toEqual(antes)
    expect(antes).not.toContain('-ss')
    expect(antes[antes.indexOf('-filter_complex') + 1]).toContain('concat=n=2:v=1:a=0[v]')
  })
})

describe('leer un original por rango', () => {
  const respuesta = (status: number) => (async () => new Response(status === 206 ? 'x' : null, { status })) as unknown as typeof fetch
  it('el almacén responde 206: se puede leer por rango', async () => {
    await expect(comprobarLecturaPorRango(url('a'), respuesta(206))).resolves.toBeUndefined()
  })
  it('un 200 (no acepta rangos) o un 404: no', async () => {
    await expect(comprobarLecturaPorRango(url('a'), respuesta(200))).rejects.toThrow('no se puede leer por rango (200)')
    await expect(comprobarLecturaPorRango(url('a'), respuesta(404))).rejects.toThrow('(404)')
  })
  it('pide un solo byte y NO sigue redirecciones', async () => {
    let visto: RequestInit | undefined
    const f = (async (_u: string, init?: RequestInit) => { visto = init; return new Response('x', { status: 206 }) }) as unknown as typeof fetch
    await comprobarLecturaPorRango(url('a'), f)
    expect(visto?.redirect).toBe('error')
    expect((visto?.headers as Record<string, string>).Range).toBe('bytes=0-0')
  })
  it('unir comprueba el rango de los cortes Y de las tomas encima antes de ffmpeg: una que no se lee por rango corta con su motivo (pedido de CC6, d2)', async () => {
    const pedidas: string[] = []
    const f = (status: (u: string) => number) => (async (u: string) => { pedidas.push(u); return new Response(status(u) === 206 ? 'x' : null, { status: status(u) }) }) as unknown as typeof fetch
    const encima = [{ url: url('plato'), desde: 1, segundos: 1, en_s: 0.5 }]
    await expect(unir([corte('a', 3, 2)], 180, 320, f((u) => (u === url('plato') ? 200 : 206)), SIN_MEZCLA, { encima, cola_s: 0 })).rejects.toThrow('no se puede leer por rango (200)')
    expect(pedidas).toEqual([url('a'), url('plato')])
    pedidas.length = 0
    await expect(unir([corte('a', 3, 2)], 180, 320, f((u) => (u === url('a') ? 404 : 206)), SIN_MEZCLA, { encima, cola_s: 0 })).rejects.toThrow('(404)')
    expect(pedidas).toEqual([url('a')])
  })
  it('la ruta: el total de la cabecera cuenta la cola', async () => {
    const r = await atenderUnir({ clips: [corte('a', 0, 4)], relacion: '9:16', cola_s: 2.5 }, ALMACEN, (async () => Buffer.from('mp4')) as never)
    expect(r.codigo === 200 && r.cabeceras['X-Segundos']).toBe('6.5')
  })
})

// ── unión REAL con ffmpeg: colores que cambian en el tiempo, así se ve si se cortó desde el segundo pedido ──
function hallarFfmpeg(): string | null {
  if (spawnSync('ffmpeg', ['-version']).status === 0) return 'ffmpeg'
  try {
    const ruta = (createRequire(join(process.cwd(), 'package.json'))('@ffmpeg-installer/ffmpeg') as { path?: string }).path
    if (!ruta) return null
    if (spawnSync(ruta, ['-version']).status !== 0) { try { chmodSync(ruta, 0o755) } catch { /* sin permiso */ } }
    return spawnSync(ruta, ['-version']).status === 0 ? ruta : null
  } catch { return null }
}
const FF = hallarFfmpeg()
describe.skipIf(!FF)('unión real del material grabado (clips sintéticos de colores)', () => {
  it('cortes desde su segundo + toma encima + cola: cada momento muestra lo que debe', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'grabado-test-'))
    try {
      // un clip de dos colores: `c1` sus primeros `s1` segundos, después `c2`; con tono (o sin sonido)
      const hacer = (n: string, c1: string, s1: number, c2: string, s2: number, sonido: boolean) => {
        const g = `color=c=${c1}:s=180x320:r=30:d=${s1},format=yuv420p[a];color=c=${c2}:s=180x320:r=30:d=${s2},format=yuv420p[b];[a][b]concat=n=2:v=1:a=0[v]`
        const args = ['-hide_banner', '-y', '-filter_complex', g, ...(sonido ? ['-f', 'lavfi', '-i', `sine=frequency=440:duration=${s1 + s2}`] : []), '-map', '[v]', ...(sonido ? ['-map', '0:a', '-c:a', 'aac'] : []), '-c:v', 'libx264', '-g', '15', join(dir, n)]
        const r = spawnSync(ff, args)
        expect(r.status, String(r.stderr).slice(-400)).toBe(0)
        return join(dir, n)
      }
      const A = hacer('a.mp4', 'red', 2, 'yellow', 4, true)   // se corta desde 2 → debe verse AMARILLO, nunca rojo
      const B = hacer('b.mp4', 'red', 1, 'blue', 5, true)     // se corta desde 1 → AZUL
      const C = hacer('c.mp4', 'red', 1, 'lime', 3, false)    // encima desde 1 → VERDE
      const clips = [corte('a', 2, 3), corte('b', 1, 3)]
      const g = { g: { encima: [{ url: url('c'), desde: 1, segundos: 1, en_s: 1 }], cola_s: 1.5 }, encima: [C] }
      const salida = join(dir, 'unido.mp4')
      const r = await ejecutar(ff, argumentosDeUnir([A, B], clips, [true, true], 240, 426, salida, undefined, g), 120)
      expect(r.codigo, r.err).toBe(0)
      const inf = leerInforme(String(spawnSync(ff, ['-hide_banner', '-i', salida]).stderr))
      expect([inf.ancho, inf.alto]).toEqual([240, 426])
      expect(inf.audio).toBe(true)
      expect(Math.abs((inf.segundos ?? 0) - 7.5)).toBeLessThan(0.15)
      const color = (t: number): string => {
        const p = spawnSync(ff, ['-hide_banner', '-ss', String(t), '-i', salida, '-frames:v', '1', '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
        const [R, G, Bz] = [...p.stdout]
        if (R > 180 && G > 180 && Bz < 90) return 'amarillo'
        if (R > 180 && G < 90 && Bz < 90) return 'rojo'
        if (R < 90 && G > 180 && Bz < 90) return 'verde'
        if (R < 90 && G < 90 && Bz > 180) return 'azul'
        return `otro(${R},${G},${Bz})`
      }
      expect(color(0.4)).toBe('amarillo')  // el 1.er corte, desde su segundo 2
      expect(color(1.5)).toBe('verde')     // la toma de apoyo, de 1 a 2
      expect(color(2.5)).toBe('amarillo')  // terminó la toma de apoyo: vuelve la línea
      expect(color(4.0)).toBe('azul')      // el 2.º corte, desde su segundo 1
      expect(color(7.0)).toBe('azul')      // la cola: el último cuadro quieto
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
})
