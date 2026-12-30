/**
 * 21-dic · M6 (CC3) · el nivel de cada efecto POR MEDIDA (`mezcla.efectos_medidos`, que la plataforma pide con `limites.video.efectos_medidos`, APAGADO).
 * Emilio (21:27Z): «nivel de efectos fijado por medida estándar (unos dB bajo la voz, audibles) y medido en cada pieza — Emilio NO elige a oído».
 * Lenovo (22:55Z): P2 ✅ 6 dB bajo la voz, aceptable 3–9, momentánea (400 ms) · P3 ✅ a Riesgos solo lo fuera de rango; todo al artefacto.
 * Lo puro (validar, argumentos, cuentas con un medidor falso, la cabecera) y, con ffmpeg REAL, el unidor ENTERO: la medida que devuelve y una
 * medida INDEPENDIENTE sobre el mp4 final (por banda, después del volumen parejo del final).
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { type MedidaDelSonido, nivelarLosEfectos, VENTANA_DEL_EFECTO_S, ventanaDelEfecto, verificarLaMedida } from '../efectos-medidos'
import { ABAJO_DE_LA_VOZ_DB, GANANCIA_MAX_DB, leerSonoridad, MARGEN_DE_LA_VOZ_S, type Sonoridad } from '../sonoridad'
import { argumentosDeLaReferencia, argumentosDeUnir, atenderUnir, BANDA_DE_LA_VOZ, BAJAR_POR_LA_VOZ, CABECERA_DE_LA_MEDIDA, type Mezcla, unir, validarMezcla } from '../video-unir'
// 22-dic · 🟡 k21/k22 de CC7: la cabecera se lee con lo que usa la PLATAFORMA (su constante y su lector), no con lo del unidor
import { CABECERA_DE_LA_MEDIDA as CABECERA_QUE_LEE_LA_PLATAFORMA, leerMedidaDelSonido } from '../../../../../src/lib/oficina/video/mezcla'

const ALMACEN = 'abcd.supabase.co'
const url = (n: string) => `https://${ALMACEN}/storage/v1/object/public/oficina/audio/${n}`
const clip = (n: number, s: number) => ({ url: `https://${ALMACEN}/storage/v1/object/public/oficina/videos/c${n}.mp4`, segundos: s })
const CLIPS = [clip(1, 3), clip(2, 4), clip(3, 3), clip(4, 2)]
const grafo = (a: string[]) => a[a.indexOf('-filter_complex') + 1]
const ENTRADAS = ['c0.mp4', 'c1.mp4', 'c2.mp4', 'c3.mp4']
const CON_AUDIO = [true, true, true, true]
const FX = [{ url: url('e'), en_s: 4, volumen_db: 0 }, { url: url('e'), en_s: 9, volumen_db: -3 }]

describe('validar `efectos_medidos`', () => {
  it('🔴 válido con abajo_db dentro del rango aceptable (3–9); fuera, error', () => {
    expect(validarMezcla({ efectos: [], efectos_medidos: { abajo_db: 6 } }, 12, ALMACEN).mezcla.efectos_medidos).toEqual({ abajo_db: 6 })
    expect(validarMezcla({ efectos: [], efectos_medidos: { abajo_db: 3 } }, 12, ALMACEN).errores).toEqual([])
    expect(validarMezcla({ efectos: [], efectos_medidos: { abajo_db: 9 } }, 12, ALMACEN).errores).toEqual([])
    for (const mal of [{ abajo_db: 2.9 }, { abajo_db: 9.1 }, { abajo_db: '6' }, {}, [], 6]) {
      const v = validarMezcla({ efectos: [], efectos_medidos: mal }, 12, ALMACEN)
      expect(v.errores, JSON.stringify(mal)).toEqual(['`mezcla.efectos_medidos.abajo_db` de 3 a 9'])
      expect(v.mezcla.efectos_medidos).toBeUndefined()
    }
  })
  it('sin la llave (o null): la mezcla no la trae, como hoy', () => {
    expect(validarMezcla({ efectos: [] }, 12, ALMACEN).mezcla).not.toHaveProperty('efectos_medidos')
    expect(validarMezcla({ efectos: [], efectos_medidos: null }, 12, ALMACEN).mezcla).not.toHaveProperty('efectos_medidos')
  })
})

describe('los argumentos con efectos medidos', () => {
  const pistas = (m: Mezcla, medir?: { fx: string; ref: string }) => ({ m, voz: m.voz.map((_, i) => `voz${i}`), musica: m.musica ? 'musica' : null, efectos: m.efectos.map((_, i) => `fx${i}`), ...(medir ? { medir } : {}) })
  const MEDIR = { fx: 'fx-med.wav', ref: 'ref-med.wav' }
  it('🔴 con voz: los efectos no pasan por el compresor; las dos pistas de medida salen de la MISMA pasada', () => {
    const m: Mezcla = { voz: [{ url: url('v'), en_s: 3 }], musica: null, efectos: FX, efectos_medidos: { abajo_db: 6 } }
    const a = argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m, MEDIR))
    const g = grafo(a)
    expect(g).toContain('[voz]asplit=4[voz_a][llave_amb][llave_mus][ref_med]')
    expect(g).toContain('[efectos_plenos]asplit=2[efectos][fx_med]')
    expect(g).not.toContain('[llave_fx]')
    expect(g).not.toContain(`[efectos_plenos][llave_fx]${BAJAR_POR_LA_VOZ}`)
    // cada efecto entra con SU volumen (la ganancia medida), sin nada que lo baje después
    expect(g).toContain('[5:a]volume=0dB,')
    expect(g).toContain('[6:a]volume=-3dB,')
    const i = a.indexOf('fx-med.wav')
    expect(a.slice(i - 6, i + 8)).toEqual(['-map', '[fx_med]', '-c:a', 'pcm_s16le', '-ar', '48000', 'fx-med.wav', '-map', '[ref_med]', '-c:a', 'pcm_s16le', '-ar', '48000', 'ref-med.wav']) // corte: las 2 salidas de medida, juntas · firma CC3 2026-12-21
    expect(a[a.indexOf('unido.mp4') + 1]).toBe('-map')
  })
  it('🔴 sin pista de voz: la referencia es el sonido de los clips en la banda de la voz', () => {
    const m: Mezcla = { voz: [], musica: null, efectos: FX, efectos_medidos: { abajo_db: 6 } }
    const g = grafo(argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m, MEDIR)))
    expect(g).toContain('asplit=2[amb][ref_clips]')
    expect(g).toContain(`[ref_clips]${BANDA_DE_LA_VOZ}[ref_med]`)
    expect(g).not.toContain('[llave_clips]')
    expect(g).toContain('[efectos_plenos]asplit=2[efectos][fx_med]')
  })
  it('🔴 gana sobre `efectos_sin_bajar`: no se suben ni se bajan', () => {
    const m: Mezcla = { voz: [{ url: url('v'), en_s: 3 }], musica: null, efectos: FX, efectos_sin_bajar: { refuerzo_db: 6 }, efectos_medidos: { abajo_db: 6 } }
    const g = grafo(argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m, MEDIR)))
    expect(g).not.toContain('[efectos_plenos]volume=6dB')
    expect(g).toContain('[efectos_plenos]asplit=2[efectos][fx_med]')
  })
  it('🔴 sin `efectos_medidos`, aunque vengan rutas de medida: los argumentos son IDÉNTICOS a los de hoy', () => {
    for (const voz of [[], [{ url: url('v'), en_s: 3 }]]) {
      for (const extra of [{}, { efectos_sin_bajar: { refuerzo_db: 6 } }]) {
        const m: Mezcla = { voz, musica: { url: url('m'), volumen_db: -6 }, efectos: FX, ...extra }
        expect(argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m, MEDIR))).toEqual(argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m)))
      }
    }
  })
  it('medidos sin rutas de medida: sin pistas de medida (el efecto pasa tal cual)', () => {
    const m: Mezcla = { voz: [], musica: null, efectos: FX, efectos_medidos: { abajo_db: 6 } }
    const a = argumentosDeUnir(ENTRADAS, CLIPS, CON_AUDIO, 720, 1280, 'unido.mp4', pistas(m))
    expect(grafo(a)).toContain('[efectos_plenos]anull[efectos]')
    expect(grafo(a)).not.toContain('_med]')
    expect(a.at(-1)).toBe('unido.mp4')
  })
  it('🔴 la pasada de referencia: solo sonido, los clips encadenados como al unir, `ref` de la voz y `lecho` sin efectos', () => {
    const conVoz: Mezcla = { voz: [{ url: url('v'), en_s: 3 }], musica: { url: url('m'), volumen_db: -6 }, efectos: FX, efectos_medidos: { abajo_db: 6 } }
    const a = argumentosDeLaReferencia(ENTRADAS, CLIPS, CON_AUDIO, pistas(conVoz), 'ref.wav', 'lecho.wav')
    const g = grafo(a)
    expect(a).not.toContain('libx264')
    expect(g).not.toContain(':v]')
    expect(g).toContain('[a0][a1]acrossfade=d=0.4:c1=tri:c2=tri[x1]')
    expect(g).toContain('[voz]asplit=2[ref][voz_l]')
    expect(g).toContain('[amb_l][voz_l][mus_l]amix=inputs=3')
    expect(g).not.toContain('fx0')
    expect(g).not.toContain(BAJAR_POR_LA_VOZ)
    expect(a.slice(-14)).toEqual(['-map', '[ref]', '-c:a', 'pcm_s16le', '-ar', '48000', 'ref.wav', '-map', '[lecho]', '-c:a', 'pcm_s16le', '-ar', '48000', 'lecho.wav']) // corte: las 2 salidas · firma CC3 2026-12-21
    // sin voz: la referencia es el sonido de los clips en la banda de la voz
    const g2 = grafo(argumentosDeLaReferencia(ENTRADAS, CLIPS, CON_AUDIO, pistas({ ...conVoz, voz: [], musica: null }), 'ref.wav', 'lecho.wav'))
    expect(g2).toContain(`[x3]asplit=2[amb_r][amb_l];[amb_r]${BANDA_DE_LA_VOZ}[ref]`)
    expect(g2).toContain('[amb_l]anull,atrim=duration=12[lecho]')
  })
  it('🔴 la pasada de referencia: el clip sin sonido lleva silencio de su largo (como al unir)', () => {
    const a = argumentosDeLaReferencia(ENTRADAS, CLIPS, [true, false, true, true], pistas({ voz: [], musica: null, efectos: FX }), 'ref.wav', 'lecho.wav')
    expect(a.join(' ')).toContain('-f lavfi -t 4.4 -i anullsrc=r=48000:cl=stereo')
    expect(grafo(a)).toContain('[4:a]aformat=sample_rates=48000')
  })
})

describe('las cuentas (medidor falso)', () => {
  /** un medidor falso: cada ruta + ventana devuelve lo que diga la tabla */
  const falso = (tabla: Record<string, Partial<Sonoridad>>) => async (_bin: string, ruta: string, o: { desde?: number; dura?: number } = {}) => {
    const k = o.desde !== undefined ? `${ruta}@${o.desde}` : ruta
    return { momentanea_max: null, integrada: null, ...(tabla[k] ?? {}) }
  }
  it('la ventana: medio segundo antes y un segundo después del efecto (sin pasar del inicio)', () => {
    expect(ventanaDelEfecto(4)).toEqual({ desde: 4 - MARGEN_DE_LA_VOZ_S, dura: MARGEN_DE_LA_VOZ_S + VENTANA_DEL_EFECTO_S })
    expect(ventanaDelEfecto(0.2)).toEqual({ desde: 0, dura: 0.2 + VENTANA_DEL_EFECTO_S })
    // u1 · los números a mano (no con la misma constante): medio segundo antes, UN segundo después
    expect(VENTANA_DEL_EFECTO_S).toBe(1)
    expect(ventanaDelEfecto(4)).toEqual({ desde: 3.5, dura: 1.5 })
    expect(ventanaDelEfecto(0.2)).toEqual({ desde: 0, dura: 1.2 })
  })
  it('🔴 u6 · la distancia pedida manda (no la de por omisión): 4 dB bajo la voz da 2 dB más que 6', async () => {
    const med = falso({ t0: { momentanea_max: -10 }, 'ref@3.5': { momentanea_max: -20 }, lecho: { integrada: -25 } })
    const a4 = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: 0 }], abajo_db: 4, ref: 'ref', lecho: 'lecho' }, med)
    const a8 = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: 0 }], abajo_db: 8, ref: 'ref', lecho: 'lecho' }, med)
    expect(a4.niveles.map((n) => n.ganancia_db)).toEqual([-14])
    expect(a8.niveles.map((n) => n.ganancia_db)).toEqual([-18])
  })
  it('🔴 con voz en la ventana: la ganancia deja el efecto 6 dB debajo de la voz', async () => {
    const r = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: 0 }], abajo_db: ABAJO_DE_LA_VOZ_DB, ref: 'ref', lecho: 'lecho' }, falso({ t0: { momentanea_max: -10 }, 'ref@3.5': { momentanea_max: -20 }, lecho: { integrada: -25 } }))
    expect(r.video_lufs).toBe(-25)
    expect(r.niveles).toEqual([{ i: 0, en_s: 4, toma_lufs: -10, referencia: { lufs: -20, de: 'voz' }, ganancia_db: -16, alcanza: true }])
  })
  it('🔴 sin voz en la ventana (silencio): contra el video entero', async () => {
    const r = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 9, volumen_db: 0 }], abajo_db: 6, ref: 'ref', lecho: 'lecho' }, falso({ t0: { momentanea_max: -30 }, 'ref@8.5': { momentanea_max: -60 }, lecho: { integrada: -22 } }))
    expect(r.niveles[0]).toMatchObject({ referencia: { lufs: -22, de: 'video' }, ganancia_db: 2, alcanza: true })
  })
  it('🔴 la toma no alcanza (muy baja): queda en el techo y lo dice', async () => {
    const r = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: 0 }], abajo_db: 6, ref: 'ref', lecho: null }, falso({ t0: { momentanea_max: -45 }, 'ref@3.5': { momentanea_max: -14 } }))
    expect(r.niveles[0]).toMatchObject({ ganancia_db: GANANCIA_MAX_DB, alcanza: false, causa: 'la toma no alcanza la distancia pedida ni con la ganancia máxima o mínima' })
  })
  it('🔴 nada inventado: sin medida de la toma o sin referencia, conserva su volumen y dice por qué', async () => {
    const sinToma = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: -3 }], abajo_db: 6, ref: 'ref', lecho: 'lecho' }, falso({ 'ref@3.5': { momentanea_max: -20 } }))
    expect(sinToma.niveles[0]).toMatchObject({ toma_lufs: null, ganancia_db: -3, alcanza: false, causa: 'no se pudo medir la toma del efecto' })
    const sinRef = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: -3 }], abajo_db: 6, ref: null, lecho: null, causa: 'la pasada de referencia falló (1)' }, falso({ t0: { momentanea_max: -10 } }))
    expect(sinRef.niveles[0]).toMatchObject({ referencia: null, ganancia_db: -3, alcanza: false, causa: 'la pasada de referencia falló (1)' })
    const sinNada = await nivelarLosEfectos({ bin: 'ff', tomas: ['t0'], efectos: [{ en_s: 4, volumen_db: 0 }], abajo_db: 6, ref: 'ref', lecho: 'lecho' }, falso({ t0: { momentanea_max: -10 } }))
    expect(sinNada.niveles[0].causa).toBe('no hay voz ni sonido del video con qué comparar')
  })
  it('🔴 lo medido en la pieza: dentro del rango o fuera, efecto por efecto', async () => {
    const niveles = [
      { i: 0, en_s: 4, toma_lufs: -10, referencia: { lufs: -20, de: 'voz' as const }, ganancia_db: -16, alcanza: true },
      { i: 1, en_s: 9, toma_lufs: -45, referencia: { lufs: -22, de: 'video' as const }, ganancia_db: 12, alcanza: false },
    ]
    const r = await verificarLaMedida({ bin: 'ff', fx: 'fx', ref: 'ref', niveles, video_lufs: -22, abajo_db: 6 }, falso({ 'fx@3.5': { momentanea_max: -26 }, 'ref@3.5': { momentanea_max: -20 }, 'fx@8.5': { momentanea_max: -33 }, 'ref@8.5': { momentanea_max: -70 } }))
    expect(r.abajo_db).toBe(6)
    expect(r.efectos.map((e) => e.medido)).toEqual([
      { efecto_lufs: -26, referencia_lufs: -20, debajo_db: 6, en_rango: true },
      { efecto_lufs: -33, referencia_lufs: -22, debajo_db: 11, en_rango: false },
    ])
  })
})

