/**
 * 22-dic · CC3 · CUADRO EXACTO en el unidor (`cuadro_exacto`, que la plataforma pide con `limites.video.cuadro_exacto`, APAGADO).
 * Nació de la condición de Lenovo para M6-A (21-dic 22:55Z): «una prueba que compruebe que el segundo elegido en el clip cae en el mismo cuadro del
 * video unido (si no, es B)». Con ffmpeg 7.1 y el unidor de hoy, NO cae: la imagen se adelanta un cuadro por cada clip anterior (corta y después lleva
 * a 30 cuadros; con el 4.1 empaquetado no pasa: depende de la versión). Lenovo (22-dic 00:12Z): «de noche va detrás de su propio interruptor, APAGADO, certificado, con su prueba. Emilio decide si queda
 * siempre encendido». Hallazgo: zr-vault raw/findings/2026-12-22-cc3-unidor-adelanta-un-cuadro-por-clip.md
 * Lo puro (apagado = argumentos IDÉNTICOS a los de hoy) y, con ffmpeg REAL, el unidor ENTERO: cada clip con su color que cambia en el tiempo y el
 * contador de testsrc; el cuadro del clip en su segundo contra el cuadro del video unido en el segundo que calcula la mezcla.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mezclaDeLosEfectos } from '../../../../../src/lib/oficina/video/mezcla'
import { argumentosDeUnir, atenderUnir, FPS, imagenDelClip, unir, validarUnir } from '../video-unir'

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
const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const LOCK = { hit: { offset_ms: 0, level_db: 0, min_gap_ms: 0, tomas: ['hit-1.wav'] } }

const ALM = 'abcd.supabase.co'
const clipU = (n: number, s: number) => ({ url: `https://${ALM}/storage/v1/object/public/oficina/videos/c${n}.mp4`, segundos: s })
const CLIPS = [clipU(1, 3), clipU(2, 4), clipU(3, 3), clipU(4, 2)]
const ENTRADAS = ['c0.mp4', 'c1.mp4', 'c2.mp4', 'c3.mp4']
const grafo = (a: string[]) => a[a.indexOf('-filter_complex') + 1]

describe('cuadro exacto · lo puro', () => {
  /** el filtro de imagen de HOY, escrito a mano (no desde la función): apagado tiene que dar exactamente esto */
  const deHoy = (i: number, s: number) => `[${i}:v]trim=duration=${s},setpts=PTS-STARTPTS,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,fps=30,format=yuv420p[v${i}]`
  it('🔴 apagado (sin opción, vacía o false): la imagen de cada clip es la de hoy, y los argumentos enteros son idénticos', () => {
    expect(FPS).toBe(30)
    for (const o of [undefined, {}, { cuadro_exacto: false }]) {
      expect(imagenDelClip(2, 3, 720, 1280, o)).toBe(deHoy(2, 3))
      const a = argumentosDeUnir(ENTRADAS, CLIPS, [true, true, true, true], 720, 1280, 'u.mp4', undefined, undefined, o)
      expect(a).toEqual(argumentosDeUnir(ENTRADAS, CLIPS, [true, true, true, true], 720, 1280, 'u.mp4'))
      for (const [i, c] of CLIPS.entries()) expect(grafo(a)).toContain(deHoy(i, c.segundos))
    }
  })
  it('🔴 encendido: primero 30 cuadros y después el corte, en cada clip', () => {
    const a = argumentosDeUnir(ENTRADAS, CLIPS, [true, true, true, true], 720, 1280, 'u.mp4', undefined, undefined, { cuadro_exacto: true })
    for (const [i, c] of CLIPS.entries()) expect(grafo(a)).toContain(`[${i}:v]setpts=PTS-STARTPTS,fps=30,trim=duration=${c.segundos},setpts=PTS-STARTPTS,scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,setsar=1,format=yuv420p[v${i}]`)
    expect(grafo(a)).not.toContain(',fps=30,format=yuv420p')
  })
  it('🔴 validar: solo un booleano; true lo enciende, false o sin él es como hoy', () => {
    const b = { clips: CLIPS, relacion: '9:16' }
    const v = (x: unknown) => validarUnir({ ...b, ...(x === 'sin' ? {} : { cuadro_exacto: x }) }, ALM)
    // u8 de CC7 (22-dic 00:16Z) · `toMatchObject` con `{}` acepta cualquier cosa: se compara la opción ENTERA (un `false` NO enciende el arreglo)
    const opciones = (x: unknown) => { const r = v(x); return r.ok ? r.opciones : r }
    expect(opciones(true)).toEqual({ cuadro_exacto: true })
    expect(opciones(false)).toEqual({})
    expect(opciones('sin')).toEqual({})
    for (const x of ['true', 1, null, {}]) expect(v(x), String(x)).toEqual({ ok: false, errores: ['`cuadro_exacto` es true o false'] })
  })
  it('🔴 la ruta pasa la opción al unidor', async () => {
    const vistas: unknown[] = []
    const hacer = (async (...a: unknown[]) => { vistas.push(a[6]); return Buffer.from('mp4') }) as typeof unir
    await atenderUnir({ clips: CLIPS, relacion: '9:16', cuadro_exacto: true }, ALM, hacer)
    await atenderUnir({ clips: CLIPS, relacion: '9:16' }, ALM, hacer)
    expect(vistas).toEqual([{ cuadro_exacto: true }, {}])
  })
})

