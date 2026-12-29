/**
 * Zero Risk · Agent Runner Service · Express entry
 *
 * Lives on Railway. Receives POST /run-sdk requests proxied from Vercel
 * (zero-risk-platform/src/app/api/agents/run-sdk/route.ts) and invokes the
 * Claude Agent SDK, which on Linux x64 has its full native binary chain
 * available (unlike Vercel serverless where NFT prunes the optional dep).
 *
 * Editor middleware (Camino III dual review · whitelist agents) does NOT
 * run here — that stays in the Vercel proxy where the routing/whitelist
 * logic already lives. This service returns the raw AgentRunResult and
 * the proxy layers the editor decision on top.
 */

// Sentry must init before any other module runs · keep this the FIRST import.
import './instrument.js'
import { trabajoDeLaLlamada } from './lib/trabajo-de-la-llamada.js'
import * as Sentry from '@sentry/node'
import express, { type Request, type Response } from 'express'
import { runAgentViaSDK, type AgentRunInput } from './lib/agent-sdk-runner.js'
import { getSupabaseAdmin } from './lib/supabase.js'
import { checkSpendCap } from './lib/spend-gate.js'
import { flushBraintrust } from './lib/braintrust.js'
import { abrirLatido, intervaloDelLatido } from './lib/latido.js'
import { cerrarSinPisar, cierreDelDespacho, correrLatiendo, intervaloDelLatidoALaBase, llaveDelLatido, type BaseDelLatido } from './lib/latido-a-la-base.js'
import { validarImagenes, leerModoImagenes } from './lib/imagenes-en-el-pedido.js'
import { validarDireccionDeVuelta, esperaForzadaMs, emitirEventoPostHog } from './lib/entrega-de-la-vuelta.js'
import { correrYEntregar } from './lib/correr-y-entregar.js'
import { resolverTopeUsd, resolverRazonamiento } from './lib/tope-por-corrida.js'
import { resolverModelo } from './lib/modelo-por-corrida.js'
import { resolverEsquema } from './lib/salida-estructurada.js'
import { limitesDelPedido, ecoDeLimites, CAPACIDADES_DEL_CORREDOR } from './lib/mirar-afuera-pedido.js'
import { anfitrionDelAlmacen, atenderUnir, direccionPermitida, encuadrar, medidas } from './lib/video-unir.js'
import { limpiarVoz } from './lib/video-limpiar-voz.js'

// SDK 0.3.x (relevo 26) · desde la 0.3.142 los servidores MCP se conectan EN SEGUNDO PLANO: la sesión arranca antes de que estén listos y la primera vuelta podría quedarse sin las herramientas del cerebro.
// Con `0` el SDK espera como antes (registro de cambios del SDK, 0.3.142). Solo si nadie lo fijó ya.
if (process.env.MCP_CONNECTION_NONBLOCKING === undefined) process.env.MCP_CONNECTION_NONBLOCKING = '0'

/**
 * Capture an agent error in Sentry with canonical context tags. Sprint
 * Monitoreo §144 · workflow_id + client_id + agent_slug so the dashboard can
 * group/alert per workflow + client + agent. No-op when Sentry has no DSN.
 */
function captureAgentError(error: unknown, input: AgentRunInput): void {
  Sentry.withScope((scope) => {
    scope.setTag('workflow_id', input.workflowId ?? 'none')
    scope.setTag('client_id', input.clientId ?? 'none')
    scope.setTag('agent_slug', input.agentName ?? 'unknown')
    Sentry.captureException(error instanceof Error ? error : new Error(String(error)))
  })
}

const PORT = Number(process.env.PORT) || 8080
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY ?? ''

const startedAt = Date.now()

const app = express()

// Límite del cuerpo: 4 MB. Es el techo real de transporte del corredor (el «1MB is plenty» y el «8KB task» de antes eran viejos).
// 18-nov · G1 «nada se recorta» (CC5): el pedido llega hasta TOPE_REAL_DEL_PEDIDO = 1.500.000 caracteres (`src/lib/limites-de-tamano.ts`);
// aun a 2 bytes por carácter son 3 MB y caben. Una prueba ata los dos números (`run-sdk/__tests__/task-cap.test.ts`).
app.use(express.json({ limit: '4mb' }))

// ── Auth ─────────────────────────────────────────────────────────────────

