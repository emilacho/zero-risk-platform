/**
 * SPRINT 3 · M17g · TRANSICIONES Y CIERRES DE BANG MOTION (Lenovo 01-dic 08:20Z · cola de cierre del Sprint 3 · INFORME de los 3 repos de motion §1).
 *  · Bang Motion · Copyright (c) 2026 Bang Tutorial · MIT · commit c1aa65e · solo el texto de las ideas (no se copia código).
 *  · Transiciones: el menú de `references/techniques.md` §4c (9). Cierres: el «Menu penutup» de `references/opener-konsep.md` (14).
 *  · Las aperturas de ese repo (las 17 estructuras) ya están en `motion.ts` (M17d).
 * Describen, no ordenan. Cómo se animan en la composición es trabajo de CC4 (M4/M7). Puro. US$ 0.
 */
import type { FichaDelEstudio } from './ficha'

const BANG = 'Bang Motion (MIT, bangtutorial)'

type Base = Omit<FichaDelEstudio, 'clase' | 'fuente'>

const transicion = (f: Base): FichaDelEstudio => ({ ...f, clase: 'transicion', fuente: `${BANG}, menú de transiciones` })
const cierre = (f: Base): FichaDelEstudio => ({ ...f, clase: 'estructura', fuente: `${BANG}, menú de cierres` })

const LOGO_REAL = 'el logo real del cliente: no se inventa ni se redibuja'
const PANTALLA_REAL = 'la pantalla real del producto del cliente: no se inventa una interfaz ni funciones que no tiene'

