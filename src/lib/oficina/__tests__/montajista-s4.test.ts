/**
 * SPRINT 4 · EL MONTAJISTA · módulo puro (contrato, lector, verificación exacta, pedido al agente) · CC1 · 13-dic.
 * Material de práctica GENÉRICO (un diálogo en dos tomas, una toma de comida, una grabación de pantalla muda): el código no sabe de clientes.
 */
import { describe, expect, it } from 'vitest'
import {
  AGENTE_MONTAJISTA, CONTRATO_MONTAJE, clipLegible, devolucionDeLaRevision, duracionDeLaLinea, ESQUEMA_MONTAJE, leerListaDeCortes,
  tareaDelMontajista, verificarLista, type MaterialDelClip,
} from '../video/montajista'

const MATERIAL: MaterialDelClip[] = [
  {
    video_id: 'v-toma1', nombre: 'toma 1', duracion_s: 40, tiene_audio: true,
    transcripcion: [{ desde: 2, hasta: 6.5, texto: 'Ya llegó a la ciudad.' }, { desde: 8, hasta: 12, texto: 'Te lo traen a la puerta de tu casa.' }],
    palabras: [{ desde: 2, hasta: 2.4, texto: 'Ya' }, { desde: 2.4, hasta: 3, texto: 'llegó' }, { desde: 8, hasta: 8.3, texto: 'Te' }, { desde: 8.3, hasta: 8.6, texto: 'lo' }, { desde: 8.6, hasta: 9.4, texto: 'traen' }],
    texto_oido: 'ya llegó a la ciudad … te lo traen a la puerta de tu casa',
    descripcion: [{ desde: 0, hasta: 40, texto: 'mujer en la playa hablando al celular' }],
  },
  {
    video_id: 'v-toma2', nombre: 'toma 2', duracion_s: 35, tiene_audio: true,
    transcripcion: [{ desde: 1, hasta: 4, texto: 'Comemos juntos.' }], palabras: [],
    descripcion: [{ desde: 0, hasta: 35, texto: 'mujer en la playa, sonríe' }],
  },
  {
    video_id: 'v-plato', nombre: 'plato servido', duracion_s: 9, tiene_audio: true, transcripcion: [],
    descripcion: [{ desde: 0, hasta: 9, texto: 'plato servido, mano exprime limón' }],
    resumen: 'el plato servido', etiquetas: ['plato servido', 'limón'], calidad: [{ desde: 7, hasta: 9, nota: 'movido' }],
  },
  { video_id: 'v-pantalla', nombre: 'grabación de pantalla', duracion_s: 60, tiene_audio: false, transcripcion: [], descripcion: [{ desde: 0, hasta: 60, texto: 'videollamada' }] },
]
const RANGO = { min: 6, max: 45 }
const lista = (o: Record<string, unknown>) => leerListaDeCortes(o)
const BUENA = {
  duracion_s: 11.5,
  linea: [
    { orden: 2, video_id: 'v-toma1', desde: 8, hasta: 12, para_que: 'la promesa', dice: 'Te lo traen a la puerta de tu casa.' },
    { orden: 1, video_id: 'v-toma1', desde: 2, hasta: 6.5, para_que: 'el gancho' },
    { orden: 3, video_id: 'v-toma2', desde: 1, hasta: 4, para_que: 'el cierre' },
  ],
  encima: [{ video_id: 'v-plato', desde: 0, hasta: 2.5, en_s: 5, para_que: 'se nombra la comida' }],
  gancho: { en_s: 0, texto: 'Ya llegó' },
  cierre: { texto: 'Pide el tuyo' },
  notas: ['  la toma 2 tiene mejor luz '],
  faltantes: [],
}

