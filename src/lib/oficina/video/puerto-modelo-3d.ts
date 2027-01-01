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
export interface DepsDelModelo3d {
  fetch: Fetch
  /** FAL_KEY: sin ella el puerto no se arma (ver `crearPuertos`) */
  llaveFal: string
  /** sube al almacén de la OFICINA y devuelve la dirección pública (fal la necesita para leer el recorte) */
  subir: (ruta: string, bytes: Buffer, tipo: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>
  /** la dirección de la foto PROPIA del cliente; cualquier otra (competencia, referencia, otro cliente, inexistente) → error */
  fotoPropia: (client_id: string, foto_id: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>
  /** el recorte con transparencia de una foto (por su dirección) y lo que cobró el quitafondos */
  recortar: (url: string) => Promise<{ ok: true; png: Buffer } | { ok: false; error: string }>
  dormir?: (ms: number) => Promise<void>
  ahora?: () => number
  esperaMs?: number
  topeMs?: number
}

/** de dónde se acepta bajar el GLB: solo del almacén de fal (p. ej. `https://v3.fal.media/files/…`), nunca de una dirección que traiga la respuesta a otro sitio */
export const DE_FAL = /^https:\/\/([a-z0-9-]+\.)*fal\.(media|ai|run)\//

const texto = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function puertoDelModelo3d(d: DepsDelModelo3d): PuertoDelModelo3d {
  const dormir = d.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const ahora = d.ahora ?? (() => Date.now())
  let n = 0
  return {
    async quitarFondo({ client_id, foto_id }) {
      try {
        const foto = await d.fotoPropia(client_id, foto_id)
        if (!foto.ok) return { ok: false, error: foto.error }
        const r = await d.recortar(foto.url)
        if (!r.ok) return { ok: false, error: r.error }
        const cobertura = coberturaDelPng(r.png)
        if (cobertura === null) return { ok: false, error: 'el recorte no es un PNG legible' }
        return { ok: true, png: r.png, cobertura }
      } catch (e) { return { ok: false, error: texto(e) } }
    },
    async crear({ png, modelo }) {
      const m = modeloDe3D(modelo)
      if (!m) return { ok: false, error: `el modelo 3D «${modelo}» no está en el catálogo`, costo_usd: 0 }
      // Meshy 6 tarda 5–10 min (catálogo): no cabe en la espera del paso (la ruta del motor corta a los 800 s y caben 2 objetos). Se dice ANTES de pagar
      if (MODELOS_QUE_NO_CABEN.includes(m.id)) return { ok: false, error: `${m.nombre} tarda más de lo que el paso puede esperar (${Math.round(TOPE_DE_ESPERA_MS / 1000)} s); elige Tripo o Hunyuan`, costo_usd: 0 }
      let aceptado = false
      const cobrado = () => (aceptado ? m.precio.normal : 0)
      try {
        const sub = await d.subir(`modelo-3d/recortes/${ahora()}-${++n}.png`, png, 'image/png')
        if (!sub.ok) return { ok: false, error: `no se pudo subir el recorte (${sub.error})`, costo_usd: 0 }
        const env = await enviarAFal(d.fetch, d.llaveFal, m.endpoint, entradaDe3D(m, 'normal', sub.url))
        if (!env.ok) return { ok: false, error: `fal ${env.status} · ${env.error}`, costo_usd: 0 }
        aceptado = true
        const limite = ahora() + (d.topeMs ?? TOPE_DE_ESPERA_MS)
        for (;;) {
          const s = await estadoEnFal(d.fetch, d.llaveFal, env.envio.status_url)
          if (!s.ok) return { ok: false, error: `fal ${s.status} al preguntar el estado · ${s.error}`, costo_usd: cobrado() }
          if (s.e.estado === 'fallido') return { ok: false, error: `fal: ${s.e.error}`, costo_usd: cobrado() }
          if (s.e.estado === 'terminado') break
          if (ahora() >= limite) return { ok: false, error: `fal no terminó en ${Math.round((d.topeMs ?? TOPE_DE_ESPERA_MS) / 1000)} s (pedido ${env.envio.request_id})`, costo_usd: cobrado() }
          await dormir(d.esperaMs ?? ESPERA_ENTRE_PREGUNTAS_MS)
        }
        const res = await resultadoDeFal(d.fetch, d.llaveFal, env.envio.response_url)
        if (!res.ok) return { ok: false, error: `fal ${res.status} al leer el resultado · ${res.error}`, costo_usd: cobrado() }
        const archivo = archivoDe3D(res.salida)
        if (!archivo) return { ok: false, error: 'fal terminó sin archivo 3D', costo_usd: cobrado() }
        if (!DE_FAL.test(archivo.url)) return { ok: false, error: 'el archivo 3D viene de una dirección ajena a fal', costo_usd: cobrado() }
        const b = await d.fetch(archivo.url)
        if (!b.ok) return { ok: false, error: `no se pudo bajar el GLB (HTTP ${b.status})`, costo_usd: cobrado() }
        const glb = Buffer.from(await b.arrayBuffer())
        if (glb.length > TOPE_DEL_GLB_BYTES) return { ok: false, error: `el GLB pesa ${Math.round(glb.length / 1048576)} MB (tope ${TOPE_DEL_GLB_BYTES / 1048576})`, costo_usd: cobrado() }
        if (glb.length < 12 || glb.toString('ascii', 0, 4) !== 'glTF') return { ok: false, error: 'lo que bajó no es un GLB', costo_usd: cobrado() }
        return { ok: true, glb, costo_usd: m.precio.normal }
      } catch (e) { return { ok: false, error: texto(e), costo_usd: cobrado() } }
    },
  }
}
