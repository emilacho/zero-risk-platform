/**
 * 07-dic · M12 · el ojo (CC4 · encargo LENOVO, aprobado por Emilio): el pedido, los argumentos de ffmpeg y de python, dónde vive cada
 * cosa, la lectura del resultado y el camino entero con dependencias falsas. Con python a mano, el script rechaza (código 2) lo que no vale
 * ANTES de cargar ninguna librería pesada.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ARCHIVO_DEL_CLIP, argumentosDelOjo, argumentosDePreparar, leerResultado, MAX_SEGUNDOS_DEL_OJO, mirar, OJO_MAX_MS, PREPARAR_MAX_MS,
  rutasDelOjo, salidasEsperadas, validarPedidoDelOjo, type DependenciasDelOjo, type PedidoDelOjo, type RutasDelOjo,
} from '../video-ojo'

/** el pedido de la prueba de aceptación: tramo 1,95–3,45 s, recorte del encargo, 1080×1920 */
const ACEPTACION = { desde_s: 1.95, hasta_s: 3.45, recorte: { ancho: 1046, alto: 1860, x: 124, y: 70 }, ancho: 1080, alto: 1920, modo: 'fino', fondo: '#3a4c9a' }
const pedido = (o: Record<string, unknown> = {}): PedidoDelOjo => {
  const v = validarPedidoDelOjo({ ...ACEPTACION, ...o })
  if (!v.ok) throw new Error(v.errores.join('; '))
  return v.pedido
}
const errores = (o: unknown) => { const v = validarPedidoDelOjo(o); return v.ok ? [] : v.errores }
const RUTAS: RutasDelOjo = { python: '/usr/bin/python3', ffmpeg: '/usr/bin/ffmpeg', script: '/app/ojo/ojo.py', modelos: '/app/ojo/modelos' }

describe('M12 · el pedido del ojo', () => {
  it('🔴 el pedido de la prueba de aceptación vale tal cual, con su recorte y su fondo', () => {
    expect(validarPedidoDelOjo(ACEPTACION)).toEqual({ ok: true, pedido: ACEPTACION })
  })
  it('🔴 sin recorte ni fondo también vale, y no inventa esas claves', () => {
    const v = validarPedidoDelOjo({ desde_s: 0, hasta_s: 2, ancho: 1080, alto: 1920, modo: 'rapido' })
    expect(v).toEqual({ ok: true, pedido: { desde_s: 0, hasta_s: 2, ancho: 1080, alto: 1920, modo: 'rapido' } })
  })
  it('🔴 el tramo: desde ≥ 0, dura al menos 0,1 s y como mucho el máximo', () => {
    expect(errores({ ...ACEPTACION, desde_s: -1 })).toEqual(['desde_s debe ser un número ≥ 0'])
    expect(errores({ ...ACEPTACION, hasta_s: 2.0 })).toEqual(['el tramo dura menos de 0,1 s'])
    expect(errores({ ...ACEPTACION, desde_s: 0, hasta_s: 0.1 })).toEqual([])
    expect(errores({ ...ACEPTACION, desde_s: 0, hasta_s: MAX_SEGUNDOS_DEL_OJO })).toEqual([])
    expect(errores({ ...ACEPTACION, desde_s: 0, hasta_s: MAX_SEGUNDOS_DEL_OJO + 0.01 })).toEqual([`el tramo dura más de ${MAX_SEGUNDOS_DEL_OJO} s`])
    expect(errores({ ...ACEPTACION, hasta_s: 'tres' })).toEqual(['hasta_s debe ser un número'])
    expect(errores({ ...ACEPTACION, desde_s: Number.NaN })).toEqual(['desde_s debe ser un número ≥ 0'])
  })
  it('🔴 las medidas: enteras, pares, de 64 a 2160', () => {
    expect(errores({ ...ACEPTACION, ancho: 1081 })).toEqual(['ancho debe ser un entero par entre 64 y 2160'])
    expect(errores({ ...ACEPTACION, alto: 2162 })).toEqual(['alto debe ser un entero par entre 64 y 2160'])
    expect(errores({ ...ACEPTACION, ancho: 62 })).toEqual(['ancho debe ser un entero par entre 64 y 2160'])
    expect(errores({ ...ACEPTACION, ancho: 64, alto: 2160 })).toEqual([])
    expect(errores({ ...ACEPTACION, alto: 1920.5 })).toEqual(['alto debe ser un entero par entre 64 y 2160'])
  })
  it('🔴 el modo es del catálogo y el fondo un #rrggbb', () => {
    expect(errores({ ...ACEPTACION, modo: 'lento' })).toEqual(['modo debe ser fino o rapido'])
    expect(errores({ ...ACEPTACION, fondo: 'azul' })).toEqual(['fondo debe ser un color #rrggbb'])
    expect(errores({ ...ACEPTACION, fondo: '#3a4c9' })).toEqual(['fondo debe ser un color #rrggbb'])
  })
  it('🔴 el recorte: ancho y alto ≥ 16, x e y ≥ 0, todos enteros', () => {
    const malo = 'recorte debe traer ancho, alto, x e y enteros (ancho y alto ≥ 16)'
    expect(errores({ ...ACEPTACION, recorte: { ancho: 15, alto: 1860, x: 0, y: 0 } })).toEqual([malo])
    expect(errores({ ...ACEPTACION, recorte: { ancho: 1046, alto: 1860, x: -1, y: 0 } })).toEqual([malo])
    expect(errores({ ...ACEPTACION, recorte: { ancho: 1046, alto: 1860, x: 1.5, y: 0 } })).toEqual([malo])
    expect(errores({ ...ACEPTACION, recorte: null })).toEqual([malo])
    expect(errores({ ...ACEPTACION, recorte: { ancho: 16, alto: 16, x: 0, y: 0 } })).toEqual([])
  })
  it('🔴 lo que no es un objeto no vale', () => {
    expect(errores(null)).toEqual(['el pedido del ojo no es un objeto'])
    expect(errores([ACEPTACION])).toEqual(['el pedido del ojo no es un objeto'])
  })
})

