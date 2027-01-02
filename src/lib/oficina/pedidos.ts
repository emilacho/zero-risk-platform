/**
 * LO QUE SE LE PIDE A CADA EMPLEADO · el texto de la tarea de cada paso de agente, armado por código con referencias a los artefactos (no con el hilo entero).
 * Agnóstico: ninguna frase nombra a un cliente. El formato de la respuesta lo hace cumplir `salida.ts`; aquí solo se explica el contrato en palabras.
 */
import { BRIEF_GUIA_NO_REGLA, type BriefLeido } from './brief'
import type { ContextoDelRevisor, ResumenDelEncargo } from './ciego'
import type { Estado, Ficha } from './tipos'
import type { FuentesCompletas } from './puertos'
import { seccionDeImagenSinFoto } from './prompts-sin-invencion'
import type { ReglasDeImagen } from './reglas-de-imagen'
import { TOPE_REAL_DEL_PEDIDO } from '../limites-de-tamano'
import { bloqueDelPerfil } from '../perfil-del-publico/lectores'
import { textoEnImagenParaChequear } from './composicion'
import { CONTRATO_MONTAJE, ESQUEMA_MONTAJE } from './video/montajista'
import { CONTRATO_DE_LA_COLOCACION, ESQUEMA_COLOCACION } from './video/efectos-mirando'

/** 10-nov · perfil del público T2: el bloque del perfil para la base de la tarea; '' sin perfil (la tarea queda igual que antes) */
export const seccionDelPerfil = (F: Pick<FuentesCompletas, 'perfil_del_publico'>): string => {
  const b = F.perfil_del_publico ? bloqueDelPerfil(F.perfil_del_publico) : ''
  return b ? `\n${b}\n` : ''
}

export const AVISO_DEL_CEREBRO = 'Este cliente tiene un cerebro (almacén de conocimiento) que se actualiza a diario; lo esencial va abajo. Si necesitas algo que no está, dilo en el campo `necesito` de tu respuesta (máximo 3, cada uno con la forma {"que": "…", "para_que": "…"}; ninguna otra clave) y la sala se lo pide; lo que no se consiga se declara, no se inventa.'

// 19-nov · ADENDA 1 · P2b: el aviso dice de QUÉ documento es lo que falta (antes decía «en el manual» también al cortar el plan)
const recorta = (t: string, n: number, de = 'el manual') => (t.length > n ? `${t.slice(0, n)}\n[… recortado: ${t.length - n} caracteres más en ${de}]` : t)
const lista = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- (ninguno)')

