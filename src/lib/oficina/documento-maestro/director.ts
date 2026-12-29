/**
 * EL DOCUMENTO MAESTRO · el turno del director creativo (SPRINT 5 · noche del 16-dic). Puro: arma la tarea y lee la respuesta; NO llama al agente.
 * El director escribe SOLO sus secciones: 2 tratamiento, 4 referencias fijas y 8 lista de planos, más los faltantes que van dentro de 1 · Inventario
 * (23-dic, orden de Emilio: sin sección de Riesgos). Lo demás lo escriben la mesa, el código y la posproducción.
 * v2 (21-dic · SPRINT IMPLEMENTAR): en DOS turnos, por el orden acordado con Emilio («guion → storyboard → voz y música → animatic», paso 3, punto 7; y la
 * estructura: «8. Lista de planos (tiempos del animatic)»): el turno `vision` escribe la 2 y la 4 (antes del storyboard); el turno `planos` escribe la 8 y los
 * faltantes DESPUÉS del animatic, con sus tiempos a la vista.
 *
 * APAGADO: nada de la oficina llama a esto mientras la plantilla no diga `limites.documento_maestro: true`. La llamada real al agente (vía el flujo, nunca directa)
 * la cablea la sala cuando Emilio lo encienda; hasta entonces solo corre en pruebas con respuestas simuladas (US$ 0).
 * Agnóstico: no nombra rubros ni clientes. Lo que falta del cliente va a los faltantes del inventario, con a quién se pide: el director NO inventa datos del negocio.
 */
import {
  CODIGOS_DE_HERRAMIENTA,
  ORIGENES_DEL_INSUMO,
  ORIGENES_DEL_FALTANTE,
  caminoDeLaPieza,
  produccionDeLaPieza,
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  TIPOS_DE_CASTING,
  type ClaveDeSeccion,
  type DocumentoMaestro,
  type Faltante,
  type ListaDePlanos,
  type ReferenciasFijadas,
  type Tratamiento,
} from './contrato'
import { validarDocumento, type ResultadoDeLaValidacion } from './validar'

/** los dos turnos del director y las secciones que escribe en cada uno (en `planos`, además, los faltantes dentro de 1 · Inventario) */
export const TURNOS_DEL_DIRECTOR = {
  vision: ['tratamiento', 'referencias'],
  planos: ['lista_de_planos'],
} as const satisfies Record<string, readonly ClaveDeSeccion[]>
export type TurnoDelDirector = keyof typeof TURNOS_DEL_DIRECTOR

/** qué turno le toca: la visión mientras falte el tratamiento o las referencias; después, los planos */
export const turnoQueToca = (doc: DocumentoMaestro): TurnoDelDirector => (doc.secciones.tratamiento && doc.secciones.referencias ? 'planos' : 'vision')

/** una herramienta como la ve el director: el catálogo vivo es de CC2; aquí basta lo mínimo para elegir */
export interface HerramientaParaElDirector {
  codigo: string
  nombre: string
  se_puede_pedir_hoy: boolean
  /** p. ej. «0,118 por segundo» */
  costo?: string
  reemplazo?: string
}

export interface EntradaDelDirector {
  documento: DocumentoMaestro
  herramientas: HerramientaParaElDirector[]
  /** lo que el director tiene para leer, ya en texto: material del dueño, `cerebro`, manual, tendencias, bibliotecas. Cada uno con su nombre de fuente. */
  fuentes: Array<{ nombre: string; texto: string }>
}

const SEPARADOR = '\n\n'

const REGLA_DE_LAS_FUENTES = `- De dónde sale cada cosa, en este orden: material del dueño → cerebro → manual → tendencias. Las bibliotecas del sistema (efectos sonoros y voces) son «biblioteca». Si no hay fuente, el origen es «creado» y dices quién lo crea, cómo y cuánto cuesta. Orígenes válidos: ${ORIGENES_DEL_INSUMO.join(', ')}.`
const REGLA_DE_NO_INVENTAR = '- No inventes datos del negocio (qué vende, precios, horarios, nombres). Si falta algo, va en «faltantes» (dentro del inventario, en el turno de los planos): qué falta, con origen «falta_dato» o «falta_material», y a quién se pide.'

/**
 * La tarea del director, en texto, para el turno que le toca (por omisión, `turnoQueToca`).
 * `vision` = 2 tratamiento + 4 referencias fijas · `planos` = 8 lista de planos + los faltantes (dentro de 1), con los tiempos del animatic.
 */
