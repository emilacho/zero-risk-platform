/**
 * 30-nov · Sprint 3 · M6c (CC3) · la mezcla de 4 pistas en el unidor: ambiente de los clips + voz + música + efectos.
 * Lo puro (qué se valida, qué argumentos salen, y que SIN mezcla todo es idéntico a antes) y, donde haya ffmpeg, una mezcla REAL medida por banda:
 * cada pista es un tono propio (ambiente 440 Hz, voz 1000 Hz, música 200 Hz, efecto 3000 Hz) y se mide su nivel en cada momento.
 */
import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BAJAR_POR_LA_VOZ, BANDA_DE_LA_VOZ, EFECTO_DB, MAX_EFECTOS, REFUERZO_DB_MAX, MUSICA_DB, SIN_MEZCLA, VOLUMEN_DB_MAX, VOLUMEN_DB_MIN, argumentosDeUnir, atenderUnir, bajarPistas, unir, validarMezcla, validarUnir, type Mezcla } from '../video-unir.js'

const ALMACEN = 'abcd.supabase.co'
const url = (n: string) => `https://${ALMACEN}/storage/v1/object/public/oficina/audio/${n}`
const clip = (n: number, s: number) => ({ url: `https://${ALMACEN}/storage/v1/object/public/oficina/videos/c${n}.mp4`, segundos: s })
const CLIPS = [clip(1, 3), clip(2, 4), clip(3, 3), clip(4, 2)]
const grafo = (a: string[]) => a[a.indexOf('-filter_complex') + 1]
/** el número de entrada de ffmpeg de un archivo: cuántos `-i` hay antes del suyo (el `-i` que lo precede es el suyo) */
const entrada = (a: string[], archivo: string) => a.slice(0, a.indexOf(archivo) - 1).filter((x) => x === '-i').length

describe('validar la mezcla', () => {
  it('sin mezcla: vacía y sin errores; el pedido de unir la trae vacía', () => {
    expect(validarMezcla(undefined, 12, ALMACEN)).toEqual({ mezcla: SIN_MEZCLA, errores: [] })
    expect(validarMezcla(null, 12, ALMACEN)).toEqual({ mezcla: SIN_MEZCLA, errores: [] })
    const v = validarUnir({ clips: CLIPS, relacion: '9:16' }, ALMACEN)
    expect(v.ok && v.mezcla).toEqual(SIN_MEZCLA)
  })
  it('válida: tramos de voz, música y efectos con sus volúmenes (y los de omisión)', () => {
    const { mezcla, errores } = validarMezcla({
      voz: [{ url: url('v1.wav'), en_s: 0 }, { url: url('v2.wav'), en_s: 7.5 }],
      musica: { url: url('m.mp3') },
      efectos: [{ url: url('w.wav'), en_s: 2.98 }, { url: url('h.wav'), en_s: 11.9, volumen_db: -3 }],
    }, 12, ALMACEN)
    expect(errores).toEqual([])
    expect(mezcla.voz).toEqual([{ url: url('v1.wav'), en_s: 0 }, { url: url('v2.wav'), en_s: 7.5 }])
    expect(mezcla.musica).toEqual({ url: url('m.mp3'), volumen_db: MUSICA_DB })
    expect(mezcla.efectos).toEqual([{ url: url('w.wav'), en_s: 2.98, volumen_db: EFECTO_DB }, { url: url('h.wav'), en_s: 11.9, volumen_db: -3 }])
    expect(validarMezcla({ musica: { url: url('m.mp3'), volumen_db: VOLUMEN_DB_MIN } }, 12, ALMACEN).mezcla.musica?.volumen_db).toBe(VOLUMEN_DB_MIN)
    expect(validarMezcla({ efectos: [{ url: url('x'), en_s: 1, volumen_db: VOLUMEN_DB_MAX }] }, 12, ALMACEN).errores).toEqual([])
  })
  it('rechazos: forma, dirección de afuera, momento fuera del video, volumen fuera de rango, demasiados', () => {
    const errores = (m: unknown) => validarMezcla(m, 12, ALMACEN).errores.join(' | ')
    expect(errores([])).toMatch(/objeto/)
    expect(errores('voz')).toMatch(/objeto/)
    expect(errores({ voz: 'x' })).toMatch(/mezcla.voz/)
    expect(errores({ voz: [{ url: 'https://otro.com/v.wav', en_s: 1 }] })).toMatch(/voz 1: solo se baja de nuestro almacén/)
    expect(errores({ voz: [{ url: url('v'), en_s: 12 }] })).toMatch(/voz 1: `en_s`/) // el borde: ya terminó el video
    expect(errores({ voz: [{ url: url('v'), en_s: -0.1 }] })).toMatch(/voz 1: `en_s`/)
    expect(errores({ voz: [{ url: url('v'), en_s: '3' }] })).toMatch(/voz 1: `en_s`/)
    expect(errores({ voz: [{ url: url('v') }] })).toMatch(/voz 1: `en_s`/)
    expect(errores({ musica: { url: 'http://' + ALMACEN + '/m.mp3' } })).toMatch(/música: solo https/)
    expect(errores({ musica: { url: url('m'), volumen_db: VOLUMEN_DB_MAX + 0.5 } })).toMatch(/música: `volumen_db`/)
    expect(errores({ musica: { url: url('m'), volumen_db: '0' } })).toMatch(/música: `volumen_db`/)
    expect(errores({ musica: 'm.mp3' })).toMatch(/música: dirección inválida/)
    expect(errores({ efectos: [{ url: url('e'), en_s: 1, volumen_db: VOLUMEN_DB_MIN - 1 }] })).toMatch(/efecto 1: `volumen_db`/)
    expect(errores({ efectos: [{ url: 'https://otro.com/e.wav', en_s: 1 }] })).toMatch(/efecto 1: solo se baja de nuestro almacén/)
    expect(validarMezcla({ efectos: [{ url: 'https://otro.com/e.wav', en_s: 1 }] }, 12, ALMACEN).mezcla.efectos).toEqual([])
    expect(errores({ efectos: Array.from({ length: MAX_EFECTOS + 1 }, () => ({ url: url('e'), en_s: 1 })) })).toMatch(/mezcla.efectos/)
    expect(validarMezcla({ efectos: Array.from({ length: MAX_EFECTOS }, () => ({ url: url('e'), en_s: 1 })) }, 12, ALMACEN).errores).toEqual([])
  })
  it('el pedido de unir con una mezcla mala no pasa; el momento se mide contra lo que dura el video entero', () => {
    const malo = validarUnir({ clips: CLIPS, relacion: '9:16', mezcla: { voz: [{ url: url('v'), en_s: 12 }] } }, ALMACEN)
    expect(malo.ok).toBe(false)
    const bueno = validarUnir({ clips: CLIPS, relacion: '9:16', mezcla: { voz: [{ url: url('v'), en_s: 11.5 }] } }, ALMACEN)
    expect(bueno.ok && bueno.mezcla.voz.length).toBe(1)
  })
})