describe.runIf(process.env.EXIGIR_FFMPEG === '1' && !FF)('ffmpeg exigido (mismo cuadro)', () => { it('CI tiene ffmpeg', () => { expect(FF).not.toBeNull() }) })
describe.skipIf(!FF)('cuadro exacto con ffmpeg REAL: el segundo elegido en el clip es el MISMO cuadro en el video unido', () => {
  it('🔴 encendido, en el orden del guion, reordenados y con un clip cortado: mismo cuadro; 0,25 s al lado, otro cuadro', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'mismo-cuadro-'))
    const correr = (args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-y', ...args]); expect(r.status, String(r.stderr).slice(-400)).toBe(0) } // corte: solo el final del error en el mensaje · firma CC3 2026-12-21
    /** el cuadro en `s` como 45×80 en color (crudo) */
    const cuadro = (archivo: string, s: number): Buffer => {
      const r = spawnSync(ff, ['-hide_banner', '-v', 'error', '-ss', String(s), '-i', archivo, '-frames:v', '1', '-vf', 'scale=45:80,format=rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 20 })
      expect(r.status).toBe(0)
      return r.stdout as Buffer
    }
    const distancia = (a: Buffer, b: Buffer) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length }
    try {
      // 4 clips de 4 s, cada uno de un color (tono) y con el contador de testsrc, que cambia en cada cuadro
      const rutas = [1, 2, 3, 4].map((n) => {
        const r = join(dir, `c${n}.mp4`)
        correr(['-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=24:duration=4', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-vf', `hue=h=${n * 80}+t*90`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', r])
        return r
      })
      const servir = (async (u: string) => { const n = Number(/c(\d)\.mp4$/.exec(u)?.[1]); return rutas[n - 1] ? new Response(readFileSync(rutas[n - 1])) : new Response('', { status: 404 }) }) as unknown as typeof fetch
      // los largos 3/4/3/2: los que acepta el ffmpeg 4.1 empaquetado (ver video-mezcla.test.ts); el plano 4 se corta a 2 s de un clip de 4
      for (const orden of [[1, 2, 3, 4], [2, 4, 1, 3]]) {
        const largos: Record<number, number> = { 1: 3, 2: 4, 3: 3, 4: 2 }
        const clips = orden.map((n) => ({ n, cortar_a_s: largos[n] }))
        const antes = process.env.FFMPEG_BIN
        process.env.FFMPEG_BIN = ff
        const salida = join(dir, `unido-${orden.join('')}.mp4`)
        const hoy = join(dir, `hoy-${orden.join('')}.mp4`)
        try {
          writeFileSync(salida, await unir(orden.map((n) => ({ url: `${ALMACEN}/videos/c${n}.mp4`, segundos: largos[n] })), 720, 1280, servir, undefined, undefined, { cuadro_exacto: true }))
          writeFileSync(hoy, await unir(orden.map((n) => ({ url: `${ALMACEN}/videos/c${n}.mp4`, segundos: largos[n] })), 720, 1280, servir))
        } finally {
          if (antes === undefined) delete process.env.FFMPEG_BIN
          else process.env.FFMPEG_BIN = antes
        }
        // el segundo que eligió el director EN EL CLIP (dentro de cada plano), y dónde lo pone la mezcla en el video unido
        for (const [plano, en_clip] of [[3, 1.25], [2, 2.5], [4, 0.75], [1, 0.5]] as const) {
          const { mezcla, avisos } = mezclaDeLosEfectos([{ n: plano, sonido: [{ papel: 'hit', en_s: en_clip }] }], clips, LOCK as never, (t) => `${ALMACEN}/kit/${t}`)
          expect(avisos).toEqual([])
          const en_video = mezcla.efectos[0].en_s
          const delClip = cuadro(rutas[plano - 1], en_clip)
          const mismo = distancia(cuadro(salida, en_video), delClip)
          const antesD = distancia(cuadro(salida, Math.max(0, en_video - 0.25)), delClip)
          const despues = distancia(cuadro(salida, en_video + 0.25), delClip)
          const donde = `orden ${orden.join(',')} · plano ${plano} · ${en_clip} s del clip → ${en_video} s del video`
          if (process.env.VER_DISTANCIAS) {
            const barrido: Array<[number, number]> = []
            for (let k = -12; k <= 12; k++) { const s = Math.round((en_video + k / 24) * 1000) / 1000; if (s >= 0) barrido.push([s, Math.round(distancia(cuadro(salida, s), delClip) * 10) / 10]) }
            const mejor = barrido.reduce((m, x) => (x[1] < m[1] ? x : m))
            console.log(donde, JSON.stringify({ mismo, mejor, barrido }))
          }
          expect(mismo, `${donde}: el mismo cuadro`).toBeLessThan(0.5)
          expect(antesD, `${donde}: 0,25 s antes es otro cuadro`).toBeGreaterThan(10)
          expect(despues, `${donde}: 0,25 s después es otro cuadro`).toBeGreaterThan(10)
          // apagado (hoy): el desfase DEPENDE de la versión de ffmpeg (medido 22-dic: el 7.1 adelanta un cuadro por clip; el 4.1 empaquetado no).
          // No se afirma: se deja a la vista con VER_DISTANCIAS. Lo que se exige es que ENCENDIDO caiga exacto con cualquier versión.
          if (process.env.VER_DISTANCIAS) console.log(donde, 'hoy:', distancia(cuadro(hoy, en_video), delClip))
        }
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 240_000)
})

describe('cuadro exacto · unir() le pasa la opción a ffmpeg (sin ffmpeg: ejecutor falso)', () => {
  /** el ejecutor falso: describe un clip con sonido y, en la llamada de unir, anota los argumentos y deja el archivo de salida */
  function ejecutorFalso() {
    const llamadas: string[][] = []
    const sondeos: string[] = []
    const correr = async (_bin: string, args: string[]) => {
      if (!args.includes('-filter_complex')) { sondeos.push(args[args.length - 1]); return { codigo: 1, out: '', err: 'Stream #0:0: Video: h264, 720x1280\nStream #0:1: Audio: aac' } }
      llamadas.push(args)
      writeFileSync(args[args.length - 1], 'mp4')
      return { codigo: 0, out: '', err: '' }
    }
    return { correr, llamadas, sondeos }
  }
  const bajarFalso = (async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })) as unknown as typeof fetch
  /** en el filtro del clip i, ¿dónde quedan fps y trim? */
  const orden = (a: string[], i: number) => {
    const f = grafo(a).split(';').find((x) => x.startsWith(`[${i}:v]`)) as string
    return { fps: f.indexOf(`fps=${FPS}`), trim: f.indexOf('trim=duration=') }
  }
  it('🔴 con cuadro_exacto: true, el argumento que recibe ffmpeg lleva fps ANTES de trim en cada clip', async () => {
    const e = ejecutorFalso()
    await unir(CLIPS, 720, 1280, bajarFalso, undefined, undefined, { cuadro_exacto: true }, e.correr)
    expect(e.llamadas).toHaveLength(1)
    for (let i = 0; i < CLIPS.length; i++) { const o = orden(e.llamadas[0], i); expect(o.fps).toBeGreaterThan(-1); expect(o.fps).toBeLessThan(o.trim) }
    // el sondeo del sonido de cada clip también pasa por el ejecutor: los 4 traen sonido, así que no se inventa silencio
    expect(e.sondeos).toHaveLength(CLIPS.length)
    expect(e.llamadas[0].join(' ')).not.toContain('anullsrc')
  })
  it('🔴 sin la opción (como hoy), trim va ANTES de fps', async () => {
    const e = ejecutorFalso()
    await unir(CLIPS, 720, 1280, bajarFalso, undefined, undefined, {}, e.correr)
    for (let i = 0; i < CLIPS.length; i++) { const o = orden(e.llamadas[0], i); expect(o.trim).toBeGreaterThan(-1); expect(o.trim).toBeLessThan(o.fps) }
  })
  it('🔴 de punta a punta: el pedido con cuadro_exacto pasa por atenderUnir → unir → ffmpeg con fps antes de trim', async () => {
    const e = ejecutorFalso()
    const r = await atenderUnir({ clips: CLIPS, relacion: '9:16', cuadro_exacto: true }, ALM, (c, an, al, _f, m, g, o) => unir(c, an, al, bajarFalso, m, g, o, e.correr))
    expect(r.codigo).toBe(200)
    expect(e.llamadas).toHaveLength(1)
    for (let i = 0; i < CLIPS.length; i++) { const o = orden(e.llamadas[0], i); expect(o.fps).toBeLessThan(o.trim) }
  })
})
