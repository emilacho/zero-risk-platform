/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 30 · CC1 · enciende `limites.guia_de_la_campana` (M15, #1397) en post_mesa y carrusel_mesa. US$ 0.
 * La migración `202612310810` solo pone la llave en `true` en las dos plantillas (version + 1). Esta prueba la aplica, en seco, sobre las fotos VIVAS
 * (GET de solo lectura del 31-dic, ~08:05Z: post_mesa v6 y carrusel_mesa v6, idénticas a `fixtures/post-mesa-viva-v6-2026-12-30.json` y
 * `fixtures/carrusel-mesa-viva-v6-2026-12-31-formatos-de-carrusel.json`) y recorre el motor entero con la viva de 3 propuestas:
 *  (1) LO VE: con la guía en LO DECIDIDO, la dirección la recibe al integrar («La heredas, no la eliges»).
 *  (2) LO USA: cada pedido de imagen (el borrador de las 3 propuestas y la imagen final de la aprobada) es el de hoy + el MISMO bloque fijo; la
 *      corrección parte del pedido guardado y lo conserva. La pieza cierra.
 *  (3) GASTO: las mismas imágenes y los mismos turnos que con la llave apagada.
 *  (4) LO OMITE / APAGADA: sin guía en LO DECIDIDO, o con la viva de hoy (sin llave), todo es letra por letra lo de hoy.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { abrirEncargo, recibirDecisionDelDueno, recibirResultado } from '../orquestador'
import { POST_IMG_CON_JEFATURA } from '../plantillas/con-jefatura'
import { reglaDeLaGuiaEnImagen } from '../mesa/pedidos'
import { promptDeLaCorreccion } from '../mesa/correccion-imagen'
import { guiaEnImagenEncendida, type GuiaDeLaCampana } from '../video/estilos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import type { Tarjeta } from '../mesa/tipos'
import { CLIENTE, PARTE, PARTE_REAL, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'
import { BRIEF_CARRUSEL, LAMINAS_OK, jugar, parteCon, seccionesDeLaminas, type Turno } from './mesa-arnes'

type Viva = Plantilla & { familia: string; version: number; activo: boolean }
const leer = (f: string): string => fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', f), 'utf-8').replace(/\r\n/g, '\n')
const foto = (f: string): Viva => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf-8')) as Viva
const VIVA_POST = foto('post-mesa-viva-v6-2026-12-30.json')
const VIVA_CARR = foto('carrusel-mesa-viva-v6-2026-12-31-formatos-de-carrusel.json')
const IDA = leer('supabase/migrations/202612310810_oficina_mesas_de_imagen_enciende_guia_de_la_campana.sql')
const VUELTA = leer('supabase/reversas/202612310810_oficina_mesas_de_imagen_enciende_guia_de_la_campana_REVERSA.sql')
const FAMILIAS = "('post_mesa', 'carrusel_mesa')"
/** la ida sin sus comentarios: lo que de verdad ejecuta */
const SQL_DE_LA_IDA = IDA.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const SQL_DE_LA_VUELTA = VUELTA.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')

/** la ida, aplicada a una foto: el SET que escribe la migración (leído del SQL, no copiado) sobre la fila de una de sus dos familias */
function aplicarLaIda(pl: Viva): Viva {
  const set = /SET limites = jsonb_set\(g\.limites, '\{([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(IDA)
  const donde = /WHERE g\.familia IN \(([^)]*)\)/.exec(IDA)
  // si la ida cambió de forma, la foto queda como está: la prueba de la ida (que exige su SET y su WHERE) cae con su nombre
  if (!set || !donde) return pl
  const familias = donde[1].split(',').map((x) => x.trim().replace(/^'|'$/g, ''))
  if (!familias.includes(pl.familia)) return pl
  if (set[1] in pl.limites) throw new Error('la llave ya existe: la ida se niega')
  return { ...pl, version: pl.version + 1, limites: { ...pl.limites, [set[1]]: JSON.parse(set[2]) } as Plantilla['limites'] }
}
const POST_ON = aplicarLaIda(VIVA_POST)
const CARR_ON = aplicarLaIda(VIVA_CARR)
const conLlave = (pl: Viva, v: unknown): Viva => ({ ...pl, limites: { ...pl.limites, guia_de_la_campana: v } as Plantilla['limites'] })

// la guía como la deja la hoja de la cadena en LO DECIDIDO del brief («FIJO · parte: qué · PORQUÉ: …», `cadena/hoja.ts`)
const LO_DECIDIDO = ['FIJO · estilo: foto_natural · PORQUÉ: lo real del barrio', 'FIJO · paleta: ocres y crema · PORQUÉ: madera y pan', 'FIJO · lente: 50 mm a la altura de la mesa · PORQUÉ: lo decidió la gran idea', 'FIJO · textura: grano fino, madera sin barniz · PORQUÉ: nada de estudio', 'FIJO · ritmo: cortes de 2 s · PORQUÉ: el paso de la gente']
const GUIA: GuiaDeLaCampana = { estilo: 'foto_natural', paleta: 'ocres y crema', lente: '50 mm a la altura de la mesa', textura: 'grano fino, madera sin barniz', ritmo: 'cortes de 2 s' }
const BLOQUE = 'Fixed for every piece of this campaign (keep it identical): palette: ocres y crema; lens: 50 mm a la altura de la mesa; texture: grano fino, madera sin barniz.'
const REGLA = reglaDeLaGuiaEnImagen(GUIA)
const conLoDecidido = (bloque: string): string => `${bloque.replace(/\n*$/, '')}\n- LO DECIDIDO:\n${LO_DECIDIDO.map((l) => `  - ${l}`).join('\n')}\n`

const ANCLA = /### BRF-0003 · Instagram · imagen\r?\n/g
const PARTE_POST_CON_GUIA = (() => {
  if ((PARTE_REAL.match(ANCLA) ?? []).length !== 1) throw new Error('el parte de prueba cambió: no encuentro BRF-0003')
  return PARTE_REAL.replace(ANCLA, (a) => `${a}- LO DECIDIDO:\n${LO_DECIDIDO.map((l) => `  - ${l}`).join('\n')}\n`)
})()

// ─────────────── el post, por la puerta real (post_img → post_mesa), la mesa, el borrador de 3 propuestas, el dueño y la imagen final
const tarjeta = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, activo: true, version: 1 })
const DIRECTORIO: Tarjeta[] = [
  tarjeta('creative-director-mesa', 'direccion', ['carrusel', 'kit', 'post']),
  tarjeta('design-image-prompt-engineer', 'miembro', ['carrusel:redacta_prompts', 'kit:redacta_prompts', 'post:redacta_prompts']),
  tarjeta('content-creator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('marketing_instagram_curator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('portero', 'portero', []),
]
const PROMPT = 'a freshly served ceviche on a wooden table, soft morning side light, close-up'
const piezaPost = ['## Objetivo', 'Que vengan a probar el ceviche · Escríbenos', '## Concepto', 'El ceviche recién servido', '## Pieza', 'Título: El ceviche de hoy', 'Qué se ve: el ceviche sobre la mesa de madera, luz de la mañana', 'Imagen: generar: el ceviche servido sobre madera', '## Pie', 'Hoy te esperamos con el ceviche.', '## Etiquetas', '#ceviche'].join('\n')
const propuestaPost = (n: number) => [`# Propuesta ${n} · Camino ${n}`, `Concepto: camino ${n}`, 'Red: instagram · Objetivo: que vengan a probar el ceviche', 'Por qué: el plato se vende solo', piezaPost].join('\n')
const ingenieroPost = [1, 2, 3].map((n) => `## P${n}-pieza\nPrompt: ${PROMPT}, take ${n}`).join('\n\n')

async function correrPost(o: { plantilla: Viva; conGuia: boolean; aprobar?: string }) {
  const M = crearMemoria({ plantilla: POST_IMG_CON_JEFATURA, config: { familias_activas: ['post_img', 'post_mesa'] }, parte: o.conGuia ? PARTE_POST_CON_GUIA : PARTE_REAL })
  const plantillas: Record<string, { plantilla: Plantilla; activo: boolean }> = { post_img: { plantilla: JSON.parse(JSON.stringify(POST_IMG_CON_JEFATURA)), activo: true }, post_mesa: { plantilla: JSON.parse(JSON.stringify(o.plantilla)), activo: true } }
  M.P.almacen.leerPlantilla = async (f) => plantillas[f] ?? null
  const MS = crearMesaEnMemoria(DIRECTORIO)
  M.P.mesa = { ...MS }
  let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(r.cuerpo.encargo_id)
  const tareas: Record<string, string> = {}
  let turnos = 0
  for (let i = 0; i < 40 && r.cuerpo.accion === 'esperar'; i++) {
    const t = r.cuerpo.turno as { n: number; paso: string; agente: string; pedido?: { task?: string } }
    const tipo = t.paso.split(':')[1] ?? t.paso
    tareas[tipo] = String(t.pedido?.task ?? '')
    turnos++
    let texto = `(${t.agente}) aporte breve`
    const citas = MS.filas.filter((f) => f.encargo_id === id && f.tipo === 'aporta').map((f) => `A${f.n} usé: la luz de la mañana`).join('\n')
    if (tipo === 'integrar') texto = [...[1, 2, 3].map(propuestaPost), '# Citas', citas].join('\n')
    if (tipo === 'redactar_prompts') texto = ingenieroPost
    r = await recibirResultado(M.P, id, t.n, { texto, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
  }
  const parada = r
  const borrador = M.llamadas.imagenCalidades.map((c) => c.prompt)
  const fin = o.aprobar ? await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: o.aprobar }) : null
  const final = M.llamadas.imagenCalidades.slice(borrador.length).map((c) => c.prompt)
  return { parada, fin, tareas, turnos, borrador, final, familia: M.encargos.get(id)!.familia, imagenes: M.llamadas.imagen }
}

// ─────────────── el carrusel, con la viva (abre como carrusel_mesa), las 3 propuestas, el dueño y la imagen final
const propuestaCarr = (i: number) => [`# Propuesta ${i + 1} · Camino ${i + 1}`, `Concepto: camino ${i + 1} · Por qué: el plato se vende solo`, seccionesDeLaminas(LAMINAS_OK.map(([r, t, x, img], k) => [r, k === 0 ? `Título ${i + 1}` : t, x, img])), '## Pie', `Pie ${i + 1}.`, '## Etiquetas', '#plato #hoy'].join('\n')
const CITAS = '## Citas\nA2 usé: los titulares\nA3 usé: el ritmo de las láminas\nA4 usé: la dirección visual del plato\nA5 usé: el prompt de la primera imagen'
const TEXTO_CARR = [propuestaCarr(0), propuestaCarr(1), propuestaCarr(2), CITAS].join('\n')

async function correrCarrusel(o: { plantilla: Viva; conGuia: boolean; aprobar?: string }) {
  const M = crearMemoria({ parte: parteCon(o.conGuia ? conLoDecidido(BRIEF_CARRUSEL) : BRIEF_CARRUSEL), plantilla: JSON.parse(JSON.stringify(o.plantilla)) as Plantilla })
  M.P.mesa = crearMesaEnMemoria()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima, turnos } = await jugar(M, id, a, (t: Turno) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: TEXTO_CARR } : undefined))
  const borrador = M.llamadas.imagenCalidades.map((c) => c.prompt)
  const fin = o.aprobar ? await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: o.aprobar }) : null
  const final = M.llamadas.imagenCalidades.slice(borrador.length).map((c) => c.prompt)
  const integrar = turnos.filter((t) => t.tipo === 'integrar').map((t) => t.task)
  return { parada: ultima, fin, integrar, turnos: turnos.length, borrador, final, imagenes: M.llamadas.imagen }
}

