/**
 * 29-dic · M6 A (CC3 · diseño v4, 🟢 CC6 08:28Z) · el modo «solo sonido» del unidor: los efectos se ponen UNA vez sobre el video YA TERMINADO.
 * La imagen se copia (`-c:v copy`), el sonido del video no recibe otro apagado y hay un solo `loudnorm`. `voz_como_llave` solo marca cuándo bajan los
 * efectos: la voz nunca se suma a la salida (ya está en el video). Donde haya ffmpeg, una pasada REAL: la imagen sale idéntica (misma huella) y el efecto se oye.
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { argumentosDeSoloSonido, atenderUnir, ejecutar, largoDeSoloSonido, leerInforme, unir, validarUnir, VOLUMEN, type Mezcla } from '../video-unir.js'

const ALMACEN = 'abcd.supabase.co'
const url = (n: string) => `https://${ALMACEN}/storage/v1/object/public/oficina/${n}`
const final = { url: url('videos/final.mp4'), segundos: 12 }
const efecto = (en_s: number) => ({ url: url('kit/golpe.wav'), en_s, volumen_db: -6 })
const pedido = (extra: Record<string, unknown> = {}) => ({ clips: [final], relacion: '9:16', mezcla: { voz: [], musica: null, efectos: [efecto(2.3)] }, solo_sonido: true, ...extra })
const errores = (b: Record<string, unknown>) => { const v = validarUnir(b, ALMACEN); return v.ok ? [] : v.errores }

describe('solo sonido · validación', () => {
  it('un clip entero + efectos → válido, con el modo y sin llave de voz', () => {
    const v = validarUnir(pedido(), ALMACEN)
    expect(v.ok).toBe(true)
    if (v.ok) expect(v.opciones).toEqual({ solo_sonido: { voz_como_llave: false } })
  })
  it('sin `solo_sonido` → el modo de siempre (opciones vacías)', () => {
    const v = validarUnir({ clips: [final], relacion: '9:16' }, ALMACEN)
    expect(v.ok && v.opciones).toEqual({})
  })
  it('🔴 `solo_sonido` con `cuadro_exacto` → error (la imagen se copia, no se vuelve a cortar); `cuadro_exacto: false` sí va', () => {
    expect(errores(pedido({ cuadro_exacto: true })).join(' ')).toContain('no va con `cuadro_exacto`')
    const v = validarUnir(pedido({ cuadro_exacto: false }), ALMACEN)
    expect(v.ok && v.opciones).toEqual({ solo_sonido: { voz_como_llave: false } })
  })
  it('🔴 ola 2 · `solo_sonido` con `mezcla.efectos_medidos` → error (la pasada de solo sonido no mide); sin la medida sí va', () => {
    expect(errores(pedido({ mezcla: { voz: [], musica: null, efectos: [efecto(2.3)], efectos_medidos: { abajo_db: 6 } } })).join(' ')).toContain('no va con `mezcla.efectos_medidos`')
    expect(errores(pedido())).toEqual([])
    const sinSolo = validarUnir({ clips: [final], relacion: '9:16', mezcla: { voz: [], musica: null, efectos: [efecto(2.3)], efectos_medidos: { abajo_db: 6 } } }, ALMACEN)
    expect(sinSolo.ok).toBe(true)
  })
  it('🔴 dos clips → error', () => { expect(errores(pedido({ clips: [final, final] })).join(' ')).toContain('UN solo clip') })
  it('🔴 un corte (`desde`) → error', () => { expect(errores(pedido({ clips: [{ ...final, desde: 1 }] })).join(' ')).toContain('no corta el clip') })
  it('🔴 tomas encima o cola → error', () => {
    expect(errores(pedido({ cola_s: 1 })).join(' ')).toContain('ni cola')
    expect(errores(pedido({ encima: [{ url: url('videos/apoyo.mp4'), desde: 0, segundos: 1, en_s: 1 }] })).join(' ')).toContain('tomas encima')
  })
  it('🔴 con música → error', () => { expect(errores(pedido({ mezcla: { voz: [], musica: { url: url('m.mp3') }, efectos: [efecto(1)] } })).join(' ')).toContain('no lleva música') })
  it('🔴 sin efectos → error', () => { expect(errores(pedido({ mezcla: { voz: [], musica: null, efectos: [] } })).join(' ')).toContain('falta al menos uno') })
  it('🔴 voz sin `voz_como_llave` → error (se sumaría dos veces)', () => {
    expect(errores(pedido({ mezcla: { voz: [{ url: url('voz.mp3'), en_s: 0 }], musica: null, efectos: [efecto(1)] } })).join(' ')).toContain('solo con `voz_como_llave`')
  })
  it('🔴 `voz_como_llave` sin tramos, o fuera del modo → error', () => {
    expect(errores(pedido({ voz_como_llave: true })).join(' ')).toContain('pide los tramos')
    expect(errores({ clips: [final], relacion: '9:16', voz_como_llave: true }).join(' ')).toContain('va solo con `solo_sonido`')
  })
  it('🔴 el video terminado puede durar hasta 180 s en este modo; en el de siempre, un clip sigue en 30', () => {
    expect(errores(pedido({ clips: [{ ...final, segundos: 95 }], mezcla: { voz: [], musica: null, efectos: [efecto(90)] } }))).toEqual([])
    expect(errores(pedido({ clips: [{ ...final, segundos: 181 }] })).join(' ')).toContain('de 1 a 180')
    expect(errores({ clips: [{ ...final, segundos: 95 }], relacion: '9:16' }).join(' ')).toContain('de 1 a 30')
  })
  it('🔴 `solo_sonido` que no es true → error', () => { expect(errores(pedido({ solo_sonido: 'true' })).join(' ')).toContain('es true o no va') })
  it('🔴 un efecto en o después del final → error (quien pide ya lo avisó y no lo manda)', () => { expect(errores(pedido({ mezcla: { voz: [], musica: null, efectos: [efecto(12)] } })).join(' ')).toContain('de 0 a menos de 12') })
})

const z = (m: Partial<Mezcla> = {}): { m: Mezcla; voz: string[]; efectos: string[] } => {
  const mm: Mezcla = { voz: [], musica: null, efectos: [efecto(2.3), efecto(5)], ...m }
  return { m: mm, voz: mm.voz.map((_, i) => `voz${i}`), efectos: mm.efectos.map((_, i) => `fx${i}`) }
}
const filtro = (a: string[]) => a[a.indexOf('-filter_complex') + 1]

describe('solo sonido · los argumentos exactos', () => {
  const a = argumentosDeSoloSonido('final.mp4', 12, true, 'sal.mp4', z(), { voz_como_llave: false })
  it('la imagen se COPIA: -map 0:v -c:v copy; sin libx264, sin fps, sin escala, sin recorte', () => {
    expect(a.join(' ')).toContain('-map 0:v -map [a] -c:v copy')
    expect(a.join(' ')).not.toMatch(/libx264|fps=|scale=|crop=|-crf|-r /)
  })
  it('sin un apagado nuevo y UN solo loudnorm, al final', () => {
    expect(filtro(a)).not.toContain('afade')
    expect(filtro(a).split('loudnorm').length - 1).toBe(1)
    expect(filtro(a)).toContain(`[mezcla]${VOLUMEN},atrim=duration=12[a]`)
  })
  it('dura lo que el video; cada efecto en su segundo y con su volumen', () => {
    expect(a.slice(a.indexOf('-t'), a.indexOf('-t') + 2)).toEqual(['-t', '12'])
    expect(filtro(a)).toContain('volume=-6dB,aformat=sample_rates=48000:channel_layouts=stereo,adelay=2300|2300')
    expect(filtro(a)).toContain('adelay=5000|5000')
  })
  it('sin voz: la llave es el sonido del video en la banda de la voz', () => {
    expect(filtro(a)).toContain('[fondo]asplit=2[amb][llave_video]')
    expect(filtro(a)).toContain('[efectos_plenos][llave_fx]sidechaincompress')
  })
  it('🔴 con `voz_como_llave`: la voz va SOLO a la llave; nunca a la salida', () => {
    const b = argumentosDeSoloSonido('final.mp4', 12, true, 'sal.mp4', z({ voz: [{ url: url('voz.mp3'), en_s: 1 }] }), { voz_como_llave: true })
    const fc = filtro(b)
    expect(b).toContain('voz0')
    expect(fc).toContain('[vz0]anull[llave_fx]')
    // la suma final lleva SOLO el sonido del video y los efectos
    expect(fc).toContain('[amb][efectos]amix=inputs=2')
    expect(fc).not.toMatch(/\[voz_a\]|\[vz0\]amix|\[vz0\]\[amb\]|\[amb\]\[vz0\]/)
    expect(fc.match(/\[vz0\]/g)?.length).toBe(2) // la que se crea y la que va a la llave
  })
  it('con `efectos_sin_bajar`: sin llave, subidos', () => {
    const fc = filtro(argumentosDeSoloSonido('final.mp4', 12, true, 'sal.mp4', z({ efectos_sin_bajar: { refuerzo_db: 6 } }), { voz_como_llave: false }))
    expect(fc).toContain('[efectos_plenos]volume=6dB[efectos]')
    expect(fc).not.toContain('sidechaincompress')
  })
  it('un video sin sonido: el fondo es silencio del largo del video', () => {
    const b = argumentosDeSoloSonido('final.mp4', 12, false, 'sal.mp4', z(), { voz_como_llave: false })
    expect(b.join(' ')).toContain('-f lavfi -t 12 -i anullsrc=r=48000:cl=stereo')
    expect(filtro(b)).toContain('[1:a]aformat')
  })
})

describe('solo sonido · el largo (🟡 CC6 09:07Z: la placa final)', () => {
  it('🔴 manda el largo MEDIDO del video; sin medida, el pedido', () => {
    expect(largoDeSoloSonido(4.9, 3.4)).toBe(4.9)
    expect(largoDeSoloSonido(null, 3.4)).toBe(3.4)
    expect(largoDeSoloSonido(0, 3.4)).toBe(3.4)
  })
  it('🔴 (🟡 CC7 b26 · sin ffmpeg) `unir` en solo sonido manda a ffmpeg el largo MEDIDO (3), no el pedido (2): la placa final no se corta', async () => {
    const llamadas: string[][] = []
    const correr = (async (_bin: string, args: string[]) => {
      llamadas.push(args)
      if (!args.includes('-filter_complex')) return { codigo: 1, out: '', err: 'Duration: 00:00:03.00, start: 0.000000\n  Stream #0:0: Video: h264, yuv420p, 360x640, 30 fps\n  Stream #0:1: Audio: aac, 48000 Hz, stereo' }
      const { writeFile } = await import('node:fs/promises')
      await writeFile(args[args.length - 1], 'mp4')
      return { codigo: 0, out: '', err: '' }
    }) as never
    const f = (async () => new Response(Buffer.from('bytes'))) as unknown as typeof fetch
    const out = await unir([{ url: 'https://x/final.mp4', segundos: 2 }], 360, 640, f, { voz: [], musica: null, efectos: [{ url: 'https://x/golpe.wav', en_s: 1, volumen_db: 0 }] }, undefined, { solo_sonido: { voz_como_llave: false } }, correr)
    expect(String(out)).toBe('mp4')
    const fin = llamadas.find((a) => a.includes('-filter_complex'))!
    expect(fin.slice(fin.indexOf('-t'), fin.indexOf('-t') + 2)).toEqual(['-t', '3'])
    expect(filtro(fin)).toContain('atrim=duration=3[a]')
    // sin medida (el informe no trae la duración): el pedido
    llamadas.length = 0
    const sinMedida = (async (b: string, a: string[]) => (a.includes('-filter_complex') ? (correr as unknown as (b: string, a: string[]) => Promise<unknown>)(b, a) : { codigo: 1, out: '', err: 'Stream #0:0: Video: h264, 360x640' })) as never
    await unir([{ url: 'https://x/final.mp4', segundos: 2 }], 360, 640, f, { voz: [], musica: null, efectos: [{ url: 'https://x/golpe.wav', en_s: 1, volumen_db: 0 }] }, undefined, { solo_sonido: { voz_como_llave: false } }, sinMedida)
    const fin2 = llamadas.find((a) => a.includes('-filter_complex'))!
    expect(fin2.slice(fin2.indexOf('-t'), fin2.indexOf('-t') + 2)).toEqual(['-t', '2'])
  })
})

describe('solo sonido · la ruta', () => {
  it('pasa el modo al unidor en sus opciones; sin él, opciones vacías (lo de siempre)', async () => {
    const vistos: unknown[] = []
    const hacer = (async (...x: unknown[]) => { vistos.push(x[6]); return Buffer.from('mp4') }) as never
    expect((await atenderUnir(pedido(), ALMACEN, hacer)).codigo).toBe(200)
    expect((await atenderUnir({ clips: [final], relacion: '9:16' }, ALMACEN, hacer)).codigo).toBe(200)
    expect(vistos).toEqual([{ solo_sonido: { voz_como_llave: false } }, {}])
  })
})

// ── pasada REAL (como la de `video-unir.test.ts`) ──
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
describe.skipIf(!FF)('solo sonido · pasada real con ffmpeg', () => {
  it('la imagen sale idéntica (misma huella) y el efecto entra en su segundo', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'solo-sonido-'))
    try {
      const video = join(dir, 'final.mp4'), golpe = join(dir, 'golpe.wav'), salida = join(dir, 'con-efectos.mp4')
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc=size=360x640:rate=30:duration=3', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', video]).status).toBe(0)
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=0.3', golpe]).status).toBe(0)
      const m: Mezcla = { voz: [], musica: null, efectos: [{ url: 'x', en_s: 1.5, volumen_db: 0 }] }
      const r = await ejecutar(ff, argumentosDeSoloSonido(video, 3, true, salida, { m, voz: [], efectos: [golpe] }, { voz_como_llave: false }), 120)
      expect(r.codigo, r.err).toBe(0)
      const huella = (f: string) => String(spawnSync(ff, ['-hide_banner', '-i', f, '-map', '0:v', '-c', 'copy', '-f', 'md5', '-']).stdout).trim()
      expect(huella(salida)).toBe(huella(video))
      const inf = leerInforme(String(spawnSync(ff, ['-hide_banner', '-i', salida]).stderr))
      expect(inf.audio).toBe(true)
      expect(Math.abs((inf.segundos ?? 0) - 3)).toBeLessThan(0.1)
      // el golpe: antes de 1,5 s hay silencio y después suena (el fondo del video es silencio)
      const vol = (desde: number) => String(spawnSync(ff, ['-hide_banner', '-ss', String(desde), '-t', '0.25', '-i', salida, '-af', 'volumedetect', '-f', 'null', '-']).stderr)
      const max = (t: string) => Number(/max_volume: (-?[\d.]+|-inf) dB/.exec(t)?.[1] ?? -999)
      expect(max(vol(0.5))).toBeLessThan(-50)
      expect(max(vol(1.55))).toBeGreaterThan(-30)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
  it('🔴 (🟡 CC6 09:07Z) el pedido dice 2 s y el video dura 3 (la placa final): la salida dura 3, no se corta', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'solo-sonido-largo-'))
    const antes = process.env.FFMPEG_BIN
    process.env.FFMPEG_BIN = ff
    try {
      const video = join(dir, 'final.mp4'), golpe = join(dir, 'golpe.wav')
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc=size=360x640:rate=30:duration=3', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', video]).status).toBe(0)
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=0.3', golpe]).status).toBe(0)
      const { readFileSync, writeFileSync } = await import('node:fs')
      const archivos: Record<string, Buffer> = { 'https://x/final.mp4': readFileSync(video), 'https://x/golpe.wav': readFileSync(golpe) }
      const f = (async (u: string) => new Response(archivos[u])) as unknown as typeof fetch
      const out = await unir([{ url: 'https://x/final.mp4', segundos: 2 }], 360, 640, f, { voz: [], musica: null, efectos: [{ url: 'https://x/golpe.wav', en_s: 1, volumen_db: 0 }] }, undefined, { solo_sonido: { voz_como_llave: false } })
      const sal = join(dir, 'sal.mp4'); writeFileSync(sal, out)
      expect(Math.abs((leerInforme(String(spawnSync(ff, ['-hide_banner', '-i', sal]).stderr)).segundos ?? 0) - 3)).toBeLessThan(0.1)
    } finally {
      if (antes === undefined) delete process.env.FFMPEG_BIN; else process.env.FFMPEG_BIN = antes
      rmSync(dir, { recursive: true, force: true })
    }
  }, 120_000)
})