describe('argumentos de la mezcla', () => {
  const base = () => argumentosDeUnir(['a', 'b', 'c', 'd'], CLIPS, [true, true, false, true], 720, 1280, 'out.mp4')
  const con = (m: Mezcla) => argumentosDeUnir(['a', 'b', 'c', 'd'], CLIPS, [true, true, false, true], 720, 1280, 'out.mp4', {
    m, voz: m.voz.map((_, i) => `voz${i}`), musica: m.musica ? 'musica' : null, efectos: m.efectos.map((_, i) => `fx${i}`),
  })
  const COMPLETA: Mezcla = {
    voz: [{ url: url('v1'), en_s: 0.5 }, { url: url('v2'), en_s: 6 }],
    musica: { url: url('m'), volumen_db: -14 },
    efectos: [{ url: url('w'), en_s: 2.985, volumen_db: -6 }],
  }
  it('SIN mezcla (o vacía) los argumentos son exactamente los de antes', () => {
    expect(con(SIN_MEZCLA)).toEqual(base())
    expect(grafo(base())).not.toContain('amix')
  })
  it('las entradas nuevas van después de los clips y del silencio del clip mudo', () => {
    const a = con(COMPLETA)
    expect(entrada(a, 'voz0')).toBe(5) // 4 clips + 1 silencio
    expect(entrada(a, 'voz1')).toBe(6)
    expect(entrada(a, 'musica')).toBe(7)
    expect(entrada(a, 'fx0')).toBe(8)
    expect(grafo(a)).toContain('[5:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=500|500,apad,atrim=duration=12,')
    expect(grafo(a)).toContain('[6:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=6000|6000,')
    expect(grafo(a)).toContain('[8:a]volume=-6dB,aformat=sample_rates=48000:channel_layouts=stereo,adelay=2985|2985,')
  })
  it('la música entra UNA vez, en bucle, recortada al video y con su volumen', () => {
    const a = con(COMPLETA)
    const i = a.indexOf('musica')
    expect(a[i - 1]).toBe('-i')
    expect(a[i - 3]).toBe('-stream_loop')
    expect(a[i - 2]).toBe('-1')
    expect(grafo(a)).toContain('[7:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=duration=12,asetpts=PTS-STARTPTS,volume=-14dB[cama]')
    expect(a.filter((x) => x === 'musica').length).toBe(1)
  })
  it('con voz: el ambiente y la música bajan con la voz de llave; las 4 pistas se suman sin achicar; después, el apagado y el volumen parejo', () => {
    const g = grafo(con(COMPLETA))
    expect(g).toContain('[vz0][vz1]amix=inputs=2:duration=first,volume=2[voz]')
    expect(g).toContain('[voz]asplit=4[voz_a][llave_amb][llave_mus][llave_fx]')
    expect(g).toMatch(/\[x3\]\[llave_amb\]sidechaincompress=[^;]*\[amb\]/)
    expect(g).toMatch(/\[cama\]\[llave_mus\]sidechaincompress=[^;]*\[mus\]/)
    // 13-dic · los efectos también bajan con la voz de llave (nunca la tapan)
    expect(g).toContain(`[fx0]anull[efectos_plenos];[efectos_plenos][llave_fx]${BAJAR_POR_LA_VOZ}[efectos]`)
    expect(g).not.toContain('[llave_clips]')
    expect(g).toContain('[amb][voz_a][mus][efectos]amix=inputs=4:duration=first,volume=4,atrim=duration=12[mezcla]')
    expect(g).toMatch(/\[mezcla\]afade=t=out:st=11\.5:d=0\.5,loudnorm=[^;]*,atrim=duration=12\[a\]$/)
  })
  it('sin voz nada baja; sin música la llave sobrante se descarta; un solo tramo o efecto no necesita sumarse', () => {
    const soloMusica = grafo(con({ voz: [], musica: { url: url('m'), volumen_db: -14 }, efectos: [] }))
    expect(soloMusica).not.toContain('sidechaincompress')
    expect(soloMusica).toContain('[x3]anull[amb]')
    expect(soloMusica).toContain('[amb][mus]amix=inputs=2:duration=first,volume=2,')
    const soloVoz = grafo(con({ voz: [{ url: url('v'), en_s: 1 }], musica: null, efectos: [] }))
    expect(soloVoz).toContain('[vz0]anull[voz]')
    expect(soloVoz).toContain('[llave_mus]anullsink')
    expect(soloVoz).toContain('[amb][voz_a]amix=inputs=2:duration=first,volume=2,')
    const soloEfecto = grafo(con({ voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1, volumen_db: 0 }] }))
    expect(soloEfecto).toContain('[fx0]anull[efectos_plenos]')
    expect(soloEfecto).toContain('[amb][efectos]amix=inputs=2:duration=first,volume=2,')
  })
  it('13-dic · sin pista de voz, los efectos bajan con la voz que viene DENTRO de los clips (su banda), y el ambiente pasa entero', () => {
    const g = grafo(con({ voz: [], musica: null, efectos: [{ url: url('e1'), en_s: 1, volumen_db: 0 }, { url: url('e2'), en_s: 5, volumen_db: -3 }] }))
    expect(g).toContain('[x3]asplit=2[amb][llave_clips]')
    expect(g).toContain(`[llave_clips]${BANDA_DE_LA_VOZ}[llave_fx]`)
    expect(g).toContain(`[fx0][fx1]amix=inputs=2:duration=first,volume=2[efectos_plenos];[efectos_plenos][llave_fx]${BAJAR_POR_LA_VOZ}[efectos]`)
    expect(g).toContain('[amb][efectos]amix=inputs=2:duration=first,volume=2,')
    // el ambiente no baja (sin voz aparte no hay a quién dejarle lugar): solo los efectos pasan por el compresor
    expect(g.match(/sidechaincompress/g)?.length).toBe(1)
    // con música y sin voz: la música tampoco baja; los efectos sí
    const conMusica = grafo(con({ voz: [], musica: { url: url('m'), volumen_db: -14 }, efectos: [{ url: url('e'), en_s: 1, volumen_db: 0 }] }))
    expect(conMusica).toContain('[cama]anull[mus]')
    expect(conMusica).toContain(`[efectos_plenos][llave_fx]${BAJAR_POR_LA_VOZ}[efectos]`)
    expect(conMusica.match(/sidechaincompress/g)?.length).toBe(1)
  })
})

