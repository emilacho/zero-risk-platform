/**
 * Sprint 3 · M4c · EL CATÁLOGO DE EFECTOS CON NOMBRE (CC4 · GO Lenovo 29-nov · decisión de Emilio 16:25Z: «suma a M4 el hallazgo 3 del REPASO»). Puro: sin base, sin red, sin modelo. US$ 0.
 *
 * Fuente: las 20 recetas que el reel 17 escribe en su propia portada de diario (`raw/evidencia/2026-11-29-sprint3-reels/17-cuadro-6-press-front-22s.png`,
 * y el índice en `17-cuadro-1-lista-de-efectos-0s.png`). Cada efecto trae su receta en una línea, lo que necesita para dibujarse y, si lleva un dato, de dónde sale.
 * Más 13 del reel 08 (`DgOekXhp5zm`, cuadros en `outputs/lenovo-reels/08/`, encargo de Lenovo 1-dic 07:41Z): `DEL_REEL_08`.
 * Más las recetas de cámara y de texto de Bang Motion (MIT, reescritas; «súmale todo» partes 2a y 2b, DALE de Emilio 1-dic 08:07Z): `DE_BANG_MOTION`. Estas SÍ se dibujan (`EFECTOS_QUE_SE_DIBUJAN`).
 *
 * Reglas:
 *  - **El dato es real.** Un efecto que muestra un dato (un número, unas sugerencias, los días publicados) solo se dibuja con un dato que el código puede comprobar
 *    en una fuente: el material del portero, la propia pieza o la cuenta del cliente. Sin dato, o con uno que no está en su fuente, el efecto no va y se avisa. Nunca se inventa.
 *  - **Lo que necesita separar a la persona del fondo o ubicar su cara queda para M12** (la pestaña «Reel»). Emilio nombró «Orbit ring» y «Rack focus»; al
 *    leer las 20 recetas son 10 (las que mueven, clonan, recortan o giran alrededor de la persona). Se piden, pero no se dibujan: se avisa.
 *  - El guion lo pide por plano con la línea `Efecto:` y su nombre (el del reel o el nuestro). Un nombre fuera del catálogo no se adivina: se avisa.
 *  - Todavía NO se dibuja ninguno: el dibujo pasa por un boceto que aprueba Emilio (regla de la casa para todo lo visible). Hasta entonces el catálogo es dato.
 */

/** lo que el efecto necesita además del video: `encima` = se dibuja sobre el video tal cual; `separar_persona` = recortar a la persona del fondo; `ubicar_cara` = saber dónde está la cara */
export type LoQueNecesita = 'encima' | 'separar_persona' | 'ubicar_cara'
/** de dónde sale el dato que muestra el efecto (siempre comprobable por código) */
export type FuenteDelDato = 'material' | 'la_pieza' | 'cuenta_del_cliente'

export interface RecetaDeEfecto {
  id: string
  /** nuestro nombre */
  nombre: string
  /** el nombre con que lo escribe su reel (el guion puede usar cualquiera de los dos) */
  nombre_del_reel: string
  /** de dónde sale: el reel 17 (portada de diario), el reel 08 (índice «In this video», `DgOekXhp5zm`, encargo de Lenovo 1-dic 07:41Z) o las recetas de Bang Motion (`motion`) */
  reel: '17' | '08' | 'motion' | 'hyperframes'
  /** la receta en una línea, traducida de la portada del reel */
  receta: string
  necesita: LoQueNecesita
  /** el dato que muestra y de dónde sale · null = no muestra ningún dato */
  dato: { que: string; fuente: FuenteDelDato } | null
}