describe('las fotos vivas (GET 31-dic, solo lectura)', () => {
  it('post_mesa v6: activa, 18 pasos, 3 propuestas, con borrador, parada del dueño e imagen final, y SIN la llave', () => {
    expect(VIVA_POST).toMatchObject({ familia: 'post_mesa', version: 6, activo: true })
    expect(VIVA_POST.pasos).toHaveLength(18)
    expect((VIVA_POST.limites as Record<string, unknown>).propuestas).toEqual({ n: 3 })
    expect(VIVA_POST.pasos.map((p) => p.funcion ?? p.clave).slice(2, 8)).toEqual(['mesa', 'borrador_imagen', 'segunda_mirada', 'aprobar_propuestas', 'imagen', 'corregir_imagen'])
    expect('guia_de_la_campana' in VIVA_POST.limites).toBe(false)
  })
  it('carrusel_mesa v6: activa, 21 pasos, 3 propuestas, la misma línea de imagen, y SIN la llave', () => {
    expect(VIVA_CARR).toMatchObject({ familia: 'carrusel_mesa', version: 6, activo: true })
    expect(VIVA_CARR.pasos).toHaveLength(21)
    expect((VIVA_CARR.limites as Record<string, unknown>).propuestas).toEqual({ n: 3 })
    expect(VIVA_CARR.pasos.map((p) => p.funcion ?? p.clave).slice(2, 8)).toEqual(['mesa', 'borrador_imagen', 'segunda_mirada', 'aprobar_propuestas', 'imagen_ref', 'corregir_imagen'])
    expect('guia_de_la_campana' in VIVA_CARR.limites).toBe(false)
  })
})

