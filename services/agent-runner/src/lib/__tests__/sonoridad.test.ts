/**
 * 21-dic · M6 (CC3) · la sonoridad medida con el estándar (EBU R128). Lo puro con textos fijos; y, donde haya ffmpeg, medidas REALES de tonos
 * con un volumen conocido (la diferencia entre dos tonos tiene que ser la diferencia de volumen que se les dio).
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ABAJO_DE_LA_VOZ_DB, argumentosDeSonoridad, GANANCIA_MAX_DB, GANANCIA_MIN_DB, gananciaDelEfecto, leerSonoridad, medirSonoridad,
  RANGO_ACEPTABLE_DB, referenciaDelEfecto, SILENCIO_LUFS, veredictoDeLaMedida,
} from '../sonoridad'

// lo que escribe ebur128 (recortado de una corrida real del ffmpeg empaquetado)
const SALIDA = [
  '[Parsed_ebur128_0 @ 0000] t: 0.1      TARGET:-23 LUFS    M:-120.7 S:-120.7     I: -70.0 LUFS       LRA:   0.0 LU',
  '[Parsed_ebur128_0 @ 0000] t: 0.4      TARGET:-23 LUFS    M: -21.3 S:-120.7     I: -21.3 LUFS       LRA:   0.0 LU',
  '[Parsed_ebur128_0 @ 0000] t: 0.5      TARGET:-23 LUFS    M: -18.04 S:-120.7     I: -19.6 LUFS       LRA:   0.0 LU',
  '[Parsed_ebur128_0 @ 0000] t: 0.6      TARGET:-23 LUFS    M: -19.9 S:-120.7     I: -19.6 LUFS       LRA:   0.0 LU',
  '[Parsed_ebur128_0 @ 0000] Summary:',
  '',
  '  Integrated loudness:',
  '    I:         -19.6 LUFS',
  '    Threshold: -29.7 LUFS',
].join('\n')

describe('M6 · leer la medida', () => {
  it('🔴 la momentánea máxima (no la última ni la primera) y la integrada del resumen', () => {
    expect(leerSonoridad(SALIDA)).toEqual({ momentanea_max: -18, integrada: -19.6 })
  })
  it('🔴 silencio absoluto o salida sin medidas: null, no se inventa', () => {
    expect(leerSonoridad('[Parsed_ebur128_0] t: 0.1 M:-120.7 S:-120.7 I: -70.0 LUFS\nSummary:\n  Integrated loudness:\n    I:         -70.0 LUFS')).toEqual({ momentanea_max: null, integrada: null })
    expect(leerSonoridad('')).toEqual({ momentanea_max: null, integrada: null })
  })
  it('🔴 la integrada se lee solo del resumen (no de las líneas de cada 100 ms)', () => {
    expect(leerSonoridad(SALIDA.split('\n').filter((l) => !/Summary|Integrated|I:\s+-19\.6 LUFS$|Threshold/.test(l)).join('\n')).integrada).toBeNull()
  })
  it('🔴 los argumentos: solo audio, el medidor estándar, la ventana si se pide', () => {
    expect(argumentosDeSonoridad('a.wav')).toEqual(['-hide_banner', '-nostdin', '-i', 'a.wav', '-vn', '-af', 'ebur128', '-f', 'null', '-'])
    expect(argumentosDeSonoridad('a.wav', 2.5, 1.2)).toEqual(['-hide_banner', '-nostdin', '-ss', '2.5', '-t', '1.2', '-i', 'a.wav', '-vn', '-af', 'ebur128', '-f', 'null', '-'])
    expect(argumentosDeSonoridad('a.wav', -1, 0)).toEqual(['-hide_banner', '-nostdin', '-ss', '0', '-t', '0.1', '-i', 'a.wav', '-vn', '-af', 'ebur128', '-f', 'null', '-'])
  })
})

describe('M6 · las cuentas', () => {
  it('🔴 propuesta P2: 6 dB bajo la voz, aceptable de 3 a 9', () => {
    expect(ABAJO_DE_LA_VOZ_DB).toBe(6)
    expect(RANGO_ACEPTABLE_DB).toEqual({ min: 3, max: 9 })
  })
  it('🔴 la referencia es la voz si suena; si calla, el video entero; si nada se midió, null', () => {
    expect(referenciaDelEfecto(-20, -16)).toEqual({ lufs: -20, de: 'voz' })
    expect(referenciaDelEfecto(SILENCIO_LUFS, -16)).toEqual({ lufs: -16, de: 'video' })
    expect(referenciaDelEfecto(null, -16)).toEqual({ lufs: -16, de: 'video' })
    expect(referenciaDelEfecto(null, -60)).toBeNull()
    expect(referenciaDelEfecto(null, null)).toBeNull()
  })
  it('🔴 la ganancia deja el efecto 6 dB bajo la referencia; si se pasa del techo o del piso, queda en el límite y lo dice', () => {
    expect(gananciaDelEfecto(-12, -20)).toEqual({ ganancia_db: -14, alcanza: true })
    expect(gananciaDelEfecto(-30, -18)).toEqual({ ganancia_db: 6, alcanza: true })
    expect(gananciaDelEfecto(-40, -14)).toEqual({ ganancia_db: GANANCIA_MAX_DB, alcanza: false })
    expect(gananciaDelEfecto(10, -40)).toEqual({ ganancia_db: GANANCIA_MIN_DB, alcanza: false })
    expect(gananciaDelEfecto(-20, -20, 3)).toEqual({ ganancia_db: -3, alcanza: true })
  })
  it('🔴 el veredicto en la pieza: dentro de 3 a 9 dB bajo la referencia; sin medida, fuera', () => {
    expect(veredictoDeLaMedida(-26, -20)).toEqual({ debajo_db: 6, en_rango: true })
    expect(veredictoDeLaMedida(-23, -20)).toEqual({ debajo_db: 3, en_rango: true })
    expect(veredictoDeLaMedida(-29, -20)).toEqual({ debajo_db: 9, en_rango: true })
    expect(veredictoDeLaMedida(-22, -20)).toEqual({ debajo_db: 2, en_rango: false })
    expect(veredictoDeLaMedida(-30, -20)).toEqual({ debajo_db: 10, en_rango: false })
    expect(veredictoDeLaMedida(-18, -20)).toEqual({ debajo_db: -2, en_rango: false })
    expect(veredictoDeLaMedida(null, -20)).toEqual({ debajo_db: null, en_rango: false })
  })
  it('🔴 si ffmpeg falla, la medida es null con su causa (nunca lanza)', async () => {
    const r = await medirSonoridad('ffmpeg', 'x.wav', {}, async () => ({ codigo: 1, err: 'boom' }))
    expect(r).toEqual({ momentanea_max: null, integrada: null, causa: 'ffmpeg no pudo medir (1)' })
    const ok = await medirSonoridad('ffmpeg', 'x.wav', { desde: 1, dura: 2 }, async (_b, args) => { expect(args).toEqual(argumentosDeSonoridad('x.wav', 1, 2)); return { codigo: 0, err: SALIDA } })
    expect(ok).toEqual({ momentanea_max: -18, integrada: -19.6 })
  })
})

// ── medidas REALES con ffmpeg (el del sistema o el empaquetado, como en video-mezcla.test.ts) ──
function hallarFfmpeg(): string | null {
  if (spawnSync('ffmpeg', ['-version']).status === 0) return 'ffmpeg'
  try {
    const ruta = (createRequire(join(process.cwd(), 'package.json'))('@ffmpeg-installer/ffmpeg') as { path?: string }).path
    if (!ruta) return null
    if (spawnSync(ruta, ['-version']).status !== 0) { try { chmodSync(ruta, 0o755) } catch { /* sin permiso */ } }
    return spawnSync(ruta, ['-version']).status === 0 ? ruta : null
  } catch { return null }
}
const FF = hallarFfmpeg()
describe.runIf(process.env.EXIGIR_FFMPEG === '1' && !FF)('ffmpeg exigido (sonoridad)', () => { it('CI tiene ffmpeg', () => { expect(FF).not.toBeNull() }) })
describe.skipIf(!FF)('M6 · sonoridad REAL con ffmpeg (tonos con volumen conocido)', () => {
  it('🔴 un tono 10 dB más bajo mide 10 dB menos; la ganancia calculada lo deja 6 dB bajo la «voz»; el silencio no mide', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'sonoridad-test-'))
    const tono = (nombre: string, hz: number, dura: number, db: number) => {
      const ruta = join(dir, nombre)
      const r = spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=${dura}`, '-af', `volume=${db}dB`, '-ar', '48000', ruta])
      expect(r.status, String(r.stderr).slice(-300)).toBe(0) // corte: solo el final del error de ffmpeg en el mensaje de la prueba · firma CC3 2026-12-21
      return ruta
    }
    try {
      const voz = await medirSonoridad(ff, tono('voz.wav', 1000, 3, -6))
      const efecto = await medirSonoridad(ff, tono('efecto.wav', 1000, 0.6, -16))
      expect(voz.momentanea_max).not.toBeNull()
      expect(efecto.momentanea_max).not.toBeNull()
      expect(Math.abs(voz.momentanea_max! - efecto.momentanea_max! - 10)).toBeLessThan(1)
      // la ganancia que pide la cuenta, aplicada de verdad, deja el efecto ~6 dB bajo la voz
      const { ganancia_db } = gananciaDelEfecto(efecto.momentanea_max!, voz.momentanea_max!)
      const ajustado = await medirSonoridad(ff, tono('ajustado.wav', 1000, 0.6, -16 + ganancia_db))
      const v = veredictoDeLaMedida(ajustado.momentanea_max, voz.momentanea_max)
      expect(Math.abs(v.debajo_db! - ABAJO_DE_LA_VOZ_DB)).toBeLessThan(1)
      expect(v.en_rango).toBe(true)
      // una ventana de silencio no da medida
      const silencio = join(dir, 'silencio.wav')
      expect(spawnSync(ff, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '2', silencio]).status).toBe(0)
      expect((await medirSonoridad(ff, silencio)).momentanea_max).toBeNull()
      // la ventana: el tono de la voz, medido en 1–2 s, da lo mismo que entero (tono parejo)
      const ventana = await medirSonoridad(ff, join(dir, 'voz.wav'), { desde: 1, dura: 1 })
      expect(Math.abs(ventana.momentanea_max! - voz.momentanea_max!)).toBeLessThan(1)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 120_000)
})
