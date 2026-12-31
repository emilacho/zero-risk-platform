/**
 * EL TRADUCTOR DEL GUION · parte 2 del brazo de video (31-oct · orden «construir todo antes de probar»). Pasa el GUION que integra la dirección creativa de la mesa
 * (Markdown con una convención ligera, como la pieza de láminas) a lo que el brazo de video entiende: planos con segundos, qué se ve en cada uno, la foto propia de
 * referencia, el audio, y el pie y las etiquetas de la publicación.
 *  · Un largo NUNCA rechaza: queda un aviso y la duración se encaja en lo aprobado (dato de la plantilla; sin él, lo que admite el modelo).
 *  · Como máximo UNA pregunta a la dirección por pieza (la misma regla que el traductor de láminas); si aun así no se entiende, el texto completo va a la jefatura.
 *  · Convención: `## Plano 1 · 0–3 s` + líneas `Se ve:`, `Movimiento:`, `Texto en pantalla:`, `Foto: foto:<id> | ninguna`; luego `## Audio`, `## Pie`, `## Etiquetas`, `## Citas`.
 * Puro: sin base, sin red, sin modelo.
 */
import { fichaPorOmision } from '../../video/parametros'
import { lineaDeAudio } from './audio-del-clip'
import { esNotaDelDirector, limpiarPie, limpiarTexto, notasEnCursiva } from '../mesa/traductor'
import { faltasDeLasPistas, leerPuntoDeLuz, leerSujeto, sujetoValido, type MovimientoDelSujeto, type PuntoDeLuz } from './pistas'
import { escaleraDeclarada, faltasDeLaEscalera, leerEscalera, leerTension, lineasDeLaEscalera, type EscaleraDeLaPieza, type EscaleraLeida, type TensionDelPlano } from './escalera'

/**
 * 16-nov · Sprint 2 · S2-1 (CC1) · HOJA DE PLANOS · los roles que un plano cumple en la historia (método rea-video, reescrito). Es una GUÍA para la mesa, no una
 * lista cerrada: un rol que no está aquí se conserva tal cual lo escribió la dirección (sin aviso). Sirve para que la mirada y la jefatura juzguen cada plano contra
 * lo que tenía que hacer, no contra las tomas de la fila.
 */
// 17-nov · la lista es UNA: la de la biblioteca de planos de CC4 (S2-2); aquí solo se re-exporta para quien la importaba del guion
import { ROLES_DEL_PLANO } from './biblioteca'
import type { TipoDeElemento } from './kit'
import { avisoDeDiseno, leerTextoEnPantalla } from './texto-en-pantalla'
import { leerEfectos, type EfectoDelPlano } from './efectos'
import { avisosDelEstilo, leerEstilo, leerSello, type EstiloDeLaHoja } from './estilos'
import { efectosDelPlano, type EfectoDelPlano as EfectoDeSonido } from './sonido'
import { revisarEscena, type EscenaDelPlano } from './ensayo-3d'
import { esSerie, faltasDeLaSerie, leerEtapa, leerSerie, type EtapaDelPlano, type SerieDeEtapas } from './serie'
import { esSonidoDeLosCortes, leerGolpeDelCorte, type PapelDelGolpe } from './golpe-del-corte'
export { ROLES_DEL_PLANO }

/** lo que escribió la dirección → la clave del rol (la misma de la biblioteca de planos de CC4, S2-2) si coincide; si no, el texto tal cual (guía, no lista cerrada) */
export function rolDelPlano(texto: string): string {
  const t = sinTildes(texto).replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const alias: Array<[RegExp, (typeof ROLES_DEL_PLANO)[number]]> = [
    [/^(captar|gancho|enganchar|atrapar)\b/, 'captar'],
    [/^(situar|ubicar|contexto|presentar)\b/, 'situar'],
    [/^(informar|explicar|mostrar)\b/, 'informar'],
    [/^(dar prueba|prueba|demostrar|demostracion)\b/, 'prueba'],
    [/^(giro|sorpresa|revelacion)\b/, 'giro'],
    [/^(conclusion|cierre|cerrar|remate)\b/, 'conclusion'],
    [/^(llamado|llamada|cta|call to action)\b/, 'llamado'],
    [/^(ambiente|atmosfera|clima)\b/, 'ambiente'],
  ]
  return alias.find(([re]) => re.test(t))?.[1] ?? texto.trim()
}

export interface Plano {
  n: number
  /** segundo en que empieza y en que termina (enteros; el último termina en `segundos`) */
  desde: number
  hasta: number
  se_ve: string
  movimiento?: string
  /** el texto que se COMPONE en edición sobre el plano (Sprint 2 · S2-5: lo dibuja el código con la plantilla de marca; la IA no escribe letras) */
  texto_en_pantalla?: string
  /** M4a · 29-nov · cuándo entra y sale el texto, en segundos desde el inicio del plano («entra en s7, sale en s9»); sin esto, todo el plano */
  texto_entra_s?: number
  texto_sale_s?: number
  /** id de una foto PROPIA del cliente que sirve de referencia para este plano */
  foto_id?: string
  /** 18-nov · las OTRAS fotos que nombra el plano («Foto: foto:a, foto:b»): viajan como referencia detrás de la primera */
  fotos_extra?: string[]
  /** 21-dic · M1 (1) · el papel de cada foto que nombra el plano: «foto:<id> (úsala para: … · no copies: …)» · solo lo que la mesa escribió con ese formato */
  papeles_de_las_fotos?: PapelDeLaFoto[]
  // ── Sprint 2 · S2-1 · la hoja de planos (todo opcional: el traductor sigue tolerante; lo que falta se avisa, no se rechaza) ──
  /** el rol del plano en la historia (ver `ROLES_DEL_PLANO`; guía, no lista cerrada) */
  rol?: string
  /** la información NUEVA que da este plano (si no da nada nuevo, sobra) · NO es texto hablado: es una nota de la hoja */
  dice?: string
  /** 29-nov · Sprint 3 · M5 (CC3) · las palabras EXACTAS que dice la voz en off en este plano (se leen tal cual con la voz del cliente); sin campo = el plano no lleva voz.
   *  Solo se pide en la hoja con `limites.video.locucion: true` */
  locucion?: string
  /** 01-dic · M16 C2 (CC3) · el ensayo 3D gris del plano, VERIFICADO (`revisarEscena`); sin campo = el plano no se ensaya. Solo se pide con `limites.video.ensayo_3d: true` */
  ensayo?: EscenaDelPlano
  /** 22-dic · «3D desde foto» (ENCARGO de Lenovo) · el modelo 3D del producto REAL que pide el plano, hecho con su 1.ª foto. Solo se pide con `limites.video.modelo_3d: true` */
  modelo_3d?: ModeloDelPlano
  /** 30-nov · Sprint 3 · M6 (CC3) · los efectos del plano: un papel del kit sonoro del cliente y el segundo DENTRO del plano en que cae (verificado por código).
   *  Solo se pide en la hoja con `limites.video.sonido: true` */
  sonido?: EfectoDeSonido[]
  /** lo que el plano tiene que lograr en quien mira */
  intencion?: string
  /** tamaño de plano: general, medio, primer plano, detalle… */
  tamano?: string
  lente?: string
  luz?: string
  /** ¿sale el producto en cuadro? (true = plano de producto: la foto real del cliente es la vara; false = ambiente: lleva la foto propia que nombre, si es apta · 17-nov) */
  producto?: boolean
  /** cómo termina el cuadro (posición, luz, utilería): el clip siguiente lo repite porque el modelo no ve el anterior */
  estado_final?: string
  /** el pedido de la IMAGEN CLAVE del plano (S2-3 · CC2): qué cuadro dibujar */
  prompt_imagen?: string
  /** el pedido del CLIP desde su imagen clave (S2-4 · CC3): solo movimiento y cámara, el proceso de la acción y su estado final */
  prompt_video?: string
  /** 17-nov · Sprint 3 · T2 · los personajes que salen en el plano (ids de `TraduccionDeGuion.personajes`): su ficha va como referencia del clip */
  personajes?: string[]
  /** Sprint 3 · M4c-2 · los efectos con nombre que pide el plano (`efectos.ts`), sin tope (30-nov · Emilio): solo los del catálogo que no esperan a M12 y traen su dato cuando lo muestran */
  efectos?: EfectoDelPlano[]
  /** 22-dic · Sprint 4 · S4-01 (a) · el movimiento del sujeto, aparte de la cámara: qué hace y sus 3 momentos (anticipa, arranca, frena) en segundos dentro del plano; solo con `limites.video.pistas_del_plano` */
  sujeto?: MovimientoDelSujeto
  /** 22-dic · Sprint 4 · S4-01 (b) · UN punto de luz del plano (fuente, desde dónde, qué ilumina); solo con `limites.video.pistas_del_plano` */
  punto_de_luz?: PuntoDeLuz
  /** 22-dic · M10 (b) · la etapa del plano en la serie de la hoja («Etapa: k de N · lo que cambia»); solo con `limites.video.serie_por_etapas` */
  etapa?: EtapaDelPlano
  /** 22-dic · Sprint 4 · S4-03 (e) · la tensión del plano (sube, se mantiene, se suelta): la curva de la pieza; solo con `limites.video.escalera_de_la_historia` */
  tension?: TensionDelPlano
  /** 22-dic · Sprint 3 · M10 (c) · «Continúa: sí»: la escena sigue sin corte desde el plano anterior; su clip arranca del último cuadro REAL de ese plano (`continuidad.ts`) · solo con `limites.video.ultimo_cuadro_continua` · lo lee `pedidosPorPlano` */
  continua?: true
}