describe('la cabecera de la medida', () => {
  const pedido = { clips: CLIPS, relacion: '9:16', mezcla: { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 4 }], efectos_medidos: { abajo_db: 6 } } }
  const MEDIDA: MedidaDelSonido = { abajo_db: 6, video_lufs: -20, efectos: [] }
  it('🔴 el unidor recibe la mezcla con `efectos_medidos` y la medida vuelve en la cabecera (JSON codificado)', async () => {
    let recibida: Mezcla | null = null
    const r = await atenderUnir(pedido, ALMACEN, (async (_c, _a, _h, _f, m, _g, _o, _correr, alMedir) => { recibida = m ?? null; alMedir?.(MEDIDA); return Buffer.from('mp4') }) as typeof unir)
    expect(recibida!.efectos_medidos).toEqual({ abajo_db: 6 })
    expect(r.codigo).toBe(200)
    const c = (r as { cabeceras: Record<string, string> }).cabeceras
    expect(JSON.parse(decodeURIComponent(c[CABECERA_DE_LA_MEDIDA]))).toEqual(MEDIDA)
  })
  it('🔴 (k21/k22 de CC7) la plataforma la encuentra con SU nombre y la entiende con SU lector, aunque la medida traiga tildes; viaja solo en ASCII', async () => {
    const conTildes: MedidaDelSonido = { abajo_db: 6, video_lufs: null, efectos: [{ i: 0, en_s: 4, toma_lufs: null, referencia: null, ganancia_db: 0, alcanza: false, causa: 'la pasada de referencia falló (1)', medido: { efecto_lufs: null, referencia_lufs: null, debajo_db: null, en_rango: false } }] }
    const r = await atenderUnir(pedido, ALMACEN, (async (_c, _a, _h, _f, _m, _g, _o, _correr, alMedir) => { alMedir?.(conTildes); return Buffer.from('mp4') }) as typeof unir)
    const c = (r as { cabeceras: Record<string, string> }).cabeceras
    expect(CABECERA_QUE_LEE_LA_PLATAFORMA).toBe('X-Medida-Del-Sonido')
    const h = new Headers(c).get(CABECERA_QUE_LEE_LA_PLATAFORMA)
    expect(h).toMatch(/^[\x21-\x7e]+$/)
    expect(leerMedidaDelSonido(h)).toEqual(conTildes)
  })
  it('sin medida: no hay cabecera (como hoy)', async () => {
    const r = await atenderUnir(pedido, ALMACEN, (async () => Buffer.from('mp4')) as typeof unir)
    expect(Object.keys((r as { cabeceras: Record<string, string> }).cabeceras)).toEqual(['Content-Type', 'X-Ancho', 'X-Alto', 'X-Segundos'])
  })
})

