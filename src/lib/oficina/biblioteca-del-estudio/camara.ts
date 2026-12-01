/**
 * SPRINT 3 · M17f · FICHAS «CÁMARA Y LENTE» (dale de Emilio vía Lenovo 01-dic 07:35Z · GO M17).
 *  · Fuente: el «Cinema Studio» de open-higgsfield-ai (MIT según su README · sunnychase · commit 3364a34): `src/lib/promptUtils.js`
 *    trae 6 cuerpos de cámara (`CAMERA_MAP`), 11 lentes (`LENS_MAP`), 6 focales de 8 a 85 mm (`FOCAL_PERSPECTIVE`) y 3 aperturas (`APERTURE_EFFECT`),
 *    y `buildNanoBananaPrompt` arma el pedido de imagen con «shot on a <cámara>», «using a <lente> at <focal>mm (<perspectiva>)» y «aperture <f>, <efecto>».
 *  · Cada ficha DESCRIBE qué look da esa opción, su uso típico y en qué piezas sirve, y deja en «cómo se ve» las palabras exactas que la fuente agrega
 *    al pedido de imagen (con «an» donde la fuente escribe «a extreme» y «a ultra-sharp»), para que la mesa pida tomas con look de cine con palabras
 *    precisas (sobre todo para clientes sin material propio).
 *  · ⛔ solo donde toca el material real del cliente (el producto de cerca, una persona real). No se instala la app ni se usa su proveedor. Puro. US$ 0.
 */
import type { FichaDelEstudio } from './ficha'

const FUENTE = 'Cinema Studio de open-higgsfield-ai (MIT, sunnychase)'
const INTERPRETA = 'el modelo de imagen interpreta las palabras: da el look, no la física exacta de esa cámara o lente'

type Base = Omit<FichaDelEstudio, 'clase' | 'fuente' | 'riesgos'> & { riesgos: string[] }

const de = (grupo: string) => (f: Base): FichaDelEstudio => ({ ...f, clase: 'camara', riesgos: [...f.riesgos, INTERPRETA], fuente: `${FUENTE}, ${grupo}` })
const camara = de('cuerpos de cámara')
const lente = de('lentes')
const focal = de('focales')
const diafragma = de('aperturas')

const PRODUCTO_REAL = 'el producto que se ve de cerca es el real del cliente: no se inventan su textura, sus detalles ni su etiqueta'
const PERSONA_REAL = 'si es una persona real del cliente, su foto real: no se inventa su cara'

