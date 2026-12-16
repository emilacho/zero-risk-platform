/**
 * MODELO POR CORRIDA · OPT-IN (relevo 25 · CC#1 · firma de Emilio: «en el modelo más alto posible» para UNA prueba de `social-media-strategist`).
 *
 * El modelo de un agente sale de `agents.model` / el registro (`MODEL_MAP`). Esto agrega un OVERRIDE por pedido, aditivo y opcional (`model_override`), que vale SOLO para esa corrida:
 * no cambia `agents.model` ni el registro, y sin él el camino es EXACTAMENTE el de siempre.
 *
 * Solo acepta ids de una lista corta y explícita, TODOS con precio oficial en `PRECIOS_OFICIALES` (el corredor no corre un id del que no sepa calcular el costo). Un valor mal escrito o fuera de la lista
 * se RECHAZA (400) antes de gastar: ignorarlo correría el agente en otro modelo del que se creía. La copia de la lista que usa la ruta `run-sdk` (`src/lib/modelo-por-corrida.ts`) debe ser idéntica; lo comprueba una prueba.
 *
 * Relevo 26: Fable 5.1 entra a la lista y los precios salen de la documentación OFICIAL de Anthropic (no de la tabla vieja de familia).
 */
export const MODELOS_POR_CORRIDA = ['claude-opus-5-5', 'claude-opus-5', 'claude-opus-4-8', 'claude-opus-4-7', 'claude-fable-5-1'] as const
export type ModeloPorCorrida = (typeof MODELOS_POR_CORRIDA)[number]

/**
 * Ids con precio oficial que se usan SOLO por la fila del agente (`agents.model` → `MODEL_MAP`), NO por `model_override` (relevo 38 · `design-image-prompt-engineer` a Sonnet 5.5).
 * La lista de override y su copia de la ruta no cambian: abrirla a Sonnet 5.5 es una decisión aparte (y los agentes que fuerzan una herramienta fallarían: Sonnet 5.5 rechaza `tool_choice` any/tool con 400).
 */
// 16-dic · DECISION de Emilio 18:38Z: Fable 5.2 entra SOLO por la fila (el director creativo a Fable con esfuerzo máximo); la lista de override no cambia
export const MODELOS_SOLO_POR_FILA = ['claude-sonnet-5-5', 'claude-fable-5-2'] as const
export type ModeloSoloPorFila = (typeof MODELOS_SOLO_POR_FILA)[number]

/**
 * PRECIOS OFICIALES · US$ por millón de tokens · fuente: https://platform.claude.com/docs/en/about-claude/pricing (tabla «Model pricing», leída el 2026-10-09).
 *   claude-fable-5-1 · entrada 10 · salida 50 · lectura de caché 0,25 (0,025× la entrada)
 *   claude-opus-5-5  · entrada 4  · salida 20 · lectura de caché 0,20 (0,05× la entrada)
 *   claude-opus-5 / 4-8 / 4-7 · entrada 5 · salida 25 · lectura de caché 0,50 (0,1×)
 * Las escrituras de caché valen 1,25× (5 min) y 2× (1 h) la entrada en todos estos modelos (Opus 5.5: 5 y 8 sobre 4; Fable 5.1: 12,50 y 20 sobre 10).
 *   claude-sonnet-5-5 · entrada 2 · salida 10 · lectura de caché 0,10 (0,05× la entrada) · escritura 5 min 2,50 · 1 h 4 (relevo 38 · fuente: https://platform.claude.com/docs/en/models/sonnet-5-5/overview)
 * Solo estos ids tienen precio propio; el resto sigue con la tabla por familia de siempre (no se cambió el costo de ningún modelo que ya corría).
 */
