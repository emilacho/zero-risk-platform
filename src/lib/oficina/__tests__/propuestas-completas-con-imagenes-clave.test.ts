/**
 * 29-nov · GO Lenovo «que toda pieza salga con 3 propuestas completas y sus imágenes clave» (Emilio viendo la historia en Propuestas: «1 de 1», sin nombre, sin por qué,
 * la imagen de la web con texto encima). Causa: la plantilla pedía 3 en imagen y el traductor las separa por «# Propuesta N», pero la convención de imagen nunca las
 * pedía (solo la del video) → la mesa entregaba UNA pieza. Y «Imagen: foto:<id>» pegaba la foto tal cual. US$ 0, todo en memoria (ensayo).
 */
import { describe, expect, it } from 'vitest'
import { abrirEncargo } from '../orquestador'
import { CARRUSEL_MESA } from '../plantillas/mesa'
import { PASO_APROBAR_PROPUESTAS } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { ARTEFACTO_PROPUESTAS_IMAGEN, traducirPropuestasDeImagen, type PropuestasDeImagen } from '../mesa/propuestas-imagen'
import { CONVENCION_DE_LA_PIEZA, armarTarea, convencionConPropuestas, convencionDePropuestasDeImagen } from '../mesa/pedidos'
import { MODO_UN_AUTOR } from '../mesa/un-autor'
import type { EstadoMesa } from '../mesa/tipos'
import { traducirPieza } from '../mesa/traductor'
import { tareaDelIngeniero } from '../mesa/prompts'
import { CONDICION_PROMPTS } from '../mesa/prompts'
import type { Plantilla } from '../tipos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria, DIRECTORIO } from './mesa-memoria'
import { BRIEF_CARRUSEL, CITAS_COMPLETAS, LAMINAS_OK, jugar, parteCon, seccionesDeLaminas, type Turno } from './mesa-arnes'

const FOTO = '49ba83e2' // una foto propia del juego de 16 (etiquetas-16-fotos.json)
const conPropuestas = (n: number): Plantilla => {
  const pasos = [...CARRUSEL_MESA.pasos]
  pasos.splice(pasos.findIndex((p) => p.clave === 'mesa') + 1, 0, PASO_APROBAR_PROPUESTAS)
  return { ...CARRUSEL_MESA, limites: { ...CARRUSEL_MESA.limites, propuestas: { n } } as Plantilla['limites'], pasos }
}
const CON_INGENIERO = DIRECTORIO.map((t) => (t.agente === 'design-image-prompt-engineer' ? { ...t, pertinente_en: [...t.pertinente_en, `carrusel:${CONDICION_PROMPTS}`] } : t))
async function montar(pl: Plantilla) {
  const M = crearMemoria({ parte: parteCon(BRIEF_CARRUSEL), plantilla: pl })
  M.P.mesa = crearMesaEnMemoria(CON_INGENIERO)
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  return { M, a, id: String(a.cuerpo.encargo_id) }
}
const pi = (M: Awaited<ReturnType<typeof montar>>['M'], id: string) => M.encargos.get(id)!.estado_del_motor.artefactos[ARTEFACTO_PROPUESTAS_IMAGEN]?.datos as unknown as PropuestasDeImagen

const NOMBRES = ['El plato de la mañana', 'Lo de siempre, distinto', 'Hoy se cocina aquí']
/** una propuesta escrita con la convención NUEVA: cabecera + láminas; la del gancho toma la foto propia como BASE */
const propuesta = (i: number, imagenDelGancho = `foto:${FOTO}`) => {
  const laminas = LAMINAS_OK.map(([rol, t, x, img], k) => [rol, k === 0 ? NOMBRES[i] : t, x, k === 0 ? imagenDelGancho : img])
  return [`# Propuesta ${i + 1} · ${NOMBRES[i]}`, `Concepto: camino ${i + 1}`, 'Red: instagram · Objetivo: que pidan hoy', `Por qué: porque abre distinto ${i + 1}`, seccionesDeLaminas(laminas).replace('## Lámina 1 · hook', '## Lámina 1 · hook\nQué se ve: el plato humeante en la mesa del local'), '## Pie', `Pie ${i + 1}.`, '## Etiquetas', '#plato'].join('\n')
}
const TRES = [propuesta(0), propuesta(1), propuesta(2), CITAS_COMPLETAS].join('\n')
const turnoDe = (turnos: Turno[], tipo: string) => turnos.find((t) => t.tipo === tipo)!

