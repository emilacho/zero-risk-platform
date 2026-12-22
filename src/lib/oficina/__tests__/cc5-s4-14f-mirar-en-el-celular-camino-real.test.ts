/**
 * 22-dic · Sprint 4 · S4-14 (f) (CC5) · el CAMINO REAL: la orquesta arma el pedido del agente que mira con la plantilla del encargo, así que la sección
 * «Míralo en el celular» llega solo si la plantilla viva la enciende. Recorrido copiado (para un cliente) de `mirar-el-video.test.ts` (sin tocar ese archivo).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja, type FilaDeHoja, type InsumosDeLaHoja } from '@/lib/cadena/hoja'
import { leerBriefCreativo } from '@/lib/cadena/brief-creativo'
import { leerConcepto, type InsumosDelConcepto } from '@/lib/cadena/conceptos'
import type { FormatosPorRed } from '@/lib/cadena/tipos'
import { abrirEncargo } from '../orquestador'
import { recibirVideo } from '../orquestador-video'
import { VIDEO_MESA_ANTES_DE_S2_3 as VIDEO_MESA } from './video-mesa-antes-de-s2-3'
import type { PuertoDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { instantesPorPlano, PASO_MIRAR_VIDEO } from '../video/mirada'
import { seccionDelCelular } from '../video/mirar-en-el-celular'
import type { Plantilla } from '../tipos'
import { jugar, type Turno } from './mesa-arnes'
import { FOTOS, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'

const C = { nombre: 'Restaurante de práctica', client: 'cli-restaurante', red: 'instagram', formato: 'reel', fila: 'F1-S1-ig-r1', fotos: FOTOS }
const BRIEF = leerBriefCreativo([
  '## De qué parte del plan sale', 'Fase 1: «que la gente sepa lo que hacemos».', '## Insight', 'Nadie mira lo que no entiende en tres segundos.', '## Mensaje', 'Lo hacemos bien desde el primer día.',
  '## Objetivo', '30 consultas nuevas por semana.', '- instagram: que miren · «escríbenos»', '## Tono', 'Cercano y directo.',
  '## Obligatorios', '- vocabulario: hecho a mano', '- prohibido: delicioso', '- lo que no se dice: precios', '## Faltantes', '- público: sin edades en el manual', '## Contradicciones plan vs manual', '- ninguna',
].join('\n'), { planTexto: '## Fase 1\nObjetivo: que la gente sepa lo que hacemos.', prohibidas: ['delicioso'] })
function parte(): string {
  const formatos: FormatosPorRed = { [C.red]: [{ formato: C.formato, produccion: 'espera_brazo', lead_dias: 5, max_por_dia: 2, familia: 'video_mesa' }] }
  const insC: InsumosDelConcepto = { fases: [{ clave: 'F1', semanas: 1 }], redes: [{ red: C.red, huecos_por_semana: 1 }], prohibidas: ['delicioso'], fotos: [C.fotos[0].id] }
  const concepto = leerConcepto([
    '## Gran idea  Hecho a mano · Noventa días mostrando el oficio', '## Cómo se ve  Luz cálida, manos trabajando.',
    '## Capítulo F1 · Mostrar el oficio', 'Qué cuenta: el oficio · Objetivo de la fase (cita): «que la gente sepa» · Cómo se ve en este capítulo: planos cerrados', '## Banco de ideas',
    `- C1-I01 · ${C.red} · ${C.formato} · las manos trabajando · mensaje: lo hacemos bien · gancho: el primer gesto · protagonista: las manos · serie: ninguna · foto:${C.fotos[0].id}`,
  ].join('\n'), insC)
  const fila: FilaDeHoja = { id: C.fila, fecha: '2026-11-12', hora: '09:00', red: C.red, formato: C.formato, pilar: 'producto', tema: 'las manos trabajando', datos: [], fase: 'F1', idea_ref: 'C1-I01' }
  const ins: InsumosDeLaHoja = { client_name: C.nombre, plan_id: '29d6daeb-a95a-4328-9c10-cf3cddc236f7', manual_version: 1, manual_id: 'man-1', hoy: '2026-10-31', lote_key: '2026-W46', brief: BRIEF, brief_id: 'brf-abc-v1', concepto, concepto_id: 'con-abc-v1', filas: [fila], formatos }
  return escribirHoja(ins).texto_md
}
const GUION = (citas: string) => [
  '## Plano 1 · 0–4 s', 'Se ve: la fachada del local con su letrero', 'Movimiento: acercamiento lento', 'Foto: ninguna',
  '## Plano 2 · 4–12 s', 'Se ve: unas manos trabajando el producto en primer plano', 'Movimiento: cámara fija', 'Texto en pantalla: Hecho a mano', 'Foto: ninguna',
  '## Audio', 'ambiente, sin voz', '## Pie', 'Lo hacemos bien desde el primer día. Escríbenos.', '## Etiquetas', '#hechoamano', '## Citas', citas,
].join('\n')
const MIRADA_BIEN = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [{ plano: 1, se_ve: 'la fachada con el letrero' }, { plano: 2, se_ve: 'manos trabajando' }], para_la_mesa: '' })

/** recorre el encargo hasta la mirada y devuelve lo que recibió el agente que mira */
async function miradas(plantilla: Plantilla): Promise<Turno[]> {
  const M = crearMemoria({ parte: parte(), plantilla, fuentes: { fotos: C.fotos } })
  M.P.mesa = crearMesaEnMemoria()
  const brazo: PuertoDeVideo = {
    enviar: async () => ({ ok: true, request_id: 'req-1', status: 'queued', costo_estimado_usd: 2.12, simulado: false }),
    estado: async () => ({ ok: true, simulado: true }),
    cotizar: async () => ({ ok: true, costo_estimado_usd: 2.12, costo_lista_usd: 2.12 }),
  }
  M.P.video = brazo
  M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 12, cuadros: instantesPorPlano(planos, 12).map((x) => ({ ...x, bytes: Buffer.from(`jpg-${x.plano}`) })) })
  M.P.jefatura = async () => ({ estado: 'esperando', review_id: 'rev-1' }) as never
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: C.fila, dry_run: false, familia: 'video_mesa' }, client_id: C.client, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  let aportes = 0
  const vistas: Turno[] = []
  const responder = (t: Turno) => {
    if (t.paso === PASO_MIRAR_VIDEO) { vistas.push(t); return { texto: MIRADA_BIEN, costo_usd: 0.12 } }
    if (t.tipo === 'aportar') { aportes++; return { texto: `Aporte de ${t.agente}.` } }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION(Array.from({ length: aportes }, (_, i) => `A${i + 2} usé: lo tomé tal cual`).join('\n')) }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el oficio a mano.' }
    return undefined
  }
  const r = await jugar(M, id, a, responder)
  expect(r.ultima.cuerpo.accion).toBe('esperar_brazo')
  const nBrazo = Number((r.ultima.cuerpo.turno as { n: number }).n)
  const tras = await recibirVideo(M.P, id, nBrazo, { ok: true, status: 'completed', video_url: 'https://bucket.test/video-final-1.mp4', url_proveedor: null, costo_usd: 2.12, expires_at: null, copia: 'bucket', aviso: null })
  await jugar(M, id, tras, responder)
  return vistas
}

describe('S4-14 (f) · el camino real: la plantilla del encargo decide si el agente que mira lo ve «en el celular»', () => {
  it('🔴 encendida en la plantilla: el pedido del agente que mira trae la sección; apagada (la de hoy): no', async () => {
    const encendida: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video ?? {}), mirar_en_el_celular: true } } }
    const con = await miradas(encendida)
    expect(con).toHaveLength(1)
    expect(con[0].task).toContain(seccionDelCelular({ red: 'Instagram', formato: 'reel' }).split('\n').slice(2).join('\n'))
    expect(con[0].task).toContain('## Míralo en el celular')
    const sin = await miradas(VIDEO_MESA)
    expect(sin).toHaveLength(1)
    expect(sin[0].task).not.toContain('## Míralo en el celular')
  })
})
