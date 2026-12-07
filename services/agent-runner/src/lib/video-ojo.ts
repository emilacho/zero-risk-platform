/**
 * EL OJO · M12 · Sprint 4 (CC4 · encargo LENOVO 07-dic, aprobado por Emilio): separa a la persona del fondo cuadro por cuadro y ubica su cara.
 * Pieza INTERNA, sin pantalla: nada la llama todavía. Local, US$ 0, sin proveedores. Sirve para cualquier cliente y cualquier clip.
 *  1. PREPARAR (ffmpeg): el tramo pedido del clip, con su recorte, a la medida de la pieza y a 30 cuadros por segundo, sin sonido.
 *  2. MIRAR (python aparte, `ojo/ojo.py`): máscara estable en el tiempo con borde fino, la persona con transparencia, la caja de la cara
 *     por cuadro y, si se pide, la persona sobre un fondo de color.
 * Las funciones `argumentosDe…` y `validar…` son puras (se prueban sin ffmpeg ni python); `mirar` es lo único que toca disco y procesos.
 */
import { spawn } from 'node:child_process'
import { access, mkdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MODOS_DEL_OJO = ['fino', 'rapido'] as const
export type ModoDelOjo = (typeof MODOS_DEL_OJO)[number]
/** lo más largo que mira de una vez: el modo fino tarda segundos por cuadro */
export const MAX_SEGUNDOS_DEL_OJO = 20
export const FPS_DEL_OJO = 30
/** tope del paso de python: 20 s de clip en modo fino (~6 s por cuadro en una máquina sin gráfica) caben con holgura */
export const OJO_MAX_MS = 75 * 60 * 1000
export const PREPARAR_MAX_MS = 5 * 60 * 1000
export const ARCHIVO_DEL_CLIP = 'clip.mp4'
/** lo que el ojo deja siempre (y `sobre-fondo.mp4` si se pidió fondo) */
export const SALIDAS_DEL_OJO = ['mascara.mp4', 'persona.webm', 'caras.json', 'medidas.json'] as const
export const ARCHIVOS_DE_LOS_MODELOS = { multiclase: 'selfie_multiclass_256x256.tflite', fino: 'birefnet-general-lite.onnx' } as const

export interface RecorteDelClip { ancho: number; alto: number; x: number; y: number }
export interface PedidoDelOjo {
  desde_s: number
  hasta_s: number
  /** el recorte del cuadro original antes de escalar (como `crop` de ffmpeg); sin recorte, el cuadro entero */
  recorte?: RecorteDelClip
  ancho: number
  alto: number
  modo: ModoDelOjo
  /** opcional: un color #rrggbb para la prueba de la persona sobre un fondo */
  fondo?: string
}
export interface CajaDeCara { t: number; caja: [number, number, number, number] | null }
export interface MedidasDelOjo { modo: ModoDelOjo; cuadros: number; fps: number; ancho: number; alto: number; ms_por_cuadro: number; cuadros_con_cara: number; temblor_medio: number }

const HEX = /^#[0-9a-f]{6}$/i
const entero = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
const par = (x: number) => x % 2 === 0

/** el pedido: tramo de 0,1 a 20 s, medidas pares de 64 a 2160, recorte entero y positivo, modo del catálogo y fondo #rrggbb */
export function validarPedidoDelOjo(x: unknown): { ok: true; pedido: PedidoDelOjo } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (!x || typeof x !== 'object' || Array.isArray(x)) return { ok: false, errores: ['el pedido del ojo no es un objeto'] }
  const o = x as Record<string, unknown>
  const desde = o.desde_s, hasta = o.hasta_s
  if (typeof desde !== 'number' || !Number.isFinite(desde) || desde < 0) errores.push('desde_s debe ser un número ≥ 0')
  if (typeof hasta !== 'number' || !Number.isFinite(hasta)) errores.push('hasta_s debe ser un número')
  else if (typeof desde === 'number' && Number.isFinite(desde)) {
    const dura = hasta - desde
    if (dura < 0.1) errores.push('el tramo dura menos de 0,1 s')
    if (dura > MAX_SEGUNDOS_DEL_OJO) errores.push(`el tramo dura más de ${MAX_SEGUNDOS_DEL_OJO} s`)
  }
  if (!entero(o.ancho, 64, 2160) || !par(o.ancho as number)) errores.push('ancho debe ser un entero par entre 64 y 2160')
  if (!entero(o.alto, 64, 2160) || !par(o.alto as number)) errores.push('alto debe ser un entero par entre 64 y 2160')
  if (!MODOS_DEL_OJO.includes(o.modo as ModoDelOjo)) errores.push(`modo debe ser ${MODOS_DEL_OJO.join(' o ')}`)
  if (o.fondo !== undefined && !(typeof o.fondo === 'string' && HEX.test(o.fondo))) errores.push('fondo debe ser un color #rrggbb')
  let recorte: RecorteDelClip | undefined
  if (o.recorte !== undefined) {
    const r = o.recorte as Record<string, unknown> | null
    if (!r || typeof r !== 'object' || !entero(r.ancho, 16, 8192) || !entero(r.alto, 16, 8192) || !entero(r.x, 0, 8192) || !entero(r.y, 0, 8192)) errores.push('recorte debe traer ancho, alto, x e y enteros (ancho y alto ≥ 16)')
    else recorte = { ancho: r.ancho as number, alto: r.alto as number, x: r.x as number, y: r.y as number }
  }
  if (errores.length) return { ok: false, errores }
  return {
    ok: true,
    pedido: {
      desde_s: desde as number, hasta_s: hasta as number, ancho: o.ancho as number, alto: o.alto as number, modo: o.modo as ModoDelOjo,
      ...(recorte ? { recorte } : {}), ...(o.fondo !== undefined ? { fondo: o.fondo as string } : {}),
    },
  }
}