describe('M12 · los argumentos', () => {
  it('🔴 preparar: el tramo exacto, recorte → escala → 30 cuadros, sin sonido, casi sin pérdida', () => {
    expect(argumentosDePreparar('/t/entrada.mp4', pedido(), '/t/clip.mp4')).toEqual([
      '-hide_banner', '-loglevel', 'error', '-y', '-ss', '1.95', '-t', '1.5', '-i', '/t/entrada.mp4',
      '-vf', 'crop=1046:1860:124:70,scale=1080:1920:flags=lanczos,fps=30', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '10', '/t/clip.mp4',
    ])
  })
  it('🔴 preparar sin recorte: solo escala y cuadros', () => {
    const a = argumentosDePreparar('e.mp4', pedido({ recorte: undefined, desde_s: 0, hasta_s: 2 }), 'c.mp4')
    expect(a[a.indexOf('-vf') + 1]).toBe('scale=1080:1920:flags=lanczos,fps=30')
    const i = a.indexOf('-ss')
    expect([a[i], a[i + 1], a[i + 2], a[i + 3]]).toEqual(['-ss', '0', '-t', '2'])
  })
  it('🔴 el ojo: python aislado (-I), el script, el clip, la carpeta y UN JSON con los modelos, ffmpeg y el fondo', () => {
    const a = argumentosDelOjo(RUTAS, pedido(), '/t/clip.mp4', '/t', posix.join)
    const [aislado, script, clip, carpeta, json, ...resto] = a
    expect([aislado, script, clip, carpeta, resto]).toEqual(['-I', '/app/ojo/ojo.py', '/t/clip.mp4', '/t', []])
    expect(JSON.parse(json)).toEqual({
      modo: 'fino',
      modelos: { multiclase: '/app/ojo/modelos/selfie_multiclass_256x256.tflite', fino: '/app/ojo/modelos/birefnet-general-lite.onnx' },
      ffmpeg: '/usr/bin/ffmpeg',
      fondo: '#3a4c9a',
    })
  })
  it('🔴 en modo rápido no pide el modelo fino; sin fondo no manda fondo', () => {
    const a = argumentosDelOjo(RUTAS, pedido({ modo: 'rapido', fondo: undefined }), 'c', 'o', posix.join)
    expect(JSON.parse(a[4])).toEqual({ modo: 'rapido', modelos: { multiclase: '/app/ojo/modelos/selfie_multiclass_256x256.tflite' }, ffmpeg: '/usr/bin/ffmpeg' })
  })
  it('🔴 salidas: las cuatro de siempre y sobre-fondo.mp4 solo si se pidió fondo', () => {
    expect(salidasEsperadas(pedido())).toEqual(['mascara.mp4', 'persona.webm', 'caras.json', 'medidas.json', 'sobre-fondo.mp4'])
    expect(salidasEsperadas(pedido({ fondo: undefined }))).toEqual(['mascara.mp4', 'persona.webm', 'caras.json', 'medidas.json'])
  })
  it('🔴 rutas: python, ffmpeg y modelos del entorno; si faltan, los del sistema y la carpeta junto al script', () => {
    const aqui = join('/app', 'src', 'lib')
    expect(rutasDelOjo({}, aqui)).toEqual({ python: 'python3', ffmpeg: 'ffmpeg', script: join('/app', 'ojo', 'ojo.py'), modelos: join('/app', 'ojo', 'modelos') })
    expect(rutasDelOjo({ PYTHON_PATH: ' /py ', FFMPEG_BIN: '/ff', OJO_MODELOS: '/m' }, aqui)).toEqual({ python: '/py', ffmpeg: '/ff', script: join('/app', 'ojo', 'ojo.py'), modelos: '/m' })
    expect(rutasDelOjo({ PYTHON_PATH: '  ' }, aqui).python).toBe('python3')
  })
})

