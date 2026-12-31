/**
 * 31-dic · ORDEN de Emilio 30-dic (C) · CC4 · C2 · EL CATÁLOGO DE FORMATOS DE CARRUSEL (Lenovo 02:30Z: «(a), el piloto de solo referencia, que es lo que decidió Emilio»).
 *
 * Una ficha por formato, con la MISMA forma de la biblioteca del estudio (`ficha.ts`): describe, no ordena. La mesa del carrusel la lee como referencia y decide si
 * le sirve (lo dice en su «Por qué»); ningún código fija el personaje, el fondo ni el marco: eso es la (b), en el backlog de Emilio.
 * No entra a la biblioteca de video (`bibliotecaDelEstudio`): esa mesa no cambia.
 * APAGADO salvo `limites.formatos_de_carrusel: true` en la plantilla del carrusel (solo `true` exacto), congelado al abrir la mesa. Puro: sin base, sin red. US$ 0.
 */
import { fichaLegible, type FichaDelEstudio } from './ficha'

export const FORMATOS_DE_CARRUSEL: readonly FichaDelEstudio[] = [
  {
    id: 'videojuego_mismo_personaje',
    nombre: 'Videojuego, mismo personaje',
    clase: 'tipo_de_pieza',
    que_es: 'Un carrusel armado como el menú de un videojuego: el mismo personaje aparece en todas las láminas, delante del mismo fondo; de una lámina a la otra solo cambia su pose, y encima va siempre el mismo marco gráfico con el título, el número de la lámina y una barra con la casilla de la lámina activa resaltada.',
    que_logra: [
      'continuidad: quien desliza siente que avanza por un mismo lugar, una opción por lámina',
      'ganas de seguir deslizando para ver la siguiente casilla de la barra',
      'una serie que se reconoce de un vistazo, porque nada cambia salvo la pose y el contenido',
    ],
    ritmo: 'una idea por lámina, del mismo peso; la barra marca cuántas faltan',
    como_se_ve: [
      'el mismo personaje en las láminas, con la misma ropa y el mismo estilo de dibujo (por ejemplo, un 3D de videojuego viejo)',
      'el mismo fondo detrás en todas',
      'poses distintas: de frente, señalando, con los brazos apoyados, con los brazos cruzados, mirando arriba',
      'el mismo marco encima: título, «N/6» y una barra inferior del 1 al 6 con la casilla activa resaltada',
      'cada lámina con su dato como en una tarjeta de juego (por ejemplo, barras de poder, velocidad y facilidad)',
    ],
    pide: {
      duro: [
        'el personaje: una mascota, ilustración o persona del cliente, o una que el cliente apruebe; no se inventa una persona real ni se usa la cara de alguien sin su permiso',
        'lo que dice cada lámina sale del material del cliente: las barras o puntajes no se inventan',
      ],
      ayuda: [
        'una imagen del personaje de frente, para que se vea igual en todas las láminas',
        'un fondo que ya sea de la marca',
        'el número de láminas decidido antes (la barra lo muestra)',
      ],
    },
    ejemplos: [
      'seis servicios presentados como seis personajes para elegir',
      'los pasos de un proceso como niveles de un juego',
      'un menú de platos con barras de sabor, tamaño y picante',
      'las herramientas de un equipo, una por lámina, con su barra de facilidad',
    ],
    fuente: 'reel de las seis skills presentadas como menú de videojuego (21-dic, ficha 18 del sprint 4: `raw/evidencia/2026-12-21-sprint4-reels/18-ficha.md`, «Truco de consistencia»)',
  },
]

/** el interruptor: `limites.formatos_de_carrusel: true` en la plantilla del carrusel (solo `true` exacto) */
export const formatosDeCarruselEncendidos = (limites: unknown): boolean => (limites as { formatos_de_carrusel?: unknown } | null | undefined)?.formatos_de_carrusel === true

/** lo que la mesa congela al abrir: solo la mesa del CARRUSEL y solo con el interruptor; cualquier otra mesa (post, kit, video, la cadena) no lo lleva. Pura */
export function formatosDeCarruselAlAbrir(tipo: string, limites: unknown): { formatos_de_carrusel?: true } {
  return tipo === 'carrusel' && formatosDeCarruselEncendidos(limites) ? { formatos_de_carrusel: true } : {}
}

/** la sección que recibe cada turno de la mesa del carrusel con el interruptor: las fichas enteras, como referencia. Vacía sin fichas. Pura */
export function seccionDeLosFormatosDeCarrusel(fichas: readonly FichaDelEstudio[] = FORMATOS_DE_CARRUSEL): string {
  if (!fichas.length) return ''
  return [
    '## Formatos de carrusel (referencia)',
    'Formatos que ya vimos funcionar en otros carruseles. La ficha describe cómo es y qué logra; no es una orden. Si uno le sirve a esta pieza, adáptalo y di por qué en tu «Por qué»; si no, sigue con tu idea.',
    '',
    fichas.map(fichaLegible).join('\n\n'),
  ].join('\n')
}
