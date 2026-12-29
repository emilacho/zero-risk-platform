/**
 * 30-dic · M6 (CC3) · 🟡 o04 de CC5 a #1404: la medida del sonido pasa del video UNIDO (sin componer) al video del ENCARGO
 * (`recibirVideo`), que es lo que guarda el artefacto (P3 de Lenovo) y lo que lee Riesgos. Las pruebas recorrían el unido y la
 * pieza compuesta, pero no ese traspaso: si se perdía ahí, el artefacto salía sin medida y Riesgos no avisaba nunca.
 * El encargo entero con la mesa y el brazo falso (su `unir` devuelve la medida). US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { datos } from '../ayudas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { MedidaDelSonido } from '../video/mezcla'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PLANTILLA_B, brazo, hecho } from './s2-4-arnes'

const efecto = (en_s: number, debajo_db: number, en_rango: boolean) => ({ i: 0, en_s, toma_lufs: -20, referencia: { lufs: -16, de: 'voz' as const }, ganancia_db: 0, alcanza: true, medido: { efecto_lufs: -16 - debajo_db, referencia_lufs: -16, debajo_db, en_rango } })
/** un efecto en rango (6 dB bajo la voz) y uno FUERA (1 dB: puede tapar la voz) */
const MEDIDA: MedidaDelSonido = { abajo_db: 6, video_lufs: -18, efectos: [efecto(1, 6, true), { ...efecto(5, 1, false), i: 1 }] }
const EN_RANGO: MedidaDelSonido = { abajo_db: 6, video_lufs: -18, efectos: [efecto(1, 6, true)] }

const GUION = [
  '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: el pan recién salido del horno', 'Producto: sí', 'Movimiento: acercamiento lento', 'Foto: ninguna',
  '## Plano 2 · 4–8 s', 'Rol: informar', 'Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna',
  '## Plano 3 · 8–12 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Movimiento: cámara fija', 'Foto: ninguna',
  '## Audio', 'voz en off que invita a pasar', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join('\n')

async function piezaUnida(medida: MedidaDelSonido | undefined) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  // el unidor devuelve la medida junto con el video (lo que hace el adaptador al leer la cabecera)
  const unir = b.v.unir!
  b.v.unir = async (p) => { const r = await unir(p); return r.ok && medida ? { ...r, medida } : r }
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA_B })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
  const n = Number((ultima.cuerpo.turno as { n: number }).n)
  const T0 = new Date('2026-11-18T03:00:00Z').getTime()
  for (const min of [1, 2, 3]) await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-18T02:58:00Z' }], new Date(T0 + min * 60_000))
  const e = M.encargos.get(id)!.estado_del_motor
  const video = datos(e, 'video') as unknown as { compuesto?: unknown; video_url?: string; medida_del_sonido?: MedidaDelSonido }
  const deLaMedida = e.fichas.filter((f) => f.donde === 'video' && /dB bajo la voz|no se pudo medir/.test(f.que ?? ''))
  return { video, deLaMedida }
}

describe('M6 · la medida del video UNIDO llega al video del encargo y a Riesgos (🟡 o04 de CC5)', () => {
  it('🔴 sin componer: el artefacto del video guarda la medida que devolvió el unidor', async () => {
    const { video } = await piezaUnida(MEDIDA)
    expect(video.compuesto).toBeUndefined()
    expect(video.video_url).toBeTruthy()
    expect(video.medida_del_sonido).toEqual(MEDIDA)
  })
  it('🔴 un efecto fuera de rango queda como ficha de Riesgos (sugerencia), nombrando su segundo; el de rango, no', async () => {
    const { deLaMedida } = await piezaUnida(MEDIDA)
    expect(deLaMedida).toHaveLength(1)
    expect(deLaMedida[0]).toMatchObject({ gravedad: 'sugerencia' })
    expect(deLaMedida[0].que).toMatch(/segundo 5 quedó 1 dB bajo la voz/)
  })
  it('🔴 todo en rango: la medida queda en el artefacto y Riesgos no dice nada de ella', async () => {
    const { video, deLaMedida } = await piezaUnida(EN_RANGO)
    expect(video.medida_del_sonido).toEqual(EN_RANGO)
    expect(deLaMedida).toEqual([])
  })
  it('🔴 sin medida del unidor (apagado): sin la llave y sin fichas de la medida', async () => {
    const { video, deLaMedida } = await piezaUnida(undefined)
    expect('medida_del_sonido' in video).toBe(false)
    expect(deLaMedida).toEqual([])
  })
})
