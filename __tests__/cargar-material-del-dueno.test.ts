/**
 * k1 y k2 de CC5 (🟢 FIRME 10-dic, pedido no bloqueante; compromiso de CC-CEREBRO del 17-dic):
 * el CARGADOR del material grabado del dueño (`scripts/ops/cargar-material-del-dueno.mjs`) queda sostenido por prueba.
 *  - k1 · si el almacén ya tiene el objeto con el MISMO peso, NO se vuelve a subir (un reintento no repite los gigas).
 *  - k2 · un 200 de la puerta que declara «no se pudo» retirar derivados es FALLA del archivo (la entrega no se cierra encima).
 * SIN base viva: la red entera es simulada (fetch falso); el único archivo real vive en la carpeta temporal del sistema.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

type CargarArchivo = (x: {
  ruta: string; nombre: string; path: string; bytes: number; ext: string; hash: string; esReal: boolean
}) => Promise<Record<string, unknown>>

const guion = new URL('../scripts/ops/cargar-material-del-dueno.mjs', import.meta.url).href
let cargarArchivo: CargarArchivo

let carpeta = ''
let ruta = ''
const HASH = 'a'.repeat(64)
const BYTES = 7

// el fetch falso: responde el peso del objeto, acepta subidas y contesta por la puerta; guarda cada llamada para mirarla
let pesoGuardado: number | null = null
let respuestaDeLaPuerta: Record<string, unknown> = { guardado: true }
type Llamada = { url: string; metodo: string; cabeceras: Record<string, string>; cuerpo: Record<string, unknown> | null }
let llamadas: Llamada[] = []

const fetchFalso = async (entrada: unknown, init?: { method?: string; headers?: Record<string, string>; body?: unknown }) => {
  const url = String(entrada)
  llamadas.push({
    url,
    metodo: init?.method ?? 'GET',
    cabeceras: init?.headers ?? {},
    cuerpo: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null,
  })
  if (url.includes('/storage/v1/object/info/client-videos/')) {
    if (pesoGuardado === null) return new Response('{"error":"not_found"}', { status: 404 })
    return new Response(JSON.stringify({ size: pesoGuardado }), { status: 200 })
  }
  if (url.includes('/storage/v1/object/client-videos/')) return new Response('{}', { status: 200 })
  if (url.includes('/api/brain/alimentar/dueno')) return new Response(JSON.stringify(respuestaDeLaPuerta), { status: 200 })
  throw new Error(`destino inesperado en la prueba: ${url}`)
}

const subidas = () => llamadas.filter((l) => l.metodo === 'POST' && l.url.includes('/storage/v1/object/client-videos/'))
const preguntasDePeso = () => llamadas.filter((l) => l.url.includes('/storage/v1/object/info/client-videos/'))
const registros = () => llamadas.filter((l) => l.url.includes('/api/brain/alimentar/dueno'))

const archivo = (esReal: boolean) => ({
  ruta, nombre: 'clip-de-prueba.mp4', path: 'dueno/cliente-x/clip-de-prueba.mp4', bytes: BYTES, ext: '.mp4', hash: HASH, esReal,
})

beforeAll(async () => {
  ;({ cargarArchivo } = (await import(guion)) as { cargarArchivo: CargarArchivo })
  carpeta = await mkdtemp(join(tmpdir(), 'k1k2-cargador-'))
  ruta = join(carpeta, 'clip-de-prueba.mp4')
  await writeFile(ruta, 'abcdefg') // 7 bytes de verdad: la subida abre un stream del archivo
})

afterAll(async () => {
  await rm(carpeta, { recursive: true, force: true })
})

beforeEach(() => {
  llamadas = []
  pesoGuardado = null
  respuestaDeLaPuerta = { guardado: true }
  vi.stubGlobal('fetch', fetchFalso)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('el cargador del material del dueño · k1 y k2 de CC5, sin base viva', () => {
  it('🔴 si el almacén ya tiene el objeto con el MISMO peso, NO se vuelve a subir (CC5 k1): el reintento no repite los gigas y el registro corre igual', async () => {
    pesoGuardado = BYTES
    const r = await cargarArchivo(archivo(true))
    expect(preguntasDePeso()).toHaveLength(1)
    expect(subidas()).toHaveLength(0)
    expect(registros()).toHaveLength(1)
    expect(registros()[0].cuerpo?.dry_run).toBe(false)
    expect((registros()[0].cuerpo?.archivo as Record<string, unknown>)?.hash_archivo).toBe(HASH)
    expect(r.guardado).toBe(true)
  })

  it('con peso DISTINTO sí se sube (x-upsert: los bytes del almacén deben ser los del registro), y si el objeto no existe también', async () => {
    pesoGuardado = BYTES - 2
    await cargarArchivo(archivo(true))
    expect(subidas()).toHaveLength(1)
    expect(subidas()[0].cabeceras['x-upsert']).toBe('true')

    llamadas = []
    pesoGuardado = null // el almacén responde 404: objeto nuevo
    await cargarArchivo(archivo(true))
    expect(subidas()).toHaveLength(1)
  })

  it('el ENSAYO no toca el almacén: ni pregunta el peso ni sube, y registra con dry_run true', async () => {
    await cargarArchivo(archivo(false))
    expect(preguntasDePeso()).toHaveLength(0)
    expect(subidas()).toHaveLength(0)
    expect(registros()).toHaveLength(1)
    expect(registros()[0].cuerpo?.dry_run).toBe(true)
  })

  it('🔴 un 200 de la puerta que declara «no se pudo» retirar derivados es FALLA del archivo (CC5 k2): la entrega no se cierra encima', async () => {
    respuestaDeLaPuerta = { guardado: true, actualizado: true, derivados_retirados: 'no se pudo retirar los derivados del original cambiado' }
    await expect(cargarArchivo(archivo(true))).rejects.toThrow('SIN retirar')
  })

  it('un retiro declarado en NÚMERO no es falla: el archivo pasa y la respuesta viaja entera', async () => {
    respuestaDeLaPuerta = { guardado: true, actualizado: true, derivados_retirados: 2 }
    const r = await cargarArchivo(archivo(true))
    expect(r.derivados_retirados).toBe(2)
  })
})
