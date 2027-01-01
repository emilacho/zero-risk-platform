/**
 * 01-dic · Sprint 3 · voz a pedido (CC3) · el motor de la voz elige el servicio que la lee.
 *  · kokoro → `services/voz` (Kokoro, rápido, con velocidad) · chatterbox → `services/voz-fija` (pedir y sondear) · openai → `gpt-4o-mini-tts` (de pago por uso).
 *  · La voz tiene que estar en la biblioteca con ESE motor; si no, no se llama a nadie (no se adivina).
 *  · Un motor sin su servicio configurado responde «no conectada», sin llamar ni gastar. Nada lanza.
 *  · 01-ene · fila 14 + 10 · fal → las voces naturales (MiniMax y ElevenLabs), de pago por carácter, con `FAL_KEY`.
 */
import { hablar as hablarConKokoro, type ResultadoDeVoz, type ServicioDeVoz } from './cliente'
import { nombreParaElProveedor, vozDelMotor, type MotorDeVoz } from './biblioteca'
import { encargarVozFija, hablarConVozFija, type ServicioDeVozFija } from './voz-fija'
import { hablarConOpenAI } from './openai'
import { hablarConFal } from './fal'
import { instruccionParaOpenAI, type ControlesAplicados } from './controles'

type Fetch = typeof fetch
/** 01-ene · `falKey` opcional: quien no la pasa sigue con los tres motores de antes */
export interface ServiciosDeVoz { kokoro: ServicioDeVoz | null; chatterbox: ServicioDeVozFija | null; openaiKey: string; falKey?: string }

/** los motores con su servicio configurado en este entorno (para mostrar qué voces están «conectadas») */
export function motoresConectados(s: ServiciosDeVoz): Set<MotorDeVoz> {
  const m = new Set<MotorDeVoz>()
  if (s.kokoro) m.add('kokoro')
  if (s.chatterbox) m.add('chatterbox')
  if (s.openaiKey.trim()) m.add('openai')
  if ((s.falKey ?? '').trim()) m.add('fal')
  return m
}

const noConectada = (motor: MotorDeVoz): ResultadoDeVoz => ({ ok: false, error: `la voz de ${motor} no está conectada en este entorno`, reintentar: false })

/** 22-dic · S4-16 (b) · `controles` ya filtrados por motor (`controlesParaElMotor`): Kokoro no los recibe; Chatterbox, en su pedido; OpenAI, como instrucción */
export async function hablarPorMotor(s: ServiciosDeVoz, p: { texto: string; voz: string; velocidad: number; motor: MotorDeVoz; limite_ms: number; controles?: ControlesAplicados }, f: Fetch = fetch): Promise<ResultadoDeVoz> {
  const v = vozDelMotor(p.motor, p.voz)
  if (!v) return { ok: false, error: `la voz ${p.voz} no es una voz de ${p.motor} en la biblioteca`, reintentar: false }
  const limite = Math.max(1, Math.round(p.limite_ms))
  switch (p.motor) {
    case 'kokoro':
      return s.kokoro ? hablarConKokoro(s.kokoro, { texto: p.texto, voz: p.voz, velocidad: p.velocidad }, f, Math.min(120_000, limite)) : noConectada('kokoro')
    case 'chatterbox':
      return s.chatterbox ? hablarConVozFija(s.chatterbox, { texto: p.texto, voz: p.voz, ...(p.controles ? { controles: p.controles } : {}) }, f, { limiteMs: limite }) : noConectada('chatterbox')
    case 'openai':
      return s.openaiKey.trim() ? hablarConOpenAI(s.openaiKey, { texto: p.texto, voz: nombreParaElProveedor(v), instrucciones: instruccionParaOpenAI(p.controles ?? {}) }, f, Math.min(120_000, limite)) : noConectada('openai')
    case 'fal':
      return (s.falKey ?? '').trim() ? hablarConFal(s.falKey as string, { texto: p.texto, voz: v, ...(p.controles ? { controles: p.controles } : {}) }, f, Math.min(120_000, limite)) : noConectada('fal')
  }
}

/** solo la voz fija se adelanta (las otras responden en segundos); se pide cada tramo sin esperarlo */
export async function adelantarPorMotor(s: ServiciosDeVoz, p: { motor: MotorDeVoz; voz: string; textos: string[]; controles?: ControlesAplicados }, f: Fetch = fetch): Promise<void> {
  if (p.motor !== 'chatterbox' || !s.chatterbox || !vozDelMotor('chatterbox', p.voz)) return
  for (const texto of p.textos) await encargarVozFija(s.chatterbox, { texto, voz: p.voz, ...(p.controles ? { controles: p.controles } : {}) }, f)
}
