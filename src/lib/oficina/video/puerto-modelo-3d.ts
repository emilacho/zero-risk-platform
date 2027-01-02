/**
 * 02-ene-2027 · fila 13 (`video.modelo_3d`) · ORDEN de Emilio 1-ene 20:00Z · CC4.
 * EL PUERTO REAL del paso `modelo_3d` (`modelo-3d-del-plano.ts`): hasta hoy no estaba armado en producción y cada objeto salía «no conectado».
 *  · `crear`: el PNG recortado → el almacén de la oficina (fal necesita una dirección) → la cola de fal con el modelo del catálogo del estudio
 *    (el MISMO cliente de fal que ya usa el estudio: `estudio/fal.ts`, `entradaDe3D`, `archivoDe3D`) → espera → baja el GLB.
 *    Costo: el precio de lista del catálogo desde que fal ACEPTÓ el pedido (también si después falla: fal puede cobrar el intento); 0 si no lo aceptó.
 *  · `quitarFondo`: la foto PROPIA del cliente por su id (nunca la de la competencia ni la de otro cliente) → recorte con transparencia → cobertura
 *    (qué parte del cuadro ocupa el objeto), contada con un lector de PNG propio sobre `zlib` (sin instalar nada).
 * Nunca lanza: todo fallo vuelve en palabras y el paso lo deja como «sin modelo» con su porqué, sin frenar la pieza.
 */
import zlib from 'node:zlib'
import { archivoDe3D, entradaDe3D, modeloDe3D } from '../../estudio/catalogo'
import { enviarAFal, estadoEnFal, resultadoDeFal } from '../../estudio/fal'
import type { PuertoDelModelo3d } from '../puertos'
import { COSTO_DEL_RECORTE_USD } from './modelo-3d-del-plano'

type Fetch = typeof fetch

/** cada cuánto se pregunta a fal y cuánto se espera como máximo (los modelos de imagen a 3D tardan de 30 s a 2 min) */
export const ESPERA_ENTRE_PREGUNTAS_MS = 5_000
export const TOPE_DE_ESPERA_MS = 240_000
/** un GLB de 300 000 caras con textura ronda 10–40 MB; más de esto no se baja */
export const TOPE_DEL_GLB_BYTES = 80 * 1024 * 1024
/** un píxel cuenta como objeto si su transparencia pasa de este valor (0–255): los bordes suaves del recorte no inflan la cobertura */
export const ALFA_MINIMO = 16
/** los modelos del catálogo que tardan más que `TOPE_DE_ESPERA_MS`: el puerto los rechaza sin enviar (US$ 0) */
export const MODELOS_QUE_NO_CABEN: readonly string[] = ['meshy-6']

// ── el lector de PNG: solo lo necesario para contar la transparencia ─────────────────────────────────
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/**
 * La cobertura de un PNG: la fracción de píxeles con transparencia > `ALFA_MINIMO`. Lee PNG de 8 bits con canal alfa (RGBA o gris + alfa), sin entrelazado.
 * Un PNG SIN canal alfa vale 1 (el recorte no quitó nada: el paso lo rechaza por pasar del 95 %). Lo que no es PNG o viene roto → `null`.
 */
