/**
 * LA DESCRIPCIÓN DE UN CLIP GRABADO · Sprint 4 «editor de material grabado» (Lenovo 13-dic 09:23Z · CC2 · etiquetado visual).
 * Un agente con visión (el de la mirada del video) mira cuadros de un clip REAL del dueño y dice qué se ve, tramo por tramo.
 * Eso lo lee el montajista (CC1) para elegir la toma de apoyo justa, y CC4 para poner subtítulos que no tapen caras.
 * Sale por la puerta del `cerebro` `POST /api/brain/alimentar/derivado-de-clip` como `tipo_derivado: 'descripcion'`, con el texto ENTERO (JSON `descripcion.v1`).
 *
 * JUZGA EL AGENTE, NO EL CÓDIGO: aquí no hay listas de etiquetas ni frases fijas. El código solo elige los instantes, arma el pedido,
 * lee la respuesta y verifica lo EXACTO (tiempos dentro del clip, en orden, zonas válidas). Lo que no pasa vuelve UNA vez al agente con el motivo.
 * Puro: sin red, sin base, sin ffmpeg (eso vive en `cuadros-del-clip.ts`). Genérico: cualquier cliente, cualquier clip.
 */
import { MAX_IMAGENES } from '../../imagenes-del-pedido'

export const VERSION_DESCRIPCION = 'descripcion.v1'
/** el esquema de la respuesta del agente (lo que él escribe; el resto lo pone el código con lo medido) */
export const ESQUEMA_DESCRIPCION_CLIP = 'descripcion_clip.v1'
/** quien mira: el mismo agente de la mirada del video («reusando la mirada», plan del Sprint 4) */
export const AGENTE_QUE_DESCRIBE_EL_CLIP = 'marketing_video_optimization_specialist'
/** un cuadro cada tantos segundos, además de cada cambio de escena */
export const PASO_ENTRE_CUADROS_S = 2
/** el ancho al que se sacan los cuadros: alcanza para describir y abarata cada imagen (ver `tokensDeUnaImagen`) */
export const ANCHO_DEL_CUADRO = 512
/** dos instantes más cerca que esto son el mismo momento (no se pide la misma imagen dos veces) */
const JUNTOS_S = 0.5
/** margen de redondeo al verificar que un tramo cae dentro del clip */
const HOLGURA_S = 0.05

export const ZONAS_DE_CARA = ['arriba', 'centro', 'abajo'] as const
export type ZonaDeCara = (typeof ZONAS_DE_CARA)[number]

export interface CuadroDelClip { segundo: number; url: string }
export interface Tramo { desde: number; hasta: number; texto: string }
export interface TramoDeCara { desde: number; hasta: number; zona: ZonaDeCara }
export interface TramoDeCalidad { desde: number; hasta: number; nota: string }

/** lo que el agente escribe */
export interface DescripcionLeida {
  resumen: string
  descripcion: Tramo[]
  etiquetas: string[]
  caras: TramoDeCara[]
  calidad: TramoDeCalidad[]
}

/** lo que se entrega (contrato confirmado con CC1 el 13-dic 09:27Z) */
export interface DescripcionV1 extends DescripcionLeida {
  version: typeof VERSION_DESCRIPCION
  video_id: string
  huella_del_original: string
  sacado_por: { oficina: string; agente: string }
  duracion_s: number
  tiene_audio: boolean
  cuadros_vistos: number[]
  avisos: string[]
}

const redondo = (x: number) => Math.round(x * 100) / 100

/**
 * los instantes que se miran: el arranque, cada cambio de escena y uno cada `paso` segundos, sin repetir momentos.
 * Si pasan de `max`, se reparten parejo (el primero y el último siempre van). Los cambios de escena van primero en la elección:
 * son donde el clip muestra algo nuevo. Puro.
 */
