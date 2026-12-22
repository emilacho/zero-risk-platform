/**
 * 22-dic · Sprint 4 · S4-14 (3) (CC5) · el CAMINO REAL: la orquesta arma el pedido del montajista con la plantilla del encargo, así que la guía de corte
 * llega solo si la plantilla la enciende. Recorrido copiado (hasta el turno de montar) de `video-grabado-con-mesa-oficina.test.ts` (sin tocar ese archivo).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo, avanzar, recibirResultado } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Plantilla } from '../tipos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { crearMesaEnMemoria } from './mesa-memoria'

const H = (c: string) => c.repeat(64)
// v1 con palabras con tiempo y un hueco de 1,5 s entre «puerta.» y «Lo»; v2 sin palabras (no se mide)
const PALABRAS_V1 = [{ desde: 0, hasta: 0.4, texto: 'Desde' }, { desde: 0.4, hasta: 0.7, texto: 'hoy' }, { desde: 0.7, hasta: 3.5, texto: 'puerta.' }, { desde: 5, hasta: 12, texto: 'Lo' }, { desde: 12, hasta: 20, texto: 'traemos.' }]
const trans = (id: string, fr: Array<[number, number, string]>, dur: number, palabras: unknown[]) => ({
  video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true,
  texto: JSON.stringify({ version: 'transcripcion.v1', video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true, transcripcion: fr.map(([desde, hasta, texto]) => ({ desde, hasta, texto })), palabras, texto_oido: fr.map((f) => f[2]).join(' ') }),
})
const TRANS = [trans('v1', [[0, 5, 'Desde hoy llegamos a tu puerta.'], [5, 20, 'Lo preparamos y te lo traemos.']], 22, PALABRAS_V1), trans('v2', [[0, 8, 'Cada plato sale recién hecho.']], 18, [])]
const CLIPS = TRANS.map((t) => ({ video_id: t.video_id, nombre: `toma ${t.video_id}`, url: `https://seco.invalid/${t.video_id}.mov`, duracion_s: t.duracion_s, tiene_audio: true, huella_del_original: t.huella_del_original }))
const GUION = (citas: string) => [
  '## Plano 1 · 0–12 s', 'Rol: captar', 'Dice: Desde hoy llegamos a tu puerta.', 'Se ve: la persona habla a cámara en el local', 'Material: v1 0–12 s', 'Producto: no',
  '## Plano 2 · 12–20 s', 'Rol: llamado', 'Dice: Cada plato sale recién hecho.', 'Se ve: el plato servido', 'Material: v2 0–8 s', 'Producto: sí',
  '## Pie', 'Desde hoy llegamos a tu puerta.', '## Etiquetas', '#adomicilio', '## Citas', citas,
].join('\n')

/** recorre el encargo hasta el turno de montar y devuelve lo que recibe el montajista */
async function pedidoDelMontajista(plantilla: Plantilla): Promise<string> {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const P = M.P as unknown as Record<string, unknown>
  P.materialGrabado = async () => ({ clips: CLIPS })
  P.derivados = { leer: async (p: { video_ids: string[]; tipo: string }) => ({ ok: true, derivados: p.tipo === 'transcripcion' ? TRANS.filter((x) => p.video_ids.includes(x.video_id)).map((x) => ({ video_id: x.video_id, texto: x.texto })) : [] }) }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_grabado' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR, permitir_apagada: true })
  const id = String(a.cuerpo.encargo_id ?? '')
  let aportes = 0
  let ultima = await avanzar(M.P, id)
  for (let i = 0; i < 40; i++) {
    const t = await M.P.almacen.turnoAbierto(id)
    if (!t) { if (ultima.cuerpo?.accion === 'esperar') { ultima = await avanzar(M.P, id); continue } break }
    if (t.paso === 'montar') return String((ultima.cuerpo?.turno as { pedido?: { task?: string } } | undefined)?.pedido?.task ?? '')
    const tipo = t.paso.split(':')[1] ?? t.paso
    let texto = ''
    if (tipo === 'dirigir') texto = 'Idea rectora: la entrega a domicilio contada por quien cocina.'
    else if (tipo === 'integrar' || tipo === 'devolver_citas') texto = GUION(Array.from({ length: aportes }, (_, k) => `A${k + 2} usé: lo tomé tal cual para el guion`).join('\n'))
    else { aportes++; texto = `Aporte de ${t.agente}: qué toma abre y por qué.` }
    ultima = await recibirResultado(M.P, id, t.n, { texto, workflow_execution_id: `ex-${t.n}`, costo_usd: 0 })
  }
  throw new Error('el encargo no llegó al turno de montar')
}

describe('S4-14 (3) · el camino real: la plantilla del encargo decide si el montajista recibe la guía de corte', () => {
  it('🔴 encendida: la guía y los silencios medidos de v1 (v2 sin palabras no se mide); apagada (la de hoy): sin guía', async () => {
    const encendida: Plantilla = { ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), guia_de_corte: true } } }
    const con = await pedidoDelMontajista(encendida)
    expect(con).toContain('## Guía de corte (guía, no regla: tú decides cuándo sirve)')
    expect(con).toContain('- v1 · «toma v1»: 3.5–5 s, 20–22 s')
    expect(con).not.toContain('- v2 · «toma v2»:')
    const sin = await pedidoDelMontajista(VIDEO_GRABADO_BORRADOR)
    expect(sin).toContain('## El material (2 clips)')
    expect(sin).not.toContain('## Guía de corte')
  })
})