export function coberturaDelPng(png: Buffer): number | null {
  try {
    if (png.length < 33 || !png.subarray(0, 8).equals(FIRMA_PNG)) return null
    let ancho = 0, alto = 0, bits = 0, color = -1, entrelazado = 0
    const datos: Buffer[] = []
    for (let i = 8; i + 8 <= png.length;) {
      const largo = png.readUInt32BE(i)
      const tipo = png.toString('ascii', i + 4, i + 8)
      const cuerpo = png.subarray(i + 8, i + 8 + largo)
      if (cuerpo.length !== largo) return null
      if (tipo === 'IHDR') { ancho = cuerpo.readUInt32BE(0); alto = cuerpo.readUInt32BE(4); bits = cuerpo[8]; color = cuerpo[9]; entrelazado = cuerpo[12] }
      else if (tipo === 'IDAT') datos.push(cuerpo)
      else if (tipo === 'IEND') break
      i += 12 + largo
    }
    if (!ancho || !alto || !datos.length) return null
    if (color !== 6 && color !== 4) return color === 0 || color === 2 || color === 3 ? 1 : null
    if (bits !== 8 || entrelazado !== 0) return null
    const canales = color === 6 ? 4 : 2
    const fila = ancho * canales
    const crudo = zlib.inflateSync(Buffer.concat(datos))
    if (crudo.length < (fila + 1) * alto) return null
    let previa = Buffer.alloc(fila)
    let llenos = 0
    for (let y = 0; y < alto; y++) {
      const filtro = crudo[y * (fila + 1)]
      const f = Buffer.from(crudo.subarray(y * (fila + 1) + 1, (y + 1) * (fila + 1)))
      for (let x = 0; x < fila; x++) {
        const a = x >= canales ? f[x - canales] : 0
        const b = previa[x]
        const c = x >= canales ? previa[x - canales] : 0
        if (filtro === 1) f[x] = (f[x] + a) & 255
        else if (filtro === 2) f[x] = (f[x] + b) & 255
        else if (filtro === 3) f[x] = (f[x] + ((a + b) >> 1)) & 255
        else if (filtro === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); f[x] = (f[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255 }
        else if (filtro !== 0) return null
      }
      for (let x = canales - 1; x < fila; x += canales) if (f[x] > ALFA_MINIMO) llenos++
      previa = f
    }
    return llenos / (ancho * alto)
  } catch { return null }
}

// ── el puerto ────────────────────────────────────────────────────────────────────────────────────────
/**
 * El quitafondos (decisión de Lenovo 2-ene 02:18Z: la opción A, el de la misma cola de fal; nada se instala en Railway). BiRefNet v2, doc leída el 02-ene
 * (`https://fal.ai/models/fal-ai/birefnet/v2/llms.txt`): entrada `image_url` (+ `model`, `operating_resolution`, `output_format`, `refine_foreground`),
 * salida `image.url`. fal no publica un precio por imagen (cobra por segundo de GPU): se anota SIEMPRE el tope, US$ 0,02 por foto, desde que fal acepta el pedido.
 */
export const ENDPOINT_DEL_RECORTE = 'fal-ai/birefnet/v2'
export const ENTRADA_DEL_RECORTE = { model: 'General Use (Light)', operating_resolution: '1024x1024', output_format: 'png', refine_foreground: true } as const
export { COSTO_DEL_RECORTE_USD }
/** un recorte de 1024² en PNG pesa 1–3 MB; más de esto no se baja */
export const TOPE_DEL_RECORTE_BYTES = 30 * 1024 * 1024

export interface DepsDelModelo3d {
  fetch: Fetch
  /** FAL_KEY: sin ella el puerto no se arma (ver `crearPuertos`) */
  llaveFal: string
  /** sube al almacén de la OFICINA y devuelve la dirección pública (fal la necesita para leer el recorte) */
  subir: (ruta: string, bytes: Buffer, tipo: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>
  /** la dirección de la foto PROPIA del cliente; cualquier otra (competencia, referencia, otro cliente, inexistente) → error */
  fotoPropia: (client_id: string, foto_id: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>
  dormir?: (ms: number) => Promise<void>
  ahora?: () => number
  esperaMs?: number
  topeMs?: number
}

/** de dónde se acepta bajar lo que hace fal: solo de su almacén (p. ej. `https://v3.fal.media/files/…`, o el de su doc, `storage.googleapis.com/falserverless/`) */
export const DE_FAL = /^https:\/\/(([a-z0-9-]+\.)*fal\.(media|ai|run)\/|storage\.googleapis\.com\/falserverless\/)/

const texto = (e: unknown) => (e instanceof Error ? e.message : String(e))

type Pedido = { ok: true; salida: Record<string, unknown> } | { ok: false; error: string; aceptado: boolean }

export function puertoDelModelo3d(d: DepsDelModelo3d): PuertoDelModelo3d {
  const dormir = d.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const ahora = d.ahora ?? (() => Date.now())
  const tope = d.topeMs ?? TOPE_DE_ESPERA_MS
  let n = 0
  /** un pedido a la cola de fal de punta a punta: enviar (sin reintentos) → preguntar el estado hasta el tope → leer el resultado. Nunca lanza */
  async function pedir(endpoint: string, entrada: Record<string, unknown>): Promise<Pedido> {
    let aceptado = false
    try {
      const env = await enviarAFal(d.fetch, d.llaveFal, endpoint, entrada)
      if (!env.ok) return { ok: false, error: `fal ${env.status} · ${env.error}`, aceptado }
      aceptado = true
      const limite = ahora() + tope
      for (;;) {
        const s = await estadoEnFal(d.fetch, d.llaveFal, env.envio.status_url)
        if (!s.ok) return { ok: false, error: `fal ${s.status} al preguntar el estado · ${s.error}`, aceptado }
        if (s.e.estado === 'fallido') return { ok: false, error: `fal: ${s.e.error}`, aceptado }
        if (s.e.estado === 'terminado') break
        if (ahora() >= limite) return { ok: false, error: `fal no terminó en ${Math.round(tope / 1000)} s (pedido ${env.envio.request_id})`, aceptado }
        await dormir(d.esperaMs ?? ESPERA_ENTRE_PREGUNTAS_MS)
      }
      const res = await resultadoDeFal(d.fetch, d.llaveFal, env.envio.response_url)
      if (!res.ok) return { ok: false, error: `fal ${res.status} al leer el resultado · ${res.error}`, aceptado }
      return { ok: true, salida: res.salida }
    } catch (e) { return { ok: false, error: texto(e), aceptado } }
  }
  /** baja un archivo de fal con tope de tamaño; solo de su almacén */
  async function bajar(url: string, topeBytes: number, que: string): Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string }> {
    if (!DE_FAL.test(url)) return { ok: false, error: `${que} viene de una dirección ajena a fal` }
    const b = await d.fetch(url)
    if (!b.ok) return { ok: false, error: `no se pudo bajar ${que} (HTTP ${b.status})` }
    const bytes = Buffer.from(await b.arrayBuffer())
    if (bytes.length > topeBytes) return { ok: false, error: `${que} pesa ${Math.round(bytes.length / 1048576)} MB (tope ${Math.round(topeBytes / 1048576)})` }
    return { ok: true, bytes }
  }
  return {
    async quitarFondo({ client_id, foto_id }) {
      let cobrado = 0
      try {
        const foto = await d.fotoPropia(client_id, foto_id)
        if (!foto.ok) return { ok: false, error: foto.error, costo_usd: 0 }
        const p = await pedir(ENDPOINT_DEL_RECORTE, { image_url: foto.url, ...ENTRADA_DEL_RECORTE })
        cobrado = p.ok || p.aceptado ? COSTO_DEL_RECORTE_USD : 0
        if (!p.ok) return { ok: false, error: `el quitafondos: ${p.error}`, costo_usd: cobrado }
        const img = p.salida.image as { url?: unknown } | undefined
        if (!img || typeof img.url !== 'string') return { ok: false, error: 'el quitafondos terminó sin imagen', costo_usd: cobrado }
        const b = await bajar(img.url, TOPE_DEL_RECORTE_BYTES, 'el recorte')
        if (!b.ok) return { ok: false, error: b.error, costo_usd: cobrado }
        const cobertura = coberturaDelPng(b.bytes)
        if (cobertura === null) return { ok: false, error: 'el recorte no es un PNG legible', costo_usd: cobrado }
        return { ok: true, png: b.bytes, cobertura, costo_usd: cobrado }
      } catch (e) { return { ok: false, error: texto(e), costo_usd: cobrado } }
    },
    async crear({ png, modelo }) {
      const m = modeloDe3D(modelo)
      if (!m) return { ok: false, error: `el modelo 3D «${modelo}» no está en el catálogo`, costo_usd: 0 }
      // Meshy 6 tarda 5–10 min (catálogo): no cabe en la espera del paso (la ruta del motor corta a los 800 s y caben 2 objetos). Se dice ANTES de pagar
      if (MODELOS_QUE_NO_CABEN.includes(m.id)) return { ok: false, error: `${m.nombre} tarda más de lo que el paso puede esperar (${Math.round(TOPE_DE_ESPERA_MS / 1000)} s); elige Tripo o Hunyuan`, costo_usd: 0 }
      let cobrado = 0
      try {
        const sub = await d.subir(`modelo-3d/recortes/${ahora()}-${++n}.png`, png, 'image/png')
        if (!sub.ok) return { ok: false, error: `no se pudo subir el recorte: ${sub.error}`, costo_usd: 0 }
        const p = await pedir(m.endpoint, entradaDe3D(m, 'normal', sub.url))
        cobrado = p.ok || p.aceptado ? m.precio.normal : 0
        if (!p.ok) return { ok: false, error: p.error, costo_usd: cobrado }
        const archivo = archivoDe3D(p.salida)
        if (!archivo) return { ok: false, error: 'fal terminó sin archivo 3D', costo_usd: cobrado }
        const b = await bajar(archivo.url, TOPE_DEL_GLB_BYTES, 'el GLB')
        if (!b.ok) return { ok: false, error: b.error, costo_usd: cobrado }
        if (b.bytes.length < 12 || b.bytes.toString('ascii', 0, 4) !== 'glTF') return { ok: false, error: 'lo que bajó no es un GLB', costo_usd: cobrado }
        return { ok: true, glb: b.bytes, costo_usd: cobrado }
      } catch (e) { return { ok: false, error: texto(e), costo_usd: cobrado } }
    },
  }
}
