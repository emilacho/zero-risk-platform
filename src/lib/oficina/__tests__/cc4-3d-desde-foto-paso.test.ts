/**
 * 22-dic · «3D desde foto» con camino en la oficina · entrega 1 · el paso `modelo_3d`, su interruptor, el costo en la propuesta y su lector.
 * Respuestas de Lenovo 19:40Z: solo la foto real recortada (la frase de fidelidad queda como constante); el recorte se comprueba; hasta 2 objetos por pieza;
 * tope del paso 2× lo estimado con el recorte (Tripo: US$ 1,28 · fila 13, 02-ene-2027); entra entre las funciones que gastan, APAGADO. Servicios falsos, sin red, US$ 0.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { modeloDe3D, type ModeloDe3D } from '../../estudio/catalogo'
import { modelo3dDeLaTarjeta, propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import { FUNCION_ENSAYO_3D, conEnsayoEncendido } from '../video/ensayo-del-plano'
import {
  ARTEFACTO_MODELOS_3D, COBERTURA_MAXIMA, COBERTURA_MINIMA, conModelo3dEncendido, FRASE_DE_FIDELIDAD, FUNCION_DEL_ENSAYO, FUNCION_MODELO_3D, llaveDelModelo,
  MAX_OBJETOS_POR_PIEZA, modelo3dDeLaPropuesta, modelo3dEncendido, modeloDe3dDeLaPlantilla, objetosDeLaHoja, pasoDelModelo3d, topeDelPasoDelModelo3d, type ModelosDeLaPieza,
} from '../video/modelo-3d-del-plano'
import { traducirPropuestas } from '../video/propuestas'
import { leerModelo3dDelPlano } from '../video/guion'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS, validarPlantilla } from '../plantilla'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

const TRIPO = modeloDe3D('tripo-h3.1') as ModeloDe3D
const MESHY = modeloDe3D('meshy-6') as ModeloDe3D
const plano = (n: number, objeto?: string, foto_id = `f-${objeto ?? n}`, uso: 'gira' | 'aparece' | 'explota' | 'ensayo' = 'gira') =>
  ({ n, desde: (n - 1) * 4, hasta: n * 4, se_ve: `plano ${n}`, ...(objeto ? { producto: true, modelo_3d: { objeto, uso, foto_id } } : {}) })
const DOS = [plano(1, 'la botella'), plano(2), plano(3, 'el casco', 'f-casco', 'aparece')]
const LIMITES = (video: Record<string, unknown> = {}) => ({ limites: { video } }) as unknown as Pick<Plantilla, 'limites'>

function encargo(o: { dry_run?: boolean; planos?: unknown[]; anterior?: ModelosDeLaPieza; gasto?: number } = {}): Encargo {
  const artefactos: Record<string, unknown> = { guion: { datos: { planos: o.planos ?? DOS } }, ...(o.anterior ? { [ARTEFACTO_MODELOS_3D]: { datos: o.anterior } } : {}) }
  return { id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false, estado_del_motor: { pasos_ejecutados: 7, gasto_usd: o.gasto ?? 0, artefactos } } as unknown as Encargo
}
function montar(o: { sinPuerto?: boolean; cobertura?: Record<string, number>; recorteFalla?: string[]; crearFalla?: string[]; costo?: number; guardar?: 'falla' | 'sin_url' } = {}) {
  const recortes: Array<{ client_id: string; foto_id: string }> = []
  const pedidos: Array<{ png: string; modelo: string }> = []
  const guardados: Array<{ ruta: string; nombres: string[]; tipos: string[] }> = []
  const P = {
    ...(o.sinPuerto ? {} : {
      modelo3d: {
        async quitarFondo(p: { client_id: string; foto_id: string }) {
          recortes.push(p)
          if (o.recorteFalla?.includes(p.foto_id)) return { ok: false as const, error: 'el ojo no contestó' }
          return { ok: true as const, png: Buffer.from(`png-${p.foto_id}`), cobertura: o.cobertura?.[p.foto_id] ?? 0.4 }
        },
        async crear(p: { png: Buffer; modelo: string }) {
          const png = p.png.toString()
          pedidos.push({ png, modelo: p.modelo })
          const costo_usd = o.costo ?? TRIPO.precio.normal
          if (o.crearFalla?.some((f) => png === `png-${f}`)) return { ok: false as const, error: 'fal 500', costo_usd }
          return { ok: true as const, glb: Buffer.from(`glb-${png}`), costo_usd }
        },
      },
    }),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string; tipo: string }>) {
      guardados.push({ ruta, nombres: archivos.map((a) => a.nombre), tipos: archivos.map((a) => a.tipo) })
      if (o.guardar === 'falla') return { ok: false as const, error: 'bucket caído' }
      return { ok: true as const, urls: o.guardar === 'sin_url' ? {} : Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return { P, recortes, pedidos, guardados }
}
const art = (r: Awaited<ReturnType<typeof pasoDelModelo3d>>) => r.res.artefacto as unknown as ModelosDeLaPieza

describe('el paso está registrado y GASTA (respuesta (4) de Lenovo)', () => {
  it('🔴 `modelo_3d` está entre las funciones registradas y entre las que gastan', () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_MODELO_3D)
    expect(FUNCIONES_CON_GASTO).toContain(FUNCION_MODELO_3D)
    expect(FUNCION_MODELO_3D).toBe('modelo_3d')
  })
  it('la función del ensayo escrita en el módulo es la misma del ensayo', () => {
    expect(FUNCION_DEL_ENSAYO).toBe(FUNCION_ENSAYO_3D)
  })
  it('🔴 la frase de fidelidad queda fija (respuesta (1)): copiar la referencia sin cambiar ningún detalle', () => {
    expect(FRASE_DE_FIDELIDAD).toBe('Copy the reference exactly; do not change any detail of the product.')
  })
})

describe('el tope del paso: 2 objetos × precio de lista × 2', () => {
  it('🔴 Tripo H3.1: US$ 1,28 · Meshy 6: US$ 3,28 (el precio de lista + US$ 0,02 del recorte, × 2 objetos × 2)', () => {
    expect(MAX_OBJETOS_POR_PIEZA).toBe(2)
    expect(topeDelPasoDelModelo3d(TRIPO)).toBe(1.28)
    expect(topeDelPasoDelModelo3d(MESHY)).toBe(3.28)
  })
  it('🔴 el modelo es el de la plantilla; sin dato o con uno que no existe, Tripo', () => {
    expect(modeloDe3dDeLaPlantilla(LIMITES()).id).toBe('tripo-h3.1')
    expect(modeloDe3dDeLaPlantilla(LIMITES({ modelo_3d_id: 'no-existe' })).id).toBe('tripo-h3.1')
    expect(modeloDe3dDeLaPlantilla(LIMITES({ modelo_3d_id: 7 })).id).toBe('tripo-h3.1')
    expect(modeloDe3dDeLaPlantilla(LIMITES({ modelo_3d_id: 'meshy-6' })).id).toBe('meshy-6')
  })
})

describe('el interruptor por plantilla (gemela en código de la migración que llega después)', () => {
  it('🔴 APAGADO: la plantilla vigente no tiene el paso ni el interruptor', () => {
    expect(VIDEO_MESA_ENCENDIDA.pasos.some((p) => p.funcion === FUNCION_MODELO_3D)).toBe(false)
    expect((VIDEO_MESA_ENCENDIDA.limites.video as Record<string, unknown>)?.modelo_3d).toBeUndefined()
    expect(modelo3dEncendido(VIDEO_MESA_ENCENDIDA)).toBe(false)
  })
  it('🔴 encendido sin ensayo: el paso va justo antes del pedido de clips, con su tope, y la plantilla sigue válida', () => {
    const pl = conModelo3dEncendido(VIDEO_MESA_ENCENDIDA)
    const i = pl.pasos.findIndex((p) => p.funcion === FUNCION_MODELO_3D)
    expect(pl.pasos[i + 1].funcion).toBe('pedido_de_video')
    expect(pl.pasos[i]).toEqual({ clave: 'modelo_3d', tipo: 'codigo', quien: 'sala', funcion: 'modelo_3d', condicion: { tipo: 'siempre' }, entrada: ['guion', 'encargo'], salida_artefacto: ARTEFACTO_MODELOS_3D, tope_usd: 1.28 })
    expect((pl.limites.video as Record<string, unknown>).modelo_3d).toBe(true)
    expect(modelo3dEncendido(pl)).toBe(true)
    // sin errores NUEVOS: la plantilla vigente ya trae los suyos (la valida su propia sala)
    expect(validarPlantilla(pl)).toEqual(validarPlantilla(VIDEO_MESA_ENCENDIDA))
    expect(pl.pasos.length).toBe(VIDEO_MESA_ENCENDIDA.pasos.length + 1)
  })
  it('🔴 encendido con ensayo: el paso va antes del ensayo (que lo usa)', () => {
    const pl = conModelo3dEncendido(conEnsayoEncendido(VIDEO_MESA_ENCENDIDA))
    const i = pl.pasos.findIndex((p) => p.funcion === FUNCION_MODELO_3D)
    expect(pl.pasos[i + 1].funcion).toBe(FUNCION_ENSAYO_3D)
    expect(validarPlantilla(pl)).toEqual(validarPlantilla(conEnsayoEncendido(VIDEO_MESA_ENCENDIDA)))
  })
  it('🔴 con Meshy elegido en la plantilla, el tope es el de Meshy', () => {
    const base = { ...VIDEO_MESA_ENCENDIDA, limites: { ...VIDEO_MESA_ENCENDIDA.limites, video: { ...(VIDEO_MESA_ENCENDIDA.limites.video as object), modelo_3d_id: 'meshy-6' } } } as Plantilla
    const pl = conModelo3dEncendido(base)
    expect(pl.pasos.find((p) => p.funcion === FUNCION_MODELO_3D)?.tope_usd).toBe(3.28)
    expect(validarPlantilla(pl)).toEqual(validarPlantilla(base))
  })
  it('🔴 el margen sube lo que el paso puede repetirse (cada vuelta desde después que vuelve a antes)', () => {
    const pl = conModelo3dEncendido(VIDEO_MESA_ENCENDIDA)
    const i = pl.pasos.findIndex((p) => p.funcion === FUNCION_MODELO_3D)
    const claves = pl.pasos.map((p) => p.clave)
    const rep = pl.pasos.reduce((s, p, k) => { const d = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1; return s + (k > i && d >= 0 && d <= i ? Number(p.vuelve_a?.max) : 0) }, 0)
    expect(rep).toBeGreaterThan(0)
    expect(pl.limites.margen).toBe(VIDEO_MESA_ENCENDIDA.limites.margen + rep)
  })
  it('no se enciende dos veces ni sin pedido de clips; no muta la original', () => {
    const copia = structuredClone(VIDEO_MESA_ENCENDIDA)
    const pl = conModelo3dEncendido(VIDEO_MESA_ENCENDIDA)
    expect(VIDEO_MESA_ENCENDIDA).toEqual(copia)
    expect(() => conModelo3dEncendido(pl)).toThrow(/ya tiene el paso del modelo 3D/)
    expect(() => conModelo3dEncendido({ ...VIDEO_MESA_ENCENDIDA, pasos: [...VIDEO_MESA_ENCENDIDA.pasos, { clave: 'modelo_3d', tipo: 'codigo', quien: 'sala', funcion: 'otra', condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: 'x', tope_usd: 0 } as Paso] })).toThrow(/ya tiene el paso del modelo 3D/)
    expect(() => conModelo3dEncendido({ ...VIDEO_MESA_ENCENDIDA, limites: { ...VIDEO_MESA_ENCENDIDA.limites, video: { ...(VIDEO_MESA_ENCENDIDA.limites.video as object), modelo_3d: false } } } as Plantilla)).toThrow(/ya tiene limites\.video\.modelo_3d/)
    expect(() => conModelo3dEncendido({ ...VIDEO_MESA_ENCENDIDA, pasos: VIDEO_MESA_ENCENDIDA.pasos.filter((p) => p.funcion !== 'pedido_de_video') })).toThrow(/no tiene el pedido de clips/)
  })
})

describe('los objetos de la hoja', () => {
  it('🔴 el mismo objeto con la misma foto se agrupa (sin mayúsculas ni espacios de más); con otra foto es otro', () => {
    const o = objetosDeLaHoja([plano(1, 'La Botella', 'f1'), plano(2, 'la  botella ', 'f1', 'ensayo'), plano(3, 'la botella', 'f2'), plano(4)])
    expect(o.map((x) => ({ llave: x.llave, planos: x.planos }))).toEqual([
      { llave: 'f1::la botella', planos: [{ n: 1, uso: 'gira' }, { n: 2, uso: 'ensayo' }] },
      { llave: 'f2::la botella', planos: [{ n: 3, uso: 'gira' }] },
    ])
    expect(llaveDelModelo('f1', ' La   Botella ')).toBe('f1::la botella')
  })
  it('un plano sin objeto o sin foto no cuenta', () => {
    expect(objetosDeLaHoja([{ n: 1, modelo_3d: { objeto: '', uso: 'gira', foto_id: 'f' } }, { n: 2, modelo_3d: { objeto: 'x', uso: 'gira', foto_id: '' } }, { n: 3 }] as never)).toEqual([])
  })
})

describe('el paso `modelo_3d`', () => {
  it('🔴 sin objetos en la hoja: no llama a nada, US$ 0 y sin fichas', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo({ planos: [plano(1), plano(2)] }), LIMITES(), 1.2)
    expect(r.res.costo_usd).toBe(0)
    expect(art(r)).toEqual({ modelos: [], sin_modelo: [], modelo: 'tripo-h3.1', costo_usd: 0 })
    expect(r.res.fichas).toBeUndefined()
    expect(m.recortes.length + m.pedidos.length + m.guardados.length).toBe(0)
  })
  it('🔴 en seco: cero llamadas, US$ 0 y marcado simulado', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo({ dry_run: true }), LIMITES(), 1.2)
    expect(art(r)).toMatchObject({ modelos: [], simulado: true, costo_usd: 0 })
    expect(r.res.costo_usd).toBe(0)
    expect(m.recortes.length + m.pedidos.length + m.guardados.length).toBe(0)
  })
  it('🔴 sin el puerto (así va esta entrega): todos en gris «no conectado», con su ficha, US$ 0', async () => {
    const m = montar({ sinPuerto: true })
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 1.2)
    expect(art(r).sin_modelo).toEqual([
      { objeto: 'la botella', planos: [1], porque: 'el recorte y el 3D no están conectados en este entorno' },
      { objeto: 'el casco', planos: [3], porque: 'el recorte y el 3D no están conectados en este entorno' },
    ])
    expect(r.res.costo_usd).toBe(0)
    expect(m.guardados).toEqual([])
    expect(r.res.fichas?.map((f) => [f.origen, f.donde, f.gravedad])).toEqual([['chequeo', 'modelo_3d', 'sugerencia']])
  })
  it('🔴 dos objetos: recorta la foto REAL del plano, pide el 3D solo con la imagen recortada, guarda el GLB y suma el costo', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 1.2)
    expect(m.recortes).toEqual([{ client_id: 'cli-1', foto_id: 'f-la botella' }, { client_id: 'cli-1', foto_id: 'f-casco' }])
    expect(m.pedidos).toEqual([{ png: 'png-f-la botella', modelo: 'tripo-h3.1' }, { png: 'png-f-casco', modelo: 'tripo-h3.1' }])
    expect(m.guardados.map((g) => g.tipos)).toEqual([['model/gltf-binary'], ['model/gltf-binary']])
    expect(m.guardados[0].ruta).toBe('oficina/cli-1/enc-1/modelo-3d-7')
    expect(m.guardados.map((g) => g.nombres)).toEqual([['modelo-1.glb'], ['modelo-2.glb']])
    expect(art(r).modelos).toEqual([
      { llave: 'f-la botella::la botella', objeto: 'la botella', foto_id: 'f-la botella', planos: [{ n: 1, uso: 'gira' }], url: 'https://almacen/oficina/cli-1/enc-1/modelo-3d-7/modelo-1.glb', modelo: 'tripo-h3.1', costo_usd: 0.3 },
      { llave: 'f-casco::el casco', objeto: 'el casco', foto_id: 'f-casco', planos: [{ n: 3, uso: 'aparece' }], url: 'https://almacen/oficina/cli-1/enc-1/modelo-3d-7/modelo-2.glb', modelo: 'tripo-h3.1', costo_usd: 0.3 },
    ])
    expect(art(r).sin_modelo).toEqual([])
    expect(r.res.costo_usd).toBe(0.6)
    expect(art(r).costo_usd).toBe(0.6)
    expect(r.res.fichas).toBeUndefined()
    expect(r.res.reemplazar_fichas).toEqual({ origen: 'chequeo', donde: 'modelo_3d' })
  })
  it('🔴 el mismo objeto en dos planos se hace UNA vez', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo({ planos: [plano(1, 'la botella', 'f1'), plano(2, 'la botella', 'f1', 'explota')] }), LIMITES(), 1.2)
    expect(m.pedidos.length).toBe(1)
    expect(art(r).modelos[0].planos).toEqual([{ n: 1, uso: 'gira' }, { n: 2, uso: 'explota' }])
    expect(r.res.costo_usd).toBe(0.3)
  })
  it('🔴 un 3.er objeto pasa del máximo: no se pide y queda en gris con su porqué', async () => {
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo({ planos: [...DOS, plano(4, 'el zapato')] }), LIMITES(), 1.2)
    expect(m.pedidos.length).toBe(2)
    expect(m.recortes.map((x) => x.foto_id)).not.toContain('f-el zapato')
    expect(art(r).sin_modelo).toEqual([{ objeto: 'el zapato', planos: [4], porque: 'pasa del máximo de 2 objetos por pieza' }])
    expect(r.res.fichas?.[0].que).toMatch(/«el zapato» \(pasa del máximo de 2 objetos por pieza\)/)
  })
  it('🔴 el recorte se comprueba: fuera del 2 %–95 % no se envía; en el borde sí', async () => {
    expect([COBERTURA_MINIMA, COBERTURA_MAXIMA]).toEqual([0.02, 0.95])
    for (const [c, va] of [[0.019, false], [0.02, true], [0.95, true], [0.951, false], [0, false], [1, false]] as const) {
      const m = montar({ cobertura: { 'f-uno': c } })
      const r = await pasoDelModelo3d(m.P, encargo({ planos: [plano(1, 'uno', 'f-uno')] }), LIMITES(), 1.2)
      expect(m.pedidos.length, `cobertura ${c}`).toBe(va ? 1 : 0)
      if (!va) expect(art(r).sin_modelo[0].porque).toMatch(/^el recorte no sirve: el objeto ocupa el \d+ % del cuadro \(vale entre el 2 % y el 95 %\)$/)
    }
  })
  it('🔴 el recorte que falla no se envía y dice por qué', async () => {
    const m = montar({ recorteFalla: ['f-casco'] })
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 1.2)
    expect(m.pedidos.map((p) => p.png)).toEqual(['png-f-la botella'])
    expect(art(r).sin_modelo).toEqual([{ objeto: 'el casco', planos: [3], porque: 'no se pudo recortar la foto (el ojo no contestó)' }])
  })
  it('🔴 el 3D que falla: queda en gris y lo que cobró el proveedor se cuenta', async () => {
    const m = montar({ crearFalla: ['f-casco'] })
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 1.2)
    expect(art(r).sin_modelo).toEqual([{ objeto: 'el casco', planos: [3], porque: 'el 3D falló (fal 500)' }])
    expect(art(r).modelos.map((x) => x.objeto)).toEqual(['la botella'])
    expect(r.res.costo_usd).toBe(0.6)
    expect(m.guardados.length).toBe(1)
  })
  it('🔴 nunca pasa del tope: con US$ 0,32 (3D + recorte) se hace uno; con 0 ninguno, sin llamar', async () => {
    let m = montar()
    let r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 0.32)
    expect(m.pedidos.length).toBe(1)
    expect(art(r).sin_modelo).toEqual([{ objeto: 'el casco', planos: [3], porque: 'no cabe en el tope del paso (US$ 0,32; van US$ 0,30 y cuesta US$ 0,32 con el recorte)' }])
    m = montar()
    r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 0)
    expect(m.recortes.length + m.pedidos.length).toBe(0)
    expect(art(r).sin_modelo.map((x) => x.objeto)).toEqual(['la botella', 'el casco'])
    expect(r.res.costo_usd).toBe(0)
  })
  it('🔴 con Meshy en la plantilla, pide Meshy y el tope se mide con su precio', async () => {
    const m = montar({ costo: 0.8 })
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES({ modelo_3d_id: 'meshy-6' }), 1.2)
    expect(m.pedidos.map((p) => p.modelo)).toEqual(['meshy-6'])
    expect(art(r).modelo).toBe('meshy-6')
    expect(art(r).sin_modelo[0].porque).toMatch(/^no cabe en el tope del paso \(US\$ 1,20; van US\$ 0,80 y cuesta US\$ 0,82 con el recorte\)$/)
  })
  it('🔴 en una vuelta, lo ya hecho se reusa sin volver a pagar (y toma los planos nuevos)', async () => {
    const m = montar()
    const anterior: ModelosDeLaPieza = { modelos: [{ llave: 'f-la botella::la botella', objeto: 'la botella', foto_id: 'f-la botella', planos: [{ n: 9, uso: 'ensayo' }], url: 'https://almacen/viejo.glb', modelo: 'tripo-h3.1', costo_usd: 0.3 }], sin_modelo: [], modelo: 'tripo-h3.1', costo_usd: 0.3 }
    const r = await pasoDelModelo3d(m.P, encargo({ anterior }), LIMITES(), 1.2)
    expect(m.recortes.map((x) => x.foto_id)).toEqual(['f-casco'])
    expect(art(r).modelos[0]).toEqual({ ...anterior.modelos[0], planos: [{ n: 1, uso: 'gira' }], costo_usd: 0 })
    expect(r.res.costo_usd).toBe(0.3)
  })
  it('lo anterior sin dirección no se reusa: se vuelve a hacer', async () => {
    const m = montar()
    const anterior = { modelos: [{ llave: 'f-la botella::la botella', url: '' }] } as unknown as ModelosDeLaPieza
    await pasoDelModelo3d(m.P, encargo({ anterior }), LIMITES(), 1.2)
    expect(m.pedidos.length).toBe(2)
  })
  it('🔴 si no se puede guardar, o el almacén no da la dirección, queda en gris', async () => {
    let m = montar({ guardar: 'falla' })
    let r = await pasoDelModelo3d(m.P, encargo({ planos: [plano(1, 'uno', 'f-uno')] }), LIMITES(), 1.2)
    expect(art(r).sin_modelo[0].porque).toBe('no se pudo guardar el modelo (bucket caído)')
    expect(r.res.costo_usd).toBe(0.3)
    m = montar({ guardar: 'sin_url' })
    r = await pasoDelModelo3d(m.P, encargo({ planos: [plano(1, 'uno', 'f-uno')] }), LIMITES(), 1.2)
    expect(art(r).sin_modelo[0].porque).toBe('el almacén no devolvió la dirección del modelo')
  })
  it('🔴 el orquestador le da el menor entre el tope del paso y lo que le queda al encargo', async () => {
    const m = montar()
    const pl = conModelo3dEncendido(VIDEO_MESA_ENCENDIDA)
    const paso = pl.pasos.find((p) => p.funcion === FUNCION_MODELO_3D) as Paso
    const tope = Number(pl.limites.tope_encargo_usd)
    const r = await ejecutarCodigoV(m.P, encargo({ gasto: tope - 0.32 }), pl, paso)
    expect(m.pedidos.length).toBe(1)
    expect((r as { res: { costo_usd: number } }).res.costo_usd).toBe(0.3)
    const m2 = montar()
    await ejecutarCodigoV(m2.P, encargo(), pl, paso)
    expect(m2.pedidos.length).toBe(2)
  })
})

describe('el costo del 3D en la propuesta (Emilio: costo visible) y su lector', () => {
  it('🔴 sin objetos: null', () => {
    expect(modelo3dDeLaPropuesta([plano(1), plano(2)])).toBeNull()
  })
  it('🔴 un objeto con Tripo: US$ 0,30 y lo dice', () => {
    expect(modelo3dDeLaPropuesta([plano(1, 'la botella'), plano(2, 'la botella', 'f-la botella', 'ensayo')])).toEqual({
      objetos: [{ objeto: 'la botella', planos: [1, 2] }], modelo: 'tripo-h3.1', precio_usd: 0.3, costo_de_lista_usd: 0.3,
      aviso: 'Un objeto va en 3D desde la foto real («la botella»): unos US$ 0,30 con Tripo H3.1 (tarifa de lista)',
    })
  })
  it('🔴 tres objetos: cuenta solo 2 y avisa que el otro queda en gris; con Meshy, su precio', () => {
    const r = modelo3dDeLaPropuesta([...DOS, plano(4, 'el zapato')], MESHY)
    expect(r?.objetos.map((x) => x.objeto)).toEqual(['la botella', 'el casco'])
    expect(r?.costo_de_lista_usd).toBe(1.6)
    expect(r?.aviso).toBe('2 objetos van en 3D desde la foto real («la botella» y «el casco»): unos US$ 1,60 con Meshy 6 (tarifa de lista); otro objeto se queda en gris porque el máximo es 2 por pieza')
  })
  const MD = ['## Propuesta 1 · La botella', 'Concepto: gira', '## Plano 1 · 0–4 s', 'Se ve: la botella gira', 'Producto: sí', 'Foto: foto:f-botella · es la nuestra', 'Modelo 3D: la botella · uso: gira', '## Plano 2 · 4–8 s', 'Se ve: la terraza'].join('\n')
  it('🔴 encendido: la propuesta lleva su costo del 3D; apagado (sin modelo), la propuesta es la de siempre', () => {
    const con = traducirPropuestas(MD, { objetivo: 1, modelo3d: TRIPO })
    const sin = traducirPropuestas(MD, { objetivo: 1 })
    expect(con.ok && sin.ok).toBe(true)
    if (!con.ok || !sin.ok) return
    expect(con.resultado.propuestas[0].modelo_3d).toMatchObject({ objetos: [{ objeto: 'la botella', planos: [1] }], costo_de_lista_usd: 0.3 })
    expect(sin.resultado.propuestas[0]).not.toHaveProperty('modelo_3d')
    const { modelo_3d: _quitado, ...resto } = con.resultado.propuestas[0]
    expect(resto).toEqual(sin.resultado.propuestas[0])
  })
  it('🔴 el camino real a la tarjeta: hoja → propuestas (encendido) → artefacto → `propuestasDeLaDecision`; la que no pide modelo, no lo lleva', () => {
    const PASOS = [{ clave: 'mesa', tipo: 'codigo', funcion: 'mesa' }, { clave: 'aprobar_propuestas', tipo: 'codigo', funcion: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } }]
    const otra = MD.replace('## Propuesta 1 · La botella', '## Propuesta 2 · Sin modelo').replace('Modelo 3D: la botella · uso: gira', 'Modelo 3D: ninguno')
    const r = traducirPropuestas([MD, otra].join('\n\n'), { objetivo: 2, modelo3d: TRIPO })
    if (!r.ok) throw new Error(r.motivo)
    const l = propuestasDeLaDecision({ id: 'e1', brief_id: 'b1' }, { vueltas: {}, artefactos: { propuestas_video: { datos: { ronda: 1, propuestas: r.resultado.propuestas } } } }, PASOS)!.lista
    expect(l[0].modelo_3d).toEqual({ objetos: [{ objeto: 'la botella', planos: [1] }], costo_de_lista_usd: 0.3, aviso: r.resultado.propuestas[0].modelo_3d!.aviso })
    expect(l[1]).not.toHaveProperty('modelo_3d')
  })
  it('🔴 el lector de la tarjeta: revisa lo guardado; sin objetos o sin aviso, no va', () => {
    const bueno = { objetos: [{ objeto: ' la botella ', planos: [1, 2] }], costo_de_lista_usd: 0.3, aviso: ' Un objeto va… ' }
    expect(modelo3dDeLaTarjeta(bueno)).toEqual({ modelo_3d: { objetos: [{ objeto: 'la botella', planos: [1, 2] }], costo_de_lista_usd: 0.3, aviso: 'Un objeto va…' } })
    expect(modelo3dDeLaTarjeta({ ...bueno, costo_de_lista_usd: -1 }).modelo_3d?.costo_de_lista_usd).toBeNull()
    expect(modelo3dDeLaTarjeta({ ...bueno, costo_de_lista_usd: 'x' }).modelo_3d?.costo_de_lista_usd).toBeNull()
    expect(modelo3dDeLaTarjeta({ ...bueno, objetos: [{ objeto: 'x', planos: [0, 1.5, -2] }, { objeto: '', planos: [1] }, 'raro'] })).toEqual({})
    expect(modelo3dDeLaTarjeta({ ...bueno, aviso: '  ' })).toEqual({})
    for (const x of [null, undefined, 'texto', 3, []]) expect(modelo3dDeLaTarjeta(x)).toEqual({})
  })
})

/** 22-dic 19:57Z · los 🟡 de CC6 (l2, g9, m18/m19) y de CC7 (t02, p06, p15) sobre `b9fd4d8` */
describe('lo que pidieron los certificadores (#1418)', () => {
  const V12 = (() => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../__tests__/fixtures/video-mesa-v12-kit-202612131200.json'), 'utf8')); void _origen; return x as Plantilla })()
  it('🔴 l2 · sobre la plantilla de video VIVA (v12, la del kit): encender no suma ningún reparo, y ninguno nombra al paso nuevo', () => {
    expect(V12.pasos.some((p) => p.funcion === FUNCION_DEL_ENSAYO)).toBe(true)
    const pl = conModelo3dEncendido(structuredClone(V12))
    const i = pl.pasos.findIndex((p) => p.funcion === FUNCION_MODELO_3D)
    expect(pl.pasos[i + 1].funcion).toBe(FUNCION_DEL_ENSAYO)
    expect(validarPlantilla(pl)).toEqual(validarPlantilla(structuredClone(V12)))
    expect(validarPlantilla(pl).filter((x) => x.includes('modelo_3d'))).toEqual([])
  })
  it('🔴 m18/m19 · encendido = interruptor `true` (no texto) Y el paso puesto; una de las dos sola no basta', () => {
    const pl = conModelo3dEncendido(structuredClone(V12))
    expect(modelo3dEncendido(pl)).toBe(true)
    const video = pl.limites.video as Record<string, unknown>
    for (const v of ['true', 1, {}]) expect(modelo3dEncendido({ ...pl, limites: { ...pl.limites, video: { ...video, modelo_3d: v } } } as Plantilla), JSON.stringify(v)).toBe(false)
    expect(modelo3dEncendido({ ...pl, pasos: pl.pasos.filter((p) => p.funcion !== FUNCION_MODELO_3D) })).toBe(false)
  })
  it('🔴 g9 · el separador que cuelga al final no queda en el objeto: «la botella -» y «la botella ·» son «la botella»', () => {
    const P = { producto: true, foto_id: 'f-botella' }
    expect(leerModelo3dDelPlano('la botella - uso: gira', 1, P).modelo).toEqual({ objeto: 'la botella', uso: 'gira', foto_id: 'f-botella' })
    expect(leerModelo3dDelPlano('la botella ·', 1, P).modelo).toEqual({ objeto: 'la botella', uso: 'ensayo', foto_id: 'f-botella' })
    expect(leerModelo3dDelPlano('la botella ; uso: aparece', 1, P).modelo?.objeto).toBe('la botella')
  })
  it('🔴 g9 · el mismo objeto escrito con separadores distintos en dos planos se hace (y se paga) UNA vez', async () => {
    const P = { producto: true, foto_id: 'f-botella' }
    const planos = [
      { n: 1, desde: 0, hasta: 4, se_ve: 'uno', producto: true, modelo_3d: leerModelo3dDelPlano('la botella - uso: gira', 1, P).modelo },
      { n: 2, desde: 4, hasta: 8, se_ve: 'dos', producto: true, modelo_3d: leerModelo3dDelPlano('la botella · uso: aparece', 2, P).modelo },
    ]
    expect(objetosDeLaHoja(planos as never)).toEqual([{ llave: 'f-botella::la botella', objeto: 'la botella', foto_id: 'f-botella', planos: [{ n: 1, uso: 'gira' }, { n: 2, uso: 'aparece' }] }])
    const m = montar()
    const r = await pasoDelModelo3d(m.P, encargo({ planos }), LIMITES(), 1.2)
    expect(m.pedidos.length).toBe(1)
    expect(r.res.costo_usd).toBe(0.3)
  })
  it('🔴 t02 · el orquestador respeta el tope DEL PASO aunque al encargo le sobre: con 0,32 se hace 1 y el otro no cabe', async () => {
    const m = montar()
    const pl = conModelo3dEncendido(VIDEO_MESA_ENCENDIDA)
    const paso = { ...(pl.pasos.find((p) => p.funcion === FUNCION_MODELO_3D) as Paso), tope_usd: 0.32 }
    expect(Number(pl.limites.tope_encargo_usd)).toBeGreaterThan(10)
    const r = await ejecutarCodigoV(m.P, encargo(), pl, paso) as Awaited<ReturnType<typeof pasoDelModelo3d>>
    expect(m.pedidos.length).toBe(1)
    expect(art(r).sin_modelo).toEqual([{ objeto: 'el casco', planos: [3], porque: 'no cabe en el tope del paso (US$ 0,32; van US$ 0,30 y cuesta US$ 0,32 con el recorte)' }])
    expect(r.res.costo_usd).toBe(0.3)
  })
  it('🔴 p06 · el borde del tope: con 0,62 justos (0,30 cobrado + 0,32 con el recorte) entran los 2 de Tripo; con un centavo menos, solo 1', async () => {
    let m = montar()
    await pasoDelModelo3d(m.P, encargo(), LIMITES(), 0.62)
    expect(m.pedidos.length).toBe(2)
    m = montar()
    await pasoDelModelo3d(m.P, encargo(), LIMITES(), 0.61)
    expect(m.pedidos.length).toBe(1)
  })
  it('🔴 p15 · cada modelo guarda lo que COBRÓ el proveedor, no el precio de lista', async () => {
    const m = montar({ costo: 0.31 })
    const r = await pasoDelModelo3d(m.P, encargo(), LIMITES(), 1.2)
    expect(art(r).modelos.map((x) => x.costo_usd)).toEqual([0.31, 0.31])
    expect(art(r).costo_usd).toBe(0.62)
    expect(r.res.costo_usd).toBe(0.62)
  })
})