const seg = (s: number) => (Math.round(s * 1000) / 1000).toString()

/** ffmpeg: el tramo, recortado y escalado a la pieza, a 30 cuadros por segundo, sin sonido; casi sin pérdida para que el ojo vea el borde */
export function argumentosDePreparar(entrada: string, p: PedidoDelOjo, salida: string): string[] {
  const filtros = [
    ...(p.recorte ? [`crop=${p.recorte.ancho}:${p.recorte.alto}:${p.recorte.x}:${p.recorte.y}`] : []),
    `scale=${p.ancho}:${p.alto}:flags=lanczos`,
    `fps=${FPS_DEL_OJO}`,
  ]
  return ['-hide_banner', '-loglevel', 'error', '-y', '-ss', seg(p.desde_s), '-t', seg(p.hasta_s - p.desde_s), '-i', entrada,
    '-vf', filtros.join(','), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '10', salida]
}

export interface RutasDelOjo { python: string; ffmpeg: string; script: string; modelos: string }

/** python aparte (-I: sin el directorio del script ni variables del entorno de python), un solo JSON con modelos y ffmpeg */
export function argumentosDelOjo(r: RutasDelOjo, p: PedidoDelOjo, clip: string, carpeta: string, unir: (...partes: string[]) => string): string[] {
  const pedido = {
    modo: p.modo,
    modelos: { multiclase: unir(r.modelos, ARCHIVOS_DE_LOS_MODELOS.multiclase), ...(p.modo === 'fino' ? { fino: unir(r.modelos, ARCHIVOS_DE_LOS_MODELOS.fino) } : {}) },
    ffmpeg: r.ffmpeg,
    ...(p.fondo ? { fondo: p.fondo } : {}),
  }
  return ['-I', r.script, clip, carpeta, JSON.stringify(pedido)]
}

/** lo que se espera en la carpeta al terminar */
export const salidasEsperadas = (p: PedidoDelOjo): string[] => [...SALIDAS_DEL_OJO, ...(p.fondo ? ['sobre-fondo.mp4'] : [])]

/** dónde vive cada cosa: python y ffmpeg del entorno (o los del sistema); modelos en OJO_MODELOS o junto al script */
export function rutasDelOjo(env: NodeJS.ProcessEnv = process.env, aqui: string = dirname(fileURLToPath(import.meta.url))): RutasDelOjo {
  const raiz = join(aqui, '..', '..', 'ojo')
  return {
    python: (env.PYTHON_PATH ?? '').trim() || 'python3',
    ffmpeg: (env.FFMPEG_BIN ?? '').trim() || 'ffmpeg',
    script: join(raiz, 'ojo.py'),
    modelos: (env.OJO_MODELOS ?? '').trim() || join(raiz, 'modelos'),
  }
}

