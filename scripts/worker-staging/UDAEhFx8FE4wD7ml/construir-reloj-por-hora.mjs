// B2 · DALE «optimizar base y tráfico» (CC3, 29-dic) · el reloj que rehace el resumen de invocaciones pasa de cada 15 min a cada hora, en el minuto 55
// (5 min antes del vigía de gastos `Gi2wq9baSRB3jQ0L`, que lee el resumen en el minuto 0 y es su único lector). Nada más cambia en el flujo.
// Uso: node construir-reloj-por-hora.mjs  → escribe refresco-ARREGLADO-2026-12-29.json desde la foto viva refresco-VIVO-2026-12-29.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const RELOJ_NUEVO = '55 * * * *'
export const RELOJ_VIEJO = '*/15 * * * *'
export const NODO_VIEJO = 'Every 15min'
export const NODO_NUEVO = 'Cada hora (min 55)'
export const NOMBRE_NUEVO = 'Zero Risk — MV Refresh agent_invocations_daily_rollup (Cron cada hora :55 · B2 29-dic)'

/** el flujo con el reloj nuevo: cambia la expresión y el nombre del nodo del reloj (y su llave en las conexiones), y el nombre del flujo */
export function construirFlujo(antes) {
  const f = structuredClone(antes)
  const reloj = f.nodes.find((n) => n.name === NODO_VIEJO)
  if (!reloj) throw new Error(`no está el nodo «${NODO_VIEJO}»: la foto no es la esperada`)
  const expr = reloj.parameters?.rule?.interval?.[0]
  if (!expr || expr.field !== 'cronExpression' || expr.expression !== RELOJ_VIEJO) throw new Error(`el reloj no es «${RELOJ_VIEJO}»: la foto no es la esperada`)
  expr.expression = RELOJ_NUEVO
  reloj.name = NODO_NUEVO
  if (!f.connections[NODO_VIEJO]) throw new Error('el reloj no tiene conexiones: la foto no es la esperada')
  f.connections[NODO_NUEVO] = f.connections[NODO_VIEJO]
  delete f.connections[NODO_VIEJO]
  f.name = NOMBRE_NUEVO
  return f
}

const aqui = path.dirname(fileURLToPath(import.meta.url))
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const antes = JSON.parse(fs.readFileSync(path.join(aqui, 'refresco-VIVO-2026-12-29.json'), 'utf8'))
  fs.writeFileSync(path.join(aqui, 'refresco-ARREGLADO-2026-12-29.json'), JSON.stringify(construirFlujo(antes), null, 2) + '\n')
  console.log('escrito refresco-ARREGLADO-2026-12-29.json')
}
