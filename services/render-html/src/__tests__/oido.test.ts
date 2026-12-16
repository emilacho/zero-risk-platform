/**
 * 10-dic · el OÍDO (CC4 · encargo «subtítulos: los hace el agente») · reglas puras. Sin red y sin whisper: los JSON de prueba son copias recortadas
 * de lo que devolvió whisper.cpp `large-v3-turbo` con el reel 2 de prueba (las dos pasadas, 10-dic).
 */
import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { argumentosDelOido, argumentosDelWav, inicioDeVoz, planDelOido, leerPalabrasConTiempo, leerTextoOido, limpiarVocabulario, MODELO_DEL_OIDO, PROMPT_MAX_CARACTERES, promptDelVocabulario, RUTAS_DEL_OIDO, UMBRAL_VAD_MAX, UMBRAL_VAD_MIN, VOCABULARIO_MAX } from '../oido'
import { analizar, validarPedidoDeAnalisis, type HerramientasDelAnalisis } from '../analisis'
import { hostsPermitidos } from '../logica'

// pasada 1 (detector de voz + una palabra por segmento): el primer segmento viene vacío; los tiempos son los del archivo (ms)
const PASADA_1 = JSON.stringify({ transcription: [
  { text: '', offsets: { from: 1920, to: 2020 } },
  { text: ' Oye,', offsets: { from: 1950, to: 2140 } },
  { text: ' ¿y', offsets: { from: 2140, to: 2240 } },
  { text: ' cómo', offsets: { from: 2220, to: 2450 } },
  { text: ' están', offsets: { from: 2450, to: 2650 } },
] })
// pasada 2 (sin detector): el texto de corrido
const PASADA_2 = JSON.stringify({ transcription: [
  { text: ' Oye, y ¿cómo están las olas por allá?', offsets: { from: 0, to: 3500 } },
  { text: ' Acá el sol y el mar está increíble.', offsets: { from: 3500, to: 5800 } },
] })

describe('10-dic · el oído · modelo y argumentos', () => {
  it('large-v3-turbo multilingüe (nunca «.en»), con su detector de voz; las rutas son las del Dockerfile', () => {
    expect(MODELO_DEL_OIDO).toBe('large-v3-turbo')
    expect(RUTAS_DEL_OIDO.modelo).toBe('/opt/whisper/models/ggml-large-v3-turbo.bin')
    expect(RUTAS_DEL_OIDO.detector).toBe('/opt/whisper/models/ggml-silero-v6.2.0.bin')
    expect(RUTAS_DEL_OIDO.modelo).not.toMatch(/\.en\.bin$/)
  })
  it('pasada 1: detector de voz y una palabra por segmento; pasada 2: sin ellos. El prompt va solo si hay', () => {
    const base = { wav: '/t/voz.wav', salida: '/t/x', idioma: 'es', hilos: 4 }
    const a = argumentosDelOido({ ...base, prompt: 'Náufrago, Guayaquil.', conTiempos: true })
    expect(a).toEqual(['--model', RUTAS_DEL_OIDO.modelo, '--language', 'es', '--threads', '4', '--output-json-full', '--output-file', '/t/x', '--no-prints',
      '--vad', '--vad-model', RUTAS_DEL_OIDO.detector, '--max-len', '1', '--split-on-word', '--prompt', 'Náufrago, Guayaquil.', '/t/voz.wav'])
    const b = argumentosDelOido({ ...base, prompt: '', conTiempos: false })
    expect(b).not.toContain('--vad')
    expect(b).not.toContain('--max-len')
    expect(b).not.toContain('--prompt')
    expect(b[b.length - 1]).toBe('/t/voz.wav')
  })
  it('el wav: mono, 16 kHz, PCM, sin video', () => {
    expect(argumentosDelWav('/t/u.mp4', '/t/v.wav')).toEqual(['-hide_banner', '-loglevel', 'error', '-y', '-i', '/t/u.mp4', '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', '/t/v.wav'])
  })
})

