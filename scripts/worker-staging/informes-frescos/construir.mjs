// Constructores de los flujos del REFRESCO DE INFORMES · encargo 14/18 (30-nov · firma de Emilio) · CC-CEREBRO.
//
//   node construir.mjs --salida=<carpeta>               → escribe los DOS JSON · NO toca n8n
//   node construir.mjs --crear=semanal|al_vencer        → crea ESE flujo REAL en n8n, INACTIVO (no se publica ni se activa)
//   node construir.mjs --actualizar=<id> --criterio=…   → PUT del JSON de ese criterio (nunca cambia si está activo o no)
//
// Dos flujos, uno por criterio (`GET /api/planeacion/mesa-de-analisis/refresco?criterio=…`):
//   · semanal   → reloj `0 9 * * 1` (lunes, HORA DE n8n): mercado y competencia SIEMPRE (vencen a 7 días);
//   · al_vencer → reloj `0 10 * * *` (diario): voz_del_publico / escucha_x / retencion cuando vencieron (30 días) o cambió su base.
// 🔴 Por construcción: NINGÚN nodo reintenta · toda llamada HTTP entrega siempre salida (neverError) · el flujo NO lee ninguna tabla
//    (qué refrescar lo decide la app en /refresco; el GASTO va solo por la puerta de la mesa, con su palanca y sus topes) ·
//    nace INACTIVO (lo enciende Emilio con su «dale») · ninguna llave escrita en el JSON · dry_run se DECIDE (el reloj corre de verdad;
//    el webhook a mano puede ensayar con dry_run true).
import fs from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const aqui = dirname(fileURLToPath(import.meta.url))
const leer = (f) => fs.readFileSync(join(aqui, f), 'utf8')

const VERCEL = 'https://zero-risk-platform.vercel.app'
const JSON_H = { name: 'Content-Type', value: 'application/json' }
const LLAVE_INTERNA = { name: 'x-api-key', value: '={{ $env.INTERNAL_API_KEY }}' }

export const CRITERIOS = {
  semanal: {
    nombre: 'Zero Risk — Cerebro · informes frescos · refresco semanal (mercado y competencia) · CC-CEREBRO',
    cron: '0 9 * * 1',
    path: 'zero-risk/informes-frescos-semanal',
    webhookId: 'informes-frescos-semanal-0001',
    archivo: 'informes-frescos-semanal.json',
  },
  al_vencer: {
    nombre: 'Zero Risk — Cerebro · informes frescos · refresco al vencer o al cambiar la base · CC-CEREBRO',
    cron: '0 10 * * *',
    path: 'zero-risk/informes-frescos-al-vencer',
    webhookId: 'informes-frescos-al-vencer-0001',
    archivo: 'informes-frescos-al-vencer.json',
  },
}

export const NOMBRES = { web: 'Webhook · a mano (ensayo con dry_run)', horario: 'Reloj del refresco', entrada: '⓪ Entrada', refresco: '① Qué refrescar (solo lectura)', sobres: '② Armar los sobres', mesa: '③ Mesa de análisis (la puerta que gasta)', cierre: '④ Cierre' }
const N = NOMBRES

const code = (nombre, archivo, pos) => ({ parameters: { jsCode: leer(archivo) }, name: nombre, type: 'n8n-nodes-base.code', typeVersion: 2, position: pos })
function conectar(nodes, links) {
  const connections = {}
  const nombres = new Set(nodes.map((n) => n.name))
  for (const [de, a] of links) {
    if (!nombres.has(de) || !nombres.has(a)) throw new Error(`enlace a un nodo que no existe: ${de} → ${a}`)
    connections[de] = connections[de] || { main: [[]] }
    connections[de].main[0].push({ node: a, type: 'main', index: 0 })
  }
  return connections
}

