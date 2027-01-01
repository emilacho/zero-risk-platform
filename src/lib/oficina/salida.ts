/**
 * CONTRATO DE FORMATO · «ninguna regla se confía al modelo» (Emilio, 09-oct): el formato de la salida de un agente lo hace cumplir el CÓDIGO.
 *  1. se limpia el envoltorio (cercas ```json, prosa antes del primer `{` o después del último `}`);
 *  2. se IGNORA cualquier tamaño o parámetro que escriba el agente (lo pone la sala): el campo se descarta y se anota;
 *  3. se valida contra el esquema; si no cumple, UN reintento con el error literal; si vuelve a fallar: FALLA VISIBLE (nunca se rellena ni se adivina).
 * Pura: sin red ni modelo. Esquemas escritos a mano (sin dependencias).
 */
import type { Ficha } from './tipos'

export type Esq =
  | { t: 'str'; min?: number; max?: number }
  | { t: 'num'; min?: number; max?: number }
  | { t: 'bool' }
  | { t: 'enum'; v: Array<string | number | boolean> }
  | { t: 'arr'; de: Esq; min?: number; max?: number }
  | { t: 'obj'; props: Record<string, Esq>; req?: string[]; extra?: boolean; ignorar?: string[] }

const str = (min = 1, max = 4000): Esq => ({ t: 'str', min, max })
// 17-nov · GO creativos punto 5: la regla dice de dónde sale (`fuente` + `campo`); `marcada` NO está: la pone solo la sala (si el agente la manda, se ignora)
const regla: Esq = { t: 'obj', props: { id: str(1, 60), texto: str(1, 400), claves: { t: 'arr', de: str(1, 80), max: 12 }, cita: str(1, 600), fuente: str(1, 30), campo: str(1, 120) }, req: ['id', 'texto'] }
const necesito: Esq = { t: 'arr', max: 3, de: { t: 'obj', props: { que: str(1, 300), para_que: str(1, 300), bloquea: { t: 'bool' } }, req: ['que'] } }
/** Sprint 1 · Mejora 5 · lo que va ESCRITO sobre la imagen (lo dibuja la sala con la marca). Opcional y holgado: lo largo se avisa al componer, no se rechaza aquí */
const TEXTO_EN_IMAGEN: Esq = { t: 'obj', req: [], props: { etiqueta: str(0, 300), titular: str(0, 300), bajada: str(0, 300), boton: str(0, 300) } }
const IGNORAR_TAMANO = ['tamaño', 'tamano', 'size', 'aspect_ratio', 'relacion_de_aspecto', 'ar']
/** salas 2-3: la plataforma y el tamaño los pone la sala (una sola plataforma por encargo); y nadie le pregunta nada al cliente: `open_questions` se descarta y se anota */
const IGNORAR_LAMINAS = [...IGNORAR_TAMANO, 'platform', 'plataforma', 'platforms_requested', 'dimensiones', 'open_questions', 'preguntas']

/** roles de REFERENCIA (17-nov · quitar rejas, filas 5 y 11): el traductor de la mesa los usa para rotular por posición; el carrusel de la sala ya no los exige (su lista, si la hay, es `roles_de_lamina` de la plantilla) */
export const ROLES_DE_LAMINA = ['hook', 'problem', 'reframe', 'proof', 'social-proof', 'benefit', 'objection', 'cta', 'cierre'] as const
/** largos SUGERIDOS de una lámina (17-nov · quitar rejas, fila 9): pasarse es un aviso, no un rechazo; en el carrusel el dibujo se ajusta. El kit de historias tiene sus topes como dato de la plantilla */
export const LIMITES_DE_LAMINA = { eyebrow: 24, headline: 90, body: 220, cta: 32 } as const

const lamina: Esq = {
  t: 'obj', req: ['rol', 'headline'], ignorar: IGNORAR_LAMINAS,
  props: { orden: { t: 'num', min: 1, max: 30 }, rol: str(1, 60), eyebrow: str(0), headline: str(1), body: str(0), cta: str(0) },
}
const copiaCarrusel: Esq = { t: 'obj', req: ['texto_base', 'pie_de_foto', 'hashtags'], ignorar: IGNORAR_LAMINAS, props: { texto_base: str(1, 5000), pie_de_foto: str(1, 3000), hashtags: { t: 'arr', de: str(1, 80), max: 40 }, llamado: str(0, 300), nota_para_quien_publica: str(0, 600), necesito } }
/** un elemento de texto del kit: SOLO texto (lo escribe `content-creator`, único autor) */
const elementoDeCopyKit: Esq = {
  t: 'obj', req: ['ref', 'headline'], ignorar: IGNORAR_LAMINAS,
  props: { ref: str(1, 60), eyebrow: str(0, LIMITES_DE_LAMINA.eyebrow), headline: str(1, LIMITES_DE_LAMINA.headline), body: str(0, LIMITES_DE_LAMINA.body), cta: str(0, LIMITES_DE_LAMINA.cta), acompanamiento: str(0, 1500), hashtags: { t: 'arr', de: str(1, 80), max: 40 } },
}
/** un elemento de ESTRUCTURA del kit: sin ningún campo de texto de imagen (extra: false ⇒ cualquier clave de más falla el formato) */
/** 17-nov · GO creativos punto 6: los topes de la estructura, en UN lugar (el esquema y el contrato que lee el agente salen de aquí) */
export const LIMITES_DE_ESTRUCTURA = { rol: 60, beat: 200, mood: 120, sugerencia_interactiva: 160 } as const
const elementoDeEstructura: Esq = {
  t: 'obj', req: ['ref', 'rol', 'beat', 'mood'],
  props: { ref: str(1, 60), rol: str(1, LIMITES_DE_ESTRUCTURA.rol), beat: str(1, LIMITES_DE_ESTRUCTURA.beat), foto_slot: str(0, 80), mood: str(1, LIMITES_DE_ESTRUCTURA.mood), sugerencia_interactiva: str(0, LIMITES_DE_ESTRUCTURA.sugerencia_interactiva) },
}
const respuestas: Esq = { t: 'arr', max: 12, de: { t: 'obj', req: ['id', 'estado', 'razon'], props: { id: str(1, 80), estado: { t: 'enum', v: ['tomada', 'no_tomada'] }, razon: str(1, 600) } } }

