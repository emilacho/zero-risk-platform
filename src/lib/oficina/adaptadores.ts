/**
 * LOS ADAPTADORES REALES de los puertos de la oficina. NADA de esto corre mientras la oficina esté apagada (la puerta devuelve 409 antes) y NADA llama a un proveedor en `dry_run`.
 * Todo recibe sus dependencias por parámetro (base, `fetch`, claves) para probarse sin red. Un fallo de Slack nunca se lanza; un proveedor sin configurar responde «no configurado», no revienta.
 */
import { palabrasDuras } from '../manual/palabras-con-intencion'
import { retirarLasSuperadas } from './superadas'
import { puertoDeLaMesa } from './mesa/adaptador'
import { almacenDeSupabase as almacenDeLaCadena } from '../cadena/almacen-supabase'
import { leerConfigDelBrazo } from '../video/parametros'
import { monedaDelCliente } from '@/lib/moneda/por-pais'
import zlib from 'node:zlib'
import { renderManualLimpio } from '../brand-book-render-limpio'
import { extraerCatalogo } from '../cerebro/datos-estructurados'
import { datosDeContacto } from './texto'
import { almacenDeSupabase, type Db } from './almacen-supabase'
import type { FotoEtiquetada } from './fotos'
import { ESPERAS_DEL_REVISOR_MS, llamarRevisorGpt } from '../revisor-gpt'
import { llamarRevisorGptConLibro } from '../revisor-gpt-libro'
import type { CotizacionDeVideo, EnvioDeVideo, EstadoDelBrazo, FuentesCompletas, MarcaParaRender, Puertos, ResultadoImagen, ResultadoRender, ResultadoRevisor } from './puertos'
import { mp4Simulado } from './orquestador-video'
import { identidadVisualDelCliente } from './identidad-visual'
import { separarFotosYCapturas } from './material'
import type { Registro } from './chequeos'
import { registroDelCliente } from '../cadena/registro'
import { avisoDelManualConValidados } from '../manual/lectura'
import { codificarPng } from './encaje'
import { abrirRevision, armarSalida } from '../jefatura/revision/orquestador'
import { crearPuertos as crearPuertosDeLaJefatura, entornoDeProceso as entornoDeLaJefatura } from '../jefatura/revision/adaptadores'
import { resolverCierre } from '../jefatura/revision/cierre'
import { N8N_POR_OMISION, VERCEL_DE_LA_PLATAFORMA, type SalidaDeRevision } from '../jefatura/revision/contrato'
import { ESTADOS_TERMINALES } from '../jefatura/revision/puertos'
import { enviarPiezaASlack, leerNotasParaElProductor, piezaParaSlackDeLaBandeja, registrarAutorevision } from '../notas-del-dueno/adaptadores'
import { briefDeLaCampanaParaRevisar, carpetaParaRevisar } from '../jefatura/revision/carpeta-para-revisar'
import { adjuntoDelCliente } from '../portero-alimenta/contexto-del-cliente'
import { sacarCuadros } from './video/cuadros'
import { CABECERA_DE_LA_MEDIDA, leerMedidaDelSonido } from './video/mezcla'
import { sacarUltimoCuadro } from './video/ultimo-cuadro'
import { sacarTiras } from './video/tiras'
import { escucharConGemini } from '../gemini/escuchar'
import { existePorHead, guardarComprobando } from './guardado-comprobado'
import { pedirPng, type ServicioDeRender } from '../render-html/cliente'
import { perfilDelAdjunto, type PerfilParaLectores } from '../perfil-del-publico/lectores'
import { PREFIJO_DE_LA_VISTA_PREVIA } from './video/cambio'
import { puertoDelModelo3d } from './video/puerto-modelo-3d'

export const SIN_RECEPCION_DE_LA_CADENA = 'la cadena aún no conecta la recepción del brief y del concepto (T3)'

type Fila = Record<string, unknown>
type Fetch = typeof fetch
export interface Entorno { /** 18-nov · la mesa lee el ÍNDICE del cerebro y pide por número (`OFICINA_MESA_INDICE=1`); apagado por omisión: la mesa abre con el pedido de siempre */ mesaIndice?: boolean; /** T3 de CC1: la recepción de la cadena para el brief y el concepto (mientras no exista, la entrega dice «no recibida») */ puertoDeLaCadena?: import('./puertos').PuertoDeLaCadena; /** la mesa lee las notas del dueño (encendida por omisión; `APRENDIZAJE_DEL_DUENO=0` la apaga): cada agente consulta al cerebro al abrirse su turno */ aprendizajeDelDueno?: boolean;/** el segundo cerebro del productor: con esto, el productor lee las notas del dueño y se auto-revisa; sin esto (por omisión) la oficina funciona exactamente como antes */ notasDelDueno?: boolean; baseUrl: string; internalKey: string; /** 11-nov · camino B · el servicio de Railway que encuadra fotos y une clips (`RAILWAY_AGENT_RUNNER_URL`); sin él, el video plano por plano falla visible sin gastar */ runnerUrl?: string; openaiKey?: string; revisorModelo?: string; revisorPrecioEntrada?: number; revisorPrecioSalida?: number; slackToken?: string; slackCanalHilo?: string; slackCanalAlertas?: string; bucket?: string; /** esperas entre reintentos del revisor (ms); por omisión 5 s, 20 s, 60 s */ esperasRevisorMs?: number[]; /** dormir (inyectable en pruebas) */ esperar?: (ms: number) => Promise<void>; /** J8a · para despertar el flujo `jefatura · turno` (la llave de despacho y la base de los webhooks de n8n; sin ellas la revisión se abre igual y la despierta el vigía de la jefatura) */ dispatchKey?: string; n8nWebhookBase?: string; /** la llave de los webhooks del portero (x-portero-key): sale de Doppler, nunca se escribe en un flujo ni en el código */ porteroWebhookKey?: string;/** S2-5 · el servicio de render HTML de Railway (RENDER_HTML_URL + RENDER_HTML_KEY); sin él, el anuncio fijo se dibuja como siempre */ renderHtml?: import('../render-html/cliente').ServicioDeRender | null; /** 29-nov · M5 · el servicio de voz de Railway (VOZ_URL + VOZ_KEY); sin él, la pieza sale sin locución */ voz?: import('../voz/cliente').ServicioDeVoz | null; /** 01-dic · voz a pedido · el servicio `voz-fija` de Railway (VOZ_FIJA_URL + VOZ_FIJA_KEY): las 4 voces fijas de la biblioteca; sin él, esas voces no están conectadas */ vozFija?: import('../voz/voz-fija').ServicioDeVozFija | null; /** 22-dic · S4-10 (a) · comprobar con HEAD cada archivo guardado y reintentar una vez (`OFICINA_COMPROBAR_ARCHIVOS=1`); apagado por omisión */ comprobarArchivos?: boolean; /** 02-ene-2027 · fila 13 · la llave de fal (`FAL_KEY`): sin ella no se arma el puerto del 3D y cada objeto sale «no conectado» */ falKey?: string; }

/** reintentos del revisor GPT (firma de Emilio, 10-oct): espera creciente antes de cada uno */
export { ESPERAS_DEL_REVISOR_MS }

/** `#oficina-creativa`: el canal de esta oficina (se cambia con `OFICINA_SLACK_CANAL`); por él van sus avisos y las piezas que Emilio decide */
export const CANAL_DE_LA_OFICINA = 'C0C7XUKNCLS'

/** el marcador de una imagen simulada (dry_run): `descargar` la reconoce y no sale a la red */
export const PREFIJO_DRY = 'https://dry.invalid/'

const DIAS_DE_USO = 90
const lista = <T>(d: unknown): T[] => (Array.isArray(d) ? (d as T[]) : [])
const cuerpoPng = (w: number, h: number): Buffer => {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t), d, Buffer.alloc(4)]) }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(10))), chunk('IEND', Buffer.alloc(0))])
}

/**
 * r81 · la imagen GENERADA simulada (dry_run) es un PNG de verdad (1024×1024, fondo liso con un bloque al centro): así el acabado puede ejercer el encaje a la proporción del formato en seco.
 * Las láminas simuladas siguen siendo solo encabezado (pesan 6 MB cada una y solo se les miden las dimensiones).
 */
const pngGeneradoSimulado = (w: number, h: number): Buffer => {
  const d = new Uint8Array(w * h * 4).fill(235)
  for (let y = Math.floor(h * 0.35); y < Math.floor(h * 0.65); y++) for (let x = Math.floor(w * 0.3); x < Math.floor(w * 0.7); x++) { const i = (y * w + x) * 4; d[i] = 40; d[i + 1] = 60; d[i + 2] = 90 }
  return codificarPng({ ancho: w, alto: h, datos: d })
}

/** tamaños de cada plataforma del brazo de láminas (los mismos que `PLATFORM_SPECS` del motor de carruseles) */
export const MEDIDAS_DE_PLATAFORMA: Record<string, { ancho: number; alto: number }> = {
  'instagram-feed': { ancho: 1080, alto: 1350 }, 'instagram-reel': { ancho: 1080, alto: 1920 }, tiktok: { ancho: 1080, alto: 1920 }, 'facebook-feed': { ancho: 1200, alto: 630 }, 'twitter-card': { ancho: 1200, alto: 675 },
}

