/**
 * 01-dic · Sprint 3 · voz a pedido (CC3 · DALE de Emilio 11:11Z + adenda 11:14Z · voz de pago por uso 12:16Z) · LA BIBLIOTECA DE VOCES.
 *
 * UNA sola lista con las voces gratis y las de pago juntas (adenda de Emilio): de aquí sale lo que el agente puede elegir razonando y lo que el
 * tablero muestra en «Opciones de la pieza» (boceto aprobado por Emilio el 01-dic 07:56Z · zr-vault `raw/evidencia/2026-11-30-boceto-opciones-de-la-pieza/`).
 *  · `motor` dice qué servicio la lee. `null` = todavía no está conectada a nada (se muestra en la biblioteca, no se puede usar).
 *  · Una voz con motor está «conectada» solo si su servicio está configurado en este entorno (`estadoDeLaVoz`).
 *  · `costo_por_minuto_usd`: 0 en las nuestras (corren en nuestra máquina); las de pago cobran POR USO, sin suscripción.
 *  · `claridad`: palabras mal oídas por Whisper en el estudio (30-nov, promedio de 2 frases); null = sin medir todavía.
 * Las voces `cb_*` son voces INVENTADAS por Parler a partir de una descripción: no se clonó a ninguna persona real.
 * 01-ene · fila 14 + 10 (ORDEN de Emilio 1-ene 20:00Z · CC3) · el motor `fal`: las 4 voces NATURALES que Emilio escuchó para el reel de Andrés (MiniMax «alegre» y
 *   «narrador», ElevenLabs «Liam» y «Eric», por fal). Cobran POR CARÁCTER (`costo_por_mil_caracteres_usd`), no por minuto: el costo se sabe antes de pedir.
 *   Son voces de catálogo del proveedor: no se clonó a nadie. La voz 4 (`el_eric`) es la elegida por Emilio (ORDEN, fila 14 + 10).
 */

export type MotorDeVoz = 'kokoro' | 'chatterbox' | 'openai' | 'fal'
export const MOTORES_DE_VOZ: readonly MotorDeVoz[] = ['kokoro', 'chatterbox', 'openai', 'fal']
export type GrupoDeVoz = 'gratis' | 'de_pago'

export interface VozDeLaBiblioteca {
  id: string
  nombre: string
  descripcion: string
  genero: 'hombre' | 'mujer'
  edad: 'joven' | 'adulta' | 'madura'
  acento: string
  estilos: string[]
  proveedor: string
  grupo: GrupoDeVoz
  motor: MotorDeVoz | null
  costo_por_minuto_usd: number
  /** 01-ene · las voces de fal cobran por carácter del texto; sin el campo = se cobra por minuto (o es gratis) */
  costo_por_mil_caracteres_usd?: number
  /** 01-ene · solo motor `fal`: qué modelo de fal la lee y con qué nombre de voz (el del proveedor) */
  fal?: { modelo: ModeloDeFal; voz: string }
  claridad: number | null
  nota?: string
}

/** el precio de OpenAI `gpt-4o-mini-tts`: ≈ US$ 0,015 por minuto de audio (lo que el plan presentó a Emilio y él aprobó el 01-dic 12:16Z) */
export const OPENAI_TTS_USD_POR_MINUTO = 0.015
export const OPENAI_TTS_MODELO = 'gpt-4o-mini-tts'

/** 01-ene · los dos modelos de fal; los dos cobran US$ 0,10 por 1000 caracteres (lo que costó la voz del reel el 1-ene: 24 tramos, 960 caracteres, US$ 0,096) */
export type ModeloDeFal = 'minimax' | 'elevenlabs'
export const FAL_USD_POR_MIL_CARACTERES = 0.1
export const FAL_ENDPOINT: Record<ModeloDeFal, string> = { minimax: 'fal-ai/minimax/speech-2.6-hd', elevenlabs: 'fal-ai/elevenlabs/tts/eleven-v3' }

const KOKORO = { proveedor: 'Kokoro (gratis)', grupo: 'gratis', motor: 'kokoro', costo_por_minuto_usd: 0, acento: 'latino neutro' } as const
const CHATTERBOX = { proveedor: 'Parler + Chatterbox (gratis)', grupo: 'gratis', motor: 'chatterbox', costo_por_minuto_usd: 0, acento: 'neutro (inventado)' } as const
const PIPER = { proveedor: 'Piper (gratis)', grupo: 'gratis', motor: null, costo_por_minuto_usd: 0 } as const
const OPENAI = { proveedor: 'OpenAI (de pago por uso)', grupo: 'de_pago', motor: 'openai', costo_por_minuto_usd: OPENAI_TTS_USD_POR_MINUTO, acento: 'neutro', claridad: null } as const
const FAL = { grupo: 'de_pago', motor: 'fal', costo_por_minuto_usd: 0, costo_por_mil_caracteres_usd: FAL_USD_POR_MIL_CARACTERES, acento: 'latino neutro' } as const

