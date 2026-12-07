/**
 * 🟡 CC5 #1339 · el pegamento real del render con la pintura (video.ts), con sus dependencias de verdad:
 *  · r1/r2: con `pintura` y un python que no existe, el paso deja `pintura.png` con el color de fondo y AVISA;
 *    sin `pintura` no hace nada;
 *  · r3: solo cuenta como pintura un archivo que empieza con la firma PNG.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ARCHIVO_DE_LA_PINTURA, pngDeUnColor, type PinturaDelPedido } from '../pintura'
import { pintarSiHaceFalta, quedoUnPng } from '../video'

const PINTURA: PinturaDelPedido = { estilo: 'acuarela', colores: { fondo: '#fdfbf6', a: '#3a4c9a', b: '#dca448', c: '#2b8a8a' }, semilla: 7 }

describe('🟡 CC5 #1339 · el paso de pintura del render, con las dependencias reales', () => {
  let carpeta = ''
  const pythonAntes = process.env.PYTHON_PATH
  beforeEach(() => {
    carpeta = mkdtempSync(join(tmpdir(), 'zr-video-pintura-'))
    process.env.PYTHON_PATH = join(carpeta, 'no-existe-este-python')
  })
  afterEach(() => {
    if (pythonAntes === undefined) delete process.env.PYTHON_PATH
    else process.env.PYTHON_PATH = pythonAntes
    rmSync(carpeta, { recursive: true, force: true })
  })

  it('🔴 r1 y r2 · con pintura y un python que no corre: queda pintura.png con el color de fondo y el trabajo recibe el aviso', async () => {
    const avisos: string[] = []
    await pintarSiHaceFalta({ pintura: PINTURA, ancho: 1080, alto: 1920 }, carpeta, (t) => avisos.push(t))
    const ruta = join(carpeta, ARCHIVO_DE_LA_PINTURA)
    expect(existsSync(ruta)).toBe(true)
    expect(readFileSync(ruta).equals(pngDeUnColor(PINTURA.colores.fondo))).toBe(true)
    expect(avisos).toHaveLength(1)
    expect(avisos[0]).toMatch(/^la pintura \(acuarela\) falló y la pieza salió con el color de fondo de la marca: /)
  })

  it('🔴 sin pintura en el pedido: no escribe nada ni avisa', async () => {
    const avisos: string[] = []
    await pintarSiHaceFalta({ ancho: 1080, alto: 1920 }, carpeta, (t) => avisos.push(t))
    expect(existsSync(join(carpeta, ARCHIVO_DE_LA_PINTURA))).toBe(false)
    expect(avisos).toEqual([])
  })

  it('🔴 el render llama al paso con su `avisar`, después de bajar los archivos y antes de escribir el documento', () => {
    const fuente = readFileSync(join(__dirname, '..', 'video.ts'), 'utf8')
    const render = fuente.substring(fuente.indexOf('export async function renderVideo('))
    const bajar = render.indexOf('await bajarArchivo(')
    const pintar = render.indexOf('await pintarSiHaceFalta(p, carpeta, avisar)')
    const documento = render.indexOf("writeFile(join(carpeta, 'index.html')")
    expect(bajar).toBeGreaterThan(-1)
    expect(pintar).toBeGreaterThan(bajar)
    expect(documento).toBeGreaterThan(pintar)
  })

  it('🔴 r3 · quedoUnPng: un PNG sí; un archivo de 8 bytes que no es PNG, uno corto o uno que no existe, no', async () => {
    const png = join(carpeta, 'si.png')
    writeFileSync(png, pngDeUnColor('#123456'))
    expect(await quedoUnPng(png)).toBe(true)
    const ocho = join(carpeta, 'ocho.png')
    writeFileSync(ocho, Buffer.from('12345678'))
    expect(await quedoUnPng(ocho)).toBe(false)
    const casi = join(carpeta, 'casi.png')
    writeFileSync(casi, Buffer.concat([pngDeUnColor('#123456').subarray(0, 7), Buffer.from([0x00])]))
    expect(await quedoUnPng(casi)).toBe(false)
    const corto = join(carpeta, 'corto.png')
    writeFileSync(corto, pngDeUnColor('#123456').subarray(0, 5))
    expect(await quedoUnPng(corto)).toBe(false)
    expect(await quedoUnPng(join(carpeta, 'no-existe.png'))).toBe(false)
  })
})