function isAuthed(req: Request): boolean {
  if (!INTERNAL_API_KEY) {
    // Refuse to run without a configured secret. Logged once per request so
    // the operator sees this in Railway logs and fixes the env var.
    console.error('[agent-runner] INTERNAL_API_KEY not set in service env — denying all requests')
    return false
  }
  // Sprint 8D Fase 1 · accept both x-internal-auth (Vercel proxy header)
  // and x-api-key (n8n direct caller header) so n8n can bypass Vercel for
  // long-running LLM steps that exceed Vercel's 300s function timeout. Both
  // headers carry the same INTERNAL_API_KEY secret · comparison is
  // identical · only the header name differs by caller convention.
  const provided = req.header('x-internal-auth') ?? req.header('x-api-key')
  return typeof provided === 'string' && provided === INTERNAL_API_KEY
}

// ── Routes ───────────────────────────────────────────────────────────────

app.get('/', (_req, res) => {
  res.json({
    service: 'zero-risk-agent-runner',
    version: '0.1.0',
    endpoints: {
      'POST /run-sdk': 'Execute one agent via @anthropic-ai/claude-agent-sdk',
      'GET /health': 'Healthcheck for Railway',
      'POST /video/encuadrar': 'Encuadrar una foto propia a la proporción de la red (ffmpeg)',
      'POST /video/unir': 'Unir los clips de un video plano por plano (ffmpeg)',
    },
  })
})

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
    // lo que este corredor sabe hacer · un flujo lo comprueba ANTES de gastar (PR #418)
    capacidades: CAPACIDADES_DEL_CORREDOR,
  })
})

// ── El unidor de video (11-nov · camino B · OK Lenovo 16:58) ───────────
// POST /video/encuadrar { url, relacion, corto? } → image/jpeg · la foto propia recortada al centro a la proporción de la red
// POST /video/unir { clips: [{ url, segundos }], relacion, corto? } → video/mp4 · los clips en orden, cada uno cortado a su plano, con el sonido fundido entre planos
//   30-nov · M6c · mezcla? { voz: [{ url, en_s }], musica?: { url, volumen_db? }, efectos: [{ url, en_s, volumen_db? }] } · sin ella, lo de siempre
//   29-dic · M6 A · solo_sonido?: true (+ voz_como_llave?) · UN clip = el video terminado: la imagen se copia y solo se ponen los efectos
// Solo bajan de nuestro almacén; uno a la vez; sin base ni gasto.
app.post('/video/encuadrar', async (req: Request, res: Response) => {
  if (!isAuthed(req)) { res.status(401).json({ error: 'unauthorized' }); return }
  const b = (req.body ?? {}) as Record<string, unknown>
  const mal = direccionPermitida(b.url, anfitrionDelAlmacen())
  const med = medidas(typeof b.relacion === 'string' ? b.relacion : '', typeof b.corto === 'number' ? b.corto : 1080)
  if (mal || !med) { res.status(400).json({ error: 'pedido_invalido', errores: [mal, med ? null : '`relacion` es «a:b» y `corto` un entero de 240 a 2160'].filter(Boolean) }); return }
  try {
    const bytes = await encuadrar(String(b.url), med.ancho, med.alto)
    res.status(200).set({ 'Content-Type': 'image/jpeg', 'X-Ancho': String(med.ancho), 'X-Alto': String(med.alto) }).send(bytes)
  } catch (e) {
    res.status(502).json({ error: 'no_se_pudo_encuadrar', detail: (e instanceof Error ? e.message : String(e)).slice(0, 800) })
  }
})

app.post('/video/unir', async (req: Request, res: Response) => {
  if (!isAuthed(req)) { res.status(401).json({ error: 'unauthorized' }); return }
  try {
    const r = await atenderUnir(req.body, anfitrionDelAlmacen())
    if (r.codigo === 200) res.status(200).set(r.cabeceras).send(r.bytes)
    else res.status(r.codigo).json(r.json)
  } catch (e) {
    res.status(502).json({ error: 'no_se_pudo_unir', detail: (e instanceof Error ? e.message : String(e)).slice(0, 800) })
  }
})

