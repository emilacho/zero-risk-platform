/**
 * EL DOCUMENTO MAESTRO · el turno del director creativo (SPRINT 5 · noche del 16-dic). Puro: arma la tarea y lee la respuesta; NO llama al agente.
 * El director escribe SOLO sus secciones: 1 tratamiento, 3 referencias fijadas, 5 lista de planos y 10 riesgos. Lo demás lo escriben la mesa, el código y la posproducción.
 *
 * APAGADO: nada de la oficina llama a esto mientras la plantilla no diga `limites.documento_maestro: true`. La llamada real al agente (vía el flujo, nunca directa)
 * la cablea la sala cuando Emilio lo encienda; hasta entonces solo corre en pruebas con respuestas simuladas (US$ 0).
 * Agnóstico: no nombra rubros ni clientes. Lo que falta del cliente va a Riesgos: el director NO inventa datos del negocio.
 */
import {
  CODIGOS_DE_HERRAMIENTA,
  ORIGENES_DEL_INSUMO,
  ORIGENES_DEL_RIESGO,
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  TIPOS_DE_CASTING,
  type DocumentoMaestro,
  type ListaDePlanos,
  type ReferenciasFijadas,
  type Riesgos,
  type Tratamiento,
} from './contrato'
import { validarDocumento, type ResultadoDeLaValidacion } from './validar'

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