/**
 * 17-nov · Sprint 3 · T2 · un PERSONAJE de la pieza (herramienta opcional: la mesa decide si la pieza lleva personajes · Emilio 11:58 «nada obligatorio»).
 * Su ficha son las imágenes que lo muestran: fotos propias del cliente que lo nombran (una persona real, solo con su permiso registrado) o, si no hay,
 * la imagen clave del primer plano donde sale. Ver `ficha.ts`.
 */
export interface PersonajeDeLaHoja {
  /** la clave del personaje (su nombre sin tildes ni espacios): la usan los planos */
  id: string
  /** el nombre tal como lo escribió la mesa */
  nombre: string
  /** cómo es (rasgos, ropa, edad): va al pedido de cada clip donde sale */
  descripcion?: string
  /** fotos propias del cliente que lo muestran */
  fotos_ids: string[]
  /** 18-nov · la mesa lo marcó «creación nueva»: NO es un personaje real del cliente; sus fotos (si trae) son la BASE de estilo, no «es este» */
  creacion_nueva?: boolean
  /** 29-nov · M2 · qué es: un personaje (sin dato), o un producto o un lugar CREADO para la pieza que vuelve en varios planos («Tipo: lugar») */
  tipo?: TipoDeElemento
}

export interface TraduccionDeGuion {
  /** false = no se pudo traducir: el texto completo va a la jefatura y la pieza se cierra marcada */
  ok: boolean
  pregunta?: string
  motivo?: string
  planos: Plano[]
  /** duración total del video (dentro de lo aprobado por la plantilla) */
  segundos: number
  audio: string
  pie_de_foto: string
  hashtags: string[]
  /** las fotos de referencia en el orden de los planos, sin repetir */
  fotos_ids: string[]
  avisos: string[]
  /** 17-nov · Sprint 3 · T2 · los personajes de la pieza (solo si la mesa escribió la sección «## Personajes») */
  personajes?: PersonajeDeLaHoja[]
  /** 18-nov · Sprint 3 · T5 tramo 3 · la mesa pidió subtítulos (sección «## Subtítulos»: sí, con su energía). Sin la sección, o con «no», no van: nunca se ponen por defecto */
  subtitulos?: { energia: import('./subtitulos').EnergiaDeSubtitulos; /** el idioma de la voz (ISO de dos letras) si la mesa lo escribió; si no, la transcripción va en español y se avisa */ idioma?: string; /** 31-dic · S4-03 (g) · «Estilo: en caja» (formato explicador); se dibuja solo con `limites.video.formato_explicador` */ estilo?: 'en_caja' }
  /** 29-nov · Sprint 3 · M1 · lo que no cambia en toda la pieza (sección «## Lo que no cambia»), tal cual lo escribió la mesa: va IGUAL en cada imagen clave y cada clip */
  no_cambia?: string
  /** 29-nov · Sprint 3 · M8 · el arco de la pieza (sección «## Estructura»), tal cual lo escribió la mesa */
  estructura?: string
  /** 29-nov · Sprint 3 · M3 · el estilo que eligió la mesa del catálogo (sección «## Estilo»): su clave, su recurso distintivo y en qué planos va */
  estilo?: EstiloDeLaHoja
  /** 22-dic · M10 (b) · la serie por etapas de la hoja (imagen guía, encuadre y luz fijos), COMPLETA; solo con `limites.video.serie_por_etapas` */
  serie?: SerieDeEtapas
  /** 22-dic · Sprint 4 · S4-03 (b, c) · los niveles que declaró la mesa y lo de cada uno (en juego, la pregunta que abre y cierra), completos; solo con `limites.video.escalera_de_la_historia` · lo leen `guionLegible` y la revisión de calidad (solo lo declarado) */
  escalera?: EscaleraDeLaPieza
  /** 30-dic · ORDEN de Emilio (C) · el sonido de los cortes que eligió la propuesta («## Sonido de los cortes»); solo con `limites.video.golpe_en_los_cortes` y los efectos encendidos */
  golpe_del_corte?: PapelDelGolpe
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
interface Seccion { titulo: string; lineas: string[] }

function secciones(md: string): Seccion[] {
  const out: Seccion[] = []
  let cur: Seccion | null = null
  for (const l of String(md ?? '').replace(/\r/g, '').split('\n')) {
    const h = /^\s{0,3}#{1,4}\s+(.*?)\s*#*\s*$/.exec(l)
    if (h) { cur = { titulo: h[1].trim(), lineas: [] }; out.push(cur) } else if (cur) cur.lineas.push(l)
  }
  return out
}

const esPlano = (t: string) => /^(plano|toma|escena|shot|cuadro)\b/i.test(sinTildes(t).trim()) || /\b\d+\s*[–-]\s*\d+\s*s\b/.test(t)
const esAudio = (t: string) => /^(audio|sonido|m[uú]sica)\b/i.test(t.trim())
const esPie = (t: string) => /^(pie( de foto)?|caption|texto de publicaci[oó]n|descripci[oó]n)\b/i.test(t.trim())
const esEtiquetas = (t: string) => /^(etiquetas|hashtags)\b/i.test(t.trim())
/** 17-nov · Sprint 3 · T2 · «## Personajes» (la lista) o «## Personaje · Ana» (uno por sección) */
const esPersonajes = (t: string) => /^(personajes?|reparto|elenco)\b/.test(sinTildes(t).trim())
const esSubtitulos = (t: string) => /^(subtitulos?|captions?)\b/.test(sinTildes(t).trim())
/** 29-nov · Sprint 3 · M1 · «## Lo que no cambia»: lo invariable de la pieza (lugar, luz, paleta, rasgos fijos del producto, la regla general). El código lo copia igual en cada imagen y cada clip */
/** 29-nov · Sprint 3 · M3 · «## Estilo»: la receta del catálogo que eligió la mesa (o «manual») */
const esEstilo = (t: string) => /^(estilo|estilo visual)\b/.test(sinTildes(t).trim())
const esLoQueNoCambia = (t: string) => /^(lo que no cambia|lo fijo|constantes)\b/.test(sinTildes(t).trim())
/** 29-nov · Sprint 3 · M8 · «## Estructura»: los bloques con sus segundos, la apertura, el momento clave, el cierre y el sello. Se guarda tal cual. Hoy sirve para que la mesa piense el arco; nadie la lee después (revisarla contra los planos es trabajo aparte · obs. de CC6 a #1299) */
const esEstructura = (t: string) => /^(estructura|arco)\b/.test(sinTildes(t).trim())
/** 18-nov · T5 tramo 3 · «## Subtítulos» → «sí · Energía: alta|conversacion|calma» o «no». Solo un «sí» explícito los pide */
export function leerSubtitulos(lineas: string[]): TraduccionDeGuion['subtitulos'] {
  const texto = sinTildes(lineas.join(' ')).replace(/[*_`]/g, ' ').trim()
  if (!/^(si|yes)\b/.test(texto)) return undefined
  const e = /\benergia\s*:?\s*(alta|conversacion|calma)\b/.exec(texto)
  const i = /\bidioma\s*:?\s*([a-z]{2})\b/.exec(texto)
  // 31-dic · S4-03 (g) · el estilo «en caja» del formato explicador (si no lo dice, el de siempre)
  const caja = /\bestilo\s*:?\s*en\s+caja\b/.test(texto)
  return { energia: e ? (e[1] as 'alta' | 'conversacion' | 'calma') : 'conversacion', ...(i ? { idioma: i[1] } : {}), ...(caja ? { estilo: 'en_caja' as const } : {}) }
}

type CampoDelPlano = 'modelo_3d' | 'se_ve' | 'movimiento' | 'texto_en_pantalla' | 'foto' | 'rol' | 'dice' | 'intencion' | 'tamano' | 'lente' | 'luz' | 'producto' | 'estado_final' | 'prompt_imagen' | 'prompt_video' | 'personajes' | 'locucion' | 'sonido' | 'efecto' | 'ensayo' | 'tension' | 'continua' | 'sujeto' | 'punto_de_luz'
const CAMPOS: Array<[RegExp, CampoDelPlano]> = [
  [/^(se ve|imagen|descripcion|accion|escena|visual|que se ve)$/, 'se_ve'],
  [/^(movimiento|camara|camara y movimiento|ritmo|movimiento de camara)$/, 'movimiento'],
  [/^(texto en pantalla|texto|rotulo|sobreimpreso|texto compuesto|texto que se compone)$/, 'texto_en_pantalla'],
  [/^(foto|referencia|foto de referencia|foto propia|foto ancla)$/, 'foto'],
  // Sprint 2 · S2-1 · la hoja de planos
  [/^(rol|rol en la historia|funcion|funcion del plano)$/, 'rol'],
  [/^(dice|que dice|informacion nueva|que informacion nueva da|aporta)$/, 'dice'],
  [/^(intencion|objetivo del plano|lo que logra)$/, 'intencion'],
  [/^(tamano|tamano de plano|plano|encuadre)$/, 'tamano'],
  [/^(lente|optica|objetivo de camara)$/, 'lente'],
  [/^(luz|iluminacion)$/, 'luz'],
  // 22-dic · S4-01 (a, b) · las pistas del plano (solo se leen con `limites.video.pistas_del_plano`)
  [/^(sujeto|movimiento del sujeto)$/, 'sujeto'],
  [/^(punto de luz|fuente de luz)$/, 'punto_de_luz'],
  // 22-dic · S4-03 (e) · la tensión del plano (solo se lee con `limites.video.escalera_de_la_historia`)
  [/^(tension|tension del plano)$/, 'tension'],
  // 22-dic · M10 (c) · la escena sigue del plano anterior (solo se lee con `limites.video.ultimo_cuadro_continua`)
  [/^(continua|continua la escena)$/, 'continua'],
  [/^(producto|sale el producto|producto en cuadro)$/, 'producto'],
  [/^(estado final|termina|termina en|como termina|continuidad)$/, 'estado_final'],
  [/^(prompt de imagen|prompt imagen|imagen clave|pedido de imagen)$/, 'prompt_imagen'],
  [/^(prompt de video|prompt video|pedido de video|prompt del clip)$/, 'prompt_video'],
  // Sprint 3 · T2 · quién sale en el plano (su ficha va al clip)
  [/^(personajes?|quien sale|quienes salen|salen|reparto)$/, 'personajes'],
  // 29-nov · Sprint 3 · M5 · la voz en off del plano (texto literal; «Dice» sigue siendo la información nueva, no se lee)
  [/^(locucion|voz en off|texto de la voz|lo que dice la voz|narracion)$/, 'locucion'],
  // 30-nov · Sprint 3 · M6 · los efectos de SONIDO del plano (papeles del kit sonoro; la música y el «## Audio» de la pieza son aparte).
  //   «Efecto» a secas es de M4c (el efecto con nombre de edición): aquí solo «efectos de sonido».
  [/^(sonido|sonidos|efectos? de sonido|sfx)$/, 'sonido'],
  // Sprint 3 · M4c · el efecto con nombre del plano (catálogo en `efectos.ts`)
  [/^(efecto|efecto con nombre|efecto de edicion)$/, 'efecto'],
  // 01-dic · M16 C2 · el ensayo 3D gris del plano (la escena en JSON; la verifica `revisarEscena`)
  [/^(ensayo|ensayo 3d|ensayo gris|ensayo 3d gris|previs)$/, 'ensayo'],
  // 22-dic · «3D desde foto» · el modelo 3D del producto real del plano
  [/^(modelo 3d|modelo 3d del producto|3d desde foto|objeto 3d)$/, 'modelo_3d'],
]

/** «sí», «si», «yes», «true» → true · «no», «false» → false · otra cosa → sin dato (no se adivina) */
function leerSiNo(v: string | undefined): boolean | undefined {
  const t = sinTildes(String(v ?? '').replace(/[`*]/g, '')).trim()
  if (/^(si|yes|true|sale|aparece)\b/.test(t)) return true
  if (/^(no|false|ninguno)\b/.test(t)) return false
  return undefined
}