export function instantesDelClip(duracion_s: number, cortes: number[] = [], max = MAX_IMAGENES, paso = PASO_ENTRE_CUADROS_S): number[] {
  if (!Number.isFinite(duracion_s) || duracion_s <= 0 || max < 1) return []
  const fin = Math.max(0, duracion_s - 0.1)
  const dentro = (s: number) => Math.min(Math.max(s, 0), fin)
  const arranque = dentro(Math.min(0.2, duracion_s / 2))
  const regulares: number[] = []
  for (let s = paso / 2; s < duracion_s; s += paso) regulares.push(dentro(s))
  const deEscena = cortes.filter((c) => Number.isFinite(c) && c > 0 && c < duracion_s).map((c) => dentro(c + 0.15))
  // primero el arranque y los cambios de escena, después los regulares que no caen encima de uno ya puesto
  const todos: number[] = []
  const agregar = (s: number) => { if (!todos.some((t) => Math.abs(t - s) < JUNTOS_S)) todos.push(redondo(s)) }
  agregar(arranque)
  deEscena.forEach(agregar)
  regulares.forEach(agregar)
  return repartirParejo(todos.sort((a, b) => a - b), max)
}

/** si una lista ordenada pasa de `max`, deja `max` repartidos parejo (el primero y el último siempre van): nunca se pierde solo el final. Puro */
export function repartirParejo<T>(orden: T[], max: number): T[] {
  if (orden.length <= max) return orden
  if (max < 1) return []
  if (max === 1) return [orden[0]]
  const idx = new Set(Array.from({ length: max }, (_, i) => Math.round((i * (orden.length - 1)) / (max - 1))))
  return orden.filter((_, i) => idx.has(i))
}

export const CONTRATO_DESCRIPCION_CLIP = '{"resumen": "…", "descripcion": [{"desde": 0, "hasta": 4.5, "texto": "…"}], "etiquetas": ["…"], "caras": [{"desde": 0, "hasta": 4.5, "zona": "arriba"}], "calidad": [{"desde": 2, "hasta": 3, "nota": "…"}]}  (tiempos en segundos del clip, con 2 decimales, dentro de 0 y la duración y en orden; «zona» = arriba | centro | abajo de la pantalla; caras y calidad vacíos si no aplica)'