export const ESQUEMAS: Record<string, Esq> = {
  'direccion_imagenes.v1': {
    t: 'obj', req: ['resumen', 'imagenes', 'reglas_de_imagen'], ignorar: IGNORAR_LAMINAS,
    props: {
      resumen: str(1, 1500), paleta: { t: 'arr', de: str(1, 40), max: 8 }, estilo: str(1, 600),
      imagenes: { t: 'arr', max: 30, de: { t: 'obj', req: ['ref', 'modo', 'motivo'], props: { ref: str(1, 60), modo: { t: 'enum', v: ['real', 'generada', 'ninguna'] }, foto_id: str(1, 80), motivo: str(1, 600) } } },
      reglas_de_imagen: { t: 'obj', req: ['obligatorio', 'prohibido'], props: { obligatorio: { t: 'arr', de: regla, max: 20 }, prohibido: { t: 'arr', de: regla, max: 20 } } },
      necesito,
    },
  },
  'prompts_por_ref.v1': {
    t: 'obj', req: ['imagenes'], ignorar: IGNORAR_LAMINAS,
    props: { imagenes: { t: 'arr', min: 1, max: 8, de: { t: 'obj', req: ['ref', 'prompts'], ignorar: IGNORAR_LAMINAS, props: { ref: str(1, 60), prompts: { t: 'arr', min: 2, max: 3, de: { t: 'obj', req: ['prompt', 'idea_en_una_linea'], ignorar: IGNORAR_LAMINAS, props: { prompt: str(20, 2500), idea_en_una_linea: str(1, 240) } } } } } } },
  },
  'copy_base.v1': copiaCarrusel,
  'laminas.v1': { t: 'obj', req: ['laminas'], ignorar: IGNORAR_LAMINAS, props: { laminas: { t: 'arr', min: 1, max: 10, de: lamina }, necesito } },
  'estructura.v1': { t: 'obj', req: ['elementos'], props: { elementos: { t: 'arr', min: 1, max: 30, de: elementoDeEstructura } } },
  'copy_kit.v1': { t: 'obj', req: ['elementos'], ignorar: IGNORAR_LAMINAS, props: { elementos: { t: 'arr', min: 1, max: 30, de: elementoDeCopyKit }, necesito } },
  'resolucion_copy_base.v1': { t: 'obj', req: ['respuestas'], ignorar: IGNORAR_LAMINAS, props: { respuestas, copia: copiaCarrusel } },
  'resolucion_laminas.v1': { t: 'obj', req: ['respuestas'], ignorar: IGNORAR_LAMINAS, props: { respuestas, laminas: { t: 'arr', min: 1, max: 10, de: lamina } } },
  'resolucion_copy_kit.v1': { t: 'obj', req: ['respuestas'], ignorar: IGNORAR_LAMINAS, props: { respuestas, elementos: { t: 'arr', min: 1, max: 30, de: elementoDeCopyKit } } },
  'resolucion_estructura.v1': { t: 'obj', req: ['respuestas'], props: { respuestas, elementos: { t: 'arr', min: 1, max: 30, de: elementoDeEstructura } } },
  'visual_direction.v1': {
    t: 'obj', req: ['resumen', 'decision', 'reglas_de_imagen'], ignorar: IGNORAR_TAMANO,
    props: {
      resumen: str(1, 1500), paleta: { t: 'arr', de: str(1, 40), max: 8 }, estilo: str(1, 600),
      decision: { t: 'obj', req: ['modo', 'motivo'], props: { modo: { t: 'enum', v: ['real', 'generada', 'ninguna'] }, foto_id: str(1, 80), motivo: str(1, 600) } },
      reglas_de_imagen: { t: 'obj', req: ['obligatorio', 'prohibido'], props: { obligatorio: { t: 'arr', de: regla, max: 20 }, prohibido: { t: 'arr', de: regla, max: 20 } } },
      necesito,
    },
  },
  'prompts.v1': {
    t: 'obj', req: ['prompts'], ignorar: IGNORAR_TAMANO,
    props: { prompts: { t: 'arr', min: 2, max: 3, de: { t: 'obj', req: ['prompt', 'idea_en_una_linea'], ignorar: IGNORAR_TAMANO, props: { prompt: str(20, 2500), idea_en_una_linea: str(1, 240) } } } },
  },
  'observacion_imagen.v1': {
    t: 'obj', req: ['imagenes', 'preferencia'],
    props: {
      imagenes: {
        t: 'arr', min: 1, max: 6,
        de: {
          t: 'obj', req: ['indice', 'reglas', 'texto_en_imagen', 'marcas', 'personas'],
          props: {
            indice: { t: 'num', min: 0, max: 20 },
            reglas: { t: 'arr', max: 40, de: { t: 'obj', req: ['id', 'presente'], props: { id: str(1, 60), presente: { t: 'enum', v: [true, false, 'no_se_ve'] }, evidencia: str(0, 400) } } },
            texto_en_imagen: { t: 'arr', de: str(0, 200), max: 30 }, marcas: { t: 'arr', de: str(0, 120), max: 20 },
            personas: { t: 'num', min: 0, max: 50 }, producto: str(0, 200), elementos_visibles: { t: 'arr', de: str(0, 120), max: 40 }, dato_sin_verificar: { t: 'bool' },
          },
        },
      },
      preferencia: { t: 'arr', de: { t: 'num', min: 0, max: 20 }, max: 6 },
    },
  },
  'pieza_post.v1': {
    t: 'obj', req: ['pie_de_foto', 'hashtags'], ignorar: IGNORAR_TAMANO,
    props: { pie_de_foto: str(1, 3000), hashtags: { t: 'arr', de: str(1, 80), max: 40 }, llamado: str(0, 300), nota_para_quien_publica: str(0, 600), texto_en_imagen: TEXTO_EN_IMAGEN, necesito },
  },
  'fichas.v1': {
    t: 'obj', req: ['fichas'],
    props: { fichas: { t: 'arr', max: 12, de: { t: 'obj', req: ['que', 'donde', 'contra_que', 'gravedad', 'propuesta'], props: { que: str(1, 500), donde: str(1, 200), contra_que: str(1, 400), gravedad: { t: 'enum', v: ['bloquea', 'sugerencia'] }, propuesta: str(1, 600) } } } },
  },
  /** el que dirige la imagen (curador) solo responde a la opinión: tomada / no tomada, con razón; no entrega pieza */
  'resolucion_solo.v1': { t: 'obj', req: ['respuestas'], props: { respuestas, rehacer: { t: 'arr', max: 12, de: str(1, 40) } } },
  'resolucion.v1': {
    t: 'obj', req: ['respuestas'], ignorar: IGNORAR_TAMANO,
    props: {
      pieza: { t: 'obj', req: ['pie_de_foto', 'hashtags'], props: { pie_de_foto: str(1, 3000), hashtags: { t: 'arr', de: str(1, 80), max: 40 }, llamado: str(0, 300), nota_para_quien_publica: str(0, 600), texto_en_imagen: TEXTO_EN_IMAGEN } },
      respuestas: { t: 'arr', max: 12, de: { t: 'obj', req: ['id', 'estado', 'razon'], props: { id: str(1, 80), estado: { t: 'enum', v: ['tomada', 'no_tomada'] }, razon: str(1, 600) } } },
    },
  },
}