export const CONTRATOS_EN_TEXTO: Record<string, string> = {
  // 20-nov · punto 3 · la mirada del creativo sobre la imagen final
  'correccion_imagen.v1': '{"imagenes": [{"ref": "…", "elegida": 0, "cambios": "el tazón es de barro, el caldo más claro, saca la cuchara"}, {"ref": "…", "elegida": 1, "cambios": ""}]}  (una entrada por imagen; `elegida` es el número de versión sobre la que se edita; `cambios` vacío si no hay nada que cambiar)',
  'visual_direction.v1': '{"resumen": "…", "paleta": ["#RRGGBB"], "estilo": "…", "decision": {"modo": "real|generada|ninguna", "foto_id": "(SOLO si modo=real; en generada o ninguna OMITE la clave: no pongas texto vacío)", "motivo": "…"}, "reglas_de_imagen": {"obligatorio": [{"id": "o1", "texto": "…", "claves": ["palabras que debe cubrir un prompt"], "fuente": "brief|hoja|gran_idea|manual|plan", "campo": "la sección o el campo de esa fuente", "cita": "(opcional) fragmento corto"}], "prohibido": [{"id": "p1", "texto": "…", "claves": ["palabras que no debe nombrar"], "fuente": "brief|hoja|gran_idea|manual|plan", "campo": "la sección o el campo de esa fuente", "cita": "(opcional) fragmento corto"}]}, "necesito": [{"que": "(SOLO si algo te BLOQUEA; si no, deja la lista vacía []) lo que falta", "para_que": "para qué lo necesitas"}]}',
  'prompts.v1': '{"prompts": [{"prompt": "…", "idea_en_una_linea": "…"}, {"prompt": "…", "idea_en_una_linea": "…"}]}  (2 o 3 prompts; no escribas tamaño ni parámetros: los fija la sala)',
  'observacion_imagen.v1': '{"imagenes": [{"indice": 0, "reglas": [{"id": "o1", "presente": true, "evidencia": "…"}], "texto_en_imagen": ["…"], "marcas": ["…"], "personas": 0, "producto": "…", "elementos_visibles": ["…"], "dato_sin_verificar": false}], "preferencia": [0]}  (presente = true | false | "no_se_ve"; dato_sin_verificar = true si la imagen muestra un precio, una cifra, un sello, una certificación, una etiqueta, una norma o la lectura de un instrumento que nadie verificó; describes, no apruebas)',
  'pieza_post.v1': '{"pie_de_foto": "…", "hashtags": ["…"], "llamado": "…", "nota_para_quien_publica": "…", "texto_en_imagen": {"etiqueta": "…", "titular": "…", "bajada": "…", "boton": "…"}, "necesito": [{"que": "(SOLO si algo te BLOQUEA; si no, deja la lista vacía []) lo que falta", "para_que": "para qué lo necesitas"}]}  (texto_en_imagen = lo que va ESCRITO sobre la imagen, en el idioma y el registro del manual; lo dibuja la sala con el logo y los colores de la marca, nunca el generador de imágenes. titular corto (hasta 70), etiqueta y botón hasta 40, bajada hasta 120; omite lo que no haga falta)',
  'fichas.v1': '{"fichas": [{"que": "…", "donde": "texto|hashtags|imagen", "contra_que": "…", "gravedad": "bloquea|sugerencia", "propuesta": "…"}]}',
  'revision_imagenes_clave.v1': '{"coincide": false, "por_plano": [{"plano": 1, "coincide": true, "correccion": ""}, {"plano": 2, "coincide": false, "correccion": "…"}], "para_la_mesa": "…"}  (decides tú; una entrada por imagen que viste; correccion = lo concreto que hay que cambiar en la hoja de ese plano, vacía si coincide)',
  // 21-dic · CC5 · revisión de cada clip (ver `video/cada-clip.ts`)
  'revision_clips.v1': '{"por_clip": [{"clip": 1, "veredicto": "pasa", "motivo": "…"}]}  (uno por clip que te muestro, en orden; veredicto = pasa | volver_a_generar | revision_humana; en volver_a_generar, «motivo» = la corrección concreta para el pedido nuevo)',
  'cambio_montaje.v1': '{"camino": "montaje", "que_hace": ["…"], "linea": {"clips": [{"n": 1, "cortar_a_s": 2.1}], "textos": [{"desde": 0, "hasta": 2, "texto": "…"}], "cierre": {"titular": "…", "desde": 30}}}  (camino = montaje | encargo | mesa; montaje: en un video generado `linea` con los clips ya pagados, en uno grabado `lista` con la lista de cortes entera en su formato; encargo: "encargo": {"que": "…", "para_que": "…"}; mesa: "motivo": "…"; sin costos)',
  'mirada_video.v1': '{"coincide": true, "orden_respetado": true, "faltantes": [{"plano": 2, "campo": "Movimiento", "que_falta": "…", "limite": "…"}], "por_plano": [{"plano": 1, "se_ve": "…"}], "para_la_mesa": "…"}  (decides tú si coincide; faltantes vacío si coincide; en cada faltante, «campo» = el campo de la hoja que hay que cambiar y «limite» = cuánto, medible (opcionales); para_la_mesa = lo que el equipo tiene que corregir)',
  // 30-nov · M14 · el director, plano por plano, antes de unir (ver `video/director.ts`)
  'director_planos.v1': '{"por_plano": [{"plano": 1, "veredicto": "aprobado", "motivo": ""}, {"plano": 2, "veredicto": "rehacer", "motivo": "…", "efectos": [{"id": "…", "veredicto": "quitar", "motivo": "…"}]}], "para_la_ficha": "…", "observaciones": "…"}  (observaciones = lo que notas de la pieza entera, no decide nada; efectos SOLO en los planos cuyos efectos se te pide juzgar, uno por efecto; un dictamen por cada plano, en orden; «rehacer» SIEMPRE con el motivo concreto que el creador pueda corregir; para_la_ficha = lo que el dueño debe saber del montaje)',
  // 10-dic · E2 · el agente corrige los subtítulos del oído (ver `video/subtitulado.ts`)
  'subtitulado.v1': '{"palabras": [{"texto": "Oye,", "de": [0], "motivo": null}, {"texto": "¿y", "de": [1], "motivo": null}, {"texto": "marinero", "de": [7, 8], "motivo": "el oído la partió en dos"}, {"texto": "ya", "de": [], "motivo": "está en la Locución y en el texto oído completo"}]}  (una entrada por palabra, en el orden en que se dice; `de` = los números del borrador, en orden, cada uno una sola vez; sin tiempos)',
  // 13-dic · S4 · el montajista (el texto vive junto al lector: `video/montajista.ts`)
  [ESQUEMA_MONTAJE]: CONTRATO_MONTAJE,
  // 29-dic · M6 A (CC3) · quien coloca los efectos mirando las tiras (el texto vive junto al lector: `video/efectos-mirando.ts`)
  [ESQUEMA_COLOCACION]: CONTRATO_DE_LA_COLOCACION,
  // 1-ene · fila 29 (CC1) · los dos turnos del director en el documento maestro: la forma completa la escribe `tareaDelDirector` (documento-maestro/director.ts)
  'documento_vision.v1': '{"tratamiento": {"objetivo": "…", "publico": "…", "idea": "…", "tono": "…", "estilo_visual": "…", "sonido": "…", "fuentes": [{"que": "…", "origen": "…"}]}, "referencias": {"elementos": [{"id": "…", "tipo": "personaje|producto|lugar", "nombre": "…", "origen": "…"}]}}',
  'documento_planos.v1': '{"lista_de_planos": {"filas": [{"plano": 1, "herramienta": "A6", "…": "las demás columnas de la lista de planos"}]}, "faltantes": [{"que": "…", "origen": "falta_dato", "a_quien_se_pide": "…"}]}',
  'resolucion_solo.v1': '{"respuestas": [{"id": "…", "estado": "tomada|no_tomada", "razon": "…"}]}',
  'resolucion.v1': '{"respuestas": [{"id": "…", "estado": "tomada|no_tomada", "razon": "…"}], "pieza": {"pie_de_foto": "…", "hashtags": ["…"], "llamado": "…", "nota_para_quien_publica": "…", "texto_en_imagen": {"etiqueta": "…", "titular": "…", "bajada": "…", "boton": "…"}}}  (pieza solo si cambias algo)',
}

