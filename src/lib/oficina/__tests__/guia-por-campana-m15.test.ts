/**
 * SPRINT 3 · M15 · UNA GUÍA DE ESTILO ÚNICA POR CAMPAÑA (CC2 · GO Lenovo 29-nov · Emilio 16:45Z · reel 01 «Write a shared style bible» · REPASO §6) · certifica CC6.
 *  · la gran idea escribe en «## Cómo se ve», UNA vez, el estilo (clave del catálogo de M3 o «manual»), la paleta, la lente, la textura y el ritmo;
 *  · la hoja de CADA pieza los lleva en LO DECIDIDO como FIJO (la puerta de siempre: concepto → hoja → brief de la oficina);
 *  · la mesa de video HEREDA el estilo (no lo elige) y lleva la guía a cada prompt; el traductor AVISA si la hoja se va a otro estilo.
 * Por las puertas reales: `leerConcepto` → `escribirHoja` → `parsearBrief` → `videoConLaGuia` (lo que corre al abrir la mesa) → `convencionConPropuestas` → `traducirGuion`.
 * Una gran idea vieja (sin guía) deja todo como hoy. Sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { parsearBrief } from '../brief'
import { convencionConPropuestas, CONVENCION_DE_LA_PIEZA, reglasDelEstilo } from '../mesa/pedidos'
import { videoConLaGuia } from '../mesa/orquestador'
import { avisosDelEstilo, CATALOGO_DE_ESTILOS, clavesDelCatalogo, guiaDeLaCampana, textoDeLaGuia, textoDelCatalogo } from '../video/estilos'
import { traducirGuion } from '../video/guion'
import { traducirPropuestas } from '../video/propuestas'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Encargo } from '../puertos'
import type { Tarjeta } from '../mesa/tipos'
import { abrirEncargo, recibirResultado } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'
import { leerBriefCreativo } from '@/lib/cadena/brief-creativo'
import { leerConcepto, partesDeComoSeVe, type InsumosDelConcepto } from '@/lib/cadena/conceptos'
import { escribirHoja, type FilaDeHoja, type InsumosDeLaHoja } from '@/lib/cadena/hoja'
import { marcoDelConcepto } from '@/lib/cadena/mesas'
import { clienteA, contextoDe } from '@/lib/cadena/__fixtures__/clientes'
import type { FormatosPorRed } from '@/lib/cadena/tipos'

const CLAVES = clavesDelCatalogo(CATALOGO_DE_ESTILOS)

// los insumos de la cadena de `cadena/__tests__/creativos-como-se-ve-fijo-libre.test.ts` (copiados: importarla corre también sus pruebas)
const PLAN = '## Fase 1\nObjetivo: que el barrio sepa que la cocina abre temprano.'
const BRIEF = leerBriefCreativo([
  '## De qué parte del plan sale', 'Fase 1: «que el barrio sepa que la cocina abre temprano».',
  '## Insight', 'La gente desayuna de pie.',
  '## Mensaje', 'Hay mesa desde las siete.',
  '## Público', 'Vecinos del barrio que desayunan fuera entre semana (del plan).', '## Cómo sabremos que funcionó', 'Pedidos por semana contra la meta del plan, revisados cada lunes.', '## Objetivo', '30 desayunos nuevos por semana.', '- instagram: que miren el pan · «ven a desayunar»',
  '## Tono', 'Cercano y directo.',
  '## Obligatorios', '- vocabulario: pan de masa madre', '- prohibido: delicioso', '- lo que no se dice: precios',
  '## Faltantes', '- ninguno',
  '## Contradicciones plan vs manual', '- ninguna',
].join('\n'), { planTexto: PLAN, prohibidas: ['delicioso'] })
const INS_C: InsumosDelConcepto = { fases: [{ clave: 'F1', semanas: 1 }], redes: [{ red: 'instagram', huecos_por_semana: 4 }], prohibidas: ['delicioso'], fotos: ['f-01'] }
const BANCO = [
  '## Banco de ideas',
  '- C1-I01 · instagram · foto_4x5 · la primera silla · mensaje: aquí siempre hay una silla para ti · gancho: ¿quién se sentaba aquí? · protagonista: la silla · serie: ninguna · foto:f-01',
  '- C1-I02 · instagram · historia · el pan a las siete · mensaje: el pan sale a las siete · gancho: ¿ya desayunaste? · protagonista: el pan · serie: ninguna · foto:ninguna',
  '- C1-I03 · instagram · carrusel · la mesa por dentro · mensaje: así se arma la mesa · gancho: lo que no ves · protagonista: la mesa · serie: ninguna · foto:ninguna',
  '- C1-I04 · instagram · reel · la puerta que se abre · mensaje: abrimos a las siete · gancho: el sonido de la puerta · protagonista: la puerta · serie: ninguna · foto:ninguna',
]
const CAPITULO = ['## Capítulo F1 · Abrir la mesa', 'Qué cuenta: la mesa se abre · Objetivo de la fase (cita): «que el barrio sepa» · Cómo se ve en este capítulo: planos cerrados']
const GUIA = [
  '- estilo: `foto_natural` (Fotografía de luz natural) · porqué: el barrio reconoce lo real',
  '- paleta: #C8A27A, #F4EDE1, #3B2A1E · porqué: madera, harina y café',
  '- **lente:** 50 mm a la altura de la mesa',
  '- textura: grano fino, madera sin barniz · porqué: nada de estudio',
  '- ritmo: planos de 2 a 3 s, cortes al paso de la gente',
]
const concepto = (guia: string[]) => leerConcepto([
  '## Gran idea  La mesa larga · Noventa días para sentarse juntos',
  '## Cómo se ve',
  'Madera y pan, nada de estudio.',
  '- luz: cálida de ventana a primera hora · porqué: el insight es el desayuno temprano',
  '- encuadre: cerrado a la altura de la mesa',
  ...guia,
  ...CAPITULO, ...BANCO,
].join('\n'), INS_C)
const CON_GUIA = concepto(GUIA)
const SIN_GUIA = concepto([])
const FORMATOS: FormatosPorRed = {
  instagram: [
    { formato: 'foto_4x5', produccion: 'opera', lead_dias: 1, max_por_dia: 1, familia: 'post_img' },
    { formato: 'historia', produccion: 'opera', lead_dias: 1, max_por_dia: 3, familia: 'kit_historias' },
    { formato: 'carrusel', produccion: 'opera', lead_dias: 2, max_por_dia: 1, familia: 'carrusel_ig_v1' },
    { formato: 'reel', produccion: 'opera', lead_dias: 3, max_por_dia: 1, familia: 'video_mesa' },
  ],
}
const fila = (id: string, formato: string, idea: string, hora: string): FilaDeHoja => ({ id, fecha: '2026-11-12', hora, red: 'instagram', formato, pilar: 'producto', tema: idea, datos: [], fase: 'F1', idea_ref: idea })
const FILAS = [fila('F1-S1-ig-foto', 'foto_4x5', 'C1-I01', '09:00'), fila('F1-S1-ig-hist', 'historia', 'C1-I02', '10:00'), fila('F1-S1-ig-carr', 'carrusel', 'C1-I03', '11:00'), fila('F1-S1-ig-reel', 'reel', 'C1-I04', '12:00')]
const INS = (c: typeof CON_GUIA): InsumosDeLaHoja => ({
  client_name: 'Cliente de prueba', plan_id: '11111111-2222-3333-4444-555555555555', manual_version: 3, manual_id: 'man-1', hoy: '2026-10-31', lote_key: '2026-W46',
  brief: BRIEF, brief_id: 'brf-abc-v1', concepto: c, concepto_id: 'con-abc-v1', filas: FILAS, formatos: FORMATOS,
})
const briefDe = (c: typeof CON_GUIA, id: string) => parsearBrief(escribirHoja(INS(c)).texto_md, id)!
/** el encargo tal como lo deja la oficina antes de la mesa: el brief leído vive en el artefacto `encargo` (lo lee `baseDeLaminas`) */
const encargoCon = (brief: ReturnType<typeof briefDe>) => ({ estado_del_motor: { artefactos: { encargo: { datos: { brief } } } } }) as unknown as Pick<Encargo, 'estado_del_motor'>