describe('10-dic · el oído · vocabulario y prompt', () => {
  it('limpia: solo textos, sin comillas ni saltos, sin repetidos (mayúsculas aparte), ni vacíos ni larguísimos; conserva el orden', () => {
    expect(limpiarVocabulario(['Náufrago', 'náufrago', ' Guayaquil\n', 'di "hola"', '', 7, 'x'.repeat(61), 'delivery'])).toEqual(['Náufrago', 'Guayaquil', 'di hola', 'delivery'])
    expect(limpiarVocabulario('Náufrago')).toEqual([])
    expect(limpiarVocabulario(Array.from({ length: VOCABULARIO_MAX + 5 }, (_, i) => `p${i}`))).toHaveLength(VOCABULARIO_MAX)
  })
  it('el prompt junta palabras ENTERAS hasta el tope (nunca media palabra) y cierra con punto; sin vocabulario, vacío', () => {
    expect(promptDelVocabulario(['Náufrago', 'Guayaquil'])).toBe('Náufrago, Guayaquil.')
    expect(promptDelVocabulario([])).toBe('')
    const largo = Array.from({ length: 200 }, (_, i) => `palabra${i}`)
    const p = promptDelVocabulario(largo)
    expect(p.length).toBeLessThanOrEqual(PROMPT_MAX_CARACTERES + 1)
    for (const w of p.replace(/\.$/, '').split(', ')) expect(largo).toContain(w)
  })
  it('el pedido de análisis acepta el vocabulario y lo limpia', () => {
    const HOSTS = hostsPermitidos('abc.supabase.co')
    const voz = { nombre: 'unido.mp4', url: 'https://abc.supabase.co/storage/v1/object/public/oficina/x/unido.mp4' }
    expect(validarPedidoDeAnalisis({ voz, vocabulario: ['Náufrago', 'náufrago', 3] }, HOSTS)).toMatchObject({ ok: true, valor: { vocabulario: ['Náufrago'] } })
  })
})

describe('10-dic · el oído · el plan que corre analisis.ts (a1, a3 y a4 de CC6)', () => {
  const plan = (vocabulario: string[] = ['Náufrago', 'Guayaquil'], env: Record<string, string | undefined> = {}) =>
    planDelOido({ entrada: '/t/unido.mp4', carpeta: '/t', idioma: 'es', vocabulario, env })
  const valor = (a: string[], op: string) => (a.includes(op) ? a[a.indexOf(op) + 1] : undefined)
  it('primero el wav; la pasada 1 CON detector y una palabra por segmento; la pasada 2 SIN detector', () => {
    const p = plan()
    expect(p.wav).toEqual({ programa: 'ffmpeg', args: argumentosDelWav('/t/unido.mp4', join('/t', 'voz.wav')) })
    expect(p.conTiempos.args).toEqual(expect.arrayContaining(['--vad', '--vad-model', RUTAS_DEL_OIDO.detector, '--max-len', '1', '--split-on-word']))
    for (const op of ['--vad', '--vad-model', '--max-len', '--split-on-word']) expect(p.texto.args).not.toContain(op)
    expect(p.conTiempos.json).toBe(join('/t', 'con-tiempos.json'))
    expect(p.texto.json).toBe(join('/t', 'texto.json'))
    expect(p.conTiempos.args.at(-1)).toBe(join('/t', 'voz.wav'))
    expect(p.texto.args.at(-1)).toBe(join('/t', 'voz.wav'))
  })
  it('el vocabulario llega como --prompt a LAS DOS pasadas; sin vocabulario no hay --prompt', () => {
    const p = plan()
    expect(valor(p.conTiempos.args, '--prompt')).toBe('Náufrago, Guayaquil.')
    expect(valor(p.texto.args, '--prompt')).toBe('Náufrago, Guayaquil.')
    expect(plan([]).conTiempos.args).not.toContain('--prompt')
    expect(plan([]).texto.args).not.toContain('--prompt')
  })
  it('ejecutable, ffmpeg e hilos del entorno; si no, los de la imagen y 4 hilos', () => {
    const p = plan([], { OIDO_CLI: '/x/whisper', FFMPEG_PATH: '/x/ffmpeg', OIDO_HILOS: '8' })
    expect(p.wav.programa).toBe('/x/ffmpeg')
    expect(p.conTiempos.programa).toBe('/x/whisper')
    expect(valor(p.texto.args, '--threads')).toBe('8')
    expect(plan().conTiempos.programa).toBe(RUTAS_DEL_OIDO.cli)
    expect(valor(plan([], { OIDO_HILOS: 'muchos' }).conTiempos.args, '--threads')).toBe('4')
  })
  it('el inicio de la voz es el start de la primera palabra de la pasada 1; sin palabras, null', () => {
    expect(inicioDeVoz(leerPalabrasConTiempo(PASADA_1))).toBe(1.95)
    expect(inicioDeVoz([])).toBeNull()
    expect(inicioDeVoz(null)).toBeNull()
  })
})

