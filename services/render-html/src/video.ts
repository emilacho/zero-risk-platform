/**
 * El render de video (S2-5 · CC2): baja los archivos a una carpeta propia del trabajo, escribe la composición como index.html
 * (con la CSP del servicio), corre hyperframes (versión fija del package.json) y devuelve el MP4. La carpeta se borra siempre.
 */
import { spawn } from 'node:child_process'
import { copyFile, mkdir, open, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { argumentosDelRender, conCsp, copiarLibrerias, CSP_VIDEO, entornoDeHyperframes, LIMITES, type PedidoVideo } from './logica'
import { bajarArchivo } from './bajada'
import { pintarElFondo, type DependenciasDeLaPintura } from './pintura'

const require = createRequire(import.meta.url)

/** corre el CLI de hyperframes en la carpeta del trabajo; un render que pasa del tope se corta */
function correrHyperframes(carpeta: string, args: string[], env: NodeJS.ProcessEnv): Promise<void> {
  // el paquete solo exporta ./api y ./package.json: el CLI se ubica desde su package.json (la versión fija instalada)
  const cli = join(dirname(require.resolve('hyperframes/package.json')), 'bin', 'hyperframes.mjs')
  return new Promise((ok, mal) => {
    const hijo = spawn(process.execPath, [cli, ...args], { cwd: carpeta, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let cola = ''
    const guardar = (d: Buffer) => { cola = (cola + d.toString('utf8')).slice(-4000) }
    hijo.stdout.on('data', guardar)
    hijo.stderr.on('data', guardar)
    const reloj = setTimeout(() => { hijo.kill('SIGKILL'); mal(new Error(`el render pasó de ${LIMITES.render_max_ms / 60000} min y se cortó`)) }, LIMITES.render_max_ms)
    hijo.on('error', (e) => { clearTimeout(reloj); mal(e) })
    hijo.on('close', (codigo) => {
      clearTimeout(reloj)
      if (codigo === 0) ok()
      else mal(new Error(`hyperframes terminó con código ${codigo}: ${cola.replace(/\s+/g, ' ').trim().slice(-1500)}`))
    })
  })
}

/** parte 4 · el paso de pintura, aparte: python sin red, con tope; si se pasa, se corta */
function correrPython(args: string[], topeMs: number): Promise<void> {
  return new Promise((ok, mal) => {
    const hijo = spawn(process.env.PYTHON_PATH || 'python3', args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let error = ''
    hijo.stderr.on('data', (d: Buffer) => { if (error.length < 2000) error += d.toString('utf8') })
    const reloj = setTimeout(() => { hijo.kill('SIGKILL'); mal(new Error(`se pasó de ${topeMs / 1000} s y se cortó`)) }, topeMs)
    hijo.on('error', (e) => { clearTimeout(reloj); mal(e) })
    hijo.on('close', (codigo) => { clearTimeout(reloj); if (codigo === 0) ok(); else mal(new Error(`terminó con código ${codigo}: ${error.replace(/\s+/g, ' ').trim()}`)) })
  })
}
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** exportada para su prueba (🟡 CC5 #1339 · r3): solo cuenta un archivo que empieza con la firma PNG */
export async function quedoUnPng(ruta: string): Promise<boolean> {
  const f = await open(ruta, 'r').catch(() => null)
  if (!f) return false
  try { const b = Buffer.alloc(8); const { bytesRead } = await f.read(b, 0, 8, 0); return bytesRead === 8 && b.equals(FIRMA_PNG) } finally { await f.close() }
}
const PINTURA_REAL: Omit<DependenciasDeLaPintura, 'unir'> = {
  correr: correrPython,
  quedo: quedoUnPng,
  escribir: (ruta, datos) => writeFile(ruta, datos),
  script: join(dirname(fileURLToPath(import.meta.url)), '..', 'pintura', 'acuarela.py'),
}

/** parte 4 · el paso de pintura del render, aparte para probarlo con las dependencias reales (🟡 CC5 #1339 · r1, r2) */
export async function pintarSiHaceFalta(p: Pick<PedidoVideo, 'pintura' | 'ancho' | 'alto'>, carpeta: string, avisar: (texto: string) => void): Promise<void> {
  if (!p.pintura) return
  const aviso = await pintarElFondo(p.pintura, p.ancho, p.alto, carpeta, { ...PINTURA_REAL, unir: join })
  if (aviso) avisar(aviso)
}

export async function renderVideo(p: PedidoVideo, id: string, avisar: (texto: string) => void = () => undefined): Promise<Buffer> {
  const carpeta = join(tmpdir(), 'render-html', id)
  await mkdir(carpeta, { recursive: true })
  try {
    for (const a of p.archivos) await writeFile(join(carpeta, a.nombre), await bajarArchivo(a.url))
    // M16 · las librerías que trae el servicio (versión fija instalada), copiadas con el nombre que cita el documento
    await copiarLibrerias(p.librerias, carpeta, { carpetaDelPaquete: (paq) => dirname(require.resolve(paq)), copiar: copyFile, unir: join })
    // parte 4 · la pintura del fondo, aparte y antes del video; si falla, el color de la marca y un aviso (la pieza sigue)
    await pintarSiHaceFalta(p, carpeta, avisar)
    await writeFile(join(carpeta, 'index.html'), conCsp(p.html, CSP_VIDEO), 'utf8')
    const env = entornoDeHyperframes(process.env, {
      navegador: process.env.CHROME_PATH || undefined,
      ffmpeg: process.env.FFMPEG_PATH || undefined,
      ffprobe: process.env.FFPROBE_PATH || undefined,
      config: join(tmpdir(), 'render-html-config'),
    })
    await correrHyperframes(carpeta, argumentosDelRender(p, 'salida.mp4', Number(process.env.RENDER_WORKERS ?? 1)), env)
    return await readFile(join(carpeta, 'salida.mp4'))
  } finally {
    await rm(carpeta, { recursive: true, force: true }).catch(() => undefined)
  }
}