export function construirRefresco(criterio) {
  const c = CRITERIOS[criterio]
  if (!c) throw new Error(`criterio desconocido: ${criterio} (los que hay: ${Object.keys(CRITERIOS).join(', ')})`)
  const x = (i, y = 0) => [i * 260, y]
  const nodes = [
    { parameters: { httpMethod: 'POST', path: c.path, responseMode: 'lastNode', options: {} }, name: N.web, type: 'n8n-nodes-base.webhook', typeVersion: 2, position: x(0, -120), webhookId: c.webhookId },
    { parameters: { rule: { interval: [{ field: 'cronExpression', expression: c.cron }] } }, name: N.horario, type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.2, position: x(0, 120) },
    code(N.entrada, 'n0-entrada.js', x(1)),
    {
      parameters: {
        method: 'GET', url: `${VERCEL}/api/planeacion/mesa-de-analisis/refresco?criterio=${criterio}`,
        sendHeaders: true, headerParameters: { parameters: [JSON_H, LLAVE_INTERNA] },
        options: { timeout: 110000, response: { response: { neverError: true } } },
      },
      name: N.refresco, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: x(2), onError: 'continueRegularOutput',
    },
    code(N.sobres, 'n1-sobres.js', x(3)),
    {
      parameters: {
        method: 'POST', url: `${VERCEL}/api/planeacion/mesa-de-analisis`,
        sendHeaders: true, headerParameters: { parameters: [JSON_H, LLAVE_INTERNA] },
        sendBody: true, specifyBody: 'json',
        // un elemento inerte (nada que refrescar) manda `{dry_run:true}`: la puerta contesta «falta objetivo» sin leer ni gastar
        jsonBody: '={{ JSON.stringify($json.sobre || { dry_run: true }) }}',
        options: { timeout: 790000, response: { response: { neverError: true } } },
      },
      name: N.mesa, type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: x(4), onError: 'continueRegularOutput',
    },
    code(N.cierre, 'n2-cierre.js', x(5)),
  ]
  const links = [[N.web, N.entrada], [N.horario, N.entrada], [N.entrada, N.refresco], [N.refresco, N.sobres], [N.sobres, N.mesa], [N.mesa, N.cierre]]
  return { name: c.nombre, nodes, connections: conectar(nodes, links), settings: { executionOrder: 'v1' } }
}

if (process.argv[1] && process.argv[1].endsWith('construir.mjs')) {
  const envPath = process.env.ENV_FILE || 'C:/Users/emili/Documents/Claude/Projects/Agentic Business Agency/zero-risk-platform/.env.local'
  if (fs.existsSync(envPath)) for (const l of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z0-9_]+)=(.*)$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^"|"$/g, '') }
  const base = process.env.N8N_BASE_URL || 'https://n8n-production-72be.up.railway.app', key = process.env.N8N_API_KEY
  const arg = (p) => process.argv.find((a) => a.startsWith(p))?.slice(p.length)
  const hdr = { 'X-N8N-API-KEY': key, 'Content-Type': 'application/json' }
  if (arg('--crear=')) {
    const criterio = arg('--crear=')
    const flujo = construirRefresco(criterio)
    const r = await (await fetch(`${base}/api/v1/workflows`, { method: 'POST', headers: hdr, body: JSON.stringify(flujo) })).json()
    console.log(`FLUJO REAL «refresco ${criterio}» creado (INACTIVO · no publicado):`, r.id || JSON.stringify(r).slice(0, 300), '· nodos', flujo.nodes.length, '· active =', r.active)
  } else if (arg('--actualizar=')) {
    const criterio = arg('--criterio=')
    const flujo = construirRefresco(criterio)
    const r = await fetch(`${base}/api/v1/workflows/${arg('--actualizar=')}`, { method: 'PUT', headers: hdr, body: JSON.stringify(flujo) })
    console.log('PUT', arg('--actualizar='), criterio, r.status)
  } else {
    const dir = arg('--salida=') || '.'
    fs.mkdirSync(dir, { recursive: true })
    for (const criterio of Object.keys(CRITERIOS)) {
      const flujo = construirRefresco(criterio)
      fs.writeFileSync(join(dir, CRITERIOS[criterio].archivo), JSON.stringify(flujo))
      console.log('escrito', CRITERIOS[criterio].archivo, '· nodos', flujo.nodes.length)
    }
  }
}