describe('S4 · el montajista: lo que el agente devuelve', () => {
  it('🔴 el contrato y el agente son datos estables', () => {
    expect(ESQUEMA_MONTAJE).toBe('lista_de_cortes.v1')
    expect(AGENTE_MONTAJISTA).toBe('video-editor') // 16-dic · el montajista se fusionó en el editor de video (migración 202612160800)
    expect(() => JSON.parse(CONTRATO_MONTAJE.slice(0, CONTRATO_MONTAJE.indexOf('  (')))).not.toThrow()
  })
  it('🔴 la línea se ordena por `orden` (lo decide el agente); `dice` vacío no se guarda; los textos se recortan', () => {
    const l = lista(BUENA)
    expect(l.linea.map((c) => c.para_que)).toEqual(['el gancho', 'la promesa', 'el cierre'])
    expect('dice' in l.linea[0]).toBe(false)
    expect(l.linea[1].dice).toBe('Te lo traen a la puerta de tu casa.')
    expect(l.notas).toEqual(['la toma 2 tiene mejor luz'])
    expect(l.gancho).toEqual({ en_s: 0, texto: 'Ya llegó' })
    expect(l.cierre).toEqual({ texto: 'Pide el tuyo' })
  })
  it('🔴 un tramo sin clip o sin tiempos se descarta (no se inventa); números en texto valen; gancho sin texto = null', () => {
    const l = lista({ linea: [{ orden: 1, video_id: '', desde: 0, hasta: 1 }, { orden: 2, video_id: 'v-toma1', desde: '2', hasta: '6.5' }, { orden: 3, video_id: 'v-toma1', desde: 1 }, 'basura'], encima: [{ video_id: 'v-plato', desde: 0, hasta: 1 }], gancho: { texto: '  ' }, cierre: null })
    expect(l.linea).toEqual([{ orden: 2, video_id: 'v-toma1', desde: 2, hasta: 6.5, para_que: '' }])
    expect(l.encima).toEqual([])
    expect(l.gancho).toBeNull()
    expect(l.cierre).toBeNull()
    expect(l.duracion_s).toBeNull()
  })
  it('🔴 sin `orden`, la línea conserva el orden en que llegó', () => {
    const l = lista({ linea: [{ video_id: 'v-toma2', desde: 1, hasta: 4 }, { video_id: 'v-toma1', desde: 2, hasta: 6.5 }] })
    expect(l.linea.map((c) => c.video_id)).toEqual(['v-toma2', 'v-toma1'])
  })
  it('🔴 dos tramos con el mismo `orden` quedan en el orden en que llegaron (sabotaje m2)', () => {
    const l = lista({ linea: [{ orden: 2, video_id: 'v-plato', desde: 0, hasta: 1 }, { orden: 1, video_id: 'v-toma2', desde: 1, hasta: 4 }, { orden: 1, video_id: 'v-toma1', desde: 2, hasta: 6.5 }] })
    expect(l.linea.map((c) => c.video_id)).toEqual(['v-toma2', 'v-toma1', 'v-plato'])
  })
  it('🔴 la duración es la suma de la línea; lo de encima no alarga', () => {
    expect(duracionDeLaLinea(lista(BUENA))).toBe(11.5)
  })
})