export interface ContextoDePedido {
  fuentes: FuentesCompletas
  brief: BriefLeido
  proporcion: string
  estado: Estado
  reglas: ReglasDeImagen
  /** las imágenes que el curador debe mirar ahora (índice estable + dirección) */
  imagenesAMirar: Array<{ indice: number; url: string }>
  /** datos de un artefacto (o undefined) */
  /** la plantilla genera la imagen cuando no hay foto apta (`generar_cuando_no_hay_foto`): el pedido de los prompts lo sabe */
  sinFoto?: boolean
  art: (nombre: string) => Record<string, unknown> | undefined
}

const seccionDeFichas = (fs: Ficha[]) => (fs.length ? fs.map((f) => `- [${f.id}] (${f.gravedad}) en ${f.donde}: ${f.que ?? ''} · contra: ${f.contra_que ?? ''} · propuesta: ${f.propuesta ?? ''}`).join('\n') : '- (ninguna)')
const pieza = (a: Record<string, unknown> | undefined) => (a ? `Pie de foto:\n${String(a.pie_de_foto ?? '')}\nHashtags: ${((a.hashtags as string[]) ?? []).join(' ')}\nLlamado: ${String(a.llamado ?? '')}${textoEnImagenParaChequear(a) ? `\nTexto escrito sobre la imagen (lo dibuja la sala con la marca):\n${textoEnImagenParaChequear(a)}` : ''}` : '(todavía no hay pieza)')

// 17-nov · una regla MARCADA (sin referencia comprobable) se muestra igual, con su marca a la vista
const lineaDeRegla = (x: ReglasDeImagen['obligatorio'][number]) => `[${x.id}] ${x.texto}${x.marcada ? ` (marcada: ${x.marcada})` : x.comprobada === 'campo' ? ' (comprobada solo por campo: el campo existe en la fuente, no que la regla salga de él)' : ''}`
export function describirReglas(r: ReglasDeImagen): string {
  return `OBLIGATORIO (debe verse / cubrirse):\n${lista(r.obligatorio.map(lineaDeRegla))}\nPROHIBIDO (no debe verse / nombrarse):\n${lista(r.prohibido.map(lineaDeRegla))}`
}

