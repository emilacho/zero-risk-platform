/**
 * 10-dic · fila #19 del inventario (ENCARGO Lenovo a CC1 · orden de Emilio «instala todo lo que debería estar listo») · US$ 0, sin red.
 *  · la mesa de video: `video-editor` suma «Cómo escribes el prompt de video (criterio de oficio)», adaptada con crédito de scenario-labs/skills (MIT);
 *    por el protocolo identity_content (migración 202612101600 byte a byte, guarda md5 del vivo del 10-dic, reversa).
 *  · la revisión fina (M9): la lista fija de críticas suma el color entre planos (calesthio · color-grading-finishing, MIT). Juzga el agente.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CRITICAS_FIJAS, tareaDeLaMirada } from '../video/mirada'
import { antesDelCriterio, CABECERA_CRITERIO } from './fixtures/criterio-del-prompt'
import { antesDelMontaje } from './fixtures/montaje-en-video-editor'

const RAIZ = path.resolve(__dirname, '../../../..')
const leer = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r\n/g, '\n')
const md5 = (t: string) => crypto.createHash('md5').update(t, 'utf8').digest('hex')
// 16-dic · sin la sección del montaje (migración 202612160800), que es posterior
const ID = antesDelMontaje(leer('src/agents/identities/video-editor.md'))
const MIG = leer('supabase/migrations/202612101600_agents_video_editor_criterio_del_prompt.sql')
const REV = leer('supabase/reversas/202612101600_agents_video_editor_criterio_del_prompt_REVERSA.sql')
/** md5 de `video-editor` en producción, leído el 10-dic (igual al .md de main) */
const VIVO_10DIC = 'a4b2447bf4468caa41fac892517643d7'
const VOSEO = /(?<![\p{L}])(agendá|reservá|escribí|descubrí|descargá|probá|recibí|pedí|tenés|podés|sabés|querés|decí|nombrá|escribilas|dejá)(?![\p{L}])/iu
const seccion = ID.slice(ID.indexOf(CABECERA_CRITERIO), ID.indexOf('## Core Capabilities\n'))

describe('la mesa de video · el criterio del prompt en video-editor', () => {
  it('la sección está, con crédito y licencia de su fuente', () => {
    expect(seccion.startsWith(CABECERA_CRITERIO)).toBe(true)
    expect(seccion).toContain('`scenario-labs/skills` (Scenario Inc., licencia MIT)')
    expect(seccion).toContain('Se toman las ideas, no los archivos ni sus herramientas.')
  })
  it.each([
    ['el arranque lo fija la imagen', '**El arranque lo fija la imagen, no la frase.**'],
    ['qué gobierna cada referencia', '**Di qué gobierna cada referencia y qué no:**'],
    ['una cámara y una acción; tramos con tiempo', '«0-2s …, 2-4s …»'],
    ['la acción como física', '**La acción como física, no como adjetivos:**'],
    ['cámara de verdad y obturador', '«consistent with a 1/48 second shutter»'],
    ['invariantes y conteo de anatomía', '«two arms, two legs and five fingers on each hand in every frame»'],
    ['definir en vez de prohibir', '**Define en vez de prohibir.**'],
    ['sonido en positivo, sin «no music», música en edición', 'no escribas exclusiones como «no music»'],
    ['palabras que bloquean', '**Palabras que bloquean el video terminado:**'],
    ['no nombrar la boca', '**No nombres la boca, los labios ni la sincronía**'],
  ])('%s', (_, frase) => {
    expect(seccion).toContain(frase)
  })
  it('sigue sin nombrar al generador ni al proveedor (es dato de la oficina) y sin voseo', () => {
    expect(ID).not.toMatch(/Seedance|Veo|Higgsfield|Kling/)
    expect(seccion).not.toMatch(VOSEO)
  })
  it('solo se AGREGÓ la sección: sin ella, el texto es el vivo del 10-dic', () => {
    expect(md5(antesDelCriterio(ID))).toBe(VIVO_10DIC)
  })
})

describe('202612101600 · la migración y su reversa (protocolo identity_content)', () => {
  it('la migración lleva el .md byte a byte, con guarda md5 del vivo, verifica el resultado y solo toca identity_content de video-editor', () => {
    expect(MIG).toContain(`$ident$${ID}$ident$\nWHERE name = 'video-editor' AND md5(identity_content) = '${VIVO_10DIC}';`)
    expect(MIG).toContain(`name = 'video-editor' AND md5(identity_content) = '${md5(ID)}') THEN`)
    expect(MIG.match(/^UPDATE public\.agents SET identity_content = /gm)).toHaveLength(1)
    expect(MIG).not.toMatch(/\b(DELETE|DROP|INSERT|ALTER|TRUNCATE)\b|SET model/)
    expect(MIG.match(/\$\$/g)).toHaveLength(2)
  })
  it('la reversa devuelve el vivo del 10-dic solo sobre el nuevo y lo comprueba', () => {
    const b = /\$antes\$([\s\S]*?)\$antes\$/.exec(REV)![1]
    expect(md5(b)).toBe(VIVO_10DIC)
    expect(REV).toContain(`$antes$\nWHERE name = 'video-editor' AND md5(identity_content) = '${md5(ID)}';`)
    expect(REV).toContain(`name = 'video-editor' AND md5(identity_content) = '${VIVO_10DIC}') THEN`)
    expect(REV.match(/^UPDATE public\.agents SET identity_content = /gm)).toHaveLength(1)
    expect(REV.match(/\$\$/g)).toHaveLength(2)
  })
})

describe('la revisión fina (M9) · el color entre planos', () => {
  const COLOR = CRITICAS_FIJAS.find((c) => c.startsWith('el color entre planos:'))
  it('está en la lista fija: caras y producto primero, piel natural, color real del producto, parpadeo dentro del plano', () => {
    expect(COLOR).toBeDefined()
    expect(COLOR).toContain('¿las caras y el producto se ven iguales de un plano a otro (primero ellos, después el fondo)?')
    expect(COLOR).toContain('sin verde, magenta ni naranja de más')
    expect(COLOR).toContain('¿el producto conserva su color real, el de sus fotos?')
    expect(COLOR).toContain('Si el color cambia dentro de un mismo plano es parpadeo')
  })
  it('llega a la tarea del agente que mira el video', () => {
    const t = tareaDeLaMirada({ cuadros: [], planos: [], segundos: 10, brief_texto: 'x', red: 'instagram', formato: 'reel', contrato: '{}' })
    expect(t.task).toContain(COLOR!)
  })
})
