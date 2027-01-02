/**
 * EL CATÁLOGO VIVO DEL DOCUMENTO MAESTRO · Sprint 5 noche (CC2 · 16-dic · US$ 0 · puro, apagado: nadie lo llama todavía).
 *
 * El Listado 1 (raw/evidencia/2026-12-16-listado-herramientas/) y la tabla por herramienta de CC1, como DATOS que el director lee:
 * por cada código A1…F5, qué es, si hoy la oficina tiene camino para pedirla, cuánto cuesta y con qué unidad, la licencia comercial y su reemplazo.
 *
 *  · Los precios que ya viven en el código se IMPORTAN de su módulo (imagen, varias referencias, 3D, Seedance, voz OpenAI, topes de las miradas):
 *    si cambia el precio allá, cambia aquí. Los que no viven en el código son estimados medidos, con su fuente.
 *  · `usd` es el TECHO estimado (conservador): el costo (`costo.ts`, que va en la tarjeta de la propuesta) compara contra el tope con el número alto.
 *  · Un turno sin medir es `sin_precio`: no se inventa un número.
 *  · `camino`: `si` = la oficina lo pide hoy · `apagado` = el camino existe detrás de un interruptor · `no` = la fila lleva su reemplazo
 *    (decisión de Lenovo n.º 3). Coincide con `SIN_CAMINO_SEGUN_EL_LISTADO_1` del contrato de CC1.
 */
import { ANIMAR, COSTO_IMAGEN_SIN_FOTO_USD, MODELOS_3D, VARIAS, costoDeImagen } from '../../estudio/catalogo'
import { FICHAS_POR_OMISION, MODELO_APROBADO } from '../../video/parametros'
import { OPENAI_TTS_USD_POR_MINUTO } from '../../voz/biblioteca'
import { TOPE_DE_LA_MIRADA_USD } from '../plantillas/video-mesa'
import { TOPE_DE_LA_SEGUNDA_MIRADA_USD } from '../tope-de-la-segunda-mirada'

export type GrupoDeHerramienta = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
export type CaminoDeLaHerramienta = 'si' | 'apagado' | 'no'

export type PrecioDeLaHerramienta =
  | { unidad: 'gratis' }
  | { unidad: 'por_segundo'; usd: number }
  | { unidad: 'por_minuto'; usd: number }
  /** cada unidad que pide la fila (`cantidad`, por omisión 1): imagen, lámina, clip, modelo */
  | { unidad: 'por_unidad'; usd: number; que: string }
  /** una vez por documento aunque varias filas la usen (un turno que mira o escribe la pieza entera) */
  | { unidad: 'por_pieza'; usd: number }
  | { unidad: 'sin_precio'; motivo: string }

export interface LicenciaDeLaHerramienta {
  /** `propia` = código nuestro · `por_verificar` = no se confirmó el contrato del proveedor para uso con clientes */
  comercial: 'si' | 'no' | 'por_verificar' | 'propia'
  nota: string
}

export interface HerramientaDelCatalogo {
  codigo: string
  nombre: string
  grupo: GrupoDeHerramienta
  que_hace: string
  camino: CaminoDeLaHerramienta
  precio: PrecioDeLaHerramienta
  licencia: LicenciaDeLaHerramienta
  /** con qué se hace mientras no tenga camino (código), o null */
  reemplazo: string | null
  /** de dónde sale el precio */
  fuente: string
}

const r4 = (n: number) => Math.round(n * 10000) / 10000
/** el techo de una imagen: vertical u horizontal (factor 1,5) y con foto de referencia */
const IMAGEN_TECHO_USD = costoDeImagen('9:16', true)
const SEEDANCE_25_USD_S = FICHAS_POR_OMISION[MODELO_APROBADO]?.precio_usd_s ?? null
const TRES_D_TECHO_USD = Math.max(...MODELOS_3D.map((m) => Math.max(m.precio.normal, m.precio.alta)))

const OPENAI: LicenciaDeLaHerramienta = { comercial: 'si', nota: 'API de OpenAI: la salida es del cliente según sus términos' }
const HIGGSFIELD: LicenciaDeLaHerramienta = { comercial: 'si', nota: 'API paga de Higgsfield' }
const PROPIA: LicenciaDeLaHerramienta = { comercial: 'propia', nota: 'código nuestro' }
const CLAUDE: LicenciaDeLaHerramienta = { comercial: 'si', nota: 'agente nuestro (Claude por la API)' }