/**
 * colores, tipografías, logo y usuario del cliente para dibujar láminas. 21-oct · UN solo lugar: el BLOQUE VISUAL del manual (`visual.capa_grafica`, con procedencia); las columnas viejas (`primary_colors`, `typography`)
 * y la ficha (`brand_colors`, `brand_fonts`, `logo_url`) quedan solo como respaldo, en ese orden. Sin color primario ⇒ null (no se inventa una paleta). Detalle y procedencia: `identidad-visual.ts`.
 */
/**
 * 22-dic · S4-14 (2) · CC3 · lo que devuelve `POST /video/limpiar-voz`, leído sin adivinar: la medida con números finitos (los picos pueden faltar: null),
 * las dos versiones en m4a no vacías y la versión con su huella. Cualquier otra cosa → error con el motivo.
 */
export function leerVozLimpia(j: Fila): Awaited<ReturnType<NonNullable<NonNullable<Puertos['video']>['limpiarVoz']>>> {
  const m = (j.medida ?? {}) as Fila
  const n = (k: string) => (typeof m[k] === 'number' && Number.isFinite(m[k]) ? (m[k] as number) : null)
  const fondo = n('fondo_db'), voz = n('voz_db'), distancia = n('distancia_db')
  if (fondo === null || voz === null || distancia === null) return { ok: false, error: 'el unidor devolvió una medida incompleta' }
  const picos = m.picos_del_fondo === null ? null : n('picos_del_fondo')
  if (picos === null && m.picos_del_fondo !== null) return { ok: false, error: 'el unidor devolvió una medida incompleta' }
  const salidas = (j.salidas ?? {}) as Record<string, Fila | undefined>
  const audio = (s: Fila | undefined) => (s && s.tipo === 'audio/mp4' && typeof s.base64 === 'string' ? Buffer.from(s.base64, 'base64') : Buffer.alloc(0))
  const suave = audio(salidas.suave), limpia = audio(salidas.limpia)
  if (!suave.length || !limpia.length) return { ok: false, error: 'el unidor no devolvió las dos versiones limpias' }
  if (typeof j.version !== 'string' || typeof j.huella !== 'string' || !/^[0-9a-f]{64}$/.test(j.huella)) return { ok: false, error: 'el unidor no dijo qué versión de DeepFilterNet usó' }
  return { ok: true, version: j.version, huella: j.huella, medida: { fondo_db: fondo, voz_db: voz, distancia_db: distancia, picos_del_fondo: picos, nota_de_picos: typeof m.nota_de_picos === 'string' ? m.nota_de_picos : '' }, salidas: { suave, limpia } }
}

export function marcaDelCliente(manual: Fila, cliente: Fila, handles: string[]): MarcaParaRender | null {
  return identidadVisualDelCliente(manual, cliente, handles).marca
}

/**
 * el registro (tuteo · voseo · usted) que fija el cliente; sin dato, «sin_dato» (el chequeo solo avisa).
 * 11-nov · fila #10 del barrido de reglas rígidas (GO Lenovo 03:55Z): lo resuelve el MISMO detector que la cadena (`trato-logica.js` por `registroDelCliente`), que entiende negaciones
 * («voseo, nunca tuteo» es voseo) y lee también el trato explícito del manual o de la ficha. El trato «habitual del país» (baja confianza) NO cuenta como fijado: queda «sin_dato», como hoy.
 * Acepta la descripción de voz suelta (texto) o el manual entero.
 */
export function registroDelManual(manual: string | Record<string, unknown> | null | undefined, ficha?: Record<string, unknown> | null): Registro {
  const m = typeof manual === 'string' ? { voice_description: manual } : manual ?? {}
  const { registro, fuente } = registroDelCliente({ voice_description: m.voice_description, writing_style: m.writing_style, tone_guidelines: m.tone_guidelines }, ficha ? { config: ficha.config, country: ficha.country, market: ficha.market } : null)
  if (fuente === 'default_por_pais') return 'sin_dato'
  return registro === 'tu' ? 'tuteo' : registro === 'vos' ? 'voseo' : registro === 'usted' ? 'formal' : 'sin_dato'
}

/** una alarma de «Slack no entregó» por causa y por hora (UNA por incidente: la repetición no vuelve a sonar). Por proceso: basta para no inundar #alertas con cada aviso del mismo encargo */
const ALARMAS_DE_SLACK = new Map<string, number>()
const UNA_POR_HORA_MS = 3_600_000
export const olvidarAlarmasDeSlack = (): void => ALARMAS_DE_SLACK.clear()

/**
 * LA MESA LEE LO QUE EL DUEÑO HA DICHO · `consultar` llama a la lectura instantánea del cerebro (sin modelo; la llave interna viaja SOLO a nuestra propia casa) y `registrar` deja el rastro en `autorevisiones_del_productor`.
 * En ensayo (`dry_run`) la consulta no marca las notas como usadas (`marcar_uso=0`): un ensayo no cambia cuánto pesa una nota. Nunca lanza desde `consultar`: un fallo se devuelve como `{ ok: false }`.
 */
/**
 * S2-5 · el anuncio fijo con la plantilla HTML (#1068) dibujado por el servicio de render de Railway: las mismas fuentes de marca
 * (empaquetadas en el documento) y el mismo documento de `htmlDeAnuncio`. Nunca lanza: un fallo vuelve en palabras.
 */
export async function componerConServicio(s: ServicioDeRender, p: import('../../../packages/carousel-engine/src/anuncio').PedidoDeAnuncio, f: Fetch = fetch, fuentes?: import('../../../packages/carousel-engine/src/fonts').FontEntry[]): Promise<{ ok: true; png: Buffer; fonts_faltantes: string[] } | { ok: false; error: string }> {
  try {
    const { htmlDeAnuncio } = await import('../../../packages/carousel-engine/src/anuncio-html')
    const { cargarFuentesDeMarca, informeDeFuentes } = await import('../../../packages/carousel-engine/src/fonts')
    const familias = [p.diseno.tipografia.cuerpo || 'Inter', p.diseno.tipografia.titular || p.diseno.tipografia.cuerpo || 'Inter']
    const fonts = fuentes ?? (await cargarFuentesDeMarca(familias)).fonts
    const r = await pedirPng(s, { html: htmlDeAnuncio(p, fonts), ancho: p.ancho, alto: p.alto }, f)
    return r.ok ? { ok: true, png: r.png, fonts_faltantes: informeDeFuentes(familias, fonts).faltantes } : { ok: false, error: r.error }
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
}

/**
 * 18-nov · T5 tramo 3 · el video compuesto con el servicio de render: análisis del sonido y render del documento `htmlDeVideo` (S2-5 · CC2),
 * con las mismas fuentes de marca empaquetadas que el anuncio fijo. Nunca lanza: un fallo vuelve en palabras.
 */
/** 01-dic · M16 C2 · el ensayo 3D gris en el mismo servicio de render: un documento WebGL con three.js y GSAP (los copia el servicio), en calidad de borrador. Nunca lanza */
export function puertoDelEnsayo3d(s: ServicioDeRender, f: Fetch = fetch): NonNullable<Puertos['ensayo3d']> {
  return {
    async rendir(p) {
      try { const { iniciarVideo } = await import('../render-html/cliente'); return await iniciarVideo(s, { html: p.html, ancho: p.ancho, alto: p.alto, segundos: p.segundos, calidad: 'draft', librerias: p.librerias, archivos: [] }, f) }
      catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e), reintentar: false } }
    },
    async render(id) { const { estadoDeVideo } = await import('../render-html/cliente'); return estadoDeVideo(s, id, f) },
    async bajar(id) { const { bajarVideo } = await import('../render-html/cliente'); return bajarVideo(s, id, f) },
  }
}

