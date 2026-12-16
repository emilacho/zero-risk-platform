import { describe, expect, it } from 'vitest'
import {
  armarTranscripcion, cuerpoDelDerivado, frasesDePalabras, transcribirClip, COBERTURA_MINIMA, ESPERA_MAX_DEL_OIDO_MS, PALABRAS_OIDAS_PARA_MEDIR_COBERTURA, FRASE_MAX_S, MOTOR_DE_LA_TRANSCRIPCION, PAUSA_QUE_CIERRA_FRASE_S, VERSION_DE_LA_TRANSCRIPCION,
} from '../video/transcripcion-de-clips'

const VIDEO = '11111111-2222-4333-8444-555555555555'
const CLIENTE = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const HUELLA = 'ab'.repeat(32)
const clip = (o: Partial<Parameters<typeof armarTranscripcion>[0]> = {}) => ({ video_id: VIDEO, huella_del_original: HUELLA, idioma: 'es', duracion_s: 20, tiene_audio: true, ...o })
// la forma cruda del oído (whisper.cpp con detector: una palabra por segmento, con start/end)
const w = (word: string, start: number, end: number) => ({ word, start, end })

describe('S4 · transcripción con tiempos · frases', () => {
  it('corta en una pausa ≥ 0,6 s y no en una más corta', () => {
    const f = frasesDePalabras([
      { texto: 'Oye', desde: 1.95, hasta: 2.2 }, { texto: 'hermano', desde: 2.3, hasta: 2.7 },
      { texto: 'mira', desde: 2.7 + PAUSA_QUE_CIERRA_FRASE_S, hasta: 3.6 }, { texto: 'esto', desde: 3.6 + 0.59, hasta: 4.5 },
    ])
    expect(f.map((x) => x.texto)).toEqual(['Oye hermano', 'mira esto'])
    expect(f[0]).toEqual({ desde: 1.95, hasta: 2.7, texto: 'Oye hermano' })
  })

  it('corta después de un punto, «?», «!» o «…»', () => {
    const f = frasesDePalabras([
      { texto: '¿Qué', desde: 0, hasta: 0.2 }, { texto: 'tal?', desde: 0.2, hasta: 0.4 },
      { texto: 'Bien.', desde: 0.4, hasta: 0.6 }, { texto: '¡Vamos!', desde: 0.6, hasta: 0.8 }, { texto: 'ya…', desde: 0.8, hasta: 1 }, { texto: 'listo', desde: 1, hasta: 1.2 },
    ])
    expect(f.map((x) => x.texto)).toEqual(['¿Qué tal?', 'Bien.', '¡Vamos!', 'ya…', 'listo'])
  })

  it('una frase nunca pasa de 12 s: se cierra en la palabra que la cruzaría', () => {
    const palabras = Array.from({ length: 30 }, (_, i) => ({ texto: `p${i}`, desde: i * 0.5, hasta: i * 0.5 + 0.45 }))
    const f = frasesDePalabras(palabras)
    expect(f.length).toBeGreaterThan(1)
    for (const x of f) expect(x.hasta - x.desde).toBeLessThanOrEqual(FRASE_MAX_S)
    expect(f.map((x) => x.texto).join(' ')).toBe(palabras.map((p) => p.texto).join(' '))
  })
})

