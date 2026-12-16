/**
 * 16-dic · FUSIÓN · el agente «montajista» se fusiona en el editor de video (`video-editor`) · orden de Emilio «siempre anular redundancia» · CC1.
 * Lo que se mide:
 *  · el criterio del montajista pasó ENTERO a la identidad del editor, en una sola sección y sin tocar lo demás;
 *  · el paso `montar` y el subtitulado los hace el MISMO agente, y sus indicaciones van juntas en una llave (dos llaves iguales se pisarían);
 *  · la migración lleva el .md byte a byte, con guardas md5 de los dos textos vivos, borra SOLO la fila `montajista` y comprueba el resultado;
 *  · la reversa devuelve el texto y el nombre del editor y vuelve a crear la fila del montajista; cada guarda frena con su RAISE;
 *  · nada del código vivo sigue llamando a «montajista».
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { AGENTE_MONTAJISTA, PASO_MONTAR } from '../video/montajista'
import { AGENTE_QUE_SUBTITULA, INDICACION_DEL_SUBTITULADO, PASO_SUBTITULAR } from '../video/subtitulado'
import { antesDelMontaje, CABECERA_MONTAJE } from './fixtures/montaje-en-video-editor'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r\n/g, '\n')
const md5 = (t: string) => crypto.createHash('md5').update(t, 'utf8').digest('hex')
const ID = leer('src/agents/identities/video-editor.md')
const MIG = leer('supabase/migrations/202612160800_agents_montajista_en_video_editor.sql')
const REV = leer('supabase/reversas/202612160800_agents_montajista_en_video_editor_REVERSA.sql')
const MIG_MONTAJISTA = leer('supabase/migrations/202612160600_agents_montajista.sql')
/** el texto del montajista tal como se insertó el 16-dic (su archivo ya no existe) */
const MONTAJISTA = /\$ident\$([\s\S]*?)\$ident\$/.exec(MIG_MONTAJISTA)![1]
/** md5 de los textos vivos leídos el 16-dic (iguales a los de main antes de la fusión) */
const VIVO_EDITOR = '00a12354a34eb54df741e6dfa9f1ee9c'
const VIVO_MONTAJISTA = 'fdf0345ce83e8835d15156fdbcb00ccc'
const seccion = ID.slice(ID.indexOf(CABECERA_MONTAJE), ID.indexOf('## Core Capabilities\n'))
/** el SQL sin los textos de identidad ni los comentarios */
const sinTextos = (s: string) => s.replace(/\$ident\$[\s\S]*?\$ident\$/g, "'<identidad>'").replace(/^--.*$/gm, '')
const SQL = sinTextos(MIG), SQLR = sinTextos(REV)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** la guarda `cond` lanza `msg` (IF … THEN RAISE EXCEPTION '…msg…') */
const guarda = (sql: string, cond: string, msg: string) => new RegExp(`${esc(cond)}[^;]*?THEN RAISE EXCEPTION '[^']*${esc(msg)}`).test(sql)

describe('fusión · la identidad del editor de video', () => {
  it('🔴 sin la sección nueva, el .md es EXACTO el texto vivo del 16-dic (no se tocó nada más)', () => {
    expect(md5(antesDelMontaje(ID))).toBe(VIVO_EDITOR)
    expect(md5(MONTAJISTA)).toBe(VIVO_MONTAJISTA)
  })
  it('🔴 la sección trae ENTERO el criterio del montajista: cada viñeta y cada paso de corte, y lo de «Pedir cambios»', () => {
    const bloque = (desde: string, hasta: string) => MONTAJISTA.slice(MONTAJISTA.indexOf(desde) + desde.length, MONTAJISTA.indexOf(hasta)).trim().split('\n').filter((l) => l.trim())
    const lee = bloque('## Cómo lees el material\n', '## Cómo cortas')
    const corta = bloque('## Cómo cortas (criterio de oficio)\n', '## Cómo atiendes')
    const cambios = bloque('## Cómo atiendes «Pedir cambios»\n', '## Output Instructions')
    expect(lee.length).toBe(4); expect(corta.length).toBe(7); expect(cambios.length).toBe(4)
    // el paso 7 se amplió (no inventar + persona real a revisión humana): su comienzo queda igual
    for (const l of [...lee, ...corta.slice(0, 6), ...cambios]) expect(seccion).toContain(l)
    expect(seccion).toContain(corta[6].slice(0, corta[6].indexOf('Si el brief')))
    for (const s of ['### Cómo lees el material', '### Cómo cortas (criterio de oficio)', '### Cómo atiendes «Pedir cambios»', '### Qué entregas en el montaje', 'lista_de_cortes.v1', 'No generas nada nuevo', 'revisión humana']) expect(seccion).toContain(s)
  })
  it('🔴 en el montaje no escribe prompts ni llama a un generador; sin nombre de cliente', () => {
    expect(seccion).toContain('En el montaje no escribes prompts para el generador ni llamas a ningún generador')
    expect(ID).not.toMatch(/n[aá]ufrago|p[eé]rez|encebollado|ceviche/i)
  })
  it('🔴 el archivo del montajista se borró: ya no hay dos editores de video', () => {
    expect(fs.existsSync(path.join(RAIZ, 'src/agents/identities/montajista.md'))).toBe(false)
  })
})