export function puertoDeComposicionDeVideo(s: ServicioDeRender, f: Fetch = fetch): NonNullable<Puertos['componerVideo']> {
  const fallo = (e: unknown) => ({ ok: false as const, error: (e instanceof Error ? e.message : String(e)).slice(0, 400), reintentar: false })
  return {
    async analizar(p) {
      const { iniciarAnalisis } = await import('../render-html/cliente')
      return iniciarAnalisis(s, { ...(p.voz ? { voz: p.voz } : {}), ...(p.musica ? { musica: p.musica } : {}), idioma: p.idioma, ...(p.vocabulario?.length ? { vocabulario: p.vocabulario } : {}), ...(p.umbral_vad !== undefined ? { umbral_vad: p.umbral_vad } : {}) }, f)
    },
    async analisis(id) { const { estadoDeAnalisis } = await import('../render-html/cliente'); return estadoDeAnalisis(s, id, f) },
    async rendir(p) {
      try {
        const { htmlDeVideo } = await import('../../../packages/carousel-engine/src/video-html')
        const { cargarFuentesDeMarca, informeDeFuentes } = await import('../../../packages/carousel-engine/src/fonts')
        const { iniciarVideo } = await import('../render-html/cliente')
        const familias = [p.pedido.diseno.tipografia.cuerpo || 'Inter', p.pedido.diseno.tipografia.titular || p.pedido.diseno.tipografia.cuerpo || 'Inter']
        // 10-dic · los subtítulos van con la letra del titular solo si es legible; si no, con la sans gruesa de reserva (y queda el aviso)
        let pedido = p.pedido
        let aviso_fuente: string | undefined
        if (pedido.subtitulos?.length) {
          const { familiaDeSubtitulos } = await import('../../../packages/carousel-engine/src/fonts')
          const sub = await familiaDeSubtitulos(familias[1])
          pedido = { ...pedido, fuente_subtitulos: sub.familia }
          if (sub.familia !== familias[1]) aviso_fuente = `subtítulos con ${sub.familia}: ${sub.motivo}`
        }
        const cargar = pedido.fuente_subtitulos ? [...familias, pedido.fuente_subtitulos] : familias
        const fonts = (await cargarFuentesDeMarca(cargar)).fonts
        const r = await iniciarVideo(s, { html: htmlDeVideo(pedido, fonts), ancho: pedido.ancho, alto: pedido.alto, segundos: pedido.segundos, archivos: p.archivos }, f)
        return r.ok ? { ok: true, id: r.id, fonts_faltantes: informeDeFuentes(cargar, fonts).faltantes, ...(aviso_fuente ? { aviso_fuente } : {}) } : r
      } catch (e) { return fallo(e) }
    },
    async render(id) { const { estadoDeVideo } = await import('../render-html/cliente'); return estadoDeVideo(s, id, f) },
    async bajar(id) { const { bajarVideo } = await import('../render-html/cliente'); return bajarVideo(s, id, f) },
  }
}

/**
 * 02-ene-2027 · fila 13 · la foto PROPIA del cliente por su id, para el 3D: la fila de `client_social_images` de ESE cliente y la MISMA regla del origen de la
 * oficina (`separarFotosYCapturas`): una foto de la competencia, una referencia, una captura de la web, una copia o una de otro cliente NO es propia → error.
 */