export function tareaDelDirector(e: EntradaDelDirector, turno: TurnoDelDirector = turnoQueToca(e.documento)): string {
  const s = e.documento.secciones
  const ficha = s.ficha
  const guion = s.guion
  const lineasHerr = e.herramientas
    .filter((h) => CODIGOS_DE_HERRAMIENTA.includes(h.codigo))
    .map((h) => `- ${h.codigo} · ${h.nombre}${h.costo ? ` · ${h.costo}` : ''}${h.se_puede_pedir_hoy ? '' : ` · HOY NO SE PUEDE PEDIR${h.reemplazo ? ` (reemplazo: ${h.reemplazo})` : ''}`}`)
  const inventario = s.inventario?.materiales ?? []
  const animatic = s.animatic
  const comun = [
    ficha
      ? `La ficha del encargo: pieza «${ficha.tipo_de_pieza}»${ficha.grabada_o_generada ? ` (${ficha.grabada_o_generada})` : ''} para ${ficha.red}, formato ${ficha.formato}${ficha.duracion_s ? `, ${ficha.duracion_s} s` : ''}, idioma ${ficha.idioma}, tope US$ ${ficha.tope_usd.toFixed(2)}.`
      : '',
    inventario.length
      ? `El inventario del material del cliente (sección 1; lo que no está aquí NO existe y no se inventa):\n${inventario.map((m) => `- ${m.id} · ${m.tipo} · ${m.descripcion}${m.transcripcion ? ` · dice: «${m.transcripcion}»` : ''}`).join('\n')}`
      : 'El cliente no tiene material en el inventario (sección 1): no inventes fotos ni clips suyos.',
    guion?.planos?.length
      ? `El guion de la mesa (una fila de la lista de planos por cada plano):\n${guion.planos.map((p) => `- plano ${p.numero} · ${p.duracion_s} s · ${p.que_pasa}${p.se_dice ? ` · dice: «${p.se_dice}»` : ''}`).join('\n')}`
      : '',
    // una fuente que traiga «</documento>» no puede cerrar su bloque antes de tiempo
    ...e.fuentes.map((f) => `<documento fuente="${f.nombre.replace(/"/g, "'")}">\n${f.texto.replace(/<\/documento>/gi, '< /documento>')}\n</documento>`),
  ]

  if (turno === 'vision')
    return [
      'Eres el director creativo. En este turno escribe SOLO la visión de la pieza: la sección 2 (tratamiento) y la 4 (referencias fijas). La lista de planos y los faltantes los escribes en otro turno, después del animatic. No escribas las demás.',
      ...comun,
      `Las herramientas (si un elemento se crea, di con qué CÓDIGO):\n${lineasHerr.join('\n')}`,
      [
        'Reglas:',
        REGLA_DE_LAS_FUENTES,
        REGLA_DE_NO_INVENTAR,
        '- Cada personaje, producto o lugar que aparece en más de un plano va en la sección 4 con un id. Si sale distinto entre planos se corrige su referencia, no el plano.',
        '- Lo real sale de su foto: si hay foto o toma del dueño de un producto o lugar real, se usa eso.',
        `- En el tratamiento di el casting (quién aparece y si es ${TIPOS_DE_CASTING.join(', ')}; si sale en cuadro, el id de su referencia de la sección 4; un actor real es una persona real con fotos del dueño), el vestuario y la dirección de arte (locación, utilería, ambientación).`,
      ].join('\n'),
      [
        'Responde SOLO con un objeto JSON, sin texto alrededor, con estas dos claves:',
        '{"tratamiento": {"objetivo","publico","idea","tono","estilo_visual","sonido","referencias":[...],"fuentes":[{"que","origen","detalle"?,"quien_crea"?:{"quien","como","costo_usd"?}}],"casting":[{"papel","tipo","referencia"?,"detalle"?}],"vestuario","direccion_de_arte":{"locacion","utileria","ambientacion"}},',
        ' "referencias": {"elementos":[{"id","tipo":"personaje|producto|lugar","nombre","origen","detalle"?,"herramienta"?,"quien_crea"?}]}}',
      ].join('\n'),
    ]
      .filter(Boolean)
      .join(SEPARADOR)

  return [
    'Eres el director creativo. En este turno escribe SOLO la sección 8 (lista de planos) y los faltantes, que van dentro de la sección 1 (inventario): qué falta y a quién se pide. El tratamiento y las referencias ya están escritos: respétalos. No escribas las demás.',
    ...comun,
    s.tratamiento ? `Tu tratamiento (sección 2): idea «${s.tratamiento.idea}» · tono ${s.tratamiento.tono} · estilo ${s.tratamiento.estilo_visual}.` : '',
    s.referencias?.elementos?.length ? `Tus referencias fijas (sección 4), por id:\n${s.referencias.elementos.map((x) => `- ${x.id} · ${x.tipo} · ${x.nombre}`).join('\n')}` : '',
    animatic?.duraciones?.length
      ? `Los tiempos del animatic (sección 7, el corte bloqueado): la duración de cada plano es ESTA, no la cambies:\n${animatic.duraciones.map((d) => `- plano ${d.plano} · ${d.duracion_s} s`).join('\n')}`
      : 'Todavía no hay animatic: usa las duraciones del guion.',
    `Cómo se produce esta pieza (sección 9, pieza ${caminoDeLaPieza(s.ficha)}): ${produccionDeLaPieza(s.ficha)}.`,
    `Las herramientas (usa el CÓDIGO en cada fila):\n${lineasHerr.join('\n')}`,
    [
      'Reglas:',
      REGLA_DE_LAS_FUENTES,
      REGLA_DE_NO_INVENTAR,
      '- En cada fila, «referencias» son los ids de la sección 4 que usa ese plano (las referencias que usa este plano).',
      '- Si eliges una herramienta que HOY NO SE PUEDE PEDIR, la fila lleva «reemplazo» con el CÓDIGO de una herramienta que sí se pueda pedir (y, si quieres, «reemplazo_detalle» en palabras). El costo de la fila es el de su reemplazo.',
      '- El costo NO va en la fila: lo calcula el código con los precios de las herramientas. Si la lista no cabe en el tope, recorta o cambia de herramienta antes de entregar.',
      '- Efecto sonoro y voz se eligen de las bibliotecas del sistema, por nombre.',
      `- Orígenes de faltante válidos: ${ORIGENES_DEL_FALTANTE.join(', ')}.`,
    ].join('\n'),
    [
      'Responde SOLO con un objeto JSON, sin texto alrededor, con estas dos claves:',
      '{"lista_de_planos": {"filas":[{"plano","encuadre","movimiento","accion","duracion_s","cantidad"?,"dialogo_o_sonido","herramienta","insumos":[...],"referencias":[ids],"quien_ejecuta","entrega","sigue_a","si_falla","efecto_sonoro"?,"voz"?,"reemplazo"?:"código","reemplazo_detalle"?}]},',
      ' "faltantes": [{"que","origen","a_quien_se_pide","plano"?,"reemplazo"?}]}',
    ].join('\n'),
  ]
    .filter(Boolean)
    .join(SEPARADOR)
}