/** la tarea del director, en texto. Sigue el orden de las productoras: visión → referencias → planos → riesgos. */
export function tareaDelDirector(e: EntradaDelDirector): string {
  const ficha = e.documento.secciones.ficha
  const guion = e.documento.secciones.guion
  const lineasHerr = e.herramientas
    .filter((h) => CODIGOS_DE_HERRAMIENTA.includes(h.codigo))
    .map((h) => `- ${h.codigo} · ${h.nombre}${h.costo ? ` · ${h.costo}` : ''}${h.se_puede_pedir_hoy ? '' : ` · HOY NO SE PUEDE PEDIR${h.reemplazo ? ` (reemplazo: ${h.reemplazo})` : ''}`}`)
  const bloques = [
    'Eres el director creativo. Escribe TUS secciones del documento maestro de esta pieza, en este orden: 1 tratamiento, 3 referencias fijadas, 5 lista de planos y 10 riesgos. No escribas las demás.',
    ficha
      ? `La ficha del encargo: pieza «${ficha.tipo_de_pieza}» para ${ficha.red}, formato ${ficha.formato}${ficha.duracion_s ? `, ${ficha.duracion_s} s` : ''}, idioma ${ficha.idioma}, tope US$ ${ficha.tope_usd.toFixed(2)}.`
      : '',
    guion?.planos?.length
      ? `El guion de la mesa (una fila de la lista de planos por cada plano):\n${guion.planos.map((p) => `- plano ${p.numero} · ${p.duracion_s} s · ${p.que_pasa}${p.se_dice ? ` · dice: «${p.se_dice}»` : ''}`).join('\n')}`
      : '',
    `Las herramientas (usa el CÓDIGO en cada fila):\n${lineasHerr.join('\n')}`,
    // una fuente que traiga «</documento>» no puede cerrar su bloque antes de tiempo
    ...e.fuentes.map((f) => `<documento fuente="${f.nombre.replace(/"/g, "'")}">\n${f.texto.replace(/<\/documento>/gi, '< /documento>')}\n</documento>`),
    [
      'Reglas:',
      `- De dónde sale cada cosa, en este orden: material del dueño → cerebro → manual → tendencias. Las bibliotecas del sistema (efectos sonoros y voces) son «biblioteca». Si no hay fuente, el origen es «creado» y dices quién lo crea, cómo y cuánto cuesta. Orígenes válidos: ${ORIGENES_DEL_INSUMO.join(', ')}.`,
      '- No inventes datos del negocio (qué vende, precios, horarios, nombres). Si falta algo, escríbelo en riesgos con origen «falta_dato» o «falta_material».',
      '- Cada personaje, producto o lugar que aparece en más de un plano va en la sección 3 con un id; las filas que lo usan lo nombran en «referencias». Si sale distinto entre planos se corrige su referencia, no el plano.',
      '- Lo real sale de su foto: si hay foto o toma del dueño de un producto o lugar real, se usa eso.',
      '- Si eliges una herramienta que HOY NO SE PUEDE PEDIR, la fila lleva «reemplazo» con el CÓDIGO de una herramienta que sí se pueda pedir (y, si quieres, «reemplazo_detalle» en palabras), y la pones en riesgos con origen «herramienta_sin_camino» y el número del plano. El costo de la fila es el de su reemplazo.',
      '- La suma de «costo_usd_estimado» no puede pasar el tope. Si no cabe, recorta o cambia de herramienta antes de entregar.',
      '- Efecto sonoro y voz se eligen de las bibliotecas del sistema, por nombre.',
      `- En el tratamiento di el casting (quién aparece y si es ${TIPOS_DE_CASTING.join(', ')}; si sale en cuadro, el id de su referencia de la sección 3; un actor real es una persona real con fotos del dueño), el vestuario y la dirección de arte (locación, utilería, ambientación).`,
      '- En cada fila, «referencias» son los ids de la sección 3 que usa ese plano (las referencias que usa este plano).',
      `- Orígenes de riesgo válidos: ${ORIGENES_DEL_RIESGO.join(', ')}.`,
    ].join('\n'),
    [
      'Responde SOLO con un objeto JSON, sin texto alrededor, con estas cuatro claves:',
      '{"tratamiento": {"objetivo","publico","idea","tono","estilo_visual","sonido","referencias":[...],"fuentes":[{"que","origen","detalle"?,"quien_crea"?:{"quien","como","costo_usd"?}}],"casting":[{"papel","tipo","referencia"?,"detalle"?}],"vestuario","direccion_de_arte":{"locacion","utileria","ambientacion"}},',
      ' "referencias": {"elementos":[{"id","tipo":"personaje|producto|lugar","nombre","origen","detalle"?,"herramienta"?,"quien_crea"?}]},',
      ' "lista_de_planos": {"filas":[{"plano","encuadre","movimiento","accion","duracion_s","cantidad"?,"dialogo_o_sonido","herramienta","insumos":[...],"referencias":[ids],"quien_ejecuta","entrega","sigue_a","si_falla","costo_usd_estimado","efecto_sonoro"?,"voz"?,"reemplazo"?:"código","reemplazo_detalle"?}]},',
      ' "riesgos": {"items":[{"que","origen","plano"?,"reemplazo"?}]}}',
    ].join('\n'),
  ]
  return bloques.filter(Boolean).join(SEPARADOR)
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
 * Integra la respuesta del director al documento: SOLO sus cuatro secciones; lo que mande de más se ignora (no pisa la ficha, el guion ni el costo).
 * Devuelve el documento nuevo (el original no cambia) y su validación con las secciones del director exigidas.
 */
export function leerRespuestaDelDirector(doc: DocumentoMaestro, crudo: string, sinCamino: readonly string[] = SIN_CAMINO_SEGUN_EL_LISTADO_1): LecturaDelDirector {
  const o = objetoDelTexto(crudo)
  if (!o) return { documento: doc, validacion: { ok: false, problemas: ['la respuesta del director no trae un objeto JSON'], avisos: [] } }
  const documento: DocumentoMaestro = {
    version: doc.version,
    secciones: {
      ...doc.secciones,
      tratamiento: o.tratamiento as Tratamiento | undefined,
      referencias: o.referencias as ReferenciasFijadas | undefined,
      lista_de_planos: o.lista_de_planos as ListaDePlanos | undefined,
      riesgos: o.riesgos as Riesgos | undefined,
    },
  }
  return { documento, validacion: validarDocumento(documento, { sinCamino, exigirLasDelDirector: true }) }
}
