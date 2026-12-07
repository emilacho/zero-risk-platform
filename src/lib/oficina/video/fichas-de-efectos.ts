/**
 * Sprint 3 · M4c-2 · LAS FICHAS DE LOS 20 EFECTOS con la forma única de la biblioteca del estudio (M17a de CC2 · `biblioteca-del-estudio/ficha.ts`).
 * Decisión de Emilio 30-nov 17:30Z/17:31Z/17:32Z: la ficha DESCRIBE, no ordena (qué logra · cómo se ve · qué pide · riesgos · ejemplos como inspiración);
 * no hay «cuándo sí / cuándo no», ni tope de efectos por plano, ni reglas de corte: eso lo juzga el director (M14) y lo justifica la mesa en su «Por qué».
 *
 * Los ⛔ (límites duros) NO se escriben a mano: salen del catálogo (`efectos.ts`), que es lo que el código comprueba:
 *  - el dato es real: un efecto que muestra un dato pide ese dato, comprobable en su fuente (material del portero, la propia pieza o la cuenta del cliente);
 *  - lo que necesita separar a la persona del fondo o ubicar su cara espera a M12: hoy no se puede dibujar.
 * Agnósticas: ningún cliente por su nombre; los ejemplos son de cualquier rubro. Puro. US$ 0.
 */
import type { FichaDelEstudio } from '../biblioteca-del-estudio/ficha'
import { CATALOGO_DE_EFECTOS, esperaAM12, type FuenteDelDato, type RecetaDeEfecto } from './efectos'

/** lo que la ficha agrega a la receta del catálogo (lo que se describe; los límites duros salen del catálogo) */
interface DescripcionDelEfecto {
  que_logra: string[]
  ritmo?: string
  como_se_ve: string[]
  ayuda: string[]
  riesgos: string[]
  ejemplos: string[]
  parientes?: string[]
}