export const BIBLIOTECA_DE_VOCES: readonly VozDeLaBiblioteca[] = [
  { ...KOKORO, id: 'em_alex', nombre: 'Alex', descripcion: 'Hombre, voz clara y cercana; dice bien «Guayaquil» y «WhatsApp».', genero: 'hombre', edad: 'adulta', estilos: ['narración', 'cercana'], claridad: 0 },
  { ...KOKORO, id: 'em_santa', nombre: 'Santa', descripcion: 'Hombre, voz grave y cálida.', genero: 'hombre', edad: 'madura', estilos: ['locutor', 'cálida'], claridad: 0.01 },
  { ...KOKORO, id: 'ef_dora', nombre: 'Dora', descripcion: 'Mujer, voz clara y amable.', genero: 'mujer', edad: 'adulta', estilos: ['narración', 'amable'], claridad: 0 },
  { ...CHATTERBOX, id: 'cb_locutor_grave', nombre: 'Locutor grave', descripcion: 'Creada con la descripción «hombre de voz grave y cálida, como locutor de radio».', genero: 'hombre', edad: 'madura', estilos: ['locutor', 'radio', 'grave'], claridad: 0 },
  { ...CHATTERBOX, id: 'cb_mujer_alegre', nombre: 'Mujer alegre', descripcion: 'Creada con la descripción «mujer joven, voz animada y expresiva».', genero: 'mujer', edad: 'joven', estilos: ['alegre', 'promo', 'expresiva'], claridad: 0.03 },
  { ...CHATTERBOX, id: 'cb_mujer_calma', nombre: 'Mujer en calma', descripcion: 'Creada con la descripción «mujer de voz suave y cálida, pausada».', genero: 'mujer', edad: 'adulta', estilos: ['calma', 'suave', 'narración'], claridad: 0 },
  { ...CHATTERBOX, id: 'cb_hombre_energico', nombre: 'Hombre enérgico', descripcion: 'Creada con la descripción «hombre entusiasta, rápido, como anuncio».', genero: 'hombre', edad: 'adulta', estilos: ['enérgica', 'promo', 'anuncio'], claridad: 0 },
  { ...PIPER, id: 'piper-sharvard-0', nombre: 'Sharvard (hombre)', descripcion: 'Hombre, voz de lectura muy clara.', genero: 'hombre', edad: 'adulta', acento: 'España', estilos: ['narración', 'formal'], claridad: 0 },
  { ...PIPER, id: 'piper-sharvard-1', nombre: 'Sharvard (mujer)', descripcion: 'Mujer, voz de lectura muy clara.', genero: 'mujer', edad: 'adulta', acento: 'España', estilos: ['narración', 'formal'], claridad: 0.02 },
  { ...PIPER, id: 'piper-carlfm', nombre: 'Carlfm', descripcion: 'Hombre, la voz más liviana del catálogo; algo robótica.', genero: 'hombre', edad: 'adulta', acento: 'España', estilos: ['informativa'], claridad: 0 },
  { ...PIPER, id: 'piper-davefx', nombre: 'Davefx', descripcion: 'Hombre, voz de lectura.', genero: 'hombre', edad: 'adulta', acento: 'España', estilos: ['narración'], claridad: 0.03 },
  { ...PIPER, id: 'piper-claude', nombre: 'Claude (México)', descripcion: 'Voz aguda de lectura; tropieza con «Guayaquil».', genero: 'mujer', edad: 'adulta', acento: 'México', estilos: ['narración'], claridad: 0.05 },
  { ...PIPER, id: 'piper-ald', nombre: 'Ald (México)', descripcion: 'Hombre, voz de lectura.', genero: 'hombre', edad: 'adulta', acento: 'México', estilos: ['narración'], claridad: 0.05 },
  { ...PIPER, id: 'piper-daniela', nombre: 'Daniela (Argentina)', descripcion: 'Mujer, con acento rioplatense (dice «recibilo»).', genero: 'mujer', edad: 'adulta', acento: 'Argentina', estilos: ['narración'], claridad: 0.17 },
  { ...OPENAI, id: 'oa_marin', nombre: 'Marin (OpenAI)', descripcion: 'Mujer, voz natural de conversación.', genero: 'mujer', edad: 'adulta', estilos: ['narración', 'cercana'] },
  { ...OPENAI, id: 'oa_cedar', nombre: 'Cedar (OpenAI)', descripcion: 'Hombre, voz natural de conversación.', genero: 'hombre', edad: 'adulta', estilos: ['narración', 'cercana'] },
  { ...OPENAI, id: 'oa_coral', nombre: 'Coral (OpenAI)', descripcion: 'Mujer, voz cálida y animada.', genero: 'mujer', edad: 'adulta', estilos: ['promo', 'cálida'] },
  { ...OPENAI, id: 'oa_ash', nombre: 'Ash (OpenAI)', descripcion: 'Hombre, voz clara y firme.', genero: 'hombre', edad: 'adulta', estilos: ['locutor', 'anuncio'] },
  // 01-ene · fila 14 + 10 · las 4 voces naturales del reel de Andrés (zr-vault `raw/evidencia/2026-12-31-reel-andres/cc3/explicativo-v11/`): el transcriptor entendió todo el texto en las 4
  { ...FAL, id: 'mm_jovial', nombre: 'Hombre alegre (MiniMax)', descripcion: 'Hombre, voz alegre y animada; suena natural, no robótica.', genero: 'hombre', edad: 'adulta', estilos: ['alegre', 'promo', 'natural'], proveedor: 'MiniMax por fal (de pago por uso)', fal: { modelo: 'minimax', voz: 'Spanish_Jovialman' }, claridad: 0 },
  { ...FAL, id: 'mm_narrador', nombre: 'Narrador (MiniMax)', descripcion: 'Hombre, voz de narrador, cálida; arranca con ataque firme.', genero: 'hombre', edad: 'adulta', estilos: ['narración', 'locutor', 'natural'], proveedor: 'MiniMax por fal (de pago por uso)', fal: { modelo: 'minimax', voz: 'Spanish_Narrator' }, claridad: 0 },
  { ...FAL, id: 'el_liam', nombre: 'Liam (ElevenLabs)', descripcion: 'Hombre joven, voz cercana y natural.', genero: 'hombre', edad: 'joven', estilos: ['cercana', 'promo', 'natural'], proveedor: 'ElevenLabs por fal (de pago por uso)', fal: { modelo: 'elevenlabs', voz: 'Liam' }, claridad: 0, nota: 'no cambia de ritmo: ElevenLabs v3 no tiene velocidad' },
  { ...FAL, id: 'el_eric', nombre: 'Eric (ElevenLabs)', descripcion: 'Hombre, voz de locutor natural y con buen ánimo; la elegida por Emilio para Náufrago (1-ene).', genero: 'hombre', edad: 'adulta', estilos: ['locutor', 'promo', 'natural'], proveedor: 'ElevenLabs por fal (de pago por uso)', fal: { modelo: 'elevenlabs', voz: 'Eric' }, claridad: 0, nota: 'no cambia de ritmo: ElevenLabs v3 no tiene velocidad' },
  { id: 'azure-ec', nombre: 'Voces de Ecuador', descripcion: 'Azure tiene voces con acento ecuatoriano (hombre y mujer).', genero: 'mujer', edad: 'adulta', acento: 'Ecuador', estilos: ['narración', 'locutor'], proveedor: 'Azure (de pago)', grupo: 'de_pago', motor: null, costo_por_minuto_usd: 0, claridad: null, nota: 'Sin probar: necesita cuenta y otro dale.' },
  { id: 'elevenlabs', nombre: 'Catálogo ElevenLabs', descripcion: 'Miles de voces; el plan gratis no permite uso comercial.', genero: 'hombre', edad: 'adulta', acento: 'varios', estilos: ['locutor', 'promo', 'personajes'], proveedor: 'ElevenLabs (de pago)', grupo: 'de_pago', motor: null, costo_por_minuto_usd: 0, claridad: null, nota: 'Sin probar: necesita cuenta y otro dale.' },
]