/** la misma observación de imágenes, para piezas con VARIAS imágenes (carrusel, kit): hasta 12 en vez de 6 */
function conMaxImagenes(esq: Esq, n: number): Esq {
  const o = esq as Extract<Esq, { t: 'obj' }>
  const imgs = o.props.imagenes as Extract<Esq, { t: 'arr' }>
  const pref = o.props.preferencia as Extract<Esq, { t: 'arr' }>
  // el índice de una imagen puede ser alto: las fotos reales que el curador mira numeran desde 1000 para no chocar con las generadas
  const item = imgs.de as Extract<Esq, { t: 'obj' }>
  const ancho = (x: Esq): Esq => ({ ...(x as Extract<Esq, { t: 'num' }>), max: 2000 })
  return { ...o, props: { ...o.props, imagenes: { ...imgs, max: n, de: { ...item, props: { ...item.props, indice: ancho(item.props.indice) } } }, preferencia: { ...pref, max: n, de: ancho(pref.de) } } }
}
ESQUEMAS['observacion_imagenes.v1'] = conMaxImagenes(ESQUEMAS['observacion_imagen.v1'], 12)
/**
 * EL SEGUNDO CEREBRO DEL PRODUCTOR · la auto-revisión del agente contra las notas del dueño. `corregida` es la entrega COMPLETA con el formato del paso revisado (se valida aparte con el esquema de ese paso);
 * aquí solo se fija el sobre: si chocó, qué nota, en qué campo, qué chocó y qué cambió.
 */