/** la tarea de un paso de agente; las imágenes (URL) que se le muestran van aparte */
export function construirTarea(clave: string, c: ContextoDePedido, extra?: { fichas?: Ficha[]; errorDeFormato?: string }): { task: string; images: string[]; esquema: string } {
  const F = c.fuentes
  const base = `${AVISO_DEL_CEREBRO}\n\n## Manual de marca del cliente\n${recorta(F.manual_texto, TOPE_REAL_DEL_PEDIDO)}\n\n## El brief de este entregable (${BRIEF_GUIA_NO_REGLA})\n${c.brief.texto}\n${c.fuentes.plan_texto ? `\n## Plan de trabajo del cliente (contexto)\n${recorta(c.fuentes.plan_texto, TOPE_REAL_DEL_PEDIDO, 'el plan')}\n` : ''}${seccionDelPerfil(F)}`
  const datosVerificados = `## Datos verificados del cliente (solo estos; no inventes otros)\nTeléfonos: ${F.propios.telefonos.join(', ') || '(no se pudieron leer)'}\nUsuarios: ${F.propios.handles.join(', ') || '(no se pudieron leer)'}\nPrecios de la carta: ${F.fuentes.precios.join(', ') || '(no hay carta guardada)'}`
  let task = '', esquema = '', images: string[] = []
  const finalizar = (t: string) => ({ task: extra?.errorDeFormato ? `${t}\n\n## Corrección de formato\n${extra.errorDeFormato}` : t, images, esquema })
  const k = clave === 'reimagen_mirar' ? 'mirar' : clave // la re-imagen mira igual que la primera vez
  switch (k) {
    case 'direccion_visual': {
      esquema = 'visual_direction.v1'
      const cand = (c.art('candidatas_foto')?.candidatas as Array<{ id: string; motivo_de_aceptacion: string; requiere_mirar: boolean }> | undefined) ?? []
      const desc = (c.art('candidatas_foto')?.descartadas as Array<{ id: string; motivos: string[] }> | undefined) ?? []
      images = cand.slice(0, 3).map((x) => F.fotos.find((f) => f.id === x.id)?.url ?? '').filter(Boolean)
      task = `${base}\n## Fotos reales candidatas del cliente (la sala ya descartó con motivo las que no sirven)\n${cand.length ? cand.map((x) => `- ${x.id}: ${x.motivo_de_aceptacion}${x.requiere_mirar ? ' (etiqueta de confianza media: se mirará)' : ''}`).join('\n') : '- (ninguna sirve para este brief)'}\nDescartadas: ${desc.length} (con motivo escrito).\n\n## Tu trabajo\nEres el director visual del encargo. Decide si se usa una foto real candidata (modo real, con su foto_id), una imagen generada (modo generada) o ninguna. Además entrega las reglas de imagen del brief: qué DEBE verse y qué NO debe verse. Cada regla dice de dónde sale, por referencia: en \`fuente\` (brief, hoja, gran_idea, manual o plan) y en \`campo\` la sección o el campo (p. ej. «VISUAL», «GRAN IDEA», «paleta»); \`cita\` es opcional, un fragmento corto si ayuda (no copies frases enteras). La sala comprueba la referencia; la que no se puede comprobar se usa igual, MARCADA y a la vista: no se descarta.\nProporción pedida: ${c.proporcion}.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'prompts': {
      esquema = 'prompts.v1'
      const vd = c.art('visual_direction') ?? {}
      task = `${base}\n## Dirección visual del curador\n${String(vd.resumen ?? '')}\nEstilo: ${String(vd.estilo ?? '')}\n\n## Reglas de imagen (el código comprobará cada prompt ANTES de generar)\n${describirReglas(c.reglas)}\n\n## Tu trabajo\nPropones 2 o 3 prompts de imagen distintos, en lenguaje natural (sujeto, entorno, luz, cámara, estilo). Cada prompt debe cubrir TODO lo obligatorio y no nombrar nada de lo prohibido sin negarlo. No escribas tamaño, proporción ni parámetros: los fija la sala. No nombres marcas, fotógrafos ni personas reales.${c.sinFoto ? seccionDeImagenSinFoto(F) : ''}\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'mirar': {
      esquema = 'observacion_imagen.v1'
      const imgs = c.imagenesAMirar
      images = imgs.map((i) => i.url)
      task = `${base}\n## Imágenes que te muestro, en orden\n${imgs.map((i, k) => `- imagen ${k + 1}: índice ${i.indice}`).join('\n') || '- (ninguna)'}\n\n## Reglas contra las que describes\n${describirReglas(c.reglas)}\n\n## Tu trabajo\nDESCRIBES; no apruebas ni rechazas (decide el código). Para cada imagen y cada regla indica si está presente (true), ausente (false) o no se ve ("no_se_ve"), con la evidencia. Lista además el texto visible, las marcas, cuántas personas y los elementos visibles. En \`preferencia\` ordena los índices de mejor a peor.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'texto': {
      esquema = 'pieza_post.v1'
      const vd = c.art('visual_direction') ?? {}
      task = `${base}\n${datosVerificados}\n\n## Material del portero\n${String(c.art('material_portero')?.texto ?? '(sin texto adicional)')}\n\n## Dirección visual\n${String(vd.resumen ?? '')}\n\n## Tu trabajo\nEres el ÚNICO autor del texto de la pieza (pie de foto y hashtags en campos aparte). El brief manda el mensaje, el protagonista, la sintaxis y el llamado a la acción.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'revision_jefe': {
      esquema = 'fichas.v1'
      const fin = c.art('imagen_final') ?? {}
      images = fin.url ? [String(fin.url)] : []
      task = `${base}\n${datosVerificados}\n\n## La pieza\n${pieza(c.art('pieza_post'))}\n\n## Chequeos duros ya hechos por el código (abiertos)\n${seccionDeFichas(c.estado.fichas.filter((f) => f.origen === 'chequeo' && f.estado === 'abierta'))}\n\n## Tu trabajo\nRevisas UNA vez los errores de fondo contra el manual, el plan y el brief. La imagen también es parte de la pieza. No reescribes: señalas y propones.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'corrige':
    case 'decide': {
      esquema = 'resolucion.v1'
      task = `${base}\n## La pieza actual\n${pieza(c.art('pieza_post'))}\n\n## ${clave === 'corrige' ? 'Hallazgos que te tocan (del jefe de marketing)' : 'Opinión libre del revisor externo (no es una lista de errores ni una orden: es una mirada distinta a la tuya)'}\n${seccionDeFichas(extra?.fichas ?? [])}\n\n## Tu trabajo\nResponde ítem por ítem: «tomada» (y corriges la pieza) o «no_tomada» con una línea de razón. Tú decides qué tomas y qué no. Si cambias algo, devuelve la pieza completa nueva en \`pieza\`. No hay otra vuelta.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'reimagen_prompts': {
      esquema = 'prompts.v1'
      const vd = c.art('visual_direction') ?? {}
      const ra = c.art('respuesta_imagen') ?? {}
      task = `${base}\n## Dirección visual del curador\n${String(vd.resumen ?? '')}\nEstilo: ${String(vd.estilo ?? '')}\n\n## Reglas de imagen (el código comprobará cada prompt ANTES de generar)\n${describirReglas(c.reglas)}\n\n## Por qué se vuelve a generar la imagen\nUn revisor externo opinó sobre la pieza y el curador aceptó que la imagen debe cambiar (${String(ra.razon ?? 'sin razón escrita')}). Opinión del revisor (es una mirada distinta, no una orden):\n${String(c.art('fichas_externas')?.opinion ?? '')}\n\n## Tu trabajo\nPropones 2 o 3 prompts de imagen NUEVOS y distintos de los anteriores, que atiendan lo que la opinión señala sobre la imagen sin romper las reglas de arriba. En lenguaje natural (sujeto, entorno, luz, cámara, estilo). Cada prompt debe cubrir TODO lo obligatorio y no nombrar nada de lo prohibido sin negarlo. No escribas tamaño, proporción ni parámetros. No nombres marcas, fotógrafos ni personas reales. Es la ÚNICA re-imagen de este encargo.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    case 'decide_imagen': {
      esquema = 'resolucion_solo.v1'
      const fin = c.art('imagen_final') ?? {}
      images = fin.url ? [String(fin.url)] : []
      task = `${base}\n## Tu dirección visual\n${String(c.art('visual_direction')?.resumen ?? '')}\n\n## La pieza completa (texto e imagen que ves)\n${pieza(c.art('pieza_post'))}\n\n## Opinión libre del revisor externo sobre ESTA pieza (no es una lista de errores ni una orden: es una mirada distinta a la tuya)\n${seccionDeFichas(extra?.fichas ?? [])}\n\n## Tu trabajo\nResponde sobre TU parte (la imagen y la dirección visual): «tomada» si aceptas que la imagen debería cambiar, o «no_tomada» con una línea de razón. Tú decides. Si aceptas y a este encargo todavía le queda su re-imagen, la imagen se vuelve a generar UNA vez (con los mismos controles de siempre); si ya no le queda, se queda la anterior y se declara. No hay otra vuelta.\n\n## Formato de tu respuesta\nSolo este JSON:\n${CONTRATOS_EN_TEXTO[esquema]}`
      return finalizar(task)
    }
    default:
      return finalizar(`${base}\n(paso sin plantilla de tarea: ${clave})`)
  }
}

