/**
 * 29-dic · M9 «antes» · LA CRÍTICA DURA ANTES DE PAGAR (CC2 · decisión de Emilio 21-dic 21:29Z · orden 29-dic 07:20) · certifica CC6 o CC7.
 * Sin red y a US$ 0, por el CAMINO REAL (abrir → mesa → imagenes_clave → revisar_imagenes_clave → pedido → brazo → cuadros → mirada → jefatura),
 * con dos clientes de rubros distintos. La vara de 3 eslabones:
 *  · LO VE: con `limites.video.critica_dura` el revisor recibe la sección y el contrato de la crítica (por el llamador real, `orquestador.ts`);
 *  · LO LEE: TODA crítica, leve o grave, llega al director (Lenovo 29-dic 07:15Z · D9): devuelve a la mesa UNA vez con la crítica en su aviso;
 *    `grave` es solo la etiqueta del revisor; si ya volvió o no cabe, la crítica llega como ficha de sugerencia a la jefatura;
 *  · CADA CAMINO: apagada (como nace) el pedido y el camino son los de hoy, aunque el agente diga de más.
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { escribirHoja, type FilaDeHoja, type InsumosDeLaHoja } from '@/lib/cadena/hoja'
import { leerBriefCreativo } from '@/lib/cadena/brief-creativo'
import { leerConcepto, type InsumosDelConcepto } from '@/lib/cadena/conceptos'
import type { FormatosPorRed } from '@/lib/cadena/tipos'
import { abrirEncargo } from '../orquestador'
import { costoDeVolver, procesarValorV, recibirVideo } from '../orquestador-video'
import { TOPE_DE_VIDEO_MESA_USD, VIDEO_MESA, VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import type { PuertoDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { instantesPorPlano, PASO_MIRAR_VIDEO, senalesDeLaSalida } from '../video/mirada'
import {
  avisoDeLaRevisionALaMesa, CONTRATO_DE_LA_CRITICA, criticaDuraEncendida, hayCritica, leerRevisionDeImagenesClave, PASO_REVISAR_IMAGENES_CLAVE, revisionLegible,
  SECCION_DE_LA_CRITICA_DURA, tareaDeLaRevisionDeImagenesClave,
} from '../video/imagen-clave'
import { procesarSalida } from '../salida'
import { validarPlantilla } from '../plantilla'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import type { Estado, Plantilla } from '../tipos'
import { jugar, type Turno } from './mesa-arnes'
import { FOTOS, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'

const SENALES_REALES = fs.readFileSync(path.join(__dirname, 'fixtures', 'senales-ffmpeg-real.txt'), 'utf8')
const conCritica = (pl: Plantilla): Plantilla => ({ ...pl, limites: { ...pl.limites, video: { ...((pl.limites.video ?? {}) as Record<string, unknown>), critica_dura: true } } })
const CON_CRITICA = conCritica(VIDEO_MESA)

// lo que contesta el revisor: siempre coincide con la hoja; cambia solo la crítica
const COINCIDE = { coincide: true, por_plano: [{ plano: 1, coincide: true, correccion: '' }, { plano: 2, coincide: true, correccion: '' }], para_la_mesa: '' }
const GRAVE = JSON.stringify({ ...COINCIDE, critica: [{ plano: 0, problema: 'arranque flojo: el primer segundo es una fachada quieta', que_hacer: 'abrir con las manos en movimiento', grave: true }, { plano: 2, problema: 'se ve plástico', que_hacer: 'textura real en la piel', grave: false }] })
const LEVE = JSON.stringify({ ...COINCIDE, critica: [{ plano: 2, problema: 'toma un poco larga', que_hacer: 'cortar medio segundo', grave: false }] })
const LIMPIA = JSON.stringify({ ...COINCIDE, critica: [] })
const MIRADA_BIEN = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [{ plano: 1, se_ve: 'la fachada' }, { plano: 2, se_ve: 'manos trabajando' }], para_la_mesa: '' })

// ───────────────────────── las piezas puras
describe('M9 antes · las piezas', () => {
  it('🔴 nace APAGADA: ni la plantilla base ni la encendida la traen; solo `critica_dura: true` la enciende', () => {
    expect(criticaDuraEncendida(VIDEO_MESA.limites as unknown as Record<string, unknown>)).toBe(false)
    expect(criticaDuraEncendida(VIDEO_MESA_ENCENDIDA.limites as unknown as Record<string, unknown>)).toBe(false)
    expect(criticaDuraEncendida({ video: { critica_dura: 'sí' } })).toBe(false)
    expect(criticaDuraEncendida(undefined)).toBe(false)
    expect(criticaDuraEncendida(CON_CRITICA.limites as unknown as Record<string, unknown>)).toBe(true)
    expect(validarPlantilla(CON_CRITICA)).toEqual(validarPlantilla(VIDEO_MESA))
  })
  it('🔴 el esquema acepta la crítica (opcional) y rechaza un punto sin problema; el lector no inventa y sin puntos no deja la clave', () => {
    expect(procesarSalida(GRAVE, 'revision_imagenes_clave.v1', 0, 1).ok).toBe(true)
    expect(procesarSalida(JSON.stringify(COINCIDE), 'revision_imagenes_clave.v1', 0, 1).ok).toBe(true)
    expect(procesarSalida(JSON.stringify({ ...COINCIDE, critica: [{ plano: 1, problema: '' }] }), 'revision_imagenes_clave.v1', 0, 1).ok).toBe(false)
    // los topes del esquema son los que acotan la ficha sin recorte (G9): 12 puntos y 600 caracteres por campo; uno más, rechazado
    const punto = (n: number, problema = 'toma floja', que_hacer = 'cambiarla') => ({ plano: n % 3, problema, que_hacer, grave: false })
    const largo = (critica: unknown[]) => procesarSalida(JSON.stringify({ ...COINCIDE, critica }), 'revision_imagenes_clave.v1', 0, 1).ok
    expect(largo(Array.from({ length: 12 }, (_, i) => punto(i)))).toBe(true)
    expect(largo(Array.from({ length: 13 }, (_, i) => punto(i)))).toBe(false)
    expect(largo([punto(1, 'x'.repeat(600), 'y'.repeat(600))])).toBe(true)
    expect(largo([punto(1, 'x'.repeat(601))])).toBe(false)
    expect(largo([punto(1, 'toma floja', 'y'.repeat(601))])).toBe(false)
    const r = leerRevisionDeImagenesClave(JSON.parse(GRAVE))
    expect(r.critica).toEqual([
      { plano: 0, problema: 'arranque flojo: el primer segundo es una fachada quieta', que_hacer: 'abrir con las manos en movimiento', grave: true },
      { plano: 2, problema: 'se ve plástico', que_hacer: 'textura real en la piel', grave: false },
    ])
    expect(hayCritica(r)).toBe(true)
    expect(hayCritica(leerRevisionDeImagenesClave(JSON.parse(LEVE)))).toBe(true)
    expect(hayCritica(leerRevisionDeImagenesClave(JSON.parse(LIMPIA)))).toBe(false)
    expect('critica' in leerRevisionDeImagenesClave(JSON.parse(LIMPIA))).toBe(false)
    expect(leerRevisionDeImagenesClave({ coincide: true, por_plano: [], critica: [{ plano: 'x', problema: 'a' }, { plano: 1, problema: '  ' }, 'basura'] })).toEqual({ coincide: true, por_plano: [], para_la_mesa: '' })
  })
  it('🔴 el aviso a la mesa: solo crítica ⇒ no dice que «no coinciden»; trae cada punto con su plano, si es grave y qué hacer; la versión legible también', () => {
    const r = leerRevisionDeImagenesClave(JSON.parse(GRAVE))
    const aviso = avisoDeLaRevisionALaMesa(r)
    expect(aviso).not.toContain('no todas cuentan lo que pide la hoja')
    expect(aviso).toContain('La crítica dura antes de pagar los clips (llegan todos los puntos; «grave» es la etiqueta del revisor: el director decide qué toma')
    expect(aviso).toContain('- la pieza entera (grave, según el revisor): arranque flojo: el primer segundo es una fachada quieta → abrir con las manos en movimiento')
    expect(aviso).toContain('- plano 2: se ve plástico → textura real en la piel')
    expect(revisionLegible(r)).toContain('La crítica dura antes de pagar:')
    // con un plano que no coincide, el aviso de siempre sigue arriba
    const ambos = avisoDeLaRevisionALaMesa({ ...r, coincide: false, por_plano: [{ plano: 1, coincide: false, correccion: 'falta el letrero' }] })
    expect(ambos.indexOf('no todas cuentan lo que pide la hoja')).toBeLessThan(ambos.indexOf('La crítica dura'))
  })
  it('🔴 el pedido: apagada es IGUAL al de hoy; encendida suma la sección (con los ejemplos de Emilio, que no son lista) y el contrato de la crítica', () => {
    const o = { imagenes: [{ n: 1, url: 'https://i/1.png', prompt: '', foto_referencia_id: null, referencia_usada: false, costo_usd: 0, generation_id: 'g1' }], planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'la calle' }], fotos: [], brief_texto: 'FILA', red: 'instagram', contrato: CONTRATOS_EN_TEXTO['revision_imagenes_clave.v1'] }
    const hoy = tareaDeLaRevisionDeImagenesClave(o)
    expect(tareaDeLaRevisionDeImagenesClave({ ...o, critica_dura: false })).toEqual(hoy)
    expect(hoy.task).not.toContain('La crítica dura')
    expect(hoy.task).not.toContain('"critica"')
    const con = tareaDeLaRevisionDeImagenesClave({ ...o, critica_dura: true })
    expect(con.images).toEqual(hoy.images)
    expect(con.task).toContain(SECCION_DE_LA_CRITICA_DURA)
    expect(con.task).toContain('arranque flojo')
    expect(con.task).toContain('Son ejemplos, no una lista')
    expect(con.task.endsWith(CONTRATO_DE_LA_CRITICA)).toBe(true)
    expect(con.task.indexOf('## La crítica dura')).toBeLessThan(con.task.indexOf('## Formato de tu respuesta'))
  })
})

// ───────────────────────── el procesamiento (dinero y vuelta, como la revisión de siempre)
describe('M9 antes · lo que hace la sala con la crítica', () => {
  const revisar = VIDEO_MESA.pasos.find((p) => p.clave === PASO_REVISAR_IMAGENES_CLAVE)!
  const estado = (gasto: number, vueltas: Record<string, number> = {}) => ({ ultimo: 1, pasos_ejecutados: 5, gasto_usd: gasto, vueltas, fichas: [], artefactos: {} }) as unknown as Estado
  it('🔴 APAGADA: lo que el agente diga de más se descarta: no vuelve, no deja ficha y el artefacto no guarda la crítica', () => {
    const r = procesarValorV(revisar, JSON.parse(GRAVE), estado(3), VIDEO_MESA)!
    expect(r.res.artefacto).toMatchObject({ vuelve_a_la_mesa: false })
    expect(r.res.artefacto).not.toHaveProperty('critica')
    expect(r.res.fichas ?? []).toHaveLength(0)
  })
  it('🔴 ENCENDIDA y grave: vuelve a la mesa con la crítica en el aviso; sin vuelta o sin tope sigue con una ficha de SUGERENCIA que dice por qué', () => {
    const vuelve = procesarValorV(revisar, JSON.parse(GRAVE), estado(3), CON_CRITICA)!
    expect(vuelve.res.artefacto).toMatchObject({ vuelve_a_la_mesa: true })
    expect(String((vuelve.res.artefacto as { aviso_a_la_mesa: string }).aviso_a_la_mesa)).toContain('- la pieza entera (grave, según el revisor): arranque flojo')
    const yaVolvio = procesarValorV(revisar, JSON.parse(GRAVE), estado(3, { [PASO_REVISAR_IMAGENES_CLAVE]: 1 }), CON_CRITICA)!
    expect(yaVolvio.res.artefacto).toMatchObject({ vuelve_a_la_mesa: false })
    expect(yaVolvio.res.fichas).toHaveLength(1)
    expect(yaVolvio.res.fichas![0]).toMatchObject({ gravedad: 'sugerencia', donde: 'revision_imagen_clave' })
    expect(yaVolvio.res.fichas![0].que).toContain('la crítica dura antes de pagar los clips: la pieza entera (grave, según el revisor): arranque flojo')
    expect(yaVolvio.res.fichas![0].que).toContain('ya volvió una vez a la mesa')
  })
  it('🔴 ENCENDIDA y leve: TAMBIÉN vuelve al director (D9, la etiqueta no es puerta); sin tope sigue con la ficha de SUGERENCIA que dice por qué', () => {
    const r = procesarValorV(revisar, JSON.parse(LEVE), estado(3), CON_CRITICA)!
    expect(r.res.artefacto).toMatchObject({ vuelve_a_la_mesa: true, critica: [{ plano: 2, problema: 'toma un poco larga', que_hacer: 'cortar medio segundo', grave: false }] })
    expect(String((r.res.artefacto as { aviso_a_la_mesa: string }).aviso_a_la_mesa)).toContain('- plano 2: toma un poco larga → cortar medio segundo')
    expect(r.res.fichas ?? []).toHaveLength(0)
    const sinLugar = procesarValorV(revisar, JSON.parse(LEVE), estado(TOPE_DE_VIDEO_MESA_USD - costoDeVolver(VIDEO_MESA, revisar) + 0.01), CON_CRITICA)!
    expect(sinLugar.res.artefacto).toMatchObject({ vuelve_a_la_mesa: false })
    expect(sinLugar.res.fichas).toHaveLength(1)
    expect(sinLugar.res.fichas![0].que).toBe('la crítica dura antes de pagar los clips: plano 2: toma un poco larga → cortar medio segundo · no volvió a la mesa: rehacer la hoja y sus imágenes no cabe en el tope del encargo')
  })
  it('🔴 ENCENDIDA y limpia: igual que hoy (sigue, sin fichas)', () => {
    const r = procesarValorV(revisar, JSON.parse(LIMPIA), estado(3), CON_CRITICA)!
    expect(r.res.artefacto).toMatchObject({ vuelve_a_la_mesa: false })
    expect(r.res.fichas ?? []).toHaveLength(0)
  })
})

// ───────────────────────── el camino real · dos clientes de rubros distintos
interface Cliente { nombre: string; client: string; red: string; formato: string; fila: string; fotos: typeof FOTOS }
const CLIENTES: Array<[string, Cliente]> = [
  ['restaurante (reel de Instagram, con fotos propias)', { nombre: 'Restaurante de práctica', client: 'cli-restaurante', red: 'instagram', formato: 'reel', fila: 'F1-S1-ig-r1', fotos: FOTOS }],
  ['B2B de seguridad industrial (short de YouTube, sin fotos)', { nombre: 'Seguridad de práctica', client: 'cli-seguridad', red: 'youtube', formato: 'short', fila: 'F1-S1-yt-s1', fotos: [] }],
]
const BRIEF = leerBriefCreativo([
  '## De qué parte del plan sale', 'Fase 1: «que la gente sepa lo que hacemos».', '## Insight', 'Nadie mira lo que no entiende en tres segundos.', '## Mensaje', 'Lo hacemos bien desde el primer día.',
  '## Objetivo', '30 consultas nuevas por semana.', '- instagram: que miren · «escríbenos»', '- youtube: que miren · «escríbenos»', '## Tono', 'Cercano y directo.',
  '## Obligatorios', '- vocabulario: hecho a mano', '- prohibido: delicioso', '- lo que no se dice: precios', '## Faltantes', '- público: sin edades en el manual', '## Contradicciones plan vs manual', '- ninguna',
].join('\n'), { planTexto: '## Fase 1\nObjetivo: que la gente sepa lo que hacemos.', prohibidas: ['delicioso'] })
function parteDe(C: Cliente): string {
  const formatos: FormatosPorRed = { [C.red]: [{ formato: C.formato, produccion: 'espera_brazo', lead_dias: 5, max_por_dia: 2, familia: 'video_mesa' }] }
  const insC: InsumosDelConcepto = { fases: [{ clave: 'F1', semanas: 1 }], redes: [{ red: C.red, huecos_por_semana: 1 }], prohibidas: ['delicioso'], fotos: C.fotos.length ? [C.fotos[0].id] : [] }
  const concepto = leerConcepto([
    '## Gran idea  Hecho a mano · Noventa días mostrando el oficio', '## Cómo se ve  Luz cálida, manos trabajando.',
    '## Capítulo F1 · Mostrar el oficio', 'Qué cuenta: el oficio · Objetivo de la fase (cita): «que la gente sepa» · Cómo se ve en este capítulo: planos cerrados', '## Banco de ideas',
    `- C1-I01 · ${C.red} · ${C.formato} · las manos trabajando · mensaje: lo hacemos bien · gancho: el primer gesto · protagonista: las manos · serie: ninguna · foto:${C.fotos.length ? C.fotos[0].id : 'ninguna'}`,
  ].join('\n'), insC)
  const fila: FilaDeHoja = { id: C.fila, fecha: '2026-11-12', hora: '09:00', red: C.red, formato: C.formato, pilar: 'producto', tema: 'las manos trabajando', datos: [], fase: 'F1', idea_ref: 'C1-I01' }
  const ins: InsumosDeLaHoja = { client_name: C.nombre, plan_id: '29d6daeb-a95a-4328-9c10-cf3cddc236f7', manual_version: 1, manual_id: 'man-1', hoy: '2026-10-31', lote_key: '2026-W46', brief: BRIEF, brief_id: 'brf-abc-v1', concepto, concepto_id: 'con-abc-v1', filas: [fila], formatos }
  return escribirHoja(ins).texto_md
}
const GUION = (C: Cliente, citas: string) => [
  '## Plano 1 · 0–4 s', 'Se ve: la fachada del local con su letrero', 'Movimiento: acercamiento lento', 'Foto: ninguna',
  '## Plano 2 · 4–12 s', 'Se ve: unas manos trabajando el producto en primer plano', 'Movimiento: cámara fija', 'Texto en pantalla: Hecho a mano', `Foto: ${C.fotos.length ? `foto:${C.fotos[0].id}` : 'ninguna'}`,
  '## Audio', 'ambiente, sin voz', '## Pie', 'Lo hacemos bien desde el primer día. Escríbenos.', '## Etiquetas', '#hechoamano', '## Citas', citas,
].join('\n')

async function recorrer(C: Cliente, pl: Plantilla, revision: (k: number) => string) {
  const costoVideo = 2.12
  const M = crearMemoria({ parte: parteDe(C), plantilla: pl, fuentes: { fotos: C.fotos } })
  M.P.mesa = crearMesaEnMemoria()
  const MS = M.P.mesa as ReturnType<typeof crearMesaEnMemoria>
  const enviados: string[] = []
  const brazo: PuertoDeVideo = {
    enviar: async (p) => { enviados.push(p.workflow_execution_id); return { ok: true, request_id: `req-${enviados.length}`, status: 'queued', costo_estimado_usd: costoVideo, simulado: p.dry_run } },
    estado: async () => ({ ok: true, simulado: true }),
    cotizar: async () => ({ ok: true, costo_estimado_usd: costoVideo, costo_lista_usd: costoVideo }),
  }
  M.P.video = brazo
  M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 12, cuadros: instantesPorPlano(planos, 12).map((x) => ({ ...x, bytes: Buffer.from(`jpg-${x.plano}-${x.parte}`) })), senales: senalesDeLaSalida(SENALES_REALES, planos, 12) })
  M.P.jefatura = async () => ({ estado: 'esperando', review_id: 'rev-1' }) as never
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: C.fila, dry_run: false, familia: 'video_mesa' }, client_id: C.client, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  let aportes = 0
  const revisiones: Turno[] = []
  const responder = (t: Turno) => {
    if (t.paso === PASO_REVISAR_IMAGENES_CLAVE) { revisiones.push(t); return { texto: revision(revisiones.length - 1), costo_usd: 0.11 } }
    if (t.paso === PASO_MIRAR_VIDEO) return { texto: MIRADA_BIEN, costo_usd: 0.12 }
    if (t.tipo === 'aportar') { aportes++; return { texto: `Aporte de ${t.agente}.` } }
    if (t.tipo === 'responder') return { texto: 'Entendido: corrijo la hoja.' }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION(C, Array.from({ length: aportes }, (_, i) => `A${i + 2} usé: lo tomé tal cual`).join('\n')) }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el oficio a mano.' }
    return undefined
  }
  let r = await jugar(M, id, a, responder)
  for (let vez = 1; vez <= 3 && r.ultima.cuerpo.accion === 'esperar_brazo'; vez++) {
    const nBrazo = Number((r.ultima.cuerpo.turno as { n: number }).n)
    const tras = await recibirVideo(M.P, id, nBrazo, { ok: true, status: 'completed', video_url: `https://bucket.test/video-${vez}.mp4`, url_proveedor: null, costo_usd: costoVideo, expires_at: null, copia: 'bucket', aviso: null })
    r = await jugar(M, id, tras, responder)
  }
  const avisos = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'devuelve' && x.de === 'oficina-creativa')
  return { enc: M.encargos.get(id)!, fin: r.ultima, revisiones, enviados, avisos }
}
const fichasDe = (enc: { estado_del_motor: Estado }, donde: string) => enc.estado_del_motor.fichas.filter((f) => f.donde === donde && f.estado === 'abierta')
const tareaDe = (t: Turno): string => String((t as unknown as { pedido?: { task?: unknown } }).pedido?.task ?? (t as unknown as { task?: unknown }).task ?? '')

describe.each(CLIENTES)('%s · M9 antes por el camino real', (_n, C) => {
  it('🔴 APAGADA (como nace): el revisor no ve la crítica y, aunque el agente la mande grave, la pieza sigue como hoy (una revisión, un video, sin fichas)', async () => {
    const r = await recorrer(C, VIDEO_MESA, () => GRAVE)
    expect(r.revisiones).toHaveLength(1)
    expect(tareaDe(r.revisiones[0])).toContain('## Tu trabajo')
    expect(tareaDe(r.revisiones[0])).not.toContain('La crítica dura')
    expect(r.avisos).toHaveLength(0)
    expect(r.enviados).toHaveLength(1)
    expect(fichasDe(r.enc, 'revision_imagen_clave')).toHaveLength(0)
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 ENCENDIDA y grave: el revisor la VE; la mesa la LEE en su aviso y rehace la hoja ANTES de pagar; el video se filma UNA vez', async () => {
    const r = await recorrer(C, CON_CRITICA, (k) => (k === 0 ? GRAVE : LIMPIA))
    expect(tareaDe(r.revisiones[0])).toContain(SECCION_DE_LA_CRITICA_DURA)
    expect(tareaDe(r.revisiones[0])).toContain(CONTRATO_DE_LA_CRITICA)
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0].texto).toContain('- la pieza entera (grave, según el revisor): arranque flojo: el primer segundo es una fachada quieta → abrir con las manos en movimiento')
    expect(r.revisiones).toHaveLength(2)
    expect(r.enc.estado_del_motor.artefactos['guion'].version).toBe(2)
    expect(r.enc.estado_del_motor.vueltas[PASO_REVISAR_IMAGENES_CLAVE]).toBe(1)
    expect(r.enviados).toHaveLength(1)
    expect(fichasDe(r.enc, 'revision_imagen_clave')).toHaveLength(0)
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 ENCENDIDA y grave las dos veces: no hay lazo; a la segunda sigue al video con la crítica como ficha de SUGERENCIA (nunca bloquea)', async () => {
    const r = await recorrer(C, CON_CRITICA, () => GRAVE)
    expect(r.revisiones).toHaveLength(2)
    expect(r.avisos).toHaveLength(1)
    expect(r.enviados).toHaveLength(1)
    const f = fichasDe(r.enc, 'revision_imagen_clave')
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ gravedad: 'sugerencia' })
    expect(f[0].que).toContain('ya volvió una vez a la mesa')
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 ENCENDIDA y leve: el director TAMBIÉN la lee antes de pagar (D9); la etiqueta no cambia el camino: vuelve una vez y se filma UNA vez', async () => {
    const r = await recorrer(C, CON_CRITICA, (k) => (k === 0 ? LEVE : LIMPIA))
    expect(r.revisiones).toHaveLength(2)
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0].texto).toContain('- plano 2: toma un poco larga → cortar medio segundo')
    expect(r.avisos[0].texto).not.toContain('según el revisor')
    expect(r.enviados).toHaveLength(1)
    expect(fichasDe(r.enc, 'revision_imagen_clave')).toHaveLength(0)
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
})