/** la etiqueta de un campo del plano al principio de un trozo («Lente: 85 mm») o null */
function campoAlPrincipio(t: string): CampoDelPlano | null {
  const m = /^\*{0,2}([^:*\n]{2,40}?)\*{0,2}\s*:/.exec(t.trim())
  if (!m) return null
  const nombre = sinTildes(m[1]).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  return CAMPOS.find(([re]) => re.test(nombre))?.[1] ?? null
}

/** Sprint 2 · S2-1 · «Tamaño: detalle · Lente: 85 mm · Luz: lateral» → tres líneas. Solo se parte donde lo que sigue al «·» es OTRO campo del plano (un «·» dentro de «Se ve» no se toca) */
function partirCamposEnLinea(l: string): string[] {
  const trozos = l.split(/\s+·\s+/)
  if (trozos.length < 2 || !campoAlPrincipio(trozos[0])) return [l]
  const out = [trozos[0]]
  for (const t of trozos.slice(1)) { if (campoAlPrincipio(t)) out.push(t); else out[out.length - 1] += ` · ${t}` }
  return out
}

/** 22-dic · «3D desde foto» · para qué se pide el modelo: girar, aparecer, desarmarse en pantalla, o ir en el ensayo en vez del bloque gris */
export const USOS_DEL_MODELO_3D = ['gira', 'aparece', 'explota', 'ensayo'] as const
export type UsoDelModelo3d = (typeof USOS_DEL_MODELO_3D)[number]
export interface ModeloDelPlano {
  /** qué objeto del cliente («la botella», «el casco») */
  objeto: string
  uso: UsoDelModelo3d
  /** la foto REAL del producto con la que se hace (la 1.ª del plano): la IA no inventa el producto */
  foto_id: string
}

/**
 * 22-dic · «3D desde foto» (ENCARGO de Lenovo) · el modelo 3D que pide el plano: «la botella · uso: gira».
 * Se hace con la foto real del producto: la 1.ª foto de un plano de PRODUCTO. Sin ella no hay modelo y se dice por qué. Un uso que no está en la lista no se adivina.
 * Sin «uso», va al ensayo (lo más barato de usar: el modelo ya está hecho). Nunca frena la hoja.
 */
