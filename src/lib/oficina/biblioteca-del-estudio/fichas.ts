/**
 * SPRINT 3 · M17 · LAS FICHAS DEL ESTUDIO que no viven en otro catálogo (las de los catálogos de estilos, efectos, voz y sonido se muestran con la misma forma
 * desde su catálogo, sin copiarlas). Crece con cada reel o documento que sirva: una ficha nueva por revisión, certificada como cualquier código.
 * Agnósticas: ningún cliente por su nombre; los ejemplos son inspiración de cualquier rubro.
 */
import type { FichaDelEstudio } from './ficha'

export const FICHAS_DEL_ESTUDIO: readonly FichaDelEstudio[] = [
  {
    id: 'motion_de_producto',
    nombre: 'Motion de producto',
    clase: 'tipo_de_pieza',
    que_es: 'El producto solo, flotando y girando despacio sobre un fondo limpio; en un momento sus partes o ingredientes se abren a su alrededor, quedan suspendidos y vuelven.',
    que_logra: [
      'sensación de producción cara y de objeto cuidado',
      'curiosidad: el ojo recorre cada pieza que flota',
      'deja ver «de qué está hecho» sin decirlo',
    ],
    ritmo: 'lento y continuo, sin cortes bruscos; la apertura es el pico a mitad del video',
    como_se_ve: [
      'fondo de un solo tono o un espacio muy simple (pastel, gris claro, el color de la marca)',
      'luz suave de estudio, sombra corta',
      'el producto al centro y sus piezas alrededor, en el aire',
    ],
    pide: {
      duro: [
        'el producto real: una foto clara del producto del cliente (sin producto no se puede; no se inventa uno parecido)',
        'partes reales: lo que se abre tiene que ser de verdad parte del producto o de la receta, según el material o la ficha del producto',
      ],
      ayuda: ['el color de la marca para el fondo', 'una frase corta para el cierre'],
    },
    riesgos: [
      'piezas que no existen en el producto (mentira visible)',
      'un producto que cambia de forma entre cuadros (el modelo de video lo «derrite»)',
      'un fondo recargado que se come el objeto',
      'algo que no se toca (un servicio): queda frío y vacío',
    ],
    ejemplos: ['un reloj que flota y gira', 'una mochila con sus objetos alrededor', 'un plato con sus ingredientes suspendidos', 'un extintor con sus piezas abiertas'],
    fuente: 'reel `DgV5sj1jqow` (30-nov, «Skill 1 · /motion»); cuadros en `outputs/lenovo-reels/03/f/sheet01.png`',
  },
]