describe('la migración 202612310810 (ida)', () => {
  it('pone SOLO `limites.guia_de_la_campana = true` (booleano) y version + 1, en post_mesa y carrusel_mesa y en ninguna otra', () => {
    expect(IDA).toContain("SET limites = jsonb_set(g.limites, '{guia_de_la_campana}', 'true'::jsonb, true), version = g.version + 1")
    expect(IDA).toContain(`WHERE g.familia IN ${FAMILIAS}`)
    expect(IDA.match(/^\s*UPDATE /gm)).toHaveLength(1)
    expect(SQL_DE_LA_IDA).not.toMatch(/pasos|indicaciones|activo|tope_encargo_usd/)
    expect(POST_ON.limites).toEqual({ ...VIVA_POST.limites, guia_de_la_campana: true })
    expect(CARR_ON.limites).toEqual({ ...VIVA_CARR.limites, guia_de_la_campana: true })
    expect([POST_ON.version, CARR_ON.version]).toEqual([7, 7])
    expect({ ...POST_ON, limites: null, version: null }).toEqual({ ...VIVA_POST, limites: null, version: null })
    expect({ ...CARR_ON, limites: null, version: null }).toEqual({ ...VIVA_CARR, limites: null, version: null })
  })
  it('bloquea la tabla de encargos y las dos filas antes de mirar nada', () => {
    const i = IDA.indexOf('BEGIN;')
    expect(IDA.indexOf('LOCK TABLE public.oficina_encargos IN SHARE MODE;')).toBeGreaterThan(i)
    expect(IDA).toContain(`SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ${FAMILIAS} FOR UPDATE;`)
    expect(IDA.indexOf('LOCK TABLE')).toBeLessThan(IDA.indexOf('DO $$'))
    expect(IDA).toContain("SET LOCAL lock_timeout = '5s';")
  })
  it('se niega antes del UPDATE: sin exactamente una plantilla de cada familia, sin limites como objeto, o con la llave ya puesta (aunque sea false)', () => {
    const antes = IDA.slice(0, IDA.indexOf('  UPDATE public.oficina_tipos_de_grupo g'))
    for (const f of ['post_mesa', 'carrusel_mesa']) {
      expect(antes).toContain(`  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = '${f}') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310810: no hay exactamente una plantilla ${f}';\n  END IF;`)
    }
    expect(antes).toContain(`  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ${FAMILIAS} AND jsonb_typeof(limites) IS DISTINCT FROM 'object') THEN\n    RAISE EXCEPTION '202612310810: post_mesa o carrusel_mesa no tiene limites como objeto';\n  END IF;`)
    expect(antes).toContain(`  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ${FAMILIAS} AND limites ? 'guia_de_la_campana') THEN\n    RAISE EXCEPTION '202612310810: la llave guia_de_la_campana ya existe en post_mesa o carrusel_mesa; no se pisa';\n  END IF;`)
    expect(() => aplicarLaIda(conLlave(VIVA_POST, false))).toThrow(/ya existe/)
  })
  it('la guarda de 0 vivos va DENTRO del UPDATE, cuenta las filas y exige las DOS (o ninguna)', () => {
    expect(IDA).toContain(`  WHERE g.familia IN ${FAMILIAS}\n    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ${FAMILIAS});\n  GET DIAGNOSTICS n = ROW_COUNT;\n  IF n <> 2 THEN\n    RAISE EXCEPTION '202612310810: hay encargos vivos`)
  })
  it('al final comprueba que las dos quedaron con el booleano true; cierra con COMMIT y recarga el esquema', () => {
    expect(IDA).toContain(`  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia IN ${FAMILIAS} AND limites->'guia_de_la_campana' = 'true'::jsonb) IS DISTINCT FROM 2 THEN\n    RAISE EXCEPTION`)
    expect(IDA.indexOf("limites->'guia_de_la_campana' = 'true'::jsonb")).toBeGreaterThan(IDA.indexOf('GET DIAGNOSTICS'))
    expect(IDA.trimEnd().endsWith("COMMIT;\nNOTIFY pgrst, 'reload schema';")).toBe(true)
  })
})