const MEDIDAS = { modo: 'fino', cuadros: 2, fps: 30, ancho: 1080, alto: 1920, ms_por_cuadro: 10, cuadros_con_cara: 1, temblor_medio: 0.01 }
const CARAS = [{ t: 0, caja: [0.5, 0.3, 0.4, 0.4] }, { t: 0.0333, caja: null }]

describe('M12 · leer lo que dejó el ojo', () => {
  it('🔴 medidas y caras que cuadran se devuelven tal cual', () => {
    expect(leerResultado(JSON.stringify(MEDIDAS), JSON.stringify(CARAS))).toEqual({ medidas: MEDIDAS, caras: CARAS })
  })
  it('🔴 roto, sin cuadros o con caras que no cuadran: un motivo claro', () => {
    expect(leerResultado('{', '[]')).toBe('el ojo dejó un resultado que no se puede leer')
    expect(leerResultado(JSON.stringify({ ...MEDIDAS, cuadros: 0 }), '[]')).toBe('el ojo no miró ningún cuadro')
    expect(leerResultado(JSON.stringify({ ...MEDIDAS, cuadros: 1.5 }), '[]')).toBe('el ojo no miró ningún cuadro')
    expect(leerResultado(JSON.stringify(MEDIDAS), JSON.stringify([CARAS[1]]))).toBe('las caras no cuadran con los cuadros del clip')
    expect(leerResultado(JSON.stringify(MEDIDAS), '{}')).toBe('las caras no cuadran con los cuadros del clip')
  })
})

function falsas(o: { fallaPreparar?: boolean; fallaOjo?: boolean; faltan?: string[]; medidas?: unknown; caras?: unknown } = {}) {
  const llamadas: Array<{ bin: string; args: string[]; tope: number }> = []
  const creadas: string[] = []
  const d: DependenciasDelOjo = {
    correr: async (bin, args, tope) => {
      llamadas.push({ bin, args, tope })
      if (bin === RUTAS.ffmpeg && o.fallaPreparar) throw new Error('códec raro')
      if (bin === RUTAS.python && o.fallaOjo) throw new Error('terminó con código 1: sin memoria')
    },
    existe: async (ruta) => !(o.faltan ?? []).some((f) => ruta.endsWith('/' + f)),
    leer: async (ruta) => (ruta.endsWith('medidas.json') ? JSON.stringify(o.medidas ?? MEDIDAS) : JSON.stringify(o.caras ?? CARAS)),
    crear: async (c) => { creadas.push(c) },
    unir: posix.join,
  }
  return { d, llamadas, creadas }
}