export function leerModelo3dDelPlano(crudo: string, n: number, p: { producto?: boolean; foto_id?: string }): { modelo: ModeloDelPlano | null; avisos: string[] } {
  const v = limpiarTexto(String(crudo ?? '').replace(/[`*]/g, ''))
  if (!v || SIN_ENSAYO.test(sinTildes(v).toLowerCase())) return { modelo: null, avisos: [] }
  const m = /^(.*?)\s*(?:·|,|;|\|)?\s*\buso\s*:\s*(.+)$/i.exec(v)
  const objeto = (m ? m[1] : v).replace(/[\s·,;|-]+$/, '').trim()
  const usoCrudo = m ? sinTildes(m[2]).toLowerCase().trim() : 'ensayo'
  const uso = USOS_DEL_MODELO_3D.find((u) => usoCrudo === u)
  if (!objeto) return { modelo: null, avisos: [`plano ${n}: el modelo 3D no dice qué objeto y el plano sale sin modelo`] }
  if (!uso) return { modelo: null, avisos: [`plano ${n}: el modelo 3D de «${objeto}» pide el uso «${usoCrudo}», que no es ninguno de ${USOS_DEL_MODELO_3D.join(', ')}: el plano sale sin modelo`] }
  if (p.producto !== true) return { modelo: null, avisos: [`plano ${n}: el modelo 3D de «${objeto}» se hace con la foto real del producto y este plano no es de producto («Producto: sí»): sale sin modelo`] }
  if (!p.foto_id) return { modelo: null, avisos: [`plano ${n}: el modelo 3D de «${objeto}» se hace con la foto real del producto y el plano no trae foto: sale sin modelo`] }
  return { modelo: { objeto, uso, foto_id: p.foto_id }, avisos: [] }
}

/** 01-dic · M16 C2 · «Ensayo 3D: ninguno» (o vacío) = el plano no se ensaya */
export const SIN_ENSAYO = /^(ninguno|ninguna|no|nada|sin ensayo|n\/a|-+|—|–)$/
/**
 * 01-dic · M16 C2 (CC3) · el ensayo de un plano: la escena en JSON que escribió la mesa, revisada por `revisarEscena` con el número del plano (lo pone el código:
 * la mesa no tiene que repetirlo, y uno distinto no cuela). Lo que no pasa la revisión no se usa y se dice por qué; nunca frena la hoja.
 */
export function leerEnsayoDelPlano(crudo: string, n: number): { escena: EscenaDelPlano | null; avisos: string[] } {
  const v = crudo.trim().replace(/^`+(?:json)?|`+$/g, '').trim()
  if (!v || SIN_ENSAYO.test(v.toLowerCase())) return { escena: null, avisos: [] }
  const ini = v.indexOf('{'), fin = v.lastIndexOf('}')
  if (ini < 0 || fin < ini) return { escena: null, avisos: [`plano ${n}: el ensayo 3D no trae la escena en JSON y el plano sale sin ensayo`] }
  let datos: unknown
  try { datos = JSON.parse(v.slice(ini, fin + 1)) } catch { return { escena: null, avisos: [`plano ${n}: el ensayo 3D no es un JSON válido y el plano sale sin ensayo`] } }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return { escena: null, avisos: [`plano ${n}: el ensayo 3D no es una escena y el plano sale sin ensayo`] }
  const r = revisarEscena({ ...(datos as Record<string, unknown>), plano: n }, [n])
  return r.ok ? { escena: r.escena, avisos: [] } : { escena: null, avisos: [`plano ${n}: el ensayo 3D no se usa (${r.errores.join('; ')})`] }
}

/** 29-nov · Sprint 3 · M5 · lo que se dice que el plano NO lleva voz (no se lee en voz alta) */
export const SIN_VOZ = /^(ninguna?|no|nada|sin voz|sin locucion|vacio|silencio|n\/a|-+|—|–)$/
/** la locución de un plano, lista para leer: sin comillas alrededor, en una línea. Como el texto en pantalla (28-nov): las notas en cursiva se quitan
 *  y se avisan (`notas`); si el campo entero es una nota del director, no se lee (`nota`) */
export function locucionDelPlano(v: string | undefined): { texto: string | null; nota: boolean; notas: string[] } {
  if (v === undefined) return { texto: null, nota: false, notas: [] }
  const notas = notasEnCursiva(v)
  // 29-nov · 🟡 de CC6 (#1300) · en la voz, una indicación se DICE: también la cursiva sin paréntesis («*tono cálido, pausa*», «_más lento_») es del director
  const limpio = limpiarTexto(v).replace(CURSIVA_SIN_PARENTESIS, (m) => { notas.push(m.trim()); return ' ' }).replace(/\s{2,}/g, ' ').trim()
  const t = sinComillasDeAlrededor(limpio)
  if (!t || SIN_VOZ.test(sinTildes(t).replace(/[.()]/g, '').trim())) return { texto: null, nota: false, notas }
  if (esNotaDelDirector(t) || VARIANTES_DE_LOCUCION.test(t)) return { texto: null, nota: true, notas }
  return { texto: t, nota: false, notas }
}

/** un tramo en cursiva de un solo asterisco o guion bajo (las negritas `**` ya las quitó `limpiarTexto`) */
const CURSIVA_SIN_PARENTESIS = /(?<![*\w])[*_](?=\S)[^*_\n]+?(?<=\S)[*_](?![*\w])/g
/** «Opción A: … / Opción B: …», «Versión 1: …», «Alternativa B) …»: la mesa no decidió; no se lee ninguna */
const VARIANTES_DE_LOCUCION = /\b(opci[oó]n|alternativa|versi[oó]n)\s+[a-z0-9]\b\s*[:.)–-]/i
const PAREJA_DE_COMILLAS: Record<string, string> = { '«': '»', '"': '"', '“': '”', "'": "'", '‘': '’' }
/** 29-nov · 🟡 de CC6 (#1300) · quita las comillas de alrededor SOLO si son pareja y no hay otra comilla de esa pareja adentro («Ven» y «prueba» queda igual) */
function sinComillasDeAlrededor(t: string): string {
  const m = /^(["'«“‘])([\s\S]*)(["'»”’])$/.exec(t)
  if (!m || PAREJA_DE_COMILLAS[m[1]] !== m[3] || m[2].includes(m[1]) || m[2].includes(m[3])) return t
  return m[2].trim()
}

function campos(lineas: string[]): Record<string, string> {
  const r: Record<string, string> = {}
  let actual: string | null = null
  for (const raw of lineas.flatMap((x) => partirCamposEnLinea(x))) {
    const l = raw.replace(/^\s*[-*•]\s+/, '').trimEnd()
    const m = /^\*{0,2}([^:*\n]{2,40}?)\*{0,2}\s*:\s*\*{0,2}\s*(.*)$/.exec(l)
    const nombre = m ? sinTildes(m[1]).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() : ''
    const tipo = CAMPOS.find(([re]) => re.test(nombre))?.[1]
    if (m && tipo) { actual = tipo; r[tipo] = (r[tipo] ? r[tipo] + '\n' : '') + m[2].trim(); continue }
    if (m) { actual = null; continue } // otra etiqueta: no es un campo del plano
    if (actual && l.trim()) r[actual] += '\n' + l.trim()
    else if (!actual && l.trim()) r.suelto = (r.suelto ? r.suelto + '\n' : '') + l.trim()
  }
  return r
}

/** «0–3 s», «0-3s», «de 3 a 8 s» en el título del plano */
/** 18-nov · hallazgo 1 de la ingeniería inversa de un reel (CC7): la mesa escribe medios segundos («0–2.5 s», «2,5–5 s»); antes solo se leían enteros y
 *  «2.5–5 s» se leía 5–5 (descartado) → el guion caía al mínimo con avisos de ritmo falsos. Punto o coma decimal. */
export function tiempos(titulo: string): { desde: number; hasta: number } | null {
  const m = /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*(?:[–-]|a)\s*(\d+(?:[.,]\d+)?)\s*s\b/i.exec(titulo)
  if (!m) return null
  const a = Number(m[1].replace(',', '.')), b = Number(m[2].replace(',', '.'))
  return Number.isFinite(a) && Number.isFinite(b) && b > a ? { desde: a, hasta: b } : null
}

function hashtagsDe(lineas: string[]): string[] {
  const vistos = new Set<string>()
  const out: string[] = []
  for (const h of (lineas.join(' ').match(/#[\p{L}\p{N}_]+/gu) ?? [])) { const k = h.toLowerCase(); if (!vistos.has(k)) { vistos.add(k); out.push(h) } }
  return out
}

function leerFoto(texto: string | undefined): string | undefined {
  const t = String(texto ?? '').replace(/`/g, '').replace(/\*\*/g, '').trim()
  if (!t || /^(ninguna|sin foto|no)\b/i.test(t)) return undefined
  const f = /^(?:foto(?: propia)?|real|referencia)?\s*[:·-]?\s*([A-Za-z0-9_.-]{4,80})/i.exec(t)
  return f ? f[1] : undefined
}

/** la clave de un personaje: su nombre sin tildes, en minúsculas y con guiones */
export const idDelPersonaje = (nombre: string): string => sinTildes(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

/** 21-dic · M1 (1) · para qué se usa una foto del cliente en un plano y qué NO se copia de ella */
export interface PapelDeLaFoto { foto_id: string; para: string; no_copiar: string }

/** 21-dic · M1 (1) · «foto:abc (úsala para: el lugar y la luz · no copies: la gente)» → [{ foto_id: 'abc', para: 'el lugar y la luz', no_copiar: 'la gente' }] · sin los dos, no hay papel */
export function leerPapelesDeLasFotos(texto: string | undefined): PapelDeLaFoto[] {
  const out: PapelDeLaFoto[] = []
  for (const m of String(texto ?? '').replace(/`/g, '').matchAll(/\bfoto:\s*([A-Za-z0-9_.-]{4,80})\s*\(([^)]*)\)/gi)) {
    const r = /^\s*[uú]sala\s+(?:solo\s+)?para\s*:\s*(.+?)\s*·\s*no\s+copies\s*:\s*(.+?)\s*$/i.exec(m[2])
    const para = r ? limpiarTexto(r[1]) : '', no_copiar = r ? limpiarTexto(r[2]) : ''
    if (para && no_copiar && !out.some((x) => x.foto_id === m[1])) out.push({ foto_id: m[1], para, no_copiar })
  }
  return out
}

/**
 * 21-dic · M1 (1)(5) · lo que la hoja debe traer con `limites.video.pedido_como_el_video` (decisión de Emilio 21:21Z; Lenovo 22:30Z: el bloque fijo también con un solo plano):
 * cada foto que nombra un plano, con su papel (para qué se usa y qué no se copia), y «## Lo que no cambia». Devuelve una frase por falta (vacío = cumple).
 */
export function faltasDelPedidoComoElVideo(planos: Array<Pick<Plano, 'n' | 'foto_id' | 'fotos_extra' | 'papeles_de_las_fotos'>>, noCambia: string): string[] {
  const out: string[] = []
  const sinPapel = planos.filter((p) => [p.foto_id, ...(p.fotos_extra ?? [])].some((id) => id && !(p.papeles_de_las_fotos ?? []).some((x) => x.foto_id === id))).map((p) => p.n)
  if (sinPapel.length) out.push(`En ${sinPapel.length === 1 ? 'el plano' : 'los planos'} ${sinPapel.join(', ')} hay una foto sin su papel: escribe cada una como «foto:<id> (úsala para: … · no copies: …)».`)
  if (!noCambia.trim()) out.push('Falta «## Lo que no cambia»: es obligatorio, también con un solo plano.')
  return out
}

/** «foto:abc, foto:def y foto:ghi» → ['abc', 'def', 'ghi'] (sin repetir; «ninguna» → []) */
function leerFotos(texto: string | undefined): string[] {
  const out: string[] = []
  // 18-nov · con el formato «foto:<id>» (la mesa agrega «· por qué»): solo cuentan los ids con su rótulo; sin rótulo, la lectura de siempre
  const rotuladas = [...String(texto ?? '').replace(/`/g, '').matchAll(/\bfoto:\s*([A-Za-z0-9_.-]{4,80})/gi)].map((m) => m[1])
  if (rotuladas.length) { for (const f of rotuladas) if (!out.includes(f)) out.push(f); return out }
  for (const t of String(texto ?? '').split(/\s*(?:,|;|\by\b|\s·\s)\s*/)) { const f = leerFoto(t); if (f && !out.includes(f)) out.push(f) }
  return out
}

/** el texto de un personaje sin la parte «Fotos: …» → su descripción y sus fotos */
function descripcionYFotos(texto00: string): { descripcion: string; fotos_ids: string[]; creacion_nueva: boolean; tipo?: TipoDeElemento } {
  // 29-nov · M2 · «Tipo: lugar | producto | personaje» (solo con su rótulo: una descripción que diga «producto» no cambia el tipo)
  const t = /(?:^|[\s·(,;-])\*{0,2}tipo\*{0,2}\s*:\s*(personaje|producto|lugar)\b\s*[·,;)]?/i.exec(texto00)
  const tipo = t ? (t[1].toLowerCase() as TipoDeElemento) : undefined
  const texto0 = t ? texto00.replace(t[0], ' ') : texto00
  // 18-nov · «creación nueva · basada en foto:<id>» (formato de CC2): la marca se guarda aparte y no queda en la descripción
  const creacion_nueva = /creaci[oó]n\s+nueva/i.test(texto0)
  const texto = texto0.replace(/\bcreaci[oó]n\s+nueva\b\s*[:·,-]?\s*/gi, '').replace(/\bbasad[oa]\s+en\s+(?=foto)/gi, '')
  const m = /(?:^|[\s·(,;-])\*{0,2}(?:fotos?(?: propias?)?|referencias?)\*{0,2}\s*:\s*([^)\n]*)\)?/i.exec(texto)
  const fotos_ids = m ? leerFotos(m[1]) : []
  const resto = m ? texto.slice(0, m.index) + texto.slice(m.index + m[0].length) : texto
  const descripcion = limpiarTexto(resto.replace(/\(\s*\)/g, '').replace(/[\s·(,;-]+$/, ''))
  return { descripcion, fotos_ids, creacion_nueva, ...(tipo ? { tipo } : {}) }
}

/**
 * 17-nov · Sprint 3 · T2 · los personajes de la pieza. Dos formas (la mesa escoge; ninguna es obligatoria):
 *  · «## Personajes» con una línea por personaje: «- Ana: mujer de 40 años, delantal verde · Fotos: foto:abc, foto:def»;
 *  · «## Personaje · Ana» con «Descripción: …» y «Fotos: …».
 * Un nombre repetido se une al primero. Puro.
 */
export function leerPersonajes(ss: Array<{ titulo: string; lineas: string[] }>): PersonajeDeLaHoja[] {
  const out: PersonajeDeLaHoja[] = []
  const agregar = (nombre: string, descripcion: string, fotos_ids: string[], creacion_nueva = false, tipo?: TipoDeElemento) => {
    const n = limpiarTexto(nombre.replace(/[*`_]/g, '')).trim()
    const id = idDelPersonaje(n)
    if (!id) return
    const ya = out.find((x) => x.id === id)
    if (ya) { if (!ya.descripcion && descripcion) ya.descripcion = descripcion; for (const f of fotos_ids) if (!ya.fotos_ids.includes(f)) ya.fotos_ids.push(f); if (creacion_nueva) ya.creacion_nueva = true; if (tipo && !ya.tipo) ya.tipo = tipo; return }
    out.push({ id, nombre: n, ...(descripcion ? { descripcion } : {}), fotos_ids, ...(creacion_nueva ? { creacion_nueva: true } : {}), ...(tipo ? { tipo } : {}) })
  }
  for (const s of ss) {
    if (!esPersonajes(s.titulo)) continue
    const unico = /^\s*(?:personaje|reparto|elenco)\s*[·:\-–—]\s*(.+)$/i.exec(s.titulo)
    if (unico) {
      const texto = s.lineas.map((l) => l.replace(/^\s*[-*•]\s+/, '').trim()).filter(Boolean)
      const desc = texto.map((l) => l.replace(/^\*{0,2}(descripci[oó]n|c[oó]mo es|rasgos|aspecto)\*{0,2}\s*:\s*/i, '')).join(' · ')
      const { descripcion, fotos_ids, creacion_nueva, tipo } = descripcionYFotos(desc)
      agregar(unico[1], descripcion, fotos_ids, creacion_nueva, tipo)
      continue
    }
    for (const raw of s.lineas) {
      const l = raw.replace(/^\s*[-*•]\s+/, '').trim()
      const m = /^\*{0,2}([^:*—–\n]{1,40}?)\*{0,2}\s*(?::|—|–| - )\s*(.*)$/.exec(l)
      if (!m || /^(fotos?|referencias?|descripci[oó]n)$/i.test(m[1].trim())) continue
      const { descripcion, fotos_ids, creacion_nueva, tipo } = descripcionYFotos(m[2])
      agregar(m[1], descripcion, fotos_ids, creacion_nueva, tipo)
    }
  }
  return out
}

/**
 * 22-dic · M16 (A) · CC4 · decisión de Emilio 21-dic («figuras simples de color por personaje + lámina + prompt que enlaza figura→referencia»):
 * a qué personaje DEL PLANO corresponde una figura del ensayo, por lo que la mesa escribió en `es` · la misma clave que la línea «Personajes:»
 * (sin tildes ni espacios), con o sin el artículo de adelante («el mesero» = «Mesero») · ninguno o más de uno → null (no se adivina). Puro.
 */
export function personajeDeLaFigura(es: string, idsDelPlano: readonly string[]): string | null {
  const id = idDelPersonaje(es)
  if (!id) return null
  const claves = [id, id.replace(/^(el|la|los|las|un|una|unos|unas)-/, '')]
  const hallados = idsDelPlano.filter((x) => claves.includes(x))
  return hallados.length === 1 ? hallados[0] : null
}

/** «Ana y Luis», «Ana, Luis», «ninguno» → los ids declarados (por id exacto o por el único que empieza así) y los nombres que no se hallaron */
function personajesDelPlano(texto: string | undefined, declarados: PersonajeDeLaHoja[]): { ids: string[]; no_hallados: string[] } {
  const ids: string[] = [], no_hallados: string[] = []
  const t = limpiarTexto(String(texto ?? '').replace(/[*`]/g, ''))
  if (!t || /^(ninguno|ninguna|nadie|no)\b/i.test(t)) return { ids, no_hallados }
  for (const nombre of t.split(/\s*(?:,|;|\by\b|\s·\s|\+)\s*/)) {
    const id = idDelPersonaje(nombre)
    if (!id) continue
    const exacto = declarados.find((d) => d.id === id)
    const empiezan = exacto ? [exacto] : declarados.filter((d) => d.id.startsWith(`${id}-`) || id.startsWith(`${d.id}-`))
    if (empiezan.length === 1) { if (!ids.includes(empiezan[0].id)) ids.push(empiezan[0].id) } else no_hallados.push(nombre.trim())
  }
  return { ids, no_hallados }
}

export function traducirGuion(md: string, o: { preguntasHechas?: number; maxPreguntas?: number; /** Sprint 2 · S2-1 · la duración aprobada es DATO de la plantilla (`limites.video.segundos_min/max`); sin ella, la de siempre (8–15 s) */ segundosMin?: number; segundosMax?: number; /** 29-nov · M3 · las claves del catálogo de estilos vigente: con ellas se revisa «## Estilo» (sin ellas, se lee pero no se avisa) */ estilos?: readonly string[]; /** 30-nov · M15 · el estilo que fijó la guía de la campaña (clave del catálogo o «manual») */ estiloDeLaCampana?: string; /** 21-dic · M1 · `limites.video.pedido_como_el_video`: cada foto con su papel y «## Lo que no cambia» obligatorios; si faltan, la hoja vuelve a la mesa */ pedidoComoElVideo?: boolean; /** 22-dic · M10 (c) · `limites.video.ultimo_cuadro_continua`: lee «Continúa» de cada plano */ ultimoCuadroContinua?: boolean; /** 22-dic · M10 (b) · `limites.video.serie_por_etapas` (solo `true` exacto): se lee la serie por etapas */ seriePorEtapas?: boolean; /** 22-dic · S4-03 · `limites.video.escalera_de_la_historia`: lee la escalera y comprueba solo los niveles que la mesa declaró (en juego, pregunta y tensión, giro en el cuerpo) */ escaleraDeLaHistoria?: boolean; /** 22-dic · S4-01 · `limites.video.pistas_del_plano`: lee y comprueba «Sujeto:» y «Punto de luz:» de cada plano */ pistasDelPlano?: boolean; /** 30-dic · ORDEN (C) · `limites.video.golpe_en_los_cortes` con los efectos encendidos: lee «## Sonido de los cortes» */ golpeEnLosCortes?: boolean } = {}): TraduccionDeGuion {
  const maxP = o.maxPreguntas ?? 1
  const MIN = Number.isFinite(o.segundosMin) && (o.segundosMin as number) > 0 ? Math.round(o.segundosMin as number) : fichaPorOmision().segundos_min
  const MAX = Number.isFinite(o.segundosMax) && (o.segundosMax as number) >= MIN ? Math.round(o.segundosMax as number) : Math.max(MIN, fichaPorOmision().segundos_max)
  const todas = secciones(md)
  const avisos: string[] = []
  let pie = '', audio = '', noCambia = '', estructura = ''
  // 22-dic · S4-03 · la escalera: solo con el interruptor
  const conEscalera = o.escaleraDeLaHistoria === true
  let escaleraCruda: EscaleraLeida = {}
  const tensionesIlegibles: number[] = []
  let estilo: EstiloDeLaHoja | null = null
  let serie: SerieDeEtapas | null = null
  const conSerie = o.seriePorEtapas === true
  const etapasIlegibles: number[] = []
  let subtitulos: TraduccionDeGuion['subtitulos']
  // 30-dic · ORDEN (C) · el sonido de los cortes: solo con el interruptor (apagado, la sección no se ofrece y el guion se lee como hoy)
  const conGolpe = o.golpeEnLosCortes === true
  let golpe: PapelDelGolpe | null = null
  let tags: string[] = []
  const bloques: Seccion[] = []
  for (const s of todas) {
    if (conGolpe && esSonidoDeLosCortes(s.titulo)) { const r = leerGolpeDelCorte(s.lineas); golpe = r.papel; if (r.aviso) avisos.push(r.aviso) }
    else if (esAudio(s.titulo)) audio = limpiarTexto(s.lineas.join('\n'), true)
    else if (esPie(s.titulo)) pie = s.lineas.join('\n').trim()
    else if (esEtiquetas(s.titulo)) tags = hashtagsDe(s.lineas)
    else if (esPersonajes(s.titulo)) continue // Sprint 3 · T2 · se leen aparte (`leerPersonajes`)
    else if (esSubtitulos(s.titulo)) subtitulos = leerSubtitulos(s.lineas)
    else if (esEstilo(s.titulo)) estilo = leerEstilo(s.lineas)
    else if (esLoQueNoCambia(s.titulo)) noCambia = limpiarTexto(s.lineas.join('\n'), true)
    else if (esEstructura(s.titulo)) { estructura = limpiarTexto(s.lineas.join('\n'), true); if (conEscalera) escaleraCruda = leerEscalera(s.lineas) }
    else if (conSerie && esSerie(s.titulo)) serie = leerSerie(s.lineas)
    else if (esPlano(s.titulo)) bloques.push(s)
  }
  if (!pie || !tags.length) {
    for (const s of todas) for (const l of s.lineas) {
      const p = /^\s*\*{0,2}(pie( de foto)?|caption)\*{0,2}\s*:\s*(.+)$/i.exec(l)
      if (p && !pie) pie = p[3].trim()
      if (/^\s*\*{0,2}(etiquetas|hashtags)\*{0,2}\s*:/i.test(l) && !tags.length) tags = hashtagsDe([l])
    }
  }
  pie = limpiarPie(pie)
  const vacio = (motivo: string): TraduccionDeGuion => ({ ok: false, motivo, planos: [], segundos: MIN, audio, pie_de_foto: pie, hashtags: tags, fotos_ids: [], avisos })
  if (!bloques.length) {
    if ((o.preguntasHechas ?? 0) < maxP) return { ...vacio('no encontré planos'), pregunta: 'No encuentro los planos del guion. Escribe un encabezado por plano («## Plano 1 · 0–3 s») con «Se ve:» y, si aplica, «Foto: foto:<id>».' }
    return vacio('no encontré planos (un encabezado por plano)')
  }

  const personajes = leerPersonajes(todas)
  const nombradosSinFicha = new Set<string>()
  const planos: Plano[] = []
  const sinQueVer: number[] = []
  // 30-nov · M6 · los efectos se verifican DESPUÉS de fijar los tiempos (los planos se reparten o se escalan abajo)
  const sonidos: Array<[Plano, string]> = []
  // 22-dic · S4-01 · las pistas del plano: solo con el interruptor; lo ilegible se nombra (no se adivina)
  const conPistas = o.pistasDelPlano === true
  const pistasIlegibles = { sujeto: [] as number[], luz: [] as number[] }
  bloques.slice(0, 12).forEach((s, i) => {
    const c = campos(s.lineas)
    const seVe = limpiarTexto(c.se_ve ?? c.suelto ?? '', true)
    if (!seVe) { sinQueVer.push(i + 1); return }
    const t = tiempos(s.titulo)
    const p: Plano = { n: i + 1, desde: t?.desde ?? -1, hasta: t?.hasta ?? -1, se_ve: seVe }
    const mov = limpiarTexto(c.movimiento ?? '')
    if (mov) p.movimiento = mov
    const txt = limpiarTexto(c.texto_en_pantalla ?? '')
    for (const n of notasEnCursiva(c.texto_en_pantalla ?? '')) avisos.push(`plano ${i + 1}: el texto en pantalla traía la nota «${n}» del director y no se compone`)
    // 28-nov · GO Lenovo · una ficha o nota del director no se compone sobre el video
    if (txt && esNotaDelDirector(txt)) avisos.push(`plano ${i + 1}: el texto en pantalla traía una nota del director y no se compone`)
    else if (txt) {
      // M4a · 29-nov · solo las palabras: tipografía, color, tamaño y lugar los pone el manual («ninguno» = sin texto; «Línea N» = varias líneas)
      const l = leerTextoEnPantalla(txt, t)
      const a = avisoDeDiseno(i + 1, l)
      if (a) avisos.push(a)
      if (l.texto) {
        p.texto_en_pantalla = l.texto
        if (l.entra_s !== null) p.texto_entra_s = l.entra_s
        if (l.sale_s !== null) p.texto_sale_s = l.sale_s
      }
    }
    // 18-nov · el plano puede nombrar varias fotos: la primera es la del plano; las demás viajan como referencia
    const fotosDelPlano = /\bfoto:/i.test(String(c.foto ?? '')) ? leerFotos(c.foto) : [leerFoto(c.foto)].filter((x): x is string => !!x)
    if (fotosDelPlano[0]) p.foto_id = fotosDelPlano[0]
    if (fotosDelPlano.length > 1) p.fotos_extra = fotosDelPlano.slice(1)
    // 21-dic · M1 (1) · el papel de cada foto (solo si la mesa lo escribió con su formato; lo usa la imagen clave con el interruptor encendido)
    const papeles = leerPapelesDeLasFotos(c.foto)
    if (papeles.length) p.papeles_de_las_fotos = papeles
    // Sprint 2 · S2-1 · los campos de la hoja (lo que no viene, no se inventa)
    for (const k of ['dice', 'intencion', 'tamano', 'lente', 'luz', 'estado_final'] as const) { const v = limpiarTexto(c[k] ?? ''); if (v) p[k] = v }
    // 29-nov · Sprint 3 · M5 · la voz en off se lee TAL CUAL: sin comillas alrededor; «ninguna», «—» o «sin voz» = el plano no lleva voz; una nota del director no se lee
    const loc = locucionDelPlano(c.locucion)
    for (const n of loc.notas) avisos.push(`plano ${i + 1}: la locución traía la nota «${n}» del director y no se lee`)
    if (loc.nota) avisos.push(`plano ${i + 1}: la locución traía una nota del director y no se lee en voz alta`)
    else if (loc.texto) p.locucion = loc.texto
    // 01-dic · M16 C2 · el ensayo 3D gris: «ninguno» = sin ensayo; una escena que no pasa la revisión no se usa (se avisa por qué; el plano sigue sin ensayo)
    if (c.ensayo !== undefined) {
      const e = leerEnsayoDelPlano(c.ensayo, i + 1)
      if (e.escena) p.ensayo = e.escena
      avisos.push(...e.avisos)
    }
    if (c.sonido !== undefined) {
      // un efecto por renglón o separados por «;» (limpiarTexto junta los renglones: se limpia cada uno)
      const s = c.sonido.split('\n').map((l) => limpiarTexto(l)).filter(Boolean).join('; ')
      if (s && esNotaDelDirector(s)) avisos.push(`plano ${i + 1}: el sonido traía una nota del director y no se usa`)
      else if (s) sonidos.push([p, s])
    }
    const rol = limpiarTexto(c.rol ?? '')
    if (rol) p.rol = rolDelPlano(rol)
    for (const k of ['prompt_imagen', 'prompt_video'] as const) { const v = limpiarTexto(c[k] ?? '', true); if (v) p[k] = v }
    const prod = leerSiNo(c.producto)
    if (prod !== undefined) p.producto = prod
    // 22-dic · «3D desde foto» · después de «Producto» y «Foto»: el modelo solo vale en un plano de producto con su foto real
    if (c.modelo_3d !== undefined) {
      const m3 = leerModelo3dDelPlano(c.modelo_3d, i + 1, p)
      if (m3.modelo) p.modelo_3d = m3.modelo
      avisos.push(...m3.avisos)
    }
    if (c.personajes) {
      const q = personajesDelPlano(c.personajes, personajes)
      if (q.ids.length) p.personajes = q.ids
      for (const x of q.no_hallados) nombradosSinFicha.add(x)
    }
    // Sprint 3 · M4c-2 · los efectos con nombre, sin tope por plano (lo que no se puede dibujar, o no trae su dato, se avisa y no va)
    if (c.efecto) {
      const ef = leerEfectos(i + 1, limpiarTexto(c.efecto))
      if (ef.efectos.length) p.efectos = ef.efectos
      avisos.push(...ef.avisos)
    }
    // 22-dic · M10 (b) · «Etapa: k de N · lo que cambia», en su propia línea; apagado no se lee (la hoja queda como hoy)
    if (conSerie) {
      const et = leerEtapa(s.lineas)
      if (et === 'ilegible') etapasIlegibles.push(i + 1)
      else if (et) p.etapa = et
    }
    if (conEscalera && c.tension !== undefined) { const v = leerTension(limpiarTexto(c.tension)); if (v === 'ilegible') tensionesIlegibles.push(i + 1); else p.tension = v }
    // 22-dic · M10 (c) · «Continúa: sí | no» (solo con el interruptor); otra cosa se avisa y el plano no continúa
    if (o.ultimoCuadroContinua === true && c.continua !== undefined) {
      const si = leerSiNo(c.continua)
      if (si === undefined) avisos.push(`plano ${i + 1}: «Continúa» va como sí o no; el plano arranca de su propio cuadro`)
      else if (si) p.continua = true
    }
    if (conPistas) {
      if (c.sujeto !== undefined) { const v = leerSujeto(limpiarTexto(c.sujeto)); if (v === 'ilegible') pistasIlegibles.sujeto.push(i + 1); else p.sujeto = v }
      if (c.punto_de_luz !== undefined) { const v = leerPuntoDeLuz(limpiarTexto(c.punto_de_luz)); if (v === 'ilegible') pistasIlegibles.luz.push(i + 1); else p.punto_de_luz = v }
    }
    planos.push(p)
  })
  if (sinQueVer.length && (o.preguntasHechas ?? 0) < maxP) {
    return { ...vacio('planos sin «Se ve»'), pregunta: `En ${sinQueVer.length === 1 ? 'el plano' : 'los planos'} ${sinQueVer.join(', ')} no encuentro qué se ve. ¿Qué muestra ${sinQueVer.length === 1 ? 'ese plano' : 'cada uno'}?` }
  }
  if (!planos.length) return vacio('ningún plano dice qué se ve')
  // 21-dic · M1 (1)(5) · con el interruptor: lo que falta vuelve a la mesa (una pregunta, con el tope de siempre); sin preguntas, queda el aviso
  if (o.pedidoComoElVideo === true) {
    // 22-dic · M16 (A) · CC4 · la figura del ensayo que no es un personaje del plano sale en el pedido solo con su nombre, sin su lámina: se dice
    for (const p of planos) for (const f of p.ensayo?.figuras ?? []) {
      if (!personajeDeLaFigura(f.es, p.personajes ?? [])) avisos.push(`plano ${p.n}: la figura de color ${f.color} del ensayo («${f.es}») no es ningún personaje del plano: el pedido del clip la nombra sin su lámina`)
    }
    const falta = faltasDelPedidoComoElVideo(planos, noCambia)
    if (falta.length && (o.preguntasHechas ?? 0) < maxP) return { ...vacio('la hoja no cumple el pedido como el video'), pregunta: `${falta.join(' ')} Corrige la hoja y entrégala completa.` }
    avisos.push(...falta)
  }
  if (sinQueVer.length) avisos.push(`${sinQueVer.length} plano(s) sin «Se ve» se descartaron (${sinQueVer.join(', ')})`)

  // la duración: la del último plano con tiempos; sin tiempos, el mínimo aprobado repartido en partes iguales
  const conTiempos = planos.every((p) => p.desde >= 0 && p.hasta > p.desde)
  let total = conTiempos ? Math.max(...planos.map((p) => p.hasta)) : MIN
  if (total < MIN) { avisos.push(`el guion dura ${total} s y lo aprobado es de ${MIN} a ${MAX} s: se alarga a ${MIN} s`); total = MIN }
  if (total > MAX) { avisos.push(`el guion dura ${total} s y lo aprobado es de ${MIN} a ${MAX} s: se encaja en ${MAX} s`); total = MAX }
  total = Math.round(total)
  if (!conTiempos) {
    avisos.push('los planos no traen tiempos: se reparten en partes iguales')
    const paso = total / planos.length
    planos.forEach((p, i) => { p.desde = Math.round(i * paso); p.hasta = i === planos.length - 1 ? total : Math.round((i + 1) * paso) })
  } else if (Math.max(...planos.map((p) => p.hasta)) !== total) {
    const factor = total / Math.max(...planos.map((p) => p.hasta))
    planos.forEach((p, i) => { p.desde = Math.round(p.desde * factor); p.hasta = i === planos.length - 1 ? total : Math.round(p.hasta * factor) })
  } else {
    // 18-nov · los cortes con medio segundo («2.5 s») se redondean al segundo: el brazo de video y los clips trabajan con segundos enteros. 0–2.5–5–7.5–10 → 0–3–5–8–10
    planos.forEach((p) => { p.desde = Math.round(p.desde); p.hasta = Math.max(p.desde + 1, Math.round(p.hasta)) })
  }
  for (const [p, s] of sonidos) {
    const r = efectosDelPlano(s, p.hasta - p.desde, p.n)
    avisos.push(...r.avisos)
    if (r.efectos.length) p.sonido = r.efectos
  }
  // 22-dic · S4-03 · la escalera se usa completa o no se usa: lo que falta vuelve a la mesa; sin preguntas, se avisa y la pieza va sin escalera.
  //   AJUSTE 16:25Z · guía, no reja: se comprueba solo lo que la mesa declaró en «Niveles:»; la tensión de los planos se guarda solo si declaró «arco»
  let escalera: EscaleraDeLaPieza | undefined
  if (conEscalera) {
    const falta = faltasDeLaEscalera({ escalera: escaleraCruda, planos, tensionesIlegibles })
    if (falta.length && (o.preguntasHechas ?? 0) < maxP) return { ...vacio('escalera incompleta'), pregunta: `La escalera de la historia está incompleta: ${falta.join('; ')}.` }
    const declarada = falta.length ? null : escaleraDeclarada(escaleraCruda)
    if (falta.length) for (const x of falta) avisos.push(`escalera: ${x}; la pieza va sin escalera`)
    if (declarada) escalera = declarada
    if (!declarada?.niveles.includes('arco')) for (const p of planos) delete p.tension
  }
  // 22-dic · M10 (c) · el primer plano no tiene de dónde continuar; el que continúa no abre con su foto (abre el último cuadro del anterior: la foto sigue de referencia)
  if (planos[0]?.continua) { delete planos[0].continua; avisos.push('el plano 1 no puede continuar de otro plano: arranca de su propio cuadro') }
  for (const p of planos) if (p.continua && p.foto_id) avisos.push(`plano ${p.n}: continúa del plano anterior, así que su foto no abre el clip (lo abre el último cuadro del plano anterior)`)
  // 22-dic · S4-01 · las pistas se comprueban con los tiempos ya fijados: lo que falta vuelve a la mesa; sin preguntas, se avisa y el plano va sin la pista que no sirve
  if (conPistas) {
    const falta = faltasDeLasPistas(planos, pistasIlegibles)
    if (falta.length && (o.preguntasHechas ?? 0) < maxP) return { ...vacio('pistas del plano incompletas'), pregunta: `Las pistas de los planos están incompletas: ${falta.join('; ')}. En cada plano escribe «Sujeto: qué hace · anticipa <s> · arranca <s> · frena <s>» y «Punto de luz: fuente · desde dónde · qué ilumina».` }
    for (const x of falta) avisos.push(`pistas del plano: ${x}; ese plano va sin esa pista`)
    for (const p of planos) if (sujetoValido(p) !== 'ok') delete p.sujeto
  }
  const fotos: string[] = []
  for (const p of planos) if (p.foto_id && !fotos.includes(p.foto_id)) fotos.push(p.foto_id)
  // Sprint 2 · S2-1 · la hoja incompleta se AVISA en una sola línea por campo (no un aviso por plano: cada aviso es una sugerencia en los chequeos)
  const faltan = (nums: number[], que: string) => `${nums.length === planos.length ? 'ningún plano dice' : `${nums.length === 1 ? 'el plano' : 'los planos'} ${nums.join(', ')} no dice${nums.length === 1 ? '' : 'n'}`} ${que}`
  const sinRol = planos.filter((p) => !p.rol).map((p) => p.n)
  if (sinRol.length) avisos.push(faltan(sinRol, 'su rol en la historia: la mirada lo juzga contra lo que se ve'))
  const sinProducto = planos.filter((p) => p.producto === undefined).map((p) => p.n)
  if (sinProducto.length) avisos.push(faltan(sinProducto, 'si sale el producto: se toma de la foto (con foto propia, sí; sin foto, no)'))
  if (!audio) avisos.push('el guion no dice nada del audio: el modelo pone música o ambiente a su criterio')
  // Sprint 3 · T2 · un nombre que un plano cita y no está en «## Personajes» sale sin ficha (se avisa; no se adivina)
  if (nombradosSinFicha.size) avisos.push(`${[...nombradosSinFicha].map((x) => `«${x}»`).join(', ')} sale${nombradosSinFicha.size === 1 ? '' : 'n'} en un plano pero no está${nombradosSinFicha.size === 1 ? '' : 'n'} en «## Personajes»: sin ficha`)
  // 29-nov · Sprint 3 · M3 · lo exacto del estilo (sin sección, clave fuera del catálogo, recurso en demasiados planos, el mismo comienzo pegado en todos)
  //   el recurso distintivo es el «Sello» de «## Estructura» (M8): si la línea del estilo no lo trae, se toma de ahí (una sola instrucción para la mesa)
  if (estilo && !estilo.recurso && !estilo.planos_del_recurso && estructura) estilo = { ...estilo, ...leerSello(estructura.split('\n')) }
  if (o.estilos) avisos.push(...avisosDelEstilo({ estilo, planos, claves: o.estilos, ...(o.estiloDeLaCampana ? { deLaCampana: o.estiloDeLaCampana } : {}) }))
  // 22-dic · M10 (b) · la serie se usa COMPLETA o no se usa: lo que falta vuelve a la mesa (si quedan preguntas) o queda como aviso y la serie no se aplica
  let serieValida: SerieDeEtapas | null = null
  if (conSerie) {
    const falta = faltasDeLaSerie(planos, serie, etapasIlegibles)
    if (falta.length && (o.preguntasHechas ?? 0) < maxP) return { ...vacio('la serie por etapas está incompleta'), pregunta: `La serie por etapas de la hoja está incompleta: ${falta.join('; ')}. Complétala (o quita la serie y las líneas «Etapa») y entrega la hoja otra vez.` }
    if (falta.length) {
      avisos.push(...falta.map((f) => `serie por etapas: ${f}; la serie no se aplica`))
      for (const p of planos) delete p.etapa
    } else if (serie) serieValida = serie
  }
  return { ok: true, ...(escalera ? { escalera } : {}), planos, segundos: total, audio, pie_de_foto: pie, hashtags: tags, fotos_ids: fotos, avisos, ...(estilo ? { estilo } : {}), ...(personajes.length ? { personajes } : {}), ...(subtitulos ? { subtitulos } : {}), ...(noCambia ? { no_cambia: noCambia } : {}), ...(estructura ? { estructura } : {}), ...(serieValida ? { serie: serieValida } : {}), ...(golpe ? { golpe_del_corte: golpe } : {}) }
}

/**
 * el texto del pedido al modelo: un renglón por plano con sus segundos, y el audio; lo que el guion no dice no se inventa.
 * S2-5 · el «Texto en pantalla» del plano NO va al modelo: se compone después, por código, con la marca (`video-html.ts`); el modelo no escribe letras.
 */
export function promptDelGuion(t: Pick<TraduccionDeGuion, 'planos' | 'audio' | 'segundos'>, max = 3600, musicaPropia = false): { prompt: string; recortado: boolean } {
  const lineas = t.planos.map((p) => `Plano ${p.n} (${p.desde}–${p.hasta} s): ${p.se_ve}${p.movimiento ? ` Cámara: ${p.movimiento}.` : ''}`)
  lineas.push(lineaDeAudio(t.audio, musicaPropia))
  lineas.push(`Duración total: ${t.segundos} s.`)
  const prompt = lineas.join('\n')
  return prompt.length <= max ? { prompt, recortado: false } : { prompt: prompt.slice(0, max), recortado: true }
}

/** el guion legible para quien revisa o aprueba (la jefatura y la hoja de entrega) */
export function guionLegible(t: Pick<TraduccionDeGuion, 'planos' | 'audio' | 'segundos'> & { personajes?: TraduccionDeGuion['personajes']; escalera?: TraduccionDeGuion['escalera'] }): string {
  return [
    // Sprint 3 · T2 · los personajes de la pieza (solo si la mesa los escribió)
    ...(t.personajes?.length ? [`Personajes: ${t.personajes.map((x) => `${x.nombre}${x.descripcion ? ` (${x.descripcion})` : ''}`).join(' · ')}`] : []),
    // 22-dic · S4-03 · la escalera (lo que está en juego, la pregunta que abre y cierra, la curva de tensión): la jefatura y el dueño la leen
    ...(t.escalera ? lineasDeLaEscalera(t.escalera, t.planos) : []),
    // Sprint 2 · S2-1 · el rol, lo que dice y lo que logra van primero: quien revisa juzga el plano contra lo que tenía que hacer en la historia
    ...t.planos.map((p) => `Plano ${p.n} · ${p.desde}–${p.hasta} s${p.rol ? ` · ${p.rol}` : ''}${p.dice ? `\n  Dice: ${p.dice}` : ''}${p.intencion ? `\n  Intención: ${p.intencion}` : ''}\n  Se ve: ${p.se_ve}${p.producto === undefined ? '' : `\n  Producto en cuadro: ${p.producto ? 'sí' : 'no'}`}${p.movimiento ? `\n  Movimiento: ${p.movimiento}` : ''}${p.texto_en_pantalla ? `\n  Texto en pantalla: ${p.texto_en_pantalla}` : ''}${p.foto_id ? `\n  Foto de referencia: ${p.foto_id}` : ''}${p.personajes?.length ? `\n  Personajes: ${p.personajes.map((id) => t.personajes?.find((x) => x.id === id)?.nombre ?? id).join(', ')}` : ''}${p.estado_final ? `\n  Termina en: ${p.estado_final}` : ''}${p.tension ? `\n  Tensión: ${p.tension.replace('_', ' ')}` : ''}${p.continua ? '\n  Continúa del plano anterior (arranca de su último cuadro)' : ''}`),
    `Audio: ${t.audio || '(a criterio del modelo: música o ambiente)'}`,
    `Duración: ${t.segundos} s`,
  ].join('\n')
}
