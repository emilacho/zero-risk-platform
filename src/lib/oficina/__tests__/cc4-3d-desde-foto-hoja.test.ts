/**
 * 22-dic · ENCARGO de Lenovo (Emilio 08:30 Zúrich) · «3D desde foto» con camino en la oficina · parte 1: la hoja.
 * Con `limites.video.modelo_3d: true` cada plano ofrece «Modelo 3D»; el traductor lo lee y SOLO lo deja en un plano de producto con su foto real
 * (la IA no inventa el producto). Apagado, la hoja es la de siempre. Lo que no vale se avisa y nunca frena la hoja. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, LINEA_DE_MODELO_3D_DE_LA_HOJA, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { leerModelo3dDelPlano, traducirGuion, USOS_DEL_MODELO_3D } from '../video/guion'
import { parametrosDelVideo } from '../video/propuestas'

const DE_PRODUCTO = { producto: true, foto_id: 'f-botella' }
const hoja = (...lineasDelPlano1: string[]) =>
  ['## Plano 1 · 0–4 s', 'Se ve: la botella gira sobre la mesa', ...lineasDelPlano1, '## Plano 2 · 4–8 s', 'Se ve: la terraza frente al mar'].join('\n')

describe('la hoja ofrece «Modelo 3D» solo si la plantilla lo enciende', () => {
  it('apagado (por omisión): la hoja no lo menciona', () => {
    expect(convencionDelGuion()).not.toMatch(/Modelo 3D/)
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 3 })).not.toMatch(/Modelo 3D/)
  })
  it('encendido: cada plano lo ofrece, en el guion único y en las propuestas, después de «Foto»', () => {
    for (const v of [{ ...VIDEO_POR_OMISION, modelo_3d: true }, { ...VIDEO_POR_OMISION, propuestas: 3, modelo_3d: true }]) {
      const c = convencionDelGuion(v)
      expect(c).toContain(`\n${LINEA_DE_MODELO_3D_DE_LA_HOJA}\n`)
      expect(c.indexOf(LINEA_DE_MODELO_3D_DE_LA_HOJA)).toBeGreaterThan(c.indexOf('\nFoto: foto:<id'))
    }
  })
  it('es un criterio, no una regla: pide producto con su foto real, dice para qué sirve y que cuesta', () => {
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).toMatch(/^Modelo 3D: ninguno \| /)
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).toMatch(/uso: gira \| aparece \| explota \| ensayo/)
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).toMatch(/«Producto: sí»/)
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).toMatch(/se hace con la foto real de ese objeto: la 1\.ª foto de un plano con «Producto: sí»/)
    for (const uso of ['gira: ', 'aparece: ', 'explota: ', 'ensayo: ']) expect(LINEA_DE_MODELO_3D_DE_LA_HOJA, uso).toContain(uso)
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).toMatch(/cada objeto cuesta/)
    // 29-dic · Emilio 23-dic: descripción y condición real, sin reglas de uso
    expect(LINEA_DE_MODELO_3D_DE_LA_HOJA).not.toMatch(/\bobligatorio\b|\bsiempre\b|\bsolo (en|va|vale|si)\b|decide tú si|\bsobra\b/)
  })
  it('la plantilla lo enciende solo con `true` de verdad', () => {
    const con = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Parameters<typeof parametrosDelVideo>[0]
    expect(parametrosDelVideo(con({ modelo_3d: true })).modelo_3d).toBe(true)
    for (const x of [false, 'true', 1, null, undefined]) expect(parametrosDelVideo(con({ modelo_3d: x })).modelo_3d).toBeUndefined()
  })
  it('no toca a los otros interruptores de la hoja', () => {
    const con = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Parameters<typeof parametrosDelVideo>[0]
    expect(parametrosDelVideo(con({ modelo_3d: true }))).not.toHaveProperty('ensayo_3d')
    expect(parametrosDelVideo(con({ ensayo_3d: true }))).not.toHaveProperty('modelo_3d')
  })
})

describe('el lector del modelo 3D del plano', () => {
  it('🔴 objeto y uso, con la 1.ª foto del plano', () => {
    expect(leerModelo3dDelPlano('la botella · uso: gira', 1, DE_PRODUCTO)).toEqual({ modelo: { objeto: 'la botella', uso: 'gira', foto_id: 'f-botella' }, avisos: [] })
    for (const u of USOS_DEL_MODELO_3D) expect(leerModelo3dDelPlano(`el casco · uso: ${u}`, 1, DE_PRODUCTO).modelo?.uso).toBe(u)
  })
  it('sin «uso» va al ensayo; el uso se lee sin mayúsculas ni tildes y con otros separadores', () => {
    expect(leerModelo3dDelPlano('la botella', 1, DE_PRODUCTO).modelo).toEqual({ objeto: 'la botella', uso: 'ensayo', foto_id: 'f-botella' })
    expect(leerModelo3dDelPlano('**la botella**, Uso: APARECE', 1, DE_PRODUCTO).modelo).toEqual({ objeto: 'la botella', uso: 'aparece', foto_id: 'f-botella' })
    expect(leerModelo3dDelPlano('`la botella` | uso: explota', 1, DE_PRODUCTO).modelo?.uso).toBe('explota')
  })
  it('«ninguno», vacío o «—» = sin modelo y sin aviso', () => {
    for (const x of ['ninguno', 'Ninguna', '', '  ', '—', 'no', 'n/a']) expect(leerModelo3dDelPlano(x, 1, DE_PRODUCTO)).toEqual({ modelo: null, avisos: [] })
  })
  it('🔴 la IA no inventa el producto: sin «Producto: sí» o sin foto, no hay modelo y se dice por qué', () => {
    for (const p of [{ foto_id: 'f-botella' }, { producto: false, foto_id: 'f-botella' }]) {
      const r = leerModelo3dDelPlano('la botella · uso: gira', 3, p)
      expect(r.modelo).toBeNull()
      expect(r.avisos).toEqual(['plano 3: el modelo 3D de «la botella» se hace con la foto real del producto y este plano no es de producto («Producto: sí»): sale sin modelo'])
    }
    const r = leerModelo3dDelPlano('la botella · uso: gira', 3, { producto: true })
    expect(r.modelo).toBeNull()
    expect(r.avisos).toEqual(['plano 3: el modelo 3D de «la botella» se hace con la foto real del producto y el plano no trae foto: sale sin modelo'])
  })
  it('un uso que no está en la lista no se adivina', () => {
    const r = leerModelo3dDelPlano('la botella · uso: vuela', 2, DE_PRODUCTO)
    expect(r.modelo).toBeNull()
    expect(r.avisos).toEqual(['plano 2: el modelo 3D de «la botella» pide el uso «vuela», que no es ninguno de gira, aparece, explota, ensayo: el plano sale sin modelo'])
    expect(leerModelo3dDelPlano('la botella · uso: gira rápido', 2, DE_PRODUCTO).modelo).toBeNull()
  })
  it('sin objeto, no hay modelo y se avisa', () => {
    const r = leerModelo3dDelPlano('uso: gira', 4, DE_PRODUCTO)
    expect(r.modelo).toBeNull()
    expect(r.avisos).toEqual(['plano 4: el modelo 3D no dice qué objeto y el plano sale sin modelo'])
  })
})

describe('el traductor deja el modelo en el plano', () => {
  const traducir = (texto: string) => traducirGuion(texto, { segundosMin: 8, segundosMax: 30 })
  it('🔴 en un plano de producto con su foto: el modelo queda en el plano y el otro plano queda sin él', () => {
    const t = traducir(hoja('Producto: sí', 'Foto: foto:f-botella · la botella real', 'Modelo 3D: la botella · uso: gira'))
    expect(t.planos[0].modelo_3d).toEqual({ objeto: 'la botella', uso: 'gira', foto_id: 'f-botella' })
    expect(t.planos[1]).not.toHaveProperty('modelo_3d')
    expect(t.avisos.join('\n')).not.toMatch(/modelo 3D/)
  })
  it('el orden de las líneas no importa: «Modelo 3D» antes de «Producto» y «Foto» se lee igual', () => {
    const t = traducir(hoja('Modelo 3D: la botella · uso: aparece', 'Producto: sí', 'Foto: foto:f-botella'))
    expect(t.planos[0].modelo_3d).toEqual({ objeto: 'la botella', uso: 'aparece', foto_id: 'f-botella' })
  })
  it('con varias fotos, el modelo se hace con la 1.ª', () => {
    const t = traducir(hoja('Producto: sí', 'Foto: foto:f-frente, foto:f-lado', 'Modelo 3D: la botella'))
    expect(t.planos[0].modelo_3d?.foto_id).toBe('f-frente')
  })
  it('🔴 en un plano sin producto: el plano sigue, sin modelo, y la hoja lo avisa', () => {
    const t = traducir(hoja('Producto: no', 'Foto: foto:f-local', 'Modelo 3D: la botella · uso: gira'))
    expect(t.planos).toHaveLength(2)
    expect(t.planos[0]).not.toHaveProperty('modelo_3d')
    expect(t.avisos).toContain('plano 1: el modelo 3D de «la botella» se hace con la foto real del producto y este plano no es de producto («Producto: sí»): sale sin modelo')
  })
  it('sin la línea (la hoja de siempre): ningún plano lleva modelo', () => {
    const t = traducir(hoja('Producto: sí', 'Foto: foto:f-botella'))
    expect(t.planos.some((p) => 'modelo_3d' in p)).toBe(false)
  })
})
