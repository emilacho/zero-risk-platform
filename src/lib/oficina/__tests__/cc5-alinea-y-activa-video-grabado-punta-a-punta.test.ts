/**
 * 30-dic · Emilio dice SÍ a activar video_grabado (Lenovo 18:28Z) · CC5 · ENSAYO EN SECO por la OFICINA (memoria, US$ 0), de punta a punta,
 * con la plantilla TAL COMO QUEDA en la base tras aplicar todo: la alineación 202612302220 (sus literales, leídos del SQL, sobre la FOTO viva v3),
 * las llaves 23 y 24 (202612302210/2211), la 25 ya aplicada (`limpiar_voz`) y la activación 202612302221 (las dos puertas abiertas: sin `permitir_apagada`).
 * Es el ensayo de CC1 (`video-grabado-con-mesa-oficina.test.ts`, 16-dic) sobre esa plantilla, más lo que cambia: la limpieza en su lugar (en seco: «simulado»),
 * la guía y las reglas en el pedido del editor, y el control: con la config de HOY (sin video_grabado en familias_activas) el encargo NO se abre.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo, avanzar, recibirResultado } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo, EstadoDelTrabajoDeRender } from '../puertos'
import type { Estado } from '../tipos'
import fs from 'node:fs'
import path from 'node:path'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Plantilla } from '../tipos'
import { FUNCION_LIMPIEZA_DE_VOZ } from '../video/limpieza-de-voz'
import VIVA from './fixtures/video-grabado-fila-viva-v3-2026-12-30.json'
import { TITULO_DEL_MATERIAL_GRABADO, armarTarea } from '../mesa/pedidos'
import { contextoDe } from '../mesa/orquestador'
import type { EstadoMesa } from '../mesa/tipos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { crearMesaEnMemoria } from './mesa-memoria'
import { brazo, hecho } from './s2-4-arnes'

const SQL = fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations', '202612302220_oficina_video_grabado_alinea_con_el_codigo.sql'), 'utf8')
const lit = (k: string): unknown => JSON.parse(new RegExp(`[$]${k}[$]([^]*?)[$]${k}[$]`).exec(SQL)![1])
const VIDEO_VIVA = (VIVA as unknown as { limites: { video: Record<string, unknown> } }).limites.video
const LIM = lit('lim') as Record<string, unknown> & { video: Record<string, unknown> }
/** la fila tras 2220 (video = la de hoy || la del código) + 2210 + 2211; la 2221 la abre (activo y familias_activas, que la memoria toma de la plantilla) */
const PLANTILLA_FINAL = { ...VIDEO_GRABADO_BORRADOR, pasos: lit('pasos'), indicaciones: lit('ind'), limites: { ...LIM, video: { ...VIDEO_VIVA, ...LIM.video, reglas_del_editor: true, guia_de_corte: true } } } as unknown as Plantilla
const ACTIVAS_HOY = ['post_img', 'carrusel_ig_v1', 'kit_historias', 'carrusel_mesa', 'video_mesa', 'post_mesa']
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const H = (c: string) => c.repeat(64)
const FRASES_V1 = [[0, 5, 'Desde hoy llegamos a tu puerta.'], [5, 12, 'Lo preparamos igual que en el local.'], [12, 20, 'Pides por mensaje y te lo traemos.']] as const
const FRASES_V2 = [[0, 8, 'Cada plato sale recién hecho.'], [8, 16, 'Pagas cuando te llega.']] as const
const trans = (id: string, fr: ReadonlyArray<readonly [number, number, string]>, dur: number) => ({
  video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true,
  texto: JSON.stringify({ version: 'transcripcion.v1', video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true, transcripcion: fr.map(([desde, hasta, texto]) => ({ desde, hasta, texto })), palabras: [], texto_oido: fr.map((f) => f[2]).join(' ') }),
})
const TRANS = [trans('v1', FRASES_V1, 22), trans('v2', FRASES_V2, 18)]
const CLIPS = TRANS.map((t) => ({ video_id: t.video_id, nombre: `toma ${t.video_id}`, url: `https://seco.invalid/${t.video_id}.mov`, duracion_s: t.duracion_s, tiene_audio: true, huella_del_original: t.huella_del_original }))