export const CATALOGO_DE_HERRAMIENTAS: readonly HerramientaDelCatalogo[] = [
  // A · generadores
  { codigo: 'A1', nombre: 'Imagen · gpt-image', grupo: 'A', que_hace: 'una imagen fija', camino: 'si', precio: { unidad: 'por_unidad', usd: IMAGEN_TECHO_USD, que: 'imagen' }, licencia: OPENAI, reemplazo: null, fuente: 'estudio/catalogo.ts costoDeImagen (9:16 con foto)' },
  { codigo: 'A2', nombre: 'Imágenes clave (storyboard)', grupo: 'A', que_hace: 'una imagen por plano para el storyboard', camino: 'si', precio: { unidad: 'por_unidad', usd: IMAGEN_TECHO_USD, que: 'imagen' }, licencia: OPENAI, reemplazo: null, fuente: 'estudio/catalogo.ts costoDeImagen (9:16 con foto)' },
  { codigo: 'A3', nombre: 'Kit de personaje', grupo: 'A', que_hace: 'la lámina de un personaje, producto o lugar creado para la pieza', camino: 'si', precio: { unidad: 'por_unidad', usd: 0.006, que: 'lámina' }, licencia: OPENAI, reemplazo: null, fuente: 'medido en la muestra 03 del 16-dic (US$ 0,043 = lámina + 2 imágenes clave)' },
  { codigo: 'A4', nombre: 'Editar la imagen final', grupo: 'A', que_hace: 'un ajuste puntual a la imagen elegida', camino: 'si', precio: { unidad: 'por_unidad', usd: IMAGEN_TECHO_USD, que: 'imagen' }, licencia: OPENAI, reemplazo: null, fuente: 'mismo precio que una imagen de gpt-image' },
  { codigo: 'A5', nombre: 'Varias referencias · nano-banana-pro', grupo: 'A', que_hace: 'una imagen que junta varias fotos reales', camino: 'no', precio: { unidad: 'por_unidad', usd: VARIAS.precio_usd, que: 'imagen 2K' }, licencia: { comercial: 'por_verificar', nota: 'por fal; falta leer el contrato del modelo' }, reemplazo: 'A1', fuente: 'estudio/catalogo.ts VARIAS.precio_usd' },
  { codigo: 'A6', nombre: 'Video · Seedance 2.5', grupo: 'A', que_hace: 'un plano filmado generado', camino: 'si', precio: SEEDANCE_25_USD_S === null ? { unidad: 'sin_precio', motivo: 'la ficha del modelo no trae precio' } : { unidad: 'por_segundo', usd: SEEDANCE_25_USD_S }, licencia: HIGGSFIELD, reemplazo: null, fuente: 'video/parametros.ts FICHAS_POR_OMISION (precio «desde»; manda la cotización real)' },
  { codigo: 'A7', nombre: 'Video · Seedance 2.0', grupo: 'A', que_hace: 'reemplazo de A6', camino: 'si', precio: { unidad: 'sin_precio', motivo: 'el proveedor no publica precio' }, licencia: HIGGSFIELD, reemplazo: null, fuente: 'video/parametros.ts (precio_usd_s null)' },
  { codigo: 'A8', nombre: 'Kling o3', grupo: 'A', que_hace: 'fijar la toma o animar a una persona en un video ya filmado', camino: 'no', precio: { unidad: 'sin_precio', motivo: 'sin camino ni cotización' }, licencia: HIGGSFIELD, reemplazo: 'A6', fuente: 'Listado 1' },
  { codigo: 'A9', nombre: 'Borrador en video', grupo: 'A', que_hace: 'clips cortos para mostrar movimiento en las propuestas', camino: 'apagado', precio: { unidad: 'por_pieza', usd: 10 }, licencia: HIGGSFIELD, reemplazo: null, fuente: 'tabla por herramienta de CC1 (hasta ≈ 10 por pieza)' },
  { codigo: 'A10', nombre: '3D desde foto', grupo: 'A', que_hace: 'un modelo 3D de un producto o personaje', camino: 'no', precio: { unidad: 'por_unidad', usd: TRES_D_TECHO_USD, que: 'modelo 3D' }, licencia: { comercial: 'por_verificar', nota: 'por fal; Hunyuan tiene límites por territorio' }, reemplazo: 'A3', fuente: 'estudio/catalogo.ts MODELOS_3D (el más caro)' },
  { codigo: 'A11', nombre: 'Animar el 3D', grupo: 'A', que_hace: 'mover un modelo 3D', camino: 'no', precio: { unidad: 'por_unidad', usd: r4(ANIMAR.precio.base + ANIMAR.precio.por_movimiento), que: 'animación de un movimiento' }, licencia: { comercial: 'por_verificar', nota: 'Meshy por fal' }, reemplazo: 'A6', fuente: 'estudio/catalogo.ts ANIMAR (base + 1 movimiento)' },
  { codigo: 'A12', nombre: 'Veo 3.1', grupo: 'A', que_hace: 'video con audio nativo', camino: 'no', precio: { unidad: 'sin_precio', motivo: 'solo especificación, sin instalar' }, licencia: { comercial: 'si', nota: 'por API paga' }, reemplazo: 'A6', fuente: 'Listado 1' },
  { codigo: 'A13', nombre: 'Pintura acuarela', grupo: 'A', que_hace: 'un fondo pintado con los colores de la marca', camino: 'no', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: 'B2', fuente: 'Listado 1' },
  // B · armar, componer y mirar
  { codigo: 'B1', nombre: 'Unir', grupo: 'B', que_hace: 'une los clips en un video', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B2', nombre: 'Composición', grupo: 'B', que_hace: 'textos, placas y cierre de marca', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B3', nombre: 'Efectos de la paleta', grupo: 'B', que_hace: 'entrada, brillo, zoom', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B4', nombre: 'Subtítulos palabra por palabra', grupo: 'B', que_hace: 'subtítulos al ritmo de la voz', camino: 'si', precio: { unidad: 'sin_precio', motivo: 'el turno del video-editor que corrige no está medido' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1 (0 + un turno chico)' },
  { codigo: 'B5', nombre: 'Director por plano', grupo: 'B', que_hace: 'encuadre, movimiento y efecto de cada fila', camino: 'si', precio: { unidad: 'por_pieza', usd: 3.1 }, licencia: CLAUDE, reemplazo: null, fuente: 'CC1 16-dic 19:03Z: un turno del director con Fable ≈ 3,10' },
  { codigo: 'B6', nombre: 'Plano por plano', grupo: 'B', que_hace: 'un pedido por fila', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B7', nombre: 'Ensayo 3D', grupo: 'B', que_hace: 'video gris de referencia de movimiento', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1 (el gris es gratis; el clip va por A6)' },
  { codigo: 'B8', nombre: 'La mirada del video', grupo: 'B', que_hace: 'dice si el video cumple y qué plano no', camino: 'si', precio: { unidad: 'por_pieza', usd: TOPE_DE_LA_MIRADA_USD }, licencia: CLAUDE, reemplazo: null, fuente: 'plantillas/video-mesa.ts TOPE_DE_LA_MIRADA_USD (techo)' },
  { codigo: 'B9', nombre: 'Revisión de imágenes clave', grupo: 'B', que_hace: 'aprueba el storyboard o lo devuelve', camino: 'si', precio: { unidad: 'por_pieza', usd: TOPE_DE_LA_MIRADA_USD }, licencia: CLAUDE, reemplazo: null, fuente: 'mismo agente y techo que B8' },
  { codigo: 'B10', nombre: 'Cotización final', grupo: 'B', que_hace: 'el costo por fila y el total', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B11', nombre: 'Línea de la pieza', grupo: 'B', que_hace: 'línea de tiempo para corregir el montaje', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B12', nombre: 'Rearmar desde «Pedir cambios»', grupo: 'B', que_hace: 'corrige el montaje a pedido del dueño', camino: 'no', precio: { unidad: 'sin_precio', motivo: 'boceto, sin medir' }, licencia: CLAUDE, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'B13', nombre: 'Segunda mirada · GPT', grupo: 'B', que_hace: 'opinión que se adjunta a las propuestas (no aprueba)', camino: 'si', precio: { unidad: 'por_pieza', usd: TOPE_DE_LA_SEGUNDA_MIRADA_USD }, licencia: OPENAI, reemplazo: null, fuente: 'segunda-mirada.ts TOPE_DE_LA_SEGUNDA_MIRADA_USD (techo; medido 0,12–0,24)' },
  // C · sonido, voces y música
  { codigo: 'C1', nombre: 'Biblioteca de efectos sonoros', grupo: 'C', que_hace: 'el efecto de cada plano, mezclado bajo la voz', camino: 'si', precio: { unidad: 'gratis' }, licencia: { comercial: 'por_verificar', nota: 'depende de la fuente que elija Emilio (propuesta de CC3)' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'C2', nombre: 'Música propia', grupo: 'C', que_hace: 'pista de música de fondo', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'por_verificar', nota: 'sin llave ni fuente elegida' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'C3', nombre: 'Voz en off · Kokoro', grupo: 'C', que_hace: 'narrador', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'si', nota: 'Apache-2.0' }, reemplazo: null, fuente: 'voz/biblioteca.ts' },
  { codigo: 'C4', nombre: 'Voz a pedido · Chatterbox', grupo: 'C', que_hace: 'una voz con carácter', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'si', nota: 'MIT (Parler: Apache-2.0)' }, reemplazo: null, fuente: 'voz/biblioteca.ts' },
  { codigo: 'C5', nombre: 'Voz · OpenAI', grupo: 'C', que_hace: 'voz clara de pago', camino: 'no', precio: { unidad: 'por_minuto', usd: OPENAI_TTS_USD_POR_MINUTO }, licencia: OPENAI, reemplazo: null, fuente: 'voz/biblioteca.ts OPENAI_TTS_USD_POR_MINUTO' },
  { codigo: 'C6', nombre: 'Voz propia del cliente', grupo: 'C', que_hace: 'la voz de una persona real', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'no', nota: 'solo con el consentimiento escrito de la persona' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'C7', nombre: 'Voces Piper', grupo: 'C', que_hace: 'voces sin motor', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'por_verificar', nota: 'cada voz trae su licencia' }, reemplazo: null, fuente: 'voz/biblioteca.ts (motor null)' },
  { codigo: 'C8', nombre: 'Golpes de la música', grupo: 'C', que_hace: 'marcas de tiempo para cortar al ritmo', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'C9', nombre: 'ElevenLabs', grupo: 'C', que_hace: 'voz y música premium', camino: 'no', precio: { unidad: 'sin_precio', motivo: 'sin instalar; plan de 22 al mes que decide Emilio' }, licencia: { comercial: 'si', nota: 'solo en plan pago' }, reemplazo: null, fuente: 'lista de faltantes de CC2 (16-dic)' },
  // D · material grabado del dueño
  { codigo: 'D1', nombre: 'El oído', grupo: 'D', que_hace: 'transcripción con el tiempo de cada palabra', camino: 'si', precio: { unidad: 'gratis' }, licencia: { comercial: 'si', nota: 'whisper, MIT' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'D2', nombre: 'Describir un clip', grupo: 'D', que_hace: 'qué se ve, las tomas y sus tiempos', camino: 'no', precio: { unidad: 'por_unidad', usd: 0.16, que: 'clip' }, licencia: CLAUDE, reemplazo: 'D1', fuente: 'Listado 1 (0,12–0,16 por clip)' },
  { codigo: 'D3', nombre: 'Editor de video (montajista)', grupo: 'D', que_hace: 'la lista de cortes desde el material del dueño', camino: 'apagado', precio: { unidad: 'por_pieza', usd: 1.15 }, licencia: CLAUDE, reemplazo: null, fuente: 'tabla por herramienta de CC1 (≈ 1,15 la pieza, estimado)' },
  { codigo: 'D4', nombre: 'Verificar cortes', grupo: 'D', que_hace: 'valida la lista de cortes', camino: 'apagado', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'D5', nombre: 'Cortar y componer', grupo: 'D', que_hace: 'arma el video con el material', camino: 'apagado', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'D6', nombre: 'El ojo · foto', grupo: 'D', que_hace: 'recorta a la persona de una foto', camino: 'si', precio: { unidad: 'gratis' }, licencia: { comercial: 'por_verificar', nota: 'falta confirmar la licencia del modelo de recorte' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'D7', nombre: 'El ojo · video', grupo: 'D', que_hace: 'recorta a la persona en video', camino: 'no', precio: { unidad: 'gratis' }, licencia: { comercial: 'por_verificar', nota: 'no pasa la prueba de calidad' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'D8', nombre: 'claude-video /watch', grupo: 'D', que_hace: 'mirar un video en local', camino: 'no', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: 'B8', fuente: 'Listado 1' },
  // E · lo que guía al director (insumos; no se piden por fila)
  { codigo: 'E1', nombre: 'Biblioteca del estudio', grupo: 'E', que_hace: 'efectos, cámara, transiciones, cierres, ganchos y voces', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E2', nombre: 'cerebro del cliente', grupo: 'E', que_hace: 'fichas citadas del cliente (solo lectura)', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E3', nombre: 'Manual de marca', grupo: 'E', que_hace: 'ficha, tratamiento, pie y composición', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E4', nombre: 'Notas del dueño', grupo: 'E', que_hace: 'lo que pidió el dueño', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E5', nombre: 'Mirar afuera', grupo: 'E', que_hace: 'referencias de competencia o tendencias', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E6', nombre: 'Apify', grupo: 'E', que_hace: 'redes y competencia', camino: 'si', precio: { unidad: 'sin_precio', motivo: 'pago por uso de Apify, no se cotiza por pieza' }, licencia: { comercial: 'si', nota: 'plan de Apify' }, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'E7', nombre: 'Guías de hyperframes', grupo: 'E', que_hace: 'criterio de posproducción', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'mesa/pedidos.ts' },
  { codigo: 'E8', nombre: 'Skills de marketing', grupo: 'E', que_hace: 'guías de oficio', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  // F · partes fijas de la línea
  { codigo: 'F1', nombre: 'La mesa', grupo: 'F', que_hace: 'guion y pie', camino: 'si', precio: { unidad: 'sin_precio', motivo: 'su costo va en el tope de la mesa, no por fila' }, licencia: CLAUDE, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'F2', nombre: 'Láminas de carrusel', grupo: 'F', que_hace: 'solo en carruseles', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'F3', nombre: 'Chequeos y entrega', grupo: 'F', que_hace: 'pie, hashtags y formatos', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
  { codigo: 'F4', nombre: 'Jefatura', grupo: 'F', que_hace: 'fuera de este sprint (orden de Emilio)', camino: 'no', precio: { unidad: 'sin_precio', motivo: 'fuera del sprint' }, licencia: CLAUDE, reemplazo: null, fuente: 'SPRINT 5' },
  { codigo: 'F5', nombre: 'Aprobación del dueño', grupo: 'F', que_hace: 'la única parada', camino: 'si', precio: { unidad: 'gratis' }, licencia: PROPIA, reemplazo: null, fuente: 'Listado 1' },
]

const POR_CODIGO: ReadonlyMap<string, HerramientaDelCatalogo> = new Map(CATALOGO_DE_HERRAMIENTAS.map((h) => [h.codigo, h]))

/** la ficha de un código, o null si no está en el catálogo */
export const herramientaDelCatalogo = (codigo: string): HerramientaDelCatalogo | null => POR_CODIGO.get(codigo) ?? null

/** los códigos que hoy NO tienen camino (la fila lleva su reemplazo) */
export const codigosSinCamino = (): string[] => CATALOGO_DE_HERRAMIENTAS.filter((h) => h.camino === 'no').map((h) => h.codigo)

const usdEs = (n: number) => `US$ ${String(r4(n)).replace('.', ',')}`
export function precioEnPalabras(p: PrecioDeLaHerramienta): string {
  switch (p.unidad) {
    case 'gratis': return 'gratis'
    case 'por_segundo': return `${usdEs(p.usd)} por segundo`
    case 'por_minuto': return `${usdEs(p.usd)} por minuto`
    case 'por_unidad': return `${usdEs(p.usd)} por ${p.que}`
    case 'por_pieza': return `≈ ${usdEs(p.usd)} por pieza`
    case 'sin_precio': return `sin precio (${p.motivo})`
  }
}

/**
 * el texto que lee el director al escribir la lista de planos: una línea por herramienta de A, B, C y D (las de E y F no se piden por fila).
 * Lo que no tiene camino dice su reemplazo, para que la fila lo lleve.
 */
export function catalogoParaElDirector(): string {
  const lineas = CATALOGO_DE_HERRAMIENTAS.filter((h) => 'ABCD'.includes(h.grupo)).map((h) => {
    const camino = h.camino === 'si' ? 'se puede pedir' : h.camino === 'apagado' ? 'apagada (se puede pedir si Emilio la enciende)' : `NO se puede pedir hoy${h.reemplazo ? ` → reemplazo ${h.reemplazo}` : ' → va como faltante en el inventario'}`
    return `${h.codigo} · ${h.nombre}: ${h.que_hace} · ${camino} · ${precioEnPalabras(h.precio)}`
  })
  return ['Herramientas (código · nombre: qué hace · si se puede pedir · costo):', ...lineas].join('\n')
}
