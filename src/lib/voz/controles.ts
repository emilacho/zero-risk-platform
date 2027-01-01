/**
 * 22-dic · Sprint 4 · S4-16 (b) · CC3 · LOS CONTROLES DE LA VOZ AL LEER (ritmo, expresión, idioma), por perfil del cliente.
 * Decisión de Emilio (S4-16, 16:11Z): «(2) tono, edad y ritmo como campos del perfil de voz («si se necesita una voz muy específica la creamos nosotros»)».
 * Lenovo (16:55Z): «(2) sí: edad y tono se fijan al crear la voz; ritmo, expresión e idioma al leer».
 *  · El ritmo ya existe: es la `velocidad` del perfil (solo Kokoro; las otras van a 1,0). Aquí, `expresion` e `idioma`.
 *  · Sin el campo = la locución de hoy, idéntica (expresión «media» = exaggeration 0,5 de Chatterbox; idioma «es»).
 *  · Cada motor recibe SOLO lo que admite. Lo que no admite no se adivina: la locución sale igual y queda un aviso con el nombre del control.
 * Diseño: zr-vault `raw/evidencia/2026-12-22-cc3-s4-16-perfil-de-voz/DISENO.md`.
 *  · 22-dic · el RITMO (Lenovo 18:55Z, «opción (b) ampliada»): `ritmo` del perfil (×, 1 = el de hoy). OpenAI lo recibe como instrucción («más pausado /
 *    más ágil»); Chatterbox lo aplica DESPUÉS de generar, cambiando la velocidad sin cambiar el tono (`atempo` en `services/voz-fija`), solo entre
 *    0,9 y 1,1; fuera de ese rango, o en Kokoro (que usa su `velocidad`), aviso, nunca en silencio.
 */
import { vozDeLaBiblioteca, type MotorDeVoz } from './biblioteca'
import { IDIOMAS_DE_MINIMAX } from './fal'

export type ExpresionDeLaVoz = 'sobria' | 'media' | 'viva'
export const EXPRESIONES_DE_LA_VOZ: readonly ExpresionDeLaVoz[] = ['sobria', 'media', 'viva']
/** la expresión de hoy (sin el campo) */
export const EXPRESION_DE_SIEMPRE: ExpresionDeLaVoz = 'media'
/** el idioma de hoy (sin el campo) */
export const IDIOMA_DE_SIEMPRE = 'es'