// ───────────────────────── con ffmpeg real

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

describe.skipIf(!FF)('efectos medidos con ffmpeg REAL (el unidor entero)', () => {
  /** une con la mezcla y devuelve el mp4 y la medida; los clips «hablan» (1000 Hz) si `hablan[n]` */
  async function unirMidiendo(dir: string, m: Mezcla, tomas: Record<string, string>, hablan: boolean[]): Promise<{ salida: string; medida: MedidaDelSonido | null }> {
    const ff = FF as string
    const correr = (args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-y', ...args]); expect(r.status, String(r.stderr).slice(-400)).toBe(0) } // corte: solo el final del error · firma CC3 2026-12-21
    const archivos: Record<string, string> = { ...tomas }
    for (const n of [0, 1, 2, 3]) {
      const ruta = join(dir, `c${n}.mp4`)
      const audio = hablan[n] ? 'sine=frequency=1000:duration=4,volume=-6dB' : 'sine=frequency=150:duration=4,volume=-20dB'
      correr(['-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=24:duration=4', '-f', 'lavfi', '-i', audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', ruta])
      archivos[clip(n + 1, 0).url] = ruta
    }
    const servir = (async (u: string) => (archivos[u] ? new Response(readFileSync(archivos[u])) : new Response('', { status: 404 }))) as unknown as typeof fetch
    const antes = process.env.FFMPEG_BIN
    process.env.FFMPEG_BIN = ff
    const salida = join(dir, 'medido.mp4')
    let medida: MedidaDelSonido | null = null
    try { writeFileSync(salida, await unir(CLIPS, 720, 1280, servir, m, undefined, {}, undefined, (x) => { medida = x })) } finally {
      if (antes === undefined) delete process.env.FFMPEG_BIN
      else process.env.FFMPEG_BIN = antes
    }
    return { salida, medida }
  }
  /** medida INDEPENDIENTE sobre el mp4 final: la momentánea máxima de una banda estrecha alrededor de `hz`, en la ventana del efecto */
  const enLaPieza = (archivo: string, hz: number, en_s: number): number | null => {
    const v = ventanaDelEfecto(en_s)
    const r = spawnSync(FF as string, ['-hide_banner', '-nostdin', '-ss', String(v.desde), '-t', String(v.dura), '-i', archivo, '-vn', '-af', `bandpass=f=${hz}:width_type=q:w=4,bandpass=f=${hz}:width_type=q:w=4,ebur128`, '-f', 'null', '-'])
    return leerSonoridad(String(r.stderr)).momentanea_max
  }
  const tono = (dir: string, nombre: string, hz: number, db: number) => {
    const ruta = join(dir, `${nombre}.wav`)
    const r = spawnSync(FF as string, ['-hide_banner', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=0.5,volume=${db}dB`, '-ar', '48000', ruta])
    expect(r.status).toBe(0)
    return ruta
  }

  it('🔴 v14 de CC6 · encendido SIN efectos: ni pasada de referencia ni medida (no se guarda una medida vacía)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'efectos-medidos-'))
    try {
      const voz = join(dir, 'voz.wav')
      expect(spawnSync(FF as string, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=5', '-ar', '24000', '-ac', '1', voz]).status).toBe(0)
      const m: Mezcla = { voz: [{ url: url('voz'), en_s: 2 }], musica: null, efectos: [], efectos_medidos: { abajo_db: 6 } }
      const { medida } = await unirMidiendo(dir, m, { [url('voz')]: voz }, [false, false, false, false])
      // con la pasada y la medida corriendo, volvería una medida con `efectos: []`; sin efectos no vuelve ninguna
      expect(medida).toBeNull()
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 240_000)
  it('🔴 con pista de voz: una toma FUERTE y una SUAVE quedan las dos ~6 dB bajo la voz, medido por el unidor Y por fuera en el mp4 final', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'efectos-medidos-'))
    try {
      const voz = join(dir, 'voz.wav')
      expect(spawnSync(FF as string, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=5', '-ar', '24000', '-ac', '1', voz]).status).toBe(0)
      const fuerte = tono(dir, 'fuerte', 3000, 12)
      const suave = tono(dir, 'suave', 3000, -14)
      const m: Mezcla = { voz: [{ url: url('voz'), en_s: 2 }], musica: null, efectos: [{ url: url('f'), en_s: 3, volumen_db: 0 }, { url: url('s'), en_s: 5.5, volumen_db: 0 }], efectos_medidos: { abajo_db: 6 } }
      const { salida, medida } = await unirMidiendo(dir, m, { [url('voz')]: voz, [url('f')]: fuerte, [url('s')]: suave }, [false, false, false, false])
      expect(medida).not.toBeNull()
      const md = medida as unknown as MedidaDelSonido
      expect(md.efectos.map((e) => e.referencia?.de)).toEqual(['voz', 'voz'])
      // la fuerte se baja y la suave se sube: cada una lo suyo
      expect(md.efectos[0].ganancia_db).toBeLessThan(-6)
      expect(md.efectos[1].ganancia_db).toBeGreaterThan(0)
      for (const e of md.efectos) {
        expect(e.alcanza, JSON.stringify(e)).toBe(true)
        expect(e.medido.en_rango, JSON.stringify(e)).toBe(true)
        expect(Math.abs((e.medido.debajo_db as number) - 6), JSON.stringify(e)).toBeLessThan(1)
        // por FUERA, en el mp4 final (después del volumen parejo): el efecto (3000 Hz) contra la voz (1000 Hz) en la misma ventana
        const dif = (enLaPieza(salida, 1000, e.en_s) as number) - (enLaPieza(salida, 3000, e.en_s) as number)
        expect(Math.abs(dif - 6), `${e.en_s} s: ${dif} dB`).toBeLessThan(1.5)
      }
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 240_000)

  it('🔴 sin pista de voz: la voz de los clips (en su banda) es la referencia; donde callan, el video entero', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'efectos-medidos-'))
    try {
      const fx = tono(dir, 'fx', 3000, 0)
      const m: Mezcla = { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1.5, volumen_db: 0 }, { url: url('e'), en_s: 8.5, volumen_db: 0 }], efectos_medidos: { abajo_db: 6 } }
      const { salida, medida } = await unirMidiendo(dir, m, { [url('e')]: fx }, [true, false, false, false])
      const md = medida as unknown as MedidaDelSonido
      expect(md.efectos.map((e) => e.referencia?.de)).toEqual(['voz', 'video'])
      expect(md.efectos[0].medido.en_rango).toBe(true)
      const dif = (enLaPieza(salida, 1000, 1.5) as number) - (enLaPieza(salida, 3000, 1.5) as number)
      expect(Math.abs(dif - 6), `${dif} dB`).toBeLessThan(1.5)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 240_000)

  it('sin `efectos_medidos`: el unidor no mide (no llama a quien recibe la medida)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'efectos-medidos-'))
    try {
      const fx = tono(dir, 'fx', 3000, 0)
      const { medida } = await unirMidiendo(dir, { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1.5, volumen_db: 0 }] }, { [url('e')]: fx }, [true, false, false, false])
      expect(medida).toBeNull()
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 240_000)
})