export const FUNCION_DEL_MANUAL = 'lo vigente: identidad, voz y reglas de la marca (es la norma; manda si hay contradicción)'
export const FUNCION_DEL_PLAN = 'aspiración: lo que el cliente quiere lograr; no es un hecho ya cumplido'
export const FUNCION_DEL_BRIEF = 'el encargo concreto de esta pieza'
export const FUNCION_DEL_PORTERO = 'hechos que reunió el portero del cliente (datos, precios, fotos); pueden estar incompletos'
/** el resumen del encargo sale SOLO del brief; lo que el brief no dice no se inventa */
// 16-nov · Sprint 1 · Mejora 1 · la jefatura recibe el OBJETIVO de la pieza (el de la hoja); el mensaje queda solo para los partes viejos que no lo traen
export const resumenDelEncargo = (b: ContextoDePedido['brief']): ResumenDelEncargo => ({ red: b.red, formato: b.formato, que_es: b.que_es, objetivo: b.objetivo || b.mensaje, llamado: b.llamado })

/** lo que el revisor externo recibe de la sala 1: la pieza, su imagen y el cerebro del cliente que lee la sala (manual, plan, brief, lo del portero). Nada del hilo ni de las fichas: esta función no los recibe. */
export function contextoDelRevisor(c: ContextoDePedido): { pieza: string; imagenes: string[]; contexto: ContextoDelRevisor[]; encargo: ResumenDelEncargo } {
  const fin = c.art('imagen_final') ?? {}
  return {
    pieza: pieza(c.art('pieza_post')),
    encargo: resumenDelEncargo(c.brief),
    imagenes: fin.url ? [String(fin.url)] : [],
    contexto: [
      { titulo: 'Manual de marca del cliente', funcion: FUNCION_DEL_MANUAL, texto: recortaManual(c.fuentes.manual_texto) },
      { titulo: 'Plan de trabajo del cliente', funcion: FUNCION_DEL_PLAN, texto: c.fuentes.plan_texto ? recortaManual(c.fuentes.plan_texto) : '' },
      { titulo: 'El brief de este entregable', funcion: FUNCION_DEL_BRIEF, texto: c.brief.texto },
      { titulo: 'Lo que reunió el portero', funcion: FUNCION_DEL_PORTERO, texto: String(c.art('material_portero')?.texto ?? '') },
    ],
  }
}
const recortaManual = (t: string) => recorta(t, TOPE_REAL_DEL_PEDIDO)