// 11-nov · un agente mira el video terminado (ver `video/mirada.ts`): JUZGA él; el código solo lee `coincide`
ESQUEMAS['mirada_video.v1'] = {
  t: 'obj', req: ['coincide', 'faltantes', 'por_plano'],
  props: {
    coincide: { t: 'bool' },
    orden_respetado: { t: 'bool' },
    // 29-nov · Sprint 3 · M9 · A6 · la devolución puede decir el campo de la hoja y el límite medible (opcionales: lo de antes sigue valiendo)
    faltantes: { t: 'arr', max: 20, de: { t: 'obj', req: ['que_falta'], props: { plano: { t: 'num', min: 0, max: 60 }, que_falta: str(1, 600), campo: str(0, 80), limite: str(0, 300) } } },
    por_plano: { t: 'arr', max: 40, de: { t: 'obj', req: ['plano', 'se_ve'], props: { plano: { t: 'num', min: 0, max: 60 }, se_ve: str(1, 600) } } },
    para_la_mesa: str(0, 2000),
    // 21-dic · M8 (CC5) · los bloques de la «## Estructura» en su tiempo; opcional: solo se pide con `bloques_en_la_revision` encendido (ver `video/bloques.ts`)
    por_bloque: { t: 'arr', max: 12, de: { t: 'obj', req: ['bloque', 'cumple'], props: { bloque: str(1, 80), desde: { t: 'num', min: 0, max: 600 }, hasta: { t: 'num', min: 0, max: 600 }, cumple: { t: 'bool' }, motivo: str(0, 600) } } },
  },
}
// 21-dic · CC5 · la revisión de cada clip apenas sale (ver `video/cada-clip.ts`): JUZGA el agente; el código cuenta intentos y decide qué se repite
ESQUEMAS['revision_clips.v1'] = {
  t: 'obj', req: ['por_clip'],
  props: {
    por_clip: { t: 'arr', max: 40, de: { t: 'obj', req: ['clip', 'veredicto'], props: { clip: { t: 'num', min: 0, max: 60 }, veredicto: { t: 'enum', v: ['pasa', 'volver_a_generar', 'revision_humana'] }, motivo: str(0, 800) } } },
  },
}
// 29-dic · M6 A · el agente coloca cada efecto mirando las tiras del video terminado (ver `video/efectos-mirando.ts`): JUZGA él; el código verifica lo exacto (`leerColocacion`)
ESQUEMAS['colocacion_efectos.v1'] = {
  t: 'obj', req: ['efectos'],
  props: {
    efectos: { t: 'arr', max: 90, de: { t: 'obj', req: ['id', 'accion'], props: { id: str(1, 40), accion: { t: 'enum', v: ['mover', 'dejar', 'quitar'] }, cuadro: str(0, 40), golpe_s: { t: 'num', min: 0, max: 3600 }, motivo: str(0, 800) } } },
  },
}
// 30-nov · M14 · el director mira cada clip suelto antes de unir (ver `video/director.ts`): JUZGA él; el código lee el veredicto por plano
ESQUEMAS['director_planos.v1'] = {
  t: 'obj', req: ['por_plano'],
  props: {
    por_plano: { t: 'arr', max: 40, de: { t: 'obj', req: ['plano', 'veredicto'], props: { plano: { t: 'num', min: 0, max: 60 }, veredicto: { t: 'enum', v: ['aprobado', 'rehacer'] }, motivo: str(0, 800), efectos: { t: 'arr', max: 12, de: { t: 'obj', req: ['id', 'veredicto'], props: { id: str(1, 80), veredicto: { t: 'enum', v: ['bien', 'quitar'] }, motivo: str(0, 600) } } } } } },
    para_la_ficha: str(0, 2000),
    observaciones: str(0, 2000),
  },
}
// 10-dic · E2 · el agente corrige los subtítulos (ver `video/subtitulado.ts`): JUZGA él qué se dijo; el código verifica lo exacto (`validarSubtitulado`)
ESQUEMAS['subtitulado.v1'] = {
  t: 'obj', req: ['palabras'],
  props: {
    palabras: { t: 'arr', min: 1, max: 600, de: { t: 'obj', req: ['texto', 'de'], props: { texto: str(1, 80), de: { t: 'arr', max: 20, de: { t: 'num', min: 0, max: 5000 } }, motivo: str(0, 300) } } },
  },
}
// 13-dic · S4 · el montajista arma el reel con el material grabado (ver `video/montajista.ts`): JUZGA él; el código verifica lo exacto (`verificarLista`)
ESQUEMAS['lista_de_cortes.v1'] = {
  t: 'obj', req: ['linea'],
  props: {
    duracion_s: { t: 'num', min: 0, max: 600 },
    linea: { t: 'arr', min: 1, max: 60, de: { t: 'obj', req: ['video_id', 'desde', 'hasta'], props: { orden: { t: 'num', min: 0, max: 200 }, video_id: str(1, 200), desde: { t: 'num', min: -1, max: 36000 }, hasta: { t: 'num', min: -1, max: 36000 }, para_que: str(0, 400), dice: str(0, 1200), sonido: str(0, 600), plano: { t: 'num', min: 1, max: 60 }, conserva: { t: 'arr', max: 20, de: { t: 'obj', req: ['en_s', 'motivo'], props: { en_s: { t: 'num', min: 0, max: 36000 }, motivo: str(1, 300) } } } } } },
    encima: { t: 'arr', max: 60, de: { t: 'obj', req: ['video_id', 'desde', 'hasta', 'en_s'], props: { video_id: str(1, 200), desde: { t: 'num', min: -1, max: 36000 }, hasta: { t: 'num', min: -1, max: 36000 }, en_s: { t: 'num', min: -1, max: 600 }, para_que: str(0, 400) } } },
    gancho: { t: 'obj', req: ['texto'], props: { en_s: { t: 'num', min: 0, max: 600 }, texto: str(1, 200) } },
    cierre: { t: 'obj', req: ['texto'], props: { texto: str(1, 200) } },
    notas: { t: 'arr', max: 20, de: str(1, 600) },
    faltantes: { t: 'arr', max: 20, de: str(1, 600) },
    // 22-dic · S4-14 (2) · la elección de la limpieza de voz por toma (ver `video/eleccion-de-limpieza.ts`): opcional; lo exacto lo verifica `leerLaLimpieza`
    limpieza: { t: 'arr', max: 60, de: { t: 'obj', req: ['toma', 'eleccion'], props: { toma: str(1, 300), eleccion: str(1, 20), razon: str(0, 600) } } },
  },
}
// 1-ene · fila 29 (CC1) · los dos turnos del director en el documento maestro (ver `documento-maestro/director.ts`): aquí solo la forma de arriba.
// Lo de adentro lo valida el código del documento (`leerRespuestaDelDirector` → `validarDocumento`): una sección que no cumple falla visible, no se rellena.
ESQUEMAS['documento_vision.v1'] = {
  t: 'obj', req: ['tratamiento', 'referencias'],
  props: {
    tratamiento: { t: 'obj', req: ['objetivo', 'publico', 'idea', 'tono', 'estilo_visual', 'sonido', 'fuentes'], props: {}, extra: true },
    referencias: { t: 'obj', req: ['elementos'], props: { elementos: { t: 'arr', max: 40, de: { t: 'obj', req: ['id', 'tipo', 'nombre', 'origen'], props: {}, extra: true } } } },
  },
}
ESQUEMAS['documento_planos.v1'] = {
  t: 'obj', req: ['lista_de_planos'],
  props: {
    lista_de_planos: { t: 'obj', req: ['filas'], props: { filas: { t: 'arr', min: 1, max: 60, de: { t: 'obj', req: ['plano', 'herramienta'], props: {}, extra: true } } } },
    faltantes: { t: 'arr', max: 40, de: { t: 'obj', req: ['que', 'origen', 'a_quien_se_pide'], props: {}, extra: true } },
  },
}
// 21-dic · CC5 · M11 · «Pedir cambios» por dentro (ver `video/cambio.ts`): el editor elige el camino y, en montaje, devuelve la línea (generado) o la lista (grabado) ENTERA.
// Lo exacto lo verifica el código después (`revisarLineaEditada` / `verificarLista`); qué camino exige qué lo dice `leerCambio`
ESQUEMAS['cambio_montaje.v1'] = {
  t: 'obj', req: ['camino', 'que_hace'],
  props: {
    camino: { t: 'enum', v: ['montaje', 'encargo', 'mesa'] },
    que_hace: { t: 'arr', min: 1, max: 12, de: str(1, 400) },
    linea: {
      t: 'obj', req: ['clips'],
      props: {
        clips: { t: 'arr', min: 1, max: 60, de: { t: 'obj', req: ['n', 'cortar_a_s'], props: { n: { t: 'num', min: 1, max: 60 }, cortar_a_s: { t: 'num', min: 0, max: 600 } } } },
        textos: { t: 'arr', max: 40, de: { t: 'obj', req: ['desde', 'hasta', 'texto'], props: { desde: { t: 'num', min: 0, max: 600 }, hasta: { t: 'num', min: 0, max: 600 }, texto: str(1, 200) } } },
        cierre: { t: 'obj', req: ['titular', 'desde'], props: { titular: str(1, 200), desde: { t: 'num', min: 0, max: 600 } } },
      },
    },
    lista: ESQUEMAS['lista_de_cortes.v1'],
    encargo: { t: 'obj', req: ['que', 'para_que'], props: { que: str(1, 600), para_que: str(1, 600) } },
    motivo: str(0, 800),
  },
}
// S2-3 · un agente revisa las imágenes clave antes de filmar (ver `video/imagen-clave.ts`): JUZGA él; el código solo lee `coincide`
ESQUEMAS['revision_imagenes_clave.v1'] = {
  t: 'obj', req: ['coincide', 'por_plano'],
  props: {
    coincide: { t: 'bool' },
    por_plano: { t: 'arr', max: 40, de: { t: 'obj', req: ['plano', 'coincide'], props: { plano: { t: 'num', min: 0, max: 60 }, coincide: { t: 'bool' }, correccion: str(0, 600) } } },
    para_la_mesa: str(0, 2000),
    // 29-dic · M9 antes · la crítica dura (opcional: solo la pide la plantilla con `limites.video.critica_dura`); plano 0 = la pieza entera
    critica: { t: 'arr', max: 12, de: { t: 'obj', req: ['plano', 'problema'], props: { plano: { t: 'num', min: 0, max: 60 }, problema: str(1, 600), que_hacer: str(0, 600), grave: { t: 'bool' } } } },
  },
}
// 20-nov · punto 3 · el creativo mira las imágenes finales y SOLO pide cambios (otro proveedor decide si quedó bien): la versión base y qué cambiar, por imagen
ESQUEMAS['correccion_imagen.v1'] = {
  t: 'obj', req: ['imagenes'],
  props: {
    imagenes: { t: 'arr', max: 20, de: { t: 'obj', req: ['ref', 'elegida'], props: { ref: str(1, 80), elegida: { t: 'num', min: 0, max: 20 }, cambios: str(0, 800) } } },
  },
}
ESQUEMAS['autorevision.v1'] = {
  t: 'obj', req: ['choca'],
  props: {
    choca: { t: 'bool' },
    hallazgos: { t: 'arr', max: 6, de: { t: 'obj', req: ['nota_id', 'campo', 'que_choca', 'que_cambio'], props: { nota_id: str(1, 80), campo: str(1, 80), que_choca: str(1, 400), que_cambio: str(1, 400) } } },
    corregida: { t: 'obj', props: {}, extra: true },
  },
}

