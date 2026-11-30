/**
 * SPRINT 3 · M17b · los catálogos que ya viven en otro lado, mostrados con la forma de la ficha (se LEEN, no se copian: si el catálogo cambia, la ficha cambia).
 * Hoy: los estilos (M3). Los efectos (M4c, CC4) entran cuando su catálogo esté publicado, con sus propias fichas. Puro.
 */
import { CATALOGO_DE_ESTILOS, MAX_PLANOS_DEL_RECURSO, type EstiloDelCatalogo } from '../video/estilos'
import type { FichaDelEstudio } from './ficha'

/** un estilo del catálogo M3 como ficha: su receta queda donde está (la mesa la recibe en «Catálogo de estilos»); la ficha lo describe para elegir */
export function fichaDeEstilo(e: EstiloDelCatalogo): FichaDelEstudio {
  return {
    id: e.clave,
    nombre: e.nombre,
    clase: 'estilo',
    que_es: `${e.nombre}: ${e.aspecto}.`,
    que_logra: [e.cuando],
    ritmo: e.ritmo,
    como_se_ve: [e.aspecto, `luz ${e.luz}`],
    pide: { duro: [], ayuda: [] },
    riesgos: [
      'la receta pegada igual en cada plano vuelve iguales todas las escenas',
      `el recurso distintivo en más de ${MAX_PLANOS_DEL_RECURSO} planos deja de distinguir`,
    ],
    ejemplos: e.recursos.map((r) => `recurso distintivo: ${r}`),
    fuente: 'catálogo de estilos del estudio (M3)',
  }
}

/** las fichas que salen de otros catálogos (hoy, los estilos) */
export const fichasDeOtrosCatalogos = (estilos: readonly EstiloDelCatalogo[] = CATALOGO_DE_ESTILOS): FichaDelEstudio[] => estilos.map(fichaDeEstilo)
