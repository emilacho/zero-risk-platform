// ④ Cierre · el resumen de lo que contestó la mesa, un renglón por cliente; nada se reintenta desde aquí
const out = $input.all().map(function (it) {
  const j = it.json || {}
  const r = Array.isArray(j.respuestas) ? j.respuestas : []
  // corte: eco acotado de una respuesta inesperada en el resumen del flujo (el detalle entero queda en la corrida de n8n) · firma CC-CEREBRO 2026-12-01
  if (!r.length) return { json: { sin_respuestas: true, detalle: JSON.stringify(j).slice(0, 400) } }
  return {
    json: {
      respuestas: r.length,
      resumen: r.map(function (x) {
        x = x || {}
        return { objetivo: x.objetivo, estado: x.estado, hallazgos: x.hallazgos, costo_usd: x.costo_usd, archivado: x.archivado ? x.archivado.ok === true : undefined, motivo: x.motivo }
      }),
    },
  }
})
return out.length ? out : [{ json: { sin_salida: true } }]