export const PRECIOS_OFICIALES: Record<ModeloPorCorrida | ModeloSoloPorFila, { entrada: number; salida: number; lecturaCache: number }> = {
  'claude-opus-5-5': { entrada: 4, salida: 20, lecturaCache: 0.2 },
  'claude-opus-5': { entrada: 5, salida: 25, lecturaCache: 0.5 },
  'claude-opus-4-8': { entrada: 5, salida: 25, lecturaCache: 0.5 },
  'claude-opus-4-7': { entrada: 5, salida: 25, lecturaCache: 0.5 },
  'claude-fable-5-1': { entrada: 10, salida: 50, lecturaCache: 0.25 },
  'claude-sonnet-5-5': { entrada: 2, salida: 10, lecturaCache: 0.1 },
  // 16-dic · precio oficial de Fable 5.2 (tabla «Model pricing», leída el 16-dic): entrada 8 · salida 40 · lectura de caché 0,20 · escritura 5 min 10 (1,25×) · 1 h 16 (2×)
  'claude-fable-5-2': { entrada: 8, salida: 40, lecturaCache: 0.2 },
}

/**
 * 16-dic · DECISION de Emilio 18:38Z · EL MAPA DE MODELOS: de lo que dice la fila `agents.model` al id con que corre el agente.
 * Antes el mapa solo tenía 7 nombres y cualquier otro caía EN SILENCIO a Sonnet 4.6: el director creativo y el de la gran idea (`claude-opus-5-5`)
 * corrieron todo noviembre y diciembre en Sonnet (`agent_invocations.model`). Ahora:
 *   · los alias cortos y los nombres de siempre siguen igual (`claude-sonnet` → Sonnet 4.6, etc.: ningún agente que ya corría bien cambia);
 *   · cada id con precio oficial corre con su propio nombre;
 *   · un nombre que NO está en el mapa sigue cayendo a Sonnet 4.6 (para no dejar al agente sin correr), pero ya no en silencio: `conocido: false`, y el corredor
 *     lo escribe en el libro (`metadata.modelo_desconocido`) y en el registro de errores.
 */
export const MODELO_POR_OMISION = 'claude-sonnet-4-6'
export const MAPA_DE_MODELOS: Readonly<Record<string, string>> = {
  // alias cortos de siempre
  'claude-haiku': 'claude-haiku-4-5-20251001',
  'claude-sonnet': 'claude-sonnet-4-6',
  'claude-opus': 'claude-opus-4-6',
  // nombres completos de siempre
  'claude-haiku-4-5': 'claude-haiku-4-5-20251001',
  'claude-haiku-4-5-20251001': 'claude-haiku-4-5-20251001',
  'claude-sonnet-4-6': 'claude-sonnet-4-6',
  'claude-opus-4-6': 'claude-opus-4-6',
  // los ids con precio oficial, cada uno con su nombre
  ...Object.fromEntries(Object.keys(PRECIOS_OFICIALES).map((id) => [id, id])),
}

export type ModeloDeLaFila = { id: string; conocido: boolean }

/** la fila `agents.model` → el id con que corre · vacía = el alias de siempre (`claude-sonnet`) · desconocida = Sonnet 4.6 con `conocido: false` */
export function modeloDeLaFila(fila: string | null | undefined): ModeloDeLaFila {
  const nombre = typeof fila === 'string' && fila.trim() !== '' ? fila.trim() : 'claude-sonnet'
  const id = MAPA_DE_MODELOS[nombre]
  return id ? { id, conocido: true } : { id: MODELO_POR_OMISION, conocido: false }
}

export type ModeloResuelto = { ok: true; valor: ModeloPorCorrida | null } | { ok: false; motivo: string }

/** el primer candidato presente (no `undefined`) manda; `null` explícito NO es «ausente» y se rechaza */
export function resolverModelo(...candidatos: unknown[]): ModeloResuelto {
  const presente = candidatos.find((c) => c !== undefined)
  if (presente === undefined) return { ok: true, valor: null }
  if (typeof presente === 'string' && (MODELOS_POR_CORRIDA as readonly string[]).includes(presente)) return { ok: true, valor: presente as ModeloPorCorrida }
  return { ok: false, motivo: `model_override debe ser uno de ${MODELOS_POR_CORRIDA.join(' | ')} (llegó ${JSON.stringify(presente)})` }
}