/** saca el primer objeto JSON completo del texto (tolera ```json …``` o texto alrededor); null si no hay */
export function objetoDelTexto(crudo: string): Record<string, unknown> | null {
  // las comillas de código (```json) quedan fuera de las llaves y el escáner las salta solo: no se borran, para no tocar un ``` que venga DENTRO de un texto
  const t = crudo
  for (let i = t.indexOf('{'); i !== -1; i = t.indexOf('{', i + 1)) {
    let nivel = 0
    let enCadena = false
    let escape = false
    for (let j = i; j < t.length; j++) {
      const c = t[j]
      if (enCadena) {
        if (escape) escape = false
        else if (c === '\\') escape = true
        else if (c === '"') enCadena = false
        continue
      }
      if (c === '"') enCadena = true
      else if (c === '{') nivel++
      else if (c === '}' && --nivel === 0) {
        try {
          const v = JSON.parse(t.slice(i, j + 1))
          if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>
        } catch {
          /* sigue buscando */
        }
        break
      }
    }
  }
  return null
}

export interface LecturaDelDirector {
  documento: DocumentoMaestro
  validacion: ResultadoDeLaValidacion
}

/**
 * Integra la respuesta del director al documento: SOLO lo de su turno; lo que mande de más se ignora (no pisa la ficha, el guion,
 * el animatic ni las secciones del otro turno). En el turno `planos`, sus faltantes entran a `inventario.faltantes` (los materiales del inventario,
 * que llena el código, no se tocan). Devuelve el documento nuevo (el original no cambia) y su validación, exigiendo las secciones del turno
 * (en el turno `planos`, las tres del director: así se muestra a Emilio).
 */
export function leerRespuestaDelDirector(
  doc: DocumentoMaestro,
  crudo: string,
  sinCamino: readonly string[] = SIN_CAMINO_SEGUN_EL_LISTADO_1,
  turno: TurnoDelDirector = turnoQueToca(doc),
): LecturaDelDirector {
  const o = objetoDelTexto(crudo)
  if (!o) return { documento: doc, validacion: { ok: false, problemas: ['la respuesta del director no trae un objeto JSON'], avisos: [] } }
  const faltantes = o.faltantes as Faltante[] | undefined
  const nuevas =
    turno === 'vision'
      ? { tratamiento: o.tratamiento as Tratamiento | undefined, referencias: o.referencias as ReferenciasFijadas | undefined }
      : {
          lista_de_planos: o.lista_de_planos as ListaDePlanos | undefined,
          ...(faltantes !== undefined ? { inventario: { ...(doc.secciones.inventario ?? { materiales: [] }), faltantes } } : {}),
        }
  const documento: DocumentoMaestro = { ...doc, secciones: { ...doc.secciones, ...nuevas } }
  const validacion = validarDocumento(documento, { sinCamino, exigirLasDelDirector: turno === 'planos' })
  if (turno === 'vision') for (const k of TURNOS_DEL_DIRECTOR.vision) if (!documento.secciones[k]) validacion.problemas.push(`falta la sección «${k}» (la escribe el director)`)
  return { documento, validacion: { ...validacion, ok: validacion.problemas.length === 0 } }
}
