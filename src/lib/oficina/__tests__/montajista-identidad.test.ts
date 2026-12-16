/**
 * 16-dic · EL MONTAJISTA como agente propio NUEVO (`montajista`) · GO Lenovo 16-dic 05:52Z: su identidad tal como está escrita, con Sonnet · CC1.
 * Lo que se mide: el archivo = el texto de la migración (byte a byte); la migración solo INSERTA su fila (no toca otras, no entra a ninguna mesa);
 * cada guarda tiene su RAISE; la reversa quita SOLO esa fila y se niega con encargos vivos de `video_grabado`.
 * 16-dic · el montajista se FUSIONÓ en el editor de video (migración 202612160800 · `montajista-en-video-editor.test.ts`): su archivo se borró y su
 * texto queda solo en esta migración histórica y en la reversa de la fusión, que vuelve a crear la fila con el MISMO INSERT.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r\n/g, '\n')
const MIGRACION = leer('supabase/migrations/202612160600_agents_montajista.sql')
const IDENTIDAD = /\$ident\$([\s\S]*?)\$ident\$/.exec(MIGRACION)![1]
const REVERSA_DE_LA_FUSION = leer('supabase/reversas/202612160800_agents_montajista_en_video_editor_REVERSA.sql')
const REVERSA = leer('supabase/reversas/202612160600_agents_montajista_REVERSA.sql')
const REGISTRO = leer('services/agent-runner/src/lib/agent-mcp-registry.ts')
/** la sentencia SQL sin el texto de la identidad (para que una palabra de la identidad no cuente como SQL) */
const SQL = MIGRACION.replace(/\$ident\$[\s\S]*?\$ident\$/, "'<identidad>'").replace(/^--.*$/gm, '')
const REV = REVERSA.replace(/^--.*$/gm, '')

describe('montajista · la identidad', () => {
  it('🔴 el archivo ya no existe (se fusionó) y la reversa de la fusión vuelve a crear la fila con el MISMO INSERT', () => {
    expect(fs.existsSync(path.join(RAIZ, 'src/agents/identities/montajista.md'))).toBe(false)
    const a = MIGRACION.indexOf('INSERT INTO public.agents'), b = MIGRACION.indexOf('ON CONFLICT (name) DO NOTHING;', a)
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a)
    expect(REVERSA_DE_LA_FUSION).toContain(MIGRACION.slice(a, b + 'ON CONFLICT (name) DO NOTHING;'.length))
  })
  it('🔴 la identidad dice que trabaja solo con lo grabado, cómo corta y cómo atiende «Pedir cambios»; sin nombre de cliente', () => {
    for (const s of ['## Identity', '## Cómo lees el material', '## Cómo cortas', '## Cómo atiendes «Pedir cambios»', '## Output Instructions', 'No generas nada nuevo', 'lista_de_cortes.v1']) expect(IDENTIDAD).toContain(s)
    expect(IDENTIDAD).not.toMatch(/n[aá]ufrago|p[eé]rez/i)
  })
})

describe('montajista · la migración y su reversa', () => {
  it('🔴 solo INSERTA la fila del montajista, con Sonnet y activa; no toca otras filas, ni el directorio de la mesa', () => {
    expect(SQL).toMatch(/INSERT INTO public\.agents \(name, display_name, role, department_id, phase, identity_source, identity_content, model, status, is_active\)\nSELECT 'montajista', 'Montajista'/)
    expect(SQL).toContain("'<identidad>', 'claude-sonnet', 'active', true")
    expect(SQL).toContain("LEFT JOIN public.agents r ON r.name = 'video-editor'\nON CONFLICT (name) DO NOTHING;")
    expect(SQL).not.toMatch(/\bUPDATE\b|\bDELETE\b|oficina_directorio|oficina_tipos_de_grupo/i)
    expect((SQL.match(/INSERT INTO/g) ?? []).length).toBe(1)
  })
  it('🔴 cada guarda de la migración frena con su RAISE', () => {
    expect(SQL).toMatch(/IF EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'montajista'\) THEN RAISE EXCEPTION 'ya existe una fila «montajista»/)
    expect(SQL).toMatch(/IF NOT EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'video-editor'\) THEN RAISE EXCEPTION 'falta la fila de referencia/)
    expect(SQL).toMatch(/IF NOT EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'montajista' AND is_active AND status = 'active' AND model = 'claude-sonnet' AND identity_content LIKE '%## Cómo cortas%'\) THEN RAISE EXCEPTION 'falta la fila activa de montajista/)
    expect(SQL.indexOf("RAISE EXCEPTION 'ya existe")).toBeLessThan(SQL.indexOf('INSERT INTO'))
    expect(SQL.indexOf("RAISE EXCEPTION 'falta la fila activa")).toBeGreaterThan(SQL.indexOf('INSERT INTO'))
    expect(SQL).toMatch(/^BEGIN;$/m); expect(SQL).toMatch(/^COMMIT;$/m)
  })
  it('🔴 la reversa quita SOLO esa fila, se niega con encargos vivos de video_grabado y comprueba que se fue', () => {
    expect(REVERSA).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos WHERE estado IN \('abierto', 'en_paso'\) AND familia = 'video_grabado'\) THEN RAISE EXCEPTION/)
    expect(REVERSA).toMatch(/IF NOT EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'montajista'\) THEN RAISE EXCEPTION/)
    expect(REVERSA).toContain("DELETE FROM public.agents WHERE name = 'montajista';")
    expect((REVERSA.match(/DELETE FROM/g) ?? []).length).toBe(1)
    expect(REVERSA).not.toMatch(/\bUPDATE\b|\bINSERT\b/)
    expect(REVERSA).toMatch(/IF EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'montajista'\) THEN RAISE EXCEPTION 'la fila «montajista» sigue/)
  })
  it('🔴 no es de ninguna mesa: no está en MESA_ALLOW (no recibe las herramientas del tablero compartido)', () => {
    expect(REGISTRO).not.toContain("'montajista'")
  })
})