/** deja de un valor SOLO lo que el esquema declara (recursivo): quita lo que el código agregó después (campos derivados) para comparar o mostrar lo que el agente entregó */
export function proyectarAlEsquema(esqId: string, v: unknown): Record<string, unknown> | null {
  const esq = ESQUEMAS[esqId]
  if (!esq) return null
  const p = (e: Esq, x: unknown): unknown => {
    if (e.t === 'arr' && Array.isArray(x)) return x.map((y) => p(e.de, y))
    if (e.t === 'obj' && x && typeof x === 'object' && !Array.isArray(x)) {
      const sale: Record<string, unknown> = {}
      for (const [k, y] of Object.entries(x as Record<string, unknown>)) { if (e.props[k]) sale[k] = p(e.props[k], y); else if (e.extra) sale[k] = y }
      return sale
    }
    return x
  }
  const r = p(esq, v)
  return r && typeof r === 'object' && !Array.isArray(r) ? (r as Record<string, unknown>) : null
}

/** la opinión del revisor externo es TEXTO LIBRE (sin campos, sin rúbrica): lo único que se exige es que haya texto */
ESQUEMAS['opinion_libre.v1'] = { t: 'str', min: 1, max: 20000 }

/**
 * 11-nov · GO Lenovo 12:52 Zúrich · LECTURA TOLERANTE: el agente a veces deja una coma sobrante antes de cerrar una lista u objeto (`…}, ]`), que JSON no admite
 * (la foto del 12-nov cayó dos veces por eso: `Unexpected token ']'`). Es un error de FORMA, no de contenido: se quita esa coma y nada más. Recorre carácter a carácter
 * respetando las comillas (una coma DENTRO de un texto no se toca). Devuelve el texto arreglado y cuántas comas quitó (0 = no había nada que arreglar). Pura.
 */
