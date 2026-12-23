/**
 * EL DOCUMENTO MAESTRO · sección 10 · POSPRODUCCIÓN (SPRINT 5 · noche del 16-dic · CC5 · US$ 0 · apagado).
 *
 * Decide QUÉ pasos de posproducción lleva la pieza y EN QUÉ ORDEN, a partir de lo que el director ya escribió en el documento
 * (la lista de planos y el guion). No juzga el tratamiento: el tratamiento es prosa y juzgarla es de un agente; aquí solo se lee lo que es dato exacto:
 *  · una fila con `voz` o con herramienta de voz (C3–C6) → voz en off;
 *  · una fila con `efecto_sonoro` o con herramienta C1 → efectos de sonido; con herramienta C2 → música;
 *  · una fila con herramienta B3 → efectos visuales; voz o algo dicho en el guion → subtítulos;
 *  · unir (B1), composición (B2, salvo que la plantilla la apague) y la mirada (B8) van siempre.
 *
 * El ORDEN sale de lo que cada paso necesita del anterior (así trabaja hoy la oficina):
 *   voz → efectos de sonido → música → UNIR (la mezcla de voz, efectos y música se le pide al unidor · `video/mezcla.ts`)
 *   → composición → efectos visuales → subtítulos (los tres en el mismo render; los subtítulos transcriben la voz del video unido · `video/motor-composicion.ts`)
 *   → la mirada (mira el video terminado contra el guion).
 *
 * Herramienta sin camino (decisión de Lenovo n.º 3): el paso NO se quita ni bloquea la pieza: queda marcado con su reemplazo y como aviso para quien aprueba.
 * Puro: sin red, sin base, sin modelo. Nada de la oficina lo llama: queda APAGADO detrás de `documentoMaestroEncendido`.
 */
import { SIN_CAMINO_SEGUN_EL_LISTADO_1, type DocumentoMaestro, type FilaDePlano, type Posproduccion, type Riesgo } from './contrato'

export const CLAVES_DE_POSPRODUCCION = ['voz', 'efectos_sonoros', 'musica', 'unir', 'composicion', 'efectos_visuales', 'subtitulos', 'mirada'] as const
export type ClaveDePosproduccion = (typeof CLAVES_DE_POSPRODUCCION)[number]

/** los pasos en su ORDEN fijo · `codigos` = las herramientas del Listado 1 que hacen el paso · `reemplazo` = qué pasa si su herramienta no tiene camino */
export const PASOS_DE_POSPRODUCCION: ReadonlyArray<{ clave: ClaveDePosproduccion; titulo: string; codigos: readonly string[]; necesita: string; reemplazo: string }> = [
  { clave: 'voz', titulo: 'Voz en off', codigos: ['C3', 'C4', 'C5', 'C6'], necesita: 'el texto dicho de cada plano y la voz elegida', reemplazo: 'la pieza sale sin voz en off; lo dicho va como texto en pantalla' },
  { clave: 'efectos_sonoros', titulo: 'Efectos de sonido', codigos: ['C1'], necesita: 'el efecto elegido por plano de la biblioteca de efectos sonoros', reemplazo: 'la pieza sale sin esos efectos (conserva el sonido del clip)' },
  { clave: 'musica', titulo: 'Música', codigos: ['C2'], necesita: 'la pista elegida', reemplazo: 'la pieza conserva el audio del clip, sin música propia' },
  { clave: 'unir', titulo: 'Unir los planos (con la mezcla de voz, efectos y música)', codigos: ['B1'], necesita: 'los planos hechos en producción, en el orden del guion', reemplazo: 'sin unir no hay pieza: se para y se avisa' },
  { clave: 'composicion', titulo: 'Composición (textos de cada plano y cierre con la marca)', codigos: ['B2'], necesita: 'el video unido y los textos del guion', reemplazo: 'se entrega el video unido sin textos encima' },
  { clave: 'efectos_visuales', titulo: 'Efectos visuales por plano', codigos: ['B3'], necesita: 'el efecto elegido por plano', reemplazo: 'los planos salen sin ese efecto' },
  { clave: 'subtitulos', titulo: 'Subtítulos palabra por palabra', codigos: ['B4'], necesita: 'la voz del video unido', reemplazo: 'la pieza sale sin subtítulos' },
  { clave: 'mirada', titulo: 'La mirada del video contra el guion', codigos: ['B8'], necesita: 'el video terminado y el guion', reemplazo: 'la pieza sale sin la mirada automática y con un aviso para quien aprueba' },
]

export interface PasoDePosproduccion {
  clave: ClaveDePosproduccion
  titulo: string
  /** la herramienta que hace el paso: la que nombró el director en una fila, o la del paso si es una sola · null si no se puede saber sin adivinar */
  herramienta: string | null
  /** las filas (planos) que lo piden · vacío en los pasos que van siempre */
  planos: number[]
  necesita: string
  sin_camino: boolean
  /** por qué entra (dato exacto del documento) */
  por_que: string
}