const GUION = (citas: string) => [
  '## Plano 1 · 0–12 s', 'Rol: captar', 'Dice: Desde hoy llegamos a tu puerta.', 'Se ve: la persona habla a cámara en el local', 'Material: v1 0–12 s', 'Producto: no',
  '## Plano 2 · 12–20 s', 'Rol: informar', 'Dice: Pides por mensaje y te lo traemos.', 'Se ve: la persona señala el teléfono', 'Material: v1 12–20 s', 'Producto: no',
  '## Plano 3 · 20–36 s', 'Rol: llamado', 'Dice: Cada plato sale recién hecho. Pagas cuando te llega.', 'Se ve: el plato servido', 'Material: v2 0–16 s', 'Producto: sí',
  '## Pie', 'Desde hoy llegamos a tu puerta: pide por mensaje y paga al recibir.',
  '## Etiquetas', '#adomicilio #reciénhecho',
  '## Citas', citas,
].join('\n')
const LISTA = {
  duracion_s: 36,
  linea: [{ orden: 1, video_id: 'v1', desde: 0, hasta: 12, para_que: 'plano 1' }, { orden: 2, video_id: 'v1', desde: 12, hasta: 20, para_que: 'plano 2' }, { orden: 3, video_id: 'v2', desde: 0, hasta: 16, para_que: 'plano 3' }],
  encima: [], gancho: { en_s: 0, texto: 'Desde hoy llegamos a tu puerta' }, cierre: { texto: 'Pide por mensaje' }, notas: [], faltantes: [],
}

