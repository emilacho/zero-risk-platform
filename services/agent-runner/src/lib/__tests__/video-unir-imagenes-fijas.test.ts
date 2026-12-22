/**
 * 22-dic · c) ANIMATIC (CC5 con CC3) · el unidor sostiene IMÁGENES FIJAS (los cuadros del storyboard) durante los segundos de su plano.
 * El sonido del animatic es la mezcla (voz, música y golpes, de CC3); la imagen no trae sonido propio. US$ 0; la unión real corre donde hay ffmpeg.
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync, writeFileSync as io_escribir } from 'node:fs'
import { FPS, FUNDIDO_DE_AUDIO_S, argumentosDeUnir, ejecutar, leerInforme, unir, validarUnir } from '../video-unir.js'

const ALMACEN = 'abcd.supabase.co'
const img = (n: number, s: number) => ({ url: `https://${ALMACEN}/storage/v1/object/public/oficina/imagenes/p${n}.png`, segundos: s, imagen: true as const })
const vid = (n: number, s: number) => ({ url: `https://${ALMACEN}/storage/v1/object/public/oficina/videos/c${n}.mp4`, segundos: s })

describe('validar un pedido con imágenes fijas', () => {
  it('🔴 una imagen fija pasa con sus segundos (desde 0,4 s, como un corte) y conserva la marca', () => {
    const v = validarUnir({ clips: [img(1, 0.5), img(2, 3)], relacion: '9:16', corto: 720 }, ALMACEN)
    expect(v.ok).toBe(true)
    if (v.ok) expect(v.clips).toEqual([img(1, 0.5), img(2, 3)])
  })
  it('🔴 sin la marca, el mínimo de siempre (1 s)', () => {
    const v = validarUnir({ clips: [vid(1, 0.5)], relacion: '9:16', corto: 720 }, ALMACEN)
    expect(v.ok).toBe(false)
  })
  it.each([['texto', 'true'], ['uno', 1], ['falso', false]])('🔴 `imagen` en %s → no (solo true)', (_n, valor) => {
    const v = validarUnir({ clips: [{ ...vid(1, 3), imagen: valor }], relacion: '9:16', corto: 720 }, ALMACEN)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.errores.join(' ')).toMatch(/`imagen` solo puede ser true/)
  })
  it('🔴 una imagen fija con `desde` → no', () => {
    const v = validarUnir({ clips: [{ ...img(1, 3), desde: 2 }], relacion: '9:16', corto: 720 }, ALMACEN)
    expect(v.ok).toBe(false)
    if (!v.ok) expect(v.errores.join(' ')).toMatch(/imagen fija no lleva `desde`/)
  })
  it('🔴 una imagen de afuera del almacén → no', () => {
    const v = validarUnir({ clips: [{ ...img(1, 3), url: 'https://otro.test/p1.png' }], relacion: '9:16', corto: 720 }, ALMACEN)
    expect(v.ok).toBe(false)
  })
})

describe('argumentos con imágenes fijas', () => {
  const salida = '/tmp/unido.mp4'
  it('🔴 cada imagen se sostiene en bucle a FPS lo que dura su plano (con la cola del fundido, salvo la última); el video no se toca', () => {
    const a = argumentosDeUnir(['/t/c0.png', '/t/c1.mp4', '/t/c2.jpg'], [img(1, 2), vid(2, 3), img(3, 1.5)], [false, true, false], 720, 1280, salida)
    const i0 = a.indexOf('/t/c0.png'), i1 = a.indexOf('/t/c1.mp4'), i2 = a.indexOf('/t/c2.jpg')
    expect(a.slice(i0 - 7, i0 + 1)).toEqual(['-loop', '1', '-framerate', String(FPS), '-t', String(2 + FUNDIDO_DE_AUDIO_S), '-i', '/t/c0.png'])
    expect(a.slice(i1 - 2, i1 + 1)).toEqual([String(a[i1 - 2]), '-i', '/t/c1.mp4'])
    expect(a.slice(i1 - 3, i1)).not.toContain('-loop')
    expect(a.slice(i2 - 7, i2 + 1)).toEqual(['-loop', '1', '-framerate', String(FPS), '-t', '1.5', '-i', '/t/c2.jpg'])
    expect(a.filter((x) => x === '-loop')).toHaveLength(2)
  })
})

// ── unión REAL: 3 imágenes fijas de distinto tamaño → un mp4 9:16 de la suma de los planos, con sonido (silencio: la mezcla lo pone CC3) ──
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
describe.skipIf(!FF)('unión real de imágenes fijas', () => {
  it('🔴 3 cuadros (2 s, 1,5 s, 3 s; uno horizontal) → mp4 720×1280 de 6,5 s con pista de sonido', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'animatic-test-'))
    try {
      const hacer = (n: string, tam: string) => {
        const r = spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', `testsrc=size=${tam}:rate=1:duration=1`, '-frames:v', '1', join(dir, n)])
        expect(r.status, String(r.stderr).slice(-400)).toBe(0)
        return join(dir, n)
      }
      const entradas = [hacer('a.png', '720x1280'), hacer('b.png', '1280x720'), hacer('c.jpg', '1024x1536')]
      const salida = join(dir, 'animatic.mp4')
      const r = await ejecutar(ff, argumentosDeUnir(entradas, [img(1, 2), img(2, 1.5), img(3, 3)], [false, false, false], 720, 1280, salida), 120)
      expect(r.codigo, r.err.slice(-800)).toBe(0)
      const inf = leerInforme(String(spawnSync(ff, ['-hide_banner', '-i', salida]).stderr))
      expect([inf.ancho, inf.alto]).toEqual([720, 1280])
      expect(inf.audio).toBe(true)
      expect(Math.abs((inf.segundos ?? 0) - 6.5)).toBeLessThan(0.15)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
  it('🔴 por la ruta de verdad (`unir`): las imágenes (png y jpg) se bajan y se sostienen; ffmpeg las reconoce por su contenido; el sonido es silencio hasta que llegue la mezcla', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'animatic-unir-'))
    const previo = process.env.FFMPEG_BIN
    try {
      const png = join(dir, 'p.png'), jpg = join(dir, 'p.jpg')
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=1:duration=1', '-frames:v', '1', png]).status).toBe(0)
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=1:duration=1', '-frames:v', '1', jpg]).status).toBe(0)
      const pedidas: string[] = []
      const f = (async (url: string) => { pedidas.push(url); return new Response(readFileSync(url.endsWith('.jpg') ? jpg : png)) }) as unknown as typeof fetch
      process.env.FFMPEG_BIN = ff
      const clips = [img(1, 2), { ...img(2, 1.5), url: img(2, 1.5).url.replace('.png', '.jpg') }]
      const bytes = await unir(clips, 720, 1280, f)
      const salida = join(dir, 'unido.mp4')
      io_escribir(salida, bytes)
      const inf = leerInforme(String(spawnSync(ff, ['-hide_banner', '-i', salida]).stderr))
      expect([inf.ancho, inf.alto]).toEqual([720, 1280])
      expect(inf.audio).toBe(true)
      expect(Math.abs((inf.segundos ?? 0) - 3.5)).toBeLessThan(0.15)
      expect(pedidas).toEqual(clips.map((c) => c.url))
    } finally {
      if (previo === undefined) delete process.env.FFMPEG_BIN; else process.env.FFMPEG_BIN = previo
      rmSync(dir, { recursive: true, force: true })
    }
  }, 120_000)
})
