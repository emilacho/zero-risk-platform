// ⓪ Entrada · la firma REAL de la corrida y el ensayo DECIDIDO, no asumido (encargo 14/18):
// el disparo a mano (webhook) puede pedir dry_run true para ensayar; el reloj corre de verdad (dry_run false).
// Un dry_run que no sea true/false se DETIENE antes de gastar.
const w = $input.first().json
const body = w && w.body && typeof w.body === 'object' ? w.body : {}
if (body.dry_run !== undefined && body.dry_run !== null && typeof body.dry_run !== 'boolean') {
  // corte: eco acotado de una entrada ajena inválida en el error (no es material de nadie) · firma CC-CEREBRO 2026-12-01
  throw new Error('REFRESCO_DRY_RUN_INVALIDO · dry_run solo admite true o false (llegó ' + JSON.stringify(body.dry_run).slice(0, 60) + ') · se DETIENE antes de gastar')
}
return [{ json: { dry_run: body.dry_run === true, workflow_id: String($workflow.id), workflow_execution_id: String($execution.id) } }]
