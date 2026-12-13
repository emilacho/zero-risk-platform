import { describe, expect, it } from 'vitest'
import {
  armarTranscripcion, cuerpoDelDerivado, frasesDePalabras, FRASE_MAX_S, MOTOR_DE_LA_TRANSCRIPCION, PAUSA_QUE_CIERRA_FRASE_S, VERSION_DE_LA_TRANSCRIPCION,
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
