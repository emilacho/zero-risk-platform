/**
 * Zero Risk · Agent SDK Runner · Railway copy
 *
 * Mirror of zero-risk-platform/src/lib/agent-sdk-runner.ts adapted for this
 * standalone Express service. Differences vs the Vercel copy:
 *
 *   - `@/lib/...` Next.js path aliases replaced with relative ESM imports
 *     (`./supabase.js`, `./agent-alias-map.js`).
 *   - Inline `require('path').resolve(...)` for the MCP server arg replaced
 *     by a top-level `import { resolve as pathResolve } from 'node:path'`,
 *     since this service runs as ESM (`"type":"module"` in package.json).
 *   - No Vercel/NFT escape hatches — Railway installs the SDK's optional
 *     linux-x64 native binary cleanly via pnpm, so the SDK's own
 *     `createRequire(import.meta.url).resolve(...)` works as designed.
 *
 * Everything else (model mapping, Supabase queries, system prompt assembly,
 * stream draining, cost computation, logging) is byte-identical to the
 * Vercel copy. Keep in sync until a shared package factors this out.
 */

import * as claudeAgentSdk from '@anthropic-ai/claude-agent-sdk'
import { type Options, type SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { PRECIOS_OFICIALES, modeloDeLaFila, type ModeloPorCorrida } from './modelo-por-corrida.js'
import { falloDeSalidaEstructurada, hashDeEsquema } from './salida-estructurada.js'
import { opcionDeRazonamiento, TECHO_DE_RESPUESTA_TOKENS, type ModoDeRazonamiento,opcionDeTope, cortadoPorTope, cerradaPorTope, mensajeDeCierreConTope, mensajeDeCorte, terminoConResultadoFallido, falloDelResultado, mensajeDeFalloDelSdk } from './tope-por-corrida.js'
// EL CABLE PARA MIRAR (CC#1 · 2026-09-25 · §144 Emilio) · imágenes ANTES del texto, sólo si vienen.
import {
  armarBloquesDeImagen,
  armarPromptConImagenes,
  type BloqueDeContenido,
  type ImagenDelPedido,
  type ImagenEntregada,
  type MensajeDeUsuarioSDK,
  type ModoImagenes,
} from './imagenes-en-el-pedido.js'
import { instrumentClaudeAgentSdk } from './braintrust.js'

// Braintrust · traza cada `query()` del Claude Agent SDK · pass-through (cero
// overhead) cuando BRAINTRUST_API_KEY no está en el env de Railway. El wrapper
// devuelve un Proxy · no muta el namespace.
const { query } = instrumentClaudeAgentSdk(claudeAgentSdk)
import { getSupabaseAdmin } from './supabase.js'
import { resolveAgentSlug, isCanonicalSlug } from './agent-alias-map.js'
import { buildMcpServers, DISCOVERY_OUTPUT_ALLOW } from './agent-mcp-registry.js'
import { insertWithRetry } from './agents-log-retry.js'
import { randomUUID } from 'node:crypto'
import { guardarTextosDeInvocacion, insertAgentInvocationWithRetry } from './agent-invocations-log.js'
import { callSdkWithRetry } from './sdk-call-retry.js'
import {
  shouldSkipStep,
  saveCheckpoint,
  type ShouldSkipResult,
} from './workflow-checkpoint.js'
import { buildDryRunFakeResponse } from './dry-run-mode.js'
import { avisarEsperaAlCerebro, esperaDelCerebro } from './esperando-al-cerebro.js'
import { esPedidoDelJuezDeFidelidad, fuenteCrudaParaElJuez } from './juez-fuente-cruda.js'
import { metadataDelTrabajo, type TrabajoDeLaLlamada } from './trabajo-de-la-llamada.js'
import { costoDeBusquedasWeb, costoEfectivoDeCorrida } from './libro-de-costos.js'

// Local message shapes — the SDK's d.ts has internal type errors that cause
// `msg.message`, `msg.usage`, etc. to collapse to `{}`. We re-declare the
// fields we actually consume so strict mode can verify access.
type SDKSystemInitMessage = {
  type: 'system'
  subtype: 'init'
  session_id?: string
}
/**
 * Canon canonical · assistant content blocks · the SDK emits text + tool_use.
 * The d.ts collapses these · we explicitly type the tool_use shape so we can
 * capture structured tool args without a cast at every site. The Anthropic
 * SDK emits tool_use blocks PRIOR to the tool actually running · so capturing
 * here gives us the input directly · the actual MCP tool execution + reply
 * still happens normally · we only OBSERVE.
 */
type SDKAssistantBlock = {
  type: string
  text?: string
  name?: string
  input?: Record<string, unknown>
}
type SDKAssistantStreamMessage = {
  type: 'assistant'
  message?: { content?: SDKAssistantBlock[] }
}
type SDKResultStreamMessage = {
  type: 'result'
  subtype?: string
  /** cómo cerró el ÚLTIMO turno (`end_turn` = terminó de hablar) · en los mensajes `assistant` por bloque viene null: la parada real llega aquí */
  stop_reason?: string | null
  /** lo que el propio SDK cuenta que costó la corrida (puede faltar, sobre todo en un corte) · se usa SOLO si el cálculo por tokens diría 0 */
  total_cost_usd?: number
  /** el objeto contra el `outputFormat` pedido */
  structured_output?: unknown
  /** el SDK marca así los fallos (p.ej. «response exceeded the 32000 output token maximum») · `result` trae el texto y `errors` el detalle */
  is_error?: boolean
  result?: string
  errors?: string[]
  session_id?: string
  /**
   * Sprint 8 prompt-caching observability · the Agent SDK auto-enables
   * Anthropic prompt caching (per upstream issue
   * anthropics/claude-agent-sdk-typescript#188 · defaults to 1h TTL). The
   * underlying API responses include cache_creation + cache_read counters
   * which we now extract for cost-rollup visibility. SDK currently does
   * NOT expose breakpoint control · we observe what the SDK chose to cache.
   */
  usage?: {
    input_tokens?: number
    output_tokens?: number
    cache_creation_input_tokens?: number
    cache_read_input_tokens?: number
    cache_creation?: {
      ephemeral_5m_input_tokens?: number
      ephemeral_1h_input_tokens?: number
    }
    /** herramientas del lado del servidor (búsqueda web): se cobran aparte, US$ 0,01 cada una */
    server_tool_use?: { web_search_requests?: number }
  }
}
type SDKStreamMessage =
  | SDKSystemInitMessage
  | SDKAssistantStreamMessage
  | SDKResultStreamMessage
  | { type: string }

// `query` from the SDK accepts `{ prompt, options }` but the SDK's d.ts has
// collapsed return inference. We type the call-site explicitly.
// El cable para mirar · el pedido puede ser una cadena (hoy, siempre) o UN mensaje de usuario
// con bloques de imagen antes del texto (sólo cuando el pedido trae `images`).
type QueryParams = { prompt: string | AsyncIterable<MensajeDeUsuarioSDK>; options: Options }
type QueryFn = (p: QueryParams) => AsyncIterable<SDKMessage>

// ---------- Tipos públicos ----------

export interface AgentRunInput {
  /** Nombre del agente en tabla `agents` (e.g. "jefe-marketing"). */
  agentName: string
  /** Instrucción de la tarea (equivale al user message). */
  task: string
  /** Si se provee, reanuda la sesión SDK previa — encadena contexto. */
  resumeSessionId?: string | null
  /** ID del cliente → activa Client Brain MCP. */
  clientId?: string | null
  /** ID del pipeline — se propaga a hooks y logs. */
  pipelineId?: string | null
  /** Nombre del step (para logs). */
  stepName?: string | null
  /** 04-nov · de qué trabajo es esta llamada: va a las columnas propias de `agent_invocations` (ver trabajo-de-la-llamada.ts) */
  trabajo?: TrabajoDeLaLlamada
  /**
   * Sprint 8D workflow attribution (Emilio canon 2026-05-24 · "agentes
   * solo se invocan vía workflows"). Forwarded by the Vercel proxy after
   * enforcement gate · runner persists on `agents_log.input` + (when DB
   * column exists) `agent_invocations.workflow_id` / `_execution_id` so
   * every invocation is auditable to its originating workflow.
   */
  workflowId?: string | null
  workflowExecutionId?: string | null
  /**
   * Sprint 8D tail canon · workflow checkpoint/resume idempotency guardrail
   * #3. When `forceRestart=true` · skip the checkpoint cache lookup and
   * re-execute the agent SDK call from scratch. Default (false / undefined)
   * uses cached `completed` checkpoint if present (re-hydrates response from
   * `workflow_checkpoints.output_ref`). Set true for HITL rejection re-runs
   * · operator-forced fresh smokes · or any path that needs ungated SDK call.
   */
  forceRestart?: boolean
  /** TOPE DURO por corrida (US$) · OPT-IN · el SDK corta al alcanzarlo y el resultado es un FALLO declarado · ver tope-por-corrida.ts */
  maxBudgetUsd?: number
  /** RAZONAMIENTO limitado por corrida · OPT-IN · ver tope-por-corrida.ts · ausente ⇒ opciones del SDK de siempre */
  thinkingMode?: ModoDeRazonamiento
  /** MODELO por corrida · OPT-IN (relevo 25) · uno de `MODELOS_POR_CORRIDA` ya validado · ausente ⇒ el modelo del agente (`agents.model`/registro) como siempre */
  modelOverride?: ModeloPorCorrida
  /** SALIDA ESTRUCTURADA por corrida · OPT-IN (cadena) · un JSON Schema ya validado por `salida-estructurada.ts` · ausente ⇒ texto libre como siempre */
  outputSchema?: Record<string, unknown>
  /** LÍMITES de «mirar afuera» por corrida · OPT-IN (CC#1 · 01-oct) · {maxPedidos, permitidos} ya validados · ausente ⇒ el montaje de siempre · ver mcp/mirar-afuera-limites.js */
  mirarAfueraLimites?: { maxPedidos: number | null; permitidos: string[] | null }
  /**
   * Sprint 9 entry canon · dry-run mode. When `dryRun=true` · skip the
   * Anthropic SDK call · return a canonical fake StreamDrainResult · cost
   * 0 USD · 0 tokens · 0 MCP invocations · 0 Client Brain enrichment.
   * Enables mass-audit Phase 2 functional validation (58 workflows ~$3 total
   * vs $30-100 without dry-run). Skips checkpoint save canon-guard
   * (prevents cache pollution per spike `2026-05-25-cc2-dry-run-mass-audit-brazos-ejecutores-spike.md`).
   */
  dryRun?: boolean
  /** Extra para system prompt. */
  extra?: Record<string, unknown>
  /**
   * EL CABLE PARA MIRAR (CC#1 · 2026-09-25 · §144 Emilio) · OPCIONAL y aditivo. Direcciones de
   * imágenes que viajan como bloques `image` ANTES del texto del pedido. Ausente ⇒ el pedido es la
   * cadena de siempre. `imagesMode` · `url` (Anthropic baja la imagen · por defecto) o `base64`
   * (este lado la baja y la codifica · respaldo si el CDN no deja bajarla por URL).
   */
  images?: ImagenDelPedido[]
  imagesMode?: ModoImagenes
}

/**
 * Brain enrichment metadata surfaced in the agent run result so the Vercel
 * proxy + observability writers can persist it on the canonical
 * agent_invocations.metadata + agents_log.output rows. Sprint 8B B3.
 */
/**
 * Sprint 8 cache observability metadata · surfaced on AgentRunResult so the
 * Vercel proxy can persist it in agent_invocations.metadata. SDK auto-caches
 * (per upstream issue #188 · 1h TTL default) · zero values when prefix below
 * model's 1024-token cache threshold OR SDK chose not to cache.
 */
export interface CacheMetricsMeta {
  cache_creation_input_tokens: number
  cache_read_input_tokens: number
  cache_creation_5m_tokens: number
  cache_creation_1h_tokens: number
}

export interface BrainEnrichmentResultMeta {
  brain_hit: boolean
  brain_chunks_count: number
  brain_query_ms: number
  brain_cost_usd: number
  /** ADR-020 M1 · chunk_ids retrieved as grounding · substrate for evidence_refs. */
  brain_evidence_refs: string[]
  /** ADR-020 M1 · `prose_only` until real claim→chunk matching exists (honest · NO over-sell). */
  brain_grounding: 'chunk_linked' | 'prose_only'
  brain_error?: string
  /** encargo 9 · el pedido apagó el empuje · encargo 13 · el empuje del juez es solo fuente cruda */
  brain_push?: 'apagado_por_el_pedido' | 'solo_fuente_cruda_del_juez'
  /** encargo 13 · lo que el filtro de fuente cruda del juez descartó */
  brain_chunks_no_crudos_dropped?: number
  /** E114 · caracteres de la consulta embebida y si el pedido se recortó a la cabeza (nunca silencioso). */
  brain_query_chars?: number
  brain_query_truncated?: boolean
  /** E116 · trozos del manual de versiones no vigentes descartados · y la fila vigente usada. */
  brain_chunks_old_version_dropped?: number
  brain_manual_vigente_id?: string | null
  /** 02-oct · lo raspado sin sello que se descartó de la inyección · y el motivo si la consulta de confianza falló. */
  brain_chunks_untrusted_dropped?: number
  brain_trust_lookup_error?: string
  /** encargo 15 · ADENDA 1 · la consulta FALLÓ (no 0 resultados) y el paso quedó detenido esperando al cerebro. */
  brain_fallo?: true
  /** encargo 15 · el motivo real del fallo (status y cuerpo del proveedor, sin la llave). */
  brain_error_detalle?: string
  /** encargo 15 · si el aviso a `#alertas` por la puerta interna se entregó (la detención no depende de esto). */
  alarma_entregada?: boolean
}

/**
 * Canon canonical · captured `emit_discovery_output` tool call (SPEC lazo
 * agentico 2026-06-05 follow-up · tool-call linchpin).
 *
 * When the Auto-Discovery agent invokes the canonical MCP tool · the SDK
 * emits an `assistant` message with a `tool_use` content block carrying the
 * structured input. drainStream observes it and surfaces it here · the
 * Vercel proxy PREFERS this over the parser-on-text fallback (the parser
 * stays as defense-in-depth · `parseDiscoveryOutput` in `src/lib/discovery-output/`).
 *
 * Multiple emissions · we keep the LAST one (final answer · agent may iterate).
 * Tool args ARE pre-validated against the zod schema in the MCP server before
 * the agent SDK forwards them · so `input` is guaranteed canonical shape per
 * the SDK contract · we still TS-cast at the persist boundary for safety.
 */
export interface DiscoveryToolCallCapture {
  /** Canon canonical · the structured payload as emitted by the agent · matches
   *  the `DiscoveryOutput` interface in `src/lib/discovery-output/types.ts`
   *  byte-aligned with the zod schema in `discovery-output-server.js`. */
  readonly input: Record<string, unknown>
  /** Canon canonical · how many emissions saw on the stream · canonical is 1 ·
   *  >1 means the agent iterated (we kept the LAST · forensics surface). */
  readonly emission_count: number
}

export interface AgentRunResult {
  success: boolean
  response: string
  /** 04-nov · `id` de la fila de esta llamada: el flujo lo manda como `llamada_padre` en la siguiente · en lo ya guardado, el de la corrida original */
  invocationId?: string
  /** el tope de gasto saltó AL CERRAR y `response` es el texto final completo (no un parcial) · solo está cuando pasó */
  cerradaPorTope?: boolean
  /** el objeto que el SDK entregó contra el `output_schema` pedido · solo está cuando se pidió esquema Y llegó */
  structuredOutput?: unknown
  structuredOutputValid?: boolean
  sessionId: string | null
  inputTokens: number
  outputTokens: number
  costUsd: number
  durationMs: number
  model: string
  /**
   * Sprint 8B · brain enrichment metadata. Always present (zero values when
   * clientId missing OR brain empty for client). Vercel proxy forwards this
   * to agent_invocations.metadata.brain_chunks_count etc.
   */
  brainEnrichment: BrainEnrichmentResultMeta
  /**
   * Sprint 8 prompt-cache observability · always present · zero values when
   * the SDK does not cache (prefix below 1024 tokens · or first-time call).
   */
  cacheMetrics: CacheMetricsMeta
  /**
   * Canon canonical · SPEC lazo agentico 2026-06-05 follow-up · structured
   * Discovery output captured via the `emit_discovery_output` MCP tool · only
   * present when the agent invoked the tool · absent for all other agents
   * + for onboarding-specialist runs where the tool was not called (in which
   * case the platform falls back to the text parser).
   */
  discoveryToolCall?: DiscoveryToolCallCapture
  /** Brand Book · sección estructurada emitida por la lente vía emit_brand_section. */
  brandSectionToolCall?: DiscoveryToolCallCapture
  /** Brand Book · scores de fidelidad emitidos por el judge vía emit_fidelity_scores. */
  fidelityScoresToolCall?: DiscoveryToolCallCapture
  error?: string
}

// ---------- Model mapping ----------

// 16-dic · el mapa vive en `modelo-por-corrida.ts` (`MAPA_DE_MODELOS` / `modeloDeLaFila`): cada id con precio oficial corre con su nombre y un nombre desconocido ya NO cae en silencio

// Precios (USD / 1M tokens) · fuente: platform.claude.com/docs/en/about-claude/pricing (tabla «Model pricing», leída el 2026-10-10)
// Opus 4.6 = 5 / 25 (el libro lo estimaba a 15 / 75, 3 veces de más) · lectura de caché 0,50 (0,1 × entrada, como el resto de la familia)
const COST_PER_M = {
  sonnet: { input: 3, output: 15 },
  haiku: { input: 1, output: 5 },
  opus: { input: 5, output: 25 },
}

/**
 * @internal Exported for unit testing. Not part of the public API.
 *
 * Sprint 8 · cache-aware cost. Anthropic prompt caching pricing per docs ·
 *   - regular input · 1.0× base
 *   - cache_read    · 0.1× base (90% off · the win)
 *   - cache write 5m TTL · 1.25× base
 *   - cache write 1h TTL · 2.0× base
 *
 * `inTok` from `usage.input_tokens` is the REGULAR input (Anthropic excludes
 * cached portions from this number). Cache reads / writes are billed via the
 * separate counters passed here.
 */
export function _costFor(
  model: string,
  inTok: number,
  outTok: number,
  cacheRead = 0,
  cache5mWrite = 0,
  cache1hWrite = 0,
  webSearches = 0,
): number {
  const busquedas = costoDeBusquedasWeb(webSearches)
  // Relevo 26 · los ids de `MODELOS_POR_CORRIDA` tienen su PRECIO OFICIAL propio (Opus 5.5 y Fable 5.1 ya no caen en la tarifa de familia); el resto sigue como siempre
  const oficial = (PRECIOS_OFICIALES as Record<string, { entrada: number; salida: number; lecturaCache: number } | undefined>)[model]
  if (oficial) {
    const entrada = oficial.entrada / 1_000_000
    return inTok * entrada + outTok * (oficial.salida / 1_000_000) + cacheRead * (oficial.lecturaCache / 1_000_000) + cache5mWrite * entrada * 1.25 + cache1hWrite * entrada * 2.0 + busquedas
  }
  const key = model.includes('haiku') ? 'haiku' : model.includes('opus') ? 'opus' : 'sonnet'
  const p = COST_PER_M[key as keyof typeof COST_PER_M]
  const baseIn = p.input / 1_000_000
  return (
    inTok * baseIn +
    outTok * (p.output / 1_000_000) +
    cacheRead * baseIn * 0.1 +
    cache5mWrite * baseIn * 1.25 +
    cache1hWrite * baseIn * 2.0 +
    busquedas
  )
}

const costFor = _costFor

// ---------- Internal helpers ----------

interface RegistryRow {
  slug: string
  display_name: string
  default_model: string
  identity_md: string | null
}

interface AgentConfig {
  id: string | null
  name: string
  display_name?: string
  identity_content: string
  model?: string
}

interface Skill {
  name: string
  content: string
}

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>

/**
 * Resolve an input agent slug → canonical slug + (optional) registry row.
 * Combines static alias map (no DB) with managed_agents_registry lookup.
 */
async function resolveCanonicalSlug(
  supabase: SupabaseAdmin,
  inputName: string,
): Promise<{ canonicalSlug: string; registryRow: RegistryRow | null }> {
  const resolvedName = resolveAgentSlug(inputName)
  if (resolvedName !== inputName && !isCanonicalSlug(inputName)) {
    console.info(`[agent-sdk-runner] ghost slug resolved: "${inputName}" → "${resolvedName}"`)
  }

  const { data: regRows } = await supabase
    .from('managed_agents_registry')
    .select('slug, display_name, default_model, identity_md, aliases')
    .eq('status', 'active')
    .or(`slug.eq.${resolvedName},aliases.cs.{"${resolvedName}"}`)
    .limit(1)

  const row = regRows?.[0]
  if (!row) {
    return { canonicalSlug: resolvedName, registryRow: null }
  }
  return {
    canonicalSlug: row.slug,
    registryRow: {
      slug: row.slug,
      display_name: row.display_name,
      default_model: row.default_model,
      identity_md: row.identity_md ?? null,
    },
  }
}

/**
 * Load agent config from the legacy `agents` table, with registry fallback.
 * Returns null if neither source has a usable identity_content.
 */
async function loadAgentConfig(
  supabase: SupabaseAdmin,
  canonicalSlug: string,
  registryRow: RegistryRow | null,
): Promise<AgentConfig | null> {
  const { data: dbCfg } = await supabase
    .from('agents')
    .select('*')
    .eq('name', canonicalSlug)
    .maybeSingle()

  if (dbCfg) return dbCfg as AgentConfig

  if (registryRow?.identity_md) {
    return {
      id: null,
      name: registryRow.slug,
      display_name: registryRow.display_name,
      identity_content: registryRow.identity_md,
      model: registryRow.default_model,
    }
  }
  return null
}

/**
 * Load + filter skills from agent_skill_assignments.
 * Drops empty / "Loaded from filesystem" placeholders.
 */
async function loadSkills(supabase: SupabaseAdmin, agentId: string | null): Promise<Skill[]> {
  if (!agentId) return []

  const { data: skillRows } = await supabase
    .from('agent_skill_assignments')
    .select('priority, agent_skills(skill_name, skill_content)')
    .eq('agent_id', agentId)
    .order('priority', { ascending: true })

  const skills: Skill[] = []
  for (const sa of skillRows ?? []) {
    const skill = Array.isArray(sa.agent_skills) ? sa.agent_skills[0] : sa.agent_skills
    if (!skill?.skill_content) continue
    if (skill.skill_content.startsWith('Loaded from filesystem')) continue
    skills.push({ name: skill.skill_name, content: skill.skill_content })
  }
  return skills
}

/**
 * Compose the system prompt from identity + skills + agency context.
 *
 * @internal Exported for unit testing. Not part of the public API.
 */
export function _buildSystemPrompt(
  identity: string,
  skills: Skill[],
  ctx: Pick<AgentRunInput, 'pipelineId' | 'stepName' | 'extra'>,
): string {
  return [
    `# Tu Identidad\n${identity}`,
    ...skills.map(s => `\n# Skill: ${s.name}\n${s.content}`),
    `\n# Contexto de Operación`,
    `- Agencia: Zero Risk (agencia de negocios agéntica — sirve cualquier industria)`,
    `- Idioma: Español`,
    ctx.pipelineId ? `- Pipeline ID: ${ctx.pipelineId}` : '',
    ctx.stepName ? `- Step: ${ctx.stepName}` : '',
    ctx.extra ? `- Extra: ${JSON.stringify(ctx.extra)}` : '',
  ].filter(Boolean).join('\n')
}

/**
 * Canon canonical · MCP namespace prefix that the Claude Agent SDK uses for
 * tool surface from registered MCP servers. The SDK constructs tool names as
 * `mcp__<server-name>__<tool-name>` · adding the FULLY QUALIFIED name to
 * `allowedTools` is the canonical way to let `permissionMode='default'`
 * accept an MCP tool without an interactive approval prompt (the SDK gates
 * any tool NOT in `allowedTools`).
 *
 * Per-MCP allowed tools table (SPEC lazo agentico 2026-06-06 follow-up · Track L).
 * Add new entries when a future MCP needs autonomous tool calls from agents.
 * Tests cover the activation matrix in `__tests__/agent-sdk-runner-allowed-tools.test.ts`.
 */
const MCP_ALLOWED_TOOLS_BY_SERVER: Record<string, readonly string[]> = {
  'discovery-output': ['mcp__discovery-output__emit_discovery_output'],
  // Brand Book · emit_brand_section · cada lente (brand-strategist · editor-en-jefe
  // · jefe-client-success) emite SU sección estructurada vía tool call · mismo
  // patrón que emit_discovery_output (CC#4 2026-06-30 · fix narración-vs-estructurado).
  'brand-section': [
    'mcp__brand-section__emit_brand_section',
    'mcp__brand-section__emit_fidelity_scores',
  ],
  // MIRAR AFUERA (2026-09-05) · sin esto el empleado VE la herramienta y NO puede
  // usarla: el propio corredor lo dejó escrito el 06-jun («el agente vio la
  // herramienta y se negó a invocarla sin permiso del usuario»). Medido hoy en
  // una corrida real: contestó *"el usuario denegó el permiso... no se realizó
  // ninguna llamada"*. Montarla sin este renglón es montarla muda.
  'mirar-afuera': ['mcp__mirar-afuera__mirar_afuera'],
  // LA MESA (28-oct) · las tres herramientas del tablero compartido. Una herramienta montada y no listada aquí queda MUDA sin error (el agente la ve y se niega): la prueba de cierre es ver en el rastro real que se llamó.
  mesa: ['mcp__mesa__mesa_pedir', 'mcp__mesa__mesa_devolver', 'mcp__mesa__pedir_material', 'mcp__mesa__pedir_fichas', 'mcp__mesa__pedir_estudio'],
}

/** Brand Book · nombres del tool_use de emit_brand_section (namespace + bare). */
export const BRAND_SECTION_TOOL_USE_NAMES: ReadonlySet<string> = new Set([
  'mcp__brand-section__emit_brand_section',
  'emit_brand_section',
])

/** Brand Book · nombres del tool_use de emit_fidelity_scores (el judge). */
export const FIDELITY_SCORES_TOOL_USE_NAMES: ReadonlySet<string> = new Set([
  'mcp__brand-section__emit_fidelity_scores',
  'emit_fidelity_scores',
])

/**
 * Canon canonical · the SDK tool_use block names the Claude Agent SDK emits
 * for the canonical Discovery tool. SPEC Track M (2026-06-06 · post-smoke
 * ROJO round 4 root-cause) · the SDK emits tool_use blocks with the FULLY
 * QUALIFIED MCP namespace name (`mcp__<server>__<tool>`) · NOT the bare
 * tool name. drainStream must match against the namespace · matching the
 * bare name silently misses every tool_use block · the agent calls the
 * tool but the capture path falls through to the text parser fallback.
 *
 * We accept BOTH forms for resilience · if a future SDK release changes
 * the convention OR a server-side override drops the prefix · drainStream
 * still captures. Cero false positives because only canonical names enter
 * this set.
 */
export const DISCOVERY_TOOL_USE_NAMES: ReadonlySet<string> = new Set([
  'mcp__discovery-output__emit_discovery_output', // canonical SDK MCP namespace
  'emit_discovery_output', // bare name · defensive fallback
])

/**
 * Canon canonical · derive the per-agent allowedTools array · base SDK tools
 * + per-MCP additions based on which MCP servers `buildMcpServers` registered.
 * Pure function · cero IO · tested independently of the SDK call site.
 *
 * Why · `permissionMode='default'` blocks any tool NOT in `allowedTools` ·
 * the smoke linchpin (2026-06-06) revealed the agent saw the MCP tool but
 * refused to invoke it without user permission (canonical SDK behavior).
 * Adding the tool to `allowedTools` lifts the gate · the agent invokes
 * autonomously when ready · canon §148 honest forensics via emission_count.
 */
export function deriveAllowedTools(
  mcpServers: Record<string, unknown>,
): string[] {
  const base = ['Read', 'Glob', 'Grep', 'WebFetch', 'WebSearch']
  const extras: string[] = []
  for (const [serverName, tools] of Object.entries(MCP_ALLOWED_TOOLS_BY_SERVER)) {
    if (mcpServers[serverName]) extras.push(...tools)
  }
  return [...base, ...extras]
}

/**
 * Build the SDK Options object: model, allowedTools, resume, MCP servers.
 */
function buildSdkOptions(
  modelId: string,
  systemPrompt: string,
  input: AgentRunInput,
): Options {
  // SDK's d.ts has internal type errors that collapse `systemPrompt` to
  // `string | undefined`, hiding the documented preset-object form. Build the
  // value first and cast — runtime accepts both shapes per the SDK docs.
  const systemPromptOption = {
    type: 'preset' as const,
    preset: 'claude_code' as const,
    append: systemPrompt,
  }
  // MCP servers · canonical registry (Sprint 6 Track C1) covers
  // client-brain (per-cliente) + meta-ads (Brazo 3) + apify · dataforseo
  // · higgsfield via env-gated conditional activation. See
  // `agent-mcp-registry.ts` for the activation matrix and per-agent
  // deny-list. `needsMetaAds()` remains exported below for direct callers
  // (smoke test + lib consumers).
  //
  // SPEC lazo agentico 2026-06-06 Track L · build mcpServers FIRST so
  // `deriveAllowedTools` can branch on which servers are registered ·
  // canonical mc/MCP-tools-in-allowedTools wiring per the SDK contract
  // (permissionMode=default gates any tool not whitelisted).
  const mcpServers = buildMcpServers({
    agentSlug: input.agentName,
    clientId: input.clientId ?? undefined,
    ...(input.mirarAfueraLimites ? { mirarAfueraLimites: input.mirarAfueraLimites } : {}),
    // turno de la mesa: el encargo sale de lo que fijó la plataforma en `extra` (nunca del modelo)
    ...(input.extra?.mesa === true && typeof input.extra.encargo_id === 'string' && input.extra.encargo_id ? { mesa: { encargoId: input.extra.encargo_id } } : {}),
  })
  return {
    systemPrompt: systemPromptOption as unknown as Options['systemPrompt'],
    model: modelId,
    // Solo lectura + búsqueda; los agentes no editan archivos locales.
    // SPEC Track L · per-MCP tool additions when the server is registered
    // (e.g. discovery-output → emit_discovery_output canonical autonomous emit).
    allowedTools: deriveAllowedTools(
      mcpServers as unknown as Record<string, unknown>,
    ),
    permissionMode: 'default',
    // TECHO DE RESPUESTA al máximo del modelo · 18-nov · firma de Emilio «nada se recorta» (G1 · CC5). Sin esta variable el SDK corta cada respuesta a 32.000 tokens
    // (corrida 158667: «exceeded the 32000 output token maximum»). 128.000 es el máximo de los modelos de 1 M; el SDK lo BAJA solo al tope de cada modelo (Haiku 4.5: 64.000)
    // · fuente: code.claude.com/docs/en/env-vars, leída el 18-nov. Se fija aquí y no en Railway para que no dependa de una variable de la plataforma.
    env: { ...process.env, CLAUDE_CODE_MAX_OUTPUT_TOKENS: TECHO_DE_RESPUESTA_TOKENS },
    // Reanudar sesión previa para encadenar contexto entre pasos del pipeline.
    ...(input.resumeSessionId ? { resume: input.resumeSessionId } : {}),
    mcpServers,
    // TOPE DURO por corrida (opt-in) · vacío sin tope ⇒ las opciones de siempre
    ...opcionDeTope(input.maxBudgetUsd),
    // RAZONAMIENTO limitado (opt-in) · vacío sin modo ⇒ las opciones de siempre
    ...opcionDeRazonamiento(input.thinkingMode, modelId),
    // SALIDA ESTRUCTURADA (opt-in) · vacío sin esquema ⇒ las opciones de siempre
    ...(input.outputSchema ? { outputFormat: { type: 'json_schema' as const, schema: input.outputSchema } } : {}),
  }
}

/**
 * Heuristic · which agent slugs benefit from the Pipeboard Meta Ads MCP
 * tool surface (36 tools · accounts · campaigns · adsets · ads · creatives ·
 * insights · targeting search). Matches the 6 Meta-related agents
 * documented in audit `2026-05-18-brazo3-meta-ads-gap-analysis.md` Frente 3.
 */
export function needsMetaAds(input: { agentName: string }): boolean {
  return /media[-_]buyer|paid[-_]social|paid[-_]media|instagram|social[-_]media|community[-_]manager|\bmeta\b/i.test(
    input.agentName,
  )
}

export interface StreamDrainResult {
  /** cómo terminó el SDK (`subtype` del mensaje `result`) · null si no llegó · ver tope-por-corrida.ts */
  resultSubtype?: string | null
  /** el mensaje `result` llegó marcado como error (`is_error`) · sólo se interpreta como fallo con tope opt-in ver `falloDelResultado` */
  resultIsError?: boolean
  /** la causa textual del fallo (`result`/`errors` del SDK o la excepción de salida) · null si no hubo */
  resultMessage?: string | null
  responseText: string
  /** el texto del CIERRE: lo que el último turno escribió DESPUÉS de la última herramienta (sin la narración anterior) · '' si el último paso fue una herramienta o no hubo texto */
  textoFinal?: string
  /** el objeto estructurado del mensaje `result` (si se pidió `outputFormat`) · undefined si no llegó */
  structuredOutput?: unknown
  /** el último turno es una respuesta de cierre (texto, sin herramienta pendiente, no cortada por largo) · base para `cerradaPorTope` */
  cierreConTexto?: boolean
  sessionId: string | null
  inputTokens: number
  outputTokens: number
  /**
   * Sprint 8 cache observability · cache_creation_input_tokens (new writes
   * to cache · paid at write premium) and cache_read_input_tokens (hits ·
   * paid at 10% of base · 90% savings). Zero when SDK does not cache · or
   * when prefix is below the model's 1024-token threshold.
   */
  cacheCreationInputTokens: number
  cacheReadInputTokens: number
  cacheCreation5mTokens: number
  cacheCreation1hTokens: number
  /** búsquedas web que cobró la API en la corrida (`usage.server_tool_use.web_search_requests`) · ausente = 0 */
  webSearchRequests?: number
  /** `total_cost_usd` del mensaje `result` si llegó · ausente/null = el SDK no lo informó */
  sdkTotalCostUsd?: number | null
  /**
   * Canon canonical · SPEC lazo agentico 2026-06-05 follow-up · Discovery
   * tool-call capture · null when the agent did NOT invoke `emit_discovery_output`
   * (which is the case for all non-discovery agents AND for discovery agents
   * that emitted prose-only). Surfaced to AgentRunResult.discoveryToolCall.
   */
  discoveryToolCall: DiscoveryToolCallCapture | null
  /** Brand Book · captura del emit_brand_section de la lente · null si narró sin emitir. */
  brandSectionToolCall: DiscoveryToolCallCapture | null
  /** Brand Book · scores de fidelidad del judge vía emit_fidelity_scores · null si narró. */
  fidelityScoresToolCall: DiscoveryToolCallCapture | null
}

/** 17-nov · une un bloque de texto del agente al acumulado: si viene de OTRO turno (después del resultado de una herramienta) y el acumulado no termina en salto de línea, va
 * un salto de párrafo en medio; dentro del mismo turno, pegado como siempre. Nunca quita texto. */
export function unirBloqueDeTexto(acumulado: string, bloque: string, deOtroMensaje: boolean): string {
  if (!acumulado || !bloque || !deOtroMensaje || /\n\s*$/.test(acumulado) || /^\s*\n/.test(bloque)) return acumulado + bloque
  return `${acumulado}\n\n${bloque}`
}

/**
 * Drain the SDK stream and accumulate text + usage stats.
 * Throws on stream error; caller wraps in try/catch.
 */
/** `toleraSalidaTrasCorte`: SÓLO para pedidos con tope por corrida (opt-in) · sin él, cualquier excepción del SDK sube igual que siempre */
export async function drainStream(stream: AsyncIterable<SDKMessage>, opciones?: { toleraSalidaTrasCorte?: boolean }): Promise<StreamDrainResult> {
  let responseText = ''
  // texto del CIERRE: se vacía cada vez que el empleado pide una herramienta o llega un resultado de herramienta · lo que queda al final es lo escrito después de la última
  let textoFinal = ''
  // 17-nov · REAPERTURA «nada se pierde sin aviso» (reel 2ed549cc: «…con sus citas.# Propuesta 1 · …») · el texto que el agente escribe DESPUÉS del resultado de una herramienta
  // (otro turno suyo) se une con un salto de párrafo; los bloques de un mismo turno (el SDK puede mandarlos en mensajes separados) van pegados como siempre. Así, no pegado: así un título que el agente escribió al empezar su respuesta sigue al principio de su línea. No quita ni cambia nada
  let otroMensaje = false
  let resultStopReason: string | null = null
  let resultSubtype: string | null = null
  let structuredOutput: unknown = undefined
  let resultIsError = false
  let resultMessage: string | null = null
  let sessionId: string | null = null
  let inputTokens = 0
  let outputTokens = 0
  let cacheCreationInputTokens = 0
  let cacheReadInputTokens = 0
  let cacheCreation5mTokens = 0
  let cacheCreation1hTokens = 0
  let webSearchRequests = 0
  let sdkTotalCostUsd: number | null = null
  // SPEC lazo agentico 2026-06-05 follow-up · capture every tool_use of the
  // canonical Discovery tool · keep the LAST one (final answer) · the count
  // surfaces forensics when the agent emits more than once.
  let discoveryEmissionCount = 0
  let lastDiscoveryInput: Record<string, unknown> | null = null
  // Brand Book · captura paralela del emit_brand_section (cada lente emite su sección).
  let brandSectionEmissionCount = 0
  let lastBrandSectionInput: Record<string, unknown> | null = null
  // Brand Book · captura del emit_fidelity_scores (el judge emite scores estructurados).
  let fidelityScoresEmissionCount = 0
  let lastFidelityScoresInput: Record<string, unknown> | null = null

  // 🔴 EL SDK LANZA «Claude Code process exited with code N» DESPUÉS de entregar el mensaje `result` cuando el proceso sale con código ≠ 0, y un corte por presupuesto sale así
  // (corrida real 158667 · 30-sep: ~40 min de trabajo, fallo sin gasto registrado). Si el `result` ya llegó como `error_max_budget_usd`, la excepción de salida es la CONSECUENCIA esperada:
  // se ignora y se devuelve lo drenado (el resultado se declara como corte y el gasto se REGISTRA). Cualquier otro error sigue subiendo tal cual.
  try {
  for await (const rawMsg of stream) {
    const msg = rawMsg as SDKStreamMessage
    if (msg.type === 'system' && (msg as SDKSystemInitMessage).subtype === 'init') {
      sessionId = (msg as SDKSystemInitMessage).session_id ?? null
    } else if (msg.type === 'assistant') {
      const content = (msg as SDKAssistantStreamMessage).message?.content
      if (content) {
        for (const block of content) {
          if (block.type === 'tool_use') textoFinal = ''
          if (block.type === 'text' && typeof block.text === 'string') {
            responseText = unirBloqueDeTexto(responseText, block.text, otroMensaje)
            textoFinal = unirBloqueDeTexto(textoFinal, block.text, otroMensaje)
            otroMensaje = false
          } else if (
            block.type === 'tool_use' &&
            typeof block.name === 'string' &&
            DISCOVERY_TOOL_USE_NAMES.has(block.name) &&
            block.input &&
            typeof block.input === 'object' &&
            !Array.isArray(block.input)
          ) {
            // Canon · agent invoked the canonical Discovery tool. Per SPEC
            // we keep the LAST emission (final answer · the agent may iterate).
            // Args are pre-validated by the MCP server's zod schema before
            // reaching here so shape is canonical per SDK contract.
            //
            // Track M (2026-06-06) · accept both the canonical SDK MCP
            // namespace name (`mcp__discovery-output__emit_discovery_output`)
            // AND the bare tool name (`emit_discovery_output`) · matches the
            // DISCOVERY_TOOL_USE_NAMES set canonical.
            discoveryEmissionCount++
            lastDiscoveryInput = block.input
          } else if (
            block.type === 'tool_use' &&
            typeof block.name === 'string' &&
            BRAND_SECTION_TOOL_USE_NAMES.has(block.name) &&
            block.input &&
            typeof block.input === 'object' &&
            !Array.isArray(block.input)
          ) {
            // Brand Book · la lente emitió su sección estructurada vía tool ·
            // keep the LAST emission · args pre-validados por el zod del MCP.
            brandSectionEmissionCount++
            lastBrandSectionInput = block.input
          } else if (
            block.type === 'tool_use' &&
            typeof block.name === 'string' &&
            FIDELITY_SCORES_TOOL_USE_NAMES.has(block.name) &&
            block.input &&
            typeof block.input === 'object' &&
            !Array.isArray(block.input)
          ) {
            // Brand Book · el judge emitió sus scores de fidelidad vía tool.
            fidelityScoresEmissionCount++
            lastFidelityScoresInput = block.input
          }
        }
      }
    } else if (msg.type === 'user') {
      // resultado de una herramienta: el turno siguiente es otro; lo escrito antes ya no es el cierre
      textoFinal = ''
      otroMensaje = true
    } else if (msg.type === 'result') {
      const r = msg as SDKResultStreamMessage
      inputTokens = r.usage?.input_tokens ?? 0
      outputTokens = r.usage?.output_tokens ?? 0
      cacheCreationInputTokens = r.usage?.cache_creation_input_tokens ?? 0
      cacheReadInputTokens = r.usage?.cache_read_input_tokens ?? 0
      cacheCreation5mTokens = r.usage?.cache_creation?.ephemeral_5m_input_tokens ?? 0
      cacheCreation1hTokens = r.usage?.cache_creation?.ephemeral_1h_input_tokens ?? 0
      webSearchRequests = r.usage?.server_tool_use?.web_search_requests ?? 0
      sdkTotalCostUsd = typeof r.total_cost_usd === 'number' && Number.isFinite(r.total_cost_usd) ? r.total_cost_usd : null
      sessionId = sessionId ?? r.session_id ?? null
      resultSubtype = typeof r.subtype === 'string' ? r.subtype : null
      resultStopReason = typeof r.stop_reason === 'string' ? r.stop_reason : null
      structuredOutput = r.structured_output
      resultIsError = r.is_error === true
      resultMessage = resultIsError ? [typeof r.result === 'string' ? r.result : '', ...(Array.isArray(r.errors) ? r.errors : [])].filter((x) => x !== '').join(' | ').slice(0, 500) || null : null
    }
  }
  } catch (err) {
    // 🔴 el mismo síntoma cubre TODO fallo del SDK con `result` ya entregado (corte por presupuesto o un error como el de los 32000 tokens de salida): el gasto y la causa se REGISTRAN
    if (!(opciones?.toleraSalidaTrasCorte === true && terminoConResultadoFallido(resultSubtype, resultIsError))) throw err
    console.warn('[agent-runner] el SDK cerró con excepción de salida DESPUÉS de un resultado fallido (esperado) · ' + (err instanceof Error ? err.message : String(err)))
  }

  return {
    responseText,
    textoFinal,
    // cierre COMPLETO: lo último escrito es texto (ninguna herramienta pendiente) Y el SDK dice que el turno terminó por `end_turn` (no por largo, rechazo ni corte)
    cierreConTexto: textoFinal.trim() !== '' && resultStopReason === 'end_turn',
    ...(structuredOutput !== undefined ? { structuredOutput } : {}),
    resultSubtype,
    resultIsError,
    resultMessage,
    sessionId,
    inputTokens,
    outputTokens,
    cacheCreationInputTokens,
    cacheReadInputTokens,
    cacheCreation5mTokens,
    cacheCreation1hTokens,
    webSearchRequests,
    sdkTotalCostUsd,
    discoveryToolCall:
      lastDiscoveryInput !== null
        ? {
            input: lastDiscoveryInput,
            emission_count: discoveryEmissionCount,
          }
        : null,
    brandSectionToolCall:
      lastBrandSectionInput !== null
        ? {
            input: lastBrandSectionInput,
            emission_count: brandSectionEmissionCount,
          }
        : null,
    fidelityScoresToolCall:
      lastFidelityScoresInput !== null
        ? {
            input: lastFidelityScoresInput,
            emission_count: fidelityScoresEmissionCount,
          }
        : null,
  }
}

/**
 * Forced-emit decision (Discovery Fix · 2026-06-28 · CC#4). Returns true when a
 * Discovery agent had the `emit_discovery_output` MCP tool mounted for this run
 * but closed the stream WITHOUT calling it (`discoveryToolCall === null`) and a
 * resumable session exists. The caller then re-prompts that session with a hard
 * directive to force the missed emission · pure predicate · tested in isolation.
 */
export function shouldForceDiscoveryEmit(
  mcpServers: Record<string, unknown> | undefined,
  drain: Pick<StreamDrainResult, 'discoveryToolCall' | 'sessionId'>,
): boolean {
  const discoveryToolMounted = !!(mcpServers && mcpServers['discovery-output'])
  return discoveryToolMounted && drain.discoveryToolCall === null && !!drain.sessionId
}

/**
 * Forced-emit decision para el JUDGE de fidelidad (Brand Book Bug 2 · CC#4
 * 2026-06-30). True cuando · (a) el caller marcó `extra.fidelity_judge` (es una
 * invocación-judge · NO una lente · que también tiene brand-section montado) · (b)
 * el brand-section MCP estaba montado (el agente PUDO emitir) · (c) NO emitió
 * (`fidelityScoresToolCall === null`). Va directo a Messages-API tool_choice ·
 * NO requiere sessionId (no usa session-resume). Pure · testeado en aislamiento.
 */
/**
 * Brand Book · forced-emit de la SECCIÓN (CC#1 2026-08-10 · tiro Peniche `exec 88922`).
 *
 * La re-síntesis del Lazo A narró en vez de llamar `emit_brand_section` ⇒ el borrador no
 * cambió ⇒ `ciclo_esteril:resintesis_sin_tool` ⇒ ciclos agotados ⇒ **el manual no se
 * escribió**, después de $2,93 de corrida. El descubrimiento y las notas de fidelidad ya
 * tenían esta red; la sección de marca era la única sin ella.
 *
 * Alcance · SÓLO quien de verdad debía emitir una sección: la re-síntesis y las 3 lentes.
 *
 * EXCLUIDOS · (a) la invocación-judge, que tiene su propia red y no emite sección ·
 * (b) **la invocación-REVISOR**: los 3 jefes tienen el MCP montado también cuando actúan
 * de revisores en el Lazo A, pero su contrato es devolver `{"corrections":[…]}` como TEXTO
 * y el nodo lo parsea de la prosa. Forzarlos gastaba 3 llamadas de más por ciclo
 * (~$1 · medido en `exec 89028`: 4 emisiones forzadas donde correspondía 1).
 *
 * CÓMO SE DISTINGUE · por lo que la TAREA pidió. `context.role` **no llega** al motor (el
 * proxy sólo reenvía `extra`), así que gatear por rol exigiría tocar el grafo. El marcador
 * honesto y sin dependencias es el propio nombre del tool en la tarea: **si se lo pedimos
 * y no lo llamó, se fuerza; si nunca se lo pedimos, no.** Verificado contra lo que los
 * agentes recibieron de verdad (`exec 89028` + la corrida de Peniche): los 3 revisores NO
 * lo mencionan · la re-síntesis y las 3 lentes SÍ.
 *
 * Coste cero cuando el agente ya emitió.
 */
export function shouldForceBrandSectionEmit(
  mcpServers: Record<string, unknown> | undefined,
  extra: unknown,
  drain: Pick<StreamDrainResult, 'brandSectionToolCall'>,
  task?: string,
): boolean {
  const isJudge =
    !!extra &&
    typeof extra === 'object' &&
    !Array.isArray(extra) &&
    (extra as Record<string, unknown>).fidelity_judge === true
  const brandSectionMounted = !!(mcpServers && mcpServers['brand-section'])
  const laTareaLoPidio = typeof task === 'string' && task.includes('emit_brand_section')
  return brandSectionMounted && !isJudge && laTareaLoPidio && drain.brandSectionToolCall === null
}

export function shouldForceFidelityEmit(
  mcpServers: Record<string, unknown> | undefined,
  extra: unknown,
  drain: Pick<StreamDrainResult, 'fidelityScoresToolCall'>,
): boolean {
  const isJudge =
    !!extra &&
    typeof extra === 'object' &&
    !Array.isArray(extra) &&
    (extra as Record<string, unknown>).fidelity_judge === true
  const brandSectionMounted = !!(mcpServers && mcpServers['brand-section'])
  return isJudge && brandSectionMounted && drain.fidelityScoresToolCall === null
}

/**
 * Checkpoint-skip usability (Discovery Fix · 2026-06-28 · CC#4). A `completed`
 * checkpoint is reusable EXCEPT for a Discovery agent whose cached `output_ref`
 * captured NO emission (`discoveryToolCall` absent). Rehydrating such a cache
 * yields source:none (degraded discovery · 0 competitors) · so we force a fresh
 * run instead. Root cause exec 40004 · the re-discovery node's static
 * `workflow_id` collided with a stale pre-fix checkpoint. Pure · tested.
 */
export function isDiscoveryCheckpointUsable(
  canonicalSlug: string,
  outputRef: Record<string, unknown> | null | undefined,
): boolean {
  if (!DISCOVERY_OUTPUT_ALLOW.has(canonicalSlug)) return true
  return !!(outputRef && outputRef.discoveryToolCall)
}

/**
 * Persist execution record to `agents_log` with 3-retry exponential backoff.
 *
 * Combined fix · CC#1 B2 (retry · explicit error handling · log visibility)
 * + CC#2 B3 (brain enrichment markers in output JSONB · client_id in input).
 *
 * Previously the `.then(() => {})` with no `.catch()` swallowed both PostgREST
 * 4xx/5xx via `data.error` AND network rejections · `agents_log` had 0 rows
 * total since deploy despite many SDK runs. Failures are now logged to
 * console with attempt number + reason · final unrecoverable failure logged
 * as ERROR with full row preview for post-mortem replay.
 *
 * The output JSONB carries brain enrichment markers (brain_hit ·
 * brain_chunks_count · brain_query_ms · brain_cost_usd · optional
 * brain_error) so the Railway runtime path produces visible runtime evidence
 * of Pilar 2 RAG · matching the agent_invocations.metadata shape the Vercel
 * proxy persists.
 *
 * Still fire-and-forget from the caller's perspective (returns void · the
 * actual work happens in an unawaited IIFE inside insertWithRetry) so SDK
 * run latency is unaffected.
 */
function logExecution(
  supabase: SupabaseAdmin,
  args: {
    invocationId: string
    canonicalSlug: string
    input: AgentRunInput
    skills: Skill[]
    drain: StreamDrainResult
    modelId: string
    startedAtMs: number
    durationMs: number
    costUsd: number
    brainEnrichment: BrainEnrichmentResultMeta
    cacheMetrics: CacheMetricsMeta
    /** Brand Book · outcome durable del forced-emit del judge · undefined si no fue judge. */
    fidelityForcedEmit?: Record<string, unknown>
    /** causa del fallo del SDK (corte por tope u otro error del resultado) · null/ausente = corrida sana */
    fallo?: string | null
    /** el tope saltó AL CERRAR y el texto final está completo: se guarda y se marca (metadata `cerrada_por_tope`) · null/ausente = no aplica */
    cerradaPorTope?: { tope: number; costoUsd: number } | null
    /** cómo se obtuvo el costo anotado (tokens · total del SDK · tope como cota) y cuántas búsquedas web cobró la API */
    libroDeCostos?: { base: string; cota: boolean; busquedasWeb: number }
    /** 16-dic · la fila `agents.model` traía un nombre que el corredor no conoce (corrió en el modelo por omisión) · null/ausente = conocido */
    modeloDesconocido?: string | null
  },
): void {
  const { canonicalSlug, input, skills, drain, modelId, startedAtMs, durationMs, costUsd, brainEnrichment, cacheMetrics, fidelityForcedEmit } = args
  const fallo = args.fallo ?? null
  const row = {
    agent_name: canonicalSlug,
    action: 'agent_sdk_run',
    input: {
      task: input.task.substring(0, 200),
      pipeline_id: input.pipelineId,
      step_name: input.stepName,
      resumed: !!input.resumeSessionId,
      skills_loaded: skills.map(s => s.name),
      client_id: input.clientId ?? null,
      // Sprint 8D workflow attribution · persists in agents_log.input JSONB
      // for spam-loop forensics ("which workflow fired this agent · when").
      workflow_id: input.workflowId ?? null,
      workflow_execution_id: input.workflowExecutionId ?? null,
    },
    output: {
      response_length: drain.responseText.length,
      model: modelId,
      input_tokens: drain.inputTokens,
      output_tokens: drain.outputTokens,
      session_id: drain.sessionId,
      brain_hit: brainEnrichment.brain_hit,
      brain_chunks_count: brainEnrichment.brain_chunks_count,
      brain_query_ms: brainEnrichment.brain_query_ms,
      brain_cost_usd: brainEnrichment.brain_cost_usd,
      // E114/E116 · lo que el cerebro declara llega también a la tabla de invocaciones (antes se quedaba en el log).
      brain_query_chars: brainEnrichment.brain_query_chars ?? null,
      brain_query_truncated: brainEnrichment.brain_query_truncated ?? null,
      brain_push: brainEnrichment.brain_push ?? null,
      brain_chunks_old_version_dropped: brainEnrichment.brain_chunks_old_version_dropped ?? null,
      brain_manual_vigente_id: brainEnrichment.brain_manual_vigente_id ?? null,
      brain_chunks_untrusted_dropped: brainEnrichment.brain_chunks_untrusted_dropped ?? null,
      brain_trust_lookup_error: brainEnrichment.brain_trust_lookup_error ?? null,
      // El cable para mirar (CC#1 · 2026-09-25) · cuántas imágenes llevó el pedido y por qué camino · 0/null si ninguna.
      images_count: input.images?.length ?? 0,
      images_mode: input.images && input.images.length > 0 ? (input.imagesMode === 'base64' ? 'base64' : 'url') : null,
      // ADR-020 M1 · claim→chunk substrate + honest grounding marker (prose_only
      // until real claim→chunk matching exists · a fidelity score over prose is
      // NOT groundedness · same false-green as dry_run≠real).
      evidence_refs: brainEnrichment.brain_evidence_refs,
      grounding: brainEnrichment.brain_grounding,
      ...(brainEnrichment.brain_error ? { brain_error: brainEnrichment.brain_error } : {}),
      // Sprint 8 cache observability · SDK auto-caches with 1h TTL default
      // (per upstream issue #188). Zeros are normal for first-time calls
      // OR when prefix is under the model's 1024-token cache threshold.
      cache_creation_input_tokens: cacheMetrics.cache_creation_input_tokens,
      cache_read_input_tokens: cacheMetrics.cache_read_input_tokens,
      cache_creation_5m_tokens: cacheMetrics.cache_creation_5m_tokens,
      cache_creation_1h_tokens: cacheMetrics.cache_creation_1h_tokens,
    },
    status: fallo ? 'error' : 'success',
    ...(fallo ? { error_message: fallo } : {}),
    duration_ms: durationMs,
    cost_usd: costUsd,
  }
  // Unawaited · caller stays fire-and-forget · helper logs all attempt failures.
  // Sprint 8 follow-up · CC#3 audit · field rename `cost` → `cost_usd` matches
  // canonical agents_log schema · INSERT failed with PGRST204 silently for
  // every SDK run since deploy · B2 fix surfaced via console.error post-merge.
  void insertWithRetry(supabase, row, canonicalSlug)

  // Sprint 8D cuenta #1 closure · dual-write to canonical agent_invocations
  // table so canon enforcement audit query (`workflow_id IS NULL`) and Mission
  // Control dashboards see Railway-direct n8n invocations. Without this, n8n
  // direct path (Sprint 8D Fase 1 bypass) produces success+cost in n8n output
  // but ZERO rows in agent_invocations · audit trail BROKEN. The Vercel proxy
  // route `/api/agents/run` writes here for the CLI path; this matches that
  // shape so dashboards consuming agent_invocations are caller-agnostic.
  const endedAtMs = startedAtMs + durationMs
  const sessionIdForInsert = drain.sessionId ?? `runner-${startedAtMs}-${Math.random().toString(36).slice(2, 8)}`
  const invocationId = args.invocationId
  const invocationRow: Record<string, unknown> = {
    id: invocationId,
    ...(input.trabajo?.columnas ?? {}),
    session_id: sessionIdForInsert,
    agent_id: canonicalSlug,
    agent_name: canonicalSlug,
    command: null,
    task_id: input.pipelineId ?? null,
    workflow_id: input.workflowId ?? null,
    workflow_execution_id: input.workflowExecutionId ?? null,
    client_id: input.clientId ?? null,
    journey_id: null,
    model: modelId,
    started_at: new Date(startedAtMs).toISOString(),
    ended_at: new Date(endedAtMs).toISOString(),
    // duration_ms is a GENERATED column in agent_invocations · computed as
    // (ended_at - started_at). Explicit values trigger PostgREST 428C9
    // "cannot insert a non-DEFAULT value into a generated column". Vercel
    // proxy /api/agents/run also omits it (Sprint #4 Fase A migration ·
    // mission-control/supabase/migrations/2026051401_create_agent_invocations.sql).
    cost_usd: costUsd,
    tokens_input: drain.inputTokens,
    tokens_output: drain.outputTokens,
    tokens_cache_read: cacheMetrics.cache_read_input_tokens,
    tokens_cache_creation: cacheMetrics.cache_creation_input_tokens,
    num_turns: 1,
    status: fallo ? 'failed' : 'completed',
    exit_code: fallo ? 1 : 0,
    error_message: fallo,
    system_prompt: null,
    // Sprint 8D transparency enhancement · canonical forensics deep self-contained
    // truncated 2000 chars + ellipsis · full payloads viven en Anthropic console retention
    input_summary: input.task.length > 2000 ? input.task.slice(0, 2000) + '…' : input.task,
    // el resumen es el CIERRE (texto final), no la narración del principio · sin cierre (último paso = herramienta) queda el texto entero como siempre
    output_summary: ((t) => (t.length > 2000 ? t.slice(0, 2000) + '…' : t))((drain.textoFinal ?? '').trim() !== '' ? (drain.textoFinal as string) : drain.responseText),
    metadata: {
      source: 'agent-runner-railway',
      caller: 'agent-runner',
      ...(input.trabajo ? metadataDelTrabajo(input.trabajo) : {}),
      // F1.2 (CC#4 2026-07-04) · CONDICIÓN DE HONESTIDAD del consejero (mismo principio que
      // #266) · el modelo REAL que corrió · el slug del agente puede ser engañoso · p.ej.
      // `gpt-5.5-advisor` corre en Sonnet 4.6 porque el runner NO rutea gpt-5.5 (MODEL_MAP
      // solo tiene modelos Claude · fallback). La traza debe decir el modelo EFECTIVO, no el
      // nominal que sugiere el slug.
      effective_model: modelId,
      // 16-dic · el aviso del mapa de modelos: solo está la llave cuando la fila traía un nombre desconocido
      ...(args.modeloDesconocido ? { modelo_desconocido: args.modeloDesconocido } : {}),
      nominal_agent: canonicalSlug,
      // RAZONAMIENTO limitado (opt-in) · null = razonamiento completo (como siempre) · queda en el libro para comparar corridas
      thinking_mode: input.thinkingMode ?? null,
      // MODELO por corrida (opt-in · relevo 25) · solo está la llave cuando el pedido lo trajo (el libro de siempre no cambia)
      ...(input.modelOverride ? { model_override: input.modelOverride } : {}),
      // cómo se llegó al costo (tokens · total del SDK · TOPE como cota pesimista) y las búsquedas web cobradas aparte · el libro nunca queda mudo sobre su propia base
      ...(args.libroDeCostos ? { cost_basis: args.libroDeCostos.base, cost_is_upper_bound: args.libroDeCostos.cota, web_search_requests: args.libroDeCostos.busquedasWeb } : {}),
      // SALIDA ESTRUCTURADA (opt-in) · el sello del esquema que se usó queda en el libro para auditar · solo está la llave cuando el pedido lo trajo
      ...(input.outputSchema ? { output_schema_hash: hashDeEsquema(input.outputSchema), structured_output_received: drain.structuredOutput !== undefined && drain.structuredOutput !== null } : {}),
      // el tope de gasto saltó AL CERRAR y la respuesta final está completa: se guardó (no se descartó) · solo está la llave cuando pasó
      ...(args.cerradaPorTope ? { cerrada_por_tope: true, cerrada_por_tope_detalle: mensajeDeCierreConTope(args.cerradaPorTope.tope, args.cerradaPorTope.costoUsd) } : {}),
      // límites de «mirar afuera» de la corrida (opt-in) · quedan en el libro para auditar · null = sin límites (como siempre)
      mirar_afuera_limites: input.mirarAfueraLimites ?? null,
      task_text: input.task.substring(0, 200),
      step_name: input.stepName ?? null,
      pipeline_id: input.pipelineId ?? null,
      resumed: !!input.resumeSessionId,
      skills_loaded: skills.map(s => s.name).slice(0, 20),
      response_length: drain.responseText.length,
      brain_hit: brainEnrichment.brain_hit,
      brain_chunks_count: brainEnrichment.brain_chunks_count,
      brain_query_ms: brainEnrichment.brain_query_ms,
      brain_cost_usd: brainEnrichment.brain_cost_usd,
      // E114/E116 · lo que el cerebro declara llega también a la tabla de invocaciones (antes se quedaba en el log).
      brain_query_chars: brainEnrichment.brain_query_chars ?? null,
      brain_query_truncated: brainEnrichment.brain_query_truncated ?? null,
      brain_push: brainEnrichment.brain_push ?? null,
      brain_chunks_old_version_dropped: brainEnrichment.brain_chunks_old_version_dropped ?? null,
      brain_manual_vigente_id: brainEnrichment.brain_manual_vigente_id ?? null,
      brain_chunks_untrusted_dropped: brainEnrichment.brain_chunks_untrusted_dropped ?? null,
      brain_trust_lookup_error: brainEnrichment.brain_trust_lookup_error ?? null,
      // El cable para mirar (CC#1 · 2026-09-25) · cuántas imágenes llevó el pedido y por qué camino · 0/null si ninguna.
      images_count: input.images?.length ?? 0,
      images_mode: input.images && input.images.length > 0 ? (input.imagesMode === 'base64' ? 'base64' : 'url') : null,
      // ADR-020 M1 · claim→chunk substrate + honest grounding marker (prose_only
      // until real claim→chunk matching exists · a fidelity score over prose is
      // NOT groundedness · same false-green as dry_run≠real).
      evidence_refs: brainEnrichment.brain_evidence_refs,
      grounding: brainEnrichment.brain_grounding,
      ...(brainEnrichment.brain_error ? { brain_error: brainEnrichment.brain_error } : {}),
      cache_creation_5m_tokens: cacheMetrics.cache_creation_5m_tokens,
      cache_creation_1h_tokens: cacheMetrics.cache_creation_1h_tokens,
      // Sprint 9 entry canon · dry-run audit trail · invocations where this
      // flag is true returned canonical fake responses · NO Anthropic call ·
      // forensics + post-deploy compliance queries should filter on this.
      dry_run: input.dryRun === true,
      // LOGGING DURABLE (CC#4 2026-07-01) · outcome del forced-emit del judge ·
      // solo presente en invocaciones-judge · revela gate_fired / outcome / scores / error.
      ...(fidelityForcedEmit ? { fidelity_forced_emit: fidelityForcedEmit } : {}),
      // RED DE RESCATE (CC#1 2026-08-10 · exec 87625) · la sección estructurada,
      // DURABLE. Sin esto la fila prueba que la lente corrió y cuánto costó, pero
      // NO qué produjo: `output_summary` sólo guarda la narración (409 ch en 87625).
      //
      // POR QUÉ · cuando la respuesta HTTP de la lente muere (500 de plataforma a
      // los 59,6 s) el agente YA terminó y YA se cobró ($0,7581), pero el
      // consolidador se queda sin sección → `positioning` e `icp_summary` salen
      // VACÍOS → se anula el eje del gate y la corrida sigue gastando sobre nada.
      // Persistiéndola acá, el grafo puede RECUPERARLA de la base — el mismo
      // patrón que ya usa el poll del descubrimiento: la base como señal durable,
      // no la respuesta HTTP. Coste extra $0 · no se repite el trabajo.
      ...(drain.brandSectionToolCall
        ? { brand_section: drain.brandSectionToolCall.input }
        : {}),
    },
  }
  // los textos van después del libro: su fila apunta a la del libro, y un fallo aquí no toca el costo
  void insertAgentInvocationWithRetry(supabase, invocationRow, canonicalSlug).then(() =>
    guardarTextosDeInvocacion(supabase, invocationId, { entrada: input.task, salida: (drain.textoFinal ?? '').trim() !== '' ? (drain.textoFinal as string) : drain.responseText }),
  )
}

// ---------- Public entry point ----------

export async function runAgentViaSDK(input: AgentRunInput): Promise<AgentRunResult> {
  const startedAt = Date.now()
  const supabase = getSupabaseAdmin()

  // 0. Resolve slug → canonical + registry row.
  const { canonicalSlug, registryRow } = await resolveCanonicalSlug(supabase, input.agentName)

  // 0b. Sprint 8D tail · workflow checkpoint/resume canon (idempotency
  //     guardrail #3). Skip SDK call entirely when a `completed` checkpoint
  //     exists for (workflow_id, client_id, agent_slug) and forceRestart is
  //     not true. Re-hydrates the cached AgentRunResult from output_ref.
  //     Skipped silently when workflow_id OR client_id missing (cannot
  //     uniquely identify the step). Graceful · helper NEVER throws.
  let checkpointDecision: ShouldSkipResult | null = null
  if (input.workflowId && input.clientId) {
    checkpointDecision = await shouldSkipStep(
      supabase,
      {
        workflowId: input.workflowId,
        clientId: input.clientId,
        // FIX 2026-06-30 (Bug · checkpoint collision) · usar el step_name EXPLÍCITO
        // cuando viene · sino el slug. Sin esto, un mismo agente invocado con DOS
        // roles en una ejecución (ej. editor-en-jefe como LENTE y como JUDGE) colisiona
        // en (workflow_id, client_id, slug) → el 2º rehidrata el output del 1º. El judge
        // rehidrataba el brand_section de la lente → scores 0 + forced-emit nunca corría.
        stepName: input.stepName || canonicalSlug,
      },
      { forceRestart: input.forceRestart === true },
    )
    if (checkpointDecision.skip && checkpointDecision.checkpoint?.output_ref) {
      const cached = checkpointDecision.checkpoint.output_ref as Record<string, unknown>
      // Discovery Fix · a Discovery-agent checkpoint that did NOT capture an
      // emission (no `discoveryToolCall`) rehydrates to source:none → degraded
      // discovery (0 competitors · stale-cache root cause · exec 40004). Run
      // fresh instead so the agent + forced-emit can attempt. Non-discovery
      // agents + valid emit-caches still skip normally.
      if (isDiscoveryCheckpointUsable(canonicalSlug, cached)) {
        console.log(
          `[workflow-checkpoint] SKIP ${canonicalSlug} · client=${input.clientId} · workflow=${input.workflowId} · cached from ${checkpointDecision.checkpoint.updated_at}`,
        )
        return rehydrateFromCheckpoint(cached, startedAt)
      }
      console.warn(
        `[workflow-checkpoint] DISCOVERY checkpoint has NO emission · running fresh · ${canonicalSlug} · client=${input.clientId} · workflow=${input.workflowId}`,
      )
    }
    // Best-effort · mark step in_progress (advisory · concurrent racers may
    // both proceed but unique constraint ensures only 1 row · downstream
    // saveCheckpoint at end will overwrite with terminal status).
    //
    // Sprint 9 entry canon guard · skip in_progress save when dry-run is
    // active · prevent checkpoint cache pollution with fake responses.
    if (!checkpointDecision.skip && input.dryRun !== true) {
      void saveCheckpoint(supabase, {
        workflowId: input.workflowId,
        workflowExecutionId: input.workflowExecutionId ?? null,
        clientId: input.clientId,
        stepName: input.stepName || canonicalSlug, // misma clave que el skip (Bug checkpoint collision)
        status: 'in_progress',
      })
    }
  }

  // 1. Load agent config (legacy table preferred, registry fallback).
  const agentCfg = await loadAgentConfig(supabase, canonicalSlug, registryRow)
  if (!agentCfg) {
    const hint = registryRow
      ? `registry row exists but identity_md is empty — run scripts/sync-registry-identities.ts`
      : `slug not found in registry`
    return fail(`Agent "${input.agentName}" (resolved to "${canonicalSlug}") not loadable: ${hint}`, startedAt)
  }
  if (!agentCfg.identity_content || agentCfg.identity_content.startsWith('Loaded from filesystem')) {
    return fail(`Agent "${canonicalSlug}" has no identity_content loaded`, startedAt)
  }

  // 2. Load skills + assemble system prompt.
  const skills = await loadSkills(supabase, agentCfg.id)
  let systemPrompt = _buildSystemPrompt(agentCfg.identity_content, skills, input)

  // 2b · Sprint 7.5 A6 · push-enrichment Client Brain RAG.
  // Inject top_k canonical chunks for this client's brain into the system
  // prompt. Graceful · NEVER throws · falls back to identity-only prompt
  // when clientId missing OR OpenAI/RPC fails OR brain empty for client.
  const { enrichSystemPromptWithClientBrain } = await import('./brain-enrichment')
  const { empujeApagadoPorElPedido, enriquecimientoApagadoPorElPedido } = await import('./empuje-del-pedido')
  // encargo 9 · la mesa con índice apaga el empuje (`extra.sin_empuje: true`); queda anotado en la llamada
  // encargo 13 (21-nov · firma D1): al JUEZ de fidelidad (`extra.fidelity_judge`) el cerebro le entrega SOLO fuente
  // cruda propia o humana con su procedencia — nunca síntesis ni el manual que juzga. A los demás, el empuje de siempre.
  const enrichment = empujeApagadoPorElPedido(input.extra) ? enriquecimientoApagadoPorElPedido() : esPedidoDelJuezDeFidelidad(input.extra) ? await fuenteCrudaParaElJuez({
    supabase,
    clientId: input.clientId,
    taskDescription: input.task ?? '',
    agentSlug: canonicalSlug,
    topK: 5,
  }) : await enrichSystemPromptWithClientBrain({
    supabase,
    clientId: input.clientId,
    taskDescription: input.task ?? '',
    agentSlug: canonicalSlug,
    topK: 5,
  })
  if (enrichment.brain_hit) {
    systemPrompt = `${systemPrompt}\n\n${enrichment.enrichment}`
    console.log(
      `[brain-enrich] ${canonicalSlug} · ${enrichment.brain_chunks_count} chunks injected · ${enrichment.brain_query_ms}ms · client=${input.clientId} · $${enrichment.cost_usd.toFixed(6)} · query=${enrichment.brain_query_chars ?? '?'} chars${enrichment.brain_query_truncated ? ' (cabeza · recortada · E114)' : ''}`,
    )
  } else if (enrichment.brain_push === 'apagado_por_el_pedido') {
    console.log(`[brain-enrich] ${canonicalSlug} · empuje apagado por el pedido (extra.sin_empuje) · client=${input.clientId}`)
  } else if (input.clientId) {
    // Soft-fail: client_id provided but brain returned nothing · log for audit.
    console.warn(
      `[brain-enrich] ${canonicalSlug} · NO chunks · client=${input.clientId} · reason=${enrichment.error ?? 'unknown'}`,
    )
  }

  // ─── encargo 15 · ADENDA 1 (firma de Emilio 21-nov: «no se puede crear nada sin el portero del cerebro») ───
  // La consulta al cerebro FALLÓ (llave, saldo, red, status ≠ 200, base; NO 0 resultados): el agente no crea.
  // El paso se detiene AQUÍ, antes de llamar al modelo (US$ 0), con el motivo real en el rastro, y suena
  // `#alertas` UNA vez por incidente (puerta interna; el aviso nunca tumba nada). Se retoma reintentando el
  // mismo paso: lo ya hecho vuelve de lo ya guardado. El seco (dryRun) no se detiene: no crea nada.
  const espera = esperaDelCerebro(enrichment, input.dryRun === true)
  if (espera) {
    console.error(`[brain-enrich] ${canonicalSlug} · ESPERANDO AL CEREBRO · el paso se detiene · ${espera.motivo} · client=${input.clientId}`)
    const aviso = await avisarEsperaAlCerebro({ agente: canonicalSlug, cliente: input.clientId, motivo: espera.motivo })
    console.error(`[brain-enrich] alarma #alertas ${aviso.entregada ? 'entregada' : 'NO entregada'} · ${aviso.detalle}`)
    const detenido = fail(espera.error, startedAt)
    detenido.brainEnrichment = {
      brain_hit: false,
      brain_chunks_count: 0,
      brain_query_ms: enrichment.brain_query_ms,
      brain_cost_usd: enrichment.cost_usd,
      ...(enrichment.error ? { brain_error: enrichment.error } : {}),
      brain_fallo: true,
      ...(enrichment.brain_error_detalle ? { brain_error_detalle: enrichment.brain_error_detalle } : {}),
      alarma_entregada: aviso.entregada,
    }
    return detenido
  }

  // 3. Build SDK options.
  const deLaFila = modeloDeLaFila(agentCfg.model)
  // 16-dic · DECISION de Emilio: un nombre de modelo que el corredor no conoce se AVISA (registro de errores + libro), no se reemplaza en silencio
  const modeloDesconocido = !input.modelOverride && !deLaFila.conocido ? String(agentCfg.model) : null
  if (modeloDesconocido) console.error(`[modelo] ${canonicalSlug} · la fila dice «${modeloDesconocido}», que el corredor no conoce · corre en ${deLaFila.id}`)
  const modelId = input.modelOverride ?? deLaFila.id
  const options = buildSdkOptions(modelId, systemPrompt, input)

  // 4. Execute SDK query + drain stream · Sprint 8D Fase 1 wrap with retry
  //    for Anthropic capacity transients ("service was not able to process",
  //    "overloaded", 5xx, ECONNRESET, etc). Non-transient errors pass through
  //    immediately. See sdk-call-retry.ts for the full transient pattern list.
  //
  //    Sprint 9 entry canon · dry-run mode short-circuit · when input.dryRun
  //    is true · skip SDK + retry wrapper entirely · return canonical fake
  //    StreamDrainResult · cost computation downstream produces 0 USD given
  //    zero token inputs. See dry-run-mode.ts for activation patterns +
  //    canon guards.
  let drain: StreamDrainResult
  // ¿el SDK cortó por el tope de la corrida? (sólo puede ser true si el pedido trajo `maxBudgetUsd`)
  let cortePorTope = false
  let cierreCortado = false
  let falloDelSdk: string | null = null
  // El cable para mirar · lo que de verdad se entregó al modelo (para el registro) · [] si no hubo imágenes.
  let imagenesEntregadas: ImagenEntregada[] = []
  // LOGGING DURABLE (CC#4 2026-07-01) · outcome del forced-emit del judge de fidelidad ·
  // se persiste en agent_invocations.metadata.fidelity_forced_emit (función-scope para
  // que logExecution lo lea). undefined = no fue una invocación-judge.
  let fidelityForcedEmitDebug: Record<string, unknown> | undefined
  if (input.dryRun === true) {
    drain = buildDryRunFakeResponse(canonicalSlug, input.task ?? '')
    console.log(
      `[dry-run] ${canonicalSlug} · canonical fake response · zero LLM cost · skip checkpoint save`,
    )
  } else {
    // EL CABLE PARA MIRAR (CC#1 · 2026-09-25) · si el pedido trae `images`, se arman los bloques UNA
    // vez (en modo base64 eso descarga) y el generador del mensaje se crea POR INTENTO, porque el
    // reintento del SDK vuelve a consumir el pedido. Sin `images`: la cadena de siempre, byte a byte.
    let bloquesDeImagen: BloqueDeContenido[] | null = null
    if (input.images && input.images.length > 0) {
      const modo: ModoImagenes = input.imagesMode === 'base64' ? 'base64' : 'url'
      try {
        const armado = await armarBloquesDeImagen(input.images, modo)
        bloquesDeImagen = armado.bloques
        imagenesEntregadas = armado.entregadas
        console.log(
          `[imagenes] ${canonicalSlug} · ${armado.entregadas.length} imagen(es) en el pedido · modo ${modo}` +
            (modo === 'base64' ? ` · ${armado.entregadas.reduce((s, e) => s + (e.bytes ?? 0), 0)} bytes` : ''),
        )
      } catch (err) {
        return fail(`imagenes: ${err instanceof Error ? err.message : String(err)}`, startedAt)
      }
    }
    try {
      const wrapped = await callSdkWithRetry(
        async () => {
          const prompt: string | AsyncIterable<MensajeDeUsuarioSDK> = bloquesDeImagen
            ? armarPromptConImagenes(input.task, bloquesDeImagen)
            : input.task
          const stream = (query as unknown as QueryFn)({ prompt, options })
          return await drainStream(stream, { toleraSalidaTrasCorte: typeof input.maxBudgetUsd === 'number' && input.maxBudgetUsd > 0 })
        },
        { canonicalSlug },
      )
      drain = wrapped.result
      cortePorTope = cortadoPorTope(input.maxBudgetUsd, drain.resultSubtype)
      cierreCortado = cerradaPorTope(input.maxBudgetUsd, drain.resultSubtype, drain.cierreConTexto, drain.textoFinal)
      // con esquema pedido, un cierre cortado por tope solo vale si el OBJETO llegó: el texto libre no se da por respuesta
      if (cierreCortado && input.outputSchema && (drain.structuredOutput === undefined || drain.structuredOutput === null)) cierreCortado = false
      falloDelSdk = falloDelResultado(input.maxBudgetUsd, drain.resultSubtype, drain.resultIsError, drain.resultMessage)
      if (wrapped.retry.retried) {
        console.log(
          `[sdk-call-retry] OK ${canonicalSlug} · succeeded on attempt ${wrapped.retry.attempts}/3 after ${wrapped.retry.transientErrors.length} transient(s)`,
        )
      }
    } catch (err) {
      return fail(err instanceof Error ? err.message : 'SDK error', startedAt)
    }

    // 4b. Forced-emit fallback · Discovery agents MUST emit emit_discovery_output ·
    //     if the agent closed the stream having done research but never called the
    //     tool (discoveryToolCall === null · root cause of narration-without-emit),
    //     re-prompt the SAME session (resume · preserves the gathered research
    //     context) with a hard directive to emit. The Agent SDK has NO tool_choice
    //     forcing (sdk.d.ts exposes maxTurns/canUseTool/interrupt · no tool_choice) ·
    //     and a fresh Messages-API tool_choice call would LOSE the session context ·
    //     so session-resume + directive is the canonical + context-preserving way to
    //     drive the missed emission. Scoped · only when the discovery-output MCP was
    //     mounted for this run (i.e. the agent COULD have emitted) · cero overhead
    //     when the agent already emitted.
    if (shouldForceDiscoveryEmit(options.mcpServers as Record<string, unknown> | undefined, drain)) {
      console.warn(
        `[forced-emit] ${canonicalSlug} closed stream WITHOUT emit_discovery_output · re-prompting session ${drain.sessionId} to force emission`,
      )
      try {
        const forcedOptions: Options = { ...options, resume: drain.sessionId }
        const forcedPrompt =
          'STOP. You completed your research but did NOT call the emit_discovery_output tool. ' +
          'Call emit_discovery_output NOW with the structured findings (own_handles + competitors[] + ' +
          'icp + competitive_landscape_summary) from the research you just did. The tool call is the ' +
          'ONLY acceptable output · do NOT reply with prose. Skipping it = empty Client Brain = failed onboarding.'
        const forced = await callSdkWithRetry(
          async () => {
            const stream = (query as unknown as QueryFn)({ prompt: forcedPrompt, options: forcedOptions })
            return await drainStream(stream)
          },
          { canonicalSlug },
        )
        if (forced.result.discoveryToolCall) {
          // Recovered · graft the forced emission onto the original drain · sum
          // token usage so cost + audit reflect both turns · keep original prose.
          drain = {
            ...drain,
            discoveryToolCall: forced.result.discoveryToolCall,
            inputTokens: drain.inputTokens + forced.result.inputTokens,
            outputTokens: drain.outputTokens + forced.result.outputTokens,
            cacheCreationInputTokens:
              drain.cacheCreationInputTokens + forced.result.cacheCreationInputTokens,
            cacheReadInputTokens: drain.cacheReadInputTokens + forced.result.cacheReadInputTokens,
            cacheCreation5mTokens:
              drain.cacheCreation5mTokens + forced.result.cacheCreation5mTokens,
            cacheCreation1hTokens:
              drain.cacheCreation1hTokens + forced.result.cacheCreation1hTokens,
            webSearchRequests: (drain.webSearchRequests ?? 0) + (forced.result.webSearchRequests ?? 0),
            sdkTotalCostUsd: drain.sdkTotalCostUsd != null || forced.result.sdkTotalCostUsd != null ? (drain.sdkTotalCostUsd ?? 0) + (forced.result.sdkTotalCostUsd ?? 0) : null,
          }
          console.log(
            `[forced-emit] ${canonicalSlug} · emission RECOVERED on forced turn · emission_count=${drain.discoveryToolCall?.emission_count}`,
          )
        } else {
          // Fix C (2026-06-28) · the Agent SDK resume+directive turn STILL did
          // not emit (the SDK has no tool_choice forcing). Escalate to a direct
          // Messages API call with tool_choice:{type:'tool'} · the model is
          // COMPELLED to return the tool call · it cannot narrate. Re-inject the
          // research the agent already did so the emission is grounded.
          console.warn(
            `[forced-emit] ${canonicalSlug} · still NO emission after forced turn · escalating to Messages-API tool_choice`,
          )
          try {
            // Lazy import · keeps `@anthropic-ai/sdk` out of the eager module
            // graph (it lives in the agent-runner pnpm tree · not resolvable by
            // the root vitest config that loads agent-sdk-runner). Only loaded
            // on the forced-emit path · at runtime the dep is present.
            const { forceEmitViaMessagesApi } = await import('./forced-emit-messages')
            const forcedInput = await forceEmitViaMessagesApi({
              model: modelId,
              systemPrompt,
              task: input.task,
              researchText: drain.responseText,
              clientId: input.clientId ?? null,
            })
            if (forcedInput) {
              drain = {
                ...drain,
                discoveryToolCall: { input: forcedInput.input, emission_count: forcedInput.emission_count },
                inputTokens: drain.inputTokens + forcedInput.inputTokens,
                outputTokens: drain.outputTokens + forcedInput.outputTokens,
              }
              console.log(
                `[forced-emit] ${canonicalSlug} · emission RECOVERED via Messages-API tool_choice`,
              )
            } else {
              console.warn(
                `[forced-emit] ${canonicalSlug} · Messages-API tool_choice returned no tool_use block`,
              )
            }
          } catch (me) {
            console.warn(
              `[forced-emit] ${canonicalSlug} · Messages-API forced-emit errored: ${me instanceof Error ? me.message : 'unknown'}`,
            )
          }
        }
      } catch (e) {
        // Never let the fallback fail the run · the original drain stands.
        console.warn(
          `[forced-emit] ${canonicalSlug} · forced turn errored: ${e instanceof Error ? e.message : 'unknown'}`,
        )
      }
    }

    // Brand Book · Bug 2 (CC#4 2026-06-30) · forced-emit del judge de fidelidad.
    // El judge (editor-en-jefe) narraba en vez de llamar emit_fidelity_scores →
    // scores 0 → loop. Gateado por extra.fidelity_judge (solo la invocación-judge ·
    // NO las lentes) + brand-section montado + sin emisión. Messages-API tool_choice
    // COMPELE el tool call (mismo patrón discovery · va directo · sin resume previo).
    // Diagnóstico (CC#4 2026-06-30) · loguear el estado del gate del judge para
    // forensics sin smoke · revela si extra llega, si brand-section está montado,
    // y si el agente ya emitió scores.
    const extraObj =
      input.extra && typeof input.extra === 'object' && !Array.isArray(input.extra)
        ? (input.extra as Record<string, unknown>)
        : {}
    const brandSectionMounted = !!(options.mcpServers as Record<string, unknown> | undefined)?.[
      'brand-section'
    ]
    if (extraObj.fidelity_judge === true) {
      // LOGGING DURABLE (CC#4 2026-07-01) · el console.log rota muy rápido en Railway ·
      // este objeto se persiste en agent_invocations.metadata.fidelity_forced_emit (vía
      // logExecution) · forensics definitivas de por qué el judge retorna 0.
      fidelityForcedEmitDebug = {
        fidelity_judge: true,
        brand_section_mounted: brandSectionMounted,
        agent_emitted_on_own: drain.fidelityScoresToolCall !== null,
        gate_fired: false,
        outcome: 'not_attempted',
        model: modelId,
      }
      console.log(
        `[fidelity-judge-gate] ${canonicalSlug} · brand_section_mounted=${brandSectionMounted} · ` +
          `already_emitted=${drain.fidelityScoresToolCall !== null} · step=${input.stepName || canonicalSlug}`,
      )
    }
    if (
      shouldForceFidelityEmit(
        options.mcpServers as Record<string, unknown> | undefined,
        input.extra,
        drain,
      )
    ) {
      if (fidelityForcedEmitDebug) fidelityForcedEmitDebug.gate_fired = true
      console.warn(
        `[forced-emit] ${canonicalSlug} (judge) cerró SIN emit_fidelity_scores · forzando vía Messages-API tool_choice`,
      )
      try {
        const { forceFidelityEmitViaMessagesApi } = await import('./forced-emit-messages')
        const forced = await forceFidelityEmitViaMessagesApi({
          model: modelId,
          systemPrompt,
          task: input.task,
          researchText: drain.responseText,
        })
        if (forced) {
          drain = {
            ...drain,
            fidelityScoresToolCall: { input: forced.input, emission_count: forced.emission_count },
            inputTokens: drain.inputTokens + forced.inputTokens,
            outputTokens: drain.outputTokens + forced.outputTokens,
          }
          if (fidelityForcedEmitDebug) {
            fidelityForcedEmitDebug.outcome = 'recovered'
            fidelityForcedEmitDebug.scores = (forced.input as { scores?: unknown }).scores ?? forced.input
          }
          console.log(
            `[forced-emit] ${canonicalSlug} (judge) · scores RECUPERADOS vía Messages-API · ` +
              JSON.stringify((forced.input as { scores?: unknown }).scores ?? forced.input),
          )
        } else {
          if (fidelityForcedEmitDebug) fidelityForcedEmitDebug.outcome = 'no_tool_use'
          console.warn(`[forced-emit] ${canonicalSlug} (judge) · Messages-API no devolvió tool_use`)
        }
      } catch (fe) {
        const msg = fe instanceof Error ? fe.message : 'unknown'
        if (fidelityForcedEmitDebug) {
          fidelityForcedEmitDebug.outcome = 'error'
          fidelityForcedEmitDebug.error = msg
        }
        console.warn(`[forced-emit] ${canonicalSlug} (judge) · forced fidelity errored: ${msg}`)
      }
    }

    // Brand Book · forced-emit de la SECCIÓN (CC#1 2026-08-10 · tiro Peniche 88922).
    // La re-síntesis narró en vez de llamar el tool → borrador sin cambio → ciclo estéril
    // → el manual NO se escribió. Misma red que ya tenían descubrimiento y fidelidad.
    // El resultado se injerta en `drain`, así que TODO lo de aguas abajo (la captura que
    // viaja a `body.brand_section`, la persistencia en metadata para el rescate, el
    // consolidador) lo ve como si el agente lo hubiera emitido solo.
    if (
      shouldForceBrandSectionEmit(
        options.mcpServers as Record<string, unknown> | undefined,
        input.extra,
        drain,
        input.task,
      )
    ) {
      console.warn(
        `[forced-emit] ${canonicalSlug} cerró SIN emit_brand_section · forzando vía Messages-API tool_choice · step=${input.stepName || canonicalSlug}`,
      )
      try {
        const { forceBrandSectionEmitViaMessagesApi, normalizarGateadosForzados } = await import(
          './forced-emit-messages'
        )
        const lente =
          (input.extra && typeof input.extra === 'object' && !Array.isArray(input.extra)
            ? ((input.extra as Record<string, unknown>).lens as string | undefined)
            : undefined) ?? null
        const forced = await forceBrandSectionEmitViaMessagesApi({
          model: modelId,
          systemPrompt,
          task: input.task,
          researchText: drain.responseText,
          lens: lente,
        })
        if (forced) {
          // El camino forzado NO pasa por zod (Messages-API, no MCP) · sin esto, un gateado
          // en forma-objeto entraría verbatim y metería un objeto en el eje del gate.
          const norm = normalizarGateadosForzados(forced.input)
          if (norm.desenvueltos.length || norm.descartados.length) {
            console.warn(
              `[forced-emit] ${canonicalSlug} · normalización de gateados · ` +
                `desenvueltos=[${norm.desenvueltos.join(',')}] descartados=[${norm.descartados.join(',')}]`,
            )
          }
          drain = {
            ...drain,
            brandSectionToolCall: { input: norm.input, emission_count: forced.emission_count },
            inputTokens: drain.inputTokens + forced.inputTokens,
            outputTokens: drain.outputTokens + forced.outputTokens,
          }
          console.log(
            `[forced-emit] ${canonicalSlug} · sección RECUPERADA vía Messages-API · campos=` +
              Object.keys(norm.input).filter((k) => k !== 'lens').join(','),
          )
        } else {
          console.warn(`[forced-emit] ${canonicalSlug} · Messages-API no devolvió tool_use`)
        }
      } catch (be) {
        // Que falle la reparación NUNCA debe romper la corrida · el drain original vale.
        console.warn(
          `[forced-emit] ${canonicalSlug} · forced brand section errored: ${be instanceof Error ? be.message : 'unknown'}`,
        )
      }
    }

    // F1.2 (CC#4 2026-07-04) · SCORER SOMBRA · si esta invocación es el segundo scorer de
    // groundedness (extra.fidelity_shadow), computa el acuerdo judge-vs-judge · el delta
    // por campo entre los scores del judge (extra.judge_scores) y los del sombra (los que
    // acaba de emitir este agente) · se registra en agent_invocations.metadata.
    // fidelity_forced_emit.shadow_scoring. NO decide nada · solo se mide.
    if (extraObj.fidelity_shadow === true && fidelityForcedEmitDebug) {
      const shadowScores =
        (drain.fidelityScoresToolCall?.input as { scores?: Record<string, unknown> } | undefined)
          ?.scores || {}
      const judgeScores =
        extraObj.judge_scores &&
        typeof extraObj.judge_scores === 'object' &&
        !Array.isArray(extraObj.judge_scores)
          ? (extraObj.judge_scores as Record<string, unknown>)
          : {}
      const FIELDS = [
        'positioning',
        'icp_summary',
        'voice_description',
        'customer_angle',
        'retention_notes',
      ]
      const deltaPerField: Record<string, number | null> = {}
      const absDeltas: number[] = []
      for (const f of FIELDS) {
        const j = Number(judgeScores[f])
        const s = Number((shadowScores as Record<string, unknown>)[f])
        if (Number.isFinite(j) && Number.isFinite(s)) {
          const d = Math.abs(j - s)
          deltaPerField[f] = d
          absDeltas.push(d)
        } else {
          deltaPerField[f] = null
        }
      }
      const meanAbsDelta =
        absDeltas.length > 0 ? absDeltas.reduce((a, b) => a + b, 0) / absDeltas.length : null
      fidelityForcedEmitDebug.shadow_scoring = {
        shadow_agent: canonicalSlug,
        // honestidad · el modelo REAL del sombra (Sonnet · no gpt-5.5 · el runner no lo rutea)
        effective_model: modelId,
        judge_scores: judgeScores,
        shadow_scores: shadowScores,
        delta_per_field: deltaPerField,
        mean_abs_delta: meanAbsDelta,
        fields_compared: absDeltas.length,
      }
      console.log(
        `[fidelity-shadow] ${canonicalSlug} · mean_abs_delta=${meanAbsDelta} · fields=${absDeltas.length}`,
      )
    }
  }

  const durationMs = Date.now() - startedAt
  const costoCalculado = costFor(
    modelId,
    drain.inputTokens,
    drain.outputTokens,
    drain.cacheReadInputTokens,
    drain.cacheCreation5mTokens,
    drain.cacheCreation1hTokens,
    drain.webSearchRequests ?? 0,
  )
  // 🔴 un corte por tope puede llegar sin `usage` y quedar en US$ 0 aunque costó: se anota lo que el SDK informó y, si no, el TOPE como cota pesimista (declarado)
  const costoDeLaCorrida = costoEfectivoDeCorrida({ calculado: costoCalculado, sdkTotal: drain.sdkTotalCostUsd, corte: cortePorTope || cierreCortado, tope: input.maxBudgetUsd })
  const costUsd = costoDeLaCorrida.costo

  const brainEnrichmentMeta: BrainEnrichmentResultMeta = {
    brain_hit: enrichment.brain_hit,
    brain_chunks_count: enrichment.brain_chunks_count,
    brain_query_ms: enrichment.brain_query_ms,
    brain_cost_usd: enrichment.cost_usd,
    brain_evidence_refs: enrichment.evidence_refs, // ADR-020 M1
    brain_grounding: enrichment.grounding, // ADR-020 M1 · prose_only until claim→chunk real
    ...(enrichment.error ? { brain_error: enrichment.error } : {}),
    ...(enrichment.brain_fallo ? { brain_fallo: true as const } : {}),
    ...(enrichment.brain_error_detalle ? { brain_error_detalle: enrichment.brain_error_detalle } : {}),
    ...(enrichment.brain_push ? { brain_push: enrichment.brain_push } : {}),
    // E114 · la consulta al cerebro se recorta a la cabeza del pedido · se declara.
    ...(typeof enrichment.brain_query_chars === 'number' ? { brain_query_chars: enrichment.brain_query_chars } : {}),
    ...(typeof enrichment.brain_query_truncated === 'boolean' ? { brain_query_truncated: enrichment.brain_query_truncated } : {}),
    // E116 · el filtro por versión vigente del manual se declara.
    ...(typeof enrichment.brain_chunks_old_version_dropped === 'number' ? { brain_chunks_old_version_dropped: enrichment.brain_chunks_old_version_dropped } : {}),
    ...(enrichment.brain_manual_vigente_id !== undefined ? { brain_manual_vigente_id: enrichment.brain_manual_vigente_id } : {}),
    // 02-oct · lo raspado sin sello que NO se inyectó · y si la consulta de confianza falló.
    ...(typeof enrichment.brain_chunks_untrusted_dropped === 'number' ? { brain_chunks_untrusted_dropped: enrichment.brain_chunks_untrusted_dropped } : {}),
    ...(typeof enrichment.brain_chunks_no_crudos_dropped === 'number' ? { brain_chunks_no_crudos_dropped: enrichment.brain_chunks_no_crudos_dropped } : {}),
    ...(enrichment.brain_trust_lookup_error ? { brain_trust_lookup_error: enrichment.brain_trust_lookup_error } : {}),
  }

  const cacheMetricsMeta: CacheMetricsMeta = {
    cache_creation_input_tokens: drain.cacheCreationInputTokens,
    cache_read_input_tokens: drain.cacheReadInputTokens,
    cache_creation_5m_tokens: drain.cacheCreation5mTokens,
    cache_creation_1h_tokens: drain.cacheCreation1hTokens,
  }

  const falloDeEsquema = falloDeSalidaEstructurada(input.outputSchema, drain.resultSubtype, drain.structuredOutput)
  const falloFinal: string | null = cierreCortado ? null : cortePorTope ? mensajeDeCorte(input.maxBudgetUsd as number, costUsd) : falloDelSdk !== null ? mensajeDeFalloDelSdk(falloDelSdk, costUsd) : falloDeEsquema !== null ? mensajeDeFalloDelSdk(falloDeEsquema, costUsd) : null

  // 5. Best-effort log · include brain enrichment + cache markers.
  //    Dual-write · `agents_log` (Railway runner forensics) + `agent_invocations`
  //    (canonical Sprint 8D audit trail · workflow_id column for enforcement
  //    query). See agent-invocations-log.ts for dual-write rationale.
  const invocationId = randomUUID()
  logExecution(supabase, {
    invocationId, canonicalSlug, input, skills, drain, modelId, startedAtMs: startedAt, durationMs, costUsd,
    brainEnrichment: brainEnrichmentMeta,
    cacheMetrics: cacheMetricsMeta,
    fidelityForcedEmit: fidelityForcedEmitDebug,
    fallo: falloFinal,
    cerradaPorTope: cierreCortado ? { tope: input.maxBudgetUsd as number, costoUsd: costUsd } : null,
    libroDeCostos: { base: costoDeLaCorrida.base, cota: costoDeLaCorrida.cota, busquedasWeb: drain.webSearchRequests ?? 0 },
    modeloDesconocido,
  })

  const result: AgentRunResult = {
    invocationId,
    // un corte por presupuesto o un error del resultado es un FALLO declarado, nunca un éxito con texto parcial
    success: falloFinal === null,
    ...(falloFinal !== null ? { error: falloFinal } : {}),
    // tope saltado AL CERRAR con el texto final completo: se entrega ese texto (no el parcial de un corte a medias) y se marca
    response: cierreCortado ? (drain.textoFinal as string) : drain.responseText,
    ...(cierreCortado ? { cerradaPorTope: true } : {}),
    ...(input.outputSchema ? { structuredOutputValid: falloFinal === null && drain.structuredOutput !== undefined && drain.structuredOutput !== null } : {}),
    ...(input.outputSchema && falloFinal === null && drain.structuredOutput !== undefined ? { structuredOutput: drain.structuredOutput } : {}),
    sessionId: drain.sessionId,
    inputTokens: drain.inputTokens,
    outputTokens: drain.outputTokens,
    costUsd,
    durationMs,
    model: modelId,
    brainEnrichment: brainEnrichmentMeta,
    cacheMetrics: cacheMetricsMeta,
    ...(drain.discoveryToolCall
      ? { discoveryToolCall: drain.discoveryToolCall }
      : {}),
    ...(drain.brandSectionToolCall
      ? { brandSectionToolCall: drain.brandSectionToolCall }
      : {}),
    ...(drain.fidelityScoresToolCall
      ? { fidelityScoresToolCall: drain.fidelityScoresToolCall }
      : {}),
  }

  // 5b. Sprint 8D tail · save checkpoint canonical · status='completed' +
  //     embedded output_ref (response + tokens + cost + brain + cache).
  //     Next re-trigger for same (workflow_id, client_id, agent_slug) will
  //     skip the SDK call entirely. Fire-and-forget · NEVER throws.
  //
  //     Sprint 9 entry canon guard · skip save when dry-run is active ·
  //     prevents fake `[DRY_RUN]` response polluting the checkpoint cache.
  //     A subsequent real (non-dry-run) call must re-execute the SDK ·
  //     dry-run is for plumbing validation only · NOT a real cache fill.
  if (input.workflowId && input.clientId && input.dryRun !== true && falloFinal === null) {
    void saveCheckpoint(supabase, {
      workflowId: input.workflowId,
      workflowExecutionId: input.workflowExecutionId ?? null,
      clientId: input.clientId,
      stepName: input.stepName || canonicalSlug, // misma clave que el skip (Bug checkpoint collision)
      status: 'completed',
      outputRef: serializeResultForCheckpoint(result),
      costUsd,
      durationMs,
    })
  }

  return result
}

/**
 * Serialize an AgentRunResult into a compact jsonb-storable shape for
 * `workflow_checkpoints.output_ref`. Caps response text at 100k chars to
 * prevent runaway rows on verbose generations.
 */
function serializeResultForCheckpoint(r: AgentRunResult): Record<string, unknown> {
  const RESPONSE_CAP = 100_000
  const responseClipped = r.response.length > RESPONSE_CAP
    ? r.response.slice(0, RESPONSE_CAP)
    : r.response
  return {
    schema_version: 1,
    ...(r.invocationId ? { invocationId: r.invocationId } : {}),
    response: responseClipped,
    response_truncated: r.response.length > RESPONSE_CAP,
    sessionId: r.sessionId,
    inputTokens: r.inputTokens,
    outputTokens: r.outputTokens,
    costUsd: r.costUsd,
    durationMs: r.durationMs,
    model: r.model,
    brainEnrichment: r.brainEnrichment,
    cacheMetrics: r.cacheMetrics,
    // Discovery Fix · persist the captured emission so a rehydrated Discovery
    // checkpoint preserves source:tool_call (was lost · every rehydration came
    // back source:none regardless of the original emission).
    ...(r.discoveryToolCall ? { discoveryToolCall: r.discoveryToolCall } : {}),
  }
}

/**
 * Re-hydrate an AgentRunResult from a `workflow_checkpoints.output_ref`
 * payload (written by serializeResultForCheckpoint). Returns success result
 * with `durationMs` overridden to reflect the cache-hit duration (near-zero
 * · the caller's started_at vs now). The cached original durationMs is
 * preserved on the result for forensics via the `extra` field.
 */
function rehydrateFromCheckpoint(
  cached: Record<string, unknown>,
  startedAt: number,
): AgentRunResult {
  const cacheHitDurationMs = Date.now() - startedAt
  const cachedDurationMs = typeof cached.durationMs === 'number' ? cached.durationMs : 0
  console.log(
    `[workflow-checkpoint] rehydrated · cache-hit duration ${cacheHitDurationMs}ms · saved original ${cachedDurationMs}ms`,
  )
  return {
    success: true,
    ...(typeof cached.invocationId === 'string' ? { invocationId: cached.invocationId } : {}),
    response: String(cached.response ?? ''),
    sessionId: (cached.sessionId as string | null) ?? null,
    inputTokens: 0, // cache hit · no new tokens
    outputTokens: 0,
    costUsd: 0,     // cache hit · no new cost · savings = cached.costUsd
    durationMs: cacheHitDurationMs,
    model: String(cached.model ?? 'cached'),
    brainEnrichment: (cached.brainEnrichment as BrainEnrichmentResultMeta | undefined) ?? {
      brain_hit: false,
      brain_chunks_count: 0,
      brain_query_ms: 0,
      brain_cost_usd: 0,
    },
    cacheMetrics: (cached.cacheMetrics as CacheMetricsMeta | undefined) ?? {
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      cache_creation_5m_tokens: 0,
      cache_creation_1h_tokens: 0,
    },
    // Discovery Fix · restore the captured emission from the cache so a valid
    // emit-checkpoint rehydrates as source:tool_call downstream.
    ...(cached.discoveryToolCall
      ? { discoveryToolCall: cached.discoveryToolCall as AgentRunResult['discoveryToolCall'] }
      : {}),
  }
}

function fail(message: string, startedAt: number): AgentRunResult {
  return {
    success: false,
    response: '',
    sessionId: null,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    durationMs: Date.now() - startedAt,
    model: 'unknown',
    brainEnrichment: {
      brain_hit: false,
      brain_chunks_count: 0,
      brain_query_ms: 0,
      brain_cost_usd: 0,
    },
    cacheMetrics: {
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      cache_creation_5m_tokens: 0,
      cache_creation_1h_tokens: 0,
    },
    error: message,
  }
}
