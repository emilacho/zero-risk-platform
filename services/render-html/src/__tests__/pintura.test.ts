/**
 * 2-dic · «súmale todo» parte 4 · el paso de pintura (CC4 · opción A de LENOVO: solo el motor · US$ 0). Corre en el CI de la raíz.
 *  · qué pintura se acepta en el pedido, y que ningún archivo bajado pise `pintura.png`;
 *  · el paso corre APARTE (python, sin consola, un solo JSON), con tope; si falla, se pasa o no deja la imagen, la pieza SIGUE con
 *    una imagen lisa del color de fondo de la marca y el trabajo deja un aviso (que se ve en su estado);
 *  · con python + numpy + Pillow a mano, el script de verdad: pinta, es determinista y rechaza lo que no vale.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { hostsPermitidos, validarPedidoVideo } from '../logica'
import { ColaDeRenders, estadoPublico } from '../cola'
import { ARCHIVO_DE_LA_PINTURA, argumentosDeLaPintura, PINTURA_MAX_MS, pintarElFondo, pngDeUnColor, SEMILLA_MAXIMA, validarPintura, type DependenciasDeLaPintura, type PinturaDelPedido } from '../pintura'

const HOSTS = hostsPermitidos('abc.supabase.co')
const PINTURA: PinturaDelPedido = { estilo: 'acuarela', colores: { fondo: '#fdfbf6', a: '#3a4c9a', b: '#dca448', c: '#2b8a8a' }, semilla: 7 }
const video = (o: Record<string, unknown> = {}) => ({ html: '<html><head></head><body></body></html>', ancho: 1080, alto: 1920, segundos: 12, archivos: [{ nombre: 'base.mp4', url: 'https://abc.supabase.co/x/base.mp4' }], ...o })
const SCRIPT = join(__dirname, '..', '..', 'pintura', 'acuarela.py')

/** lee un PNG: tamaño, tipo de color y sus trozos con la suma de control verificada */
function leerPng(b: Buffer) {
  expect(b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
  const trozos: Record<string, Buffer> = {}
  for (let i = 8; i < b.length;) {
    const largo = b.readUInt32BE(i), tipo = b.toString('ascii', i + 4, i + 8), datos = b.subarray(i + 8, i + 8 + largo)
    expect(b.readUInt32BE(i + 8 + largo), `suma de ${tipo}`).toBe(crc32(b.subarray(i + 4, i + 8 + largo)))
    trozos[tipo] = Buffer.concat([trozos[tipo] ?? Buffer.alloc(0), datos])
    i += 12 + largo
  }
  return { ancho: trozos.IHDR.readUInt32BE(0), alto: trozos.IHDR.readUInt32BE(4), bits: trozos.IHDR[8], tipo: trozos.IHDR[9], idat: trozos.IDAT, fin: 'IEND' in trozos }
}

describe('«súmale todo» 4 · qué pintura acepta el pedido', () => {
  it('🔴 sin pintura, el pedido sale igual que siempre (ni la llave aparece)', () => {
    const v = validarPedidoVideo(video(), HOSTS)
    expect(v.ok && 'pintura' in v.valor).toBe(false)
    expect(validarPintura(undefined)).toBeUndefined()
  })
  it('🔴 la pintura válida pasa tal cual (sin campos de más)', () => {
    const v = validarPedidoVideo(video({ pintura: { ...PINTURA, extra: 1, colores: { ...PINTURA.colores, d: '#000000' } } }), HOSTS)
    expect(v.ok && v.valor.pintura).toEqual(PINTURA)
    expect(validarPintura({ ...PINTURA, semilla: 0 })).toEqual({ ...PINTURA, semilla: 0 })
    expect(validarPintura({ ...PINTURA, semilla: SEMILLA_MAXIMA })).toEqual({ ...PINTURA, semilla: SEMILLA_MAXIMA })
  })
  it('🔴 lo que no vale rechaza el pedido, con el motivo', () => {
    const casos: Array<[unknown, RegExp]> = [
      [null, /pintura debe ser un objeto/], ['acuarela', /pintura debe ser un objeto/],
      [{ ...PINTURA, estilo: 'oleo' }, /estilo de pintura desconocido \(hay: acuarela\)/],
      [{ ...PINTURA, colores: { ...PINTURA.colores, b: '#fff' } }, /4 colores/], [{ ...PINTURA, colores: { ...PINTURA.colores, c: undefined } }, /4 colores/],
      [{ ...PINTURA, colores: undefined }, /4 colores/], [{ ...PINTURA, colores: { ...PINTURA.colores, fondo: '#fdfbf6;x' } }, /4 colores/],
      [{ ...PINTURA, semilla: -1 }, /semilla/], [{ ...PINTURA, semilla: 1.5 }, /semilla/], [{ ...PINTURA, semilla: SEMILLA_MAXIMA + 1 }, /semilla/], [{ ...PINTURA, semilla: '7' }, /semilla/],
    ]
    for (const [x, motivo] of casos) {
      const v = validarPedidoVideo(video({ pintura: x }), HOSTS)
      expect(v.ok, JSON.stringify(x)).toBe(false)
      expect(!v.ok && v.error, JSON.stringify(x)).toMatch(motivo)
    }
  })
  it('🔴 con pintura, ningún archivo bajado puede llamarse pintura.png (sin pintura, sí)', () => {
    const archivos = [{ nombre: 'Pintura.PNG', url: 'https://abc.supabase.co/x/p.png' }]
    const v = validarPedidoVideo(video({ archivos, pintura: PINTURA }), HOSTS)
    expect(!v.ok && v.error).toMatch(/pintura\.png es el nombre de la pintura/)
    expect(validarPedidoVideo(video({ archivos }), HOSTS).ok).toBe(true)
    expect(ARCHIVO_DE_LA_PINTURA).toBe('pintura.png')
  })
})

describe('«súmale todo» 4 · el paso aparte', () => {
  it('🔴 un solo JSON como argumento, python aislado (-I), la salida en la carpeta del trabajo', () => {
    expect(argumentosDeLaPintura(PINTURA, 540, 960, '/app/pintura/acuarela.py', '/tmp/t/pintura.png')).toEqual([
      '-I', '/app/pintura/acuarela.py', '/tmp/t/pintura.png', JSON.stringify({ ancho: 540, alto: 960, colores: PINTURA.colores, semilla: 7 }),
    ])
  })
  it('🔴 la reserva: un PNG válido de 1×1 con EXACTAMENTE el color de fondo', () => {
    for (const [hex, rgb] of [['#fdfbf6', [0xfd, 0xfb, 0xf6]], ['#0A1B2c', [0x0a, 0x1b, 0x2c]]] as const) {
      const png = leerPng(pngDeUnColor(hex))
      expect(png).toMatchObject({ ancho: 1, alto: 1, bits: 8, tipo: 2, fin: true })
      expect([...inflateSync(png.idat)]).toEqual([0, ...rgb])
    }
  })

  const falso = (o: Partial<DependenciasDeLaPintura> = {}) => {
    const log: string[] = []
    const escritos: Record<string, Buffer> = {}
    const d: DependenciasDeLaPintura = {
      correr: async (args, tope) => { log.push(`correr ${args[1]} ${args[2]} ${tope}`) },
      quedo: async (r) => { log.push(`quedo ${r}`); return true },
      escribir: async (r, b) => { escritos[r] = b },
      unir: (...p) => p.join('/'),
      script: 'acuarela.py',
      ...o,
    }
    return { d, log, escritos }
  }
  it('🔴 si la pintura sale: sin aviso, sin reserva, con el tope del paso y revisando que la imagen quedó', async () => {
    const f = falso()
    expect(await pintarElFondo(PINTURA, 540, 960, '/t', f.d)).toBeNull()
    expect(f.log).toEqual([`correr acuarela.py /t/pintura.png ${PINTURA_MAX_MS}`, 'quedo /t/pintura.png'])
    expect(f.escritos).toEqual({})
    expect(PINTURA_MAX_MS).toBe(120_000)
  })
  it('🔴 si el paso falla (o se pasa del tope): color de fondo en pintura.png y un aviso con el motivo', async () => {
    const f = falso({ correr: async () => { throw new Error('terminó con código 1:\n  ModuleNotFoundError:   numpy') } })
    const aviso = await pintarElFondo(PINTURA, 540, 960, '/t', f.d)
    expect(aviso).toBe('la pintura (acuarela) falló y la pieza salió con el color de fondo de la marca: terminó con código 1: ModuleNotFoundError: numpy')
    expect(Object.keys(f.escritos)).toEqual(['/t/pintura.png'])
    expect(f.escritos['/t/pintura.png'].equals(pngDeUnColor('#fdfbf6'))).toBe(true)
  })
  it('🔴 si el paso termina bien pero NO deja la imagen: también reserva y aviso', async () => {
    const f = falso({ quedo: async () => false })
    expect(await pintarElFondo(PINTURA, 540, 960, '/t', f.d)).toMatch(/color de fondo de la marca: no dejó la imagen$/)
    expect(Object.keys(f.escritos)).toEqual(['/t/pintura.png'])
  })
})

describe('«súmale todo» 4 · la imagen del servidor trae el paso', () => {
  it('🔴 python3 + numpy + Pillow del sistema, la carpeta del script copiada y PYTHON_PATH apuntando a ese python', () => {
    const d = readFileSync(join(__dirname, '..', '..', 'Dockerfile'), 'utf8')
    for (const x of [/^\s+python3 \\\r?$/m, /^\s+python3-numpy \\\r?$/m, /^\s+python3-pil \\\r?$/m, /^COPY pintura \.\/pintura\r?$/m, /PYTHON_PATH=\/usr\/bin\/python3/]) expect(d, String(x)).toMatch(x)
  })
  it('🔴 el script está donde lo busca el servicio (junto a src/, en pintura/acuarela.py)', () => {
    expect(readFileSync(join(__dirname, '..', 'video.ts'), 'utf8')).toContain("join(dirname(fileURLToPath(import.meta.url)), '..', 'pintura', 'acuarela.py')")
    expect(readFileSync(SCRIPT, 'utf8')).toContain('def pintar(d):')
  })
})

describe('«súmale todo» 4 · el aviso se ve en el estado del trabajo', () => {
  it('🔴 el dibujante avisa, el trabajo queda LISTO (no falla) y su estado trae los avisos; sin avisos, el estado sale como siempre', async () => {
    const c = new ColaDeRenders<string>(async (p, _id, avisar) => { if (p === 'con') { avisar('uno'); avisar('dos') } return Buffer.from('mp4') })
    const a = c.agregar('con')!, b = c.agregar('sin')!
    await c.vaciar()
    expect(estadoPublico(c.ver(a.id)!)).toMatchObject({ estado: 'listo', avisos: ['uno', 'dos'], bytes: 3 })
    expect('avisos' in estadoPublico(c.ver(b.id)!)).toBe(false)
  })
})

const conPython = (() => {
  for (const py of [process.env.PYTHON_PATH, 'python3', 'python'].filter(Boolean) as string[]) {
    const r = spawnSync(py, ['-c', 'import numpy, PIL'], { encoding: 'utf8' })
    if (r.status === 0) return py
  }
  return null
})()

describe.skipIf(!conPython)('«súmale todo» 4 · el script de verdad (python + numpy + Pillow)', () => {
  const pintar = (datos: unknown, salida: string) => spawnSync(conPython!, ['-I', SCRIPT, salida, JSON.stringify(datos)], { encoding: 'utf8' })
  it('🔴 pinta un PNG del tamaño pedido, determinista: misma semilla = mismos bytes; otra semilla u otros colores = otra imagen', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pintura-'))
    try {
      const datos = { ancho: 96, alto: 160, colores: PINTURA.colores, semilla: 7 }
      for (const [n, d] of [['a', datos], ['b', datos], ['c', { ...datos, semilla: 8 }], ['d', { ...datos, colores: { ...PINTURA.colores, a: '#c8553d' } }]] as const)
        expect(pintar(d, join(dir, `${n}.png`)).status, n).toBe(0)
      const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((n) => readFileSync(join(dir, `${n}.png`)))
      expect(leerPng(a)).toMatchObject({ ancho: 96, alto: 160 })
      expect(a.equals(b)).toBe(true)
      expect(a.equals(c)).toBe(false)
      expect(a.equals(d)).toBe(false)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
  it('🔴 rechaza (código 2, sin imagen) lo que no vale: falta un color, tamaño fuera de rango, semilla mala, JSON roto, sin argumentos', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pintura-'))
    try {
      const bien = { ancho: 96, alto: 160, colores: PINTURA.colores, semilla: 7 }
      const malos = [{ ...bien, colores: { ...PINTURA.colores, c: '#fff' } }, { ...bien, ancho: 63 }, { ...bien, alto: 2161 }, { ...bien, ancho: 96.5 }, { ...bien, semilla: -1 }, { ...bien, semilla: true }, { ...bien, colores: null }]
      for (const m of malos) {
        const r = pintar(m, join(dir, 'x.png'))
        expect(r.status, JSON.stringify(m)).toBe(2)
        expect(r.stderr).toMatch(/pedido de pintura no v/)
      }
      expect(spawnSync(conPython!, ['-I', SCRIPT, join(dir, 'x.png'), '{roto'], { encoding: 'utf8' }).status).toBe(2)
      expect(spawnSync(conPython!, ['-I', SCRIPT], { encoding: 'utf8' }).status).toBe(2)
      expect(() => readFileSync(join(dir, 'x.png'))).toThrow()
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
  it('🔴 el aviso MIT de los pinceles va en el script', () => {
    expect(readFileSync(SCRIPT, 'utf8')).toContain('MIT License · Copyright (c) 2026 cloveric')
    expect(execFileSync(conPython!, ['-I', '-c', 'print(1)'], { encoding: 'utf8' }).trim()).toBe('1')
  })
})