export const FICHAS_DE_TRANSICION_Y_CIERRE: readonly FichaDelEstudio[] = [
  // ───────── 9 transiciones (techniques.md §4c)
  transicion({
    id: 'transicion_empuje_3d', nombre: 'Empuje a través, en 3D',
    que_es: 'La cámara entra en la escena y la atraviesa; las capas están a distinta profundidad, y las de adelante pasan más rápido que las de atrás.',
    que_logra: ['sensación de sumergirse en el mundo', 'profundidad: la pieza deja de verse plana'],
    ritmo: 'un empuje que acelera hacia el corte',
    como_se_ve: ['capas que se abren al paso de la cámara', 'lo cercano pasa veloz y desenfocado'],
    pide: { duro: [], ayuda: ['un motivo para entrar: una pantalla, un hueco, una puerta'] },
    ejemplos: ['la cámara se mete en la pantalla del celular y sale en la escena siguiente', 'se entra por la vitrina de una tienda'],
    parientes: ['transicion_cambio_de_fondo'],
  }),
  transicion({
    id: 'transicion_tarjeta_que_gira', nombre: 'Tarjeta que gira y entra',
    que_es: 'El objeto de la escena siguiente llega desde el fondo girando sobre su eje, mientras el anterior se va girando al revés.',
    que_logra: ['algo premium y táctil', 'continuidad: un objeto le pasa la posta al otro'],
    como_se_ve: ['tarjetas o paneles con perspectiva', 'un giro de unos 35° que se endereza al llegar'],
    pide: { duro: [], ayuda: ['objetos con forma de tarjeta: una foto, una pantalla, un producto en caja'] },
    ejemplos: ['la tarjeta de un plan da la vuelta y muestra el siguiente', 'fotos del catálogo que entran girando una tras otra'],
    parientes: ['transicion_objeto_por_el_lente'],
  }),
  transicion({
    id: 'transicion_objeto_por_el_lente', nombre: 'Objeto que pasa por el lente, con grosor',
    que_es: 'Un objeto con volumen (un logo en relieve, una tarjeta de vidrio, una pieza 3D) crece hacia la cámara, tapa el cuadro un instante y la escena cambia detrás.',
    que_logra: ['un corte de cine', 'un objeto de la marca protagoniza el cambio'],
    como_se_ve: ['el objeto crece de 1 a unas 2,5 veces', 'desenfoque en la dirección del movimiento'],
    pide: { duro: [], ayuda: ['un objeto con volumen que tenga sentido para la marca'] },
    ejemplos: ['la llave del local vuela hacia la cámara y del otro lado aparece el local abierto', 'una tarjeta de vidrio con el precio pasa por delante'],
    parientes: ['transicion_tarjeta_que_gira', 'transicion_cambio_de_fondo'],
  }),
  transicion({
    id: 'transicion_barrido_de_luz', nombre: 'Barrido de luz',
    que_es: 'Una luz suave entra desde un borde y cubre parte del cuadro en el momento del corte.',
    que_logra: ['un cambio suave y cálido', 'sensación de película'],
    como_se_ve: ['un resplandor que cubre entre el 40 y el 60 % del cuadro, no todo', 'el color del resplandor es el de acento de la marca'],
    pide: { duro: [], ayuda: ['los colores de la marca'] },
    ejemplos: ['el atardecer en una terraza que pasa al interior de noche', 'un cambio de escena en un video de boda'],
    parientes: ['transicion_cambio_de_fondo'],
  }),
  transicion({
    id: 'transicion_mascara_de_marca', nombre: 'Máscara con la forma de la marca',
    que_es: 'La escena siguiente aparece a través de un hueco con la forma del logo o de una letra de la marca, que crece hasta ocupar el cuadro.',
    que_logra: ['la marca presente en el cambio sin decirlo', 'recordación'],
    como_se_ve: ['un hueco con la forma del logo que se agranda', 'la escena nueva se ve adentro antes de llenarlo todo'],
    pide: { duro: [LOGO_REAL], ayuda: ['un logo con forma clara'] },
    ejemplos: ['la letra inicial de la marca se abre y muestra el taller', 'el círculo del logo crece y deja ver el plato'],
    parientes: ['transicion_cambio_de_fondo'],
  }),
  transicion({
    id: 'transicion_latigazo', nombre: 'Latigazo con desenfoque',
    que_es: 'Todo el cuadro se desplaza rápido hacia un lado con desenfoque en la dirección del movimiento y llega a la escena siguiente.',
    que_logra: ['energía', 'ritmo rápido'],
    ritmo: 'unos 0,3 s, con dirección que cambia de un uso al siguiente',
    como_se_ve: ['un desplazamiento corto y borroso', 'la dirección alterna entre izquierda y derecha'],
    pide: { duro: [], ayuda: [] },
    ejemplos: ['un reel de ofertas que pasa de producto en producto', 'el cambio entre dos jugadas en un video deportivo'],
  }),
  transicion({
    id: 'transicion_cambio_de_foco', nombre: 'Cambio de foco',
    que_es: 'La escena anterior se desenfoca y se aleja hacia atrás, mientras la nueva llega nítida desde adelante.',
    que_logra: ['un paso narrativo: de una idea a la siguiente', 'calma'],
    como_se_ve: ['lo viejo se achica y se nubla', 'lo nuevo entra en foco'],
    pide: { duro: [], ayuda: [] },
    ejemplos: ['de la vitrina al detalle del producto', 'del recuerdo al presente en una historia de marca'],
  }),
  transicion({
    id: 'transicion_coreografia_superpuesta', nombre: 'Coreografía superpuesta, sin corte',
    que_es: 'Los elementos de la escena anterior salen rápido mientras los de la nueva ya están entrando; la cámara sigue respirando y no hay corte.',
    que_logra: ['fluidez: una sola pieza continua', 'la sensación de que todo está vivo'],
    ritmo: 'la salida y la entrada se cruzan; ese cruce es lo que da vida',
    como_se_ve: ['salidas rápidas con desenfoque', 'entradas que empiezan antes de que la salida termine'],
    pide: { duro: [], ayuda: [] },
    ejemplos: ['los ingredientes salen mientras entra el plato terminado', 'las palabras de una frase se van mientras llega la siguiente'],
  }),
  transicion({
    id: 'transicion_cambio_de_fondo', nombre: 'Cambio de fondo tras el tapado',
    que_es: 'El fondo cambia (de oscuro a claro, o a un bloque de color) justo en el instante en que otra transición tapa el cuadro.',
    que_logra: ['marca el inicio de un segmento nuevo', 'el cambio se siente natural, no un salto'],
    como_se_ve: ['un empuje, una tarjeta, un objeto, una luz o una máscara tapa el cuadro', 'al destaparse, el fondo ya es otro'],
    pide: { duro: [], ayuda: [] },
    ejemplos: ['de la noche al día en el recorrido de un negocio', 'del problema en gris a la solución en los colores de la marca'],
    parientes: ['transicion_empuje_3d', 'transicion_objeto_por_el_lente', 'transicion_barrido_de_luz', 'transicion_mascara_de_marca'],
  }),

  // ───────── 14 cierres (opener-konsep.md, «Menu penutup»)
  cierre({
    id: 'cierre_logo_nace_del_objeto', nombre: 'El logo nace del último objeto',
    que_es: 'El último objeto de la pieza se transforma en el logo, o su forma se cierra y resulta ser el logo.',
    que_logra: ['la marca como desenlace natural', 'recordación'],
    como_se_ve: ['una transformación continua del objeto al logo'],
    pide: { duro: [LOGO_REAL], ayuda: ['un objeto cuya forma se parezca algo al logo'] },
    ejemplos: ['la taza de café se convierte en el círculo del logo', 'el camino del recorrido se cierra en la letra de la marca'],
    parientes: ['cierre_camara_se_aleja_y_es_el_logo'],
  }),
  cierre({
    id: 'cierre_camara_se_aleja_y_es_el_logo', nombre: 'La cámara se aleja y el mundo es el logo',
    que_es: 'La cámara se aleja y se descubre que todo lo que se vio forma la figura del logo.',
    que_logra: ['sorpresa al final', 'la marca contiene la historia'],
    como_se_ve: ['un alejamiento largo', 'la escena entera dibuja el logo'],
    pide: { duro: [LOGO_REAL], ayuda: [] },
    ejemplos: ['las mesas del restaurante vistas desde arriba forman el logo', 'las calles del mapa de entregas dibujan la marca'],
    parientes: ['cierre_logo_nace_del_objeto'],
  }),
  cierre({
    id: 'cierre_logo_reemplaza_la_palabra', nombre: 'El logo reemplaza la palabra clave',
    que_es: 'En la última frase, la palabra más importante se cambia por el logo.',
    que_logra: ['la marca queda dicha sin un cartel aparte', 'remate limpio'],
    como_se_ve: ['una frase corta en pantalla', 'una palabra se desvanece y en su lugar entra el logo'],
    pide: { duro: [LOGO_REAL], ayuda: ['una frase final corta'] },
    ejemplos: ['«Tu casa, más segura con [logo]»', '«El mejor café es [logo]»'],
  }),
  cierre({
    id: 'cierre_llamado_en_la_escena', nombre: 'Llamado a la acción dentro de la escena',
    que_es: 'El llamado a la acción ocurre en el mundo de la pieza: un botón de la pantalla o un objeto que se presiona, no un texto flotando.',
    que_logra: ['la acción se ve hecha, no pedida', 'naturalidad'],
    como_se_ve: ['una mano o un cursor presiona un botón real', 'la respuesta del botón cierra la pieza'],
    pide: { duro: [], ayuda: ['un botón o un objeto que tenga sentido presionar'] },
    ejemplos: ['se presiona «Reservar» en la pantalla y se confirma la cita', 'el timbre de la tienda suena al tocarlo'],
  }),
  cierre({
    id: 'cierre_bucle', nombre: 'Bucle sin costura',
    que_es: 'El último cuadro empalma con el primero, y la pieza se puede ver en bucle sin notar dónde empieza.',
    que_logra: ['más reproducciones: el video vuelve a empezar solo', 'sensación de pieza redonda'],
    como_se_ve: ['el final lleva al mismo encuadre del inicio'],
    pide: { duro: [], ayuda: ['pensar el inicio y el final juntos'] },
    ejemplos: ['la puerta que se abre al inicio se cierra al final en el mismo plano', 'la taza vacía del final es la del primer cuadro'],
    parientes: ['cierre_eco_de_la_apertura'],
  }),
  cierre({
    id: 'cierre_alto_en_seco', nombre: 'Alto en seco',
    que_es: 'Todo el movimiento se detiene a la vez, aparece una sola frase y la pieza corta.',
    que_logra: ['contundencia', 'la última frase pesa más'],
    ritmo: 'después de mucho movimiento, quietud total',
    como_se_ve: ['todo congelado', 'una frase sola'],
    pide: { duro: [], ayuda: ['una frase final fuerte'] },
    ejemplos: ['«Sin excusas.» tras un reel de entrenamiento', '«Hecho a mano. Desde 1998.»'],
  }),
  cierre({
    id: 'cierre_la_entrega', nombre: 'La entrega',
    que_es: 'El objeto protagonista ya llegó a destino y entra la mano o el pie de quien lo recibe; la marca está solo en la etiqueta, sin placa final.',
    que_logra: ['cierre humano', 'la promesa cumplida se ve'],
    como_se_ve: ['el objeto en su lugar final', 'una mano que lo toma', 'la marca discreta en el objeto'],
    pide: { duro: ['el producto y su etiqueta, los reales del cliente'], ayuda: [] },
    ejemplos: ['el pedido llega a la puerta y una mano lo recibe', 'la planta llega al balcón y alguien la riega'],
    parientes: ['relevo_de_objetos'],
  }),
  cierre({
    id: 'cierre_eco_de_la_apertura', nombre: 'Eco de la apertura',
    que_es: 'El logo toma la forma o las capas del objeto de la apertura y sale por el mismo borde por donde entró; el último cuadro vacío es igual al primero.',
    que_logra: ['la pieza se siente pensada de principio a fin', 'recordación'],
    como_se_ve: ['el motivo del inicio vuelve al final', 'el cuadro queda vacío como empezó'],
    pide: { duro: [LOGO_REAL], ayuda: [] },
    ejemplos: ['la hoja que entró por la izquierda sale por la izquierda convertida en logo'],
    parientes: ['cierre_bucle'],
  }),
  cierre({
    id: 'cierre_direccion_y_nombre', nombre: 'De la dirección al nombre',
    que_es: 'Se escribe la dirección web, se borra letra por letra desde la izquierda y en el mismo lugar se escribe el nombre de la marca; queda quieto 2 o 3 s y se funde con el fondo.',
    que_logra: ['la dirección y el nombre quedan unidos', 'un final simple y legible'],
    ritmo: 'tipeo, borrado, tipeo y pausa de 2 a 3 s',
    como_se_ve: ['texto que se escribe y se borra en el mismo lugar', 'una pausa larga al final'],
    pide: { duro: ['la dirección web y el nombre, los reales del cliente'], ayuda: [] },
    ejemplos: ['de «tutienda.ec» al nombre de la tienda'],
  }),
  cierre({
    id: 'cierre_dispositivo_en_pedestal', nombre: 'Dispositivo en pedestal',
    que_es: 'Un dispositivo con la pantalla del producto gira despacio sobre un pedestal; al lado aparece la invitación palabra por palabra, y el ícono crece hacia la cámara y se vuelve el fondo.',
    que_logra: ['cierre de lanzamiento', 'el producto como protagonista'],
    como_se_ve: ['un teléfono o una computadora girando lento', 'texto que entra palabra por palabra', 'el ícono llena el cuadro y se aleja como remate'],
    pide: { duro: [PANTALLA_REAL], ayuda: ['el ícono de la aplicación'] },
    ejemplos: ['la aplicación de reservas gira con su pantalla de inicio', 'la tienda en línea en una tableta'],
  }),
  cierre({
    id: 'cierre_letras_como_escenario', nombre: 'Las letras de la marca como escenario',
    que_es: 'Personas posan atravesando letras o el símbolo gigante de la marca; el color y las personas cambian a cada golpe de música. Es un momento firma.',
    que_logra: ['identidad fuerte y festiva', 'la marca como lugar al que se pertenece'],
    ritmo: 'un cambio por golpe de música',
    como_se_ve: ['letras enormes de la marca', 'personas que pasan a través o posan en ellas'],
    pide: { duro: [LOGO_REAL, 'si son personas del cliente, sus fotos reales'], ayuda: [] },
    ejemplos: ['clientes de un gimnasio saltando a través de la inicial de la marca'],
    parientes: ['logo_como_escenario'],
  }),
  cierre({
    id: 'cierre_portal_al_logo', nombre: 'Portal al logo',
    que_es: 'La cámara entra en un hueco con forma (una cerradura, un portal, una letra); del otro lado de lo oscuro aparece el logo.',
    que_logra: ['un final con misterio', 'el paso a la marca como destino'],
    como_se_ve: ['un empuje hacia un hueco', 'oscuridad breve', 'el logo del otro lado'],
    pide: { duro: [LOGO_REAL], ayuda: [] },
    ejemplos: ['la cerradura de la puerta del local lleva al logo', 'la «O» del nombre se vuelve un túnel'],
    parientes: ['transicion_empuje_3d', 'transicion_mascara_de_marca'],
  }),
  cierre({
    id: 'cierre_objeto_al_podio', nombre: 'Objeto al podio',
    que_es: 'El objeto principal cae y aterriza en un podio que se arma con bloques que suben desde abajo.',
    que_logra: ['el producto como ganador', 'cierre con peso'],
    como_se_ve: ['bloques que suben y se unen en una base', 'el objeto que cae y se asienta'],
    pide: { duro: ['el producto real del cliente'], ayuda: [] },
    ejemplos: ['la zapatilla nueva cae sobre su podio', 'el trofeo del aniversario en su base'],
  }),
  cierre({
    id: 'cierre_nombre_que_se_enfoca', nombre: 'El nombre que se enfoca',
    que_es: 'Sobre el color más oscuro de la marca, el nombre grande y borroso se achica hasta quedar nítido; el lema entra palabra por palabra, con anillos concéntricos apenas visibles.',
    que_logra: ['elegancia', 'la marca como última imagen'],
    como_se_ve: ['un fondo plano del color de la marca', 'el nombre pasa de borroso a nítido', 'anillos suaves alrededor'],
    pide: { duro: ['el nombre y el lema, los reales del cliente'], ayuda: ['los colores de la marca'] },
    ejemplos: ['el cierre de un video de una firma de abogados', 'una marca de cosmética al final de su anuncio'],
  }),
]