describe('S4 · transcripción con tiempos · transcripcion.v1', () => {
  it('arma el contrato acordado con CC1: palabras y frases con 2 decimales, texto oído, motor y lo medido por ffprobe', () => {
    const r = armarTranscripcion(clip({ duracion_s: 20.4567 }), {
      palabras: [w('Oye', 1.954, 2.2), w('hermano.', 2.3, 2.71), w('El', 3.5, 3.6), w('encebollado', 3.6, 4.333)],
      inicio_de_voz: 1.954, texto_oido: '  Oye hermano. El encebollado de la casa.  ', avisos: [],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const t = r.transcripcion
    expect(t.version).toBe(VERSION_DE_LA_TRANSCRIPCION)
    expect(t.motor).toBe(MOTOR_DE_LA_TRANSCRIPCION)
    expect(t.duracion_s).toBe(20.46)
    expect(t.tiene_audio).toBe(true)
    expect(t.inicio_de_voz).toBe(1.95)
    expect(t.palabras).toEqual([
      { desde: 1.95, hasta: 2.2, texto: 'Oye' }, { desde: 2.3, hasta: 2.71, texto: 'hermano.' },
      { desde: 3.5, hasta: 3.6, texto: 'El' }, { desde: 3.6, hasta: 4.33, texto: 'encebollado' },
    ])
    expect(t.transcripcion).toEqual([{ desde: 1.95, hasta: 2.71, texto: 'Oye hermano.' }, { desde: 3.5, hasta: 4.33, texto: 'El encebollado' }])
    // el texto oído es la referencia: va tal cual (sin espacios de borde), aunque tenga palabras que las de tiempo perdieron
    expect(t.texto_oido).toBe('Oye hermano. El encebollado de la casa.')
    expect(t.avisos).toEqual([])
  })

  it('las palabras fuera del clip o sin tiempo no entran, con aviso (nunca se inventan)', () => {
    const r = armarTranscripcion(clip({ duracion_s: 5 }), { palabras: [w('hola', 1, 1.4), w('sin', NaN, 2), w('tarde', 6, 6.5)], inicio_de_voz: null })
    expect(r.ok && r.transcripcion.palabras.map((p) => p.texto)).toEqual(['hola'])
    expect(r.ok && r.transcripcion.avisos.join(' ')).toMatch(/2 palabra\(s\)/)
    // sin inicio del oído, el inicio es la primera palabra
    expect(r.ok && r.transcripcion.inicio_de_voz).toBe(1)
  })

  it('un clip sin voz NO es un error: listas vacías, inicio null y un aviso', () => {
    for (const [c, oido] of [
      [clip({ tiene_audio: false }), null],
      [clip(), null],
      [clip(), { palabras: [], inicio_de_voz: null, avisos: ['palabras: no_words'] }],
      [clip(), { palabras: null, inicio_de_voz: null }],
    ] as Array<[ReturnType<typeof clip>, Parameters<typeof armarTranscripcion>[1]]>) {
      const r = armarTranscripcion(c, oido)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      expect(r.transcripcion.transcripcion).toEqual([])
      expect(r.transcripcion.palabras).toEqual([])
      expect(r.transcripcion.inicio_de_voz).toBeNull()
      expect(r.transcripcion.avisos.length).toBeGreaterThan(0)
    }
    const sinAudio = armarTranscripcion(clip({ tiene_audio: false }), { palabras: [w('fantasma', 1, 2)], inicio_de_voz: 1 })
    expect(sinAudio.ok && sinAudio.transcripcion.palabras).toEqual([])
  })

  it('datos del clip mal formados SÍ son error del llamador', () => {
    const r = armarTranscripcion(clip({ video_id: 'x', huella_del_original: 'no', idioma: 'esp', duracion_s: 0 }), null)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errores.length).toBe(4)
  })
})

describe('S4 · transcripción con tiempos · el cuerpo para la puerta derivado-de-clip', () => {
  it('tipo transcripcion, el JSON entero en texto, la huella del original y quién lo sacó', () => {
    const r = armarTranscripcion(clip(), { palabras: [w('hola', 1, 1.4)], inicio_de_voz: 1 })
    if (!r.ok) throw new Error('esperaba ok')
    const b = cuerpoDelDerivado(r.transcripcion, { client_id: CLIENTE, dry_run: true })
    expect(b).toMatchObject({ client_id: CLIENTE, video_id: VIDEO, tipo_derivado: 'transcripcion', huella_del_original: HUELLA, sacado_por: { oficina: 'estudio', agente: 'oido-e2' }, dry_run: true })
    expect(JSON.parse(String(b.texto))).toEqual(r.transcripcion)
    expect(b).not.toHaveProperty('workflow_id')
    const real = cuerpoDelDerivado(r.transcripcion, { client_id: CLIENTE, dry_run: false, workflow_id: 'wf', workflow_execution_id: 'ex' })
    expect(real).toMatchObject({ dry_run: false, workflow_id: 'wf', workflow_execution_id: 'ex' })
  })
})

describe('S4 · transcribirClip · el oído de E2 por el puerto de la composición (US$ 0)', () => {
  const c = { ...clip(), nombre: 'toma-1.mp4', url: 'https://abcd.supabase.co/storage/v1/object/public/oficina/toma-1.mp4' }
  const sinEsperar = async () => {}
  const oido = (estados: Array<unknown>, espia: unknown[] = []) => {
    let i = 0
    return {
      analizar: async (p: unknown) => { espia.push(p); return { ok: true as const, id: 'a1' } },
      analisis: async () => estados[Math.min(i++, estados.length - 1)] as never,
    }
  }
  const listo = { ok: true, estado: 'listo', error: null, resultado: { palabras: [w('hola', 1, 1.4)], inicio_de_voz: 1, texto_oido: 'hola' } }

  it('pide la voz del clip con su idioma y el vocabulario, espera en fila y arma transcripcion.v1', async () => {
    const espia: unknown[] = []
    const r = await transcribirClip(oido([{ ok: true, estado: 'en_fila', error: null, resultado: null }, { ok: false, error: '503', reintentar: true }, listo], espia), c, { vocabulario: ['Náufrago'], esperar: sinEsperar })
    expect(espia).toEqual([{ voz: { nombre: 'toma-1.mp4', url: c.url }, musica: null, idioma: 'es', vocabulario: ['Náufrago'] }])
    expect(r.ok && r.transcripcion.palabras).toEqual([{ desde: 1, hasta: 1.4, texto: 'hola' }])
  })
  it('un clip sin audio no va al oído: sale sin voz, sin error', async () => {
    const espia: unknown[] = []
    const r = await transcribirClip(oido([listo], espia), { ...c, tiene_audio: false }, { esperar: sinEsperar })
    expect(espia).toEqual([])
    expect(r.ok && r.transcripcion.palabras).toEqual([])
  })
  it('datos del clip mal formados: no se pide nada al oído', async () => {
    const espia: unknown[] = []
    const r = await transcribirClip(oido([listo], espia), { ...c, huella_del_original: 'x' }, { esperar: sinEsperar })
    expect(espia).toEqual([])
    expect(r.ok).toBe(false)
  })
  it('lo que falla vuelve con el motivo, nunca lanza ni inventa', async () => {
    const fallido = await transcribirClip(oido([{ ok: true, estado: 'fallido', error: 'whisper 1', resultado: null }]), c, { esperar: sinEsperar })
    expect(fallido).toEqual({ ok: false, error: 'el oído falló: whisper 1' })
    const sinRemedio = await transcribirClip(oido([{ ok: false, error: '401', reintentar: false }]), c, { esperar: sinEsperar })
    expect(sinRemedio).toEqual({ ok: false, error: 'no se pudo consultar al oído: 401' })
    const noToma = await transcribirClip({ analizar: async () => ({ ok: false as const, error: 'host', reintentar: false }), analisis: async () => listo as never }, c, { esperar: sinEsperar })
    expect(noToma).toEqual({ ok: false, error: 'el oído no tomó el clip: host' })
    const lanza = await transcribirClip({ analizar: async () => { throw new Error('red') }, analisis: async () => listo as never }, c, { esperar: sinEsperar })
    expect(lanza).toEqual({ ok: false, error: 'el oído no respondió: red' })
  })
  it('si el oído no termina a tiempo, corta con el motivo', async () => {
    let t = 0
    const r = await transcribirClip(oido([{ ok: true, estado: 'rindiendo', error: null, resultado: null }]), c, { esperar: async () => { t += 60_000 }, ahora: () => t, maxEsperaMs: 120_000 })
    expect(r).toEqual({ ok: false, error: 'el oído no terminó a tiempo' })
  })
})

/** 16-dic · 🟡 de CC6 a #1367: los 5 mutantes que sobrevivían (t2, t6, t10, t20, t27) */
describe('S4 · transcripción · lo que la certificación pidió fijar', () => {
  const c = { ...clip(), nombre: 'toma-1.mp4', url: 'https://abcd.supabase.co/storage/v1/object/public/oficina/toma-1.mp4' }
  const listo = { ok: true, estado: 'listo', error: null, resultado: { palabras: [w('hello', 1, 1.4)], inicio_de_voz: 1, texto_oido: 'hello' } }
  it('t2 · la pausa que cierra frase es 0,6 s (lo acordado con CC1), con números escritos a mano', () => {
    expect(PAUSA_QUE_CIERRA_FRASE_S).toBe(0.6)
    const f = frasesDePalabras([{ texto: 'uno', desde: 0, hasta: 1 }, { texto: 'dos', desde: 1.6, hasta: 2 }, { texto: 'tres', desde: 2.59, hasta: 3 }])
    expect(f.map((x) => x.texto)).toEqual(['uno', 'dos tres'])
  })
  it('t6 · la huella viaja en minúsculas aunque llegue en MAYÚSCULAS', () => {
    const r = armarTranscripcion(clip({ huella_del_original: HUELLA.toUpperCase() }), { palabras: [w('hola', 1, 1.4)], inicio_de_voz: 1 })
    expect(r.ok && r.transcripcion.huella_del_original).toBe(HUELLA)
  })
  it('t10 · un tiene_audio que no es booleano (p. ej. «true» como texto desde un nodo) es error del llamador', () => {
    const r = armarTranscripcion({ ...clip(), tiene_audio: 'true' as unknown as boolean }, null)
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errores).toEqual(['tiene_audio: true o false (lo mide ffprobe)'])
  })
  it('t20 · sin tope propio, se espera al oído 9 min (el servicio corta a los 8) y no más', async () => {
    expect(ESPERA_MAX_DEL_OIDO_MS).toBe(9 * 60 * 1000)
    let t = 0
    const oidoLento = { analizar: async () => ({ ok: true as const, id: 'a1' }), analisis: async () => ({ ok: true, estado: 'rindiendo', error: null, resultado: null }) as never }
    const r = await transcribirClip(oidoLento, c, { esperar: async () => { t += 30_000 }, ahora: () => t })
    expect(r).toEqual({ ok: false, error: 'el oído no terminó a tiempo' })
    expect(t).toBeGreaterThanOrEqual(9 * 60 * 1000)
    expect(t).toBeLessThan(9 * 60 * 1000 + 60_000)
  })
  it('t27 · el pedido al oído lleva el idioma DEL CLIP (un clip en inglés no se oye como español)', async () => {
    const espia: unknown[] = []
    const r = await transcribirClip({ analizar: async (p: unknown) => { espia.push(p); return { ok: true as const, id: 'a1' } }, analisis: async () => listo as never }, { ...c, idioma: 'en' }, { esperar: async () => {} })
    expect(espia).toEqual([{ voz: { nombre: 'toma-1.mp4', url: c.url }, musica: null, idioma: 'en' }])
    expect(r.ok && r.transcripcion.idioma).toBe('en')
  })
})