export const FICHAS_DE_CAMARA: readonly FichaDelEstudio[] = [
  // ───────── 6 cuerpos de cámara
  camara({
    id: 'camara_digital_modular_8k', nombre: 'Cámara digital modular 8K',
    que_es: 'El look de una cámara de cine digital de alta gama: imagen limpia, muy definida y con mucho rango entre luces y sombras.',
    que_logra: ['producción grande y moderna', 'detalle que aguanta un recorte o un acercamiento'],
    como_se_ve: ['nitidez alta, sin grano', 'colores controlados, sombras con detalle', 'en el pedido de imagen: «shot on a modular 8K digital cinema camera»'],
    pide: { duro: [], ayuda: ['una escena con detalle que valga la pena mostrar'] },
    riesgos: ['puede verse fría o de catálogo si la marca es cálida y cercana'],
    ejemplos: ['la portada de un lanzamiento de tecnología', 'un plano general de una obra terminada, con cada material visible'],
    parientes: ['camara_digital_gran_formato'],
  }),
  camara({
    id: 'camara_digital_full_frame', nombre: 'Cámara digital de cine full frame',
    que_es: 'El look de un sensor grande de cine digital: fondo que se separa con suavidad y una imagen amplia y natural.',
    que_logra: ['cine contemporáneo sin exageración', 'personas y objetos que se despegan del fondo'],
    como_se_ve: ['profundidad de campo corta con naturalidad', 'transiciones suaves entre foco y desenfoque', 'en el pedido de imagen: «shot on a full-frame digital cinema camera»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['es un look muy visto: necesita una buena idea encima'],
    ejemplos: ['una dueña de negocio contando su historia en su local', 'un reel de marca con tono de documental moderno'],
  }),
  camara({
    id: 'camara_pelicula_70mm', nombre: 'Cámara de película 70 mm de gran formato',
    que_es: 'El look del cine épico en película de gran formato: imagen enorme, rica y con textura fina de película.',
    que_logra: ['grandeza, ocasión especial', 'una sensación de clásico'],
    como_se_ve: ['paisajes y espacios amplios con mucho detalle', 'colores profundos y grano muy fino', 'en el pedido de imagen: «shot on a grand format 70mm film camera»'],
    pide: { duro: [], ayuda: ['un espacio amplio o un momento que merezca solemnidad'] },
    riesgos: ['solemne de más para una promoción del día'],
    ejemplos: ['el aniversario de una marca con muchos años', 'un plano general de un paisaje para una agencia de viajes'],
    parientes: ['camara_pelicula_16mm'],
  }),
  camara({
    id: 'camara_digital_s35_estudio', nombre: 'Cámara digital de estudio Super 35',
    que_es: 'El look estándar del cine y la publicidad digital: equilibrado, versátil y con la profundidad de campo de cine de siempre.',
    que_logra: ['acabado profesional sin llamar la atención', 'una base neutra sobre la que manda la luz y el color'],
    como_se_ve: ['encuadres de cine clásico', 'desenfoque moderado del fondo', 'en el pedido de imagen: «shot on a Super 35 studio digital camera»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['sin una luz o una paleta con carácter, queda correcto pero plano'],
    ejemplos: ['un anuncio de servicio con tono serio', 'la toma de un equipo de trabajo en su oficina'],
  }),
  camara({
    id: 'camara_pelicula_16mm', nombre: 'Cámara de película 16 mm clásica',
    que_es: 'El look de la película pequeña: grano visible, colores con carácter y una textura de archivo o de cine independiente.',
    que_logra: ['nostalgia, cercanía, autenticidad', 'una imagen que se siente vivida, no fabricada'],
    como_se_ve: ['grano marcado', 'bordes y contraste más suaves', 'colores un poco desplazados, cálidos', 'en el pedido de imagen: «shot on a classic 16mm film camera»'],
    pide: { duro: [], ayuda: ['una historia con tiempo o con oficio'] },
    riesgos: ['el grano puede leerse como baja calidad en un producto de tecnología', 'se pierde detalle fino'],
    ejemplos: ['la historia de una panadería familiar contada como recuerdo', 'un reel de oficio artesanal'],
    parientes: ['camara_pelicula_70mm', 'lente_prime_vintage'],
  }),
  camara({
    id: 'camara_digital_gran_formato', nombre: 'Cámara digital premium de gran formato',
    que_es: 'El look del sensor digital más grande: una imagen muy amplia, con fondo que se funde y una sensación de lujo.',
    que_logra: ['lujo, exclusividad', 'presencia: el sujeto se ve más grande que la vida'],
    como_se_ve: ['desenfoque de fondo muy suave aun con encuadres abiertos', 'detalle fino y tonos sedosos', 'en el pedido de imagen: «shot on a premium large-format digital cinema camera»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['un lujo que no corresponde al precio real de la marca promete de más'],
    ejemplos: ['la portada de una colección de joyería', 'el interior de un hotel boutique'],
    parientes: ['camara_digital_modular_8k'],
  }),

  // ───────── 11 lentes
  lente({
    id: 'lente_basculante_creativo', nombre: 'Lente basculante creativo',
    que_es: 'Un lente que inclina el plano de foco: deja nítida una franja y desenfoca el resto, a veces con efecto de maqueta.',
    que_logra: ['una mirada distinta sobre algo cotidiano', 'el efecto miniatura: lo grande parece de juguete'],
    como_se_ve: ['una franja de foco en diagonal o en horizontal', 'arriba y abajo muy desenfocados', 'en el pedido de imagen: «using a creative tilt lens effect»'],
    pide: { duro: [], ayuda: ['un plano desde arriba de una calle, un local o una mesa'] },
    riesgos: ['el efecto maqueta resta seriedad', 'cansa si se repite en toda la pieza'],
    ejemplos: ['una calle del barrio vista desde arriba, como maqueta, para un negocio de reparto', 'una mesa de trabajo con solo la herramienta en foco'],
  }),
  lente({
    id: 'lente_anamorfico_compacto', nombre: 'Lente anamórfico compacto',
    que_es: 'Un anamórfico pequeño: el aire panorámico del cine con destellos y desenfoques ovalados, más discreto que el clásico.',
    que_logra: ['cine sin exagerar', 'movimiento y cercanía con un toque panorámico'],
    como_se_ve: ['destellos horizontales suaves', 'desenfoque ovalado', 'en el pedido de imagen: «using a compact anamorphic lens»'],
    pide: { duro: [], ayuda: ['luces en el cuadro que puedan dar destellos'] },
    riesgos: ['en vertical el aire panorámico se pierde y queda el destello solo'],
    ejemplos: ['un reel de cámara en mano en un taller', 'la noche de una cafetería con luces cálidas'],
    parientes: ['lente_anamorfico_clasico'],
  }),
  lente({
    id: 'lente_macro_extremo', nombre: 'Lente macro extremo',
    que_es: 'Un lente para acercarse muchísimo: muestra texturas y detalles que a simple vista no se ven.',
    que_logra: ['asombro por el detalle', 'deseo: el producto se siente al tacto'],
    como_se_ve: ['el cuadro lleno con una superficie o un detalle', 'foco muy fino y todo lo demás fundido', 'en el pedido de imagen: «using an extreme macro lens»'],
    pide: { duro: [PRODUCTO_REAL], ayuda: ['el producto real con buena luz'] },
    riesgos: ['de tan cerca no se reconoce qué es', 'un detalle inventado es una mentira sobre el producto'],
    ejemplos: ['la gota que cae sobre un grano de café', 'la costura de una prenda en primer plano'],
    parientes: ['macro_de_producto', 'lente_prime_nitido_clinico'],
  }),
  lente({
    id: 'lente_prime_cine_70s', nombre: 'Lente prime de cine de los 70',
    que_es: 'Un lente fijo de época: contraste suave, destellos cálidos y una imagen con el sabor del cine de los setenta.',
    que_logra: ['nostalgia con estilo', 'calidez, humanidad'],
    como_se_ve: ['negros lavados, contraste bajo', 'destellos y halos alrededor de las luces', 'en el pedido de imagen: «using a 1970s cinema prime lens»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['puede parecer filtro de moda si la marca no tiene nada de retro'],
    ejemplos: ['un negocio que celebra décadas de historia', 'una tienda de discos o de ropa usada'],
    parientes: ['lente_prime_vintage'],
  }),
  lente({
    id: 'lente_anamorfico_clasico', nombre: 'Lente anamórfico clásico',
    que_es: 'El anamórfico del cine de pantalla ancha: destellos largos horizontales, desenfoque ovalado y bordes con carácter.',
    que_logra: ['épica de cine', 'una sensación de estreno'],
    como_se_ve: ['destellos azulados o dorados que cruzan el cuadro', 'fondos ovalados', 'bordes que se deforman un poco', 'en el pedido de imagen: «using a classic anamorphic lens»'],
    pide: { duro: [], ayuda: ['luces fuertes en el cuadro'] },
    riesgos: ['destellos que tapan el mensaje', 'muy de película de acción para una marca tranquila'],
    ejemplos: ['el teaser de un lanzamiento', 'una toma nocturna de un local con letreros encendidos'],
    parientes: ['lente_anamorfico_compacto'],
  }),
  lente({
    id: 'lente_prime_moderno_premium', nombre: 'Lente prime moderno premium',
    que_es: 'Un lente fijo actual de gama alta: nítido, limpio y fiel en color, con un desenfoque suave y parejo.',
    que_logra: ['claridad y calidad', 'confianza: nada distrae'],
    como_se_ve: ['nitidez pareja de borde a borde', 'colores fieles, sin destellos', 'en el pedido de imagen: «using a premium modern prime lens»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['sin carácter propio: la escena tiene que poner la emoción'],
    ejemplos: ['el retrato del equipo de una clínica', 'un producto sobre fondo limpio para un anuncio'],
  }),
  lente({
    id: 'lente_prime_calido', nombre: 'Lente prime cálido de cine',
    que_es: 'Un lente fijo con tono cálido: piel agradable, luces doradas y una imagen acogedora.',
    que_logra: ['calidez, hospitalidad', 'cercanía con las personas'],
    como_se_ve: ['tonos dorados y de piel favorecidos', 'contraste amable', 'en el pedido de imagen: «using a warm-toned cinema prime lens»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['cambia los colores de la marca hacia el amarillo', 'un producto blanco o azul puede verse sucio'],
    ejemplos: ['una cena familiar en un restaurante', 'un saludo de fin de año del equipo'],
  }),
  lente({
    id: 'lente_bokeh_en_remolino', nombre: 'Lente de retrato con desenfoque en remolino',
    que_es: 'Un lente de retrato de diseño antiguo: el fondo desenfocado gira alrededor del sujeto como un remolino.',
    que_logra: ['un retrato con personalidad', 'la mirada va directo al centro'],
    como_se_ve: ['fondo en espiral', 'centro nítido y bordes muy suaves', 'en el pedido de imagen: «using a swirl bokeh portrait lens»'],
    pide: { duro: [PERSONA_REAL], ayuda: ['un fondo con luces o con hojas'] },
    riesgos: ['el remolino roba la atención si el sujeto no es fuerte'],
    ejemplos: ['el retrato de una artesana con su obra', 'una prenda sobre un maniquí en un jardín'],
    parientes: ['diafragma_f1_4', 'focal_85mm'],
  }),
  lente({
    id: 'lente_prime_vintage', nombre: 'Lente prime vintage',
    que_es: 'Un lente fijo antiguo: algo menos nítido, con destellos y caída de luz en las esquinas.',
    que_logra: ['autenticidad, imperfección con encanto', 'memoria'],
    como_se_ve: ['esquinas más oscuras', 'destellos y halos', 'nitidez suave', 'en el pedido de imagen: «using a vintage prime lens»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['puede verse descuidado en vez de buscado'],
    ejemplos: ['una barbería de toda la vida', 'la receta de la abuela en una cocina'],
    parientes: ['lente_prime_cine_70s', 'camara_pelicula_16mm'],
  }),
  lente({
    id: 'lente_filtro_halation', nombre: 'Filtro de difusión con halo',
    que_es: 'Un filtro que difumina las luces altas: alrededor de lo brillante aparece un halo suave, como en un sueño.',
    que_logra: ['suavidad, ensueño, romanticismo', 'piel y luces amables'],
    como_se_ve: ['brillos con halo rojizo o blanco', 'contraste reducido', 'en el pedido de imagen: «using a halation diffusion filter»'],
    pide: { duro: [], ayuda: ['luces encendidas o una ventana en el cuadro'] },
    riesgos: ['quita definición al producto', 'se ve borroso en pantallas pequeñas si se exagera'],
    ejemplos: ['una boda o un evento de noche', 'una línea de cosmética con tono delicado'],
  }),
  lente({
    id: 'lente_prime_nitido_clinico', nombre: 'Lente prime nítido clínico',
    que_es: 'Un lente fijo de máxima nitidez: todo definido, sin destellos ni suavidad.',
    que_logra: ['precisión, rigor técnico', 'el detalle como prueba'],
    como_se_ve: ['contornos muy marcados', 'texturas visibles al máximo', 'en el pedido de imagen: «using an ultra-sharp clinical prime lens»'],
    pide: { duro: [PRODUCTO_REAL], ayuda: [] },
    riesgos: ['frío y duro con personas', 'muestra también los defectos'],
    ejemplos: ['una pieza mecánica para un taller industrial', 'un instrumento de laboratorio'],
    parientes: ['lente_macro_extremo'],
  }),

  // ───────── 6 focales (8 a 85 mm)
  focal({
    id: 'focal_8mm', nombre: 'Focal 8 mm · ultra gran angular',
    que_es: 'Un ángulo de visión enorme: entra casi todo el espacio y las líneas se curvan en los bordes.',
    que_logra: ['amplitud, energía, algo de vértigo', 'el espectador dentro de la escena'],
    como_se_ve: ['líneas curvas en los bordes', 'lo cercano enorme y lo lejano diminuto', 'en el pedido de imagen: «at 8mm (ultra-wide perspective)»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['deforma caras y productos', 'los espacios parecen más grandes de lo que son'],
    ejemplos: ['un salto en un parque de patinetas para una tienda deportiva', 'el interior de un auto desde el tablero'],
    parientes: ['focal_14mm'],
  }),
  focal({
    id: 'focal_14mm', nombre: 'Focal 14 mm · gran angular',
    que_es: 'Un ángulo muy abierto sin la curva del ojo de pez: muestra espacios completos.',
    que_logra: ['amplitud, espacio', 'contexto: dónde pasa todo'],
    como_se_ve: ['el espacio entero en un cuadro', 'perspectiva exagerada en primer plano', 'en el pedido de imagen: «at 14mm (wide-angle perspective)»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['un local puede parecer más grande que el real'],
    ejemplos: ['el interior de una bodega', 'una sala de clases completa para un instituto'],
    parientes: ['focal_8mm', 'focal_24mm'],
  }),
  focal({
    id: 'focal_24mm', nombre: 'Focal 24 mm · gran angular dinámico',
    que_es: 'Un angular de uso cotidiano en cine: abre el espacio y da movimiento sin deformar mucho.',
    que_logra: ['dinamismo, acción', 'cercanía con contexto'],
    como_se_ve: ['persona y entorno en el mismo cuadro', 'sensación de movimiento al acercarse', 'en el pedido de imagen: «at 24mm (wide-angle dynamic perspective)»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['muy cerca de una cara la deforma'],
    ejemplos: ['un chef moviéndose en la cocina', 'un técnico trabajando en una obra'],
    parientes: ['focal_14mm', 'focal_35mm'],
  }),
  focal({
    id: 'focal_35mm', nombre: 'Focal 35 mm · perspectiva natural de cine',
    que_es: 'La focal de contar historias: se parece a como mira una persona, con algo de contexto.',
    que_logra: ['naturalidad, documental', 'quien ve se siente presente'],
    como_se_ve: ['proporciones naturales', 'el sujeto y lo que lo rodea', 'en el pedido de imagen: «at 35mm (natural cinematic perspective)»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['neutra: si todo va a 35 mm, la pieza no tiene variedad de planos'],
    ejemplos: ['la dueña de una floristería atendiendo', 'una conversación en una oficina'],
    parientes: ['focal_24mm', 'focal_50mm'],
  }),
  focal({
    id: 'focal_50mm', nombre: 'Focal 50 mm · retrato estándar',
    que_es: 'La focal «normal»: sin deformación, buena para medio cuerpo y para objetos.',
    que_logra: ['honestidad, sin trucos', 'atención sobre el sujeto'],
    como_se_ve: ['proporciones fieles', 'fondo algo desenfocado', 'en el pedido de imagen: «at 50mm (standard portrait perspective)»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['menos espectacular que una angular o un tele'],
    ejemplos: ['un producto sobre una mesa con su entorno', 'el retrato de medio cuerpo de un asesor'],
    parientes: ['focal_35mm', 'focal_85mm'],
  }),
  focal({
    id: 'focal_85mm', nombre: 'Focal 85 mm · retrato clásico',
    que_es: 'La focal clásica del retrato: comprime el fondo y favorece la cara.',
    que_logra: ['elegancia, intimidad', 'el sujeto aislado del mundo'],
    como_se_ve: ['fondo muy comprimido y desenfocado', 'rasgos favorecidos', 'en el pedido de imagen: «at 85mm (classic portrait perspective)»'],
    pide: { duro: [PERSONA_REAL], ayuda: [] },
    riesgos: ['pierde el contexto: no se ve dónde está'],
    ejemplos: ['el retrato del fundador para una página de nosotros', 'un detalle de producto con fondo limpio'],
    parientes: ['focal_50mm', 'lente_bokeh_en_remolino'],
  }),

  // ───────── 3 aperturas
  diafragma({
    id: 'diafragma_f1_4', nombre: 'Apertura f/1.4 · foco corto',
    que_es: 'El diafragma muy abierto: una franja de foco muy fina y el resto en un desenfoque cremoso.',
    que_logra: ['intimidad, foco en un solo detalle', 'sensación premium'],
    como_se_ve: ['fondo y primer plano fundidos', 'luces del fondo en círculos suaves', 'en el pedido de imagen: «aperture f/1.4, shallow depth of field, creamy bokeh»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['si el foco cae en el lugar equivocado, se pierde lo importante', 'no se lee el entorno'],
    ejemplos: ['la mano que sirve un café, con el local desenfocado', 'una joya con luces detrás'],
    parientes: ['diafragma_f4', 'lente_bokeh_en_remolino'],
  }),
  diafragma({
    id: 'diafragma_f4', nombre: 'Apertura f/4 · foco equilibrado',
    que_es: 'Un diafragma intermedio: el sujeto nítido y el fondo algo suave, aún reconocible.',
    que_logra: ['claridad con algo de profundidad', 'equilibrio entre persona y lugar'],
    como_se_ve: ['el sujeto entero en foco', 'el entorno legible', 'en el pedido de imagen: «aperture f/4, balanced depth of field»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['sin la magia del fondo fundido ni la nitidez total'],
    ejemplos: ['un grupo de dos o tres personas en su lugar de trabajo', 'un producto con su caja al lado'],
    parientes: ['diafragma_f1_4', 'diafragma_f11'],
  }),
  diafragma({
    id: 'diafragma_f11', nombre: 'Apertura f/11 · todo en foco',
    que_es: 'El diafragma cerrado: nítido desde lo más cercano hasta el fondo.',
    que_logra: ['información completa', 'orden, transparencia'],
    como_se_ve: ['primer plano y fondo igual de nítidos', 'paisajes y espacios con todo legible', 'en el pedido de imagen: «aperture f/11, deep focus clarity, sharp foreground to background»'],
    pide: { duro: [], ayuda: [] },
    riesgos: ['nada se separa: puede verse plano', 'muestra el desorden del fondo'],
    ejemplos: ['una vista de una planta de producción', 'una mesa con varios platos, todos visibles'],
    parientes: ['diafragma_f4'],
  }),
]