// 22-dic · S4-14 (2) · CC3 · LIMPIAR LA VOZ de una toma del cliente con DeepFilterNet (versión y huella fijadas). Mide y aplica; no decide.
// POST /video/limpiar-voz { url } → { version, huella, medida: { fondo_db, voz_db, distancia_db, picos_del_fondo, nota_de_picos },
//   salidas: { suave: { tipo, base64 }, limpia: { tipo, base64 } } } · «nada» es el original. Solo baja de nuestro almacén; uno a la vez; US$ 0.
app.post('/video/limpiar-voz', async (req: Request, res: Response) => {
  if (!isAuthed(req)) { res.status(401).json({ error: 'unauthorized' }); return }
  const b = (req.body ?? {}) as Record<string, unknown>
  const mal = direccionPermitida(b.url, anfitrionDelAlmacen())
  if (mal) { res.status(400).json({ error: 'pedido_invalido', errores: [mal] }); return }
  try {
    const v = await limpiarVoz(String(b.url))
    const salida = (x: Buffer) => ({ tipo: 'audio/mp4', base64: x.toString('base64') })
    res.status(200).json({ version: v.version, huella: v.huella, medida: v.medida, salidas: { suave: salida(v.salidas.suave), limpia: salida(v.salidas.limpia) } })
  } catch (e) {
    res.status(502).json({ error: 'no_se_pudo_limpiar', detail: e instanceof Error ? e.message : String(e) })
  }
})

// Sprint 8D Fase 1 · body accepts both camelCase (Vercel proxy convention ·
// pre-canon) and snake_case (n8n direct caller convention · canon post Vercel
// proxy Sprint 8B B4). Each field has both accessor paths · whichever is
// present wins · camelCase preferred when both present (defensive · old
// Vercel proxy callers stay byte-for-byte compatible).
interface RunSdkBody {
  agentName?: unknown
  agent?: unknown
  agent_name?: unknown
  task?: unknown
  resumeSessionId?: unknown
  resume_session_id?: unknown
  clientId?: unknown
  client_id?: unknown
  pipelineId?: unknown
  pipeline_id?: unknown
  stepName?: unknown
  step_name?: unknown
  /** 04-nov · de qué trabajo es la llamada · también por `context` o encabezados x-zr-* (ver trabajo-de-la-llamada.ts) */
  trabajo_tipo?: unknown
  trabajo_id?: unknown
  paso?: unknown
  llamada_padre?: unknown
  /**
   * Sprint 8D workflow attribution (§149) · the Vercel proxy forwards the
   * workflow_id / workflow_execution_id it received from n8n. Accepted in
   * both camelCase + snake_case (same alias pattern as the other fields) ·
   * normalized at line ~151 and forwarded into AgentRunInput.
   */
  workflowId?: unknown
  workflow_id?: unknown
  workflowExecutionId?: unknown
  workflow_execution_id?: unknown
  /**
   * Sprint 8D tail canon · workflow checkpoint/resume bypass flag. true →
   * skip cache lookup · re-execute SDK call. Default false → use cached
   * `completed` checkpoint if present.
   */
  forceRestart?: unknown
  force_restart?: unknown
  /**
   * Sprint 9 entry canon · dry-run mode flag. true → skip Anthropic SDK
   * call · return canonical fake response · zero LLM cost · zero MCP
   * invocation · zero Client Brain enrichment. Skips checkpoint save
   * canon-guard (no fake-response cache pollution).
   */
  dryRun?: unknown
  dry_run?: unknown
  context?: unknown
  extra?: unknown
  /**
   * EL CABLE PARA MIRAR (CC#1 · 2026-09-25 · §144 Emilio) · OPCIONAL y aditivo. `images` arriba,
   * dentro de `context` (como lo manda la prueba de humo) o dentro de `extra`. Mal formado = 400.
   */
  images?: unknown
  images_mode?: unknown
  imagesMode?: unknown
  /** ARQ 2026-09-30 · el corredor entrega la vuelta (opt-in por pedido) */
  callbackMode?: unknown
  callback_mode?: unknown
  callbackUrl?: unknown
  callback_url?: unknown
  dispatchKey?: unknown
  dispatch_key?: unknown
  /** 11-nov · #21 · la llave del despacho para latir a la base en el camino de siempre (sin `callback_mode`) */
  latido_dispatch_key?: unknown
  testDelayMs?: unknown
  /** TOPE DURO por corrida (US$) · opt-in · ver lib/tope-por-corrida.ts */
  maxBudgetUsd?: unknown
  max_budget_usd?: unknown
  /** RAZONAMIENTO limitado por corrida · opt-in · ver lib/tope-por-corrida.ts */
  thinkingMode?: unknown
  thinking_mode?: unknown
  modelOverride?: unknown
  model_override?: unknown
  /** SALIDA ESTRUCTURADA por corrida · opt-in · ver lib/salida-estructurada.ts */
  outputSchema?: unknown
  output_schema?: unknown
  /** LÍMITES de «mirar afuera» por corrida · opt-in · ver lib/mcp/mirar-afuera-limites.js */
  mirarAfueraLimites?: unknown
  mirar_afuera_limites?: unknown
  test_delay_ms?: unknown
}

