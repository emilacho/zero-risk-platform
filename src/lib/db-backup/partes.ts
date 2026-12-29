/**
 * El respaldo semanal en PARTES de menos de 40 MB, y la conexión con reintentos.
 *
 * Por qué (CC3, 29-dic, DALE de Emilio «arreglar el respaldo»): la bodega del proyecto no acepta archivos de más de 50 MB
 * (plan Free: `fileSizeLimit` del proyecto y de la cubeta `db-backups` = 52.428.800, medido el 29-dic). El respaldo creció
 * 31,7 → 36,8 → 43,0 MB (26-oct, 1-nov, 8-nov) y desde el 15-nov ya no cabía: la subida fallaba y no quedaba nada.
 * Además, el 27-dic la conexión falló una vez de paso (EAUTHQUERY del pooler con la base sin memoria) y no se reintentó.
 *
 * Cada parte es un .sql.gz COMPLETO por sí mismo: se abre solo, tiene sentencias enteras (nunca corta una a la mitad) y
 * repite la cabecera de sesión, así que se restaura corriendo las partes en orden (o una sola, para mirar una tabla).
 */
import { createGzip, type Gzip } from 'node:zlib'
import type { Writable } from 'node:stream'
import type { Escribir } from './volcado'

/** lo que acepta la bodega por archivo (medido el 29-dic en el proyecto y en la cubeta `db-backups`) */
export const LIMITE_DE_LA_BODEGA = 52_428_800
/** se cambia de parte al pasar este tamaño comprimido: 10 MB de margen para lo que el compresor aún guarda y el último trozo */
export const CORTE_POR_PARTE = 40 * 1024 * 1024

export interface OpcionesPartes {
  /** abre el archivo de la parte n (1, 2, …) */
  abrir: (n: number) => Writable
  /** texto con el que empieza la parte n (la cabecera de sesión para que cada parte se pueda restaurar sola) */
  cabecera?: (n: number) => string
  corte?: number
}

export interface Partes {
  escribir: Escribir
  /** cierra la última parte y devuelve los bytes comprimidos de cada una, en orden */
  cerrar: () => Promise<number[]>
}

/**
 * Un escritor que reparte en archivos .gz independientes. Cada llamada a `escribir` es un bloque que NUNCA se parte:
 * el cambio de parte ocurre solo ANTES de un bloque, cuando la parte actual ya pasó el corte.
 */
export function escribirEnPartes(op: OpcionesPartes): Partes {
  const corte = op.corte ?? CORTE_POR_PARTE
  const bytes: number[] = []
  let gz: Gzip | null = null
  let terminado: Promise<void> = Promise.resolve()
  let falla: Error | null = null

  const abrirParte = async () => {
    const n = bytes.length + 1
    const destino = op.abrir(n)
    const g = createGzip({ level: 6 })
    bytes.push(0)
    const i = bytes.length - 1
    g.on('data', (c: Buffer) => { bytes[i] += c.length })
    terminado = new Promise<void>((resolve, reject) => {
      destino.on('finish', () => resolve())
      destino.on('error', (e: Error) => { falla = e; reject(e) })
      g.on('error', (e: Error) => { falla = e; reject(e) })
    })
    terminado.catch(() => { /* el error sale por escribir() o por cerrar() */ })
    g.pipe(destino)
    gz = g
    const cab = op.cabecera?.(n)
    if (cab) await mandar(cab)
  }

  const cerrarParte = async () => {
    if (!gz) return
    gz.end()
    gz = null
    await terminado
  }

  const mandar = (texto: string) =>
    new Promise<void>((resolve, reject) => {
      if (falla) return reject(falla)
      const g = gz as Gzip
      if (g.write(texto, 'utf8')) return resolve()
      const seguir = () => { g.off('error', fallo); resolve() }
      const fallo = (e: Error) => { g.off('drain', seguir); reject(e) }
      g.once('drain', seguir)
      g.once('error', fallo)
    })

  const escribir: Escribir = async (texto) => {
    if (gz && bytes[bytes.length - 1] >= corte) await cerrarParte()
    if (!gz) await abrirParte()
    await mandar(texto)
  }

  const cerrar = async () => {
    if (!gz && bytes.length === 0) await abrirParte()
    await cerrarParte() // si el destino falló, `terminado` rechaza y el error sube desde aquí
    return [...bytes]
  }

  return { escribir, cerrar }
}

/** nombre de cada parte en la bodega: el sello de la corrida, el número y el total (para saber que no falta ninguna) */
export function nombreDeParte(sello: string, n: number, total: number): string {
  return `db-backup-${sello}-parte-${n}-de-${total}.sql.gz`
}

export interface Conectable {
  connect: () => Promise<unknown>
  end: () => Promise<unknown>
}

/** esperas entre intentos de conexión: el pooler se recupera en segundos cuando la base anda corta de memoria */
export const ESPERAS_DE_CONEXION_MS = [5_000, 20_000]

/**
 * Conecta con reintentos: cada intento usa un cliente NUEVO (uno que falló no se reutiliza) y se cierra el que falló.
 * Si todos fallan, sube el último error con cuántos intentos hubo.
 */
export async function conectarConReintentos<C extends Conectable>(
  crear: () => C,
  esperas: number[] = ESPERAS_DE_CONEXION_MS,
  dormir: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<{ cliente: C; intentos: number }> {
  let ultimo: unknown = null
  for (let i = 0; i <= esperas.length; i++) {
    if (i > 0) await dormir(esperas[i - 1])
    const c = crear()
    try {
      await c.connect()
      return { cliente: c, intentos: i + 1 }
    } catch (e) {
      ultimo = e
      try { await c.end() } catch { /* el cliente roto puede no cerrar */ }
    }
  }
  const msg = ultimo instanceof Error ? ultimo.message : String(ultimo)
  throw new Error(`no se pudo conectar a la base en ${esperas.length + 1} intentos: ${msg}`)
}
