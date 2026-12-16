// Constructor del flujo «Estudio · describir clips» · CC2 · 2026-12-16 · Sprint 4 · Lenovo 16-dic 05:52Z punto 2: «constrúyelo sin activarlo».
//
//   node construir-describir-clips.mjs --salida=<carpeta>   → escribe el JSON · NO toca n8n
//
// UNA ejecución = UN clip. Dos pasos de la plataforma alrededor de UN turno del agente de la mirada (`describir-un-clip.ts`):
//   ① preparar  → `ya_descrito` / `no_se_pudo` terminan aquí sin pagar · `pedir` sigue
//   ② turno     → run-sdk con workflow_id + workflow_execution_id (en seco: respuesta simulada, el agente NO se llama)
//   ③ recibir   → `vuelve` repite el turno UNA vez (la plataforma lleva la cuenta; el nodo ② se detiene si llegara un tercero) · el resto termina
// 🔴 Por construcción: el nodo que paga NO tiene `retryOnFail` · toda llamada HTTP entrega salida (neverError) · por omisión corre EN SECO
//    (solo `dry_run: false` explícito llama al agente) · el flujo se crea APAGADO: la corrida real espera el «¿le doy?» de Emilio.
import fs from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const aqui = dirname(fileURLToPath(import.meta.url))
const leer = (f) => fs.readFileSync(join(aqui, f), 'utf8')

export const NOMBRE = 'Estudio · describir clips'
export const RUTA_WEBHOOK = 'zero-risk/estudio-describir-clip'
const VERCEL = 'https://zero-risk-platform.vercel.app'
/** la puerta de la plataforma (a construir con el adaptador: mide con ffmpeg, sube cuadros y entrega por la Fase B) */
export const PUERTA = `${VERCEL}/api/estudio/describir-clip`
const JSON_H = { name: 'Content-Type', value: 'application/json' }
const LLAVE = { name: 'x-api-key', value: '={{ $env.INTERNAL_API_KEY }}' }

const code = (nombre, archivo, pos) => ({ parameters: { jsCode: leer(archivo) }, name: nombre, type: 'n8n-nodes-base.code', typeVersion: 2, position: pos })
const http = (nombre, url, pos, body, timeout) => ({
  parameters: {
    method: 'POST', url, sendHeaders: true, headerParameters: { parameters: [JSON_H, LLAVE] },
    sendBody: true, specifyBody: 'json', jsonBody: body,
    options: { timeout, response: { response: { neverError: true } } },
  },
  name: nombre, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: pos, onError: 'continueRegularOutput',
})
const cond = (nombre, izq, derecha, pos) => ({
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' }, combinator: 'and', conditions: [{ leftValue: izq, rightValue: derecha, operator: { type: 'string', operation: 'equals' } }] }, options: {} },
  name: nombre, type: 'n8n-nodes-base.if', typeVersion: 2, position: pos,
})
const condV = (nombre, izq, pos) => ({
  parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' }, combinator: 'and', conditions: [{ leftValue: izq, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} },
  name: nombre, type: 'n8n-nodes-base.if', typeVersion: 2, position: pos,
})
function conectar(nodes, links) {
  const connections = {}
  const nombres = new Set(nodes.map((n) => n.name))
  for (const [de, a, salida = 0] of links) {
    if (!nombres.has(de) || !nombres.has(a)) throw new Error(`enlace a un nodo que no existe: ${de} → ${a}`)
    connections[de] = connections[de] || { main: [] }
    while (connections[de].main.length <= salida) connections[de].main.push([])
    connections[de].main[salida].push({ node: a, type: 'main', index: 0 })
  }
  return connections
}

export const N = {
  web: 'Webhook · describir un clip', preparar: '① Preparar', pedir: '① ¿Hay que pedir?',
  armar: '② Armar el turno', seco: '② ¿En seco?', agente: '② Agente (run-sdk)', acepto: '② ¿Aceptó?', espera: '② Esperar al agente', vuelta: '② Vuelta',
  recibir: '③ Recibir', vuelve: '③ ¿Vuelve al agente?',
}