describe('bajar las pistas y atender el pedido de unir', () => {
  const M: Mezcla = {
    voz: [{ url: url('v-a'), en_s: 1 }, { url: url('v-b'), en_s: 5 }, { url: url('v-c'), en_s: 9 }],
    musica: { url: url('m'), volumen_db: -14 },
    efectos: [{ url: url('e-a'), en_s: 2, volumen_db: -6 }, { url: url('e-b'), en_s: 7, volumen_db: -6 }],
  }
  it('cada archivo bajado queda en el lugar de SU pista (el tramo i de voz ↔ el archivo i), aunque las descargas terminen en otro orden', async () => {
    const pedidos: string[] = []
    // la primera descarga es la más lenta: si el orden saliera de quién termina primero, se notaría
    const guardar = async (u: string, nombre: string) => { pedidos.push(u); await new Promise((r) => setTimeout(r, u.endsWith('-a') ? 30 : 1)); return `archivo-de-${u.split('/').pop()}-${nombre}` }
    const p = await bajarPistas(M, guardar)
    expect(p.voz).toEqual(['archivo-de-v-a-voz0', 'archivo-de-v-b-voz1', 'archivo-de-v-c-voz2'])
    expect(p.musica).toBe('archivo-de-m-musica')
    expect(p.efectos).toEqual(['archivo-de-e-a-fx0', 'archivo-de-e-b-fx1'])
    expect(p.m).toBe(M)
    expect(pedidos.sort()).toEqual([url('e-a'), url('e-b'), url('m'), url('v-a'), url('v-b'), url('v-c')].sort())
    expect((await bajarPistas({ voz: [], musica: null, efectos: [] }, guardar)).musica).toBeNull()
  })
  it('la ruta pasa al unidor los clips, las medidas y LA MEZCLA del pedido; responde el mp4 con sus cabeceras', async () => {
    const llamadas: unknown[][] = []
    const hacer = (async (...a: unknown[]) => { llamadas.push(a); return Buffer.from('mp4') }) as unknown as Parameters<typeof atenderUnir>[2]
    const cuerpo = { clips: CLIPS, relacion: '9:16', mezcla: { voz: [{ url: url('v'), en_s: 3 }], musica: { url: url('m') } } }
    const r = await atenderUnir(cuerpo, ALMACEN, hacer)
    expect(r.codigo).toBe(200)
    if (r.codigo !== 200) return
    expect(r.bytes.toString()).toBe('mp4')
    expect(r.cabeceras).toEqual({ 'Content-Type': 'video/mp4', 'X-Ancho': '720', 'X-Alto': '1280', 'X-Segundos': '12' })
    expect(llamadas.length).toBe(1)
    const [clips, ancho, alto, , mezcla] = llamadas[0]
    expect(clips).toEqual(CLIPS)
    expect([ancho, alto]).toEqual([720, 1280])
    expect(mezcla).toEqual({ voz: [{ url: url('v'), en_s: 3 }], musica: { url: url('m'), volumen_db: MUSICA_DB }, efectos: [] })
  })
  it('la ruta: pedido malo → 400 sin unir; si el unidor falla, el error sube (la ruta responde el 502)', async () => {
    let unidos = 0
    const hacer = (async () => { unidos++; throw new Error('ffmpeg no pudo unir (1): boom') }) as unknown as Parameters<typeof atenderUnir>[2]
    const malo = await atenderUnir({ clips: CLIPS, relacion: '9:16', mezcla: { voz: [{ url: url('v'), en_s: 99 }] } }, ALMACEN, hacer)
    expect(malo.codigo).toBe(400)
    expect(unidos).toBe(0)
    expect(malo.codigo !== 200 && malo.json.error).toBe('pedido_invalido')
    expect((await atenderUnir(null, ALMACEN, hacer)).codigo).toBe(400)
    await expect(atenderUnir({ clips: CLIPS, relacion: '9:16' }, ALMACEN, hacer)).rejects.toThrow('ffmpeg no pudo unir (1): boom')
    expect(unidos).toBe(1)
  })
})