/** el pedido al agente: el clip, lo medido, los cuadros con su segundo y el trabajo. El agente decide qué se ve y cómo se llama */
export function tareaDeLaDescripcion(o: {
  nombre: string; duracion_s: number; tiene_audio: boolean; cuadros: CuadroDelClip[]; cortes?: number[]; contrato?: string; errorDeFormato?: string
}): { task: string; images: string[] } {
  // nunca más de las que caben en un pedido: repartidas parejo por el clip (no se pierde el final)
  const cuadros = repartirParejo([...o.cuadros].sort((a, b) => a.segundo - b.segundo), MAX_IMAGENES)
  const lineas = cuadros.map((c, i) => `- imagen ${i + 1}: segundo ${c.segundo}`)
  const cortes = (o.cortes ?? []).filter((c) => c > 0 && c < o.duracion_s).map(redondo)
  const task = [
    `## El clip\n«${o.nombre}»: material REAL grabado por el dueño del negocio (no generado). Dura ${redondo(o.duracion_s)} s (medido) y ${o.tiene_audio ? 'tiene pista de audio' : 'NO tiene pista de audio'}.`,
    `## Lo que midió el código\nCambios de escena en los segundos: ${cortes.length ? cortes.join(', ') : 'ninguno (toma continua)'}. Es un DATO para ubicar los tramos, no un veredicto.`,
    `## Las imágenes que te muestro (en orden)\n${lineas.join('\n') || '- (ninguna)'}`,
    '## Tu trabajo\nUn montajista va a armar un reel con este material sin verlo: solo leerá lo que tú escribas. Describe lo que DE VERDAD se ve, tramo por tramo, con los segundos del clip, para que pueda elegir la toma justa (qué hay en cuadro, la acción, el lugar, quién aparece, el encuadre y el movimiento de cámara si importa). No supongas lo que no se ve entre dos cuadros: si un tramo no lo viste bien, dilo. Escribe en «etiquetas» las palabras con que alguien buscaría este clip (las eliges tú). En «caras» marca dónde quedan las caras en la pantalla vertical, para que los subtítulos no las tapen. En «calidad» anota lo que haría descartar o recortar un tramo (movido, desenfocado, quemado, un dedo en el lente…): es un dato, no un juicio del clip entero. Si el clip no tiene nada de eso, deja esas listas vacías y no inventes defectos.',
    ...(o.errorDeFormato ? [`## Corrige\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato ?? CONTRATO_DESCRIPCION_CLIP}`,
  ].join('\n\n')
  return { task, images: cuadros.map((c) => c.url) }
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown): number | null => (v === null || v === '' || v === undefined || !Number.isFinite(Number(v)) ? null : redondo(Number(v)))
const filas = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [])

/** lo que el agente devolvió → la forma de la sala; nada se inventa: lo que falta o no se entiende queda fuera (y la verificación lo nota) */
export function leerDescripcion(v: Record<string, unknown>): DescripcionLeida {
  const descripcion = filas(v.descripcion).map((x) => ({ desde: num(x.desde), hasta: num(x.hasta), texto: txt(x.texto) }))
    .filter((x): x is Tramo => x.desde !== null && x.hasta !== null && !!x.texto)
  const caras = filas(v.caras).map((x) => ({ desde: num(x.desde), hasta: num(x.hasta), zona: txt(x.zona).toLowerCase() }))
    .filter((x): x is TramoDeCara => x.desde !== null && x.hasta !== null && (ZONAS_DE_CARA as readonly string[]).includes(x.zona))
  const calidad = filas(v.calidad).map((x) => ({ desde: num(x.desde), hasta: num(x.hasta), nota: txt(x.nota) }))
    .filter((x): x is TramoDeCalidad => x.desde !== null && x.hasta !== null && !!x.nota)
  const etiquetas = Array.from(new Set((Array.isArray(v.etiquetas) ? v.etiquetas : []).map(txt).filter(Boolean)))
  return { resumen: txt(v.resumen), descripcion, etiquetas, caras, calidad }
}

/**
 * la verificación EXACTA (no juzga lo que se ve): hay resumen y al menos un tramo; cada tramo cae dentro del clip con desde < hasta;
 * la descripción va en orden y sin pisarse; las caras traen una zona válida; nada se perdió al leer.
 * Devuelve los motivos (vacío = pasa). Con motivos, el pedido vuelve UNA vez al agente con `errorDeFormato`.
 */
export function verificarDescripcion(crudo: Record<string, unknown>, leida: DescripcionLeida, duracion_s: number): string[] {
  const motivos: string[] = []
  const tope = duracion_s + HOLGURA_S
  if (!leida.resumen) motivos.push('falta «resumen»: una línea que diga qué es el clip')
  if (!leida.descripcion.length) motivos.push('falta «descripcion»: al menos un tramo con desde, hasta y texto')
  const fuera = (nombre: string, ts: Array<{ desde: number; hasta: number }>) => ts.forEach((t, i) => {
    if (t.desde < 0 || t.hasta > tope) motivos.push(`${nombre} ${i + 1} (${t.desde}–${t.hasta} s) se sale del clip: va de 0 a ${redondo(duracion_s)} s`)
    else if (t.hasta <= t.desde) motivos.push(`${nombre} ${i + 1} (${t.desde}–${t.hasta} s): «hasta» tiene que ser mayor que «desde»`)
  })
  fuera('el tramo', leida.descripcion)
  fuera('la cara', leida.caras)
  fuera('la nota de calidad', leida.calidad)
  for (let i = 1; i < leida.descripcion.length; i++) {
    const a = leida.descripcion[i - 1], b = leida.descripcion[i]
    if (b.desde < a.desde) motivos.push(`los tramos van en orden: el ${i + 1} (desde ${b.desde} s) empieza antes que el ${i} (desde ${a.desde} s)`)
    else if (b.desde < a.hasta - HOLGURA_S) motivos.push(`los tramos ${i} y ${i + 1} se pisan (${a.hasta} s > ${b.desde} s): cada segundo va en un solo tramo`)
  }
  const perdidos = (campo: string, leidos: number) => { const n = filas(crudo[campo]).length; if (n > leidos) motivos.push(`en «${campo}» ${n - leidos} de ${n} no se pudieron leer (faltan segundos o texto${campo === 'caras' ? ', o la zona no es arriba, centro o abajo' : ''})`) }
  perdidos('descripcion', leida.descripcion.length)
  perdidos('caras', leida.caras.length)
  perdidos('calidad', leida.calidad.length)
  return motivos
}

/** el texto de la vuelta al agente: los motivos, tal cual (nada se arregla por código) */
export const errorDeLaVerificacion = (motivos: string[]): string =>
  `Tu respuesta anterior no pasó la verificación exacta. Corrige solo esto y devuelve el JSON entero:\n${motivos.map((m) => `- ${m}`).join('\n')}`

/** lo que se entrega: lo que escribió el agente + lo medido por el código. Los avisos dicen lo que el agente no pudo ver */
export function armarDescripcion(o: {
  video_id: string; huella_del_original: string; agente?: string; oficina?: string; duracion_s: number; tiene_audio: boolean; cuadros_vistos: number[]
  leida: DescripcionLeida; motivos_sin_resolver?: string[]; recortados?: number
}): DescripcionV1 {
  const avisos = [
    ...(o.recortados ? [`el clip dio más momentos de los que caben en un pedido: se miraron ${o.cuadros_vistos.length}, repartidos parejo (${o.recortados} quedaron sin ver)`] : []),
    ...(o.motivos_sin_resolver ?? []).map((m) => `sin resolver tras la vuelta: ${m}`),
  ]
  return {
    version: VERSION_DESCRIPCION,
    video_id: o.video_id,
    huella_del_original: o.huella_del_original.toLowerCase(),
    sacado_por: { oficina: o.oficina ?? 'estudio', agente: o.agente ?? AGENTE_QUE_DESCRIBE_EL_CLIP },
    duracion_s: redondo(o.duracion_s),
    tiene_audio: o.tiene_audio,
    ...o.leida,
    cuadros_vistos: o.cuadros_vistos.map(redondo),
    avisos,
  }
}

/** el cuerpo para `POST /api/brain/alimentar/derivado-de-clip` (Fase B de Cerebro): la descripción ENTERA como texto. Con dry_run=false la corrida se firma */
export function cuerpoDelDerivado(o: { client_id: string; descripcion: DescripcionV1; dry_run: boolean; workflow_id?: string; workflow_execution_id?: string }): Record<string, unknown> {
  return {
    client_id: o.client_id,
    video_id: o.descripcion.video_id,
    tipo_derivado: 'descripcion',
    texto: JSON.stringify(o.descripcion),
    huella_del_original: o.descripcion.huella_del_original,
    sacado_por: o.descripcion.sacado_por,
    dry_run: o.dry_run,
    ...(o.workflow_id ? { workflow_id: o.workflow_id } : {}),
    ...(o.workflow_execution_id ? { workflow_execution_id: o.workflow_execution_id } : {}),
  }
}

// ───────────────────────── el costo, medido en seco (contar no gasta)

/**
 * los tokens de una imagen según la regla publicada de Anthropic: si el lado largo pasa de 1568 px o el área de ~1,15 MP se achica,
 * y cuesta (ancho × alto) / 750 tokens. Es la cuenta para el «¿le doy?», no la factura.
 */
export function tokensDeUnaImagen(ancho: number, alto: number): number {
  if (!(ancho > 0 && alto > 0)) return 0
  let w = ancho, h = alto
  const largo = Math.max(w, h)
  if (largo > 1568) { const k = 1568 / largo; w *= k; h *= k }
  const area = w * h
  if (area > 1_150_000) { const k = Math.sqrt(1_150_000 / area); w *= k; h *= k }
  return Math.ceil((Math.round(w) * Math.round(h)) / 750)
}

/** el costo de un pedido: entrada (texto + imágenes) y salida, con los precios por millón del modelo */
export function costoDelPedido(o: { tokens_texto: number; imagenes: Array<{ ancho: number; alto: number }>; tokens_salida: number; precio_entrada_millon: number; precio_salida_millon: number }): { tokens_entrada: number; tokens_salida: number; usd: number } {
  const tokens_entrada = Math.ceil(o.tokens_texto) + o.imagenes.reduce((s, i) => s + tokensDeUnaImagen(i.ancho, i.alto), 0)
  const usd = (tokens_entrada * o.precio_entrada_millon + o.tokens_salida * o.precio_salida_millon) / 1_000_000
  return { tokens_entrada, tokens_salida: o.tokens_salida, usd: Math.round(usd * 10000) / 10000 }
}