const HOJA = (estilo: string) => [
  '## Estilo', `Estilo: ${estilo}`,
  '## Plano 1 · 0–3 s', 'Rol: gancho', 'Se ve: el pan sale del horno', 'Producto: sí', 'Prompt de imagen: Close-up of a sourdough loaf fresh from the oven, steam rising, no text',
  '## Plano 2 · 3–8 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Prompt de imagen: Open wooden door, long table set for breakfast, morning light, no text',
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
].join('\n')

describe('M15 · la gran idea escribe la guía UNA vez', () => {
  it('🔴 «## Cómo se ve» lee estilo, paleta, lente, textura y ritmo (viñeta y negrita admitidas); la dirección libre queda aparte', () => {
    const p = partesDeComoSeVe(CON_GUIA.como_se_ve)!
    expect(p.estilo).toContain('foto_natural')
    expect(p.paleta).toContain('#C8A27A')
    expect(p.lente).toBe('50 mm a la altura de la mesa')
    expect(p.textura).toContain('grano fino')
    expect(p.ritmo).toContain('planos de 2 a 3 s')
    expect(p.luz).toContain('cálida de ventana')
  })
  it('🔴 los dos pedidos de la gran idea piden las cinco líneas de la guía (el de la cadena y la convención de la mesa)', () => {
    const cadena = marcoDelConcepto({ ctx: contextoDe(clienteA()), estrategia: clienteA().estrategia, briefTexto: 'brief', version: 1, nota: null })
    const mesa = CONVENCION_DE_LA_PIEZA('concepto')
    for (const parte of ['estilo', 'paleta', 'lente', 'textura', 'ritmo']) {
      expect(cadena).toContain(`«- ${parte}: `)
      expect(mesa).toContain(`'- ${parte}: <`.replace(/^'/, ''))
    }
    expect(mesa).toContain('GUÍA DE ESTILO de la campaña')
    // la mesa de la gran idea ve las claves del catálogo del estudio para elegir una
    for (const c of CLAVES) expect(mesa).toContain(c)
  })
})

describe('M15 · cada pieza la hereda (concepto → hoja → brief)', () => {
  it('🔴 las cuatro familias (foto, historia, carrusel, reel) traen la guía en LO DECIDIDO como FIJO, con su porqué', () => {
    for (const id of ['F1-S1-ig-foto', 'kit-2026-W46', 'F1-S1-ig-carr', 'F1-S1-ig-reel']) {
      const b = briefDe(CON_GUIA, id)
      const fijos = (b.lo_decidido ?? []).join('\n')
      expect(fijos, id).toMatch(/^FIJO · estilo: .*foto_natural.* · PORQUÉ: el barrio reconoce lo real$/m)
      expect(fijos, id).toMatch(/^FIJO · paleta: #C8A27A, #F4EDE1, #3B2A1E · PORQUÉ: madera, harina y café$/m)
      expect(fijos, id).toMatch(/^FIJO · lente: 50 mm a la altura de la mesa · PORQUÉ: lo decidió la gran idea/m)
      expect(fijos, id).toMatch(/^FIJO · textura: /m)
      expect(fijos, id).toMatch(/^FIJO · ritmo: /m)
      // la guía no se repite en VISUAL (va una vez, como decisión)
      expect(b.visual, id).not.toContain('#C8A27A')
    }
  })
  it('🔴 `guiaDeLaCampana` lee la guía del brief: el estilo como clave del catálogo; lo demás tal cual', () => {
    const g = guiaDeLaCampana(briefDe(CON_GUIA, 'F1-S1-ig-reel').lo_decidido, CLAVES)!
    expect(g.estilo).toBe('foto_natural')
    expect(g.estilo_texto).toBeUndefined()
    expect(g.paleta).toBe('#C8A27A, #F4EDE1, #3B2A1E')
    expect(g.lente).toBe('50 mm a la altura de la mesa')
    expect(textoDeLaGuia(g)).toBe('paleta: #C8A27A, #F4EDE1, #3B2A1E · lente: 50 mm a la altura de la mesa · textura: grano fino, madera sin barniz · ritmo: planos de 2 a 3 s, cortes al paso de la gente')
  })
  it('🔴 un estilo dicho con palabras (no es una clave) no se adivina: queda como texto; «manual» sí cuenta', () => {
    expect(guiaDeLaCampana(['FIJO · estilo: cálido y artesanal · PORQUÉ: x'], CLAVES)).toEqual({ estilo_texto: 'cálido y artesanal' })
    expect(guiaDeLaCampana(['FIJO · estilo: manual · PORQUÉ: el manual trae su sección'], CLAVES)).toEqual({ estilo: 'manual' })
    // la clave de la plantilla que el catálogo vigente no tiene: tampoco
    expect(guiaDeLaCampana(['FIJO · estilo: acuarela'], CLAVES.filter((c) => c !== 'acuarela'))).toEqual({ estilo_texto: 'acuarela' })
    // la primera de cada parte manda
    expect(guiaDeLaCampana(['FIJO · paleta: azul', 'FIJO · paleta: rojo'], CLAVES)).toEqual({ paleta: 'azul' })
  })
  it('🔴 una gran idea VIEJA (sin guía) no trae nada: la hoja y la mesa quedan como hoy', () => {
    const b = briefDe(SIN_GUIA, 'F1-S1-ig-reel')
    expect((b.lo_decidido ?? []).some((l) => /^FIJO · (estilo|paleta|lente|textura|ritmo):/.test(l))).toBe(false)
    expect(guiaDeLaCampana(b.lo_decidido, CLAVES)).toBeNull()
    const v = videoConLaGuia(VIDEO_MESA, encargoCon(b))
    expect(v.guia).toBeUndefined()
    expect(convencionConPropuestas('video', v, undefined)).toBe(convencionConPropuestas('video', { ...v }, undefined))
    expect(convencionConPropuestas('video', v, undefined)).toContain('ESTILO · elige UNO del catálogo')
  })
})

describe('M15 · la mesa de video hereda el estilo (camino real: lo que corre al abrir la mesa)', () => {
  const v = videoConLaGuia(VIDEO_MESA, encargoCon(briefDe(CON_GUIA, 'F1-S1-ig-reel')))
  const t = convencionConPropuestas('video', v, undefined)
  it('🔴 `videoConLaGuia` congela la guía en los parámetros del video', () => {
    expect(v.guia?.estilo).toBe('foto_natural')
    expect(v.guia?.paleta).toContain('#C8A27A')
  })
  it('🔴 la hoja ya trae «Estilo: foto_natural» y la regla dice heredarlo, no elegir', () => {
    expect(t).toContain('Estilo: foto_natural   (no lo cambies')
    expect(t).not.toContain('Estilo: <clave del catálogo> | manual')
    expect(t).toContain('ESTILO · lo fijó la guía de estilo de la campaña: «foto_natural»')
    expect(t).not.toContain('ESTILO · elige UNO del catálogo')
  })
  it('🔴 la guía (paleta, lente, textura, ritmo) va a cada prompt, y gana sobre la receta', () => {
    expect(t).toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect(t).toContain('paleta: #C8A27A, #F4EDE1, #3B2A1E · lente: 50 mm a la altura de la mesa')
    expect(t).toContain('Donde choque con la receta del estilo, gana la guía.')
  })
  it('🔴 del catálogo solo va el estilo de la campaña (no los demás, que invitarían a cambiarlo)', () => {
    const nat = CATALOGO_DE_ESTILOS.find((e) => e.clave === 'foto_natural')!
    expect(t).toContain(textoDelCatalogo([nat]))
    expect(t).not.toContain('Catálogo de estilos (clave')
    for (const e of CATALOGO_DE_ESTILOS.filter((x) => x.clave !== 'foto_natural')) expect(t).not.toContain(`\`${e.clave}\` · ${e.nombre}`)
  })
  it('🔴 con varias propuestas, comparten el estilo: varían escena, gancho y composición', () => {
    const r = reglasDelEstilo(CATALOGO_DE_ESTILOS, true, v.guia)
    expect(r).toContain('Las propuestas comparten el estilo de la campaña')
    expect(r).not.toContain('cada propuesta prueba un estilo DISTINTO')
    // sin guía, M3 igual que antes
    expect(reglasDelEstilo(CATALOGO_DE_ESTILOS, true)).toContain('cada propuesta prueba un estilo DISTINTO')
  })
  it('🔴 «manual» en la guía: manda el manual en toda la campaña, sin catálogo', () => {
    const r = reglasDelEstilo(CATALOGO_DE_ESTILOS, false, { estilo: 'manual' })
    expect(r).toContain('la guía de estilo de la campaña fijó «manual»')
    expect(r).not.toContain('Catálogo de estilos (clave')
  })
  it('🔴 un estilo dicho con palabras: la mesa elige del catálogo el que coincide (con el catálogo entero)', () => {
    const r = reglasDelEstilo(CATALOGO_DE_ESTILOS, false, { estilo_texto: 'cálido y artesanal', paleta: 'ocres' })
    expect(r).toContain('describe el estilo así: «cálido y artesanal»')
    expect(r).toContain('ESTILO · elige UNO del catálogo')
    expect(r).toContain('Catálogo de estilos (clave')
    expect(r).toContain('paleta: ocres')
  })
})

describe('M15 · el traductor avisa si la pieza se sale de la guía (nunca frena)', () => {
  it('🔴 otra clave que la de la campaña: aviso con las dos', () => {
    const tr = traducirGuion(HOJA('cine'), { estilos: CLAVES, estiloDeLaCampana: 'foto_natural' })
    expect(tr.ok).toBe(true)
    if (!tr.ok) return
    expect(tr.avisos).toContain('la guía de estilo de la campaña fija «foto_natural» y esta hoja usa «cine»: la pieza se verá distinta del resto de la campaña')
  })
  it('🔴 la misma clave: sin aviso de la guía; sin guía: tampoco', () => {
    const igual = traducirGuion(HOJA('foto_natural'), { estilos: CLAVES, estiloDeLaCampana: 'foto_natural' })
    const sin = traducirGuion(HOJA('cine'), { estilos: CLAVES })
    for (const tr of [igual, sin]) { expect(tr.ok).toBe(true); if (tr.ok) expect(tr.avisos.some((a) => a.includes('guía de estilo de la campaña'))).toBe(false) }
  })
  it('🔴 la hoja sin «## Estilo»: el aviso de siempre nombra el de la campaña', () => {
    expect(avisosDelEstilo({ estilo: null, planos: [{ n: 1 }], claves: CLAVES, deLaCampana: 'foto_natural' })).toContain('la hoja no dice su estilo («## Estilo»): cada plano se genera con el estilo que traiga su prompt (la guía de la campaña fija «foto_natural»)')
  })
  it('🔴 las propuestas también reciben el estilo de la campaña', () => {
    const md = ['# Propuesta 1 · Pan', 'Concepto: pan', 'Duración: 8 s · Red: instagram · Objetivo: x', HOJA('cine'), '# Propuesta 2 · Puerta', 'Concepto: puerta', 'Duración: 8 s · Red: instagram · Objetivo: x', HOJA('foto_natural')].join('\n')
    const tp = traducirPropuestas(md, { objetivo: 2, estilos: CLAVES, estiloDeLaCampana: 'foto_natural' })
    expect(tp.ok).toBe(true)
    if (!tp.ok) return
    const [p1, p2] = tp.resultado.propuestas
    expect(p1.guion.avisos.some((a) => a.includes('fija «foto_natural» y esta hoja usa «cine»'))).toBe(true)
    expect(p2.guion.avisos.some((a) => a.includes('guía de estilo de la campaña'))).toBe(false)
  })
})

describe('M15 · por la puerta y la mesa reales (memoria, en seco)', () => {
  const tj = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, indicacion: [], activo: true, version: 1 })
  const DIRECTORIO_VIDEO: Tarjeta[] = [tj('creative-director-mesa', 'direccion', ['video:dirige']), tj('video-editor', 'miembro', ['video']), tj('portero', 'portero', [])]
  const parte = (guia: string[]) => ['## Briefs', '', '### BRF-M15 · Instagram · reel', '- QUÉ ES: un reel del local', '- MENSAJE: venir hoy', ...(guia.length ? ['- LO DECIDIDO:', ...guia.map((l) => `  - ${l}`)] : []), ''].join('\n')
  const GUIA_EN_LA_HOJA = ['FIJO · estilo: foto_natural · PORQUÉ: lo real del barrio', 'FIJO · paleta: ocres y crema · PORQUÉ: madera y pan']
  const correr = async (guia: string[], estiloDeLaHoja: string) => {
    const M = crearMemoria({ plantilla: VIDEO_MESA, parte: parte(guia) })
    const MS = crearMesaEnMemoria(DIRECTORIO_VIDEO)
    M.P.mesa = MS
    let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-M15', dry_run: true, familia: VIDEO_MESA.familia }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    expect(r.status, JSON.stringify(r.cuerpo).slice(0, 300)).toBeLessThan(300)
    const id = String(r.cuerpo.encargo_id)
    const tareas: string[] = []
    for (let i = 0; i < 12 && r.cuerpo.accion === 'esperar'; i++) {
      const t = r.cuerpo.turno as { n: number; paso: string; agente: string; pedido?: { task?: string } }
      tareas.push(String(t.pedido?.task ?? ''))
      if (t.paso.split(':')[1] === 'integrar') {
        const citas = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'aporta').map((x) => `A${x.n} usé: lo que aportó ${x.de} sobre el local`).join('\n')
        r = await recibirResultado(M.P, id, t.n, { texto: `${HOJA(estiloDeLaHoja)}\n## Citas\n${citas || 'A1 usé: la idea'}`, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
        const g = M.encargos.get(id)!.estado_del_motor.artefactos.guion?.datos as { avisos?: string[] } | undefined
        return { tareas, avisos: g?.avisos ?? null, est: M.encargos.get(id)!.estado_del_motor }
      }
      r = await recibirResultado(M.P, id, t.n, { texto: `(${t.agente}) aporte breve`, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
    }
    throw new Error('la mesa no llegó a integrar')
  }
  it('🔴 con guía: el pedido de la mesa trae el estilo heredado y la paleta; el guion que se va a otro estilo sale con el aviso', async () => {
    const { tareas, avisos } = await correr(GUIA_EN_LA_HOJA, 'cine')
    const conLaHoja = tareas.find((t) => /^## Estilo /m.test(t)) // 01-dic · al inicio de línea: la paleta del estudio (M17b) trae «### Estilo»
    expect(conLaHoja, 'ningún pedido trajo la hoja de planos').toBeDefined()
    expect(conLaHoja).toContain('Estilo: foto_natural   (no lo cambies')
    expect(conLaHoja).toContain('paleta: ocres y crema')
    expect(avisos, 'no se guardó el guion').not.toBeNull()
    expect(avisos).toContain('la guía de estilo de la campaña fija «foto_natural» y esta hoja usa «cine»: la pieza se verá distinta del resto de la campaña')
  })
  it('🔴 sin guía (control): la mesa elige del catálogo y no hay aviso de la guía', async () => {
    const { tareas, avisos } = await correr([], 'cine')
    const conLaHoja = tareas.find((t) => /^## Estilo /m.test(t)) // 01-dic · al inicio de línea: la paleta del estudio (M17b) trae «### Estilo»
    expect(conLaHoja).toContain('Estilo: <clave del catálogo> | manual')
    expect(avisos).not.toBeNull()
    expect(avisos!.some((a) => a.includes('guía de estilo de la campaña'))).toBe(false)
  })
})

// ───────────── 30-nov · 🟡 de CC6 sobre `6c14e38` (raw/tasks/2026-11-30-CERTIFICACION-CC6-1307-M15-guia-por-campana.md): o1 y g1
describe('M15 · 🟡 de CC6 · los 2 que sobrevivían', () => {
  it('🔴 g1 · con dos líneas «FIJO · estilo», manda la primera (también si la segunda es texto o la primera es texto)', () => {
    expect(guiaDeLaCampana(['FIJO · estilo: foto_natural · PORQUÉ: a', 'FIJO · estilo: cine · PORQUÉ: b'], CLAVES)).toEqual({ estilo: 'foto_natural' })
    expect(guiaDeLaCampana(['FIJO · estilo: foto_natural', 'FIJO · estilo: cálido y artesanal'], CLAVES)).toEqual({ estilo: 'foto_natural' })
    expect(guiaDeLaCampana(['FIJO · estilo: cálido y artesanal', 'FIJO · estilo: cine'], CLAVES)).toEqual({ estilo_texto: 'cálido y artesanal' })
  })

  const tj = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, indicacion: [], activo: true, version: 1 })
  const DIRECTORIO: Tarjeta[] = [tj('creative-director-mesa', 'direccion', ['video:dirige']), tj('video-editor', 'miembro', ['video']), tj('portero', 'portero', [])]
  const PARTE_CON_GUIA = ['## Briefs', '', '### BRF-M15P · Instagram · reel', '- QUÉ ES: un reel del local', '- MENSAJE: venir hoy', '- LO DECIDIDO:', '  - FIJO · estilo: foto_natural · PORQUÉ: lo real del barrio', ''].join('\n')
  const DOS_PROPUESTAS = ['# Propuesta 1 · Pan', 'Concepto: pan', 'Duración: 8 s · Red: instagram · Objetivo: x', HOJA('cine'), '# Propuesta 2 · Puerta', 'Concepto: puerta', 'Duración: 8 s · Red: instagram · Objetivo: x', HOJA('foto_natural')].join('\n')

  it('🔴 o1 · por la puerta real con varias propuestas: el orquestador pasa la campaña a las propuestas y la que se sale avisa', async () => {
    const lim = VIDEO_MESA.limites as unknown as Record<string, unknown>
    const plantilla = { ...VIDEO_MESA, limites: { ...lim, video: { ...((lim.video as Record<string, unknown>) ?? {}), propuestas: 2 } } } as unknown as typeof VIDEO_MESA
    const M = crearMemoria({ plantilla, parte: PARTE_CON_GUIA })
    const MS = crearMesaEnMemoria(DIRECTORIO)
    M.P.mesa = MS
    let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-M15P', dry_run: true, familia: VIDEO_MESA.familia }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    expect(r.status, JSON.stringify(r.cuerpo).slice(0, 300)).toBeLessThan(300)
    const id = String(r.cuerpo.encargo_id)
    let datos: { propuestas?: Array<{ id: string; guion: { avisos: string[] } }> } | undefined
    for (let i = 0; i < 12 && r.cuerpo.accion === 'esperar' && !datos; i++) {
      const t = r.cuerpo.turno as { n: number; paso: string; agente: string }
      if (t.paso.split(':')[1] === 'integrar') {
        const citas = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'aporta').map((x) => `A${x.n} usé: lo que aportó ${x.de} sobre el local`).join('\n')
        r = await recibirResultado(M.P, id, t.n, { texto: `${DOS_PROPUESTAS}\n## Citas\n${citas || 'A1 usé: la idea'}`, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
        datos = M.encargos.get(id)!.estado_del_motor.artefactos.propuestas_video?.datos as unknown as typeof datos
        break
      }
      r = await recibirResultado(M.P, id, t.n, { texto: `(${t.agente}) aporte breve`, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
    }
    expect(datos?.propuestas, 'la mesa no guardó las propuestas').toHaveLength(2)
    const [p1, p2] = datos!.propuestas!
    expect(p1.guion.avisos).toContain('la guía de estilo de la campaña fija «foto_natural» y esta hoja usa «cine»: la pieza se verá distinta del resto de la campaña')
    expect(p2.guion.avisos.some((a) => a.includes('guía de estilo de la campaña'))).toBe(false)
  })
})