export function construirDescribirClips({ webhookId = 'estudio-describir-clip' } = {}) {
  const x = (i, y = 0) => [i * 260, y]
  const firma = 'workflow_id: $workflow.id, workflow_execution_id: String($execution.id)'
  const nodes = [
    { parameters: { httpMethod: 'POST', path: RUTA_WEBHOOK, responseMode: 'onReceived', options: {} }, name: N.web, type: 'n8n-nodes-base.webhook', typeVersion: 2, position: x(0), webhookId },
    // US$ 0: mide, sube cuadros o salta lo ya descrito · por omisión EN SECO
    http(N.preparar, PUERTA, x(1), `={{ JSON.stringify({ accion: "preparar", client_id: $json.body.client_id, video_id: $json.body.video_id, nombre: $json.body.nombre, ruta: $json.body.ruta, dry_run: $json.body.dry_run !== false, ${firma} }) }}`, 300000),
    cond(N.pedir, '={{ $json.estado }}', 'pedir', x(2)),
    code(N.armar, 'describir-n1-armar.js', x(3)),
    condV(N.seco, '={{ $json.simulado }}', x(4)),
    // 🔴 SIN `retryOnFail`: el agente PAGA. Una llamada, un resultado.
    http(N.agente, `${VERCEL}/api/agents/run-sdk`, x(5, 150), '={{ JSON.stringify($json.cuerpo) }}', 60000),
    // mismo criterio que la oficina (`turno-n2-acepto.js`): solo `accepted:true` espera; un rechazo o un fallo de red termina aquí (el agente no arrancó)
    condV(N.acepto, '={{ $json.accepted === true }}', x(6, 150)),
    { parameters: { resume: 'webhook', httpMethod: 'POST', limitWaitTime: true, resumeAmount: 1800, resumeUnit: 'seconds', options: {} }, name: N.espera, type: 'n8n-nodes-base.wait', typeVersion: 1.1, position: x(7, 150), webhookId: webhookId + '-espera' },
    code(N.vuelta, 'describir-n2-vuelta.js', x(8, 150)),
    http(N.recibir, PUERTA, x(9), `={{ JSON.stringify({ accion: "recibir", contexto: $json.contexto, respuesta: $json.respuesta, dry_run: $json.dry_run !== false, ${firma} }) }}`, 120000),
    cond(N.vuelve, '={{ $json.estado }}', 'vuelve', x(10)),
  ]
  const links = [
    [N.web, N.preparar], [N.preparar, N.pedir], [N.pedir, N.armar, 0],
    [N.armar, N.seco], [N.seco, N.recibir, 0], [N.seco, N.agente, 1],
    [N.agente, N.acepto], [N.acepto, N.espera, 0], [N.espera, N.vuelta], [N.vuelta, N.recibir],
    [N.recibir, N.vuelve], [N.vuelve, N.armar, 0],
  ]
  return { name: NOMBRE, nodes, connections: conectar(nodes, links), settings: { executionOrder: 'v1' } }
}

if (process.argv[1] && process.argv[1].endsWith('construir-describir-clips.mjs')) {
  const salida = process.argv.find((a) => a.startsWith('--salida='))?.slice('--salida='.length)
  if (!salida) { console.error('uso: node construir-describir-clips.mjs --salida=<carpeta>  (solo escribe el JSON; no toca n8n)'); process.exit(1) }
  fs.mkdirSync(salida, { recursive: true })
  const flujo = construirDescribirClips()
  fs.writeFileSync(join(salida, 'estudio-describir-clips.json'), JSON.stringify(flujo, null, 2))
  console.log(`escrito ${join(salida, 'estudio-describir-clips.json')} · ${flujo.nodes.length} nodos · NO se tocó n8n`)
}