export function quitarComasSobrantes(json: string): { json: string; quitadas: number } {
  let sale = ''
  let quitadas = 0
  let enTexto = false
  for (let i = 0; i < json.length; i++) {
    const c = json[i]
    if (enTexto) {
      sale += c
      if (c === '\\') { sale += json[i + 1] ?? ''; i++ } else if (c === '"') enTexto = false
      continue
    }
    if (c === '"') { enTexto = true; sale += c; continue }
    if (c === ',') {
      let j = i + 1
      while (j < json.length && /\s/.test(json[j])) j++
      if (json[j] === ']' || json[j] === '}') { quitadas++; continue }
    }
    sale += c
  }
  return { json: sale, quitadas }
}

/** quita el envoltorio: cercas ``` (con o sin «json») y prosa fuera de las llaves */
export function limpiarSalida(texto: string): { ok: true; json: string; envoltorio: boolean } | { ok: false; error: string } {
  if (typeof texto !== 'string' || !texto.trim()) return { ok: false, error: 'salida_vacia' }
  let t = texto.trim()
  let envoltorio = false
  const cerca = t.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (cerca) { t = cerca[1].trim(); envoltorio = true }
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a < 0 || b < a) return { ok: false, error: 'sin_objeto_json' }
  if (a > 0 || b < t.length - 1) envoltorio = true
  return { ok: true, json: t.slice(a, b + 1), envoltorio }
}

export function validar(esq: Esq, v: unknown, ruta = '$'): string[] {
  switch (esq.t) {
    case 'str':
      if (typeof v !== 'string') return [`${ruta}: debe ser texto`]
      if (esq.min !== undefined && v.trim().length < esq.min) return [`${ruta}: texto demasiado corto (mín. ${esq.min})`]
      if (esq.max !== undefined && v.length > esq.max) return [`${ruta}: texto demasiado largo (máx. ${esq.max}; el tuyo tiene ${v.length})`]
      return []
    case 'num':
      if (typeof v !== 'number' || !Number.isFinite(v)) return [`${ruta}: debe ser número`]
      if (esq.min !== undefined && v < esq.min) return [`${ruta}: menor que ${esq.min}`]
      if (esq.max !== undefined && v > esq.max) return [`${ruta}: mayor que ${esq.max}`]
      return []
    case 'bool': return typeof v === 'boolean' ? [] : [`${ruta}: debe ser verdadero o falso`]
    case 'enum': return esq.v.includes(v as never) ? [] : [`${ruta}: valor «${String(v)}» fuera de ${JSON.stringify(esq.v)}`]
    case 'arr': {
      if (!Array.isArray(v)) return [`${ruta}: debe ser una lista`]
      const e: string[] = []
      if (esq.min !== undefined && v.length < esq.min) e.push(`${ruta}: faltan elementos (mín. ${esq.min})`)
      if (esq.max !== undefined && v.length > esq.max) e.push(`${ruta}: sobran elementos (máx. ${esq.max})`)
      v.forEach((x, i) => e.push(...validar(esq.de, x, `${ruta}[${i}]`)))
      return e
    }
    case 'obj': {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) return [`${ruta}: debe ser un objeto`]
      const o = v as Record<string, unknown>
      const e: string[] = []
      for (const k of esq.req ?? []) if (o[k] === undefined) e.push(`${ruta}.${k}: falta`)
      for (const [k, x] of Object.entries(o)) {
        const sub = esq.props[k]
        if (!sub) { if (!esq.extra) e.push(`${ruta}.${k}: campo no permitido`); continue }
        e.push(...validar(sub, x, `${ruta}.${k}`))
      }
      return e
    }
  }
}

/** quita (recursivamente) los campos «ignorar» de cada objeto cuyo esquema los declare; devuelve lo quitado */
export function descartarIgnorados(esq: Esq, v: unknown, ruta = '$', quitados: string[] = []): unknown {
  if (esq.t === 'arr' && Array.isArray(v)) return v.map((x, i) => descartarIgnorados(esq.de, x, `${ruta}[${i}]`, quitados))
  if (esq.t === 'obj' && v && typeof v === 'object' && !Array.isArray(v)) {
    const sale: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (esq.ignorar?.includes(k)) { quitados.push(`${ruta}.${k}`); continue }
      sale[k] = esq.props[k] ? descartarIgnorados(esq.props[k], x, `${ruta}.${k}`, quitados) : x
    }
    return sale
  }
  return v
}

/**
 * 17-nov · GO Lenovo (firma de Emilio 17:22) · AUDITORÍA de la cadena: la corrección del kit murió dos veces por «$.pieza: debe ser un objeto». El agente no tomó
 * nada y escribió `"pieza": null`, que es como JSON dice «no hay». Un campo OPCIONAL que llega `null` es AUSENTE: se quita y se anota. Un campo REQUERIDO en `null`
 * se deja tal cual (la validación sigue diciendo «debe ser…»), y cualquier otro valor (un texto suelto donde va un objeto) también: solo `null` se lee como ausente. Puro.
 */
export function quitarNulosOpcionales(esq: Esq, v: unknown, ruta = '$', anotados: string[] = []): unknown {
  if (esq.t === 'arr' && Array.isArray(v)) return v.map((x, i) => quitarNulosOpcionales(esq.de, x, `${ruta}[${i}]`, anotados))
  if (esq.t === 'obj' && v && typeof v === 'object' && !Array.isArray(v)) {
    const sale: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const sub = esq.props[k]
      if (x === null && sub && !(esq.req ?? []).includes(k)) { anotados.push(`${ruta}.${k}: null → ausente (campo opcional)`); continue }
      sale[k] = sub ? quitarNulosOpcionales(sub, x, `${ruta}.${k}`, anotados) : x
    }
    return sale
  }
  return v
}

