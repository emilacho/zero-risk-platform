/**
 * 29-dic · ORDEN de Emilio (CC3) · UN MODELO ESCUCHA LA PIEZA TERMINADA (Gemini, por el puerto `escuchar`) · diseño v2 🟢 CC6 06:52Z.
 * Diseño: `zr-vault/raw/evidencia/2026-12-29-gemini-escucha/DISENO-ESCUCHA-GEMINI-CC3.md`. Sin red y a US$ 0.
 *  · lo ve: la mirada recibe la sección «Lo que oyó…»; la jefatura, su contexto; si vuelve, el aviso a la mesa lleva las líneas;
 *  · lo lee: `leerEscucha` guarda lo que cumple y no inventa;
 *  · cada camino: encendido OK · apagado · ensayo · sin puerto · sin llave · tope 0 · video grande · error · no-JSON;
 *  · punta a punta por el MOTOR con proveedores falsos (no `dry_run`: en ensayo no hay cuadros y la mirada no corre).
 * `video_grabado` todavía no corre entero por el motor (su paso «mesa» no está registrado): se prueba su plantilla y el paso compartido.
 */
import { describe, expect, it } from 'vitest'
import { leerBriefCreativo } from '@/lib/cadena/brief-creativo'
import { leerConcepto, type InsumosDelConcepto } from '@/lib/cadena/conceptos'
import { escribirHoja, type FilaDeHoja, type InsumosDeLaHoja } from '@/lib/cadena/hoja'
import type { FormatosPorRed } from '@/lib/cadena/tipos'
import { costoReal, escucharConGemini, jsonDeLaRespuesta } from '@/lib/gemini/escuchar'
import { abrirEncargo } from '../orquestador'
import { ejecutarCodigoV, recibirVideo } from '../orquestador-video'
import { validarPlantilla } from '../plantilla'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import type { Encargo, Puertos, PuertoDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Paso, Plantilla } from '../tipos'
import {
  ARTEFACTO_DE_LA_ESCUCHA, CONTRATO_DE_LA_ESCUCHA, conEscucha, costoEstimadoDeLaEscucha, escuchaEncendida, escuchaLegible, leerEscucha, MAX_BYTES_DEL_VIDEO,
  PASO_ESCUCHAR_VIDEO, pasoDeLaEscucha, tareaDeLaEscucha,
} from '../video/escucha'
import { avisoDeLaMiradaALaMesa, instantesPorPlano, PASO_MIRAR_VIDEO, tareaDeLaMirada } from '../video/mirada'
import type { Plano } from '../video/guion'
import { jugar, type Turno } from './mesa-arnes'
import { FOTOS, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'
import { VIDEO_MESA_ANTES_DE_S2_3 as VIDEO_MESA } from './video-mesa-antes-de-s2-3'

const PLANOS: Plano[] = [
  { n: 1, desde: 0, hasta: 4, se_ve: 'la fachada', dice: 'Bienvenidos' },
  { n: 2, desde: 4, hasta: 12, se_ve: 'las manos', texto_en_pantalla: 'Hecho a mano' },
]
const OIDO = { observaciones: [{ segundo: 4, plano: 2, que_pasa: 'el subtítulo sale antes que la frase', campo: 'Texto en pantalla' }], se_entiende_la_voz: true, resumen: 'se oye bien salvo el subtítulo del plano 2' }

describe('el interruptor y la plantilla', () => {
  it('🔴 solo `true` exacto enciende', () => {
    expect(escuchaEncendida({ limites: { video: { escucha: true } } } as never)).toBe(true)
    for (const x of [undefined, 'true', 1, false, null]) expect(escuchaEncendida({ limites: { video: { escucha: x } } } as never)).toBe(false)
    expect(escuchaEncendida({ limites: {} } as never)).toBe(false)
  })
  it('🔴 `conEscucha` mete el paso justo después de `cuadros_video`, con tope 0, y baja el margen en 1 (el freno queda igual); dos veces = una', () => {
    const c = conEscucha(VIDEO_MESA)
    const claves = c.pasos.map((p) => p.clave)
    expect(claves.indexOf(PASO_ESCUCHAR_VIDEO)).toBe(claves.indexOf('cuadros_video') + 1)
    expect(claves.indexOf(PASO_MIRAR_VIDEO)).toBe(claves.indexOf(PASO_ESCUCHAR_VIDEO) + 1)
    expect(c.pasos.find((p) => p.clave === PASO_ESCUCHAR_VIDEO)!.tope_usd).toBe(0)
    expect(c.limites.margen).toBe(VIDEO_MESA.limites.margen - 1)
    expect(c.pasos.length + c.limites.margen).toBe(VIDEO_MESA.pasos.length + VIDEO_MESA.limites.margen)
    expect(conEscucha(c)).toBe(c)
    expect(validarPlantilla(c)).toEqual(validarPlantilla(VIDEO_MESA))
    const sin = { ...VIDEO_MESA, pasos: VIDEO_MESA.pasos.filter((p) => p.clave !== 'cuadros_video') }
    expect(conEscucha(sin)).toBe(sin)
  })
  it('🔴 en `video_grabado` va igual entre cuadros y mirada; la mirada sigue volviendo al EDITOR (`montar`), no a una mesa', () => {
    const c = conEscucha(VIDEO_GRABADO_BORRADOR)
    const claves = c.pasos.map((p) => p.clave)
    expect(claves.indexOf(PASO_ESCUCHAR_VIDEO)).toBe(claves.indexOf('cuadros_video') + 1)
    expect(c.pasos.find((p) => p.clave === PASO_MIRAR_VIDEO)!.vuelve_a?.paso).toBe('montar')
    // lo único que reclama la validación es lo que ya reclamaba (la mesa del grabado, sin construir)
    expect(validarPlantilla(c)).toEqual(validarPlantilla(VIDEO_GRABADO_BORRADOR))
  })
  it('el paso corre solo con cuadros y lee el video, el guion y los cuadros', () => {
    expect(pasoDeLaEscucha()).toMatchObject({ tipo: 'codigo', funcion: PASO_ESCUCHAR_VIDEO, condicion: { tipo: 'si_artefacto', artefacto: 'cuadros_video', campo: 'hay_cuadros', igual: true }, entrada: ['video', 'guion', 'cuadros_video'], salida_artefacto: ARTEFACTO_DE_LA_ESCUCHA })
  })
})

describe('el pedido y la respuesta (juzga el modelo)', () => {
  it('🔴 el pedido lleva los planos con lo que decían, la voz, el audio de la hoja y las medidas de ESTA pieza; pide el segundo y no pide gravedad', () => {
    const t = tareaDeLaEscucha({ planos: PLANOS, segundos: 12, red: 'instagram', formato: 'reel', contrato: CONTRATO_DE_LA_ESCUCHA, locucion: 'Bienvenidos. Hecho a mano.', audio_de_la_hoja: 'música suave', medidas: { arranque: null, saltos_por_plano: [], audio: { hay_audio: true, lufs: -15.2, pico_dbfs: -1.4, por_plano: [] } } as never })
    expect(t).toContain('- Plano 1 (0 s–4 s): la fachada · tenía que decir: «Bienvenidos»')
    expect(t).toContain('texto en pantalla: «Hecho a mano»')
    expect(t).toContain('## La voz en off aprobada\nBienvenidos. Hecho a mano.')
    expect(t).toContain('## El audio que pide la hoja\nmúsica suave')
    expect(t).toContain('## Lo que midió el código en esta pieza')
    expect(t).toContain('-15.2')
    expect(t).toContain('SEGUNDO')
    expect(t).toContain('No apruebes ni pongas gravedad')
    expect(t).toContain('"observaciones"')
    expect(tareaDeLaEscucha({ planos: [], segundos: 8, red: 'tiktok', formato: 'video', contrato: '' })).toContain('La pieza no tiene voz en off.')
  })
  it('🔴 `leerEscucha` guarda lo que cumple, descarta lo vacío o basura y no inventa', () => {
    expect(leerEscucha(OIDO)).toEqual({ ok: true, escucha: OIDO })
    const l = leerEscucha({ observaciones: [{ segundo: 'x', que_pasa: ' corte seco ' }, { que_pasa: '' }, 'basura', null, [1]], se_entiende_la_voz: 'sí' })
    expect(l).toEqual({ ok: true, escucha: { observaciones: [{ segundo: null, plano: null, que_pasa: 'corte seco' }], se_entiende_la_voz: null, resumen: '' } })
    // sin recorte: entran todas (no se recorta lo que lee un agente)
    expect((leerEscucha({ observaciones: Array.from({ length: 50 }, (_, i) => ({ que_pasa: `o${i}` })) }) as { escucha: { observaciones: unknown[] } }).escucha.observaciones).toHaveLength(50)
    expect(leerEscucha({ resumen: 'x' })).toMatchObject({ ok: false })
    expect(leerEscucha([])).toMatchObject({ ok: false })
    expect(leerEscucha('texto')).toMatchObject({ ok: false })
  })
  it('🔴 legible: con su segundo y su campo; dice que es dato y que decide el director', () => {
    const t = escuchaLegible(OIDO)
    expect(t).toContain('- segundo 4 · plano 2 · Texto en pantalla: el subtítulo sale antes que la frase')
    expect(t).toContain('quien decide es el director')
    expect(t).toContain('Resumen: se oye bien salvo el subtítulo del plano 2')
    expect(escuchaLegible({ observaciones: [], se_entiende_la_voz: false, resumen: '' })).toContain('la voz NO se entiende')
    expect(escuchaLegible(null)).toBe('')
  })
  it('🔴 la mirada recibe la sección solo si hay escucha; el aviso a la mesa la lleva aparte', () => {
    const base = { cuadros: [], planos: PLANOS, segundos: 12, brief_texto: 'x', red: 'instagram', formato: 'reel', contrato: '' }
    expect(tareaDeLaMirada({ ...base, escucha_texto: escuchaLegible(OIDO) }).task).toContain('## Lo que oyó un modelo que escuchó el video entero (DATO)\nTú solo ves cuadros quietos')
    expect(tareaDeLaMirada(base).task).not.toContain('Lo que oyó un modelo')
    expect(tareaDeLaMirada({ ...base, escucha_texto: '' }).task).not.toContain('Lo que oyó un modelo')
    const m = { coincide: false, orden_respetado: true, faltantes: [{ plano: 1, que_falta: 'no se ve la fachada' }], por_plano: [], para_la_mesa: '' }
    expect(avisoDeLaMiradaALaMesa(m, escuchaLegible(OIDO))).toContain('Lo que se oyó en la pieza terminada (dato; ustedes deciden si importa):\nUn modelo escuchó')
    expect(avisoDeLaMiradaALaMesa(m)).toBe(avisoDeLaMiradaALaMesa(m, ''))
  })
  it('la cota de costo crece con los segundos (precio de 2027, a propósito)', () => {
    expect(costoEstimadoDeLaEscucha(15)).toBeCloseTo((15 * 290 * 1.5 + 4000 * 7.5) / 1e6, 4)
    expect(costoEstimadoDeLaEscucha(60)).toBeLessThan(0.1)
    expect(costoEstimadoDeLaEscucha(-3)).toBe(costoEstimadoDeLaEscucha(0))
  })
})

describe('el adaptador de Gemini (fetch falso, sin red)', () => {
  const p = { video: Buffer.from('mp4'), tipo: 'video/mp4' as const, tarea: 'escucha', tope_usd: 0.1 }
  const resp = (status: number, cuerpo: unknown) => (async () => new Response(JSON.stringify(cuerpo), { status })) as unknown as typeof fetch
  const bueno = { candidates: [{ content: { parts: [{ text: '```json\n' + JSON.stringify(OIDO) + '\n```' }] } }], usageMetadata: { promptTokenCount: 4000, candidatesTokenCount: 300, thoughtsTokenCount: 100 }, modelVersion: 'gemini-x' }
  it('🔴 manda el video DENTRO del pedido, la llave en la cabecera (nunca en la dirección) y pide JSON; devuelve la respuesta y el costo real', async () => {
    const vistos: Array<{ url: string; init: RequestInit }> = []
    const f = (async (url: string, init: RequestInit) => { vistos.push({ url, init }); return new Response(JSON.stringify(bueno), { status: 200 }) }) as unknown as typeof fetch
    const r = await escucharConGemini(p, { llave: 'LLAVE-FALSA', modelo: null }, f)
    expect(r).toEqual({ ok: true, respuesta: OIDO, costo_usd: costoReal(bueno.usageMetadata), modelo: 'gemini-x' })
    expect(vistos[0].url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent')
    expect(vistos[0].url).not.toContain('LLAVE-FALSA')
    expect((vistos[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe('LLAVE-FALSA')
    const cuerpo = JSON.parse(String(vistos[0].init.body))
    expect(cuerpo.contents[0].parts[0]).toEqual({ inline_data: { mime_type: 'video/mp4', data: Buffer.from('mp4').toString('base64') } })
    expect(cuerpo.contents[0].parts[1]).toEqual({ text: 'escucha' })
    expect(cuerpo.generationConfig.responseMimeType).toBe('application/json')
    expect(costoReal(bueno.usageMetadata)).toBeCloseTo((4000 * 1.5 + 400 * 7.5) / 1e6, 8)
  })
  it('🔴 cada camino que no escucha dice por qué y no llama si no debe', async () => {
    let llamadas = 0
    const cuenta = (async () => { llamadas++; return new Response('{}') }) as unknown as typeof fetch
    expect(await escucharConGemini(p, { llave: '' }, cuenta)).toEqual({ ok: false, motivo: 'sin llave de Gemini (GEMINI_API_KEY)' })
    expect(await escucharConGemini({ ...p, tope_usd: 0 }, { llave: 'k' }, cuenta)).toMatchObject({ ok: false, motivo: expect.stringContaining('apagada') })
    expect(await escucharConGemini({ ...p, video: Buffer.alloc(MAX_BYTES_DEL_VIDEO + 1) }, { llave: 'k' }, cuenta)).toMatchObject({ ok: false, motivo: expect.stringContaining('admite 20 MB') })
    expect(llamadas).toBe(0)
    expect(await escucharConGemini(p, { llave: 'k' }, (async () => { throw new Error('caída') }) as unknown as typeof fetch)).toEqual({ ok: false, motivo: 'Gemini no respondió: Error' })
    expect(await escucharConGemini(p, { llave: 'k' }, resp(429, { error: { status: 'RESOURCE_EXHAUSTED', message: 'repite el pedido entero' } }))).toEqual({ ok: false, motivo: 'Gemini respondió 429 (RESOURCE_EXHAUSTED)' })
    // respondió 200 (y cobró) pero no sirve: lo dice con lo que contó el proveedor, para el libro
    expect(await escucharConGemini(p, { llave: 'k' }, resp(200, { candidates: [{ finishReason: 'SAFETY' }], usageMetadata: { promptTokenCount: 4000, candidatesTokenCount: 0 } }))).toEqual({ ok: false, motivo: 'Gemini no devolvió texto (SAFETY)', cobrado: true, costo_usd: costoReal({ promptTokenCount: 4000, candidatesTokenCount: 0 }) })
    expect(await escucharConGemini(p, { llave: 'k' }, resp(200, { candidates: [{ content: { parts: [{ text: 'hola' }] } }] }))).toEqual({ ok: false, motivo: 'la respuesta de Gemini no es JSON', cobrado: true, costo_usd: 0 })
    // un error HTTP no se marca como cobrado
    expect('cobrado' in (await escucharConGemini(p, { llave: 'k' }, resp(500, {})))).toBe(false)
    // sin conteo de fichas: costo 0 (el orquestador usa su cota)
    expect(await escucharConGemini(p, { llave: 'k' }, resp(200, { candidates: [{ content: { parts: [{ text: '{"observaciones":[]}' }] } }] }))).toEqual({ ok: true, respuesta: { observaciones: [] }, costo_usd: 0, modelo: 'gemini-flash-latest' })
    expect(jsonDeLaRespuesta('```\n{"a":1}\n```')).toEqual({ a: 1 })
  })
})

describe('el paso en ensayo y apagado (directo, sin motor)', () => {
  const paso: Paso = { ...pasoDeLaEscucha(), tope_usd: 0.1 }
  const enc = (dry_run: boolean, video?: Record<string, unknown>, mas: Record<string, unknown> = {}, gasto_usd = 0) => ({ dry_run, estado_del_motor: { pasos_ejecutados: 7, gasto_usd, fichas: [], vueltas: {}, artefactos: { encargo: { version: 1, datos: { brief: { texto: '', red: 'instagram', formato: 'reel' }, F: {} } }, ...(video ? { video: { version: 1, datos: video } } : {}), ...mas } } }) as unknown as Encargo
  const encendida = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video ?? {}), escucha: true } } } as Plantilla
  let llamadas = 0
  const P = { escuchar: async () => { llamadas++; return { ok: false as const, motivo: 'no' } }, descargar: async () => { llamadas++; return Buffer.from('x') } } as unknown as Puertos
  it('🔴 en ensayo no llama ni gasta: `hay_escucha: false, simulado: true`, sin ficha', async () => {
    const r = await ejecutarCodigoV(P, enc(true), encendida, paso)
    expect(r.res).toEqual({ costo_usd: 0, artefacto: { hay_escucha: false, simulado: true } })
    const s = await ejecutarCodigoV(P, enc(false, { video_url: 'https://v/1.mp4', simulado: true }), encendida, paso)
    expect(s.res.artefacto).toEqual({ hay_escucha: false, simulado: true })
    expect(llamadas).toBe(0)
  })
  it('🔴 (🟡 CC7 e3) la cota de la pieza pasa el tope del PASO: no llama, ficha con la cuenta', async () => {
    const antes = llamadas
    const P2 = { ...P, escuchar: async () => { llamadas++; return { ok: true as const, respuesta: { observaciones: [] }, costo_usd: 0.001, modelo: 'm' } } } as unknown as Puertos
    const corto = { ...paso, tope_usd: costoEstimadoDeLaEscucha(12) - 0.0001 }
    const r = await ejecutarCodigoV(P2, enc(false, { video_url: 'https://v/1.mp4' }, { cuadros_video: { version: 1, datos: { hay_cuadros: true, duracion_s: 12 } } }), encendida, corto)
    expect(llamadas).toBe(antes)
    expect(r.res.costo_usd).toBe(0)
    expect(r.res.fichas?.[0].que).toContain(`escuchar 12 s cuesta hasta US$ ${costoEstimadoDeLaEscucha(12)} y el paso admite US$ ${corto.tope_usd}`)
    // con un centavo de sobra, sí llama
    const r2 = await ejecutarCodigoV(P2, enc(false, { video_url: 'https://v/1.mp4' }, { cuadros_video: { version: 1, datos: { hay_cuadros: true, duracion_s: 12 } } }), encendida, { ...paso, tope_usd: costoEstimadoDeLaEscucha(12) + 0.01 })
    expect(llamadas).toBe(antes + 2) // descargar + escuchar
    expect((r2.res.artefacto as { hay_escucha: boolean }).hay_escucha).toBe(true)
  })
  it('🔴 (🟡 CC7 e4) el ENCARGO casi gastado: cuenta lo que le queda, no solo el tope del paso; no llama', async () => {
    const antes = llamadas
    const tope = Number(encendida.limites.tope_encargo_usd)
    const casi = enc(false, { video_url: 'https://v/1.mp4' }, { cuadros_video: { version: 1, datos: { hay_cuadros: true, duracion_s: 12 } } }, tope - 0.01)
    const r = await ejecutarCodigoV(P, casi, encendida, { ...paso, tope_usd: 5 })
    expect(llamadas).toBe(antes)
    expect(r.res.fichas?.[0].que).toContain('y el paso admite US$ 0.01')
  })
  it('🔴 (🟡 CC7 libro) Gemini cobró pero respondió sin texto o sin JSON: el gasto entra al libro (el real o la cota); un fallo sin cobro, no', async () => {
    const datos = { cuadros_video: { version: 1, datos: { hay_cuadros: true, duracion_s: 12 } } }
    const conCobro = (costo_usd: number) => ({ escuchar: async () => ({ ok: false as const, motivo: 'Gemini no devolvió texto (SAFETY)', cobrado: true as const, costo_usd }), descargar: async () => Buffer.from('x') }) as unknown as Puertos
    const real = await ejecutarCodigoV(conCobro(0.006), enc(false, { video_url: 'https://v/1.mp4' }, datos), encendida, paso)
    expect(real.gastos).toEqual([{ concepto: 'modelo', ref_tabla: null, ref_id: null, cost_usd: 0.006, base: 'usage' }])
    expect(real.res.costo_usd).toBe(0.006)
    expect(real.res.fichas?.[0]).toMatchObject({ gravedad: 'sugerencia' })
    const cota = await ejecutarCodigoV(conCobro(0), enc(false, { video_url: 'https://v/1.mp4' }, datos), encendida, paso)
    expect(cota.gastos).toEqual([{ concepto: 'modelo', ref_tabla: null, ref_id: null, cost_usd: costoEstimadoDeLaEscucha(12), base: 'estimado' }])
    const sinCobro = await ejecutarCodigoV({ escuchar: async () => ({ ok: false as const, motivo: 'Gemini respondió 500' }), descargar: async () => Buffer.from('x') } as unknown as Puertos, enc(false, { video_url: 'https://v/1.mp4' }, datos), encendida, paso)
    expect(sinCobro.gastos).toBeUndefined()
    expect(sinCobro.res.costo_usd).toBe(0)
  })
  it('🔴 apagada (sin `escucha: true`) no llama, no gasta y no deja ficha', async () => {
    const antes = llamadas
    const r = await ejecutarCodigoV(P, enc(false, { video_url: 'https://v/1.mp4' }), VIDEO_MESA, paso)
    expect(r.res.costo_usd).toBe(0)
    expect(r.res.fichas).toBeUndefined()
    expect((r.res.artefacto as { hay_escucha: boolean }).hay_escucha).toBe(false)
    expect(llamadas).toBe(antes)
  })
})

// ───────────────────────── punta a punta por el MOTOR (proveedores falsos; el arnés de `mirar-el-video.test.ts`)
const CLIENTE = { nombre: 'Restaurante de práctica', client: 'cli-restaurante', red: 'instagram', formato: 'reel', fila: 'F1-S1-ig-r1' }
const BRIEF = leerBriefCreativo([
  '## De qué parte del plan sale', 'Fase 1: «que la gente sepa lo que hacemos».', '## Insight', 'Nadie mira lo que no entiende.', '## Mensaje', 'Lo hacemos bien.',
  '## Objetivo', '30 consultas.', '- instagram: que miren · «escríbenos»', '## Tono', 'Cercano.', '## Obligatorios', '- vocabulario: hecho a mano', '- prohibido: delicioso',
  '## Faltantes', '- ninguno', '## Contradicciones plan vs manual', '- ninguna',
].join('\n'), { planTexto: '## Fase 1\nObjetivo: que la gente sepa lo que hacemos.', prohibidas: ['delicioso'] })
function parte(): string {
  const formatos: FormatosPorRed = { instagram: [{ formato: 'reel', produccion: 'espera_brazo', lead_dias: 5, max_por_dia: 2, familia: 'video_mesa' }] }
  const insC: InsumosDelConcepto = { fases: [{ clave: 'F1', semanas: 1 }], redes: [{ red: 'instagram', huecos_por_semana: 1 }], prohibidas: ['delicioso'], fotos: [FOTOS[0].id] }
  const concepto = leerConcepto([
    '## Gran idea  Hecho a mano · Noventa días mostrando el oficio', '## Cómo se ve  Luz cálida.', '## Capítulo F1 · Mostrar el oficio',
    'Qué cuenta: el oficio · Objetivo de la fase (cita): «que la gente sepa» · Cómo se ve en este capítulo: planos cerrados', '## Banco de ideas',
    `- C1-I01 · instagram · reel · las manos trabajando · mensaje: lo hacemos bien · gancho: el primer gesto · protagonista: las manos · serie: ninguna · foto:${FOTOS[0].id}`,
  ].join('\n'), insC)
  const fila: FilaDeHoja = { id: CLIENTE.fila, fecha: '2026-11-12', hora: '09:00', red: 'instagram', formato: 'reel', pilar: 'producto', tema: 'las manos trabajando', datos: [], fase: 'F1', idea_ref: 'C1-I01' }
  const ins: InsumosDeLaHoja = { client_name: CLIENTE.nombre, plan_id: '29d6daeb-a95a-4328-9c10-cf3cddc236f7', manual_version: 1, manual_id: 'man-1', hoy: '2026-10-31', lote_key: '2026-W46', brief: BRIEF, brief_id: 'brf-abc-v1', concepto, concepto_id: 'con-abc-v1', filas: [fila], formatos }
  return escribirHoja(ins).texto_md
}
const GUION = (citas: string) => [
  '## Plano 1 · 0–4 s', 'Se ve: la fachada del local con su letrero', 'Movimiento: acercamiento lento', 'Foto: ninguna',
  '## Plano 2 · 4–12 s', 'Se ve: unas manos trabajando el producto', 'Movimiento: cámara fija', 'Texto en pantalla: Hecho a mano', 'Foto: ninguna',
  '## Audio', 'ambiente, sin voz', '## Pie', 'Lo hacemos bien. Escríbenos.', '## Etiquetas', '#hechoamano', '## Citas', citas,
].join('\n')
const MIRADA_BIEN = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [{ plano: 1, se_ve: 'la fachada' }, { plano: 2, se_ve: 'manos' }], para_la_mesa: '' })
const MIRADA_MAL = JSON.stringify({ coincide: false, orden_respetado: true, faltantes: [{ plano: 1, que_falta: 'no se ve la fachada' }], por_plano: [{ plano: 1, se_ve: 'una calle' }], para_la_mesa: 'mostrar la fachada' })

