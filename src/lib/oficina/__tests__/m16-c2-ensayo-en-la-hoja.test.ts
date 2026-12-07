/**
 * 01-dic · M16 C2 (CC3 · DALE de Emilio 07:50Z, «sin reja»: la mesa razona en cada plano) · tramo 1: la hoja ofrece «Ensayo 3D» y el traductor lo lee.
 * Se enciende por la plantilla (`limites.video.ensayo_3d: true`); apagado, la hoja es la de siempre. La escena la verifica `revisarEscena` con el número
 * del plano que pone el código. Lo que no pasa no se usa, y se avisa; nunca frena la hoja. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, LINEA_DE_ENSAYO_DE_LA_HOJA, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { leerEnsayoDelPlano, traducirGuion } from '../video/guion'
import { parametrosDelVideo } from '../video/propuestas'

const ESCENA = {
  figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } }],
  objetos: [{ es: 'la mesa', forma: 'caja', en: { x: 0, y: 4 }, ancho_m: 1.2, fondo_m: 0.8, alto_m: 0.75 }],
  camara: { desde: { x: 0, y: -2, z: 1.6 }, hasta: { x: 0, y: 0, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } },
}
const hoja = (...lineasDelPlano1: string[]) => ['## Plano 1 · 0–4 s', 'Se ve: la clienta entra al local', ...lineasDelPlano1, '## Plano 2 · 4–8 s', 'Se ve: la terraza frente al mar'].join('\n')

describe('la hoja ofrece el ensayo 3D solo si la plantilla lo enciende', () => {
  it('apagado (por omisión): la hoja no lo menciona', () => {
    expect(convencionDelGuion()).not.toMatch(/Ensayo 3D/)
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 3 })).not.toMatch(/Ensayo 3D/)
  })
  it('encendido: cada plano lo ofrece, en el guion único y en las propuestas', () => {
    for (const v of [{ ...VIDEO_POR_OMISION, ensayo_3d: true }, { ...VIDEO_POR_OMISION, propuestas: 3, ensayo_3d: true }]) {
      expect(convencionDelGuion(v)).toContain(`\n${LINEA_DE_ENSAYO_DE_LA_HOJA}\n`)
    }
  })
  it('es un criterio para razonar, no una regla: dice cuándo ayuda, que en un plano simple sobra, y lo que pasa con la foto', () => {
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/^Ensayo 3D: ninguno \| /)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/decide tú si este plano lo necesita/)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/la cámara se mueve/)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/varios personajes/)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/en un plano simple sobra y encarece el clip/)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).toMatch(/la foto deja de ser el primer cuadro exacto/)
    expect(LINEA_DE_ENSAYO_DE_LA_HOJA).not.toMatch(/\bsolo si\b|\bobligatorio\b|\bsiempre\b/)
  })
  it('la plantilla lo enciende solo con `true` de verdad', () => {
    const con = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Parameters<typeof parametrosDelVideo>[0]
    expect(parametrosDelVideo(con({ ensayo_3d: true })).ensayo_3d).toBe(true)
    for (const x of [false, 'true', 1, null, undefined]) expect(parametrosDelVideo(con({ ensayo_3d: x })).ensayo_3d).toBeUndefined()
  })
})

describe('el traductor lee el ensayo del plano', () => {
  it('🔴 la escena en JSON se verifica y queda en el plano, con el número que pone el código', () => {
    const g = traducirGuion(hoja(`Ensayo 3D: ${JSON.stringify(ESCENA)}`))
    expect(g.planos[0].ensayo).toMatchObject({ plano: 1, figuras: [{ es: 'la clienta', color: 'azul' }], camara: { desde: { x: 0, y: -2, z: 1.6 } } })
    expect(g.planos[1].ensayo).toBeUndefined()
  })
  it('🔴 un número de plano distinto escrito por la mesa no cuela: manda el del plano', () => {
    expect(leerEnsayoDelPlano(JSON.stringify({ ...ESCENA, plano: 7 }), 2).escena?.plano).toBe(2)
  })
  it('acepta otros nombres del campo y el JSON entre comillas invertidas', () => {
    for (const l of [`Ensayo: ${JSON.stringify(ESCENA)}`, `**Ensayo 3D gris:** \`${JSON.stringify(ESCENA)}\``, `Previs: \`\`\`json ${JSON.stringify(ESCENA)}\`\`\``]) {
      expect(traducirGuion(hoja(l)).planos[0].ensayo?.plano, l).toBe(1)
    }
  })
  it('«ninguno», «no», vacío o «sin ensayo» → sin ensayo y sin aviso', () => {
    for (const v of ['ninguno', 'Ninguno', 'no', '—', 'sin ensayo', '']) {
      const r = leerEnsayoDelPlano(v, 1)
      expect(r, v).toEqual({ escena: null, avisos: [] })
    }
  })
  it('🔴 lo que no es JSON, no es una escena o no pasa la revisión → sin ensayo y con aviso que dice el plano y por qué', () => {
    const casos: Array<[string, RegExp]> = [
      ['una cámara que se acerca a la clienta', /no trae la escena en JSON/],
      ['{ figuras: [ }', /no es un JSON válido/],
      ['[1, 2]', /no trae la escena en JSON|no es una escena/],
      [JSON.stringify({ ...ESCENA, camara: undefined }), /no se usa \(/],
      [JSON.stringify({ ...ESCENA, figuras: [{ ...ESCENA.figuras[0], color: 'fucsia' }] }), /no se usa \(/],
    ]
    for (const [v, re] of casos) {
      const r = leerEnsayoDelPlano(v, 3)
      expect(r.escena, v).toBeNull()
      expect(r.avisos, v).toHaveLength(1)
      expect(r.avisos[0], v).toMatch(/^plano 3: /)
      expect(r.avisos[0], v).toMatch(re)
    }
  })
  it('🔴 un ensayo que no pasa NO frena la hoja: el plano sigue, sin ensayo, y el aviso llega a la traducción', () => {
    const g = traducirGuion(hoja('Ensayo 3D: {"figuras": "muchas"}'))
    expect(g.planos).toHaveLength(2)
    expect(g.planos[0].ensayo).toBeUndefined()
    expect(g.avisos.some((a) => /^plano 1: el ensayo 3D no se usa/.test(a))).toBe(true)
  })
})