/**
 * 19-nov · ADENDA 1 · P2b (CC5): el RESUMEN DEL ENCARGO como un documento más del jefe de la pieza (red, formato, qué es, objetivo, llamado).
 * Antes existía pero no viajaba: el jefe juzgaba sin saber para qué red ni con qué objetivo era la pieza. Lo que la hoja no dice, se dice.
 */
export const FUNCION_DEL_RESUMEN = 'para qué red, en qué formato y con qué objetivo es esta pieza'
export function contextoDelEncargo(r: ResumenDelEncargo): ContextoDelRevisor {
  const l = (k: string, v: string | undefined) => `- ${k}: ${(v ?? '').trim() || '(la hoja no lo dice)'}`
  return { titulo: 'El resumen del encargo', funcion: FUNCION_DEL_RESUMEN, texto: [l('red', r.red), l('formato', r.formato), l('qué es', r.que_es), l('objetivo', r.objetivo), l('llamado', r.llamado), ...(r.publico ? [l('público', r.publico)] : [])].join('\n') }
}

/** 19-nov · ADENDA 1 · P2b: el resumen va al jefe SOLO si el encargo trae la hoja; sin ella no se inventa uno («(la hoja no lo dice)» en todo) */
export const resumenParaElJefe = (hoja: ContextoDePedido['brief'] | null | undefined): ContextoDelRevisor[] => (hoja ? [contextoDelEncargo(resumenDelEncargo(hoja))] : [])