/** la voz de la biblioteca con ese id, o null */
export const vozDeLaBiblioteca = (id: string): VozDeLaBiblioteca | null => BIBLIOTECA_DE_VOCES.find((v) => v.id === id) ?? null

/** la voz, solo si la lee ESE motor (un perfil con motor y voz que no se corresponden no se adivina) */
export function vozDelMotor(motor: MotorDeVoz, id: string): VozDeLaBiblioteca | null {
  const v = vozDeLaBiblioteca(id)
  return v && v.motor === motor ? v : null
}

/** el nombre que entiende el proveedor: OpenAI no conoce nuestro prefijo `oa_` */
export const nombreParaElProveedor = (v: Pick<VozDeLaBiblioteca, 'id' | 'motor'>): string => (v.motor === 'openai' ? v.id.replace(/^oa_/, '') : v.id)

/** «conectada» (se puede usar ya) · «gratis» o «de_pago» (a nuestro alcance, falta conectarla) — según los servicios configurados en este entorno */
export function estadoDeLaVoz(v: Pick<VozDeLaBiblioteca, 'motor' | 'grupo'>, conectados: ReadonlySet<MotorDeVoz>): 'conectada' | GrupoDeVoz {
  return v.motor && conectados.has(v.motor) ? 'conectada' : v.grupo
}

/** 01-ene · lo que cuesta leer ese texto con una voz que cobra por carácter (US$, a 6 decimales); 0 si la voz no cobra por carácter */
export const costoPorCaracteres = (v: Pick<VozDeLaBiblioteca, 'costo_por_mil_caracteres_usd'>, texto: string): number =>
  Math.round((texto.length / 1000) * (v.costo_por_mil_caracteres_usd ?? 0) * 1e6) / 1e6

/** lo que cuesta una locución de `segundos` con esa voz (US$, a 6 decimales) */
export const costoDeLaLocucion = (v: Pick<VozDeLaBiblioteca, 'costo_por_minuto_usd'>, segundos: number): number => Math.round((Math.max(0, segundos) / 60) * v.costo_por_minuto_usd * 1e6) / 1e6
