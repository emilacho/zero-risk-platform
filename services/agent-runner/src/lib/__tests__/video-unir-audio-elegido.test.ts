/**
 * 22-dic · S4-14 (2) tramo C · CC3 · el unidor pone la voz limpia ELEGIDA en lugar del sonido de la toma: cada clip del material grabado puede traer
 * `audio` (m4a de nuestro almacén, con el mismo tiempo que la toma), que se lee desde el mismo `desde` y solo lo que dura. Sin `audio`, lo de siempre.
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FUNDIDO_DE_AUDIO_S, SIN_MEZCLA, argumentosDeUnir, ejecutar, unir, validarUnir, type ClipParaUnir } from '../video-unir.js'

const ALMACEN = 'abcd.supabase.co'
const url = (n: string, ext = 'mov') => `https://${ALMACEN}/storage/v1/object/public/oficina/grabado/${n}.${ext}`
const corte = (n: string, desde: number, segundos: number, audio?: string): ClipParaUnir => ({ url: url(n), desde, segundos, ...(audio ? { audio } : {}) })

describe('validar la voz elegida', () => {
  it('🔴 con `desde` y de nuestro almacén: se acepta y llega tal cual', () => {
    const v = validarUnir({ clips: [corte('a', 2, 3, url('a-limpia', 'm4a')), corte('b', 0, 2)], relacion: '9:16' }, ALMACEN)
    expect(v.ok && v.clips).toEqual([corte('a', 2, 3, url('a-limpia', 'm4a')), corte('b', 0, 2)])
  })
  it('🔴 sin `desde` (no es material grabado), de otro anfitrión o que no es texto: error con el número del clip', () => {
    const sinDesde = validarUnir({ clips: [{ url: url('a'), segundos: 3, audio: url('a-limpia', 'm4a') }], relacion: '9:16' }, ALMACEN)
    expect(!sinDesde.ok && sinDesde.errores.join(' ')).toContain('clip 1: `audio` solo con `desde`')
    const otro = validarUnir({ clips: [corte('a', 0, 2), corte('b', 1, 2, 'https://otro.test/b.m4a')], relacion: '9:16' }, ALMACEN)
    expect(!otro.ok && otro.errores.join(' ')).toContain('clip 2: `audio`')
    expect(validarUnir({ clips: [{ url: url('a'), desde: 0, segundos: 2, audio: 7 }], relacion: '9:16' }, ALMACEN).ok).toBe(false)
  })
})

describe('argumentos con la voz elegida', () => {
  const D = FUNDIDO_DE_AUDIO_S
  it('🔴 la voz del 1.er corte se lee desde SU `desde` y lo que dura (con el fundido) y reemplaza el sonido de esa toma; la 2.ª toma sigue con el suyo', () => {
    const a = argumentosDeUnir(['A', 'B'], [corte('a', 12.5, 3, 'VOZ'), corte('b', 40, 2)], [true, true], 720, 1280, 'out.mp4')
    expect(a.slice(a.indexOf('VOZ') - 5, a.indexOf('VOZ') + 1)).toEqual(['-ss', '12.5', '-t', String(3 + D), '-i', 'VOZ'])
    const grafo = a[a.indexOf('-filter_complex') + 1]
    expect(grafo).toContain('[2:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration=' + String(3 + D))
    expect(grafo).not.toContain('[0:a]')
    expect(grafo).toContain('[1:a]aformat')
  })
  it('🔴 una toma SIN sonido propio pero con voz elegida usa la voz (no el silencio)', () => {
    const a = argumentosDeUnir(['A'], [corte('a', 1, 2, 'VOZ')], [false], 720, 1280, 'out.mp4')
    expect(a).not.toContain('anullsrc=r=48000:cl=stereo')
    expect(a[a.indexOf('-filter_complex') + 1]).toContain('[1:a]aformat')
  })
  it('🔴 los índices siguen bien con silencio y voz mezclados (cada entrada nueva toma el siguiente número)', () => {
    const a = argumentosDeUnir(['A', 'B', 'C'], [corte('a', 0, 2), corte('b', 0, 2, 'VOZ'), corte('c', 0, 2)], [false, true, true], 720, 1280, 'out.mp4')
    const grafo = a[a.indexOf('-filter_complex') + 1]
    expect(a.indexOf('anullsrc=r=48000:cl=stereo')).toBeLessThan(a.indexOf('VOZ'))
    expect(grafo).toMatch(/\[3:a\]aformat[^;]*\[a0\]/)
    expect(grafo).toMatch(/\[4:a\]aformat[^;]*\[a1\]/)
    expect(grafo).toMatch(/\[2:a\]aformat[^;]*\[a2\]/)
  })
  it('🔴 sin `audio`: los argumentos son IDÉNTICOS a los de antes', () => {
    const sin = [corte('a', 12.5, 3), corte('b', 40, 2)]
    const conIndefinido = sin.map((c) => ({ ...c, audio: undefined }))
    expect(argumentosDeUnir(['A', 'B'], conIndefinido, [true, false], 720, 1280, 'o.mp4')).toEqual(argumentosDeUnir(['A', 'B'], sin, [true, false], 720, 1280, 'o.mp4'))
  })
  it('🔴 unir confirma que la voz se lee por rango ANTES de ffmpeg; si no se puede, corta con su motivo', async () => {
    const pedidas: string[] = []
    const f = (async (u: string) => { pedidas.push(u); return new Response(u.endsWith('.m4a') ? null : 'x', { status: u.endsWith('.m4a') ? 200 : 206 }) }) as unknown as typeof fetch
    await expect(unir([corte('a', 3, 2, url('a-limpia', 'm4a'))], 180, 320, f, SIN_MEZCLA)).rejects.toThrow('no se puede leer por rango (200)')
    expect(pedidas).toEqual([url('a'), url('a-limpia', 'm4a')])
  })
})

// ── la voz REAL en el video: una toma con tono y una «voz limpia» que suena SOLO sus primeros 2 s (después, silencio) ──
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
describe.skipIf(!FF)('🔴 la voz elegida, unida de verdad (ffmpeg)', () => {
  it('cortada desde el segundo 2, se oye la voz elegida (silencio), no el tono de la toma ni el principio de la voz', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'voz-elegida-'))
    try {
      const hacer = (n: string, args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', ...args, join(dir, n)]); expect(r.status, String(r.stderr)).toBe(0); return join(dir, n) }
      const toma = hacer('toma.mp4', ['-f', 'lavfi', '-i', 'color=c=gray:s=180x320:r=30:d=6', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=6', '-c:v', 'libx264', '-c:a', 'aac', '-shortest'])
      const voz = hacer('voz.m4a', ['-filter_complex', 'sine=frequency=600:sample_rate=48000:duration=2[s];anullsrc=r=48000:cl=mono,atrim=duration=4[z];[s][z]concat=n=2:v=0:a=1[a]', '-map', '[a]', '-c:a', 'aac'])
      const volumen = (clips: ClipParaUnir[], n: string) => {
        const salida = join(dir, n)
        return ejecutar(ff, argumentosDeUnir([toma], clips, [true], 180, 320, salida), 120).then((r) => {
          expect(r.codigo, r.err).toBe(0)
          const m = /max_volume: (-?[\d.]+|-inf) dB/.exec(String(spawnSync(ff, ['-hide_banner', '-i', salida, '-af', 'volumedetect', '-f', 'null', '-']).stderr))
          return m ? (m[1] === '-inf' ? -200 : Number(m[1])) : NaN
        })
      }
      const conVoz = await volumen([{ url: toma, desde: 2, segundos: 3, audio: voz }], 'con.mp4')
      const sinVoz = await volumen([{ url: toma, desde: 2, segundos: 3 }], 'sin.mp4')
      expect(sinVoz).toBeGreaterThan(-20)   // el tono de la toma
      expect(conVoz).toBeLessThan(-50)      // la voz elegida desde su segundo 2: silencio (si no se alineara, sonaría su tono de 600 Hz)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
})