export interface OpcionesDePosproduccion {
  /** la composición de la plantilla (`limites.video.componer`); por omisión true, como la oficina de hoy */
  componer?: boolean
  /** el catálogo vivo de CC2: los códigos que HOY no se pueden pedir; por omisión, la foto del Listado 1 */
  sin_camino?: readonly string[]
}

export interface PosproduccionDelDocumento {
  /** lo que va en la sección 10 del contrato: las claves, en orden */
  seccion: Posproduccion
  detalle: PasoDePosproduccion[]
  /** los avisos para quien aprueba (23-dic: ya no hay sección de Riesgos) */
  riesgos: Riesgo[]
}

const conTexto = (x: unknown): boolean => typeof x === 'string' && x.trim().length > 0

export function posproduccionDelDocumento(doc: DocumentoMaestro, opciones: OpcionesDePosproduccion = {}): PosproduccionDelDocumento {
  const filas: FilaDePlano[] = doc.secciones.lista_de_planos?.filas ?? []
  const sinCamino = new Set(opciones.sin_camino ?? SIN_CAMINO_SEGUN_EL_LISTADO_1)
  const usa = (codigos: readonly string[]) => filas.filter((f) => codigos.includes(f.herramienta))
  const numeros = (fs: FilaDePlano[]) => [...new Set(fs.map((f) => f.plano))].sort((a, b) => a - b)

  const def = (clave: ClaveDePosproduccion) => PASOS_DE_POSPRODUCCION.find((p) => p.clave === clave)!
  /** la herramienta del paso: una sola nombrada por el director, o la única del paso; si hay varias o ninguna nombrada en un paso de varias, null */
  const herramientaDe = (clave: ClaveDePosproduccion, nombradas: FilaDePlano[]): string | null => {
    const unicas = [...new Set(nombradas.map((f) => f.herramienta))]
    if (unicas.length === 1) return unicas[0]
    if (unicas.length === 0 && def(clave).codigos.length === 1) return def(clave).codigos[0]
    return null
  }

  const pedidos = new Map<ClaveDePosproduccion, { filas: FilaDePlano[]; nombradas: FilaDePlano[]; por_que: string }>()
  const pide = (clave: ClaveDePosproduccion, fs: FilaDePlano[], nombradas: FilaDePlano[], por_que: string) => pedidos.set(clave, { filas: fs, nombradas, por_que })

  const conVoz = filas.filter((f) => conTexto(f.voz) || def('voz').codigos.includes(f.herramienta))
  if (conVoz.length) pide('voz', conVoz, usa(def('voz').codigos), 'una fila de la lista de planos pide voz')
  const conEfecto = filas.filter((f) => conTexto(f.efecto_sonoro) || f.herramienta === 'C1')
  if (conEfecto.length) pide('efectos_sonoros', conEfecto, usa(['C1']), 'una fila de la lista de planos pide un efecto de sonido')
  const conMusica = usa(['C2'])
  if (conMusica.length) pide('musica', conMusica, conMusica, 'una fila de la lista de planos pide música')
  pide('unir', [], [], 'va siempre: une los planos y mezcla el sonido')
  if (opciones.componer !== false) pide('composicion', [], [], 'va siempre que la plantilla compone')
  const conEfectoVisual = usa(['B3'])
  if (conEfectoVisual.length) pide('efectos_visuales', conEfectoVisual, conEfectoVisual, 'una fila de la lista de planos pide un efecto visual')
  const dichos = (doc.secciones.guion?.planos ?? []).filter((p) => conTexto(p.se_dice))
  if (conVoz.length || dichos.length) {
    const desdeElGuion = new Set(dichos.map((p) => p.numero))
    pide('subtitulos', [...conVoz, ...filas.filter((f) => desdeElGuion.has(f.plano))], usa(['B4']), conVoz.length ? 'la pieza lleva voz' : 'el guion dice algo en un plano')
  }
  pide('mirada', [], [], 'va siempre: mira el video terminado contra el guion')

  const detalle: PasoDePosproduccion[] = []
  const riesgos: Riesgo[] = []
  for (const p of PASOS_DE_POSPRODUCCION) {
    const pedido = pedidos.get(p.clave)
    if (!pedido) continue
    const herramienta = herramientaDe(p.clave, pedido.nombradas)
    // sin camino: la herramienta nombrada no se puede pedir; si no se sabe cuál, el paso no tiene camino cuando NINGUNA de las suyas lo tiene
    const sin_camino = herramienta ? sinCamino.has(herramienta) : p.codigos.every((c) => sinCamino.has(c))
    const planos = numeros(pedido.filas)
    detalle.push({ clave: p.clave, titulo: p.titulo, herramienta, planos, necesita: p.necesita, sin_camino, por_que: pedido.por_que })
    if (sin_camino) riesgos.push({ que: `${p.titulo}: la herramienta${herramienta ? ` ${herramienta}` : ''} hoy no se puede pedir`, origen: 'herramienta_sin_camino', ...(planos.length ? { plano: planos[0] } : {}), reemplazo: p.reemplazo })
  }
  return { seccion: { pasos: detalle.map((d) => d.clave) }, detalle, riesgos }
}