/** las 20 recetas del reel 17 */
export const DEL_REEL_17: readonly RecetaDeEfecto[] = ([
  { id: 'indice', nombre: 'Índice que corre', nombre_del_reel: 'Running list', receta: 'Una lista con los efectos de la pieza; el que está sonando se resalta.', necesita: 'encima', dato: { que: 'los efectos que de verdad salen en la pieza, en su orden', fuente: 'la_pieza' } },
  { id: 'cursor_vivo', nombre: 'Cursor vivo', nombre_del_reel: 'Live cursor', receta: 'Un cursor con nombre agarra a la persona y la mueve.', necesita: 'separar_persona', dato: null },
  { id: 'fila_de_clones', nombre: 'Fila de clones', nombre_del_reel: 'Clone row', receta: 'Seis copias más de la persona, todas hablando.', necesita: 'separar_persona', dato: null },
  { id: 'reloj', nombre: 'Reloj', nombre_del_reel: 'Day dial', receta: 'La cabeza es el eje y el cuarto se vuelve la esfera de un reloj impreso.', necesita: 'ubicar_cara', dato: null },
  { id: 'teclas_que_predicen', nombre: 'Teclas que predicen', nombre_del_reel: 'Predict keys', receta: 'Un teclado escribe el nombre y aparecen tres sugerencias.', necesita: 'encima', dato: { que: 'las tres sugerencias, reales', fuente: 'material' } },
  { id: 'anillo', nombre: 'Anillo que gira', nombre_del_reel: 'Orbit ring', receta: 'El texto da la vuelta a la cabeza: pasa por detrás y por delante.', necesita: 'separar_persona', dato: null },
  { id: 'cuerpo_de_codigo', nombre: 'Cuerpo de código', nombre_del_reel: 'Code body', receta: 'El código que hizo la pieza, con la silueta de la persona.', necesita: 'separar_persona', dato: { que: 'el código que de verdad armó la pieza', fuente: 'la_pieza' } },
  { id: 'muro_de_publicaciones', nombre: 'Muro de publicaciones', nombre_del_reel: 'Post wall', receta: 'Un cuadrito por cada día publicado.', necesita: 'encima', dato: { que: 'los días que la cuenta de verdad publicó', fuente: 'cuenta_del_cliente' } },
  { id: 'clavado_en_la_letra', nombre: 'Clavado en la letra', nombre_del_reel: 'Letter dive', receta: 'La cámara entra por el trazo de una letra y sale al video en vivo.', necesita: 'encima', dato: null },
  { id: 'comentario_que_cae', nombre: 'Comentario que cae', nombre_del_reel: 'Comment drop', receta: 'Unas letras caen en una caja de comentarios.', necesita: 'encima', dato: null },
  { id: 'capas_que_se_abren', nombre: 'Capas que se abren', nombre_del_reel: 'Layer explode', receta: 'El cuadro se abre en sus capas reales.', necesita: 'separar_persona', dato: null },
  { id: 'palabra_a_lapiz', nombre: 'Palabra a lápiz', nombre_del_reel: 'Sketch words', receta: 'Una palabra se dibuja a lápiz.', necesita: 'encima', dato: null },
  { id: 'corte_de_navaja', nombre: 'Corte de navaja', nombre_del_reel: 'Blade slice', receta: 'Una línea blanca muy fina; las dos mitades se separan y la persona sigue hablando.', necesita: 'encima', dato: null },
  { id: 'torre_en_la_cabeza', nombre: 'Torre en la cabeza', nombre_del_reel: 'Head stack', receta: 'Unas fichas se apilan sobre la cabeza que se mueve y se caen.', necesita: 'separar_persona', dato: null },
  { id: 'foco_que_cambia', nombre: 'Foco que cambia', nombre_del_reel: 'Rack focus', receta: 'El cuarto se desenfoca y la persona queda nítida.', necesita: 'separar_persona', dato: null },
  { id: 'billete', nombre: 'Billete', nombre_del_reel: 'Banknote', receta: 'Un retrato grabado en vivo, como de billete, con su cifra.', necesita: 'encima', dato: { que: 'la cifra, real', fuente: 'material' } },
  { id: 'cuadro_de_impacto', nombre: 'Cuadro de impacto', nombre_del_reel: 'Impact frame', receta: 'Tinta pura, negativo y positivo, con líneas de foco que salen de la cara.', necesita: 'ubicar_cara', dato: null },
  { id: 'zoom_de_vertigo', nombre: 'Zoom de vértigo', nombre_del_reel: 'Dolly zoom', receta: 'La pared se viene encima y la persona mantiene su tamaño.', necesita: 'separar_persona', dato: null },
  { id: 'portada_de_diario', nombre: 'Portada de diario', nombre_del_reel: 'Press front', receta: 'Una portada de diario impresa en una tinta, con el video en vivo en la foto.', necesita: 'encima', dato: null },
  { id: 'papel_que_se_rasga', nombre: 'Papel que se rasga', nombre_del_reel: 'Paper tear', receta: 'La página se rompe en dos en una palabra y deja ver el plano de abajo.', necesita: 'encima', dato: null },
] as Omit<RecetaDeEfecto, 'reel'>[]).map((r) => ({ ...r, reel: '17' as const }))