/**
 * LIMPIAR LA FORMA (21-oct · cierre de la tercera prueba real: las 3 piezas murieron por la FORMA de una salida buena, no por su contenido). Arreglos DETERMINISTAS que no cambian el sentido ni inventan nada, y se anotan:
 *  a) un campo OPCIONAL de texto que llega vacío (`"foto_id": ""` cuando la imagen no es una foto) se omite: vacío = ausente;
 *  b) `paleta[i]` demasiado larga que lleva un `#hex` («#FF4500 (naranja de marca — fondo dominante)») se queda con el hex;
 *  c) (ENCENDIDO el 27-oct con GO de Emilio; poner false lo apaga) un `eyebrow` OPCIONAL más largo que su tope se descarta en vez de matar la pieza entera; el texto del autor NUNCA se recorta ni se reescribe.
 * Lo que no se puede arreglar así sigue fallando (falla visible). Puro.
 */
export const DESCARTAR_EYEBROW_LARGO = true
export function limpiarForma(esq: Esq, v: unknown, ruta = '$', anotados: string[] = [], o: { descartarEyebrowLargo?: boolean } = {}): unknown {
  if (esq.t === 'arr' && Array.isArray(v)) return v.map((x, i) => limpiarForma(esq.de, x, `${ruta}[${i}]`, anotados, o))
  if (esq.t === 'obj' && v && typeof v === 'object' && !Array.isArray(v)) {
    const sale: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      const sub = esq.props[k]
      if (!sub) { sale[k] = x; continue }
      const requerido = (esq.req ?? []).includes(k)
      if (!requerido && sub.t === 'str' && (sub.min ?? 0) >= 1 && typeof x === 'string' && x.trim() === '') { anotados.push(`${ruta}.${k}: vacío → se omite`); continue }
      if (!requerido && sub.t === 'str' && k === 'eyebrow' && o.descartarEyebrowLargo && typeof x === 'string' && sub.max !== undefined && x.length > sub.max) { anotados.push(`${ruta}.${k}: «${x}» (${x.length} > ${sub.max}) → se descarta`); continue }
      if (k === 'paleta' && sub.t === 'arr' && sub.de.t === 'str' && sub.de.max !== undefined && Array.isArray(x)) {
        const max = sub.de.max
        sale[k] = x.map((it, i) => {
          if (typeof it !== 'string' || it.length <= max) return it
          const hex = /#[0-9a-fA-F]{3,8}(?![0-9a-fA-F])/.exec(it)
          if (!hex) return it
          anotados.push(`${ruta}.${k}[${i}]: «${it}» → «${hex[0]}»`)
          return hex[0]
        })
        continue
      }
      sale[k] = limpiarForma(sub, x, `${ruta}.${k}`, anotados, o)
    }
    return sale
  }
  return v
}

/**
 * NORMALIZAR ENUMERADOS (J6 ter · 15-oct) · el modelo contesta «tomado», «No tomada», «no tomada», «TOMADA»: variantes INEQUÍVOCAS de un valor permitido.
 * Se pliega (minúsculas, sin tildes, espacios/guiones → «_») y se compara; además se prueba el género (o↔a, os↔as, por palabra). Si EXACTAMENTE un valor permitido
 * coincide, se sustituye y se anota; si ninguno o más de uno coincide, el valor queda tal cual y la validación lo rechaza (lo ambiguo sigue fallando).
 * Solo toca valores de campos `enum` declarados en el esquema; nunca inventa valores ni mira otros campos. Puro.
 */
export function plegarEnumerado(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[\s-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
}
/** dos palabras iguales salvo el género final (o↔a, os↔as) */
const mismaPalabra = (x: string, y: string): boolean => x === y || (x.length > 2 && y.length === x.length && x.slice(0, -1) === y.slice(0, -1) && /^[oa]$/.test(x.slice(-1)) && /^[oa]$/.test(y.slice(-1)))
  || (x.length > 3 && y.length === x.length && x.slice(0, -2) === y.slice(0, -2) && /^(os|as)$/.test(x.slice(-2)) && /^(os|as)$/.test(y.slice(-2)))
/** mismas palabras en el mismo orden, cada una igual o con el género cambiado (nunca «no»↔«na»: las palabras de 2 letras no cambian) */
const mismaFrase = (x: string, y: string): boolean => { const a = x.split('_'), b = y.split('_'); return a.length === b.length && a.every((w, i) => mismaPalabra(w, b[i])) }
export function normalizarEnumerados(esq: Esq, v: unknown, ruta = '$', anotados: string[] = []): unknown {
  if (esq.t === 'enum') {
    if (typeof v !== 'string' || esq.v.includes(v)) return v
    const f = plegarEnumerado(v)
    const coincide = esq.v.filter((c) => (typeof c === 'string' ? mismaFrase(plegarEnumerado(c), f) : String(c) === f))
    if (coincide.length !== 1) return v
    anotados.push(`${ruta}: «${v}» → «${String(coincide[0])}»`)
    return coincide[0]
  }
  if (esq.t === 'arr' && Array.isArray(v)) return v.map((x, i) => normalizarEnumerados(esq.de, x, `${ruta}[${i}]`, anotados))
  if (esq.t === 'obj' && v && typeof v === 'object' && !Array.isArray(v)) {
    const sale: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) sale[k] = esq.props[k] ? normalizarEnumerados(esq.props[k], x, `${ruta}.${k}`, anotados) : x
    return sale
  }
  return v
}