const DESCRIPCIONES: Record<string, DescripcionDelEfecto> = {
  indice: {
    que_logra: ['ordena la pieza: quien mira sabe en qué parte va y cuánto falta', 'premia al que se queda: cada punto que se resalta es un pequeño logro'],
    ritmo: 'acompaña la pieza entera; cambia el resaltado en cada salto de tema',
    como_se_ve: ['una lista corta en un costado o abajo, con tipografía sobria', 'el punto que suena se enciende y los ya vistos quedan tachados o atenuados'],
    ayuda: ['una pieza que de verdad tiene partes (pasos, consejos, efectos)', 'nombres cortos para cada parte'],
    riesgos: ['una lista que no coincide con lo que pasa en el video (se nota de inmediato)', 'demasiados puntos: tapa el video y se vuelve un menú'],
    ejemplos: ['cinco pasos de una receta', 'los tres errores al elegir un seguro', 'las partes de un recorrido por un local'],
  },
  cursor_vivo: {
    que_logra: ['sorpresa y juego: la persona parece un objeto de pantalla que alguien manipula', 'conecta con quien trabaja frente a una computadora'],
    como_se_ve: ['un puntero con una etiqueta de nombre, como en un documento compartido', 'la persona recortada que se desliza al ritmo del puntero'],
    ayuda: ['una toma con la persona entera y quieta, sobre fondo simple', 'un nombre corto para la etiqueta del puntero'],
    riesgos: ['un recorte sucio de la persona (bordes que vibran)', 'en una marca seria puede leerse como burla'],
    ejemplos: ['el dueño «arrastrado» al centro del cuadro para presentar algo', 'un equipo que se reordena con el cursor'],
    parientes: ['fila_de_clones'],
  },
  fila_de_clones: {
    que_logra: ['humor y escala: la idea se multiplica', 'vuelve memorable una frase dicha por varias copias a la vez'],
    como_se_ve: ['la misma persona repetida en fila, cada copia con un pequeño desfase de tiempo', 'todas hablan, o una calla y las demás miran'],
    ayuda: ['una toma estable, con cámara fija y la persona centrada', 'una frase corta que aguante repetirse'],
    riesgos: ['copias que se cortan entre sí o dejan halos', 'cansa si dura más de un par de segundos'],
    ejemplos: ['«todos tus clientes preguntan lo mismo» dicho por seis copias', 'un equipo de una sola persona que hace todo'],
    parientes: ['cursor_vivo'],
  },
  reloj: {
    que_logra: ['habla del tiempo sin decirlo: horarios, rutina, «el día entero»', 'una imagen gráfica fuerte, de afiche'],
    como_se_ve: ['la cabeza al centro como eje y, alrededor, el cuarto convertido en una esfera de reloj impresa', 'agujas o marcas que giran despacio'],
    ayuda: ['una toma frontal con la cara bien centrada', 'un horario o una duración que la pieza quiera contar'],
    riesgos: ['si la cara no está centrada, la esfera queda torcida', 'se confunde con decoración si la pieza no habla del tiempo'],
    ejemplos: ['un día de trabajo en un taller', 'el horario de atención de un consultorio', '«en 24 horas lo tienes»'],
  },
  teclas_que_predicen: {
    que_logra: ['complicidad: muestra lo que la gente de verdad busca o pregunta', 'genera curiosidad por la tercera sugerencia'],
    como_se_ve: ['un teclado o una barra de búsqueda que escribe sola', 'debajo, tres sugerencias que aparecen una tras otra'],
    ayuda: ['las búsquedas o preguntas reales del material (preguntas frecuentes, reseñas, mensajes)', 'un nombre de marca o de producto corto para escribir'],
    riesgos: ['sugerencias inventadas: es poner palabras en boca del público', 'sugerencias largas que no se alcanzan a leer'],
    ejemplos: ['«cómo elegir…» con tres dudas reales del público', 'el nombre de la marca y lo que más se pregunta de ella'],
    parientes: ['buscador_que_sugiere'],
  },
  anillo: {
    que_logra: ['presencia y movimiento alrededor de quien habla', 'convierte un lema en algo que se ve dar la vuelta'],
    como_se_ve: ['una frase en anillo que gira alrededor de la cabeza', 'pasa por detrás de la persona y vuelve por delante'],
    ayuda: ['una toma con la persona quieta y la cabeza despejada', 'una frase corta, de pocas palabras'],
    riesgos: ['si el recorte falla, el texto pasa por encima de la cara', 'frases largas que no se leen girando'],
    ejemplos: ['el lema de la marca alrededor del fundador', 'una promesa corta alrededor de quien atiende'],
  },
  cuerpo_de_codigo: {
    que_logra: ['transparencia y oficio: muestra cómo se hizo', 'impacta a un público técnico o curioso'],
    como_se_ve: ['texto de código que llena la silueta de la persona', 'el resto del cuadro queda limpio'],
    ayuda: ['una silueta clara, contra un fondo que contraste', 'el código real que armó la pieza'],
    riesgos: ['mostrar código que no es el que hizo la pieza', 'para un público no técnico puede no decir nada'],
    ejemplos: ['una marca de software que muestra su trabajo', 'un estudio que cuenta cómo arma sus piezas'],
  },
  muro_de_publicaciones: {
    que_logra: ['constancia: prueba visible de trabajo sostenido en el tiempo', 'orgullo de cuenta, sin decir números grandes'],
    como_se_ve: ['una cuadrícula de cuadritos, uno por día', 'los días publicados se encienden en orden'],
    ayuda: ['un periodo con suficientes publicaciones para que el muro se llene'],
    riesgos: ['un muro casi vacío que dice lo contrario', 'días encendidos que la cuenta no publicó'],
    ejemplos: ['«un año publicando todos los días»', 'el antes y después de una cuenta que retomó'],
  },
  clavado_en_la_letra: {
    que_logra: ['transición con sorpresa: de un título al video sin corte', 'hace que una palabra sea la puerta de entrada'],
    ritmo: 'rápido, de un segundo o menos; funciona como entrada',
    como_se_ve: ['una palabra grande en pantalla', 'la cámara se acerca y entra por el hueco de una letra hasta el video en vivo'],
    ayuda: ['una palabra corta con letras de huecos amplios (O, D, A)', 'un video que empiece con buena imagen'],
    riesgos: ['una palabra larga que no se alcanza a leer antes de entrar', 'usarlo a mitad de la pieza rompe el hilo'],
    ejemplos: ['el nombre de la marca que abre a una toma del local', '«HOY» que abre a la oferta del día'],
    parientes: ['papel_que_se_rasga', 'clavado_en_el_cuadro'],
  },
  comentario_que_cae: {
    que_logra: ['conversación: la pieza responde a alguien', 'cercanía de red social'],
    como_se_ve: ['una caja de comentarios y letras que caen dentro, formando el texto'],
    ayuda: ['un comentario o una pregunta real del público para responder'],
    riesgos: ['un comentario inventado presentado como del público', 'texto largo que llena la caja'],
    ejemplos: ['responder la pregunta más repetida', 'agradecer un comentario real'],
  },
  capas_que_se_abren: {
    que_logra: ['explica cómo está hecho algo, por partes', 'sensación de profundidad y de oficio'],
    como_se_ve: ['el cuadro se separa en planos que se abren en el espacio (fondo, persona, textos)', 'luego vuelven a juntarse'],
    ayuda: ['una toma con capas claras: fondo, persona, objeto'],
    riesgos: ['capas mal separadas que se ven como recortes de papel', 'un efecto llamativo sin nada que explicar'],
    ejemplos: ['cómo se arma un producto', 'el detrás de cámara de una pieza'],
  },
  palabra_a_lapiz: {
    que_logra: ['calidez y mano humana', 'subraya una sola idea'],
    ritmo: 'se dibuja en un par de segundos, al ritmo de la palabra dicha',
    como_se_ve: ['una palabra que se traza a lápiz sobre el video, como en un cuaderno', 'trazo irregular, nunca perfecto'],
    ayuda: ['una palabra clave que la persona dice en ese momento'],
    riesgos: ['varias palabras a lápiz a la vez: se pierde el énfasis', 'un trazo demasiado limpio que parece tipografía'],
    ejemplos: ['«casero»', '«gracias»', 'el nombre de un ingrediente'],
  },
  corte_de_navaja: {
    que_logra: ['un golpe visual seco: marca un antes y un después', 'separa dos ideas sin cortar la voz'],
    ritmo: 'instantáneo; la separación dura un instante y la persona sigue hablando',
    como_se_ve: ['una línea blanca muy fina que cruza el cuadro', 'las dos mitades se separan un poco mientras la persona sigue hablando'],
    ayuda: ['un momento de cambio en lo que se dice (un «pero», un giro)'],
    riesgos: ['si se repite mucho pierde el golpe', 'la línea sobre la cara molesta'],
    ejemplos: ['«antes… y ahora»', 'el problema de un lado y la solución del otro'],
    parientes: ['papel_que_se_rasga'],
  },
  torre_en_la_cabeza: {
    que_logra: ['humor: muestra la carga de tareas o de ideas', 'la caída final da un remate'],
    como_se_ve: ['unas fichas o bloques que se apilan sobre la cabeza que se mueve', 'al final la torre se cae'],
    ayuda: ['una toma donde la cabeza se mueva poco', 'una lista de cosas que se acumulan'],
    riesgos: ['si la torre no sigue a la cabeza, se ve pegada', 'en un tema serio puede restar'],
    ejemplos: ['las tareas de un emprendedor que se acumulan', 'pendientes antes de un evento'],
  },
  foco_que_cambia: {
    que_logra: ['pone toda la atención en la persona', 'aire de cine, de producción cuidada'],
    como_se_ve: ['el cuarto se desenfoca poco a poco y la persona queda nítida'],
    ayuda: ['una toma con distancia entre la persona y el fondo'],
    riesgos: ['un borde mal recortado que se ve como halo', 'desenfocar lo que justo había que ver (el local, el producto)'],
    ejemplos: ['el momento en que alguien dice lo importante', 'pasar del lugar a la persona'],
  },
  billete: {
    que_logra: ['valor y peso: lo que se dice se vuelve «oficial»', 'una cifra que se queda en la memoria'],
    como_se_ve: ['un retrato grabado en vivo, con trazos de grabado como de billete', 'la cifra en grande, en el estilo del billete'],
    ayuda: ['un retrato de frente con buena luz'],
    riesgos: ['una cifra que no es del material: mentira con aspecto oficial', 'un retrato oscuro que el grabado vuelve una mancha'],
    ejemplos: ['años de trayectoria', 'clientes atendidos', 'un precio real'],
  },
  cuadro_de_impacto: {
    que_logra: ['un golpe dramático en un instante', 'aire de cómic o de anime'],
    ritmo: 'un instante: dos o tres cuadros en el pico de la frase',
    como_se_ve: ['el cuadro en tinta pura, en negativo y positivo', 'líneas de foco que salen de la cara'],
    ayuda: ['una toma con la cara bien visible y una expresión marcada'],
    riesgos: ['dura demasiado y cansa', 'una marca delicada puede sentirse agredida'],
    ejemplos: ['el «¡no puede ser!» de una reacción', 'el remate de un chiste'],
  },
  zoom_de_vertigo: {
    que_logra: ['vértigo, tensión: algo cambia por dentro', 'un momento de revelación'],
    como_se_ve: ['la pared o el fondo se viene encima mientras la persona mantiene su tamaño'],
    ayuda: ['una toma con fondo con profundidad (pasillo, calle, local)'],
    riesgos: ['un recorte mal hecho rompe la ilusión', 'marea si se usa más de una vez'],
    ejemplos: ['el momento en que alguien se da cuenta de un problema', 'la entrada a un lugar nuevo'],
  },
  portada_de_diario: {
    que_logra: ['noticia: lo que se cuenta parece importante', 'un marco que da credibilidad sin decirla'],
    como_se_ve: ['una portada de diario impresa en una sola tinta', 'la foto principal es el video en vivo'],
    ayuda: ['un titular corto y verdadero', 'una fecha o un lugar reales'],
    riesgos: ['un titular inventado con aspecto de noticia', 'textos pequeños ilegibles que llenan la página'],
    ejemplos: ['la apertura de un local', 'un lanzamiento', 'un logro del equipo'],
  },
  papel_que_se_rasga: {
    que_logra: ['revelación: debajo hay otra cosa', 'transición con textura y sonido'],
    ritmo: 'rápido, en una palabra clave',
    como_se_ve: ['la página se rompe en dos justo en una palabra', 'deja ver el plano de abajo'],
    ayuda: ['una palabra en pantalla que funcione como bisagra', 'un plano de abajo que valga la sorpresa'],
    riesgos: ['un rasgado sin nada interesante detrás', 'muy seguido pierde el efecto'],
    ejemplos: ['«antes» que se rasga para mostrar el «después»', 'una pregunta que se rompe y deja ver la respuesta'],
    parientes: ['corte_de_navaja', 'clavado_en_la_letra'],
  },
  teclas_que_flotan: {
    que_logra: ['vuelve tangible una palabra: se arma con piezas que se pueden tocar', 'aire de oficio digital, de quien trabaja con teclado'],
    ritmo: 'rápido: las teclas entran, arman la palabra y se van',
    como_se_ve: ['teclas sueltas, con volumen y sombra, que flotan alrededor de la cabeza', 'se ordenan para escribir una palabra corta y vuelven a dispersarse'],
    ayuda: ['una palabra corta, de pocas letras, que sea la idea del plano', 'aire libre alrededor de la persona para que las teclas no la tapen'],
    riesgos: ['una palabra larga: no se alcanza a leer', 'teclas sobre la cara'],
    ejemplos: ['«HOY» flotando junto a quien anuncia algo', 'el nombre corto de un producto'],
  },
  barra_de_pedido: {
    que_logra: ['complicidad con quien usa asistentes y buscadores: «esto es lo que pedí»', 'pone en palabras la pregunta que la pieza responde'],
    como_se_ve: ['una barra de chat redondeada, con su botón de enviar', 'la frase aparece letra por letra y el botón se activa al final'],
    ayuda: ['una frase corta, la misma que dice o muestra el guion', 'un plano tranquilo: se lee mientras se escribe'],
    riesgos: ['una frase que no sale de la pieza: parece un pedido inventado', 'frases largas que se cortan en la barra'],
    ejemplos: ['«cómo elegir un buen seguro» antes de explicar cómo', '«un plato para compartir» antes de mostrarlo'],
    parientes: ['buscador_que_sugiere'],
  },
  buscador_que_sugiere: {
    que_logra: ['muestra lo que la gente de verdad busca: da prueba social sin cifras', 'abre curiosidad con la sugerencia que falta'],
    como_se_ve: ['una barra de búsqueda que escribe sola', 'debajo, una lista corta de sugerencias que se despliega'],
    ayuda: ['las búsquedas o preguntas reales del material (preguntas frecuentes, reseñas, mensajes)', 'una consulta corta para escribir'],
    riesgos: ['sugerencias inventadas: es poner palabras en boca del público', 'la marca de un buscador ajeno en pantalla'],
    ejemplos: ['«abierto ahora cerca» con lo que de verdad pregunta la gente', 'el nombre de la marca y lo que más se busca de ella'],
    parientes: ['teclas_que_predicen', 'barra_de_pedido'],
  },
  llamada_entrante: {
    que_logra: ['urgencia y cercanía: alguien quiere hablar con quien habla', 'corta el plano con un gesto que todos reconocen'],
    ritmo: 'entra de golpe arriba, dura lo que un timbre y se va',
    como_se_ve: ['un aviso de llamada que baja desde arriba', 'el nombre de quien llama y los botones de colgar y contestar'],
    ayuda: ['quién llama, tal como está en el material (el negocio, un servicio, «un cliente»)', 'una frase del guion que conteste a esa llamada'],
    riesgos: ['un nombre inventado o el de una persona real sin permiso', 'parecerse a la pantalla de una marca de teléfonos'],
    ejemplos: ['«Llamada de: tu pedido» antes de mostrar la entrega', 'el negocio que «llama» para recordar una cita'],
  },
  aspecto_de_pelicula: {
    que_logra: ['calidez y recuerdo: el plano se siente filmado, no grabado', 'separa un momento del resto de la pieza'],
    como_se_ve: ['color de película, grano fino y bordes un poco más oscuros', 'puede aparecer de golpe en un plano y volver a lo normal en el siguiente'],
    ayuda: ['un plano con luz suave y algo de movimiento', 'un momento que la pieza quiera marcar como especial'],
    riesgos: ['oscurecer de más un producto que debe verse bien', 'un grano tan fuerte que parece un video dañado'],
    ejemplos: ['el recuerdo de cómo empezó un negocio', 'el plato del día servido con calma'],
  },
  hoja_de_contactos: {
    que_logra: ['muestra el trabajo detrás: se eligió la mejor toma entre muchas', 'textura de oficio, de revelado y edición'],
    como_se_ve: ['una hoja clara con tiras de película de la misma toma', 'marcas a lápiz graso: cruces sobre las descartadas y un círculo en la elegida'],
    ayuda: ['varios cuadros de la propia toma, con diferencias que se noten', 'una toma elegida que valga la pena'],
    riesgos: ['cuadros que no son de esta pieza', 'tiras tan chicas que no se distingue nada'],
    ejemplos: ['la foto del producto que se eligió entre diez', 'el ensayo antes de la toma buena'],
  },
  anillo_del_lente: {
    que_logra: ['sensación de cámara de verdad: alguien está enfocando para ti', 'un cambio de distancia con aire técnico'],
    como_se_ve: ['una escala de lente con números que corre arriba', 'el plano se acerca o se aleja al ritmo de la escala'],
    ayuda: ['una toma con resolución de sobra para acercarse', 'una palabra o un título corto que acompañe el cambio'],
    riesgos: ['acercar de más y que la imagen se vea borrosa', 'números de lente que no dicen nada al público'],
    ejemplos: ['acercarse al detalle de una pieza artesanal', 'pasar del local entero al mostrador'],
  },
  icono_tachado: {
    que_logra: ['contraste: «esto ya no te hace falta»', 'remata una frase con un gesto gráfico claro'],
    ritmo: 'seco: aparecen, se tachan y queda la palabra',
    como_se_ve: ['unos íconos redondeados que entran en fila', 'una línea los tacha y queda una palabra de remate'],
    ayuda: ['íconos propios o genéricos (una agenda, un papel, una calculadora)', 'una palabra corta para el remate'],
    riesgos: ['tachar el logo de otra marca', 'íconos tan chicos que no se reconocen'],
    ejemplos: ['papeles y agenda tachados frente a «una sola cita en línea»', 'las tareas que el servicio quita de encima'],
  },
  cascada_de_reels: {
    que_logra: ['abundancia: hay mucho más de donde salió esta pieza', 'invita a seguir mirando la cuenta'],
    como_se_ve: ['miniaturas verticales que caen y se acomodan en cuadrícula', 'la persona sigue hablando entre ellas'],
    ayuda: ['miniaturas de piezas propias de la cuenta', 'una frase que invite a ver más'],
    riesgos: ['miniaturas de piezas que no existen', 'una cuadrícula que tapa a quien habla'],
    ejemplos: ['«todas nuestras recetas» con las piezas anteriores', 'una serie de consejos que ya lleva varios capítulos'],
  },
  subtitulo_calado: {
    que_logra: ['una palabra que pesa: la persona queda delante de ella', 'aire de portada, de cartel grande'],
    como_se_ve: ['un cartel de letras enormes, caladas', 'la persona recortada por delante de las letras'],
    ayuda: ['una palabra corta y fuerte', 'una toma con la persona quieta y bien separada del fondo'],
    riesgos: ['un recorte sucio de la persona contra las letras', 'una palabra larga que no cabe'],
    ejemplos: ['«NUEVO» detrás de quien presenta un producto', 'el nombre corto de la marca detrás del dueño'],
  },
  clavado_en_el_cuadro: {
    que_logra: ['transición con sorpresa: la persona pasa a otro lugar', 'conecta dos planos con un objeto de la escena'],
    como_se_ve: ['un cuadro colgado en la pared con la persona dentro', 'la cámara entra al cuadro y sale al plano siguiente'],
    ayuda: ['un cuadro o una pantalla en el fondo de la toma', 'un plano siguiente que continúe la idea'],
    riesgos: ['un recorte que se nota al entrar', 'marea si la entrada es muy rápida'],
    ejemplos: ['de la recepción al consultorio a través de un cuadro', 'del afiche del producto al producto en uso'],
    parientes: ['clavado_en_la_letra'],
  },
  puertas_del_cuarto: {
    que_logra: ['revelación: detrás de quien habla hay otro lugar', 'abre la pieza a un espacio nuevo sin cortar'],
    como_se_ve: ['el fondo se parte en dos y se abre como puertas', 'aparece otro cuarto detrás de la persona, que sigue en su lugar'],
    ayuda: ['un fondo plano o una pared detrás de la persona', 'una imagen del otro lugar que valga la sorpresa'],
    riesgos: ['bordes de la persona que tiemblan al abrirse el fondo', 'un lugar detrás que no tiene que ver con lo que se dice'],
    ejemplos: ['la pared que se abre al taller', 'el mostrador que se abre a la cocina'],
  },
  se_la_lleva_el_viento: {
    que_logra: ['cierre memorable: la persona se va y queda la idea', 'un remate de humor o de despedida'],
    como_se_ve: ['la persona se deshace en polvo que vuela hacia un lado', 'queda el lugar vacío, con el fondo intacto'],
    ayuda: ['una toma con cámara fija y el fondo vacío de la misma escena', 'un último plano que lo cierre'],
    riesgos: ['en un tema serio puede leerse como desaparecer de verdad', 'un fondo vacío que no coincide con la toma'],
    ejemplos: ['«y así de rápido se resolvió»', 'la despedida de una serie'],
  },
  // «súmale todo» parte 2a · recetas de cámara de Bang Motion (se dibujan con la línea de animación)
  respira: {
    que_logra: ['vida en un plano quieto: la imagen no se siente congelada', 'sostiene la atención sin que se note el truco'],
    ritmo: 'lentísimo: un acercamiento de menos del 5 % en todo el plano',
    como_se_ve: ['el plano se acerca apenas, de principio a fin', 'nadie lo nota como movimiento: se siente como aire'],
    ayuda: ['planos quietos de 3 segundos o más', 'un producto, un lugar o una persona hablando a cámara'],
    riesgos: ['ponerlo en todos los planos: la pieza entera flota', 'sumarlo a otro movimiento de cámara en el mismo plano (va solo el primero)'],
    ejemplos: ['el plato servido mientras la voz lo describe', 'la fachada del local en el plano de apertura'],
    parientes: ['empuje_motivado'],
  },
  empuje_motivado: {
    que_logra: ['subraya EL momento de la pieza: la cámara va hacia lo importante', 'un golpe de energía sin cortar'],
    ritmo: 'rápido al entrar y suave al volver; uno solo por pieza',
    como_se_ve: ['la cámara se mete hacia el centro del plano en una fracción de segundo', 'se queda un instante y vuelve despacio a su lugar'],
    ayuda: ['un plano con lo importante en el centro', 'el momento clave del guion: la cifra, el producto, el resultado'],
    riesgos: ['usarlo más de una vez: deja de significar algo (se dibuja solo el primero y se avisa)', 'un centro vacío: la cámara entra a nada'],
    ejemplos: ['el producto terminado al centro de la mesa', 'la cara de quien da el dato clave'],
    parientes: ['respira', 'palabra_gigante'],
  },
  abierto_medio_cerrado: {
    que_logra: ['tres planos de una sola toma: abierto, medio y cerrado', 'ritmo de edición sin pedir más material'],
    ritmo: 'tres tercios del plano, con cortes secos',
    como_se_ve: ['el plano empieza entero', 'a un tercio salta a medio y a dos tercios a cerrado, siempre al centro'],
    ayuda: ['una toma con lo importante al centro y buena resolución', 'un plano de 3 segundos o más'],
    riesgos: ['una toma de baja resolución: el cerrado se ve borroso', 'lo importante fuera del centro: el cerrado lo corta'],
    ejemplos: ['la vitrina entera, luego la bandeja, luego un producto', 'el taller, el banco de trabajo, la pieza en la mano'],
  },
  camara_que_sigue: {
    que_logra: ['acompaña lo que pasa en el plano: la mirada no se queda quieta', 'da recorrido a un plano ancho'],
    ritmo: 'parejo: se desliza de un lado al otro en todo el plano',
    como_se_ve: ['el encuadre, apenas más cerca, recorre el plano de izquierda a derecha', 'arranca y frena suave'],
    ayuda: ['planos anchos: una vitrina, un local, una mesa larga', 'algo que se mueva en el mismo sentido'],
    riesgos: ['seguir un punto exacto (un clic, una cara) todavía no se puede: recorre de lado a lado', 'lo importante en un borde: puede quedar fuera un momento'],
    ejemplos: ['el recorrido por la vitrina', 'la mesa con todos los platos del menú'],
  },
  palabra_gigante: {
    que_logra: ['una apertura con golpe: la palabra ocupa toda la pantalla', 'la idea entra antes que la imagen'],
    ritmo: 'rápido: menos de un segundo, frena al final',
    como_se_ve: ['el texto del plano entra enorme y se achica hasta su tamaño', 'la cámara se aleja al mismo tiempo, como si retrocediera'],
    ayuda: ['un plano con texto en pantalla corto (una o dos palabras)', 'el primer plano de la pieza'],
    riesgos: ['un texto largo: enorme no se lee', 'un plano sin texto: el efecto no va y se avisa'],
    ejemplos: ['«HOY» gigante al abrir una promoción del día', 'el nombre corto del producto en el primer plano'],
    parientes: ['empuje_motivado', 'resaltar_la_palabra'],
  },
  // «súmale todo» parte 2b · recetas de texto de Bang Motion (mueven piezas del texto del plano)
  letra_por_letra: {
    que_logra: ['el texto entra con ritmo: se lee mientras aparece', 'un título que se siente cuidado'],
    ritmo: 'menos de un segundo para todo el texto; cada letra sube y aparece',
    como_se_ve: ['las letras aparecen de izquierda a derecha, una tras otra', 'cada una sube un poquito al entrar'],
    ayuda: ['un texto corto en pantalla (un título, una frase breve)', 'un plano de 2 segundos o más'],
    riesgos: ['un texto largo: tarda en leerse entero', 'sumarle otra receta de texto en el mismo texto (va una sola)'],
    ejemplos: ['el nombre del producto al presentarlo', 'el título de la promoción'],
    parientes: ['tipeo'],
  },
  tipeo: {
    que_logra: ['se siente escrito en el momento: cercano, como un mensaje', 'marca el ritmo de lectura'],
    ritmo: 'parejo: una letra cada pocos centésimos, sin curva',
    como_se_ve: ['las letras aparecen de golpe, una por una, como en un teclado', 'el texto queda completo antes de que termine el plano'],
    ayuda: ['un texto que suena a mensaje o a pregunta', 'un plano tranquilo detrás'],
    riesgos: ['un texto muy largo: el tipeo se acelera para caber', 'usarlo en todos los planos: cansa'],
    ejemplos: ['«¿Ya probaste el nuevo menú?»', 'una pregunta que abre la pieza'],
    parientes: ['letra_por_letra'],
  },
  resaltar_la_palabra: {
    que_logra: ['la palabra importante se lee primero', 'subraya la idea sin cambiar el texto'],
    ritmo: 'rápido: crece en menos de medio segundo y se queda así',
    como_se_ve: ['el texto aparece normal', 'una palabra crece un poco y queda más grande que las demás'],
    ayuda: ['un texto de dos a seis palabras', 'una palabra que cargue la idea («gratis», «hoy», el nombre del producto)'],
    riesgos: ['una palabra que no está en el texto: el efecto no va y se avisa', 'resaltar una palabra vacía («el», «de»)'],
    ejemplos: ['«Envío GRATIS hoy» resaltando «gratis»', '«Abrimos el domingo» resaltando «domingo»'],
    parientes: ['palabra_gigante', 'contador'],
  },
  contador: {
    que_logra: ['la cifra impacta: se ve crecer hasta el número', 'un dato que se recuerda'],
    ritmo: 'poco más de un segundo, frena al llegar',
    como_se_ve: ['la cifra del texto arranca en cero', 'sube hasta el número exacto que dice el texto y se queda'],
    ayuda: ['un texto con una cifra escrita (1.200, 35%, $49,90)', 'un plano que se quede quieto mientras sube'],
    riesgos: ['un texto sin cifra: el efecto no va y se avisa', 'una cifra que no es real: el contador solo repite la del texto, no la comprueba'],
    ejemplos: ['«1.200 clientes atendidos»', '«35% menos de espera»'],
    parientes: ['resaltar_la_palabra'],
  },
}