/**
 * Los 13 del reel 08 (`DgOekXhp5zm`, «20 efectos en 20 segundos»; los otros 7 de su índice ya estaban en el catálogo con el nombre del reel 17,
 * y «Magazine cover» no entra: es pariente de la portada de diario). Encargo de Lenovo 1-dic 07:41Z, dale de Emilio.
 * 9 se dibujan encima; 4 esperan a M12. Llevan dato los tres que muestran texto ajeno a la persona (lo que se escribe, lo que se sugiere, quién llama).
 */
export const DEL_REEL_08: readonly RecetaDeEfecto[] = ([
  { id: 'teclas_que_flotan', nombre: 'Teclas que flotan', nombre_del_reel: 'Keycaps', receta: 'Teclas sueltas de un teclado flotan alrededor de la persona y arman una palabra.', necesita: 'encima', dato: null },
  { id: 'barra_de_pedido', nombre: 'Barra de pedido', nombre_del_reel: 'Prompt bar', receta: 'Una barra de chat escribe una frase letra por letra y la envía.', necesita: 'encima', dato: { que: 'la frase que se escribe, la del guion', fuente: 'la_pieza' } },
  { id: 'buscador_que_sugiere', nombre: 'Buscador que sugiere', nombre_del_reel: 'Search suggest', receta: 'Un buscador escribe una consulta y despliega sus sugerencias.', necesita: 'encima', dato: { que: 'las sugerencias, reales', fuente: 'material' } },
  { id: 'llamada_entrante', nombre: 'Llamada entrante', nombre_del_reel: 'Incoming call', receta: 'Baja un aviso de llamada con quién llama y los botones de contestar y colgar.', necesita: 'encima', dato: { que: 'quién llama, real', fuente: 'material' } },
  { id: 'aspecto_de_pelicula', nombre: 'Aspecto de película', nombre_del_reel: 'Film look', receta: 'El plano toma el color, el grano y los bordes oscuros de una película.', necesita: 'encima', dato: null },
  { id: 'hoja_de_contactos', nombre: 'Hoja de contactos', nombre_del_reel: 'Grease pencil sheet', receta: 'Una hoja de contactos con tiras de la misma toma, marcada con lápiz graso.', necesita: 'encima', dato: null },
  { id: 'anillo_del_lente', nombre: 'Anillo del lente', nombre_del_reel: 'Lens ring', receta: 'Una escala de lente corre arriba mientras el plano cambia de distancia focal.', necesita: 'encima', dato: null },
  { id: 'icono_tachado', nombre: 'Ícono tachado', nombre_del_reel: 'Icon strike', receta: 'Unos íconos aparecen y se tachan; remata una palabra.', necesita: 'encima', dato: null },
  { id: 'cascada_de_reels', nombre: 'Cascada de reels', nombre_del_reel: 'Reel cascade', receta: 'Miniaturas de otras piezas caen en cuadrícula alrededor de la persona.', necesita: 'encima', dato: null },
  { id: 'subtitulo_calado', nombre: 'Subtítulo calado', nombre_del_reel: 'Knockout captions', receta: 'Un cartel de letras grandes, calado, con la persona delante.', necesita: 'separar_persona', dato: null },
  { id: 'clavado_en_el_cuadro', nombre: 'Clavado en el cuadro', nombre_del_reel: 'Picture dive', receta: 'La persona queda dentro de un cuadro colgado y la cámara entra con ella.', necesita: 'separar_persona', dato: null },
  { id: 'puertas_del_cuarto', nombre: 'Puertas del cuarto', nombre_del_reel: 'Room doors', receta: 'El fondo se abre como dos puertas y deja ver otro cuarto detrás de la persona.', necesita: 'separar_persona', dato: null },
  { id: 'se_la_lleva_el_viento', nombre: 'Se la lleva el viento', nombre_del_reel: 'Blow away', receta: 'La persona se deshace en polvo y queda el lugar vacío.', necesita: 'separar_persona', dato: null },
] as Omit<RecetaDeEfecto, 'reel'>[]).map((r) => ({ ...r, reel: '08' as const }))