describe('S4 · el montajista: la verificación exacta', () => {
  it('🔴 una lista buena pasa sin errores ni avisos', () => {
    expect(verificarLista(lista(BUENA), MATERIAL, RANGO)).toEqual({ errores: [], avisos: [] })
  })
  it('🔴 errores: línea vacía', () => {
    expect(verificarLista(lista({ linea: [] }), MATERIAL, RANGO).errores).toEqual(['la línea está vacía: no hay ningún tramo con clip, desde y hasta'])
  })
  it('🔴 errores: clip que no existe, tiempos fuera del clip y al revés', () => {
    const r = verificarLista(lista({ linea: [
      { orden: 1, video_id: 'v-inventado', desde: 0, hasta: 3 },
      { orden: 2, video_id: 'v-plato', desde: 5, hasta: 9.5 },
      { orden: 3, video_id: 'v-toma2', desde: 4, hasta: 4 },
      { orden: 4, video_id: 'v-toma2', desde: -1, hasta: 2 },
    ] }), MATERIAL, RANGO)
    expect(r.errores).toContain('tramo 1 de la línea: el clip «v-inventado» no está en el material')
    expect(r.errores).toContain('tramo 2 de la línea: 5–9.5 s se sale del clip «plato servido», que dura 9 s')
    expect(r.errores).toContain('tramo 3 de la línea: «hasta» (4) tiene que ser mayor que «desde» (4)')
    expect(r.errores).toContain('tramo 4 de la línea: -1–2 s se sale del clip «toma 2», que dura 35 s')
  })
  it('🔴 la tolerancia de redondeo (0,05 s) no da error; un poco más, sí', () => {
    const ok = verificarLista(lista({ linea: [{ orden: 1, video_id: 'v-plato', desde: 0, hasta: 9.04 }] }), MATERIAL, RANGO)
    expect(ok.errores).toEqual([])
    const mal = verificarLista(lista({ linea: [{ orden: 1, video_id: 'v-plato', desde: 0, hasta: 9.1 }] }), MATERIAL, RANGO)
    expect(mal.errores).toHaveLength(1)
  })
  it('🔴 errores: duración fuera del rango del brief (por arriba y por abajo)', () => {
    expect(verificarLista(lista({ linea: [{ orden: 1, video_id: 'v-toma1', desde: 2, hasta: 6.5 }] }), MATERIAL, RANGO).errores).toEqual(['la línea dura 4.5 s y el brief pide entre 6 y 45 s'])
    const larga = lista({ linea: [{ orden: 1, video_id: 'v-toma1', desde: 0, hasta: 40 }, { orden: 2, video_id: 'v-toma2', desde: 0, hasta: 10 }] })
    expect(verificarLista(larga, MATERIAL, RANGO).errores).toEqual(['la línea dura 50 s y el brief pide entre 6 y 45 s'])
  })
  it('🔴 errores: toma de apoyo fuera de la línea o de su clip', () => {
    const r = verificarLista(lista({ ...BUENA, encima: [
      { video_id: 'v-plato', desde: 0, hasta: 3, en_s: 10, para_que: '' },
      { video_id: 'v-plato', desde: 0, hasta: 1, en_s: -1, para_que: '' },
      { video_id: 'v-plato', desde: 8, hasta: 10, en_s: 0, para_que: '' },
      { video_id: 'v-nada', desde: 0, hasta: 1, en_s: 0, para_que: '' },
    ] }), MATERIAL, RANGO)
    expect(r.errores).toEqual([
      'toma de apoyo 1: va del segundo 10 al 13 de la línea, que dura 11.5 s',
      'toma de apoyo 2: va del segundo -1 al 0 de la línea, que dura 11.5 s',
      'toma de apoyo 3: 8–10 s se sale del clip «plato servido», que dura 9 s',
      'toma de apoyo 4: el clip «v-nada» no está en el material',
    ])
  })
  it('🔴 avisos (no frenan): corte que parte una palabra, tramo sin audio, duración declarada distinta', () => {
    const r = verificarLista(lista({ duracion_s: 30, linea: [
      { orden: 1, video_id: 'v-toma1', desde: 2.7, hasta: 8.9 },
      { orden: 2, video_id: 'v-pantalla', desde: 0, hasta: 3 },
    ] }), MATERIAL, RANGO)
    expect(r.errores).toEqual([])
    expect(r.avisos).toEqual([
      'tramo 1 de la línea: empieza en 2.7 s, en medio de la palabra «llegó» (2.4–3 s)',
      'tramo 1 de la línea: termina en 8.9 s, en medio de la palabra «traen» (8.6–9.4 s)',
      'tramo 2 de la línea: el clip «grabación de pantalla» no tiene audio; en ese tramo no se oye nada',
      'declaraste 30 s y la suma de los tramos da 9.2 s',
    ])
  })
  it('🔴 cortar justo en el borde de una palabra no es partirla', () => {
    const r = verificarLista(lista({ linea: [{ orden: 1, video_id: 'v-toma1', desde: 2.4, hasta: 8.6 }] }), MATERIAL, RANGO)
    expect(r.avisos).toEqual([])
  })
  it('🔴 la devolución al agente lleva cada error y, aparte, los avisos', () => {
    const t = devolucionDeLaRevision({ errores: ['e1', 'e2'], avisos: ['a1'] })
    expect(t).toContain('- e1\n- e2')
    expect(t).toMatch(/no impiden ejecutar\):\n- a1/)
    expect(devolucionDeLaRevision({ errores: ['e1'], avisos: [] })).not.toMatch(/avisos/)
  })
})

