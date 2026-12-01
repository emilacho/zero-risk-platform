// ② Armar los sobres · un elemento por cliente CON algo que refrescar; el sobre va a la puerta de la mesa
// (`POST /api/planeacion/mesa-de-analisis`), que es la única que gasta (palanca + topes + firma de corrida).
// Sin nada que refrescar sale UN elemento inerte sin sobre: la puerta contesta «falta objetivo» sin leer ni gastar.
const ent = $('⓪ Entrada').first().json
const r = $input.first().json || {}
const clientes = Array.isArray(r.clientes) ? r.clientes : []
const out = []
for (const c of clientes) {
  const tipos = Array.isArray(c.refrescar) ? c.refrescar : []
  if (!tipos.length) continue
  out.push({
    json: {
      client_id: c.client_id,
      tipos: tipos.length,
      sobre: {
        client_id: c.client_id,
        dry_run: ent.dry_run,
        workflow_id: ent.workflow_id,
        workflow_execution_id: ent.workflow_execution_id,
        origen: 'refresco_de_informes',
        pedidos: tipos.map(function (t, i) {
          return { objetivo: ('informe de ' + t.tipo + ' (refresco: ' + (t.motivo || 'sin motivo')).slice(0, 190) + ')', orden: i + 1, params: { tipo: t.tipo } }
        }),
      },
    },
  })
}
if (!out.length) return [{ json: { nada_que_refrescar: true, criterio: r.criterio || null, motivo: r.motivo || null, dry_run: ent.dry_run } }]
return out