function isStringOrNullable(v: unknown): v is string | null | undefined {
  return v === null || v === undefined || typeof v === 'string'
}

/** Pick first string-valued candidate from a list (canon-aware aliasing). */
/** 11-nov · #21 · la base para latir; sin credenciales, null (no late y nada se frena) */
function baseDelLatido(): BaseDelLatido | null {
  try { return getSupabaseAdmin() as unknown as BaseDelLatido } catch { return null }
}

function pickString(...candidates: unknown[]): string | undefined {
  for (const c of candidates) {
    if (typeof c === 'string' && c.length > 0) return c
  }
  return undefined
}

/** Pick first string|null candidate · undefined if all absent. */
function pickStringOrNull(...candidates: unknown[]): string | null | undefined {
  for (const c of candidates) {
    if (c === null) return null
    if (typeof c === 'string') return c
  }
  return undefined
}

app.post('/run-sdk', async (req: Request, res: Response) => {
  if (!isAuthed(req)) {
    res.status(401).json({ success: false, error: 'unauthorized' })
    return
  }

  const body = req.body as RunSdkBody | undefined
  if (!body || typeof body !== 'object') {
    res.status(400).json({ success: false, error: 'body must be a JSON object' })
    return
  }

  // Sprint 8D Fase 1 · resolve camelCase/snake_case alias pairs into the
  // canonical camelCase shape the SDK runner expects. n8n direct callers
  // typically send snake_case + `agent` (the n8n template form); Vercel
  // proxy historically sent camelCase. Both flow through this normalizer.
  const agentName = pickString(body.agentName, body.agent, body.agent_name)
  const resumeSessionId = pickStringOrNull(body.resumeSessionId, body.resume_session_id)
  const clientId = pickStringOrNull(body.clientId, body.client_id)
  const pipelineId = pickStringOrNull(body.pipelineId, body.pipeline_id)
  const stepName = pickStringOrNull(body.stepName, body.step_name)
  // Sprint 8D workflow attribution · same alias pattern as other fields ·
  // Vercel proxy enforces NON-NULL at the gateway · runner just normalizes
  // and forwards into the AgentRunInput (the observability writer in
  // agent-sdk-runner.ts then includes them on agent_invocations rows).
  const workflowId = pickStringOrNull(body.workflowId, body.workflow_id)
  const workflowExecutionId = pickStringOrNull(
    body.workflowExecutionId,
    body.workflow_execution_id,
  )

  // The Vercel proxy already validated via Zod and sanitized strings, but
  // re-check shape here so a misconfigured caller (e.g. a CLI smoke test)
  // gets a clear error instead of a runtime crash.
  if (typeof agentName !== 'string' || agentName.length === 0) {
    res.status(400).json({ success: false, error: 'agentName (or agent | agent_name · string) required' })
    return
  }
  if (typeof body.task !== 'string' || body.task.length === 0) {
    res.status(400).json({ success: false, error: 'task (string) required' })
    return
  }
  if (!isStringOrNullable(resumeSessionId)) {
    res.status(400).json({ success: false, error: 'resumeSessionId / resume_session_id must be string|null|undefined' })
    return
  }
  if (!isStringOrNullable(clientId)) {
    res.status(400).json({ success: false, error: 'clientId / client_id must be string|null|undefined' })
    return
  }
  if (!isStringOrNullable(pipelineId)) {
    res.status(400).json({ success: false, error: 'pipelineId / pipeline_id must be string|null|undefined' })
    return
  }
  if (!isStringOrNullable(stepName)) {
    res.status(400).json({ success: false, error: 'stepName / step_name must be string|null|undefined' })
    return
  }
  // Sprint 8D · workflow_id enforcement at Railway too (Emilio canon
  // 2026-05-24 · "agentes solo se invocan vía workflows"). Closes the
  // direct-bypass loophole · post Sprint 8D Fase 1 some n8n workflows hit
  // Railway directly to escape Vercel 300s function timeout · without this
  // server-side gate they could submit without workflow attribution. n8n
  // workflows auto-populate via `$workflow.id` + `$execution.id`. Reject
  // 403 mirrors the Vercel proxy enforcement so any caller (Vercel or
  // direct) faces the same canon.
  if (typeof workflowId !== 'string' || workflowId.length === 0) {
    res.status(403).json({
      success: false,
      error: 'workflow_id_required',
      code: 'E-WF-ID-REQUIRED',
      detail: 'canon Sprint 8D · workflowId / workflow_id required (n8n $workflow.id) · agents only via workflows',
    })
    return
  }
  if (typeof workflowExecutionId !== 'string' || workflowExecutionId.length === 0) {
    res.status(403).json({
      success: false,
      error: 'workflow_execution_id_required',
      code: 'E-WF-EXEC-ID-REQUIRED',
      detail: 'canon Sprint 8D · workflowExecutionId / workflow_execution_id required (n8n $execution.id)',
    })
    return
  }

  // ── §150 spend gate · server-side · covers EVERY caller ───────────────
  // The deepest door: n8n workflows that hit this Railway endpoint directly
  // (JOURNEY B · smoke) bypass the Vercel gates (#240 /run-sdk · #244 /run).
  // Gating here is the only place that protects all callers.
  // (per-client cap · ON unless RUN_SPEND_CAP_ENFORCE=false) · §148 safety-net: a query
  // failure never blocks legit traffic. Over-cap → 429 (no SDK call · no cost).
  try {
    // `as never` · the supabase-js client's generics are too deep for the
    // minimal SupabaseLike structural type (TS2589) · the helper only uses
    // .from().select().eq().gte() which the real client satisfies at runtime.
    const gate = await checkSpendCap(getSupabaseAdmin() as never, clientId)
    if (gate.blocked) {
      console.warn(
        `[agent-runner] §150 CAP BLOCK · client=${String(clientId).slice(0, 8)} · ` +
          `spent=$${(gate.spent_usd ?? 0).toFixed(2)} >= cap=$${(gate.cap_usd ?? 0).toFixed(2)}`,
      )
      res.status(429).json({
        success: false,
        error: 'cost_cap_exceeded',
        code: 'E-CAP-150',
        cap_usd: gate.cap_usd,
        spent_usd: gate.spent_usd,
        detail:
          `§150 spend cap · client cumulative $${(gate.spent_usd ?? 0).toFixed(2)} ` +
          `>= cap $${(gate.cap_usd ?? 0).toFixed(2)} (24h window) · invocation blocked`,
      })
      return
    }
  } catch (gateErr) {
    // §148 safety-net · gate failure must not block legit traffic.
    console.warn('[agent-runner] §150 gate error (fail-open):', gateErr)
  }
  if (
    body.extra !== undefined &&
    body.extra !== null &&
    (typeof body.extra !== 'object' || Array.isArray(body.extra))
  ) {
    res.status(400).json({ success: false, error: 'extra must be object|null|undefined' })
    return
  }

  // Sprint 8D tail · workflow checkpoint canon · forceRestart flag accepted
  // top-level OR nested under context (matches workflow_id pattern).
  const ctxObj =
    body.context && typeof body.context === 'object' && !Array.isArray(body.context)
      ? (body.context as Record<string, unknown>)
      : {}
  const forceRestart =
    body.forceRestart === true ||
    body.force_restart === true ||
    ctxObj.forceRestart === true ||
    ctxObj.force_restart === true

  // Sprint 9 entry canon · dry-run flag · accepts top-level (camelCase OR
  // snake_case) OR nested under context. Plus env var DRY_RUN_DEFAULT as
  // global panic button (mirror dry-run-mode.ts resolveDryRun).
  const dryRun =
    body.dryRun === true ||
    body.dry_run === true ||
    ctxObj.dryRun === true ||
    ctxObj.dry_run === true ||
    (typeof process.env.DRY_RUN_DEFAULT === 'string' &&
      process.env.DRY_RUN_DEFAULT.toLowerCase() === 'true')

  // EL CABLE PARA MIRAR (CC#1 · 2026-09-25) · `images` es opcional: ausente ⇒ input idéntico al de hoy.
  const ctxImagenes = body.context && typeof body.context === 'object' ? (body.context as Record<string, unknown>) : {}
  const extraImagenes = body.extra && typeof body.extra === 'object' ? (body.extra as Record<string, unknown>) : {}
  const imagenesValidadas = validarImagenes(body.images ?? ctxImagenes.images ?? extraImagenes.images)
  if (imagenesValidadas.error) {
    res.status(400).json({ success: false, error: 'images_invalid', code: 'E-IMAGES-INVALID', detail: imagenesValidadas.error })
    return
  }
  const imagesMode = leerModoImagenes(
    body.imagesMode ?? body.images_mode ?? ctxImagenes.imagesMode ?? ctxImagenes.images_mode ?? extraImagenes.images_mode,
  )

  // TOPE DURO por corrida (opt-in) · un tope MAL ESCRITO se rechaza (400) ANTES de gastar: ignorarlo dejaría pagar sin tope
  const tope = resolverTopeUsd(body.maxBudgetUsd, body.max_budget_usd, ctxObj.maxBudgetUsd, ctxObj.max_budget_usd)
  if (!tope.ok) {
    res.status(400).json({ success: false, error: 'max_budget_usd_invalid', code: 'E-BUDGET-INVALID', detail: tope.motivo })
    return
  }

  // RAZONAMIENTO limitado (opt-in) · un valor MAL ESCRITO se rechaza (400) ANTES de gastar
  const razonamiento = resolverRazonamiento(body.thinkingMode, body.thinking_mode, ctxObj.thinkingMode, ctxObj.thinking_mode)
  if (!razonamiento.ok) {
    res.status(400).json({ success: false, error: 'thinking_mode_invalid', code: 'E-THINKING-INVALID', detail: razonamiento.motivo })
    return
  }

  // MODELO por corrida (opt-in · relevo 25) · un id fuera de la lista corta se rechaza (400) ANTES de gastar: ignorarlo correría el agente en otro modelo del que se creía
  const modelo = resolverModelo(body.modelOverride, body.model_override, ctxObj.modelOverride, ctxObj.model_override)
  if (!modelo.ok) {
    res.status(400).json({ success: false, error: 'model_override_invalid', code: 'E-MODEL-OVERRIDE-INVALID', detail: modelo.motivo })
    return
  }

  // SALIDA ESTRUCTURADA (opt-in · cadena) · un esquema MAL ESCRITO se rechaza (400) ANTES de gastar: ignorarlo pagaría un texto libre donde se pidió un objeto
  const extraObj = body.extra && typeof body.extra === 'object' ? (body.extra as Record<string, unknown>) : {}
  const esquema = resolverEsquema(body.outputSchema, body.output_schema, ctxObj.outputSchema, ctxObj.output_schema, extraObj.output_schema)
  if (!esquema.ok) {
    res.status(400).json({ success: false, error: 'output_schema_invalid', code: 'E-OUTPUT-SCHEMA-INVALID', detail: esquema.motivo })
    return
  }

  // LÍMITES de «mirar afuera» (opt-in) · un límite MAL ESCRITO se rechaza (400) ANTES de gastar: ignorarlo dejaría pasar un cupo que se creía puesto
  const limitesMirar = limitesDelPedido(body as unknown as Record<string, unknown>, ctxObj as Record<string, unknown>)
  if (!limitesMirar.ok) {
    res.status(400).json({ success: false, error: 'mirar_afuera_limites_invalid', code: 'E-MIRAR-LIMITES-INVALID', detail: limitesMirar.motivo })
    return
  }

  const input: AgentRunInput = {
    agentName: agentName,
    task: body.task,
    ...(imagenesValidadas.images.length > 0 ? { images: imagenesValidadas.images, imagesMode } : {}),
    resumeSessionId: resumeSessionId ?? null,
    clientId: clientId ?? null,
    pipelineId: pipelineId ?? null,
    stepName: stepName ?? null,
    trabajo: trabajoDeLaLlamada(body, (nombre) => req.headers[nombre]),
    workflowId: workflowId ?? null,
    workflowExecutionId: workflowExecutionId ?? null,
    forceRestart,
    dryRun,
    ...(tope.valor !== null ? { maxBudgetUsd: tope.valor } : {}),
    ...(razonamiento.valor !== null ? { thinkingMode: razonamiento.valor } : {}),
    ...(modelo.valor !== null ? { modelOverride: modelo.valor } : {}),
    ...(esquema.valor !== null ? { outputSchema: esquema.valor } : {}),
    ...(limitesMirar.valor ? { mirarAfueraLimites: limitesMirar.valor } : {}),
    extra: (body.extra as Record<string, unknown> | undefined) ?? undefined,
  }

  // ── EL CORREDOR ENTREGA LA VUELTA · ARQ 2026-09-30 (CC#1) ─────────────────────
  // Sólo con `callback_mode: "runner"` (palanca por pedido · ausente ⇒ todo lo de abajo NO existe y el camino es el de siempre).
  // Se contesta 202 ya, el trabajo corre sin reloj de Vercel y el corredor hace el POST a `callback_url`. Antes de aceptar se
  // valida la dirección: si no es de NUESTRO n8n, no se llama a nadie, se registra y se falla fuerte.
  const modoDeVuelta = pickString(body.callbackMode, body.callback_mode, ctxObj.callback_mode, ctxObj.callbackMode)
  if (modoDeVuelta === 'runner') {
    const dispatchKey = pickString(body.dispatchKey, body.dispatch_key) ?? null
    const urlPedida = pickString(body.callbackUrl, body.callback_url, ctxObj.callback_url, ctxObj.callbackUrl)
    const direccion = validarDireccionDeVuelta(urlPedida)
    if (!direccion.ok) {
      const sb = (() => { try { return getSupabaseAdmin() } catch { return null } })()
      console.error(`[agent-runner] 🔴 VUELTA RECHAZADA · ${direccion.motivo} · agent=${agentName} · dispatch=${dispatchKey ?? 'null'} · NO se llama a esa dirección`)
      Sentry.captureMessage('runner_callback_url_not_allowed', { level: 'error', extra: { motivo: direccion.motivo, agent: agentName, dispatch_key: dispatchKey, workflow_id: workflowId } })
      if (sb) {
        // se registra para forensia: el intento bloqueado + el despacho en error (nadie va a recibir la vuelta)
        const ahora = new Date().toISOString()
        void Promise.resolve(sb.from('agent_callback_attempts').insert({
          workflow_id: workflowId, callback_url: String(urlPedida ?? '').slice(0, 300),
          attempt_number: 1, status: 'blocked_host', http_status_code: null, error_message: direccion.motivo, attempted_at: ahora,
        })).catch(() => undefined)
        // 11-nov · #21 · CC6 línea 3: solo si sigue abierto; un cierre ajeno no se pisa (se anota)
        if (dispatchKey) void cerrarSinPisar(sb as unknown as BaseDelLatido, dispatchKey, 'error')
      }
      res.status(400).json({ success: false, error: 'callback_url_not_allowed', code: 'E-CALLBACK-HOST', detail: direccion.motivo })
      return
    }
    // 🔴 EL ECO de los límites de «mirar afuera»: quien pidió puede VERIFICAR que se aceptaron (sin límites en el pedido ⇒ el acuse de siempre, ni existe la clave)
    const eco = ecoDeLimites(limitesMirar.valor)
    res.status(202).json({ accepted: true, delivered_by: 'runner', dispatch_key: dispatchKey, ack_timestamp: new Date().toISOString(), ...(eco ? { mirar_afuera_limites: eco } : {}) })
    void correrYEntregar(
      { url: direccion.url, agentName, dispatchKey, clientId: clientId ?? null, dryRun, esperaForzada: body.testDelayMs ?? body.test_delay_ms ?? ctxObj.test_delay_ms },
      {
        ejecutar: async () => {
          // 11-nov · #21 · mientras el empleado trabaja, su despacho late a la base (la regla de vida de la plataforma lo lee)
          const r = await correrLatiendo(baseDelLatido(), dispatchKey, intervaloDelLatidoALaBase(process.env), () => runAgentViaSDK(input))
          // 🔴 la CAUSA de un fallo queda escrita: en la corrida 158667 el corredor falló tras ~40 min y no quedó ni el motivo (sólo `run_success: false`)
          if (!r.success) {
            console.error('[agent-runner] ❌ el empleado FALLÓ', { agent: agentName, dispatch_key: dispatchKey, error: r.error, cost_usd: r.costUsd, duration_ms: r.durationMs })
            captureAgentError(new Error(r.error ?? 'agent run failed'), input)
          }
          return r
        },
        emitirEvento: async (ev) => {
          const r = await emitirEventoPostHog(ev)
          if (r === 'sin_llave') console.warn('[agent-runner] agent_run_completed NO emitido · falta POSTHOG_API_KEY en el servicio')
          else if (r === 'fallo') console.warn('[agent-runner] agent_run_completed · PostHog no lo aceptó')
        },
        registrarIntento: (i) => {
          try {
            void Promise.resolve(getSupabaseAdmin().from('agent_callback_attempts').insert({ workflow_id: workflowId, callback_url: direccion.url.toString(), ...i })).catch(() => undefined)
          } catch { /* el registro nunca frena la entrega */ }
        },
        // 11-nov · #21 · CC6 línea 3: el estado final solo si sigue abierto; si el limpiador ya lo cerró, se anota que terminó después (best-effort · el reconciliador lo ve)
        cerrarDespacho: cierreDelDespacho(dispatchKey, baseDelLatido),
        avisarFallo: (mensaje, extra) => {
          console.error(`[agent-runner] 🔴 ${mensaje}`, extra)
          Sentry.captureMessage(mensaje, { level: 'error', extra: { ...extra, workflow_id: workflowId } })
        },
      },
    )
      .catch((err) => {
        console.error('[agent-runner] correrYEntregar threw:', err)
        captureAgentError(err, input)
      })
      .finally(() => flushBraintrust())
    return
  }

  // ── EL LATIDO · E44 (CC#3 · 15-sep) ───────────────────────────────────────
  // El borde público de Railway cierra un pedido tras 5 MINUTOS SIN DATOS, y da
  // 15 si el dato sigue fluyendo (regla de la plataforma · NO configurable).
  // Este servicio mandaba UN solo paquete al final ⇒ toda corrida de más de
  // ~302 s moría con 502 y el trabajo se cobraba igual. Ver `lib/latido.ts`.
  //
  // 🔴 EL PRECIO, DICHO: el código HTTP se decide ANTES del primer byte. Con el
  // latido encendido la respuesta se compromete en 200 al arrancar el empleado,
  // así que un fallo POSTERIOR viaja como 200 con `success:false` en vez de 500.
  // Medido que no rompe nada: el proxy de Vercel re-deriva el código DESDE EL
  // CUERPO (`route.ts` · `if (!result.success) … status: 500`), y los 43
  // llamadores que pasan por él siguen viendo su 500. El único llamador directo
  // es el nodo terminal de la prueba de humo.
  //
  // Se apaga sin desplegar con AGENT_RUNNER_HEARTBEAT_MS=0 (vuelve a la conducta
  // de siempre, códigos incluidos): este servicio lo comparten 44 llamadores y
  // un despliegue reinicia el contenedor.
  const latidoMs = intervaloDelLatido(process.env)
  const latido = latidoMs > 0 ? (() => {
    res.status(200).set('Content-Type', 'application/json; charset=utf-8')
    res.flushHeaders()
    const l = abrirLatido(res, latidoMs)
    // si el que llamó se va, no tiene sentido seguir latiendo
    res.on('close', () => l.detener())
    return l
  })() : null

  /** Contesta por el camino que corresponda · con latido ya hay cabecera puesta. */
  const responder = (cuerpo: unknown, estadoSinLatido: number): void => {
    if (latido) {
      latido.detener()
      if (!res.writableEnded) res.end(JSON.stringify(cuerpo))
      return
    }
    res.status(estadoSinLatido).json(cuerpo)
  }

  try {
    // Gancho de la prueba del rojo (ARQ 2026-09-30) · SÓLO dry_run · topado en 25 min · sin dry_run vale 0 (nunca retrasa una corrida real).
    const esperaDePrueba = esperaForzadaMs(dryRun, body.testDelayMs ?? body.test_delay_ms ?? ctxObj.test_delay_ms)
    if (esperaDePrueba > 0) await new Promise<void>((r) => setTimeout(r, esperaDePrueba))
    // 11-nov · #21 · el camino de siempre también late a la base si Vercel pasó la llave del despacho
    const result = await correrLatiendo(baseDelLatido(), llaveDelLatido(body), intervaloDelLatidoALaBase(process.env), () => runAgentViaSDK(input))
    // The SDK runner already builds a typed AgentRunResult with success+error.
    // 500 only when success is false AND no usable response was produced —
    // matches the Vercel route.ts contract from before the migration.
    if (!result.success) {
      // Handled agent failure (the SDK runner returns success:false rather than
      // throwing) — this is the common agent-error path · capture it with context.
      captureAgentError(new Error(result.error ?? 'agent run failed'), input)
      responder(result, 500)
      return
    }
    responder(result, 200)
  } catch (err) {
    console.error('[agent-runner] unexpected error in /run-sdk:', err)
    captureAgentError(err, input)
    responder(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Unknown error',
      },
      500,
    )
  } finally {
    // Braintrust · flush los spans de esta invocación tras responder · no-op si
    // el tracing está deshabilitado. Va después de res.json · no bloquea al cliente.
    await flushBraintrust()
  }
})

// ── Boot ─────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`[agent-runner] listening on port ${PORT}`)
  if (!INTERNAL_API_KEY) {
    console.warn(
      '[agent-runner] WARNING: INTERNAL_API_KEY is not set. All /run-sdk requests will be rejected.',
    )
  }
})

// Defensive: log unhandled rejections so they appear in Railway logs instead
// of crashing the container silently.
process.on('unhandledRejection', (reason) => {
  console.error('[agent-runner] unhandled rejection:', reason)
})
process.on('uncaughtException', (err) => {
  console.error('[agent-runner] uncaught exception:', err)
})