/** el catálogo entero: los 20 del reel 17 y los 13 del reel 08 */
/**
 * «súmale todo» parte 2a · las recetas de CÁMARA de Bang Motion (repo MIT, recetas reescritas en castellano, sin su código GSAP). Se dibujan con la línea de
 * animación propia (`packages/carousel-engine/src/linea-de-animacion.ts`): mueven el video entero o el texto del plano, sin separar a nadie.
 * Las de texto (letra por letra, resaltar la palabra, tipeo y contador) van en la parte 2b.
 */
export const DE_BANG_MOTION: readonly RecetaDeEfecto[] = ([
  { id: 'respira', nombre: 'Cámara que respira', nombre_del_reel: 'Breathe', receta: 'Un acercamiento lentísimo durante todo el plano, casi no se nota: la imagen está viva.', necesita: 'encima', dato: null },
  { id: 'empuje_motivado', nombre: 'Empuje motivado', nombre_del_reel: 'Cam through', receta: 'La cámara entra rápido hacia el centro y vuelve suave. Uno por pieza.', necesita: 'encima', dato: null },
  { id: 'abierto_medio_cerrado', nombre: 'Abierto, medio y cerrado', nombre_del_reel: 'Shot', receta: 'El plano pasa de abierto a medio y a cerrado en tres cortes secos.', necesita: 'encima', dato: null },
  { id: 'camara_que_sigue', nombre: 'Cámara que sigue', nombre_del_reel: 'Cam to', receta: 'El encuadre se desliza de un lado al otro, acompañando lo que pasa.', necesita: 'encima', dato: null },
  { id: 'palabra_gigante', nombre: 'Palabra gigante', nombre_del_reel: 'Giant word', receta: 'El texto del plano entra enorme y la cámara se aleja hasta dejarlo en su tamaño.', necesita: 'encima', dato: null },
  // parte 2b · recetas de texto
  { id: 'letra_por_letra', nombre: 'Letra por letra', nombre_del_reel: 'Letter by letter', receta: 'Las letras del texto del plano aparecen una tras otra, subiendo apenas.', necesita: 'encima', dato: null },
  { id: 'tipeo', nombre: 'Tipeo', nombre_del_reel: 'Typewriter', receta: 'El texto se escribe letra por letra, como en un teclado, a ritmo parejo.', necesita: 'encima', dato: null },
  { id: 'resaltar_la_palabra', nombre: 'Resaltar la palabra', nombre_del_reel: 'Highlight word', receta: 'La palabra clave del texto crece y queda marcada; es la que dice el efecto («dato: la palabra»).', necesita: 'encima', dato: { que: 'la palabra a resaltar', fuente: 'la_pieza' } },
  { id: 'contador', nombre: 'Contador', nombre_del_reel: 'Counter', receta: 'La cifra del texto sube desde cero hasta el número exacto que dice el texto.', necesita: 'encima', dato: { que: 'la cifra', fuente: 'la_pieza' } },
] as Omit<RecetaDeEfecto, 'reel'>[]).map((r) => ({ ...r, reel: 'motion' as const }))

/**
 * 23-dic · S4-18 (1) · los 4 del boceto del 22-dic (`evidencia/2026-12-22-cc4-s4-18-1-glitch-y-registro/`), con el visto de Emilio (Lenovo 23-dic 05:26Z/05:30Z):
 * recetas del registro de HyperFrames (Apache-2.0) reescritas en castellano, sin su código; `nombre_del_reel` es el nombre de la pieza en el registro. Se dibujan encima (`efectos-encima.ts`).
 */