describe('10-dic · el oído · lectura de lo que devuelve whisper', () => {
  it('pasada 1: una palabra por segmento, en segundos del archivo; el segmento vacío no es palabra', () => {
    expect(leerPalabrasConTiempo(PASADA_1)).toEqual([
      { text: 'Oye,', start: 1.95, end: 2.14 },
      { text: '¿y', start: 2.14, end: 2.24 },
      { text: 'cómo', start: 2.22, end: 2.45 },
      { text: 'están', start: 2.45, end: 2.65 },
    ])
  })
  it('un segmento con dos palabras reparte su tiempo por largo, sin perder ninguna', () => {
    const j = JSON.stringify({ transcription: [{ text: ' ¿Sabes qué', offsets: { from: 9000, to: 9900 } }] })
    const w = leerPalabrasConTiempo(j)
    expect(w?.map((x) => x.text)).toEqual(['¿Sabes', 'qué'])
    expect(w?.[0].start).toBe(9)
    expect(w?.[1].end).toBe(9.9)
    expect(w?.[0].end).toBe(w?.[1].start)
    // la costura cae por largo: «¿Sabes» (6 letras) y «qué» (3) → 2/3 de 0,9 s = 9,6 (parejo daría 9,45 · o10 de CC6)
    expect(w?.[0].end).toBe(9.6)
  })
  it('sin tiempos o sin texto: se salta; lo que no es JSON de whisper: null', () => {
    expect(leerPalabrasConTiempo(JSON.stringify({ transcription: [{ text: ' hola' }, { text: ' ', offsets: { from: 0, to: 10 } }] }))).toEqual([])
    expect(leerPalabrasConTiempo('no es json')).toBeNull()
    expect(leerPalabrasConTiempo(JSON.stringify({ otra: 1 }))).toBeNull()
  })
  it('pasada 2: el texto de corrido, con un espacio entre segmentos', () => {
    expect(leerTextoOido(PASADA_2)).toBe('Oye, y ¿cómo están las olas por allá? Acá el sol y el mar está increíble.')
    expect(leerTextoOido('x')).toBeNull()
  })
})

describe('10-dic · analizar con herramientas falsas (a1, a3 y a4 de CC6: lo que corre de verdad)', () => {
  const VOZ = { nombre: 'unido.mp4', url: 'https://abc.supabase.co/storage/v1/object/public/oficina/x/unido.mp4' }
  const falsas = (o: { fallaTexto?: boolean } = {}) => {
    const corridas: Array<{ programa: string; args: string[] }> = []
    const h: HerramientasDelAnalisis = {
      bajar: async () => Buffer.from('video'),
      correr: async (programa, args) => {
        corridas.push({ programa, args })
        if (o.fallaTexto && !args.includes('--vad') && programa !== 'ffmpeg') throw new Error('whisper cayó')
      },
      leer: async (ruta) => (ruta.endsWith('con-tiempos.json') ? PASADA_1 : ruta.endsWith('texto.json') ? PASADA_2 : ''),
    }
    return { h, corridas }
  }
  const correr = async (vocabulario: string[], o: { fallaTexto?: boolean } = {}) => {
    const f = falsas(o)
    const r = JSON.parse((await analizar({ voz: VOZ, musica: null, idioma: 'es', vocabulario }, `prueba-oido-${Math.random().toString(36).substring(2)}`, {}, f.h)).toString('utf8'))
    return { r, corridas: f.corridas }
  }
  it('tres corridas en orden: ffmpeg, pasada 1 con detector, pasada 2 sin detector; el vocabulario llega como --prompt a las dos', async () => {
    const { corridas } = await correr(['Náufrago'])
    expect(corridas.map((c) => c.programa)).toEqual(['ffmpeg', RUTAS_DEL_OIDO.cli, RUTAS_DEL_OIDO.cli])
    expect(corridas[1].args).toContain('--vad')
    expect(corridas[2].args).not.toContain('--vad')
    for (const c of corridas.slice(1)) expect(c.args[c.args.indexOf('--prompt') + 1]).toBe('Náufrago.')
  })
  it('el resultado: palabras de la pasada 1, inicio de voz = su primera palabra, texto oído de la pasada 2', async () => {
    const { r } = await correr([])
    expect(r.palabras).toEqual(leerPalabrasConTiempo(PASADA_1))
    expect(r.inicio_de_voz).toBe(1.95)
    expect(r.texto_oido).toBe('Oye, y ¿cómo están las olas por allá? Acá el sol y el mar está increíble.')
    expect(r.motor).toBe(`whisper.cpp ${MODELO_DEL_OIDO}`)
    expect(r.avisos).toEqual([])
  })
  it('si la pasada 2 falla, las palabras y el inicio quedan; el texto oído es null con aviso', async () => {
    const { r } = await correr([], { fallaTexto: true })
    expect(r.inicio_de_voz).toBe(1.95)
    expect(r.palabras).toEqual(leerPalabrasConTiempo(PASADA_1))
    expect(r.texto_oido).toBeNull()
    expect(r.avisos.join(' ')).toContain('texto oído: whisper cayó')
  })
})

