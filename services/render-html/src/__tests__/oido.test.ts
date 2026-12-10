/**
 * 10-dic · el OÍDO (CC4 · encargo «subtítulos: los hace el agente») · reglas puras. Sin red y sin whisper: los JSON de prueba son copias recortadas
 * de lo que devolvió whisper.cpp `large-v3-turbo` con el reel 2 de prueba (las dos pasadas, 10-dic).
 */
import { describe, expect, it } from 'vitest'
import { argumentosDelOido, argumentosDelWav, leerPalabrasConTiempo, leerTextoOido, limpiarVocabulario, MODELO_DEL_OIDO, PROMPT_MAX_CARACTERES, promptDelVocabulario, RUTAS_DEL_OIDO, VOCABULARIO_MAX } from '../oido'
import { validarPedidoDeAnalisis } from '../analisis'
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
