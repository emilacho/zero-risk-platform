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
    parientes: ['papel_que_se_rasga'],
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

/** la ficha de un efecto del catálogo, con la forma de la biblioteca del estudio */
export function fichaDelEfecto(r: RecetaDeEfecto): FichaDelEstudio {
  const d = DESCRIPCIONES[r.id]
  if (!d) throw new Error(`el efecto «${r.id}» no tiene ficha`)
  return {
    id: r.id, nombre: r.nombre, clase: 'efecto', que_es: r.receta,
    que_logra: d.que_logra, ...(d.ritmo ? { ritmo: d.ritmo } : {}), como_se_ve: d.como_se_ve,
    pide: { duro: durosDe(r), ayuda: d.ayuda }, riesgos: d.riesgos, ejemplos: d.ejemplos,
    fuente: `reel 17, portada de diario («${r.nombre_del_reel}») · catálogo M4c (\`video/efectos.ts\`)`,
    ...(d.parientes?.length ? { parientes: d.parientes } : {}),
  }
}

/** las 20 fichas de efectos, en el orden del catálogo (las suma la biblioteca del estudio) */
export const FICHAS_DE_EFECTOS: readonly FichaDelEstudio[] = CATALOGO_DE_EFECTOS.map(fichaDelEfecto)
