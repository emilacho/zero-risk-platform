/**
 * El paso de pintura · «súmale todo» parte 4 (CC4 · DALE de Emilio 1-dic 08:07Z · opción A de LENOVO 16:51Z: SOLO EL MOTOR · US$ 0).
 *
 * Un pedido de video puede traer `pintura` (estilo + 4 colores + semilla). ANTES del video, el servicio corre aparte
 * `pintura/acuarela.py` (numpy + Pillow, sin red ni modelos) con tope de tiempo, y deja `pintura.png` en la carpeta del trabajo:
 * el documento la usa como fondo. Si el paso falla, se pasa del tope o no deja la imagen, la pieza SIGUE: se escribe una imagen
 * lisa del color de fondo de la marca y el trabajo deja un aviso. Nada de la oficina lo pide todavía (espera la firma de Emilio).
 */
import { deflateSync } from 'node:zlib'

export const ESTILOS_DE_PINTURA = ['acuarela'] as const
export type EstiloDePintura = (typeof ESTILOS_DE_PINTURA)[number]
export interface PinturaDelPedido { estilo: EstiloDePintura; colores: { fondo: string; a: string; b: string; c: string }; semilla: number }

/** el nombre fijo con que el documento cita la pintura (ningún archivo del pedido puede llamarse así) */
export const ARCHIVO_DE_LA_PINTURA = 'pintura.png'
/** el tope del paso: más que esto y se corta (en el equipo de pruebas, 1080×1920 tarda ~17 s) */
export const PINTURA_MAX_MS = 120_000
export const SEMILLA_MAXIMA = 2 ** 31 - 1
const HEX = /^#[0-9a-f]{6}$/i

/** `undefined` = el pedido no pide pintura; un objeto = la pintura válida; un texto = por qué no vale */
export function validarPintura(x: unknown): PinturaDelPedido | undefined | string {
  if (x === undefined) return undefined
  const o = (x && typeof x === 'object' ? x : null) as Record<string, unknown> | null
  if (!o) return 'pintura debe ser un objeto'
  const estilo = ESTILOS_DE_PINTURA.find((e) => e === o.estilo)
  if (!estilo) return `estilo de pintura desconocido (hay: ${ESTILOS_DE_PINTURA.join(', ')})`
  const c = (o.colores && typeof o.colores === 'object' ? o.colores : {}) as Record<string, unknown>
  const colores = { fondo: c.fondo, a: c.a, b: c.b, c: c.c }
  if (!Object.values(colores).every((v) => typeof v === 'string' && HEX.test(v))) return 'la pintura necesita 4 colores (fondo, a, b, c) en #rrggbb'
  const s = o.semilla
  if (typeof s !== 'number' || !Number.isInteger(s) || s < 0 || s > SEMILLA_MAXIMA) return `la semilla de la pintura debe ser un entero entre 0 y ${SEMILLA_MAXIMA}`
  return { estilo, colores: colores as PinturaDelPedido['colores'], semilla: s }
}

/** los argumentos del paso: el script, la salida y los datos en JSON (un solo argumento: nada pasa por una consola) */
export function argumentosDeLaPintura(p: PinturaDelPedido, ancho: number, alto: number, script: string, salida: string): string[] {
  return ['-I', script, salida, JSON.stringify({ ancho, alto, colores: p.colores, semilla: p.semilla })]
}

/** un PNG de 1×1 del color dado (el documento lo estira a pantalla completa): la reserva cuando el paso falla */
export function pngDeUnColor(hex: string): Buffer {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1 } return ~c >>> 0 }
  const trozo = (tipo: string, datos: Buffer) => {
    const t = Buffer.concat([Buffer.from(tipo, 'ascii'), datos])
    const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length)
    const suma = Buffer.alloc(4); suma.writeUInt32BE(crc(t))
    return Buffer.concat([largo, t, suma])
  }
  const cabecera = Buffer.alloc(13); cabecera.writeUInt32BE(1, 0); cabecera.writeUInt32BE(1, 4); cabecera[8] = 8; cabecera[9] = 2
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), trozo('IHDR', cabecera), trozo('IDAT', deflateSync(Buffer.from([0, ...rgb]))), trozo('IEND', Buffer.alloc(0))])
}

export interface DependenciasDeLaPintura {
  /** corre el paso aparte (python) con tope; rechaza si falla o se pasa */
  correr: (args: string[], topeMs: number) => Promise<void>
  /** ¿quedó la imagen? (un PNG que empieza bien) */
  quedo: (ruta: string) => Promise<boolean>
  escribir: (ruta: string, datos: Buffer) => Promise<void>
  unir: (...partes: string[]) => string
  script: string
}

/** pinta la pintura del pedido en la carpeta; devuelve el aviso si tuvo que poner el color liso (null si salió la pintura) */
export async function pintarElFondo(p: PinturaDelPedido, ancho: number, alto: number, carpeta: string, d: DependenciasDeLaPintura): Promise<string | null> {
  const salida = d.unir(carpeta, ARCHIVO_DE_LA_PINTURA)
  let motivo: string
  try {
    await d.correr(argumentosDeLaPintura(p, ancho, alto, d.script, salida), PINTURA_MAX_MS)
    if (await d.quedo(salida)) return null
    motivo = 'no dejó la imagen'
  } catch (e) {
    motivo = (e instanceof Error ? e.message : String(e)).replace(/\s+/g, ' ').trim()
  }
  await d.escribir(salida, pngDeUnColor(p.colores.fondo))
  return `la pintura (${p.estilo}) falló y la pieza salió con el color de fondo de la marca: ${motivo}`
}