const DE_DONDE: Record<FuenteDelDato, string> = {
  material: 'en el material del cliente (lo que guardó el portero)',
  la_pieza: 'en la propia pieza (lo que de verdad sale en ella)',
  cuenta_del_cliente: 'en la cuenta del cliente',
}

/** los ⛔ de un efecto, desde el catálogo: el dato real y lo que hoy no se puede dibujar */
function durosDe(r: RecetaDeEfecto): string[] {
  return [
    ...(r.dato ? [`${r.dato.que}: tiene que estar ${DE_DONDE[r.dato.fuente]}; sin ese dato el efecto no va (no se inventa)`] : []),
    ...(esperaAM12(r) ? [r.necesita === 'ubicar_cara' ? 'ubicar la cara de la persona en cada cuadro: hoy no se puede (espera a M12)' : 'separar a la persona del fondo: hoy no se puede (espera a M12)'] : []),
  ]
}

const FUENTE_DEL_EFECTO: Record<RecetaDeEfecto['reel'], string> = { '17': 'reel 17, portada de diario', '08': 'reel 08, índice «In this video»', motion: 'recetas de cámara y de texto de Bang Motion (MIT, reescritas)' }

/** la ficha de un efecto del catálogo, con la forma de la biblioteca del estudio */
export function fichaDelEfecto(r: RecetaDeEfecto): FichaDelEstudio {
  const d = DESCRIPCIONES[r.id]
  if (!d) throw new Error(`el efecto «${r.id}» no tiene ficha`)
  return {
    id: r.id, nombre: r.nombre, clase: 'efecto', que_es: r.receta,
    que_logra: d.que_logra, ...(d.ritmo ? { ritmo: d.ritmo } : {}), como_se_ve: d.como_se_ve,
    pide: { duro: durosDe(r), ayuda: d.ayuda }, riesgos: d.riesgos, ejemplos: d.ejemplos,
    fuente: `${FUENTE_DEL_EFECTO[r.reel]} («${r.nombre_del_reel}») · catálogo M4c (\`video/efectos.ts\`)`,
    ...(d.parientes?.length ? { parientes: d.parientes } : {}),
  }
}

/** las fichas de los efectos (20 del reel 17 y 13 del reel 08), en el orden del catálogo (las suma la biblioteca del estudio) */
export const FICHAS_DE_EFECTOS: readonly FichaDelEstudio[] = CATALOGO_DE_EFECTOS.map(fichaDelEfecto)