export type ResultadoDeSalida =
  | { ok: true; valor: Record<string, unknown>; descartados: string[]; envoltorio_limpiado: boolean; /** variantes de enumerados normalizadas (solo si el que llama lo pidió) */ normalizados?: string[] }
  | { ok: false; accion: 'reintentar'; mensaje_de_error: string }
  | { ok: false; accion: 'falla_visible'; errores: string[]; ficha: Pick<Ficha, 'origen' | 'donde' | 'gravedad' | 'que'> }

/**
 * 17-nov · GO creativos punto 6: un texto que solo PASA SU TOPE de caracteres no mata el encargo: se devuelve al agente para que lo acorte, con cada campo, su largo y su
 * tope, hasta `CORRECCIONES_DE_LARGO` veces más que el reintento de formato (tope explícito: nunca un ciclo sin fin). El texto del autor NUNCA se recorta por código.
 * Si hay cualquier otro error junto al largo, manda la regla de siempre (`reintento_formato`).
 */
export const CORRECCIONES_DE_LARGO = 2
const RE_DEMASIADO_LARGO = /^(.+): texto demasiado largo \(máx\. (\d+); el tuyo tiene (\d+)\)$/
export const soloTextosLargos = (errores: string[]): boolean => errores.length > 0 && errores.every((x) => RE_DEMASIADO_LARGO.test(x))
/** el pedido de corrección, campo por campo y en claro (cuánto sobra) */
export function pedidoDeAcortar(errores: string[]): string {
  const lineas = errores.map((x) => { const m = RE_DEMASIADO_LARGO.exec(x)!; const sobra = Number(m[3]) - Number(m[2]); return `- ${m[1]}: tiene ${m[3]} caracteres y el tope es ${m[2]} (sobran ${sobra})` })
  return ['Estos textos pasan su tope de caracteres (se cuentan TODOS: letras, espacios y signos):', ...lineas, 'Reescríbelos más cortos con la misma idea (no los cortes a la mitad) y devuelve el JSON COMPLETO del contrato, con todo lo demás igual.'].join('\n')
}
/** `intento` = cuántos intentos de formato ya se hicieron (0 en el primero). Un reintento como máximo cuando `reintento_formato` = 1; si SOLO sobran caracteres, hasta `CORRECCIONES_DE_LARGO` más. */
export function procesarSalida(texto: string, esquemaId: string, intento: number, reintento_formato: number, o: { normalizar?: boolean; /** la oficina de piezas lo pide: ver `limpiarForma` */ limpiarForma?: boolean | { descartarEyebrowLargo?: boolean }; /** 17-nov · punto 6: si SOLO sobran caracteres, se devuelve a acortar (por omisión sí; la jefatura lo apaga: su tope de vueltas es central) */ corregirLargo?: boolean } = {}): ResultadoDeSalida {
  const esq = ESQUEMAS[esquemaId]
  if (!esq) return { ok: false, accion: 'falla_visible', errores: [`esquema «${esquemaId}» no registrado`], ficha: { origen: 'chequeo', donde: 'formato', gravedad: 'bloquea', que: `esquema «${esquemaId}» no registrado` } }
  const fallo = (errores: string[]): ResultadoDeSalida => {
    const largo = o.corregirLargo !== false && soloTextosLargos(errores)
    if (largo && intento < reintento_formato + CORRECCIONES_DE_LARGO) return { ok: false, accion: 'reintentar', mensaje_de_error: pedidoDeAcortar(errores) }
    return intento < reintento_formato
      ? { ok: false, accion: 'reintentar', mensaje_de_error: `Tu respuesta no cumple el formato. Errores: ${errores.slice(0, 8).join(' · ')}. Devuelve solo el JSON del contrato.` }
      : { ok: false, accion: 'falla_visible', errores, ficha: { origen: 'chequeo', donde: 'formato', gravedad: 'bloquea', que: `la salida del agente no cumple el formato «${esquemaId}» tras ${intento + 1} intento(s): ${errores.slice(0, 3).join(' · ')}` } }
  }
  const l = limpiarSalida(texto)
  if (!l.ok) return fallo([l.error])
  let crudo: unknown
  const normalizados: string[] = []
  try { crudo = JSON.parse(l.json) } catch (e) {
    // lectura tolerante: solo la coma sobrante antes de un cierre; si con eso tampoco se lee, el error ORIGINAL va al reintento (lo que el agente tiene que corregir)
    const arreglado = quitarComasSobrantes(l.json)
    try {
      if (!arreglado.quitadas) throw e
      crudo = JSON.parse(arreglado.json)
      normalizados.push(`$: ${arreglado.quitadas} coma(s) sobrante(s) antes de un cierre, quitada(s) al leer`)
    } catch { return fallo([`json_invalido: ${e instanceof Error ? e.message : String(e)}`]) }
  }
  const descartados: string[] = []
  const descartado = quitarNulosOpcionales(esq, descartarIgnorados(esq, crudo, '$', descartados), '$', normalizados)
  const arreglado = o.limpiarForma ? limpiarForma(esq, descartado, '$', normalizados, typeof o.limpiarForma === 'object' ? o.limpiarForma : {}) : descartado
  const limpio = o.normalizar ? normalizarEnumerados(esq, arreglado, '$', normalizados) : arreglado
  const errores = validar(esq, limpio)
  if (errores.length) return fallo(errores)
  return { ok: true, valor: limpio as Record<string, unknown>, descartados, envoltorio_limpiado: l.envoltorio, ...(normalizados.length ? { normalizados } : {}) }
}