/** la plantilla con la escucha ENCENDIDA (como la dejaría la migración de encendido, que es otra decisión de Emilio) */
const encendida = (tope = 0.1): Plantilla => {
  const c = conEscucha(VIDEO_MESA)
  return { ...c, limites: { ...c.limites, video: { ...(c.limites.video ?? {}), escucha: true } }, pasos: c.pasos.map((p) => (p.clave === PASO_ESCUCHAR_VIDEO ? { ...p, tope_usd: tope } : p)) }
}

async function recorrer(o: { plantilla: Plantilla; mirada: (k: number) => string; escuchar?: Puertos['escuchar'] | null; /** desde qué video (1, 2…) el sacador no devuelve cuadros */ sinCuadrosDesde?: number }) {
  const M = crearMemoria({ parte: parte(), plantilla: o.plantilla, fuentes: { fotos: FOTOS } })
  const MS = crearMesaEnMemoria()
  M.P.mesa = MS
  const brazo: PuertoDeVideo = {
    enviar: async () => ({ ok: true, request_id: 'req-1', status: 'queued', costo_estimado_usd: 2.12, simulado: false }),
    estado: async () => ({ ok: true, simulado: true }),
    cotizar: async () => ({ ok: true, costo_estimado_usd: 2.12, costo_lista_usd: 2.12 }),
  }
  M.P.video = brazo
  let sacadas = 0
  M.P.sacarCuadros = async (_b, planos) => (++sacadas >= (o.sinCuadrosDesde ?? Infinity) ? { duracion_s: 12, cuadros: [], causa: 'sin cuadros' } : { duracion_s: 12, cuadros: instantesPorPlano(planos, 12).map((x) => ({ ...x, bytes: Buffer.from(`jpg-${x.plano}`) })) })
  const escuchas: Array<{ bytes: number; tarea: string; tope_usd: number }> = []
  if (o.escuchar !== null) M.P.escuchar = o.escuchar ?? (async (p) => { escuchas.push({ bytes: p.video.length, tarea: p.tarea, tope_usd: p.tope_usd }); return { ok: true, respuesta: OIDO, costo_usd: 0.004, modelo: 'gemini-falso' } })
  const sobres: Array<{ contexto: Array<{ titulo: string; texto: string }> }> = []
  M.P.jefatura = async (s) => { sobres.push({ contexto: (s as unknown as { payload: { contexto?: Array<{ titulo: string; texto: string }> } }).payload?.contexto ?? [] }); return { estado: 'esperando', review_id: 'rev-1' } as never }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: CLIENTE.fila, dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE.client, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  let aportes = 0
  const miradas: Turno[] = []
  const turnos: Turno[] = []
  const responder = (t: Turno) => {
    if (t.paso === PASO_MIRAR_VIDEO) { miradas.push(t); return { texto: o.mirada(miradas.length - 1), costo_usd: 0.12 } }
    if (t.tipo === 'aportar') { aportes++; return { texto: `Aporte de ${t.agente}.` } }
    if (t.tipo === 'responder') return { texto: 'Entendido: rehago el guion.' }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION(Array.from({ length: aportes }, (_, i) => `A${i + 2} usé: lo tomé tal cual`).join('\n')) }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el oficio a mano.' }
    return undefined
  }
  let r = await jugar(M, id, a, responder)
  turnos.push(...r.turnos)
  for (let vez = 1; vez <= 3 && r.ultima.cuerpo.accion === 'esperar_brazo'; vez++) {
    const nBrazo = Number((r.ultima.cuerpo.turno as { n: number }).n)
    const tras = await recibirVideo(M.P, id, nBrazo, { ok: true, status: 'completed', video_url: `https://bucket.test/video-final-${vez}.mp4`, url_proveedor: null, costo_usd: 2.12, expires_at: null, copia: 'bucket', aviso: null })
    r = await jugar(M, id, tras, responder)
    turnos.push(...r.turnos)
  }
  const avisos = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'devuelve' && x.de === 'oficina-creativa')
  const enc = M.encargos.get(id)!
  return { M, enc, fin: r.ultima, escuchas, miradas, sobres, avisos, turnos, fichas: enc.estado_del_motor.fichas.filter((f) => f.donde === 'escucha' && f.estado === 'abierta') }
}
const TITULO_JEFATURA = 'Lo que oyó el modelo que escuchó el video'