export async function fotoPropiaDelCliente(db: Db, client_id: string, foto_id: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!client_id || !foto_id) return { ok: false, error: 'falta el cliente o la foto' }
  try {
    const r = (await db.from('client_social_images').select('id,client_id,owner_role,papel,sin_motivo,duplicado_de,url,tipo,clase').eq('client_id', client_id).eq('id', foto_id).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
    if (r.error) return { ok: false, error: `fotos: ${r.error.message}` }
    const fila = r.data?.[0]
    if (!fila || String(fila.client_id) !== client_id) return { ok: false, error: `la foto ${foto_id} no es de este cliente` }
    const { propias } = separarFotosYCapturas([fila])
    if (!propias.length) return { ok: false, error: `la foto ${foto_id} no es propia del cliente (competencia, referencia, captura o copia): el 3D solo sale del producto real` }
    const url = typeof fila.url === 'string' ? fila.url.trim() : ''
    return /^https:\/\//.test(url) ? { ok: true, url } : { ok: false, error: `la foto ${foto_id} no tiene dirección pública` }
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
}

export function puertoDeAprendizaje(db: Db, env: Pick<Entorno, 'baseUrl' | 'internalKey'>, f: Fetch = fetch): NonNullable<Puertos['aprendizaje']> {
  return {
    async consultar(p) {
      try {
        const q = new URLSearchParams({ client_id: p.client_id, clase: 'aprendizaje_del_dueno', oficina: 'oficina-creativa', agente: p.agente, formato: p.formato, tarea: p.tarea, limite: '10' })
        if (p.destinatario) q.set('destinatario', p.destinatario)
        if (p.dry_run) q.set('marcar_uso', '0')
        const r = await f(`${env.baseUrl}/api/brain/consultar?${q.toString()}`, { headers: { 'x-api-key': env.internalKey }, signal: AbortSignal.timeout(15000) })
        const j = (await r.json().catch(() => ({}))) as Fila
        if (!r.ok) return { ok: false as const, error: String(j.detalle ?? j.error ?? `HTTP ${r.status}`) }
        const notas = (Array.isArray(j.notas) ? (j.notas as Fila[]) : [])
          .map((n) => ({ id: String(n.ficha_id ?? ''), nota: String(n.nota ?? '').trim(), direccion: n.direccion === 'evitar' ? 'evitar' : 'hacer', alcance: String(n.alcance ?? 'cliente') }))
          .filter((n) => n.id && n.nota)
        const aviso = typeof j.aviso_de_busqueda === 'string' && j.aviso_de_busqueda ? j.aviso_de_busqueda : undefined
        return { ok: true as const, notas, ...(aviso ? { aviso } : {}) }
      } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
    },
    registrar: (r) => registrarAutorevision(db, r),
  }
}

export function crearPuertos(db: Db, env: Entorno, f: Fetch = fetch, ahora: () => Date = () => new Date()): Puertos {
  /** 29-oct · lo que Slack contesta SIEMPRE se mira (`ok`): si no entregó, UNA alarma en #alertas con el error literal (antes moría en silencio: 28-oct, ninguna pieza llegó y nadie lo supo). Nunca lanza; si el que falla es #alertas, no hay a dónde avisar */
  const alarmaDeSlack = async (que: string, canalFallido: string, error: string): Promise<void> => {
    const alertas = env.slackCanalAlertas ?? 'C0B7XUUEBHA'
    if (!env.slackToken || canalFallido === alertas) return
    const clave = `${canalFallido}:${error}`
    const t = ahora().getTime()
    if (t - (ALARMAS_DE_SLACK.get(clave) ?? -Infinity) < UNA_POR_HORA_MS) return
    ALARMAS_DE_SLACK.set(clave, t)
    try { await f('https://slack.com/api/chat.postMessage', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8', authorization: `Bearer ${env.slackToken}` }, body: JSON.stringify({ channel: alertas, text: `🔌 Slack no entregó ${que} en ${canalFallido}: ${error.slice(0, 300)}. Si dice channel_not_found o not_in_channel, hay que reinvitar al bot a ese canal.` }) }) } catch { /* sin a dónde avisar */ }
  }
  const almacen = almacenDeSupabase(db)
  const puertos: Puertos = {
    carpetaParaRevisar: (clientId) => carpetaParaRevisar(db, clientId),
    briefDeLaCampanaParaRevisar: (campanaId) => briefDeLaCampanaParaRevisar((id) => almacenDeLaCadena().pedidoDeLaCampana!(id), campanaId),
    almacen,
    // 18-nov · T5 tramo 3 · el video compuesto: solo con el servicio de render configurado (sin él, el video unido sale como hoy)
    ...(env.renderHtml ? { componerVideo: puertoDeComposicionDeVideo(env.renderHtml, f), ensayo3d: puertoDelEnsayo3d(env.renderHtml, f) } : {}),
    // 29-nov · Sprint 3 · M5 · la voz aprobada del cliente (siempre: es lectura) y el servicio de voz (solo configurado; sin él, la pieza sale sin locución)
    perfilDeVoz: async (clientId: string) => (await import('./video/perfil-de-voz')).leerPerfilDeVoz(db, clientId),
    // 01-dic · voz a pedido: el motor del perfil elige el servicio (Kokoro `services/voz`, Chatterbox `services/voz-fija`, OpenAI de pago por uso); un motor sin su servicio responde «no conectada», sin gastar
    ...(env.voz || env.vozFija || env.openaiKey ? {
      hablar: async (p: { texto: string; voz: string; velocidad: number; motor: import('../voz/biblioteca').MotorDeVoz; limite_ms: number; controles?: import('../voz/controles').ControlesAplicados }) => (await import('../voz/enrutar')).hablarPorMotor({ kokoro: env.voz ?? null, chatterbox: env.vozFija ?? null, openaiKey: env.openaiKey ?? '' }, p, f),
      adelantarVoz: async (p: { motor: import('../voz/biblioteca').MotorDeVoz; voz: string; textos: string[]; controles?: import('../voz/controles').ControlesAplicados }) => (await import('../voz/enrutar')).adelantarPorMotor({ kokoro: env.voz ?? null, chatterbox: env.vozFija ?? null, openaiKey: env.openaiKey ?? '' }, p, f),
    } : {}),
    mesa: puertoDeLaMesa(db, (clave) => almacenDeLaCadena().leerConfig(clave)),
    // GO 11-nov «la mesa confía en la familia»: la tabla de formatos la lee SOLO el almacén de la cadena (las tablas `cadena_*` no se nombran aquí)
    formatosDeLaCadena: () => almacenDeLaCadena().formatos(),
    // 18-nov · #1147 · D1 en la jefatura con los hechos VIVOS del cerebro: la misma lectura que usa la hoja (null = no se pudo leer ⇒ se declara)
    hechosPorOferta: async (clientId) => (await almacenDeLaCadena().hechosDelNegocio?.(clientId)) ?? null,
    // 31-oct · las mesas de brief y de concepto entregan su tablero a la cadena por SU almacén (las tablas `cadena_*` solo se tocan allí). Mientras la cadena (T3 de CC1) no conecte su recepción, la entrega dice la verdad: no recibida, y la mesa cierra igual avisando a `alertas`
    cadena: env.puertoDeLaCadena ?? { entregarBrief: async () => ({ ok: false, error: SIN_RECEPCION_DE_LA_CADENA }), entregarConcepto: async () => ({ ok: false, error: SIN_RECEPCION_DE_LA_CADENA }) },
    ahora,
    ...(env.aprendizajeDelDueno ? { aprendizaje: puertoDeAprendizaje(db, env, f) } : {}),
    // el segundo cerebro del productor (apagado por omisión): las notas que el agente puede ver y el rastro de cada auto-revisión
    ...(env.notasDelDueno ? { notas: { leer: (clientId: string) => leerNotasParaElProductor(db, { baseUrl: env.baseUrl, internalKey: env.internalKey }, f, clientId), registrar: (r: Parameters<typeof registrarAutorevision>[1]) => registrarAutorevision(db, r) } } : {}),
    /** 17-nov · Sprint 3 · T1b · el registro de permisos de persona real del cliente: SOLO lectura; los permisos revocados también vienen (la regla los declara) */
    async permisosDePersonaReal(clientId) {
      const r = (await db.from('oficina_permisos_persona_real').select('id,persona,fotos,alcance,vence_en,evidencia,revocado_en').eq('client_id', clientId)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) return { error: r.error.message }
      return lista<Fila>(r.data).map((x) => ({ id: String(x.id), persona: String(x.persona ?? ''), fotos: lista<unknown>(x.fotos).map(String), alcance: lista<unknown>(x.alcance).map(String), vence_en: x.vence_en == null ? null : String(x.vence_en), evidencia: String(x.evidencia ?? ''), revocado_en: x.revocado_en == null ? null : String(x.revocado_en) }))
    },
    async fuentes(clientId) {
      try {
        const cl = (await db.from('clients').select('id,name,country,language,config,slug,logo_url,website_url,brand_colors,brand_fonts').eq('id', clientId).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
        if (cl.error) return { error: `clients: ${cl.error.message}` }
        const cliente = cl.data?.[0]
        if (!cliente) return { error: 'el cliente no existe (¿falta la ficha previa?)' }
        const mb = (await db.from('client_brand_books').select('*').eq('client_id', clientId).order('version', { ascending: false }).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
        if (mb.error) return { error: `manual: ${mb.error.message}` }
        const manual = mb.data?.[0]
        if (!manual) return { error: 'el cliente no tiene manual de marca' }
        const fo = (await db.from('client_social_images').select('id,owner_role,papel,sin_motivo,duplicado_de,url,estado,que_muestra,producto_visto,texto_visible,con_personas,tipo_de_toma,formato,etiqueta_confianza,tipo,clase,oferta').eq('client_id', clientId).eq('estado', 'ok')) as { data: Fila[] | null; error: { message: string } | null }
        if (fo.error) return { error: `fotos: ${fo.error.message}` }
        // propio / competencia / referencia: UNA sola implementación (la del portero). Solo las PROPIAS son fotos del cliente; el resto es referencia de estilo, jamás candidata
        // 17-nov · Sprint 4 · D · una captura de la web (página o red) NO es foto propia, pero SÍ referencia de estilo, marcada (GO Lenovo · regla del cerebro, #1135)
        const { propias: fotos, referencias } = separarFotosYCapturas(lista<Fila>(fo.data))
        const desde = new Date(ahora().getTime() - DIAS_DE_USO * 86_400_000).toISOString()
        const us = (await db.from('oficina_uso_de_fotos').select('foto_id,usada_en').eq('client_id', clientId).gte('usada_en', desde)) as { data: Fila[] | null; error: { message: string } | null }
        const usos: Record<string, string> = {}
        for (const u of lista<Fila>(us.error ? [] : us.data)) { const id = String(u.foto_id); const t = String(u.usada_en); if (!usos[id] || usos[id] < t) usos[id] = t }
        const sd = (await db.from('client_sede_datos').select('valor_texto').eq('client_id', clientId).eq('campo', 'canal_pedido').is('retirada_en', null)) as { data: Fila[] | null; error: { message: string } | null }
        const telefonos = sd.error ? [] : [...new Set(lista<Fila>(sd.data).flatMap((x) => datosDeContacto(String(x.valor_texto ?? '')).telefonos))]
        const wp = (await db.from('client_web_pages').select('content_text').eq('client_id', clientId).is('competitor_id', null).eq('owner_role', 'propio')) as { data: Fila[] | null; error: { message: string } | null }
        const precios = wp.error ? [] : [...new Set(lista<Fila>(wp.data).flatMap((p) => extraerCatalogo(String(p.content_text ?? '')).items.map((i) => i.precio).filter((x): x is number => typeof x === 'number').map((x) => x.toFixed(2))))]
        const config = (cliente.config ?? {}) as { apify?: { own_handles?: Record<string, string>; competitor_list?: Array<{ name?: string }> }; zona_horaria?: string; timezone?: string }
        const handles = Object.values(config.apify?.own_handles ?? {}).filter(Boolean).map((h) => (String(h).startsWith('@') ? String(h) : `@${h}`))
        const competidores = (config.apify?.competitor_list ?? []).map((c) => c.name ?? '').filter(Boolean)
        const nombre = String(cliente.name ?? 'cliente')
        const avisoProvisional = avisoDelManualConValidados(manual.content_text)
        const manual_texto = renderManualLimpio({ brand_book: manual, client_name: nombre, country: (cliente.country as string | null) ?? null }).texto + (avisoProvisional ? `\n\n${avisoProvisional}` : '')
        const out: FuentesCompletas = {
          cliente_nombre: nombre, manual_texto, plan_texto: null,
          fuentes: {
            palabras_prohibidas: lista<string>(manual.forbidden_words), palabras_duras: palabrasDuras(manual as never), telefonos, handles, precios, competidores,
            moneda: monedaDelCliente({ country: cliente.country, config: cliente.config }, manual as { currency?: unknown }).codigo,
            registro: registroDelManual(manual, cliente),
            telefonos_verificables: telefonos.length > 0, handles_verificables: handles.length > 0,
          },
          propios: { telefonos, handles, urls: cliente.website_url ? [String(cliente.website_url)] : [], marcas_ajenas: competidores.map((c) => c.toLowerCase()) },
          fotos, referencias, usos, vocabulario_de_productos: [...new Set(fotos.flatMap((x) => x.producto_visto ?? []))],
          zona: config.zona_horaria ?? config.timezone ?? null,
          slug: typeof cliente.slug === 'string' && cliente.slug ? cliente.slug : null,
          marca: marcaDelCliente(manual, cliente, handles),
        }
        // 10-nov · perfil del público T2: el mismo adjunto que lee la jefatura (uno vigente por tipo). Si no se pudo leer, viaja DICHO: nunca como «no hay»
        let perfil: PerfilParaLectores
        try { perfil = perfilDelAdjunto(await adjuntoDelCliente(db, clientId, ahora())) } catch (e) { perfil = { estado: 'no_se_pudo_leer', detalle: e instanceof Error ? e.message : String(e) } }
        out.perfil_del_publico = perfil
        out.fuentes.perfil_del_publico_texto = perfil.estado === 'vigente' ? perfil.texto : null
        out.fuentes.perfil_del_publico_estado = perfil.estado
        return out
      } catch (e) { return { error: e instanceof Error ? e.message : String(e) } }
    },
    // 18-nov · EL ÍNDICE DEL CEREBRO para la mesa (contrato con CC-CEREBRO); solo con el interruptor encendido. La llave interna viaja SOLO a nuestra propia casa
    ...(env.mesaIndice ? {
      indice: {
        async indice(p: import('./mesa/indice-del-cerebro').PedidoDelIndice) {
          try {
            const r = await f(`${env.baseUrl}/api/brain/portero/indice`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify(p), signal: AbortSignal.timeout(120000) })
            const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
            return r.ok ? { ok: true as const, body: j } : { ok: false as const, error: String(j.detalle ?? j.error ?? `HTTP ${r.status}`), http: r.status }
          } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
        },
        async entregar(p: import('./mesa/indice-del-cerebro').PedidoDeFichas) {
          try {
            const r = await f(`${env.baseUrl}/api/brain/portero/entregar`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify(p), signal: AbortSignal.timeout(55000) })
            const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
            return r.ok ? { ok: true as const, body: j } : { ok: false as const, error: String(j.detalle ?? j.error ?? `HTTP ${r.status}`), http: r.status }
          } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
        },
      },
    } : {}),
    // MATERIAL · el portero del cerebro (el pedido y la lectura de su resultado); la llave interna viaja SOLO a nuestra propia casa
    cerebro: {
      avisarA: `${env.baseUrl}/api/oficina/material-vuelta`,
      async pedir(p) {
        try {
          const r = await f(`${env.baseUrl}/api/brain/alimentar/pedido`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify(p), signal: AbortSignal.timeout(60000) })
          const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
          return r.ok ? { ok: true as const, body: j } : { ok: false as const, error: String(j.detalle ?? j.error ?? `HTTP ${r.status}`), http: r.status }
        } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
      },
      async leerPedido(id) {
        try {
          const r = await f(`${env.baseUrl}/api/brain/alimentar/pedido?id=${encodeURIComponent(id)}`, { headers: { 'x-api-key': env.internalKey }, signal: AbortSignal.timeout(30000) })
          const j = (await r.json().catch(() => ({}))) as Record<string, unknown>
          return r.ok ? { ok: true as const, body: j } : { ok: false as const, error: String(j.detalle ?? j.error ?? `HTTP ${r.status}`), http: r.status }
        } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
      },
    },
    async plan(planId, clientId) {
      const r = (await db.from('client_historical_outputs').select('content').eq('id', planId).eq('client_id', clientId).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) return null
      const c = r.data?.[0]?.content
      return typeof c === 'string' && c.trim() ? c : null
    },
    async parte(parteId, clientId) {
      const r = (await db.from('client_historical_outputs').select('content, provenance_tag').eq('id', parteId).eq('client_id', clientId).eq('output_type', 'campaign_brief_pack').limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) throw new Error(`leer la parte: ${r.error.message}`)
      const c = r.data?.[0]?.content
      const tag = r.data?.[0]?.provenance_tag as { campana_id?: unknown } | null | undefined
      return typeof c === 'string' ? { texto: c, campana_id: typeof tag?.campana_id === 'string' ? tag.campana_id : null } : null
    },
    async imagen(p): Promise<ResultadoImagen> {
      if (p.dry_run) { const id = `dry-${Math.random().toString(36).slice(2, 10)}`; return { ok: true, url: `${PREFIJO_DRY}${id}.png`, generation_id: id, costo_usd: 0, ...(p.foto ? { referencia: { usada: true, motivo: 'simulado (dry_run)' } } : {}) } }
      try {
        const r = await f(`${env.baseUrl}/api/images/generate`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify({ prompt: p.prompt, client_id: p.client_id, agent_slug: 'design-image-prompt-engineer', size: p.size ?? '1024x1024', quality: p.quality ?? 'medium', ...(p.llave ? { caller: p.llave } : {}), ...(p.foto ? { reference_image_url: p.foto.url } : {}), ...(p.foto && p.otras_fotos?.length ? { reference_image_urls: p.otras_fotos.map((x) => x.url) } : {}) }) })
        const j = (await r.json().catch(() => ({}))) as Fila
        if (!r.ok || !j.image_url) return { ok: false, error: String(j.error ?? j.detail ?? `HTTP ${r.status}`) }
        const ref = j.referencia as { usada?: unknown; motivo?: unknown; otras_usadas?: unknown; otras_omitidas?: unknown } | undefined
        const referencia = p.foto ? { usada: ref?.usada === true, ...(typeof ref?.motivo === 'string' ? { motivo: ref.motivo } : ref ? {} : { motivo: 'la ruta de imágenes no dijo si usó la foto' }), ...(Array.isArray(ref?.otras_usadas) ? { otras_usadas: (ref.otras_usadas as unknown[]).map(String) } : {}), ...(Array.isArray(ref?.otras_omitidas) ? { otras_omitidas: (ref.otras_omitidas as Array<{ url?: unknown; motivo?: unknown }>).map((o) => ({ url: String(o?.url ?? ''), motivo: String(o?.motivo ?? '') })) } : {}) } : null
        return { ok: true, url: String(j.image_url), generation_id: String(j.generation_id ?? ''), costo_usd: Number(j.cost_usd ?? 0), ...(referencia ? { referencia } : {}) }
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
    },
    /** 20-nov · punto 3 (CC7 2) · la edición ya pedida con esta llave: la fila completada del libro del brazo (`caller` = la llave), del mismo cliente */
    async imagenYaPedida(p) {
      const r = (await db.from('agent_image_generations').select('id,image_url,cost_usd').eq('caller', p.llave).eq('client_id', p.client_id).eq('status', 'completed').order('created_at', { ascending: true }).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) throw new Error(`leer la edición ya pedida: ${r.error.message}`)
      const f = r.data?.[0]
      return f && typeof f.image_url === 'string' ? { url: f.image_url, generation_id: String(f.id), costo_usd: Number(f.cost_usd ?? 0) } : null
    },
    /**
     * J8a · abre UNA revisión de la pieza en la jefatura (la MISMA función que la ruta `/api/jefatura/revisiones`, sin pasar por la red) con `devolver_a` = la ruta de vuelta de la oficina.
     * Si la revisión necesita turnos de agente, despierta el flujo `jefatura · turno` (como hace quien llama a la ruta); si ese aviso no llega, la revisión queda abierta y el vigía de la jefatura la re-arma.
     * Nunca lanza: cualquier fallo vuelve como `error` y el paso deja la pieza «sin revisar».
     */
    async jefatura(sobre) {
      try {
        const PJ = crearPuertosDeLaJefatura(db as never, entornoDeLaJefatura(), f)
        const cuerpo = { ...sobre, payload: { ...sobre.payload, devolver_a: { tipo: 'webhook', destino: `${VERCEL_DE_LA_PLATAFORMA}api/jefatura/oficina-vuelta` } } }
        const r = await abrirRevision(PJ, cuerpo)
        if (r.status === 409) return { estado: 'no_abre', motivo: String(r.cuerpo.motivo ?? r.cuerpo.error ?? 'la jefatura no abre') }
        if (r.status !== 200) return { estado: 'error', motivo: `la jefatura contestó ${r.status}: ${JSON.stringify(r.cuerpo).slice(0, 200)}` }
        if (r.cuerpo.accion === 'cerrado' && r.cuerpo.salida) return { estado: 'cerrada', salida: r.cuerpo.salida as SalidaDeRevision }
        const id = String(r.cuerpo.revision_id ?? '')
        if (r.cuerpo.accion === 'ya_existia') {
          // se reejecutó el encargo: si la revisión ya cerró, se entrega su salida; si sigue abierta, se espera la misma
          const rev = await PJ.almacen.leerRevision(id)
          if (rev && (ESTADOS_TERMINALES as readonly string[]).includes(rev.estado)) return { estado: 'cerrada', salida: armarSalida(rev, resolverCierre(rev.estado_del_motor, { tope: rev.estado === 'cerrada_por_tope', fallida: rev.estado === 'fallida' })) }
          return { estado: 'esperando', revision_id: id }
        }
        if (r.cuerpo.accion === 'esperar' && r.cuerpo.turno && env.dispatchKey) {
          const base = ((env.n8nWebhookBase ?? '').trim() || N8N_POR_OMISION).replace(/\/+$/, '')
          try {
            const w = await f(`${base}/zero-risk/jefatura-turno`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-sala-dispatch-key': env.dispatchKey }, body: JSON.stringify({ revision_id: id, turno: r.cuerpo.turno }) })
            if (!w.ok) await this.avisar({ canal: 'alertas', encargo_id: sobre.artifact_id, texto: `⚠️ No se pudo despertar el turno de la jefatura (HTTP ${w.status}) · revisión ${id}: la re-arma el vigía de la jefatura`, dry_run: sobre.payload.dry_run })
          } catch (e) { await this.avisar({ canal: 'alertas', encargo_id: sobre.artifact_id, texto: `⚠️ No se pudo despertar el turno de la jefatura (${e instanceof Error ? e.message : String(e)}) · revisión ${id}: la re-arma el vigía de la jefatura`, dry_run: sobre.payload.dry_run }) }
        }
        if (r.cuerpo.accion === 'esperar' && id) return { estado: 'esperando', revision_id: id }
        return { estado: 'error', motivo: `respuesta de la jefatura que no se entiende: ${JSON.stringify(r.cuerpo).slice(0, 200)}` }
      } catch (e) { return { estado: 'error', motivo: e instanceof Error ? e.message : String(e) } }
    },
    async revisor(p): Promise<ResultadoRevisor> {
      if (p.dry_run) return { ok: true, texto: '', costo_usd: 0, modelo: 'simulado (dry_run)' }
      if (!env.openaiKey) return { ok: false, error: 'OPENAI_API_KEY no configurada', costo_usd: 0, intentos: [] }
      if (!env.revisorModelo) return { ok: false, error: 'OFICINA_REVISOR_MODEL no configurado (el nombre del modelo del revisor no está verificado)', costo_usd: 0, intentos: [] }
      const o = { f, apiKey: env.openaiKey, modelo: env.revisorModelo, precioEntrada: env.revisorPrecioEntrada, precioSalida: env.revisorPrecioSalida, texto: p.texto, imagenes_urls: p.imagenes_urls, esperasMs: env.esperasRevisorMs, esperar: env.esperar }
      // condición 5 (jefatura, 13-oct): el gasto de GPT entra también a `agent_invocations` (freno de US$ 8 y vigilante); sin cliente o sin encargo identificado, se llama como siempre
      if (!p.client_id || !p.ref_id) return llamarRevisorGpt(o)
      return llamarRevisorGptConLibro(o, { supabase: db as never, origen: 'oficina', refId: p.ref_id, n: p.n, clientId: p.client_id })
    },
    async renderLaminas(p): Promise<ResultadoRender> {
      const medidas = MEDIDAS_DE_PLATAFORMA[p.plataforma]
      if (!medidas) return { ok: false, error: `plataforma «${p.plataforma}» desconocida` }
      if (p.dry_run) return { ok: true, urls: p.slides.map((_, i) => `${PREFIJO_DRY}lamina-${i + 1}-${medidas.ancho}x${medidas.alto}.png`), ancho: medidas.ancho, alto: medidas.alto, fonts_usadas: [p.marca.fonts.family], fonts_faltantes: [], timings_ms: [] }
      // el brazo guarda las láminas en el bucket de la oficina (OFICINA_BUCKET en su propio entorno); aquí se falla antes de gastar si no está configurado
      if (!(env.bucket ?? '').trim()) return { ok: false, error: 'OFICINA_BUCKET no configurado: las láminas no se guardan en el bucket de la web del cliente' }
      try {
        const r = await f(`${env.baseUrl}/api/carousel/generate`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify({ client_slug: p.slug, platform: p.plataforma, brand: p.marca, slides: p.slides, subcarpeta: p.subcarpeta }) })
        const j = (await r.json().catch(() => ({}))) as Fila
        if (!r.ok || !Array.isArray(j.slide_urls)) return { ok: false, error: String(j.detail ?? j.error ?? `HTTP ${r.status}`) }
        return { ok: true, urls: (j.slide_urls as unknown[]).map(String), ancho: Number(j.width ?? medidas.ancho), alto: Number(j.height ?? medidas.alto), fonts_usadas: lista<string>(j.fonts_usadas), fonts_faltantes: lista<string>(j.fonts_faltantes), timings_ms: lista<number>(j.timings_ms) }
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
    },
    /**
     * EL BRAZO DE VIDEO (parte 2 · 31-oct): `POST /api/video/generate` (estima, compara con el tope, envía idempotente por `clave` y anota el libro) y `GET ?request_id=` (estado; copia al bucket al terminar).
     * En dry_run NO sale a la red (ni a estimar): devuelve un pedido simulado. El contexto de flujo lo pone la oficina (`workflow_id: oficina:<familia>`).
     */
    video: {
      async enviar(p): Promise<EnvioDeVideo> {
        if (p.dry_run) return { ok: true, request_id: `dry-${p.pedido.clave}`, status: 'simulado', costo_estimado_usd: 0, simulado: true }
        try {
          const cuerpo = { prompt: p.pedido.prompt, formato: p.pedido.formato, segundos: p.pedido.segundos, resolucion: p.pedido.resolucion, relacion: p.pedido.relacion, audio: p.pedido.audio, fotos: p.pedido.fotos, clave: p.pedido.clave, ...((p.pedido as { plano?: boolean }).plano === true ? { plano: true } : {}), ...(p.pedido.referencias?.length ? { referencias: p.pedido.referencias } : {}), ...(p.pedido.videos?.length ? { videos: p.pedido.videos } : {}), ...(p.pedido.huella ? { huella: p.pedido.huella } : {}), ...(p.pedido.modelo ? { modelo: p.pedido.modelo } : {}), tope_usd: p.tope_usd, client_id: p.client_id, agent_slug: 'video-editor', caller: 'oficina', workflow_id: p.workflow_id, workflow_execution_id: p.workflow_execution_id, dry_run: false }
          const r = await f(`${env.baseUrl}/api/video/generate`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) })
          const j = (await r.json().catch(() => ({}))) as Fila
          if (!r.ok || typeof j.request_id !== 'string') return { ok: false, error: String(j.detail ?? j.error ?? `HTTP ${r.status}`), http: r.status, ...(typeof j.descripcion_del_proveedor === 'string' ? { descripcion: j.descripcion_del_proveedor } : {}) }
          return { ok: true, request_id: j.request_id, status: String(j.status ?? 'queued'), costo_estimado_usd: Number(j.costo_estimado_usd ?? 0), costo_lista_usd: Number(j.costo_lista_usd ?? 0) || undefined, descuento_pct: Number(j.descuento_pct ?? 0) || undefined, simulado: false }
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
      /** 11-nov · «cotizar primero»: el mismo `POST /api/video/generate` en `dry_run` (estima GRATIS con el proveedor y compara con el tope; no envía ni anota el libro) */
      async cotizar(p): Promise<CotizacionDeVideo> {
        try {
          const cuerpo = { prompt: p.pedido.prompt, formato: p.pedido.formato, segundos: p.pedido.segundos, resolucion: p.pedido.resolucion, relacion: p.pedido.relacion, audio: p.pedido.audio, fotos: p.pedido.fotos, clave: p.pedido.clave, ...((p.pedido as { plano?: boolean }).plano === true ? { plano: true } : {}), ...(p.pedido.referencias?.length ? { referencias: p.pedido.referencias } : {}), ...(p.pedido.videos?.length ? { videos: p.pedido.videos } : {}), ...(p.pedido.modelo ? { modelo: p.pedido.modelo } : {}), tope_usd: p.tope_usd, client_id: p.client_id, agent_slug: 'video-editor', caller: 'oficina', workflow_id: p.workflow_id, workflow_execution_id: p.workflow_execution_id, dry_run: true }
          const r = await f(`${env.baseUrl}/api/video/generate`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.internalKey }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) })
          const j = (await r.json().catch(() => ({}))) as Fila
          const costo = Number(j.costo_estimado_usd)
          if (!r.ok || j.dry_run !== true || !Number.isFinite(costo)) return { ok: false, error: String(j.detail ?? j.error ?? `HTTP ${r.status}`), http: r.status, ...(typeof j.descripcion_del_proveedor === 'string' ? { descripcion: j.descripcion_del_proveedor } : {}) }
          return { ok: true, costo_estimado_usd: costo, ...(Number.isFinite(Number(j.costo_lista_usd)) ? { costo_lista_usd: Number(j.costo_lista_usd) } : {}), ...(typeof j.ruta === 'string' ? { ruta: j.ruta } : {}) }
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
      /** 11-nov · camino B · el unidor de Railway (`POST /video/encuadrar`): la foto propia recortada al centro a la proporción de la red, como jpg */
      async encuadrar(p) {
        const base = (env.runnerUrl ?? '').trim().replace(/\/+$/, '')
        if (!base) return { ok: false, error: 'RAILWAY_AGENT_RUNNER_URL no configurado: no se pueden encuadrar las fotos de los planos' }
        try {
          const r = await f(`${base}/video/encuadrar`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-auth': env.internalKey }, body: JSON.stringify({ url: p.url, relacion: p.relacion, corto: 1080 }), signal: AbortSignal.timeout(120000) })
          if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) { const j = (await r.json().catch(() => ({}))) as Fila; return { ok: false, error: String(j.detail ?? (Array.isArray(j.errores) ? (j.errores as unknown[]).join(' · ') : j.error) ?? `HTTP ${r.status}`) } }
          const bytes = Buffer.from(await r.arrayBuffer())
          return bytes.length ? { ok: true, bytes } : { ok: false, error: 'el unidor devolvió una foto vacía' }
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
      /** 22-dic · S4-14 (2) · CC3 · el unidor de Railway (`POST /video/limpiar-voz`): la medida de la toma y sus versiones suave y limpia */
      async limpiarVoz(p) {
        const base = (env.runnerUrl ?? '').trim().replace(/\/+$/, '')
        if (!base) return { ok: false, error: 'RAILWAY_AGENT_RUNNER_URL no configurado: no se puede limpiar la voz de las tomas' }
        try {
          const r = await f(`${base}/video/limpiar-voz`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-auth': env.internalKey }, body: JSON.stringify({ url: p.url }), signal: AbortSignal.timeout(600000) })
          const j = (await r.json().catch(() => ({}))) as Fila
          if (!r.ok) return { ok: false, error: String(j.detail ?? (Array.isArray(j.errores) ? (j.errores as unknown[]).join(' · ') : j.error) ?? `HTTP ${r.status}`) }
          return leerVozLimpia(j)
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
      /** 11-nov · camino B · el unidor de Railway (`POST /video/unir`): los clips en orden, cortados a su plano, con el sonido fundido · devuelve el mp4 */
      async unir(p) {
        const base = (env.runnerUrl ?? '').trim().replace(/\/+$/, '')
        if (!base) return { ok: false, error: 'RAILWAY_AGENT_RUNNER_URL no configurado: no se pueden unir los clips' }
        const corto = { '480p': 480, '540p': 540, '720p': 720, '1080p': 1080 }[p.resolucion.toLowerCase()] ?? 720
        try {
          const r = await f(`${base}/video/unir`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-internal-auth': env.internalKey }, body: JSON.stringify({ clips: p.clips, relacion: p.relacion, corto, ...(p.mezcla && (p.mezcla.efectos.length || p.mezcla.voz.length || p.mezcla.musica) ? { mezcla: p.mezcla } : {}), ...(p.encima?.length ? { encima: p.encima } : {}), ...(p.cola_s ? { cola_s: p.cola_s } : {}), ...(p.cuadro_exacto ? { cuadro_exacto: true } : {}), ...(p.solo_sonido === true ? { solo_sonido: true } : {}), ...(p.voz_como_llave === true ? { voz_como_llave: true } : {}) }), signal: AbortSignal.timeout(600000) })
          if (!r.ok || (r.headers.get('content-type') ?? '') !== 'video/mp4') { const j = (await r.json().catch(() => ({}))) as Fila; return { ok: false, error: String(j.detail ?? (Array.isArray(j.errores) ? (j.errores as unknown[]).join(' · ') : j.error) ?? `HTTP ${r.status}`) } }
          const bytes = Buffer.from(await r.arrayBuffer())
          // 21-dic · M6 · la medida del sonido viaja en una cabecera (JSON codificado); si no se lee, el video sale igual, sin medida
          const medida = leerMedidaDelSonido(r.headers.get(CABECERA_DE_LA_MEDIDA))
          return bytes.length ? { ok: true, bytes, ...(medida ? { medida } : {}) } : { ok: false, error: 'el unidor devolvió un video vacío' }
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
      /** 10-dic · M6d · el kit sonoro del cliente: el guardado, o se fabrica UNA vez en el servicio de voz y se guarda en el almacén de la oficina */
      async kitSonoro(clientId) {
        const bucket = (env.bucket ?? '').trim()
        if (!bucket) return { ok: false, error: 'OFICINA_BUCKET no configurado: la biblioteca de efectos sonoros no tiene dónde guardarse' }
        const storage = (db as unknown as { storage: { from(b: string): { getPublicUrl(p: string): { data: { publicUrl: string } } } } }).storage
        const { kitDelCliente } = await import('../voz/kit')
        return kitDelCliente(clientId, { servicio: env.voz ?? null, urlPublica: (ruta) => storage.from(bucket).getPublicUrl(ruta).data.publicUrl, guardar: (carpeta, archivos) => puertos.guardarArchivos(carpeta, archivos), f })
      },
      /** 17-nov · S2-4 tramo 3 · lo ya pagado: filas del libro del cliente terminadas y cobradas con esa huella, cuya copia en NUESTRO almacén sigue respondiendo (gratis) */
      async buscarPagados(p) {
        try {
          if (!p.huellas.length) return []
          const r = (await db.from('agent_invocations').select('cost_usd, output_summary, metadata').eq('client_id', p.client_id).eq('status', 'completed').in('metadata->>huella', p.huellas).order('ended_at', { ascending: false }).limit(50)) as { data: Fila[] | null; error: { message: string } | null }
          if (r.error || !r.data) return []
          const out: Array<{ huella: string; request_id: string; video_url: string; costo_usd: number }> = []
          for (const fila of r.data) {
            const m = (fila.metadata ?? {}) as Fila
            const huella = typeof m.huella === 'string' ? m.huella : ''
            const url = /^video listo · (https?:\/\/\S+)$/.exec(String(fila.output_summary ?? ''))?.[1] ?? ''
            const costo = Number(fila.cost_usd)
            if (!huella || !p.huellas.includes(huella) || out.some((x) => x.huella === huella) || typeof m.request_id !== 'string') continue
            if (!url.includes('/storage/v1/object/public/') || !(costo > 0)) continue
            const h = await f(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) }).catch(() => null)
            if (h?.ok) out.push({ huella, request_id: m.request_id, video_url: url, costo_usd: costo })
          }
          return out
        } catch { return [] }
      },
      /** 17-nov · Sprint 3 · T1 · el catálogo de modelos con el MISMO lector que la ruta del brazo (`cadena_config.brazo_de_video`) · gratis · nunca lanza (sin valor o con error: el del código) */
      async catalogo() {
        return (await leerConfigDelBrazo((clave) => almacenDeLaCadena().leerConfig(clave))).catalogo
      },
      async estado(requestId): Promise<EstadoDelBrazo> {
        try {
          const r = await f(`${env.baseUrl}/api/video/generate?request_id=${encodeURIComponent(requestId)}`, { headers: { 'x-api-key': env.internalKey }, signal: AbortSignal.timeout(60000) })
          const j = (await r.json().catch(() => ({}))) as Fila
          if (!r.ok) return { ok: false, error: String(j.detail ?? j.error ?? `HTTP ${r.status}`) }
          if (j.status === 'simulado') return { ok: true, simulado: true }
          if (j.terminal !== true) return { ok: true, terminal: false, status: String(j.status ?? '') }
          if (j.status === 'completed' && typeof j.video_url === 'string') return { ok: true, terminal: true, status: 'completed', video_url: j.video_url, url_proveedor: typeof j.url_proveedor === 'string' ? j.url_proveedor : null, costo_usd: Number(j.costo_usd ?? 0), expires_at: typeof j.expires_at === 'string' ? j.expires_at : null, copia: j.copia === 'bucket' ? 'bucket' : 'solo_proveedor', aviso: typeof j.aviso === 'string' ? j.aviso : null }
          return { ok: true, terminal: true, status: String(j.status ?? 'failed'), error: typeof j.error === 'string' ? j.error : null }
        } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) } }
      },
    },
    async descargar(url) {
      if (url.startsWith(PREFIJO_DRY)) {
        if (url.endsWith('.mp4')) return mp4Simulado()
        const m = /-(\d{2,5})x(\d{2,5})\.png$/.exec(url); return m ? cuerpoPng(Number(m[1]), Number(m[2])) : pngGeneradoSimulado(1024, 1024)
      }
      try {
        const r = await f(url)
        return r.ok ? Buffer.from(await r.arrayBuffer()) : null
      } catch { return null }
    },
    // Sprint 1 · Mejora 5 · la composición con la marca (satori + resvg, sin proveedor: US$ 0). Un fallo se devuelve, nunca lanza
    async componer(p) {
      // el motor de dibujo se carga solo al componer (cargarlo al importar arrastra satori a cada ruta que importa los adaptadores)
      // S2-5 · con el servicio de render configurado, la plantilla HTML (#1068); si falla, el dibujo de siempre y un aviso (nunca se queda sin imagen por el servicio)
      let aviso_motor: string | undefined
      if (env.renderHtml) {
        const h = await componerConServicio(env.renderHtml, p, f)
        if (h.ok) return { ok: true as const, png: h.png, fonts_faltantes: h.fonts_faltantes, motor: 'html' as const }
        aviso_motor = h.error
      }
      try { const { renderAnuncio } = await import('../../../packages/carousel-engine/src/anuncio'); const r = await renderAnuncio(p); return { ok: true as const, png: r.png, fonts_faltantes: r.fonts_faltantes, motor: 'satori' as const, ...(aviso_motor ? { aviso_motor } : {}) } } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : String(e) } }
    },
    // 11-nov · los cuadros del video terminado (ffmpeg del servidor; el mismo que saca las capturas de los videos del cerebro)
    sacarCuadros: (bytes, planos) => sacarCuadros({ bytes, planos }),
    // 22-dic · M10 (c) · el último cuadro real de un clip (el mismo ffmpeg del servidor)
    ultimoCuadro: (bytes, hasta_s) => sacarUltimoCuadro({ bytes, hasta_s }),
    sacarTiras: (bytes, imagenes) => sacarTiras({ bytes, imagenes }),
    // 29-dic · ORDEN de Emilio (CC3) · el modelo que escucha la pieza terminada (Gemini; sin `GEMINI_API_KEY` no llama y lo dice). Apagado por la plantilla
    escuchar: (p) => escucharConGemini(p),
    async guardarArchivos(ruta, archivos) {
      // frontera: el bucket `client-websites` es de la WEB del cliente (dueño: CC#4). La oficina escribe SOLO en el suyo; sin `OFICINA_BUCKET` no escribe (falla visible)
      const bucket = (env.bucket ?? '').trim()
      if (!bucket) return { ok: false, error: 'OFICINA_BUCKET no configurado: la oficina no escribe en el bucket de la web del cliente' }
      const storage = (db as unknown as { storage: { from(b: string): { upload(p: string, b: Buffer, o: Record<string, unknown>): Promise<{ error: { message: string } | null }>; getPublicUrl(p: string): { data: { publicUrl: string } } } } }).storage
      // 22-dic · S4-10 (a) · con `OFICINA_COMPROBAR_ARCHIVOS=1`, cada archivo se pregunta por HEAD y se sube una vez más si no responde (apagado: como antes)
      return guardarComprobando({
        subir: async (path, bytes, tipo, reemplazar) => (await storage.from(bucket).upload(path, bytes, { contentType: tipo, upsert: reemplazar })).error?.message ?? null,
        urlPublica: (path) => storage.from(bucket).getPublicUrl(path).data.publicUrl,
        existe: existePorHead(f),
      }, ruta, archivos, env.comprobarArchivos === true)
    },
    async salida(p) {
      const md = [`# ${p.titulo}`, '', String((p.contenido as { pie_de_foto?: string }).pie_de_foto ?? ''), '', ((p.contenido as { hashtags?: string[] }).hashtags ?? []).join(' '), '', '```json', JSON.stringify(p.contenido, null, 2), '```'].join('\n')
      const r = await db.from('client_historical_outputs').insert({ client_id: p.client_id, title: p.titulo, output_type: 'campaign_piece', content: md, content_text: md, producing_agent: 'oficina · content-creator', status: 'draft', provenance_tag: { fuente: 'oficina', ...p.metadata } }).select('id').single()
      if (r.error) return { ok: false, error: r.error.message }
      return { ok: true, output_id: String((r.data as Fila).id) }
    },
    // 27-nov · RETOMAR · la tarjeta vieja «SIN DIBUJAR» de una pieza que se retoma: la misma marca que el reloj de las reemplazadas; solo si sigue pendiente
    async cerrarTarjetaReemplazada(p) {
      const cuando = new Date().toISOString()
      const por = 'sistema · pieza retomada'
      const u = (await db.from('hitl_queue').update({
        status: 'rejected', resolved_by: por, reviewer: por, resolved_at: cuando, decided_at: cuando, resolution_notes: `Reemplazada: ${p.motivo}`,
        decision: { decision: 'rejected', por, cuando, vencida: true, reemplazada: true, motivo: p.motivo },
      }).eq('id', p.hitl_id).eq('status', 'pending').select('id')) as { data: Fila[] | null; error: { message: string } | null }
      if (u.error) return { ok: false, error: u.error.message }
      return { ok: true, cerrada: (u.data?.length ?? 0) > 0 }
    },
    async bandeja(p) {
      const s = (await db.from('client_historical_outputs').select('client_id').eq('id', p.output_id).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      if (s.error) return { ok: false, error: s.error.message }
      if (!s.data?.[0]) return { ok: false, error: 'output_id inexistente' }
      if (String(s.data[0].client_id) !== p.client_id) return { ok: false, error: 'output_id de otro cliente' }
      // 22-dic · M11 (Lenovo 01:15Z) · la pieza de un cambio por dentro llega con el prefijo de VISTA PREVIA (la marca la pone el orquestador en `metadata.vista_previa`)
      const titulo = typeof p.metadata?.vista_previa === 'object' && p.metadata.vista_previa !== null ? PREFIJO_DE_LA_VISTA_PREVIA + p.titulo : p.titulo
      const r = await db.from('hitl_queue').insert({ client_id: p.client_id, agent_name: 'oficina', risk_type: 'strategic_decision', output_preview: p.vista_previa || p.titulo, type: 'content_piece_review', title: titulo, priority: 'medium', status: 'pending', payload: {}, metadata: p.metadata, output_id: p.output_id, expires_at: p.expires_at }).select('id').single()
      if (r.error) return { ok: false, error: r.error.message }
      const id = String((r.data as Fila).id)
      // 22-dic · M11 (Lenovo 01:15Z) · una VISTA PREVIA del cambio no retira la pieza de hoy: las dos quedan pendientes hasta que el dueño aplique o descarte
      if (!p.metadata?.vista_previa) await retirarLasSuperadas(db, { hitl_id: id, client_id: p.client_id, metadata: p.metadata }) // regla estructural: la versión anterior de la misma pieza que siga pendiente se retira sola (nunca lanza)
      // la pieza también llega al Slack de Emilio con sus botones, POR EL CANAL DE ESTA OFICINA (el mismo de sus avisos; regla firmada: cada oficina habla con Emilio por su propio canal, nada de mensajes directos). Un fallo aquí NUNCA frena la bandeja, que sigue siendo la vía de siempre
      if (env.notasDelDueno && env.slackToken) {
        try { const s = await enviarPiezaASlack(db, { baseUrl: env.baseUrl, internalKey: env.internalKey, slackToken: env.slackToken, destino: env.slackCanalHilo ?? CANAL_DE_LA_OFICINA }, await piezaParaSlackDeLaBandeja(db, { hitl_id: id, client_id: p.client_id, output_id: p.output_id, titulo: p.titulo, vista_previa: p.vista_previa, metadata: p.metadata }), f); if (!s.ok) await alarmaDeSlack(`la pieza ${p.titulo.slice(0, 80)}`, env.slackCanalHilo ?? CANAL_DE_LA_OFICINA, s.error) } catch (e) { await alarmaDeSlack('la pieza', env.slackCanalHilo ?? CANAL_DE_LA_OFICINA, e instanceof Error ? e.message : String(e)) } // nunca frena la bandeja
      }
      return { ok: true, id }
    },
    // solo si el entorno trae la llave del portero (aunque sea vacía: vacía = falta y bloquea a propósito); sin ella (pruebas) no se comprueba
    ...(env.porteroWebhookKey === undefined ? {} : { async chequearPortero() {
      if (!env.porteroWebhookKey) return { ok: false as const, detalle: 'falta PORTERO_WEBHOOK_KEY en el entorno de la plataforma (viene de Doppler)' }
      const base = ((env.n8nWebhookBase ?? '').trim() || N8N_POR_OMISION).replace(/\/+$/, '')
      try {
        const res = await f(`${base}/zero-risk/portero`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-portero-key': env.porteroWebhookKey, 'x-api-key': env.internalKey }, body: '{}', signal: AbortSignal.timeout(15_000) })
        const txt = await res.text()
        let j: Record<string, unknown> = {}
        try { j = JSON.parse(txt) } catch { /* no es JSON: no es el portero */ }
        const codigo = typeof j.error === 'string' ? j.error : ''
        // el portero VIVO y con las dos llaves buenas contesta 400 con un código PORTERO_* de validación (el cuerpo vacío no trae cliente)
        if (res.status === 400 && codigo.startsWith('PORTERO_') && codigo !== 'PORTERO_LLAVE_INCORRECTA') return { ok: true as const }
        return { ok: false as const, detalle: `la puerta del portero contestó HTTP ${res.status}: ${txt.slice(0, 160)}` }
      } catch (e) { return { ok: false as const, detalle: `la puerta del portero no contestó: ${e instanceof Error ? e.message : String(e)}`.slice(0, 200) } }
    } }),
    async avisar(p) {
      if (p.dry_run || !env.slackToken) return
      try {
        const canal = p.canal === 'alertas' ? env.slackCanalAlertas ?? 'C0B7XUUEBHA' : env.slackCanalHilo ?? CANAL_DE_LA_OFICINA
        let thread: string | undefined
        if (p.canal === 'hilo') {
          const e = (await db.from('oficina_encargos').select('slack_ts').eq('id', p.encargo_id).limit(1)) as { data: Fila[] | null }
          thread = (e.data?.[0]?.slack_ts as string | null) ?? undefined
        }
        const post = async (text: string, thread_ts?: string) => {
          const r = await f('https://slack.com/api/chat.postMessage', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8', authorization: `Bearer ${env.slackToken}` }, body: JSON.stringify({ channel: canal, text, ...(thread_ts ? { thread_ts } : {}) }) })
          return (await r.json().catch(() => ({ error: `sin respuesta legible (HTTP ${r.status})` }))) as { ok?: boolean; ts?: string; error?: string }
        }
        if (p.canal === 'hilo' && !thread) {
          const raiz = await post(`🧵 Encargo ${p.encargo_id}`)
          if (!raiz.ok) { await alarmaDeSlack(`el aviso del encargo ${p.encargo_id}`, canal, raiz.error ?? 'sin error'); return }
          if (raiz.ts) { thread = raiz.ts; await db.from('oficina_encargos').update({ slack_canal: canal, slack_ts: raiz.ts }).eq('id', p.encargo_id) }
        }
        const aviso = await post(p.texto, thread)
        if (!aviso.ok) await alarmaDeSlack(`el aviso del encargo ${p.encargo_id}`, canal, aviso.error ?? 'sin error')
      } catch (e) { await alarmaDeSlack(`el aviso del encargo ${p.encargo_id}`, p.canal === 'alertas' ? env.slackCanalAlertas ?? 'C0B7XUUEBHA' : env.slackCanalHilo ?? CANAL_DE_LA_OFICINA, e instanceof Error ? e.message : String(e)) } // un fallo de Slack nunca frena un encargo
    },
  }
  // 02-ene-2027 · fila 13 · el puerto del 3D desde foto: solo con la llave de fal (`FAL_KEY`). Sin ella no se arma y el paso deja cada objeto «no conectado».
  // El recorte se sube al almacén de la OFICINA con el mismo `guardarArchivos` (sin `OFICINA_BUCKET` falla visible y no se envía nada a fal)
  const llaveFal = (env.falKey ?? '').trim()
  if (llaveFal) {
    puertos.modelo3d = puertoDelModelo3d({
      fetch: f, llaveFal,
      fotoPropia: (clientId, fotoId) => fotoPropiaDelCliente(db, clientId, fotoId),
      subir: async (ruta, bytes, tipo) => {
        const partes = ruta.split('/')
        const nombre = partes.pop() ?? ''
        const g = await puertos.guardarArchivos(`oficina/${partes.join('/')}`, [{ nombre, bytes, tipo }])
        if (!g.ok) return { ok: false, error: g.error }
        const url = g.urls[nombre]
        return url ? { ok: true, url } : { ok: false, error: 'el almacén no devolvió la dirección del recorte' }
      },
    })
  }
  return puertos
}