describe('la dirección recibe el pedido de N propuestas también en imagen (antes solo en video)', () => {
  it('con N=3, la integración pide 3 propuestas completas con cabecera, pie e imágenes clave; con N=1, la convención de siempre', async () => {
    for (const tipo of ['kit', 'carrusel', 'post'] as const) {
      const c = convencionConPropuestas(tipo, undefined, 3)
      expect(c).toBe(convencionDePropuestasDeImagen(tipo, 3))
      for (const x of ['Escribe 3 PROPUESTAS COMPLETAS y DISTINTAS', 'empieza directamente en «# Propuesta 1»', '# Propuesta 1 · <nombre corto>', 'Concepto:', 'Por qué:', '«## Pie»: el texto de la publicación', '(…lo mismo, hasta la Propuesta 3)', 'IMAGEN CLAVE', 'base: foto:<id>']) expect(c, `${tipo}: ${x}`).toContain(x)
      expect(c).toContain(CONVENCION_DE_LA_PIEZA(tipo))
      expect(convencionConPropuestas(tipo, undefined, 1)).toBe(CONVENCION_DE_LA_PIEZA(tipo))
      expect(convencionConPropuestas(tipo, undefined, undefined)).toBe(CONVENCION_DE_LA_PIEZA(tipo))
    }
    // 🟡 CC6 p8 · el número sale de la plantilla, no es siempre 3
    const dos = convencionDePropuestasDeImagen('kit', 2)
    expect(dos).toContain('Escribe 2 PROPUESTAS COMPLETAS y DISTINTAS')
    expect(dos).toContain('(…lo mismo, hasta la Propuesta 2)')
    expect(dos).not.toContain('Escribe 3 PROPUESTAS')
    expect(convencionConPropuestas('video', undefined, 3)).toBe(CONVENCION_DE_LA_PIEZA('video'))
    expect(CONVENCION_DE_LA_PIEZA('kit')).toContain('## Pie')
  })
  it('con UN SOLO AUTOR (tanda B) la integración también pide las 3 propuestas de imagen; sin N > 1, la de siempre', () => {
    const est = (n: number) => ({ tipo: 'kit', condiciones: [], directorio_congelado: [], direccion: 'creative-director-mesa', turnos: 0, integraciones: 0, devoluciones_por_citas: 0, libro_visto: 0, preguntas_del_traductor: 0, marcas: {}, fase: 'trabajando', cierre_forzado: null, pieza_texto: null, turno_abierto: null, modo: MODO_UN_AUTOR, imagen: { propuestas: n } }) as unknown as EstadoMesa
    const c = { cliente_nombre: 'Cliente', tipo: 'kit' as const, brief_id: 'K1', brief_texto: 'EL-BRIEF', manual_texto: 'EL-MANUAL', plan_texto: 'EL-PLAN', fotos: [], tope_usd: 30, gasto_usd: 0 }
    const tarea = (n: number) => armarTarea({ tipo: 'integrar', agente: 'creative-director-mesa', tarjeta: undefined, est: est(n), libro: [], c })
    expect(tarea(3)).toContain(convencionDePropuestasDeImagen('kit', 3))
    expect(tarea(1)).not.toContain('PROPUESTAS COMPLETAS y DISTINTAS de la pieza')
  })
  it('el motor: la integración y la apertura de la dirección piden las 3 (por el turno real)', async () => {
    const { M, a, id } = await montar(conPropuestas(3))
    const { turnos } = await jugar(M, id, a, (t) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: TRES } : undefined))
    expect(turnoDe(turnos, 'integrar').task).toContain('Escribe 3 PROPUESTAS COMPLETAS y DISTINTAS')
    expect(turnoDe(turnos, 'dirigir').task).toContain('vas a presentar 3 PROPUESTAS COMPLETAS y DISTINTAS')
    const sin = await montar(conPropuestas(1))
    const r = await jugar(sin.M, sin.id, sin.a, (t) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: `${seccionesDeLaminas()}\n## Pie\nPie.\n${CITAS_COMPLETAS}` } : undefined))
    expect(turnoDe(r.turnos, 'integrar').task).not.toContain('PROPUESTAS COMPLETAS')
    expect(turnoDe(r.turnos, 'dirigir').task).not.toContain('vas a presentar')
  })
})

describe('con la convención nueva salen 3 propuestas completas', () => {
  it('nombre, idea, por qué y texto de la publicación en cada una', () => {
    const tp = traducirPropuestasDeImagen(TRES, 'carrusel', { objetivo: 3 })
    expect(tp.ok).toBe(true)
    if (!tp.ok) return
    expect(tp.resultado.propuestas.map((p) => [p.nombre, p.concepto, p.por_que, p.copy?.pie_de_foto])).toEqual(NOMBRES.map((n, i) => [n, `camino ${i + 1}`, `porque abre distinto ${i + 1}`, `Pie ${i + 1}.`]))
    expect(tp.resultado.avisos.join(' | ')).not.toMatch(/no escribió propuestas separadas/)
  })
})

