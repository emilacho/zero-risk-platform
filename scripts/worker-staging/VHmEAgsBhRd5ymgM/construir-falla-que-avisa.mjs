// CC3 · 29-dic · DALE Emilio «arreglar el respaldo» · el respaldo semanal falló 7 domingos seguidos (15-nov → 27-dic) sin aviso del flujo:
// cuando /api/admin/db-backup responde 500, el nodo «Execute pg_dump» corta la corrida y nunca llega a «¿Es una falla?» (aviso al buzón y
// latido /fail a Healthchecks). Este guion hace que la falla SIGA por el camino de la falla:
//  · «Execute pg_dump»: la respuesta con error pasa como dato (`neverError`) y, si no hay respuesta (red, tiempo), sigue igual (`onError`).
//  · los dos avisos leen el error aunque venga como objeto, y cuentan las partes del respaldo (ahora se guarda en partes de < 40 MB).
// Uso: node construir-falla-que-avisa.mjs  → respaldo-ARREGLADO-2026-12-29.json desde la foto viva respaldo-VIVO-2026-12-29.json
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const NODO_RESPALDO = 'Execute pg_dump'
export const NODO_AVISO = 'Armar el aviso · la copia falló'
export const NODO_CIERRE = 'Armar el cierre · la copia salió bien'

const RESUMEN_VIEJO = "const resumen = 'archivo=' + (d.filename || '?') + ' · tamaño='"
const RESUMEN_NUEVO = "const resumen = 'archivo=' + (d.filename || '?') + ' · partes=' + (Array.isArray(d.partes) ? d.partes.length : '?') + ' · tamaño='"
// corte: es el texto que YA vive en el nodo de n8n (el detalle del aviso al buzón, para personas); el guion solo lo busca para reemplazarlo · firma CC3 2026-12-29
const ERROR_VIEJO ="const error = String(d.error || d.message || 'la copia no respondió success:true').slice(0, 300);"
// corte: conserva el mismo tope de 300 que ya tenía el aviso vivo (texto para personas en el buzón, no lo lee un agente) · firma CC3 2026-12-29
const ERROR_NUEVO ="const e = d.error;\nconst error = String((e && typeof e === 'object' ? (e.message || e.description || JSON.stringify(e)) : e) || d.message || 'la copia no respondió success:true').slice(0, 300);"

function cambiarUnaVez(codigo, viejo, nuevo, nodo) {
  if (codigo.split(viejo).length !== 2) throw new Error(`«${nodo}» no tiene el texto esperado una sola vez: la foto no es la esperada`)
  return codigo.replace(viejo, nuevo)
}

export function construirFlujo(antes) {
  const f = structuredClone(antes)
  const nodo = (n) => {
    const x = f.nodes.find((y) => y.name === n)
    if (!x) throw new Error(`no está el nodo «${n}»: la foto no es la esperada`)
    return x
  }
  const respaldo = nodo(NODO_RESPALDO)
  if (respaldo.onError || respaldo.parameters?.options?.response?.response?.responseFormat !== 'json') throw new Error(`«${NODO_RESPALDO}» no es el esperado: la foto no es la esperada`)
  respaldo.parameters.options.response.response.neverError = true
  respaldo.onError = 'continueRegularOutput'
  const aviso = nodo(NODO_AVISO)
  aviso.parameters.jsCode = cambiarUnaVez(cambiarUnaVez(aviso.parameters.jsCode, ERROR_VIEJO, ERROR_NUEVO, NODO_AVISO), RESUMEN_VIEJO, RESUMEN_NUEVO, NODO_AVISO)
  const cierre = nodo(NODO_CIERRE)
  cierre.parameters.jsCode = cambiarUnaVez(cierre.parameters.jsCode, RESUMEN_VIEJO, RESUMEN_NUEVO, NODO_CIERRE)
  return f
}

const aqui = path.dirname(fileURLToPath(import.meta.url))
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const antes = JSON.parse(fs.readFileSync(path.join(aqui, 'respaldo-VIVO-2026-12-29.json'), 'utf8'))
  fs.writeFileSync(path.join(aqui, 'respaldo-ARREGLADO-2026-12-29.json'), JSON.stringify(construirFlujo(antes), null, 2) + '\n')
  console.log('escrito respaldo-ARREGLADO-2026-12-29.json')
}