describe('la reversa', () => {
  it('quita SOLO la llave de las dos, con version + 1, si estaba en las dos y con la misma guarda de vivos', () => {
    expect(VUELTA).toContain("SET limites = g.limites - 'guia_de_la_campana', version = g.version + 1")
    expect(VUELTA).toContain(`  WHERE g.familia IN ${FAMILIAS}\n    AND g.limites ? 'guia_de_la_campana'\n    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ${FAMILIAS});\n  GET DIAGNOSTICS n = ROW_COUNT;\n  IF n <> 2 THEN\n    RAISE EXCEPTION`)
    expect(VUELTA).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
    expect(VUELTA.match(/^\s*UPDATE /gm)).toHaveLength(1)
    // CC6 · 🟡 v4: la reversa no toca nada más (si alguien apaga una plantilla entre la ida y la reversa, la reversa no la vuelve a prender)
    expect(SQL_DE_LA_VUELTA).not.toMatch(/pasos|indicaciones|activo|tope_encargo_usd/)
  })
})

describe('la llave (el lector de la plantilla)', () => {
  it('solo `true` exacto enciende; la viva de hoy (sin llave) está apagada y la ida la enciende en las dos', () => {
    expect(guiaEnImagenEncendida(VIVA_POST.limites)).toBe(false)
    expect(guiaEnImagenEncendida(VIVA_CARR.limites)).toBe(false)
    expect(guiaEnImagenEncendida(POST_ON.limites)).toBe(true)
    expect(guiaEnImagenEncendida(CARR_ON.limites)).toBe(true)
    for (const v of ['true', 1, {}, null, false]) expect(guiaEnImagenEncendida(conLlave(VIVA_POST, v).limites), String(v)).toBe(false)
  })
})