/** 16-dic (CC3 · GO de Lenovo) · el umbral del detector viaja al oído; el aviso de cobertura baja */
describe('16-dic · oído · umbral del detector y cobertura', () => {
  const c = { ...clip(), nombre: 'toma-1.mp4', url: 'https://abcd.supabase.co/storage/v1/object/public/oficina/toma-1.mp4' }
  const listo = { ok: true, estado: 'listo', error: null, resultado: { palabras: [w('hola', 1, 1.4)], inicio_de_voz: 1, texto_oido: 'hola' } }
  // n palabras con tiempo; el texto oído trae `oidas` palabras
  const oido = (n: number, oidas: number) => ({ palabras: Array.from({ length: n }, (_, i) => w(`p${i}`, i * 0.5, i * 0.5 + 0.4)), inicio_de_voz: 0, texto_oido: Array.from({ length: oidas }, (_, i) => `p${i}`).join(' ') })
  const avisosDe = (n: number, oidas: number) => { const r = armarTranscripcion(clip(), oido(n, oidas)); if (!r.ok) throw new Error('debía armar'); return r.transcripcion.avisos }
  it('el umbral llega al pedido solo si se da (sin él, el pedido es el de antes)', async () => {
    const espia: unknown[] = []
    const S = { analizar: async (p: unknown) => { espia.push(p); return { ok: true as const, id: 'a1' } }, analisis: async () => listo as never }
    await transcribirClip(S, c, { esperar: async () => {}, umbralVad: 0.35 })
    await transcribirClip(S, c, { esperar: async () => {} })
    expect(espia).toEqual([
      { voz: { nombre: 'toma-1.mp4', url: c.url }, musica: null, idioma: 'es', umbral_vad: 0.35 },
      { voz: { nombre: 'toma-1.mp4', url: c.url }, musica: null, idioma: 'es' },
    ])
  })
  it('los números: 0,8 y desde 10 palabras oídas', () => {
    expect(COBERTURA_MINIMA).toBe(0.8)
    expect(PALABRAS_OIDAS_PARA_MEDIR_COBERTURA).toBe(10)
  })
  it('cobertura baja: 7 de 10 (70 %) avisa, con los números; 8 de 10 (80 %) no', () => {
    expect(avisosDe(7, 10)).toEqual(['cobertura baja: 7 de 10 palabras oídas tienen tiempo (70 %); lo que se oyó sin tiempo no se puede cortar'])
    expect(avisosDe(8, 10)).toEqual([])
  })
  it('con menos de 10 palabras oídas no se mide (9 oídas, 1 con tiempo: sin aviso); sin texto oído, tampoco', () => {
    expect(avisosDe(1, 9)).toEqual([])
    const r = armarTranscripcion(clip(), { ...oido(1, 0), texto_oido: null })
    expect(r.ok && r.transcripcion.avisos).toEqual([])
  })
  it('cuenta palabras, no signos sueltos ni espacios dobles («—», «¿», «…» no son palabras)', () => {
    const r = armarTranscripcion(clip(), { ...oido(9, 0), texto_oido: 'p0  p1 — p2 ¿ p3 p4 … p5 p6 p7 p8 p9 p10' })
    expect(r.ok && r.transcripcion.avisos).toEqual([]) // 9 de 11 = 82 %
    const r2 = armarTranscripcion(clip(), { ...oido(8, 0), texto_oido: 'p0  p1 — p2 ¿ p3 p4 … p5 p6 p7 p8 p9 p10' })
    expect(r2.ok && r2.transcripcion.avisos).toEqual(['cobertura baja: 8 de 11 palabras oídas tienen tiempo (73 %); lo que se oyó sin tiempo no se puede cortar'])
  })
  it('el aviso no reemplaza los del oído: se suma al final', () => {
    const r = armarTranscripcion(clip(), { ...oido(2, 20), avisos: ['del oído'] })
    expect(r.ok && r.transcripcion.avisos).toEqual(['del oído', 'cobertura baja: 2 de 20 palabras oídas tienen tiempo (10 %); lo que se oyó sin tiempo no se puede cortar'])
  })
})