describe('ENSAYO EN SECO · video_grabado alineado y ACTIVADO, por la oficina', () => {
  it('🔴 control · con la config de HOY (sin video_grabado en familias_activas) el encargo no se abre', async () => {
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA_FINAL, config: { familias_activas: ACTIVAS_HOY } })
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_grabado' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    expect(a.cuerpo.encargo_id ?? null).toBeNull()
    expect(JSON.stringify(a.cuerpo)).toContain('familia_no_activa')
    expect(M.encargos.size).toBe(0)
  })
  it('🔴 material → limpieza (en seco) → mesa → guion y pie → el editor (con guía y reglas) monta según el guion → cuadros → entrega con el pie de la mesa', async () => {
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA_FINAL })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    M.P.video = { ...b.v, unir: async () => ({ ok: true as const, bytes: MP4 }) } as never
    const S: PuertoDeComposicionDeVideo = {
      async analizar() { return { ok: true, id: 'an-1' } },
      async analisis() { return { ok: false, reintentar: false, error: 'no debería oírse' } as never },
      async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
      async render() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, segundos_de_render: 20 } },
      async bajar() { return { ok: true, mp4: MP4 } },
    }
    M.P.componerVideo = S
    const P = M.P as unknown as Record<string, unknown>
    P.materialGrabado = async () => ({ clips: CLIPS })
    P.derivados = { leer: async (p: { video_ids: string[]; tipo: string }) => ({ ok: true, derivados: p.tipo === 'transcripcion' ? TRANS.filter((x) => p.video_ids.includes(x.video_id)).map((x) => ({ video_id: x.video_id, texto: x.texto })) : [] }) }

    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_grabado' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id ?? '')
    expect(id).not.toBe('')
    const turnos: Array<{ paso: string; agente: string; task: string }> = []
    let aportes = 0
    let ultima = await avanzar(M.P, id)
    const T0 = Date.now()
    for (let i = 0; i < 60; i++) {
      const t = await M.P.almacen.turnoAbierto(id)
      if (!t) { if (ultima.cuerpo?.accion === 'esperar') { ultima = await avanzar(M.P, id); continue } break }
      const task = String((ultima.cuerpo?.turno as { pedido?: { task?: string } } | undefined)?.pedido?.task ?? '')
      turnos.push({ paso: t.paso, agente: t.agente ?? '', task })
      const tipo = t.paso.split(':')[1] ?? t.paso
      let texto: string | null = null
      if (t.paso.startsWith('mesa:')) {
        if (tipo === 'dirigir') texto = 'Idea rectora: la entrega a domicilio contada por quien cocina, con sus propias palabras.'
        else if (tipo === 'integrar' || tipo === 'devolver_citas') texto = GUION(Array.from({ length: aportes }, (_, k) => `A${k + 2} usé: lo tomé tal cual para el guion`).join('\n'))
        else { aportes++; texto = `Aporte de ${t.agente}: qué toma del material abre y por qué.` }
      } else if (t.paso === 'montar') texto = JSON.stringify(LISTA)
      else if (t.paso === 'subtitular') texto = JSON.stringify({ palabras: [...task.matchAll(/^(\d+) · (\S+) · /gm)].map((m) => ({ texto: m[2], de: [Number(m[1])], motivo: null })) })
      else if (t.paso === 'mirar_video') texto = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [1, 2, 3].map((plano) => ({ plano, se_ve: 'la persona hablando' })), para_la_mesa: '' })
      if (texto !== null) ultima = await recibirResultado(M.P, id, t.n, { texto, workflow_execution_id: `ex-${t.n}`, costo_usd: 0 })
      else {
        await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: new Date(T0 - 60_000).toISOString() }], new Date(T0 + (i + 1) * 60_000))
        ultima = { estado: 200, cuerpo: { accion: 'esperar' } } as never
      }
    }
    const enc = M.encargos.get(id)!
    const e = enc.estado_del_motor as Estado
    const deLaMesa = turnos.filter((x) => x.paso.startsWith('mesa:'))
    // la mesa corrió ANTES que el editor y TODOS sus turnos llevaron el material grabado del encargo
    expect(deLaMesa.length).toBeGreaterThan(2)
    expect(turnos.findIndex((x) => x.paso === 'montar')).toBeGreaterThan(turnos.findIndex((x) => x.paso.startsWith('mesa:')))
    for (const x of deLaMesa) {
      expect(x.task, x.paso).toContain(TITULO_DEL_MATERIAL_GRABADO)
      expect(x.task, x.paso).toContain('Pides por mensaje y te lo traemos.')
      expect(x.task, x.paso).toContain('Pagas cuando te llega.')
      // 🟡 p2 de CC6 · el material va DENTRO del envoltorio de documento (la defensa contra instrucciones en lo que dice el cliente), no suelto
      const doc = /<documento fuente="el material grabado del cliente">\n([\s\S]*?)\n<\/documento>/.exec(x.task)
      expect(doc, x.paso).not.toBeNull()
      expect(doc![1], x.paso).toContain('Pides por mensaje y te lo traemos.')
      expect(doc![1], x.paso).toContain('### v1 · «toma v1» · 22 s · con audio')
    }
    // 🟡 s1 de CC6 · el contexto de la mesa: con material grabado lo trae; la MISMA mesa sin `material_grabado` (video_mesa) o de otra familia NO lo trae
    const est = e.artefactos.mesa.datos as unknown as EstadoMesa
    expect(est.video?.material_grabado).toBe(true)
    expect(contextoDe(enc, est).material_grabado_texto).toContain('Pagas cuando te llega.')
    const sinGrabado = { ...est, video: { ...est.video!, material_grabado: undefined } } as EstadoMesa
    expect(contextoDe(enc, sinGrabado)).not.toHaveProperty('material_grabado_texto')
    const { video: _v, ...sinVideo } = est
    expect(contextoDe(enc, { ...sinVideo, tipo: 'carrusel' } as EstadoMesa)).not.toHaveProperty('material_grabado_texto')
    const comoVideoMesa = armarTarea({ tipo: 'dirigir', agente: 'creative-director-mesa', tarjeta: undefined, est: sinGrabado, libro: [], c: contextoDe(enc, sinGrabado) })
    expect(comoVideoMesa).not.toContain(TITULO_DEL_MATERIAL_GRABADO)
    expect(comoVideoMesa).not.toContain('<documento fuente="el material grabado del cliente">')
    // la mesa dejó guion (con la línea Material de cada plano) y pie; el editor recibió ESE guion
    const guion = e.artefactos.guion?.datos as { texto: string; planos: unknown[] }
    expect(guion.planos).toHaveLength(3)
    expect(guion.texto).toContain('Material: v2 0–16 s')
    expect(e.artefactos.copy_video?.datos).toMatchObject({ pie_de_foto: 'Desde hoy llegamos a tu puerta: pide por mensaje y paga al recibir.', hashtags: ['#adomicilio', '#reciénhecho'] })
    const montar = turnos.find((x) => x.paso === 'montar')!
    expect(montar.task).toContain('## El guion de la mesa creativa (monta según esto)')
    expect(montar.task).toContain('Material: v1 12–20 s')
    // 🟡 n2 de CC6 · lo que Emilio pidió: si para un plano no hay material, el editor lo dice (en faltantes, con el número del plano), no lo inventa
    expect(montar.task).toContain('Si para un plano no hay material que lo cumpla, no lo inventes: dilo en «faltantes», con el número del plano.')
    // lo que trae la alineación sobre la viva: la limpieza en su lugar (en seco no llama a nadie) y las dos llaves en el pedido del editor
    expect(PLANTILLA_FINAL.pasos.map((p) => p.funcion ?? p.clave).indexOf(FUNCION_LIMPIEZA_DE_VOZ)).toBe(2)
    expect(e.artefactos.limpieza_de_voz?.datos).toMatchObject({ simulado: true, tomas: [] })
    expect(montar.task).toContain('## Guía de corte (guía, no regla: tú decides cuándo sirve)')
    expect(montar.task).toContain('## Revisa segmento por segmento (reglas con número)')
    // llegó a la entrega: video, cuadros del guion (3 planos), pie de la mesa; nada real
    for (const k of ['material_grabado', 'transcripciones', 'mesa', 'lista_de_cortes', 'video', 'cuadros_video', 'chequeos', 'entrega']) expect(e.artefactos[k], k).toBeTruthy()
    expect((e.artefactos.lista_de_cortes.datos as { verificada?: boolean }).verificada).toBe(true)
    expect(JSON.stringify(e.artefactos.entrega.datos)).toContain('Desde hoy llegamos a tu puerta: pide por mensaje y paga al recibir.')
    expect(enc.dry_run).toBe(true)
    expect(ultima.cuerpo).toMatchObject({ accion: 'cerrado' })
  }, 120_000)
})