describe('el POST con la viva encendida, de punta a punta (en seco)', () => {
  it('🔴 (1) LO VE: la dirección recibe la guía al integrar; apagada o sin guía, no', async () => {
    expect((await correrPost({ plantilla: POST_ON, conGuia: true })).tareas.integrar).toContain(REGLA)
    expect((await correrPost({ plantilla: VIVA_POST, conGuia: true })).tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect((await correrPost({ plantilla: POST_ON, conGuia: false })).tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
  })
  it('🔴 (2) LO USA: el borrador de las 3 propuestas y la imagen final de la aprobada son el pedido de hoy + el mismo bloque; la pieza cierra', async () => {
    const hoy = await correrPost({ plantilla: VIVA_POST, conGuia: false, aprobar: 'P2' })
    const x = await correrPost({ plantilla: POST_ON, conGuia: true, aprobar: 'P2' })
    expect(x.familia).toBe('post_mesa')
    expect(x.parada.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
    expect(hoy.borrador).toHaveLength(3)
    for (let k = 0; k < 3; k++) expect(hoy.borrador[k]).toContain(`${PROMPT}, take ${k + 1}`)
    expect(x.borrador).toEqual(hoy.borrador.map((p) => `${p}\n\n${BLOQUE}`))
    expect(hoy.final).toHaveLength(1)
    expect(hoy.final[0]).toContain(`${PROMPT}, take 2`)
    expect(x.final).toEqual([`${hoy.final[0]}\n\n${BLOQUE}`])
    expect(x.fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
    expect(hoy.fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
  })
  it('🔴 la corrección de una imagen parte de su pedido guardado y conserva el bloque, una sola vez, antes de «cambia SOLO esto»', async () => {
    const x = await correrPost({ plantilla: POST_ON, conGuia: true, aprobar: 'P1' })
    const c = promptDeLaCorreccion(x.final[0], 'más luz sobre el plato')
    expect(c.split(BLOQUE)).toHaveLength(2)
    expect(c.indexOf(BLOQUE)).toBeLessThan(c.indexOf('Edit the attached image'))
  })
  it('🔴 (3) GASTO: las mismas imágenes y los mismos turnos que apagada', async () => {
    const hoy = await correrPost({ plantilla: VIVA_POST, conGuia: false, aprobar: 'P1' })
    const x = await correrPost({ plantilla: POST_ON, conGuia: true, aprobar: 'P1' })
    expect([x.imagenes, x.turnos, x.borrador.length, x.final.length]).toEqual([hoy.imagenes, hoy.turnos, hoy.borrador.length, hoy.final.length])
    expect(x.imagenes).toBe(4)
  })
  it('🔴 (4) LO OMITE: encendida y sin guía en LO DECIDIDO (una gran idea vieja), los pedidos son los de hoy', async () => {
    const hoy = await correrPost({ plantilla: VIVA_POST, conGuia: false, aprobar: 'P1' })
    const x = await correrPost({ plantilla: POST_ON, conGuia: false, aprobar: 'P1' })
    expect(x.borrador).toEqual(hoy.borrador)
    expect(x.final).toEqual(hoy.final)
    expect(x.fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
  })
  it('🔴 APAGADA (la viva de hoy y «true» escrito), con la misma guía en el brief: letra por letra lo de hoy', async () => {
    const hoy = await correrPost({ plantilla: VIVA_POST, conGuia: false, aprobar: 'P1' })
    for (const pl of [VIVA_POST, conLlave(VIVA_POST, 'true')]) {
      const x = await correrPost({ plantilla: pl, conGuia: true, aprobar: 'P1' })
      expect(x.borrador).toEqual(hoy.borrador)
      expect(x.final).toEqual(hoy.final)
      expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    }
  })
})

describe('el CARRUSEL con la viva encendida, de punta a punta (en seco)', () => {
  it('🔴 (1) LO VE: la dirección recibe la guía al integrar; apagada o sin guía, no', async () => {
    const x = await correrCarrusel({ plantilla: CARR_ON, conGuia: true })
    expect(x.integrar.length).toBeGreaterThan(0)
    for (const t of x.integrar) expect(t).toContain(REGLA)
    for (const t of (await correrCarrusel({ plantilla: VIVA_CARR, conGuia: true })).integrar) expect(t).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    for (const t of (await correrCarrusel({ plantilla: CARR_ON, conGuia: false })).integrar) expect(t).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
  })
  it('🔴 (2) LO USA: el borrador de las 3 propuestas y la imagen final son el pedido de hoy + el mismo bloque; la pieza cierra', async () => {
    const hoy = await correrCarrusel({ plantilla: VIVA_CARR, conGuia: false, aprobar: 'P3' })
    const x = await correrCarrusel({ plantilla: CARR_ON, conGuia: true, aprobar: 'P3' })
    expect(x.parada.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
    expect(hoy.borrador).toHaveLength(3)
    expect(x.borrador).toEqual(hoy.borrador.map((p) => `${p}\n\n${BLOQUE}`))
    expect(hoy.final.length).toBeGreaterThan(0)
    expect(x.final).toEqual(hoy.final.map((p) => `${p}\n\n${BLOQUE}`))
    expect(x.fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
    expect(hoy.fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
  })
  it('🔴 (3) GASTO: las mismas imágenes y los mismos turnos que apagada', async () => {
    const hoy = await correrCarrusel({ plantilla: VIVA_CARR, conGuia: false, aprobar: 'P1' })
    const x = await correrCarrusel({ plantilla: CARR_ON, conGuia: true, aprobar: 'P1' })
    expect([x.imagenes, x.turnos, x.borrador.length, x.final.length]).toEqual([hoy.imagenes, hoy.turnos, hoy.borrador.length, hoy.final.length])
  })
  it('🔴 (4) LO OMITE y APAGADA: sin guía, con la viva de hoy o con «true» escrito, los pedidos son los de hoy', async () => {
    const hoy = await correrCarrusel({ plantilla: VIVA_CARR, conGuia: false, aprobar: 'P1' })
    for (const [pl, conGuia] of [[CARR_ON, false], [VIVA_CARR, true], [conLlave(VIVA_CARR, 'true'), true]] as const) {
      const x = await correrCarrusel({ plantilla: pl, conGuia, aprobar: 'P1' })
      expect(x.borrador).toEqual(hoy.borrador)
      expect(x.final).toEqual(hoy.final)
    }
  })
})
