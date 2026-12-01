/**
 * 30-nov · M14 · el director revisa escena por escena antes de unir (GO Lenovo, Emilio aprobó 29-nov 16:45Z · reels 18 y 20) · CC1.
 * Piezas puras: el pedido al director, la lectura de su dictamen y qué planos se rehacen. Juzga el agente; el código solo lee. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { dictamenLegible, efectosParaElDirector, efectosQueQuedan, ESQUEMA_DIRECTOR, instantesDelClip, leerDirector, notaDelDirector, planosARehacer, tareaDelDirector, VUELTAS_DEL_DIRECTOR, type ClipParaElDirector } from '../video/director'
import { ESQUEMAS, validar } from '../salida'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import { ESQUEMAS_REGISTRADOS } from '../plantilla'
import type { Plano } from '../video/guion'

const PLANOS = [
  { n: 2, desde: 4, hasta: 8, se_ve: 'la olla abierta', rol: 'revelación', movimiento: 'push-in lento' },
  { n: 1, desde: 0, hasta: 4, se_ve: 'la olla tapada', rol: 'gancho', dice: 'hoy se cocina' },
] as unknown as Plano[]
const C = (n: number, parte: 'inicio' | 'medio' | 'final', s: number) => ({ parte, segundo: s, url: `https://almacen.example/clips/p${n}-${parte}.jpg` })
const CLIPS: ClipParaElDirector[] = [
  { n: 1, lamina: 'https://almacen.example/clave/p1.png', cuadros: [C(1, 'inicio', 0.3), C(1, 'medio', 2), C(1, 'final', 3.7)] },
  { n: 2, lamina: null, cuadros: [C(2, 'inicio', 0.3), C(2, 'medio', 2), C(2, 'final', 3.7)] },
]

describe('el formato del dictamen está registrado en los tres lugares', () => {
  it('🔴 esquema, contrato y lista', () => {
    expect(ESQUEMAS[ESQUEMA_DIRECTOR]).toBeDefined()
    expect(CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR]).toContain('"veredicto": "rehacer"')
    expect(ESQUEMAS_REGISTRADOS as readonly string[]).toContain(ESQUEMA_DIRECTOR)
  })
  it('🔴 el esquema acepta aprobado/rehacer y rechaza otro veredicto o un plano sin veredicto', () => {
    const e = ESQUEMAS[ESQUEMA_DIRECTOR]
    expect(validar(e, { por_plano: [{ plano: 1, veredicto: 'aprobado' }, { plano: 2, veredicto: 'rehacer', motivo: 'x' }] })).toEqual([])
    expect(validar(e, { por_plano: [{ plano: 1, veredicto: 'quizás' }] }).length).toBeGreaterThan(0)
    expect(validar(e, { por_plano: [{ plano: 1 }] }).length).toBeGreaterThan(0)
    expect(validar(e, {}).length).toBeGreaterThan(0)
  })
})

describe('leer el dictamen', () => {
  it('🔴 se rehacen solo los marcados «rehacer» con motivo; los aprobados no', () => {
    const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'aprobado', motivo: '' }, { plano: 2, veredicto: 'rehacer', motivo: 'la olla sale tapada: tiene que estar abierta' }] }, [1, 2])
    expect(d.rehacer).toEqual([2])
    expect(d.sin_veredicto).toEqual([])
    expect(d.por_plano.map((x) => x.veredicto)).toEqual(['aprobado', 'rehacer'])
  })
  it('🔴 «rehacer» sin motivo no se rehace a ciegas: queda sin dictamen usable', () => {
    const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'rehacer', motivo: '  ' }, { plano: 2, veredicto: 'aprobado' }] }, [1, 2])
    expect(d.rehacer).toEqual([])
    expect(d.sin_veredicto).toEqual([1])
  })
  it('🔴 un plano del guion que el director no dictaminó queda sin dictamen; uno que no existe se ignora; el repetido vale el primero', () => {
    const d = leerDirector({ por_plano: [{ plano: 2, veredicto: 'aprobado' }, { plano: 9, veredicto: 'rehacer', motivo: 'x' }, { plano: 2, veredicto: 'rehacer', motivo: 'y' }] }, [1, 2])
    expect(d.sin_veredicto).toEqual([1])
    expect(d.rehacer).toEqual([])
    expect(d.por_plano).toEqual([{ plano: 2, veredicto: 'aprobado', motivo: '' }])
  })
  it('el dictamen sale en el orden del guion, aunque el agente lo diera desordenado', () => {
    const d = leerDirector({ por_plano: [{ plano: 2, veredicto: 'aprobado' }, { plano: 1, veredicto: 'aprobado' }] }, [1, 2])
    expect(d.por_plano.map((x) => x.plano)).toEqual([1, 2])
  })
})

describe('qué se rehace y cuántas veces', () => {
  const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'rehacer', motivo: 'm' }, { plano: 2, veredicto: 'aprobado' }] }, [1, 2])
  it('🔴 una sola vuelta: en la primera se rehace; en la segunda nunca (se une el mejor y la ficha lo dice)', () => {
    expect(VUELTAS_DEL_DIRECTOR).toBe(1)
    expect(planosARehacer(d, 0)).toEqual([1])
    expect(planosARehacer(d, 1)).toEqual([])
    expect(planosARehacer(d, 5)).toEqual([])
  })
  it('🔴 la nota del director pide corregir eso y conservar lo demás', () => {
    expect(notaDelDirector('  la olla sale tapada ')).toBe("Director's note for this retake (fix this and keep everything else as asked): la olla sale tapada")
  })
  it('el dictamen legible lo dice plano por plano', () => {
    const t = dictamenLegible(d, 0)
    expect(t).toContain('rehacer plano 1')
    expect(t).toContain('- plano 2: aprobado')
    expect(dictamenLegible(leerDirector({ por_plano: [{ plano: 1, veredicto: 'aprobado' }] }, [1, 2]), 1)).toContain('sin dictamen usable: plano 2')
  })
})

describe('el pedido al director', () => {
  const { task, images } = tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato: CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR], vuelta: 0 })
  it('🔴 por plano y en el orden del guion: primero la lámina aprobada, después los cuadros de su clip', () => {
    expect(images).toEqual([CLIPS[0].lamina, ...CLIPS[0].cuadros.map((c) => c.url), ...CLIPS[1].cuadros.map((c) => c.url)])
    expect(task).toContain('- imagen 1: LÁMINA APROBADA del plano 1')
    expect(task).toContain('- imagen 5: clip del plano 2 (inicio), segundo 0.3 del clip')
    expect(task.indexOf('- Plano 1 (0–4 s)')).toBeLessThan(task.indexOf('- Plano 2 (4–8 s)'))
  })
  it('🔴 dice que todavía no se unió, que revise en orden y que no pida rehacer por gusto', () => {
    expect(task).toContain('todavía NO se unieron')
    expect(task).toContain('termina el plano 1 antes de mirar el 2')
    expect(task).toContain('no pidas rehacer por gusto')
    expect(task).toContain(CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR])
  })
  it('en la segunda mirada lo avisa', () => {
    expect(tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato: '{}', vuelta: 1 }).task).toContain('segunda mirada')
    expect(task).not.toContain('segunda mirada')
  })
  it('con pocas imágenes permitidas elige con el criterio de la mirada y lo dice', () => {
    const r = tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato: '{}', vuelta: 0, max: 3 })
    expect(r.images).toHaveLength(3)
    expect(r.task).toContain('el pedido admite 3 imágenes')
  })
})

describe('los efectos (Emilio 30-nov 17:15Z + decisión 17:32Z): sin número fijo; lo juzga el director; el código solo quita lo que no es dato real o se inventa', () => {
  const EFECTOS = [
    { plano: 2, id: 'rack-focus', ficha_de_uso: 'para separar al sujeto del fondo; sí en una revelación; no sobre texto' },
    { plano: 2, id: 'blade-slice', ficha_de_uso: 'una línea blanca parte el cuadro; sí en un cambio de tema' },
    { plano: 1, id: 'banknote', ficha_de_uso: 'un billete con una cifra; el número es real' },
  ]
  const FICHAS = [{ plano: 1, id: 'banknote', regla: 'dato_no_real', motivo: 'la cifra no está en el material del cliente' }]
  const contrato = CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR]
  const aJuzgar = efectosParaElDirector(EFECTOS, FICHAS)

  it('🔴 varios efectos en un plano se muestran todos, cada uno con su ficha; el que quitó el código va marcado y NO se juzga', () => {
    const { task } = tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato, vuelta: 0, efectos: EFECTOS, fichas_de_efectos: FICHAS })
    expect(task).toContain('- Plano 1 · efecto «banknote»: YA QUITADO (la cifra no está en el material del cliente). No lo juzgues.')
    expect(task).toContain('- Plano 2 · efecto «rack-focus»: para separar al sujeto del fondo')
    expect(task).toContain('- Plano 2 · efecto «blade-slice»: una línea blanca')
    expect(task).toContain('En los planos 2, decide tú, efecto por efecto')
    expect(task).toContain('no hay un número fijo: lo juzgas tú y lo explicas')
    expect(task).toContain('Quitar un efecto NO rehace el clip')
    expect(task).not.toMatch(/uno por plano|máximo 1|nunca encimad/i)
  })
  it('sin efectos, el pedido es el de siempre', () => {
    expect(tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato, vuelta: 0 }).task).not.toContain('Los efectos que propuso la mesa')
  })
  it('🔴 a juzgar: todos los propuestos menos los del código', () => {
    expect(aJuzgar.map((e) => `${e.plano}:${e.id}`)).toEqual(['2:rack-focus', '2:blade-slice'])
  })
  it('🔴 se quita efecto por efecto, con motivo; un «quitar» sin motivo no quita; y NUNCA rehace el clip', () => {
    const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'aprobado' }, { plano: 2, veredicto: 'aprobado', efectos: [{ id: 'rack-focus', veredicto: 'bien' }, { id: 'blade-slice', veredicto: 'quitar', motivo: 'dos efectos a la vez tapan el producto' }] }] }, [1, 2], aJuzgar)
    expect(d.quitar_efecto).toEqual([{ plano: 2, id: 'blade-slice', motivo: 'dos efectos a la vez tapan el producto' }])
    expect(d.rehacer).toEqual([])
    const sinMotivo = leerDirector({ por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ id: 'blade-slice', veredicto: 'quitar' }] }] }, [1, 2], aJuzgar)
    expect(sinMotivo.quitar_efecto).toEqual([])
  })
  it('🔴 un juicio sobre un efecto que no se le pidió (otro plano, el que quitó el código, uno inventado) se ignora; el repetido vale el primero', () => {
    const d = leerDirector({ por_plano: [
      { plano: 1, veredicto: 'aprobado', efectos: [{ id: 'banknote', veredicto: 'bien' }, { id: 'rack-focus', veredicto: 'quitar', motivo: 'x' }] },
      { plano: 2, veredicto: 'aprobado', efectos: [{ id: 'zoom', veredicto: 'quitar', motivo: 'x' }, { id: 'rack-focus', veredicto: 'bien' }, { id: 'rack-focus', veredicto: 'quitar', motivo: 'y' }] },
    ] }, [1, 2], aJuzgar)
    expect(d.por_plano[0].efectos).toBeUndefined()
    expect(d.por_plano[1].efectos).toEqual([{ id: 'rack-focus', veredicto: 'bien', motivo: '' }])
    expect(d.quitar_efecto).toEqual([])
  })
  it('🔴 los que quedan: menos el del código y menos los que el director quitó, cada uno con su motivo', () => {
    const d = leerDirector({ por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ id: 'rack-focus', veredicto: 'bien' }, { id: 'blade-slice', veredicto: 'quitar', motivo: 'sobra' }] }] }, [1, 2], aJuzgar)
    const r = efectosQueQuedan(EFECTOS, FICHAS, d)
    expect(r.quedan).toEqual([EFECTOS[0]])
    expect(r.quitados).toEqual([
      { plano: 2, id: 'blade-slice', por: 'director', motivo: 'sobra' },
      { plano: 1, id: 'banknote', por: 'codigo', motivo: 'la cifra no está en el material del cliente' },
    ])
  })
  it('🔴 la ficha del código quita SOLO su efecto, no los demás del mismo plano', () => {
    const otra = [{ plano: 2, id: 'blade-slice', regla: 'inventado', motivo: 'el texto no está en el brief' }]
    const r = efectosQueQuedan(EFECTOS, otra, leerDirector({ por_plano: [] }, [1, 2], []))
    expect(r.quedan.map((e) => e.id)).toEqual(['rack-focus', 'banknote'])
  })
  it('el esquema acepta la lista de efectos y rechaza otro veredicto o un efecto sin id', () => {
    const e = ESQUEMAS[ESQUEMA_DIRECTOR]
    expect(validar(e, { por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ id: 'a', veredicto: 'quitar', motivo: 'x' }, { id: 'b', veredicto: 'bien' }] }] })).toEqual([])
    expect(validar(e, { por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ id: 'a', veredicto: 'cambiar' }] }] }).length).toBeGreaterThan(0)
    expect(validar(e, { por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ veredicto: 'bien' }] }] }).length).toBeGreaterThan(0)
    expect(contrato).toContain('"efectos": [{"id"')
  })
  it('el dictamen legible dice qué pasó con cada efecto', () => {
    const d = leerDirector({ por_plano: [{ plano: 2, veredicto: 'aprobado', efectos: [{ id: 'blade-slice', veredicto: 'quitar', motivo: 'sobra' }] }] }, [1, 2], aJuzgar)
    expect(dictamenLegible(d, 0)).toContain('- plano 2: aprobado · efecto «blade-slice»: quitar (sobra)')
  })
})

describe('lo que el director observa de la pieza entera (DALE de Emilio 30-nov 20:05Z): criterios, no reglas', () => {
  const { task } = tareaDelDirector({ planos: PLANOS, clips: CLIPS, red: 'Instagram', formato: 'reel', contrato: CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR], vuelta: 0 })
  it('🔴 el pedido nombra los tres criterios y dice que no deciden nada', () => {
    expect(task).toContain('no decide nada: ni aprueba, ni rechaza, ni rehace')
    expect(task).toContain('si la pieza cuenta con imágenes o se apoya en texto')
    expect(task).toContain('si el estilo y el ritmo son parejos de principio a fin (si chocan, puedes sugerir partirla en dos piezas)')
    expect(task).toContain('si la idea visual tiene una analogía o una imagen fuerte')
    expect(CONTRATOS_EN_TEXTO[ESQUEMA_DIRECTOR]).toContain('"observaciones"')
  })
  it('🔴 se leen y se muestran, pero nunca hacen rehacer un plano ni quitar un efecto', () => {
    const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'aprobado' }, { plano: 2, veredicto: 'aprobado' }], observaciones: 'se apoya en texto; el ritmo se corta a la mitad: podría ser dos piezas' }, [1, 2])
    expect(d.observaciones).toBe('se apoya en texto; el ritmo se corta a la mitad: podría ser dos piezas')
    expect(d.rehacer).toEqual([])
    expect(d.quitar_efecto).toEqual([])
    expect(planosARehacer(d, 0)).toEqual([])
    expect(dictamenLegible(d, 0)).toContain('Lo que observa de la pieza entera: se apoya en texto')
  })
  it('sin observaciones queda vacío y el legible no las menciona; el esquema las acepta', () => {
    const d = leerDirector({ por_plano: [{ plano: 1, veredicto: 'aprobado' }] }, [1])
    expect(d.observaciones).toBe('')
    expect(dictamenLegible(d, 0)).not.toContain('Lo que observa')
    expect(validar(ESQUEMAS[ESQUEMA_DIRECTOR], { por_plano: [{ plano: 1, veredicto: 'aprobado' }], observaciones: 'x' })).toEqual([])
  })
})

describe('los cuadros de un clip suelto', () => {
  it('inicio, medio y final dentro del clip, con la regla de la mirada', () => {
    expect(instantesDelClip(1, 4)).toEqual([{ parte: 'inicio', segundo: 0.3 }, { parte: 'medio', segundo: 2 }, { parte: 'final', segundo: 3.7 }])
    expect(instantesDelClip(1, 0.8)).toEqual([{ parte: 'medio', segundo: 0.4 }])
  })
})