describe('la lámina es una IMAGEN CLAVE de su propuesta: la foto propia es base, no el resultado', () => {
  it('en las propuestas, «foto:<id>» se genera sobre esa foto; en una pieza sola, la foto tal cual (como hoy)', () => {
    const tp = traducirPropuestasDeImagen(TRES, 'carrusel', { objetivo: 3 })
    if (!tp.ok) throw new Error('no tradujo')
    for (const t of tp.traducciones) expect(t.tr.imagenes[0]).toMatchObject({ ref: 'hook', modo: 'generada', descripcion: 'el plato humeante en la mesa del local', referencia: FOTO })
    const sola = traducirPieza(propuesta(0).split('\n').slice(4).join('\n'), 'carrusel')
    expect(sola.imagenes[0]).toMatchObject({ ref: 'hook', modo: 'real', foto_id: FOTO })
  })
  it('«generar: … · base: foto:<id>» separa la base de la descripción (también fuera de propuestas); sin escena, la base basta', () => {
    const md = (img: string) => `## Lámina 1 · hook\nTítulo: Hoy\nQué se ve: la barra\nImagen: ${img}\n## Lámina 2 · cta\nTítulo: Pide\nImagen: ninguna\n## Pie\nPie.`
    expect(traducirPieza(md(`generar: el plato sobre la barra · base: foto:${FOTO}`), 'carrusel').imagenes[0]).toMatchObject({ modo: 'generada', descripcion: 'el plato sobre la barra', referencia: FOTO })
    expect(traducirPieza(md(`generar: el plato sobre la barra (referencia: foto:${FOTO})`), 'carrusel').imagenes[0]).toMatchObject({ descripcion: 'el plato sobre la barra', referencia: FOTO })
    // 🟡 CC6 b7 · «sobre: foto:…» también es base, y no queda en la descripción
    expect(traducirPieza(md(`generar: el plato humeante · sobre: foto:${FOTO}`), 'carrusel').imagenes[0]).toMatchObject({ modo: 'generada', descripcion: 'el plato humeante', referencia: FOTO })
    expect(traducirPieza(md(`base: foto:${FOTO}`), 'carrusel').imagenes[0]).toMatchObject({ modo: 'generada', descripcion: 'la barra', referencia: FOTO })
    const sinBase = traducirPieza(md('generar: el plato sobre la barra'), 'carrusel').imagenes[0] as { referencia?: string }
    expect(sinBase.referencia).toBeUndefined()
  })
  it('el ingeniero de prompts sabe qué foto eligió la dirección y que se edita sobre ella', () => {
    const t = tareaDelIngeniero([{ ref: 'P1-hook', descripcion: 'el plato', fotos_aptas: ['aaaa1111'], referencia: FOTO }])
    expect(t).toContain(`IMAGEN CLAVE dibujada sobre la foto propia que eligió la dirección (foto:${FOTO})`)
    expect(t).not.toContain('elige una en «Referencia:» o la oficina rota')
  })
  it('el motor: el ingeniero recibe la base y, si no la nombra, el generador la usa igual (borrador y final leen el mismo pedido)', async () => {
    const { M, a, id } = await montar(conPropuestas(3))
    const { turnos } = await jugar(M, id, a, (t) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: TRES } : t.tipo === 'redactar_prompts' ? { texto: '## P1-hook\nprompt uno\n## P2-hook\nprompt dos\n## P3-hook\nprompt tres' } : undefined))
    expect(turnoDe(turnos, 'redactar_prompts').task).toContain(`(foto:${FOTO})`)
    const p = pi(M, id)
    expect(p.propuestas).toHaveLength(3)
    for (const q of p.propuestas) {
      const vd = q.artefactos!.visual_direction as { imagenes: Array<{ ref: string; modo: string }> }
      expect(vd.imagenes.find((x) => x.ref === 'hook')!.modo).toBe('generada')
      const hook = (q.artefactos!.prompts_validos.por_ref as Record<string, { prompts: Array<{ foto_de_referencia?: string }> }>).hook
      expect(hook.prompts[0].foto_de_referencia).toBe(FOTO)
    }
  })
  it('🟡 CC6 r6 · si el ingeniero nombra OTRA foto en «Referencia:», esa manda: la base de la dirección no la pisa', async () => {
    const OTRA = '1e201f00' // otra foto propia del mismo juego de 16
    const { M, a, id } = await montar(conPropuestas(3))
    const ing = `## P1-hook\nPrompt: prompt uno\nReferencia: foto:${OTRA}\n## P2-hook\nprompt dos\n## P3-hook\nprompt tres`
    await jugar(M, id, a, (t) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: TRES } : t.tipo === 'redactar_prompts' ? { texto: ing } : undefined))
    const base = (k: number) => (pi(M, id).propuestas[k].artefactos!.prompts_validos.por_ref as Record<string, { prompts: Array<{ foto_de_referencia?: string }> }>).hook.prompts[0].foto_de_referencia
    expect([base(0), base(1), base(2)]).toEqual([OTRA, FOTO, FOTO])
  })
})