export const DE_HYPERFRAMES: readonly RecetaDeEfecto[] = ([
  { id: 'glitch_en_el_corte', nombre: 'Glitch en el corte', nombre_del_reel: 'blocks/glitch', receta: 'En el corte, unas franjas del cuadro se corren de lado y se separan en rojo y cian; el plano que entra aparece entre ellas.', necesita: 'encima', dato: null },
  { id: 'destello_blanco', nombre: 'Destello blanco', nombre_del_reel: 'blocks/flash-through-white', receta: 'En el corte, el cuadro se llena de blanco un instante y se abre al plano siguiente.', necesita: 'encima', dato: null },
  { id: 'texto_con_glitch', nombre: 'Texto con glitch', nombre_del_reel: 'components/rgb-glitch-text', receta: 'Un texto corto entra limpio y, por un momento, tiembla con copias roja y cian.', necesita: 'encima', dato: null },
  { id: 'brillo_que_cruza', nombre: 'Brillo que cruza', nombre_del_reel: 'components/light-sweep-pass', receta: 'Una franja de luz diagonal cruza el cuadro una vez, de un lado al otro.', necesita: 'encima', dato: null },
] as Omit<RecetaDeEfecto, 'reel'>[]).map((r) => ({ ...r, reel: 'hyperframes' as const }))

export const CATALOGO_DE_EFECTOS: readonly RecetaDeEfecto[] = [...DEL_REEL_17, ...DEL_REEL_08, ...DE_BANG_MOTION, ...DE_HYPERFRAMES]

/** M12 (la pestaña «Reel») es la que separa a la persona del fondo y ubica su cara: lo que lo necesita espera */
export const esperaAM12 = (r: RecetaDeEfecto): boolean => r.necesita !== 'encima'

/** los efectos que el código ya sabe dibujar · «súmale todo» parte 2a: las recetas de cámara de Bang Motion (los 33 de los reels siguen esperando su boceto) */
export const EFECTOS_QUE_SE_DIBUJAN: ReadonlySet<string> = new Set<string>(DE_BANG_MOTION.map((r) => r.id))

/**
 * 23-dic · M4 (1) · arreglo del camino real (CC4): los efectos que dibujan una palabra propia de la pieza (la escribe la mesa: no es un dato del material,
 * no frena nada). Su palabra viaja en «dato:» («Palabra a lápiz · dato: casero»); antes `leerEfecto` la soltaba porque su receta no muestra un dato
 * comprobable, y el dibujo avisaba «no dice qué palabra» aunque el guion la trajera.
 */
export const LLEVAN_SU_PALABRA: ReadonlySet<string> = new Set<string>(['palabra_a_lapiz', 'papel_que_se_rasga', 'comentario_que_cae', 'texto_con_glitch', 'clavado_en_la_letra', 'portada_de_diario'])

/**
 * 29-dic · M4 (2b) · las teclas que predicen llevan en «dato:» lo que se escribe y sus tres sugerencias, separadas con «/»:
 * «Teclas que predicen · dato: almuerzo / almuerzo casero / almuerzo cerca / almuerzo hoy». null = no son cuatro partes con texto. Puro.
 */
/** 29-dic · M4 (2b) · la portada de diario lleva en «dato:» la cabecera (el nombre del diario) y el titular: «dato: Diario de la Costa / ABRIMOS EL JUEVES». null = falta uno */
export function partesDeLaPortada(dato: string): { cabecera: string; titular: string } | null {
  const [antes, ...despues] = String(dato ?? '').split('/')
  if (!despues.length) return null
  const cabecera = antes.trim()
  const titular = despues.join('/').trim()
  return cabecera && titular ? { cabecera, titular } : null
}

export function partesDeLasTeclas(dato: string): { escribe: string; sugerencias: string[] } | null {
  const ps = String(dato ?? '').split('/').map((x) => x.trim())
  if (ps.length !== 4 || ps.some((x) => !x)) return null
  return { escribe: ps[0], sugerencias: ps.slice(1) }
}

