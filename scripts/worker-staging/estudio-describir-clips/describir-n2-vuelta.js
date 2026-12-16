// ② LA VUELTA DEL AGENTE · CC2 · 2026-12-16 · lo que volvió del corredor → la respuesta para «recibir».
// Un fallo declarado (`success:false`) NO es una vuelta: su texto, si trae, es PARCIAL y no se usa (se manda vacío y la plataforma lo nota).
const c = $('② Armar el turno').first().json
const e = $input.first().json || {}
const cuerpo = e.body ? e.body : e
const fallo = cuerpo.success === false ? String(cuerpo.error || cuerpo.error_kind || 'sin detalle') : null
const respuesta = fallo ? '' : String(cuerpo.response || cuerpo.result || cuerpo.output || cuerpo.text || '')
const costo_usd = typeof cuerpo.cost_usd === 'number' ? cuerpo.cost_usd : (typeof cuerpo.costUsd === 'number' ? cuerpo.costUsd : 0)
return [{ json: { contexto: c.contexto, dry_run: c.dry_run, simulado: false, respuesta, costo_usd, ...(fallo ? { fallo_del_agente: fallo } : {}) } }]