describe('punta a punta por el motor · `video_mesa`', () => {
  it('🔴 coincide: escucha el video entero → la mirada lo recibe → nadie vuelve: lo lee la jefatura y queda una ficha de SUGERENCIA; el gasto entra al libro', async () => {
    const r = await recorrer({ plantilla: encendida(), mirada: () => MIRADA_BIEN })
    expect(r.escuchas).toHaveLength(1)
    expect(r.escuchas[0].tope_usd).toBe(0.1)
    expect(r.escuchas[0].tarea).toContain('Plano 2 (4 s–12 s): unas manos trabajando el producto')
    expect(r.escuchas[0].tarea).toContain('## El audio que pide la hoja\nambiente, sin voz')
    const art = r.enc.estado_del_motor.artefactos[ARTEFACTO_DE_LA_ESCUCHA].datos as Record<string, unknown>
    expect(art).toMatchObject({ hay_escucha: true, escucha: OIDO, modelo: 'gemini-falso', costo_usd: 0.004, del_video: 'https://bucket.test/video-final-1.mp4' })
    expect(r.miradas[0].task).toContain('## Lo que oyó un modelo que escuchó el video entero (DATO)')
    expect(r.miradas[0].task).toContain('segundo 4 · plano 2 · Texto en pantalla: el subtítulo sale antes que la frase')
    expect(r.avisos).toHaveLength(0)
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
    expect(r.sobres[0].contexto.find((x) => x.titulo === TITULO_JEFATURA)?.texto).toContain('el subtítulo sale antes que la frase')
    expect(r.fichas).toHaveLength(1)
    expect(r.fichas[0]).toMatchObject({ gravedad: 'sugerencia', origen: 'chequeo' })
    expect(r.fichas[0].que).toContain('el subtítulo sale antes que la frase')
    expect(r.M.gastos.some((g) => g.concepto === 'modelo' && Math.abs(g.cost_usd - 0.004) < 1e-9 && g.base === 'usage')).toBe(true)
  })
  it('🔴 NO coincide y cabe: el aviso a la mesa (el director) lleva lo que se oyó aparte; se escucha también el video nuevo y la jefatura recibe la escucha de ESE video', async () => {
    const r = await recorrer({ plantilla: encendida(), mirada: (k) => (k === 0 ? MIRADA_MAL : MIRADA_BIEN) })
    expect(r.avisos).toHaveLength(1)
    expect(r.avisos[0].texto).toContain('- plano 1: no se ve la fachada')
    expect(r.avisos[0].texto).toContain('Lo que se oyó en la pieza terminada (dato; ustedes deciden si importa):')
    expect(r.avisos[0].texto).toContain('el subtítulo sale antes que la frase')
    expect(r.turnos.find((t) => t.tipo === 'responder')!.task).toContain('el subtítulo sale antes que la frase')
    expect(r.escuchas).toHaveLength(2)
    expect((r.enc.estado_del_motor.artefactos[ARTEFACTO_DE_LA_ESCUCHA].datos as { del_video: string }).del_video).toBe('https://bucket.test/video-final-2.mp4')
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
    expect(r.sobres).toHaveLength(1)
    expect(r.sobres[0].contexto.some((x) => x.titulo === TITULO_JEFATURA)).toBe(true)
    // una sola ficha de la escucha (la de la última pasada reemplaza a la primera)
    expect(r.fichas).toHaveLength(1)
  })
  it('🔴 APAGADA (la plantilla de hoy): nadie escucha, nada cambia, sin ficha y sin sección', async () => {
    const r = await recorrer({ plantilla: VIDEO_MESA, mirada: () => MIRADA_BIEN })
    expect(r.escuchas).toHaveLength(0)
    expect(r.enc.estado_del_motor.artefactos[ARTEFACTO_DE_LA_ESCUCHA]).toBeUndefined()
    expect(r.miradas[0].task).not.toContain('Lo que oyó un modelo')
    expect(r.sobres[0].contexto.some((x) => x.titulo === TITULO_JEFATURA)).toBe(false)
    expect(r.fichas).toHaveLength(0)
  })
  it('🔴 con el paso pero sin `escucha: true` (tope 0, como lo deja `conEscucha`): no llama ni gasta, sin ficha', async () => {
    const r = await recorrer({ plantilla: conEscucha(VIDEO_MESA), mirada: () => MIRADA_BIEN })
    expect(r.escuchas).toHaveLength(0)
    expect(r.enc.estado_del_motor.artefactos[ARTEFACTO_DE_LA_ESCUCHA].datos).toMatchObject({ hay_escucha: false })
    expect(r.fichas).toHaveLength(0)
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 encendida con tope 0: no llama; ficha de sugerencia con la cuenta; la pieza sigue', async () => {
    const r = await recorrer({ plantilla: encendida(0), mirada: () => MIRADA_BIEN })
    expect(r.escuchas).toHaveLength(0)
    expect(r.fichas[0]).toMatchObject({ gravedad: 'sugerencia' })
    expect(r.fichas[0].que).toContain('nadie escuchó la pieza terminada: escuchar 12 s cuesta hasta US$')
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 sin puerto conectado, o el modelo falla, o responde basura: ficha de sugerencia con la causa; nunca bloquea ni cae el encargo', async () => {
    const sinPuerto = await recorrer({ plantilla: encendida(), mirada: () => MIRADA_BIEN, escuchar: null })
    expect(sinPuerto.fichas[0].que).toContain('el modelo que escucha no está conectado en este entorno')
    const falla = await recorrer({ plantilla: encendida(), mirada: () => MIRADA_BIEN, escuchar: async () => ({ ok: false, motivo: 'sin llave de Gemini (GEMINI_API_KEY)' }) })
    expect(falla.fichas[0].que).toContain('sin llave de Gemini (GEMINI_API_KEY)')
    const basura = await recorrer({ plantilla: encendida(), mirada: () => MIRADA_BIEN, escuchar: async () => ({ ok: true, respuesta: { nada: 1 }, costo_usd: 0, modelo: 'm' }) })
    expect(basura.fichas[0].que).toContain('no trae la lista «observaciones»')
    // lo que costó (sin conteo del proveedor) entra al libro con la cota
    expect(basura.M.gastos.some((g) => g.concepto === 'modelo' && g.base === 'estimado' && g.cost_usd === costoEstimadoDeLaEscucha(12))).toBe(true)
    for (const x of [sinPuerto, falla, basura]) {
      expect(x.fichas[0].gravedad).toBe('sugerencia')
      expect(x.enc.estado).not.toBe('fallido')
      expect(x.fin.cuerpo.accion).toBe('esperar_jefatura')
      expect(x.miradas[0].task).not.toContain('Lo que oyó un modelo')
    }
  })
  it('🔴 la escucha de una pasada ANTERIOR no vale: si el video nuevo no se pudo escuchar, ni la mirada ni la jefatura reciben lo del video viejo', async () => {
    let k = 0
    const r = await recorrer({ plantilla: encendida(), mirada: (i) => (i === 0 ? MIRADA_MAL : MIRADA_BIEN), escuchar: async () => (k++ === 0 ? { ok: true, respuesta: OIDO, costo_usd: 0.004, modelo: 'm' } : { ok: false, motivo: 'Gemini respondió 503' }) })
    expect(r.avisos).toHaveLength(1)
    expect(r.miradas).toHaveLength(2)
    expect(r.miradas[0].task).toContain('Lo que oyó un modelo')
    expect(r.miradas[1].task).not.toContain('Lo que oyó un modelo')
    expect(r.sobres[0].contexto.some((x) => x.titulo === TITULO_JEFATURA)).toBe(false)
    expect(r.fichas).toHaveLength(1)
    expect(r.fichas[0].que).toContain('Gemini respondió 503')
  })
  it('🔴 si el video nuevo no tiene cuadros, el paso no corre y el artefacto viejo queda: la jefatura NO recibe lo oído del video viejo', async () => {
    const r = await recorrer({ plantilla: encendida(), mirada: () => MIRADA_MAL, sinCuadrosDesde: 2 })
    expect(r.avisos).toHaveLength(1)
    expect(r.escuchas).toHaveLength(1)
    // el artefacto de la escucha sigue siendo el del video 1
    expect((r.enc.estado_del_motor.artefactos[ARTEFACTO_DE_LA_ESCUCHA].datos as { del_video: string }).del_video).toBe('https://bucket.test/video-final-1.mp4')
    expect(r.fin.cuerpo.accion).toBe('esperar_jefatura')
    expect(r.sobres[0].contexto.some((x) => x.titulo === TITULO_JEFATURA)).toBe(false)
  })
})