describe('M12 · el camino entero (dependencias falsas)', () => {
  it('🔴 crea la carpeta, prepara con ffmpeg (su tope) y mira con python (su tope), en ese orden; devuelve medidas y caras', async () => {
    const f = falsas()
    const r = await mirar('/in/clip.mp4', pedido(), '/t/ojo', RUTAS, f.d)
    expect(r).toEqual({ ok: true, carpeta: '/t/ojo', medidas: MEDIDAS, caras: CARAS })
    expect(f.creadas).toEqual(['/t/ojo'])
    expect(f.llamadas.map((l) => [l.bin, l.tope])).toEqual([[RUTAS.ffmpeg, PREPARAR_MAX_MS], [RUTAS.python, OJO_MAX_MS]])
    expect(f.llamadas[0].args).toEqual(argumentosDePreparar('/in/clip.mp4', pedido(), `/t/ojo/${ARCHIVO_DEL_CLIP}`))
    expect(f.llamadas[1].args).toEqual(argumentosDelOjo(RUTAS, pedido(), `/t/ojo/${ARCHIVO_DEL_CLIP}`, '/t/ojo', posix.join))
  })
  it('🔴 si preparar falla, no llama al ojo y dice por qué', async () => {
    const f = falsas({ fallaPreparar: true })
    expect(await mirar('/in/c.mp4', pedido(), '/t', RUTAS, f.d)).toEqual({ ok: false, motivo: 'no se pudo preparar el clip: códec raro' })
    expect(f.llamadas).toHaveLength(1)
  })
  it('🔴 si el ojo falla, dice por qué', async () => {
    const f = falsas({ fallaOjo: true })
    expect(await mirar('/in/c.mp4', pedido(), '/t', RUTAS, f.d)).toEqual({ ok: false, motivo: 'el ojo falló: terminó con código 1: sin memoria' })
  })
  it('🔴 si falta una salida (también sobre-fondo.mp4 cuando se pidió fondo), dice cuáles', async () => {
    expect(await mirar('/in/c.mp4', pedido(), '/t', RUTAS, falsas({ faltan: ['persona.webm', 'sobre-fondo.mp4'] }).d)).toEqual({ ok: false, motivo: 'el ojo no dejó persona.webm, sobre-fondo.mp4' })
    expect(await mirar('/in/c.mp4', pedido({ fondo: undefined }), '/t', RUTAS, falsas({ faltan: ['sobre-fondo.mp4'] }).d)).toMatchObject({ ok: true })
  })
  it('🟡 de CC5 · si el ojo dejó un resultado que no cuadra (0 cuadros o caras de más), mirar NO da ok: devuelve el motivo', async () => {
    expect(await mirar('/in/c.mp4', pedido(), '/t', RUTAS, falsas({ medidas: { ...MEDIDAS, cuadros: 0 } }).d)).toEqual({ ok: false, motivo: 'el ojo no miró ningún cuadro' })
    expect(await mirar('/in/c.mp4', pedido(), '/t', RUTAS, falsas({ caras: [...CARAS, CARAS[0]] }).d)).toEqual({ ok: false, motivo: 'las caras no cuadran con los cuadros del clip' })
  })
})

const python = ['python3', 'python'].find((p) => spawnSync(p, ['--version']).status === 0)
describe.skipIf(!python)('M12 · el script de verdad rechaza lo que no vale (código 2) sin cargar librerías', () => {
  const SCRIPT = join(__dirname, '..', '..', '..', 'ojo', 'ojo.py')
  const correr = (...args: string[]) => spawnSync(python as string, ['-I', SCRIPT, ...args], { encoding: 'utf8' })
  it('🔴 argumentos de menos, JSON roto, modo raro, modelos que no existen, sin ffmpeg, fondo malo o clip que no existe', () => {
    const dir = mkdtempSync(join(tmpdir(), 'zr-ojo-'))
    try {
      const clip = join(dir, 'clip.mp4'); writeFileSync(clip, 'x')
      const modelo = join(dir, 'm.tflite'); writeFileSync(modelo, 'x')
      const bueno = { modo: 'rapido', modelos: { multiclase: modelo }, ffmpeg: 'ffmpeg' }
      expect(correr(clip, dir).status).toBe(2)
      expect(correr(clip, dir, '{').status).toBe(2)
      expect(correr(clip, dir, JSON.stringify({ ...bueno, modo: 'lento' })).status).toBe(2)
      expect(correr(clip, dir, JSON.stringify({ ...bueno, modelos: { multiclase: join(dir, 'no.tflite') } })).status).toBe(2)
      expect(correr(clip, dir, JSON.stringify({ ...bueno, modo: 'fino' })).status).toBe(2)
      expect(correr(clip, dir, JSON.stringify({ ...bueno, ffmpeg: '' })).status).toBe(2)
      expect(correr(clip, dir, JSON.stringify({ ...bueno, fondo: 'azul' })).status).toBe(2)
      expect(correr(join(dir, 'no.mp4'), dir, JSON.stringify(bueno)).status).toBe(2)
      const r = correr(clip, dir, JSON.stringify({ ...bueno, fondo: 'azul' }))
      expect(r.stderr).toContain('pedido del ojo no válido')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
