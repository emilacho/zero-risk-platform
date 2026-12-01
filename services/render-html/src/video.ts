/**
 * El render de video (S2-5 · CC2): baja los archivos a una carpeta propia del trabajo, escribe la composición como index.html
 * (con la CSP del servicio), corre hyperframes (versión fija del package.json) y devuelve el MP4. La carpeta se borra siempre.
 */
import { spawn } from 'node:child_process'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { argumentosDelRender, conCsp, CSP_VIDEO, entornoDeHyperframes, LIBRERIAS_DEL_RENDER, LIMITES, type PedidoVideo } from './logica'
import { bajarArchivo } from './bajada'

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

export async function renderVideo(p: PedidoVideo, id: string): Promise<Buffer> {
  const carpeta = join(tmpdir(), 'render-html', id)
  await mkdir(carpeta, { recursive: true })
  try {
    for (const a of p.archivos) await writeFile(join(carpeta, a.nombre), await bajarArchivo(a.url))
    // M16 · las librerías que trae el servicio (versión fija instalada), copiadas con el nombre que cita el documento
    for (const l of p.librerias) {
      const { archivo, paquete } = LIBRERIAS_DEL_RENDER[l]
      await copyFile(join(dirname(require.resolve(paquete)), archivo), join(carpeta, archivo))
    }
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
