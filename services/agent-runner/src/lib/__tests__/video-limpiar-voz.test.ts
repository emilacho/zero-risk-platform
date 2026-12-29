/**
 * 22-dic · S4-14 (2) · CC3 · la limpieza de voz con DeepFilterNet: lo puro (huella, argumentos, niveles, picos) y, donde estén ffmpeg y el programa
 * fijado (`DEEP_FILTER_BIN` con la huella de su plataforma), una limpieza REAL de una toma sintética (tono de voz + ruido), con un almacén falso. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ATENUACION_SUAVE_DB, HUELLAS_DE_DEEP_FILTER, NOTA_DE_PICOS, VERSION_DE_DEEP_FILTER, argumentosDeCodificar, argumentosDeDeepFilter, argumentosDeExtraer,
  argumentosDePicos, binarioDeDeepFilter, comprobarBinario, huellaDe, leerPicos, limpiarVoz, nivelesDeLaToma, pcmDelWav, plataforma,
} from '../video-limpiar-voz.js'
import { binarioDeFfmpeg } from '../video-unir.js'

const AQUI = join(__dirname, '..', '..', '..')
const pcm = (muestras: number[]) => { const b = Buffer.alloc(muestras.length * 2); muestras.forEach((m, i) => b.writeInt16LE(Math.round(m * 32767), i * 2)); return b }
const seno = (amp: number, seg: number, hz = 300, fr = 48000) => Array.from({ length: Math.round(seg * fr) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / fr))

describe('la versión fijada', () => {
  it('🔴 la huella de Linux es la misma que la imagen comprueba al construir, y baja la versión fijada', () => {
    const d = readFileSync(join(AQUI, 'Dockerfile'), 'utf8')
    const linux = HUELLAS_DE_DEEP_FILTER['linux-x64']
    expect(VERSION_DE_DEEP_FILTER).toBe('0.5.6')
    expect(d).toContain(`releases/download/v${VERSION_DE_DEEP_FILTER}/${linux.archivo}`)
    expect(d).toContain(`echo "${linux.sha256}  /usr/local/bin/deep-filter" | sha256sum -c -`)
    expect(d).toMatch(/chmod 755 \/usr\/local\/bin\/deep-filter/)
    expect(binarioDeDeepFilter({})).toBe('/usr/local/bin/deep-filter')
    expect(binarioDeDeepFilter({ DEEP_FILTER_BIN: ' C:/df.exe ' })).toBe('C:/df.exe')
  })
  it('🔴 solo corre el programa con la huella fijada de su plataforma; si falta o es otro, el motivo (nunca adivina)', async () => {
    const bien = HUELLAS_DE_DEEP_FILTER['linux-x64'].sha256
    expect(await comprobarBinario('/x', 'linux-x64', async () => bien)).toBeNull()
    expect(await comprobarBinario('/x', 'linux-x64', async () => 'f'.repeat(64))).toBe('el programa de DeepFilterNet no es la versión 0.5.6 fijada (huella ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff)')
    expect(await comprobarBinario('/x', 'win32-x64', async () => bien)).toMatch(/no es la versión 0\.5\.6/)
    expect(await comprobarBinario('/x', 'linux-x64', async () => { throw new Error('ENOENT') })).toBe('no está el programa de DeepFilterNet (/x)')
    expect(await comprobarBinario('/x', 'linux-arm64', async () => bien)).toBe('no hay huella fijada de DeepFilterNet para linux-arm64')
  })
  it('🔴 un programa que no es el fijado frena ANTES de bajar la toma', async () => {
    let bajadas = 0
    const f = (async () => { bajadas++; return new Response('x') }) as unknown as typeof fetch
    await expect(limpiarVoz('https://almacen.test/t.mp4', f, { DEEP_FILTER_BIN: join(AQUI, 'package.json') })).rejects.toThrow(/DeepFilterNet/)
    expect(bajadas).toBe(0)
  })
  it('🔴 la huella se calcula del archivo entero', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'huella-'))
    try {
      const ruta = join(dir, 'a.bin')
      writeFileSync(ruta, Buffer.from('hola'))
      expect(await huellaDe(ruta)).toBe('b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

describe('lo que se le pide a cada programa', () => {
  it('🔴 DeepFilterNet: suave con -a 18 y limpia sin límite; las dos compensan el retardo (-D)', () => {
    expect(ATENUACION_SUAVE_DB).toBe(18)
    expect(argumentosDeDeepFilter('/t/o.wav', '/t/suave', 'suave')).toEqual(['-D', '-a', '18', '-o', '/t/suave', '/t/o.wav'])
    expect(argumentosDeDeepFilter('/t/o.wav', '/t/limpia', 'limpia')).toEqual(['-D', '-o', '/t/limpia', '/t/o.wav'])
  })
  it('🔴 ffmpeg: el primer sonido de la toma, sin imagen, a 48 kHz mono en 16 bits; y la salida en m4a', () => {
    const a = argumentosDeExtraer('/t/toma', '/t/o.wav')
    for (const x of [['-map', '0:a:0'], ['-ac', '1'], ['-ar', '48000'], ['-c:a', 'pcm_s16le']]) expect(a[a.indexOf(x[0]) + 1], x[0]).toBe(x[1])
    expect(a).toContain('-vn')
    expect(a[a.length - 1]).toBe('/t/o.wav')
    const c = argumentosDeCodificar('/t/l.wav', '/t/l.m4a')
    expect(c[c.indexOf('-c:a') + 1]).toBe('aac')
    expect(c[c.length - 1]).toBe('/t/l.m4a')
  })
  it('🔴 los picos se miden en lo que QUITA el filtro (original − limpia), en la banda de la voz', () => {
    const a = argumentosDePicos('/t/o.wav', '/t/l.wav')
    expect(a.slice(a.indexOf('-i'), a.indexOf('-i') + 4)).toEqual(['-i', '/t/o.wav', '-i', '/t/l.wav'])
    const f = a[a.indexOf('-filter_complex') + 1]
    expect(f).toMatch(/^\[0:a\]\[1:a\]amix=inputs=2:weights=1 -1:normalize=0,highpass=f=250,lowpass=f=5000,aspectralstats=[^,]*measure=crest,ametadata=print:file=-$/)
  })
})

describe('la medida', () => {
  it('🔴 fondo = el 10 % más callado y voz = el 90 % de ventanas de 50 ms, en dBFS; distancia = voz − fondo', () => {
    // 2 s de fondo (seno de amplitud 0,001 → −63 dBFS) y 8 s de voz (0,5 → −9 dBFS)
    const n = nivelesDeLaToma(pcm([...seno(0.001, 2), ...seno(0.5, 8)]))!
    expect(n.fondo_db).toBeCloseTo(-63, 0)
    expect(n.voz_db).toBeCloseTo(-9, 0)
    expect(n.distancia_db).toBeCloseTo(n.voz_db - n.fondo_db, 5)
  })
  it('🔴 el silencio absoluto es el piso (−120), y menos de una ventana no se mide', () => {
    expect(nivelesDeLaToma(pcm(new Array(48000).fill(0)))).toEqual({ fondo_db: -120, voz_db: -120, distancia_db: 0 })
    expect(nivelesDeLaToma(pcm(new Array(2399).fill(0.5)))).toBeNull()
    expect(nivelesDeLaToma(pcm(new Array(2400).fill(0.5)))).not.toBeNull()
  })
  it('🔴 los picos: la mediana de la cresta por ventana (sin las que no traen número)', () => {
    const l = (xs: string[]) => xs.map((x) => `frame:1\nlavfi.aspectralstats.1.crest=${x}`).join('\n')
    expect(leerPicos(l(['10', '140', '50']))).toBe(50)
    expect(leerPicos(l(['10', '20', '30', '41']))).toBe(25)
    expect(leerPicos(l(['nan', '7']))).toBe(7)
    expect(leerPicos('nada')).toBeNull()
    expect(NOTA_DE_PICOS).toMatch(/^orientativo/)
  })
  it('🔴 el PCM del wav, aunque traiga otros bloques antes de los datos', () => {
    const datos = Buffer.from([1, 0, 2, 0])
    const bloque = (id: string, b: Buffer) => Buffer.concat([Buffer.from(id), Buffer.from(Uint32Array.of(b.length).buffer), b, b.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)])
    const wav = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVE'), bloque('fmt ', Buffer.alloc(16)), bloque('LIST', Buffer.alloc(5)), bloque('data', datos)])
    expect(pcmDelWav(wav)).toEqual(datos)
    expect(() => pcmDelWav(Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVE'), bloque('fmt ', Buffer.alloc(16))]))).toThrow(/sin datos|no es un wav/)
  })
})

describe('el corredor', () => {
  it('🔴 POST /video/limpiar-voz: con la llave interna, solo de nuestro almacén, y anuncia la capacidad', () => {
    const index = readFileSync(join(AQUI, 'src', 'index.ts'), 'utf8')
    const ruta = index.slice(index.indexOf("app.post('/video/limpiar-voz'"), index.indexOf("app.post('/video/limpiar-voz'") + 1200)
    expect(ruta).toMatch(/if \(!isAuthed\(req\)\) \{ res\.status\(401\)/)
    expect(ruta).toMatch(/direccionPermitida\(b\.url, anfitrionDelAlmacen\(\)\)/)
    expect(ruta).toMatch(/await limpiarVoz\(String\(b\.url\)\)/)
    expect(ruta).toMatch(/salidas: \{ suave: salida\(v\.salidas\.suave\), limpia: salida\(v\.salidas\.limpia\) \}/)
    expect(readFileSync(join(AQUI, 'src', 'lib', 'mirar-afuera-pedido.ts'), 'utf8')).toMatch(/video_limpiar_voz: 1/)
  })
})

// ── la limpieza REAL (solo donde estén ffmpeg y el programa fijado de esta plataforma) ──
const DF = process.env.DEEP_FILTER_BIN?.trim()
const FF = binarioDeFfmpeg()
const hayFfmpeg = spawnSync(FF, ['-version']).status === 0
const hayDf = !!DF && !!HUELLAS_DE_DEEP_FILTER[plataforma()]
describe.skipIf(!hayFfmpeg || !hayDf)('🔴 una toma real, limpiada de verdad (ffmpeg + DeepFilterNet fijado)', () => {
  const sirve = (bytes: Buffer) => (async () => new Response(new Uint8Array(bytes), { status: 200, headers: { 'content-length': String(bytes.length) } })) as unknown as typeof fetch
  const hacer = (dir: string, lavfi: string, salida: string, extra: string[] = []) => {
    const r = spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...lavfi.split(' '), ...extra, join(dir, salida)])
    if (r.status !== 0) throw new Error(String(r.stderr))
    return readFileSync(join(dir, salida))
  }
  it('voz (tono que habla y calla) con ruido de fondo: mide fondo < voz, entrega suave y limpia en m4a, distintas', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'toma-'))
    try {
      const toma = hacer(dir, '-f lavfi -i sine=frequency=220:sample_rate=48000:duration=6 -f lavfi -i anoisesrc=color=pink:seed=3:amplitude=0.05:sample_rate=48000:duration=6 -f lavfi -i color=c=gray:s=160x120:d=6',
        'toma.mp4', ['-filter_complex', '[0:a]volume=0.4,tremolo=f=1:d=1[v];[v][1:a]amix=inputs=2:normalize=0[a]', '-map', '2:v', '-map', '[a]', '-c:v', 'libx264', '-c:a', 'aac', '-shortest'])
      const v = await limpiarVoz('https://almacen.test/toma.mp4', sirve(toma), process.env)
      expect(v.version).toBe('deep-filter 0.5.6')
      expect(v.huella).toBe(HUELLAS_DE_DEEP_FILTER[plataforma()].sha256)
      expect(v.medida.voz_db).toBeGreaterThan(v.medida.fondo_db + 6)
      expect(v.medida.distancia_db).toBeCloseTo(v.medida.voz_db - v.medida.fondo_db, 5)
      expect(typeof v.medida.picos_del_fondo).toBe('number')
      for (const n of ['suave', 'limpia'] as const) expect(v.salidas[n].toString('ascii', 4, 8), n).toBe('ftyp')
      expect(v.salidas.suave.equals(v.salidas.limpia)).toBe(false)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
  it('una toma sin sonido no se limpia y lo dice', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'toma-'))
    try {
      const muda = hacer(dir, '-f lavfi -i color=c=gray:s=160x120:d=2', 'muda.mp4', ['-c:v', 'libx264'])
      await expect(limpiarVoz('https://almacen.test/muda.mp4', sirve(muda), process.env)).rejects.toThrow('la toma no trae sonido')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
})

// 29-dic · 🟡 CC6 (d4, d5) · los dos frenos, con programas falsos (sin ffmpeg ni DeepFilterNet de verdad)
describe('los frenos de la toma (programas falsos)', () => {
  const sirve = (async () => new Response(Buffer.from('mp4'), { status: 200 })) as unknown as typeof fetch
  const comprobar = async () => null
  /** un ffmpeg y un DeepFilterNet falsos: `segundos` de la toma y si el m4a sale vacío */
  const falsos = (o: { segundos: number; vacio?: 'suave' | 'limpia' }) => {
    const llamadas: string[][] = []
    const ejecutar = async (bin: string, args: string[]) => {
      llamadas.push([bin, ...args])
      if (args.includes('-hide_banner') && !args.includes('-y')) return { codigo: 1, out: '', err: `  Duration: 00:${String(Math.floor(o.segundos / 60)).padStart(2, '0')}:${String(o.segundos % 60).padStart(2, '0')}.00, start: 0.000000\n  Stream #0:1: Audio: aac` }
      const salida = args[args.length - 1]
      if (/\.m4a$/.test(salida)) writeFileSync(salida, o.vacio && salida.endsWith(`${o.vacio}.m4a`) ? Buffer.alloc(0) : Buffer.from('m4a'))
      return { codigo: 0, out: '', err: '' }
    }
    return { ejecutar: ejecutar as never, llamadas }
  }
  it('🔴 (d4) una toma de 601 s se rechaza ANTES de filtrar: DeepFilterNet no corre', async () => {
    const x = falsos({ segundos: 601 })
    await expect(limpiarVoz('https://almacen.test/larga.mp4', sirve, { DEEP_FILTER_BIN: 'deep-filter-falso' }, { ejecutar: x.ejecutar, comprobar })).rejects.toThrow('la toma dura 601 s; se limpian tomas de hasta 600 s')
    expect(x.llamadas.some((l) => l[0] === 'deep-filter-falso')).toBe(false)
    expect(x.llamadas).toHaveLength(1)
  })
  it('🔴 (d5) una versión que sale de 0 bytes es error con su motivo (nunca viaja vacía)', async () => {
    const x = falsos({ segundos: 12, vacio: 'suave' })
    await expect(limpiarVoz('https://almacen.test/t.mp4', sirve, { DEEP_FILTER_BIN: 'deep-filter-falso' }, { ejecutar: x.ejecutar, comprobar })).rejects.toThrow('la versión suave salió vacía')
    const y = falsos({ segundos: 12, vacio: 'limpia' })
    await expect(limpiarVoz('https://almacen.test/t.mp4', sirve, { DEEP_FILTER_BIN: 'deep-filter-falso' }, { ejecutar: y.ejecutar, comprobar })).rejects.toThrow('la versión limpia salió vacía')
  })
})