/** Chatterbox multilingüe 0.1.4 (`SUPPORTED_LANGUAGES` del paquete fijado en `services/voz-fija/requirements.txt`, comprobado en su rueda el 22-dic) */
export const IDIOMAS_DE_CHATTERBOX: readonly string[] = ['ar', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'he', 'hi', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt', 'ru', 'sv', 'sw', 'tr', 'zh']

/** el nombre del idioma para la instrucción de OpenAI y para los avisos */
const NOMBRE_DEL_IDIOMA: Record<string, string> = {
  ar: 'árabe', da: 'danés', de: 'alemán', el: 'griego', en: 'inglés', es: 'español', fi: 'finés', fr: 'francés', he: 'hebreo', hi: 'hindi', it: 'italiano',
  ja: 'japonés', ko: 'coreano', ms: 'malayo', nl: 'neerlandés', no: 'noruego', pl: 'polaco', pt: 'portugués', ru: 'ruso', sv: 'sueco', sw: 'suajili', tr: 'turco', zh: 'chino',
}
export const nombreDelIdioma = (i: string): string => NOMBRE_DEL_IDIOMA[i] ?? i

/** un código de idioma de dos letras (ISO 639-1) */
export const esIdioma = (x: unknown): x is string => typeof x === 'string' && /^[a-z]{2}$/.test(x)

/** lo que el perfil pide al leer (todos opcionales) */
export interface ControlesDeLaVoz { expresion?: ExpresionDeLaVoz; idioma?: string; /** × la velocidad de hoy (1 = igual) */ ritmo?: number }
/** lo que se le manda a cada motor: solo lo que admite, y solo si cambia algo respecto de hoy */
export interface ControlesAplicados { expresion?: ExpresionDeLaVoz; idioma?: string; ritmo?: number }

/** el ritmo que el perfil puede pedir (la base lo admite igual: 202612221800) */
export const RITMO_DEL_PERFIL = { min: 0.7, max: 1.3 } as const
/** lo que la voz fija aplica sin deformar la voz (Lenovo 18:55Z: «0,9–1,1»); el servicio rechaza lo de afuera (`logica.py` · RITMO_MIN/RITMO_MAX) */
export const RITMO_DE_CHATTERBOX = { min: 0.9, max: 1.1 } as const
/** un ritmo que vale para el perfil */
export const esRitmo = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= RITMO_DEL_PERFIL.min && x <= RITMO_DEL_PERFIL.max
const coma = (n: number) => String(n).replace('.', ',')

/** la instrucción de lectura para OpenAI (`gpt-4o-mini-tts` admite `instructions`); vacía = como hoy */
export function instruccionParaOpenAI(c: ControlesAplicados): string {
  const partes: string[] = []
  if (c.idioma) partes.push(`Lee en ${nombreDelIdioma(c.idioma)}.`)
  if (c.expresion === 'sobria') partes.push('Lee con tono sobrio, sereno y contenido.')
  if (c.expresion === 'viva') partes.push('Lee con energía, animado y expresivo.')
  if (c.ritmo !== undefined && c.ritmo < 1) partes.push('Lee más pausado.')
  if (c.ritmo !== undefined && c.ritmo > 1) partes.push('Lee más ágil.')
  return partes.join(' ')
}

// la expresión → `exaggeration` de Chatterbox (0,3 · 0,5 · 0,7) vive SOLO en el servicio: `services/voz-fija/voz_fija/logica.py` · EXPRESIONES

/**
 * qué controles se aplican con ese motor y qué avisos quedan. Lo que es igual a hoy no se manda (así la misma locución sigue siendo la misma
 * y la voz fija la recoge del mismo pedido); lo que el motor no puede hacer → aviso con el nombre del control.
 */
export function controlesParaElMotor(motor: MotorDeVoz, c: ControlesDeLaVoz, /** 01-ene · fila 14 + 10 · solo para fal: el modelo (MiniMax o ElevenLabs) sale de la voz */ voz?: string): { aplicados: ControlesAplicados; avisos: string[] } {
  const aplicados: ControlesAplicados = {}
  const avisos: string[] = []
  const expresion = c.expresion && c.expresion !== EXPRESION_DE_SIEMPRE ? c.expresion : undefined
  const idioma = c.idioma && c.idioma !== IDIOMA_DE_SIEMPRE ? c.idioma : undefined
  const modeloDeFal = motor === 'fal' && voz ? vozDeLaBiblioteca(voz)?.fal?.modelo : undefined
  if (expresion) {
    if (motor === 'kokoro') avisos.push(`expresión: la voz de kokoro no cambia de expresión; se leyó con la de siempre, no «${expresion}»`)
    else if (modeloDeFal === 'minimax' && expresion === 'viva') avisos.push('expresión: la voz de MiniMax no tiene una expresión más viva que la de siempre (alegre); se leyó con la de siempre, no «viva»')
    else aplicados.expresion = expresion
  }
  if (idioma) {
    if (motor === 'kokoro') avisos.push(`idioma: la voz de kokoro solo lee en español; se leyó en español, no en ${nombreDelIdioma(idioma)}`)
    else if (motor === 'chatterbox' && !IDIOMAS_DE_CHATTERBOX.includes(idioma)) avisos.push(`idioma: la voz de chatterbox no lee en «${idioma}»; se leyó en español`)
    else if (modeloDeFal === 'minimax' && !IDIOMAS_DE_MINIMAX[idioma]) avisos.push(`idioma: la voz de MiniMax no lee en «${idioma}»; se leyó en español`)
    else aplicados.idioma = idioma
  }
  const ritmo = c.ritmo !== undefined && c.ritmo !== 1 ? c.ritmo : undefined
  if (ritmo !== undefined) {
    if (motor === 'kokoro') avisos.push(`ritmo: la voz de kokoro usa la velocidad del perfil; el ritmo ${coma(ritmo)} no se aplicó`)
    else if (modeloDeFal === 'elevenlabs') avisos.push(`ritmo: la voz de ElevenLabs no cambia de velocidad; el ritmo ${coma(ritmo)} no se aplicó`)
    else if (motor === 'chatterbox' && (ritmo < RITMO_DE_CHATTERBOX.min || ritmo > RITMO_DE_CHATTERBOX.max)) avisos.push(`ritmo: la voz de chatterbox cambia el ritmo solo entre ${coma(RITMO_DE_CHATTERBOX.min)} y ${coma(RITMO_DE_CHATTERBOX.max)}; se leyó al de siempre, no a ${coma(ritmo)}`)
    else aplicados.ritmo = ritmo
  }
  return { aplicados, avisos }
}