describe('S4 · el montajista: el pedido al agente', () => {
  it('🔴 cada clip legible: duración, audio, lo que se dice con tiempos, lo que se ve, etiquetas y calidad', () => {
    expect(clipLegible(MATERIAL[3])).toContain('SIN audio (solo sirve como imagen)')
    expect(clipLegible(MATERIAL[3])).toContain('- No se dice nada.')
    const t1 = clipLegible(MATERIAL[0])
    expect(t1).toContain('  - 8–12 s: Te lo traen a la puerta de tu casa.')
    expect(t1).toContain('Lo que se oye, entero')
    const p = clipLegible(MATERIAL[2])
    expect(p).toContain('- Qué es: el plato servido')
    expect(p).toContain('- Etiquetas: plato servido, limón')
    expect(p).toContain('- Ojo con la calidad:\n  - 7–9 s: movido')
  })
  it('🔴 el pedido trae la pieza, el brief, todo el material, el contrato; la devolución y el error de formato solo si los hay', () => {
    const base = { brief_texto: 'Contar que ya hay entrega a domicilio.', red: 'Instagram', formato: 'reel', segundos: { min: 30, max: 45 }, material: MATERIAL, contrato: CONTRATO_MONTAJE }
    const t = tareaDelMontajista(base)
    expect(t).toContain('de 30 a 45 s, armado SOLO con el material grabado')
    expect(t).toContain('Contar que ya hay entrega a domicilio.')
    expect(t).toContain('## El material (4 clips)')
    for (const m of MATERIAL) expect(t).toContain(`### ${m.video_id}`)
    expect(t.endsWith(CONTRATO_MONTAJE)).toBe(true)
    expect(t).not.toContain('El guion de la mesa')
    // 16-dic · sin guion, el trabajo es el de antes (elige y ordena él)
    expect(t).toContain('Arma el montaje: elige las mejores frases')
    expect(t).not.toContain('no se puede ejecutar')
    const t2 = tareaDelMontajista({ ...base, guion_texto: 'plano 1…', devolucion: devolucionDeLaRevision({ errores: ['x'], avisos: [] }), errorDeFormato: 'falta linea' })
    expect(t2).toContain('## El guion de la mesa creativa (monta según esto)\nplano 1…')
    // 16-dic · DECISIÓN de Emilio · con guion, monta según el guion: no cambia el concepto y lo que falta va a faltantes con el número del plano
    expect(t2).toContain('Monta el guion de la mesa, plano por plano')
    expect(t2).toContain('No cambies el concepto, el gancho ni el cierre del guion')
    expect(t2).not.toContain('Arma el montaje: elige las mejores frases')
    expect(t2).toContain('## Tu lista no se puede ejecutar todavía')
    expect(t2).toContain('## Corrige el formato\nfalta linea')
  })
  it('🔴 el código no nombra a un cliente, un generador ni reglas de gusto: el pedido solo describe el trabajo', () => {
    const t = tareaDelMontajista({ brief_texto: '', red: 'TikTok', formato: 'reel', segundos: { min: 15, max: 30 }, material: [], contrato: CONTRATO_MONTAJE })
    expect(t).toContain('(sin texto)')
    expect(t).toContain('(ninguno)')
  })
})