describe('fusión · quién monta en la plantilla', () => {
  const pl = VIDEO_GRABADO_BORRADOR
  it('🔴 monta y subtitula el MISMO agente: el editor de video', () => {
    expect(AGENTE_MONTAJISTA).toBe('video-editor')
    expect(AGENTE_QUE_SUBTITULA).toBe(AGENTE_MONTAJISTA)
    expect(pl.pasos.find((p) => p.clave === PASO_MONTAR)?.quien).toBe('video-editor')
    expect(pl.pasos.find((p) => p.clave === PASO_SUBTITULAR)?.quien).toBe('video-editor')
    expect(pl.pasos.some((p) => p.quien === 'montajista')).toBe(false)
  })
  it('🔴 sus indicaciones van juntas en UNA llave: las dos del montaje y las del subtitulado, sin perder ninguna', () => {
    expect(Object.keys(pl.indicaciones)).not.toContain('montajista')
    const reglas = pl.indicaciones['video-editor']
    expect(reglas.length).toBe(2 + INDICACION_DEL_SUBTITULADO.length)
    expect(reglas[0]).toEqual(expect.objectContaining({ aplica: 'guia', regla: expect.stringContaining('Cuando montas') }))
    expect(reglas[1]).toEqual(expect.objectContaining({ aplica: 'jefe', regla: expect.stringContaining('lista_de_cortes.v1') }))
    expect(reglas.slice(2)).toEqual(INDICACION_DEL_SUBTITULADO)
    expect(reglas.slice(2)).not.toBe(INDICACION_DEL_SUBTITULADO) // copia, no la misma lista compartida
  })
  it('🔴 nada del código vivo sigue llamando al agente «montajista»', () => {
    const vivos: string[] = []
    const recorrer = (dir: string) => {
      for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
        const rel = path.join(dir, e.name)
        if (e.isDirectory()) { if (!['__tests__', '__fixtures__', 'node_modules'].includes(e.name)) recorrer(rel) } else if (/\.(ts|tsx)$/.test(e.name) && /['"`]montajista['"`]/.test(leer(rel))) vivos.push(rel)
      }
    }
    recorrer('src'); recorrer(path.join('services', 'agent-runner', 'src'))
    expect(vivos).toEqual([])
  })
})

/**
 * 16-dic · reparo de CC6 en #1368: la ida y la reversa abrían un bloque con `DO $` y lo cerraban con `END $$;` (un `replace` de JS convirtió
 * el `$$` del texto de reemplazo en `$`). Postgres no lo acepta y el CI no corre SQL: se cuentan aperturas y cierres aquí.
 */
describe('fusión · los bloques DO están bien cerrados (aperturas y cierres de $$)', () => {
  it.each([['la migración', SQL], ['la reversa', SQLR]])('🔴 %s: cada «DO $$ … END $$;» abre y cierra con $$, sin un $ suelto', (_n, sql) => {
    const aperturas = sql.match(/^DO \$\$\r?$/gm) ?? []
    const cierres = sql.match(/^END \$\$;\r?$/gm) ?? []
    const bloques = sql.match(/^DO \$\$\r?\nBEGIN\r?\n[\s\S]*?^END \$\$;\r?$/gm) ?? []
    expect(aperturas.length).toBe(2)
    expect(cierres.length).toBe(aperturas.length)
    expect(bloques.length).toBe(aperturas.length)
    expect(sql.match(/^DO\b.*$/gm)).toHaveLength(aperturas.length) // ningún DO con otra apertura (p. ej. «DO $»)
    expect((sql.match(/\$\$/g) ?? []).length).toBe(2 * aperturas.length) // fuera de los textos, solo los $$ de los bloques
    expect(sql).not.toMatch(/(^|[^$])\$([^$a-z]|$)/m) // ningún $ suelto
  })
})

describe('fusión · la migración 202612160800', () => {
  it('🔴 lleva el .md byte a byte y el nombre visible «Editor de video»; solo sobre el texto vivo del 16-dic', () => {
    expect(MIG).toContain(`identity_content = $ident$${ID}$ident$\nWHERE name = 'video-editor' AND md5(identity_content) = '${VIVO_EDITOR}';`)
    expect(SQL).toContain("SET display_name = 'Editor de video',")
  })
  it('🔴 solo toca dos filas: actualiza video-editor y borra montajista (con su md5); nada de oficina ni de mesas', () => {
    expect((SQL.match(/\bUPDATE\b/g) ?? []).length).toBe(1)
    expect((SQL.match(/\bDELETE\b/g) ?? []).length).toBe(1)
    expect(SQL).not.toMatch(/\bINSERT\b|\bALTER\b|\bDROP\b|oficina_directorio|oficina_tipos_de_grupo|\bmodel\s*=/i)
    expect(SQL).toContain(`DELETE FROM public.agents WHERE name = 'montajista' AND md5(identity_content) = '${VIVO_MONTAJISTA}';`)
  })
  it('🔴 cada guarda frena con su RAISE: antes, sin encargos vivos ni textos distintos; después, comprueba el resultado', () => {
    expect(guarda(SQL, "IF EXISTS (SELECT 1 FROM public.oficina_encargos WHERE estado IN ('abierto', 'en_paso') AND familia = 'video_grabado')", 'hay encargos vivos')).toBe(true)
    expect(guarda(SQL, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'video-editor' AND md5(identity_content) = '${VIVO_EDITOR}')`, 'no es el leído el 16-dic')).toBe(true)
    expect(guarda(SQL, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista' AND md5(identity_content) = '${VIVO_MONTAJISTA}')`, 'no está o su texto')).toBe(true)
    expect(guarda(SQL, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'video-editor' AND md5(identity_content) = '${md5(ID)}' AND display_name = 'Editor de video')`, 'no quedó el texto nuevo')).toBe(true)
    expect(guarda(SQL, "IF EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista')", 'sigue ahí')).toBe(true)
    // las guardas de antes van antes de escribir y las de después, después
    expect(SQL.indexOf('hay encargos vivos')).toBeLessThan(SQL.indexOf('UPDATE'))
    expect(SQL.indexOf('no está o su texto')).toBeLessThan(SQL.indexOf('DELETE'))
    expect(SQL.indexOf('no quedó el texto nuevo')).toBeGreaterThan(SQL.indexOf('DELETE'))
    expect(SQL).toMatch(/^BEGIN;$/m); expect(SQL).toMatch(/^COMMIT;$/m)
  })
})

describe('fusión · la reversa', () => {
  it('🔴 devuelve el texto, el nombre y el origen del editor de video, solo si hoy tiene el de la fusión', () => {
    const antes = /\$ident\$([\s\S]*?)\$ident\$/.exec(REV)![1]
    expect(md5(antes)).toBe(VIVO_EDITOR)
    expect(antes).toBe(antesDelMontaje(ID))
    expect(REV).toContain(`$ident$\nWHERE name = 'video-editor' AND md5(identity_content) = '${md5(ID)}';`)
    expect(SQLR).toContain("SET display_name = 'Video Editor / Motion Designer',")
    expect(SQLR).toContain("identity_source = 'project-local (video-editor-motion-designer-backfill) · feat/video-editor-identity-plus-social-content-wire',")
  })
  it('🔴 vuelve a crear la fila del montajista con su texto del 16-dic', () => {
    expect(REV).toContain(`$ident$${MONTAJISTA}$ident$, 'claude-sonnet', 'active', true`)
    expect((SQLR.match(/\bINSERT INTO\b/g) ?? []).length).toBe(1)
    expect(SQLR).not.toMatch(/\bDELETE\b/)
  })
  it('🔴 cada guarda frena con su RAISE', () => {
    expect(guarda(SQLR, "IF EXISTS (SELECT 1 FROM public.oficina_encargos WHERE estado IN ('abierto', 'en_paso') AND familia = 'video_grabado')", 'hay encargos vivos')).toBe(true)
    expect(guarda(SQLR, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'video-editor' AND md5(identity_content) = '${md5(ID)}')`, 'no tiene el texto de la fusión')).toBe(true)
    expect(guarda(SQLR, "IF EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista')", 'no se pisa')).toBe(true)
    expect(guarda(SQLR, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'video-editor' AND md5(identity_content) = '${VIVO_EDITOR}' AND display_name = 'Video Editor / Motion Designer')`, 'no volvió el texto')).toBe(true)
    expect(guarda(SQLR, `IF NOT EXISTS (SELECT 1 FROM public.agents WHERE name = 'montajista' AND md5(identity_content) = '${VIVO_MONTAJISTA}')`, 'no volvió')).toBe(true)
    expect(SQLR.indexOf('no se pisa')).toBeLessThan(SQLR.indexOf('UPDATE'))
    expect(SQLR.indexOf("'montajista: no volvió")).toBeGreaterThan(SQLR.indexOf('INSERT INTO'))
  })
})
