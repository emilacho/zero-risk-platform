// ② ARMAR EL TURNO · CC2 · 2026-12-16 · Sprint 4 · el cuerpo para /api/agents/run-sdk (el agente solo se invoca desde un flujo con workflow_id) o, en seco, la respuesta SIMULADA.
// 🔴 En seco NO se llama al agente: la respuesta sale de un molde que pasa la verificación (un tramo que cubre el clip entero).
// 🔴 Tope de vueltas: la plataforma solo devuelve «vuelve» una vez; si igual llegara un tercer intento, el flujo se DETIENE aquí y no paga.
const INTENTOS = 2
const e = $input.first().json
const r = e.body ? e.body : e
const pedido = r.pedido, contexto = r.contexto
const dry_run = $('Webhook · describir un clip').first().json.body.dry_run !== false
if (!pedido || !contexto) throw new Error('DESCRIBIR_SIN_PEDIDO · la plataforma no devolvió pedido y contexto · se DETIENE')
if (typeof pedido.step_name !== 'string' || !pedido.step_name.startsWith('describir_clip:')) throw new Error('DESCRIBIR_SIN_PASO · el pedido no trae su step_name propio · se DETIENE sin pagar (sin él, el corredor podría devolver la descripción de otro clip)')
if (!(contexto.intento >= 1 && contexto.intento <= INTENTOS)) throw new Error('DESCRIBIR_TOPE_DE_VUELTAS · intento ' + JSON.stringify(contexto.intento) + ' · se DETIENE sin pagar')

if (dry_run) {
  const molde = { resumen: '(simulado) clip de prueba', descripcion: [{ desde: 0, hasta: contexto.duracion_s, texto: '(simulado) lo que se ve' }], etiquetas: [], caras: [], calidad: [] }
  return [{ json: { contexto, dry_run, simulado: true, respuesta: JSON.stringify(molde), costo_usd: 0 } }]
}

const cuerpo = {
  agent: pedido.agent,
  task: pedido.task,
  client_id: pedido.client_id,
  workflow_id: $workflow.id,
  workflow_execution_id: $execution.id,
  step_name: pedido.step_name,
  callback_url: $execution.resumeUrl,
  force_restart: true,
  dry_run: false,
  max_budget_usd: 0.25,
  extra: { describir_clip: contexto.video_id, intento: contexto.intento },
  ...(Array.isArray(pedido.images) && pedido.images.length ? { images: pedido.images, images_mode: 'base64' } : {}),
}
return [{ json: { contexto, dry_run, simulado: false, cuerpo } }]
