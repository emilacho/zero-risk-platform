/**
 * 30-dic · ORDEN de Emilio (encender y construir lo que falta, C) · S4-09 en el POST y en los borradores de imagen · las referencias de estilo que la mesa
 * dejó en «## Estilo» viajan con los prompts (`prompts_validos.estilo`) y las leen los pasos que piden imágenes: el borrador de las propuestas
 * (`mesa/borrador-imagen.ts`), la imagen del post (sala 1, `orquestador.ts`) y las láminas (`orquestador-laminas.ts`).
 *
 * El interruptor manda UNA vez: la mesa lo congela al abrir (`limites.imagen_clave.referencias_de_estilo`) y solo entonces guarda el estilo; sin estilo
 * guardado, nada cambia. La regla es la del video (#1415): solo estilo ilustrado o animado, de 2 a 5 fotos PROPIAS del cliente (`referenciasDeLaPieza`).
 *
 * Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro.
 */
import { fotoPorId } from './id-de-foto'
import { catalogoDeEstilos, type EstiloDeLaHoja } from './video/estilos'
import { referenciasDeLaPieza } from './video/referencias-de-estilo'

type Foto = { id: string; url: string }

/** el estilo que la mesa guardó junto a los prompts (o nada) */
export const estiloGuardado = (promptsValidos: unknown): EstiloDeLaHoja | undefined => {
  const e = promptsValidos && typeof promptsValidos === 'object' ? (promptsValidos as { estilo?: unknown }).estilo : undefined
  return e && typeof e === 'object' && typeof (e as { clave?: unknown }).clave === 'string' ? (e as EstiloDeLaHoja) : undefined
}

/** las referencias de estilo que valen para los prompts guardados y lo que hay que avisar · `deLa`: « de la propuesta P2», para el texto de los avisos */
export function referenciasDeLosPrompts(promptsValidos: unknown, limites: unknown, fotos: ReadonlyArray<{ id: string; url?: string | null }> | null | undefined, deLa?: string): { fotos: Foto[]; avisos: string[] } {
  const estilo = estiloGuardado(promptsValidos)
  if (!estilo) return { fotos: [], avisos: [] }
  const propias = (fotos ?? []).filter((f): f is { id: string; url: string } => typeof f.url === 'string' && !!f.url).map((f) => ({ id: f.id, url: f.url }))
  const catalogo = catalogoDeEstilos(limites && typeof limites === 'object' ? (limites as Record<string, unknown>) : null)
  return referenciasDeLaPieza({ encendido: true, estilo, catalogo, buscar: (id) => fotoPorId(propias, id) ?? null, ...(deLa ? { deLa } : {}) })
}