/** 16-dic (CC3 · GO de Lenovo) · el umbral del detector de voz: opcional, solo en la pasada CON tiempos; sin él, nada cambia */
describe('16-dic · el oído · umbral del detector de voz', () => {
  const HOSTS = hostsPermitidos('abc.supabase.co')
  const VOZ = { nombre: 'unido.mp4', url: 'https://abc.supabase.co/storage/v1/object/public/oficina/x/unido.mp4' }
  it('los bordes aceptados son 0,1 y 0,9', () => {
    expect(UMBRAL_VAD_MIN).toBe(0.1)
    expect(UMBRAL_VAD_MAX).toBe(0.9)
  })
  it('el pedido: sin umbral no lleva la llave; con 0,1 · 0,35 · 0,9 sí; fuera de rango, texto o NaN es error', () => {
    expect(validarPedidoDeAnalisis({ voz: VOZ }, HOSTS)).toEqual({ ok: true, valor: { voz: VOZ, musica: null, idioma: 'es', vocabulario: [] } })
    expect(validarPedidoDeAnalisis({ voz: VOZ, umbral_vad: null }, HOSTS)).toEqual({ ok: true, valor: { voz: VOZ, musica: null, idioma: 'es', vocabulario: [] } })
    // la llave no va ni con valor undefined (toEqual no lo distingue): el pedido sin umbral queda idéntico al de antes
    for (const b of [{ voz: VOZ }, { voz: VOZ, umbral_vad: null }]) { const v = validarPedidoDeAnalisis(b, HOSTS); expect(v.ok && Object.keys(v.valor)).toEqual(['voz', 'musica', 'idioma', 'vocabulario']) }
    for (const u of [0.1, 0.35, 0.9]) expect(validarPedidoDeAnalisis({ voz: VOZ, umbral_vad: u }, HOSTS)).toEqual({ ok: true, valor: { voz: VOZ, musica: null, idioma: 'es', vocabulario: [], umbral_vad: u } })
    for (const u of [0.09, 0.91, 0, 1, '0.3', Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(validarPedidoDeAnalisis({ voz: VOZ, umbral_vad: u }, HOSTS)).toEqual({ ok: false, error: 'umbral_vad debe ser un número entre 0.1 y 0.9' })
    }
  })
  it('los argumentos: --vad-threshold solo en la pasada con detector y solo si hay umbral', () => {
    const base = { wav: '/t/voz.wav', salida: '/t/x', idioma: 'es', hilos: 4, prompt: '' }
    const a = argumentosDelOido({ ...base, conTiempos: true, umbralVad: 0.35 })
    expect(a[a.indexOf('--vad-threshold') + 1]).toBe('0.35')
    expect(a.indexOf('--vad-threshold')).toBeGreaterThan(a.indexOf('--vad'))
    expect(argumentosDelOido({ ...base, conTiempos: true })).not.toContain('--vad-threshold')
    expect(argumentosDelOido({ ...base, conTiempos: false, umbralVad: 0.35 })).not.toContain('--vad-threshold')
  })
  it('el plan: el umbral llega a la pasada 1 y no a la 2', () => {
    const p = planDelOido({ entrada: '/t/unido.mp4', carpeta: '/t', idioma: 'es', vocabulario: [], umbralVad: 0.25, env: {} })
    expect(p.conTiempos.args[p.conTiempos.args.indexOf('--vad-threshold') + 1]).toBe('0.25')
    expect(p.texto.args).not.toContain('--vad-threshold')
    expect(planDelOido({ entrada: '/t/unido.mp4', carpeta: '/t', idioma: 'es', vocabulario: [], env: {} }).conTiempos.args).not.toContain('--vad-threshold')
  })
  it('analizar (herramientas falsas): el umbral del pedido llega a whisper en la pasada 1; sin umbral, whisper corre como antes', async () => {
    const corre = async (umbral_vad?: number) => {
      const corridas: Array<{ programa: string; args: string[] }> = []
      const h: HerramientasDelAnalisis = {
        bajar: async () => Buffer.from('video'),
        correr: async (programa, args) => { corridas.push({ programa, args }) },
        leer: async (ruta) => (ruta.endsWith('con-tiempos.json') ? PASADA_1 : ruta.endsWith('texto.json') ? PASADA_2 : ''),
      }
      await analizar({ voz: VOZ, musica: null, idioma: 'es', vocabulario: [], ...(umbral_vad !== undefined ? { umbral_vad } : {}) }, `prueba-umbral-${Math.random().toString(36).substring(2)}`, {}, h)
      return corridas
    }
    const con = await corre(0.3)
    expect(con[1].args[con[1].args.indexOf('--vad-threshold') + 1]).toBe('0.3')
    expect(con[2].args).not.toContain('--vad-threshold')
    for (const c of await corre()) expect(c.args).not.toContain('--vad-threshold')
  })
})