/** lee y revisa lo que dejó el ojo: las medidas cuadran con las caras y hay al menos un cuadro */
export function leerResultado(medidasTexto: string, carasTexto: string): { medidas: MedidasDelOjo; caras: CajaDeCara[] } | string {
  let medidas: MedidasDelOjo, caras: CajaDeCara[]
  try { medidas = JSON.parse(medidasTexto); caras = JSON.parse(carasTexto) } catch { return 'el ojo dejó un resultado que no se puede leer' }
  if (!medidas || !Number.isInteger(medidas.cuadros) || medidas.cuadros < 1) return 'el ojo no miró ningún cuadro'
  if (!Array.isArray(caras) || caras.length !== medidas.cuadros) return 'las caras no cuadran con los cuadros del clip'
  return { medidas, caras }
}

export interface DependenciasDelOjo {
  correr: (bin: string, args: string[], topeMs: number) => Promise<void>
  existe: (ruta: string) => Promise<boolean>
  leer: (ruta: string) => Promise<string>
  crear: (carpeta: string) => Promise<void>
  unir: (...partes: string[]) => string
}

/** prepara el tramo y lo mira; devuelve la carpeta con las salidas, las medidas y las caras (o el motivo si no se pudo) */
export async function mirar(entrada: string, p: PedidoDelOjo, carpeta: string, r: RutasDelOjo = rutasDelOjo(), d: DependenciasDelOjo = DEPENDENCIAS_REALES): Promise<{ ok: true; carpeta: string; medidas: MedidasDelOjo; caras: CajaDeCara[] } | { ok: false; motivo: string }> {
  await d.crear(carpeta)
  const clip = d.unir(carpeta, ARCHIVO_DEL_CLIP)
  try { await d.correr(r.ffmpeg, argumentosDePreparar(entrada, p, clip), PREPARAR_MAX_MS) } catch (e) { return { ok: false, motivo: `no se pudo preparar el clip: ${(e as Error).message}` } }
  try { await d.correr(r.python, argumentosDelOjo(r, p, clip, carpeta, d.unir), OJO_MAX_MS) } catch (e) { return { ok: false, motivo: `el ojo falló: ${(e as Error).message}` } }
  const faltan: string[] = []
  for (const a of salidasEsperadas(p)) if (!(await d.existe(d.unir(carpeta, a)))) faltan.push(a)
  if (faltan.length) return { ok: false, motivo: `el ojo no dejó ${faltan.join(', ')}` }
  const leido = leerResultado(await d.leer(d.unir(carpeta, 'medidas.json')), await d.leer(d.unir(carpeta, 'caras.json')))
  if (typeof leido === 'string') return { ok: false, motivo: leido }
  return { ok: true, carpeta, ...leido }
}

function correrConTope(bin: string, args: string[], topeMs: number): Promise<void> {
  return new Promise((ok, mal) => {
    const hijo = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let error = ''
    hijo.stderr.on('data', (b: Buffer) => { if (error.length < 4000) error += b.toString('utf8') })
    const reloj = setTimeout(() => { hijo.kill('SIGKILL'); mal(new Error(`se pasó de ${Math.round(topeMs / 1000)} s y se cortó`)) }, topeMs)
    hijo.on('error', (e) => { clearTimeout(reloj); mal(e) })
    hijo.on('close', (codigo) => {
      clearTimeout(reloj)
      if (codigo === 0) ok()
      else mal(new Error(`terminó con código ${codigo}: ${error.replace(/\s+/g, ' ').trim()}`))
    })
  })
}

export const DEPENDENCIAS_REALES: DependenciasDelOjo = {
  correr: correrConTope,
  existe: (ruta) => access(ruta).then(() => true, () => false),
  leer: (ruta) => readFile(ruta, 'utf8'),
  crear: (carpeta) => mkdir(carpeta, { recursive: true }).then(() => undefined),
  unir: join,
}