// ── mezcla REAL con ffmpeg (el del sistema o el empaquetado en las dependencias, como en video-unir.test.ts) ──
function hallarFfmpeg(): string | null {
  if (spawnSync('ffmpeg', ['-version']).status === 0) return 'ffmpeg'
  try {
    const ruta = (createRequire(join(process.cwd(), 'package.json'))('@ffmpeg-installer/ffmpeg') as { path?: string }).path
    if (!ruta) return null
    if (spawnSync(ruta, ['-version']).status !== 0) { try { chmodSync(ruta, 0o755) } catch { /* sin permiso: se mide abajo */ } }
    return spawnSync(ruta, ['-version']).status === 0 ? ruta : null
  } catch { return null }
}
const FF = hallarFfmpeg()
/** 13-dic · cuánto más bajo, como mínimo, suena un efecto mientras habla la voz que el mismo efecto donde calla (el volumen parejo del final mueve las dos medidas) */
const BAJA_MINIMA_DB = 6
describe.runIf(process.env.EXIGIR_FFMPEG === '1' && !FF)('ffmpeg exigido (mezcla)', () => { it('CI tiene ffmpeg', () => { expect(FF).not.toBeNull() }) })
describe.skipIf(!FF)('mezcla real con ffmpeg (un tono por pista, medido por banda)', () => {
  it('la voz suena en su segundo, el ambiente y la música bajan mientras habla, la música dura todo el video y el efecto suena en el suyo', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'mezcla-test-'))
    const correr = (args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-y', ...args]); expect(r.status, String(r.stderr).slice(-400)).toBe(0) }
    /** el nivel medio (dB) de una banda estrecha alrededor de `hz`, entre `desde` y `desde + dura` */
    const nivel = (archivo: string, hz: number, desde: number, dura: number): number => {
      const r = spawnSync(ff, ['-hide_banner', '-ss', String(desde), '-t', String(dura), '-i', archivo, '-af', `bandpass=f=${hz}:width_type=q:w=10,bandpass=f=${hz}:width_type=q:w=10,volumedetect`, '-f', 'null', '-'])
      const m = /mean_volume: (-?[\d.]+) dB/.exec(String(r.stderr))
      return m ? Number(m[1]) : -120
    }
    try {
      // planos 3/4/3/2 como en video-unir.test.ts: el ffmpeg 4.1 empaquetado (el del CI) se cae con otros largos aun SIN mezcla (falla suya, no
      // del unidor: el 7.1 los une todos; medido el 30-nov, evidencia M6c). El del contenedor es el 5.1 de Debian.
      const clips = [0, 1, 2, 3].map((n) => {
        const ruta = join(dir, `c${n}.mp4`)
        correr(['-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=24:duration=4', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', ruta])
        return ruta
      })
      const voz = join(dir, 'voz.wav'); correr(['-f', 'lavfi', '-i', 'sine=frequency=1000:duration=2.5', '-ar', '24000', '-ac', '1', voz])
      const musica = join(dir, 'musica.m4a'); correr(['-f', 'lavfi', '-i', 'sine=frequency=200:duration=5', '-c:a', 'aac', musica]) // más corta que el video: va en bucle
      const efecto = join(dir, 'efecto.wav'); correr(['-f', 'lavfi', '-i', 'sine=frequency=3000:duration=0.4', '-ar', '48000', efecto])
      // 13-dic · un segundo efecto, el mismo, mientras habla la voz (en 4 s): tiene que sonar más bajo que el de los 9 s
      const m: Mezcla = { voz: [{ url: url('voz'), en_s: 3 }], musica: { url: url('m'), volumen_db: -6 }, efectos: [{ url: url('e'), en_s: 4, volumen_db: 0 }, { url: url('e'), en_s: 9, volumen_db: 0 }] }
      // por el unidor ENTERO (`unir`): baja cada archivo de «nuestro almacén» (aquí, un fetch falso que sirve los de la carpeta) y llama a ffmpeg
      const archivos: Record<string, string> = { [url('voz')]: voz, [url('m')]: musica, [url('e')]: efecto }
      clips.forEach((ruta, k) => { archivos[clip(k + 1, 0).url] = ruta })
      const servir = (async (u: string) => (archivos[u] ? new Response(readFileSync(archivos[u])) : new Response('', { status: 404 }))) as unknown as typeof fetch
      const antes = process.env.FFMPEG_BIN
      process.env.FFMPEG_BIN = ff
      const salida = join(dir, 'mezclado.mp4')
      try { writeFileSync(salida, await unir([clip(1, 3), clip(2, 4), clip(3, 3), clip(4, 2)], 720, 1280, servir, m)) } finally {
        if (antes === undefined) delete process.env.FFMPEG_BIN
        else process.env.FFMPEG_BIN = antes
      }
      // la voz: plena entre 3 y 5,5 s; antes no está
      expect(nivel(salida, 1000, 3.5, 1.5) - nivel(salida, 1000, 0.5, 1.5)).toBeGreaterThan(25)
      // mientras habla, el ambiente y la música bajan (comparado con el mismo largo, sin voz y lejos del final)
      expect(nivel(salida, 440, 6.5, 1.5) - nivel(salida, 440, 3.5, 1.5)).toBeGreaterThan(4)
      expect(nivel(salida, 200, 6.5, 1.5) - nivel(salida, 200, 3.5, 1.5)).toBeGreaterThan(4)
      // la música (5 s) sigue sonando al final del video (12 s): entró en bucle
      expect(nivel(salida, 200, 10, 1)).toBeGreaterThan(-45)
      // el efecto suena en su segundo y no antes
      expect(nivel(salida, 3000, 9, 0.35) - nivel(salida, 3000, 7, 0.35)).toBeGreaterThan(25)
      // 13-dic · el mismo efecto, mientras habla la voz, suena más bajo: no la tapa
      expect(nivel(salida, 3000, 9.05, 0.3) - nivel(salida, 3000, 4.05, 0.3)).toBeGreaterThan(BAJA_MINIMA_DB)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 180_000)

  it('13-dic · sin pista de voz, con la voz DENTRO de los clips: el efecto baja mientras los clips hablan y suena pleno donde callan', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'mezcla-test-'))
    const correr = (args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-y', ...args]); expect(r.status, String(r.stderr).slice(-400)).toBe(0) }
    const nivel = (archivo: string, hz: number, desde: number, dura: number): number => {
      const r = spawnSync(ff, ['-hide_banner', '-ss', String(desde), '-t', String(dura), '-i', archivo, '-af', `bandpass=f=${hz}:width_type=q:w=10,bandpass=f=${hz}:width_type=q:w=10,volumedetect`, '-f', 'null', '-'])
      const m = /mean_volume: (-?[\d.]+) dB/.exec(String(r.stderr))
      return m ? Number(m[1]) : -120
    }
    try {
      // los clips 1 y 2 «hablan» (1000 Hz, banda de la voz); el 3 y el 4 callan
      const clips = [0, 1, 2, 3].map((n) => {
        const ruta = join(dir, `c${n}.mp4`)
        const audio = n < 2 ? 'sine=frequency=1000:duration=4' : 'anullsrc=r=48000:cl=mono'
        correr(['-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=24:duration=4', '-f', 'lavfi', '-t', '4', '-i', audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', ruta])
        return ruta
      })
      const efecto = join(dir, 'efecto.wav'); correr(['-f', 'lavfi', '-i', 'sine=frequency=3000:duration=0.4', '-ar', '48000', efecto])
      const m: Mezcla = { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1.5, volumen_db: 0 }, { url: url('e'), en_s: 8.5, volumen_db: 0 }] }
      const archivos: Record<string, string> = { [url('e')]: efecto }
      clips.forEach((ruta, k) => { archivos[clip(k + 1, 0).url] = ruta })
      const servir = (async (u: string) => (archivos[u] ? new Response(readFileSync(archivos[u])) : new Response('', { status: 404 }))) as unknown as typeof fetch
      const antes = process.env.FFMPEG_BIN
      process.env.FFMPEG_BIN = ff
      const salida = join(dir, 'mezclado.mp4')
      try { writeFileSync(salida, await unir([clip(1, 3), clip(2, 4), clip(3, 3), clip(4, 2)], 720, 1280, servir, m)) } finally {
        if (antes === undefined) delete process.env.FFMPEG_BIN
        else process.env.FFMPEG_BIN = antes
      }
      // la voz de los clips sigue ahí, entera
      expect(nivel(salida, 1000, 1, 1.5) - nivel(salida, 1000, 8, 1.5)).toBeGreaterThan(25)
      // los dos efectos suenan…
      expect(nivel(salida, 3000, 8.55, 0.3) - nivel(salida, 3000, 7.5, 0.3)).toBeGreaterThan(25)
      // …pero el que cae mientras hablan los clips, más bajo
      expect(nivel(salida, 3000, 8.55, 0.3) - nivel(salida, 3000, 1.55, 0.3)).toBeGreaterThan(BAJA_MINIMA_DB)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 180_000)

  it('13-dic · ruido fuerte FUERA de la voz (olas, calle, cocina) no baja los efectos: solo los baja la voz', async () => {
    const ff = FF as string
    const dir = mkdtempSync(join(tmpdir(), 'mezcla-test-'))
    const correr = (args: string[]) => { const r = spawnSync(ff, ['-hide_banner', '-y', ...args]); expect(r.status, String(r.stderr).slice(-400)).toBe(0) }
    const nivel = (archivo: string, hz: number, desde: number, dura: number): number => {
      const r = spawnSync(ff, ['-hide_banner', '-ss', String(desde), '-t', String(dura), '-i', archivo, '-af', `bandpass=f=${hz}:width_type=q:w=10,bandpass=f=${hz}:width_type=q:w=10,volumedetect`, '-f', 'null', '-'])
      const m = /mean_volume: (-?[\d.]+) dB/.exec(String(r.stderr))
      return m ? Number(m[1]) : -120
    }
    try {
      // los clips 1 y 2 «hablan» (1000 Hz); el 3 y el 4 NO hablan pero traen ruido FUERTE fuera de la banda de la voz (100 Hz y 6000 Hz, cada uno
      // tan fuerte como la voz: los tres con amplitud 0,4): un grave de olas o de calle y un siseo de cocina. Ninguno de los dos es voz: el efecto ahí suena pleno
      const clips = [0, 1, 2, 3].map((n) => {
        const ruta = join(dir, `c${n}.mp4`)
        const audio = n < 2 ? ['-f', 'lavfi', '-i', 'aevalsrc=0.4*sin(2*PI*1000*t):s=48000:d=4'] : ['-f', 'lavfi', '-i', 'aevalsrc=0.4*sin(2*PI*100*t)+0.4*sin(2*PI*6000*t):s=48000:d=4']
        correr(['-f', 'lavfi', '-i', 'testsrc=size=720x1280:rate=24:duration=4', ...audio, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', ruta])
        return ruta
      })
      const efecto = join(dir, 'efecto.wav'); correr(['-f', 'lavfi', '-i', 'sine=frequency=3000:duration=0.4', '-ar', '48000', efecto])
      const m: Mezcla = { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1.5, volumen_db: 0 }, { url: url('e'), en_s: 8.5, volumen_db: 0 }] }
      const archivos: Record<string, string> = { [url('e')]: efecto }
      clips.forEach((ruta, k) => { archivos[clip(k + 1, 0).url] = ruta })
      const servir = (async (u: string) => (archivos[u] ? new Response(readFileSync(archivos[u])) : new Response('', { status: 404 }))) as unknown as typeof fetch
      const antes = process.env.FFMPEG_BIN
      process.env.FFMPEG_BIN = ff
      const salida = join(dir, 'mezclado.mp4')
      try { writeFileSync(salida, await unir([clip(1, 3), clip(2, 4), clip(3, 3), clip(4, 2)], 720, 1280, servir, m)) } finally {
        if (antes === undefined) delete process.env.FFMPEG_BIN
        else process.env.FFMPEG_BIN = antes
      }
      // el ruido está de verdad (y fuerte) donde cae el segundo efecto
      expect(nivel(salida, 100, 7.5, 1)).toBeGreaterThan(nivel(salida, 1000, 1, 1) - 3)
      expect(nivel(salida, 6000, 7.5, 1)).toBeGreaterThan(nivel(salida, 1000, 1, 1) - 3)
      // el efecto entre el ruido suena pleno, y mientras habla la voz, bajo. Cada efecto se mide contra SU fondo (el ruido allá, la voz acá: los
      // dos con la misma amplitud de origen), así el volumen parejo del final, que baja más el tramo más ruidoso, se cancela
      const efectoSobreElRuido = nivel(salida, 3000, 8.55, 0.3) - nivel(salida, 100, 7.5, 1)
      const efectoSobreLaVoz = nivel(salida, 3000, 1.55, 0.3) - nivel(salida, 1000, 1, 0.4)
      // en el origen el efecto (seno de amplitud 1/8) está 10,1 dB debajo de su fondo (amplitud 0,4): entre el ruido NO baja NADA (±2 dB) …
      const DE_ORIGEN_DB = 20 * Math.log10(0.125 / 0.4)
      expect(Math.abs(efectoSobreElRuido - DE_ORIGEN_DB)).toBeLessThan(2)
      // … y mientras habla la voz, sí baja
      expect(efectoSobreElRuido - efectoSobreLaVoz).toBeGreaterThan(BAJA_MINIMA_DB)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 180_000)
})


describe('16-dic · los efectos SIN bajar (Emilio: «las dos partes son idénticas»): opcional, sin él todo es como hoy', () => {
  const conM = (m: Mezcla) => argumentosDeUnir(['a', 'b', 'c', 'd'], CLIPS, [true, true, false, true], 720, 1280, 'out.mp4', {
    m, voz: m.voz.map((_, i) => `voz${i}`), musica: m.musica ? 'musica' : null, efectos: m.efectos.map((_, i) => `fx${i}`),
  })
  const errores = (m: unknown) => validarMezcla(m, 12, ALMACEN).errores.join(' | ')
  it('validar: `refuerzo_db` de 0 a REFUERZO_DB_MAX (12); fuera de eso, o sin número, es error y no entra', () => {
    expect(REFUERZO_DB_MAX).toBe(12)
    for (const r of [0, 6, 12]) expect(validarMezcla({ efectos: [{ url: url('e'), en_s: 1 }], efectos_sin_bajar: { refuerzo_db: r } }, 12, ALMACEN)).toEqual({ mezcla: { voz: [], musica: null, efectos: [{ url: url('e'), en_s: 1, volumen_db: EFECTO_DB }], efectos_sin_bajar: { refuerzo_db: r } }, errores: [] })
    for (const sb of [{ refuerzo_db: -1 }, { refuerzo_db: 12.5 }, { refuerzo_db: '6' }, { refuerzo_db: Number.NaN }, {}, [], 6]) {
      expect(errores({ efectos_sin_bajar: sb })).toMatch(/mezcla\.efectos_sin_bajar\.refuerzo_db/)
      expect('efectos_sin_bajar' in validarMezcla({ efectos_sin_bajar: sb }, 12, ALMACEN).mezcla).toBe(false)
    }
    // ausente o null: como hoy, sin el campo
    expect('efectos_sin_bajar' in validarMezcla({ efectos: [] }, 12, ALMACEN).mezcla).toBe(false)
    expect(validarMezcla({ efectos_sin_bajar: null }, 12, ALMACEN)).toEqual({ mezcla: SIN_MEZCLA, errores: [] })
  })
  it('con voz: el ambiente y la música siguen bajando; los efectos NO (sin llave) y suben su refuerzo', () => {
    const g = grafo(conM({ voz: [{ url: url('v'), en_s: 0.5 }], musica: { url: url('m'), volumen_db: -14 }, efectos: [{ url: url('w'), en_s: 2, volumen_db: -6 }], efectos_sin_bajar: { refuerzo_db: 6 } }))
    expect(g).toContain('[voz]asplit=3[voz_a][llave_amb][llave_mus]')
    expect(g).not.toContain('llave_fx')
    expect(g).toContain('[fx0]anull[efectos_plenos];[efectos_plenos]volume=6dB[efectos]')
    expect(g.match(/sidechaincompress/g)?.length).toBe(2)
    expect(g).toContain('[amb][voz_a][mus][efectos]amix=inputs=4:duration=first,volume=4,')
  })
  it('sin pista de voz: ni la llave de los clips ni compresor; el ambiente pasa entero y los efectos con su refuerzo (0 = como vienen)', () => {
    const g = grafo(conM({ voz: [], musica: null, efectos: [{ url: url('e1'), en_s: 1, volumen_db: 0 }, { url: url('e2'), en_s: 5, volumen_db: -3 }], efectos_sin_bajar: { refuerzo_db: 0 } }))
    expect(g).not.toContain('llave_clips')
    expect(g).not.toContain('sidechaincompress')
    expect(g).toContain('[x3]anull[amb]')
    expect(g).toContain('[fx0][fx1]amix=inputs=2:duration=first,volume=2[efectos_plenos];[efectos_plenos]volume=0dB[efectos]')
  })
  it('el mismo pedido SIN el campo da exactamente el grafo de hoy (los efectos bajan con la voz)', () => {
    const m: Mezcla = { voz: [{ url: url('v'), en_s: 0.5 }], musica: null, efectos: [{ url: url('w'), en_s: 2, volumen_db: -6 }] }
    const g = grafo(conM(m))
    expect(g).toContain(`[efectos_plenos][llave_fx]${BAJAR_POR_LA_VOZ}[efectos]`)
    expect(g).not.toContain('volume=0dB[efectos]')
  })
})