const llave = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[`*_«»"'.]/g, '').replace(/[\s-]+/g, ' ').trim()
const POR_NOMBRE: ReadonlyMap<string, RecetaDeEfecto> = new Map(CATALOGO_DE_EFECTOS.flatMap((r) => [[llave(r.nombre), r], [llave(r.nombre_del_reel), r], [llave(r.id), r]] as Array<[string, RecetaDeEfecto]>))

/** el efecto por su nombre exacto (el nuestro, el del reel o su id; sin importar tildes ni mayúsculas) · null = no está en el catálogo */
export function efectoPorNombre(nombre: string): RecetaDeEfecto | null {
  return POR_NOMBRE.get(llave(nombre)) ?? null
}

/** lo que el plano pidió y quedó en pie: el efecto y, si lleva dato, el dato tal como lo escribió la mesa (se comprueba contra su fuente al dibujar) */
export interface EfectoDelPlano { id: string; dato?: string }
export interface LecturaDelEfecto { efecto: EfectoDelPlano | null; aviso: string | null }

/**
 * Lee la línea `Efecto:` de un plano: «Corte de navaja», «Blade slice», «Billete · dato: 1.200 clientes atendidos». Puro.
 * Devuelve el efecto solo si está en el catálogo, no espera a M12 y, si muestra un dato, el plano lo trae. Lo demás: sin efecto y un aviso que dice por qué.
 */
export function leerEfecto(n: number, crudo: string | undefined): LecturaDelEfecto {
  const texto = String(crudo ?? '').trim()
  if (!texto || /^(ninguno|ninguna|no|sin efecto|-|—)$/i.test(llave(texto))) return { efecto: null, aviso: null }
  const m = /^(.*?)(?:\s*[·|,;(]\s*|\s+)dato\s*:\s*(.+?)\)?\s*$/i.exec(texto)
  const nombre = (m ? m[1] : texto).trim()
  const dato = m ? m[2].trim() : ''
  const r = efectoPorNombre(nombre)
  if (!r) return { efecto: null, aviso: `plano ${n}: el efecto «${nombre}» no está en el catálogo y no se adivina` }
  if (esperaAM12(r)) return { efecto: null, aviso: `plano ${n}: «${r.nombre}» necesita ${r.necesita === 'separar_persona' ? 'separar a la persona del fondo' : 'ubicar la cara'} (M12): no se dibuja todavía` }
  if (r.dato && r.dato.fuente === 'material' && !dato) return { efecto: null, aviso: `plano ${n}: «${r.nombre}» muestra ${r.dato.que} y el plano no trae el dato: no se inventa` }
  return { efecto: { id: r.id, ...(dato && (r.dato || LLEVAN_SU_PALABRA.has(r.id)) ? { dato } : {}) }, aviso: null }
}

/** las cifras de un texto; los miles escritos con punto, coma o espacio se juntan («1.200», «1 200», «1,200» → «1200»), pero «12, 15» son dos cifras */
const cifras = (s: string): string[] => (s.match(/\d{1,3}(?:[.,\s]\d{3})+(?!\d)|\d+/g) ?? []).map((x) => x.replace(/[.,\s]/g, ''))

/**
 * «El dato es real»: el dato que pidió la mesa está, tal cual, en el material del portero. Comprobación EXACTA (código, no juicio):
 * cada cifra del dato aparece en un mismo hecho; si el dato no trae cifras, su texto aparece en un hecho. Devuelve la fuente del hecho que lo respalda.
 */
export function datoEnElMaterial(dato: string, hechos: ReadonlyArray<{ texto: string; fuente?: string }>): { ok: true; hecho: string; fuente: string | null } | { ok: false } {
  const d = dato.trim()
  if (!d) return { ok: false }
  const cs = cifras(d)
  for (const h of hechos) {
    const ok = cs.length ? cs.every((c) => cifras(h.texto).includes(c)) : llave(h.texto).includes(llave(d))
    if (ok) return { ok: true, hecho: h.texto, fuente: h.fuente ?? null }
  }
  return { ok: false }
}

// ───────────────────────── M4c-2 · varios efectos por plano y los frenos exactos (decisión de Emilio 30-nov 17:32Z: sin tope por plano)

/**
 * Lee la línea `Efecto:` con VARIOS efectos: «Corte de navaja; Palabra a lápiz», «Billete · dato: 35 años + Papel que se rasga». Puro.
 * Se separan con «;», «·» o «+» (la coma no separa: puede ir dentro de un dato, «12, 15 dólares»); un tramo que empieza con «dato:» es del efecto anterior.
 * No hay tope por plano: si hay exceso, lo juzga el director (M14). Un efecto repetido en el mismo plano se cuenta una vez.
 */
export function leerEfectos(n: number, crudo: string | undefined): { efectos: EfectoDelPlano[]; avisos: string[] } {
  const tramos: string[] = []
  for (const t of String(crudo ?? '').split(/\s*(?:;|·|\s\+\s)\s*/)) {
    const x = t.trim()
    if (!x) continue
    if (/^dato\s*:/i.test(x) && tramos.length) tramos[tramos.length - 1] += ` · ${x}`
    else tramos.push(x)
  }
  const efectos: EfectoDelPlano[] = []
  const avisos: string[] = []
  for (const t of tramos) {
    const l = leerEfecto(n, t)
    if (l.aviso) avisos.push(l.aviso)
    if (l.efecto && !efectos.some((e) => e.id === l.efecto!.id)) efectos.push(l.efecto)
  }
  return { efectos, avisos }
}

/** lo que el código frena de un efecto (CC1 · M14: `{ plano, regla, motivo }`; lo demás es criterio del director y no se recalcula aquí) */
export type ReglaDelEfecto = 'dato_no_real' | 'no_se_puede'
export interface FrenoDelEfecto { plano: number; efecto: string; regla: ReglaDelEfecto; motivo: string }

/**
 * Los frenos EXACTOS de los efectos de una pieza (solo los dos límites duros de Emilio, 17:31Z): el dato real y lo que hoy no se puede dibujar. Puro.
 *  - `no_se_puede`: fuera del catálogo, espera a M12, o muestra un dato de la cuenta del cliente y no hay datos de la cuenta;
 *  - `dato_no_real`: muestra una cifra del material y el plano no la trae, o no está en un mismo hecho del portero (`datoEnElMaterial`).
 * Un dato que sale de la propia pieza (`la_pieza`) se arma al dibujar, desde la pieza: aquí no frena.
 */
export function frenosDeLosEfectos(
  planos: ReadonlyArray<{ n: number; efectos?: ReadonlyArray<EfectoDelPlano> }>,
  material: { hechos: ReadonlyArray<{ texto: string; fuente?: string }>; hay_datos_de_la_cuenta?: boolean },
): FrenoDelEfecto[] {
  const frenos: FrenoDelEfecto[] = []
  for (const p of planos) {
    for (const e of p.efectos ?? []) {
      const r = efectoPorNombre(e.id)
      const f = (regla: ReglaDelEfecto, motivo: string) => frenos.push({ plano: p.n, efecto: e.id, regla, motivo })
      if (!r) { f('no_se_puede', `«${e.id}» no está en el catálogo de efectos`); continue }
      if (esperaAM12(r)) { f('no_se_puede', `«${r.nombre}» necesita ${r.necesita === 'separar_persona' ? 'separar a la persona del fondo' : 'ubicar la cara'}: hoy no se puede (M12)`); continue }
      if (!r.dato) continue
      if (r.dato.fuente === 'cuenta_del_cliente' && !material.hay_datos_de_la_cuenta) { f('no_se_puede', `«${r.nombre}» muestra ${r.dato.que} y no hay datos de la cuenta del cliente`); continue }
      if (r.dato.fuente !== 'material') continue
      if (!e.dato?.trim()) { f('dato_no_real', `«${r.nombre}» muestra ${r.dato.que} y el plano no trae el dato`); continue }
      // 29-dic · M4 (2b) · las teclas: cada una de las tres sugerencias tiene que estar en el material (lo que se escribe es la palabra de la pieza)
      if (r.id === 'teclas_que_predicen') {
        const pt = partesDeLasTeclas(e.dato)
        if (!pt) { f('dato_no_real', `«${r.nombre}»: el dato no trae lo que se escribe y tres sugerencias («… / … / … / …»)`); continue }
        const falta = pt.sugerencias.find((x) => !datoEnElMaterial(x, material.hechos).ok)
        if (falta) f('dato_no_real', `«${r.nombre}»: «${falta}» no está en el material del cliente`)
        continue
      }
      if (!datoEnElMaterial(e.dato, material.hechos).ok) f('dato_no_real', `«${r.nombre}»: «${e.dato.trim()}» no está en el material del cliente`)
    }
  }
  return frenos
}
