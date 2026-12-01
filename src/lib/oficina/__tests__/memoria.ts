/** ayuda de pruebas: puertos EN MEMORIA y un «modelo simulado» (guion por paso). Sin red, sin base, sin modelo real. */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { POST_IMG } from '../plantillas/post-img'
import { CARRUSEL_IG_V1 } from '../plantillas/carrusel-ig-v1'
import { KIT_HISTORIAS } from '../plantillas/kit-historias'
import { BANCO_MESA, BRIEF_MESA, CARRUSEL_MESA, CONCEPTO_MESA, FALLIDOS_MESA, KIT_MESA, REUBICACION_MESA } from '../plantillas/mesa'
import { VIDEO_MESA } from '../plantillas/video-mesa'
const CLASE_DEL_CODIGO: Record<string, string | undefined> = Object.fromEntries([POST_IMG, CARRUSEL_IG_V1, KIT_HISTORIAS, CARRUSEL_MESA, KIT_MESA, BRIEF_MESA, CONCEPTO_MESA, REUBICACION_MESA, FALLIDOS_MESA, BANCO_MESA, VIDEO_MESA].map((p) => [p.familia, p.clase]))
import { avanzar, recibirResultado, type Respuesta } from '../orquestador'
import type { Almacen, Cambios, Encargo, FuentesCompletas, PedidoDeRender, Puertos, TurnoRegistrado , ResultadoRevisor } from '../puertos'
import type { FotoEtiquetada } from '../fotos'
import type { FilaDeFormato } from '../entrega'
import type { ConfigDeOficina } from '../sobre'
import type { Plantilla } from '../tipos'
import { decidirReapertura, rastroDe } from '../reapertura'

export const CLIENTE = 'cliente-de-prueba'
export const PARTE = '426af72d-12c0-471c-9fda-2a2978db5175'
const aqui = path.join(__dirname, 'fixtures')
export const PARTE_REAL = fs.readFileSync(path.join(aqui, 'parte-extracto.md'), 'utf8')
export const FOTOS = (JSON.parse(fs.readFileSync(path.join(aqui, 'etiquetas-16-fotos.json'), 'utf8')) as FotoEtiquetada[]).map((f) => ({ ...f, url: `https://fotos.test/${f.id}.jpg` }))
/** una parte de la que el protagonista es otro producto (para la rama de foto real) */
export const PARTE_OTRO_PRODUCTO = PARTE_REAL.replace('El Ceviche Náufrago ($7.00): pescado curtido en leche de tigre, salsa de maní, aguacate. UNO. No el encebollado, no el combo, no la historia de origen en esta pieza.', 'El Encebollado Náufrago ($5.50). UNO. No el ceviche, no el combo.').replace(/plato de ceviche/g, 'plato de encebollado')

export function png(w: number, h: number): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t), d, Buffer.alloc(4)]) }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc(10))), chunk('IEND', Buffer.alloc(0))])
}

export const FUENTES: FuentesCompletas = {
  cliente_nombre: 'Cliente de práctica',
  manual_texto: 'Voz directa y económica con las palabras. Tutea siempre, nunca vos. Copy corto: una idea por frase.',
  plan_texto: 'Plan de 90 días: serie de posts de producto antes de la pauta.',
  fuentes: { palabras_prohibidas: ['premium', 'calidad garantizada', 'el mejor', 'gourmet', 'artesanal'], palabras_duras: ['premium', 'calidad garantizada', 'el mejor', 'gourmet', 'artesanal'], telefonos: ['+593 997 744 288'], handles: ['@naufrago.ec'], precios: ['7.00', '5.50'], competidores: ['Pez Azul'], registro: 'tuteo' },
  propios: { telefonos: ['+593 997 744 288'], handles: ['@naufrago.ec'], urls: ['https://www.naufrago.ec'], marcas_ajenas: ['rukutu'] },
  fotos: FOTOS, usos: {}, vocabulario_de_productos: ['Ceviches', 'Encebollados', 'Chifle', 'Pan'], zona: 'America/Guayaquil',
  slug: 'cliente-de-practica', marca: { colors: { primary: '#112233', secondary: '#445566' }, fonts: { family: 'Inter' }, brand_handle: '@naufrago.ec' },
}
export const FORMATO_1X1: FilaDeFormato = { red: 'instagram', formato: 'foto_1x1', ancho: 1080, alto: 1080, tipos_archivo: ['png', 'jpeg'], peso_max_mb: 8, n_min: 1, n_max: 1, texto_max: 2200, hashtags_max: 30, pasos_publicacion: ['Descargar la imagen', 'Pegar el texto', 'Programar'], verificado: false }

const PASOS = ['Descargar las imágenes', 'Crear la publicación', 'Pegar el texto de la hoja', 'Programar a la hora indicada']
export const FORMATO_CARRUSEL: FilaDeFormato = { red: 'instagram', formato: 'carrusel', ancho: 1080, alto: 1350, tipos_archivo: ['png', 'jpeg'], peso_max_mb: 8, n_min: 2, n_max: 10, texto_max: 2200, hashtags_max: 30, pasos_publicacion: PASOS, verificado: false }
export const FORMATO_HISTORIA: FilaDeFormato = { red: 'instagram', formato: 'historia', ancho: 1080, alto: 1920, tipos_archivo: ['png', 'jpeg'], peso_max_mb: 8, n_min: 1, n_max: 30, texto_max: 2200, hashtags_max: 30, pasos_publicacion: PASOS, verificado: false }
export const FORMATO_ESTADO: FilaDeFormato = { red: 'whatsapp', formato: 'estado', ancho: 1080, alto: 1920, tipos_archivo: ['png', 'jpeg'], peso_max_mb: 8, n_min: 1, n_max: 30, texto_max: 700, hashtags_max: 10, pasos_publicacion: PASOS, verificado: false }
// el reel, igual que la fila de producción (`oficina_entrega_formatos` · instagram/reel · mp4 · 1080×1920 · leída el 17-nov): sin ella la regla 6 frena el video
export const FORMATO_REEL: FilaDeFormato = { red: 'instagram', formato: 'reel', ancho: 1080, alto: 1920, tipos_archivo: ['mp4'], peso_max_mb: 8, n_min: 1, n_max: 1, texto_max: 2200, hashtags_max: 30, pasos_publicacion: PASOS, verificado: false }
const FORMATOS = [FORMATO_1X1, FORMATO_CARRUSEL, FORMATO_HISTORIA, FORMATO_ESTADO, FORMATO_REEL]

export interface Memoria {
  P: Puertos
  encargos: Map<string, Encargo>
  turnos: Map<string, Map<number, TurnoRegistrado>>
  artefactos: Array<{ encargo_id: string; tipo: string; version: number; sha256: string }>
  gastos: NonNullable<Cambios['gastos']>
  usos: Array<{ foto_id: string; rol: string | null }>
  llamadas: { imagen: number; imagenReal: number; revisor: number; revisorReal: number; salida: number; bandeja: Array<Record<string, unknown>>; salidas: Array<Record<string, unknown>>; avisos: Array<{ canal: string; texto: string }>; archivos: string[]; contenidos: Record<string, string>; guardadoDeArchivos: number; render: number; renderReal: number; renderPedidos: PedidoDeRender[]; revisorImagenes: string[][]; revisorPedidos: string[]; revisorArgs: Array<{ client_id?: string; ref_id?: string; n?: number }>; planes: string[]; imagenFotos: Array<string | null>; /** 18-nov · las otras fotos de cada imagen (ids) */ imagenOtras: string[][]; imagenCalidades: Array<{ size?: string; quality?: string; prompt: string }> }
  config: ConfigDeOficina
  plantilla: { plantilla: Plantilla; activo: boolean } | null
  /** guion del revisor externo: texto por llamada */
  revisorTexto: (n: number) => ResultadoRevisor
  imagenFalla: (n: number) => boolean
  /** sprint 1 · mejora 3 · si devuelve un motivo, la imagen n se genera SIN la foto pedida (como cuando la ruta no puede usarla) */
  referenciaNoUsada: (n: number) => string | null
  /** el brazo que dibuja láminas falla en la llamada n */
  renderFalla: (n: number) => boolean
}

export function crearMemoria(o: { parte?: string; config?: Partial<ConfigDeOficina>; fuentes?: Partial<FuentesCompletas>; tope?: number; plantilla?: Plantilla; plan?: string | null } = {}): Memoria {
  const m: Memoria = {
    encargos: new Map(), turnos: new Map(), artefactos: [], gastos: [], usos: [],
    llamadas: { imagen: 0, imagenReal: 0, revisor: 0, revisorReal: 0, salida: 0, bandeja: [], salidas: [], avisos: [], archivos: [], contenidos: {}, guardadoDeArchivos: 0, render: 0, renderReal: 0, renderPedidos: [], revisorImagenes: [], revisorPedidos: [], revisorArgs: [], planes: [], imagenFotos: [], imagenOtras: [], imagenCalidades: [] },
    config: { estado: 'encendida', familias_activas: o.plantilla ? [o.plantilla.familia] : ['post_img'], clientes_ensayo: [], ...(o.config ?? {}) },
    plantilla: { plantilla: JSON.parse(JSON.stringify(o.plantilla ?? POST_IMG)), activo: true },
    // por omisión el revisor externo no opina nada (texto vacío): no hay opinión que el autor deba decidir
    revisorTexto: () => ({ ok: true, texto: '', costo_usd: 0.1, modelo: 'revisor-simulado' }),
    imagenFalla: () => false,
    referenciaNoUsada: () => null,
    renderFalla: () => false,
    P: undefined as unknown as Puertos,
  }
  const almacen: Almacen = {
    leerConfig: async () => m.config,
    // fila #19 · la memoria sigue devolviendo SU plantilla para cualquier familia (como siempre), pero con la CLASE verdadera de esa familia si es una de las del código:
    // así la clase de otra familia no sale igual a la propia (lo que tapaba la red de «¿este brief es de esta sala?»)
    leerPlantilla: async (familia) => (!m.plantilla || m.plantilla.plantilla.familia === familia || !(familia in CLASE_DEL_CODIGO) ? m.plantilla : { ...m.plantilla, plantilla: { ...m.plantilla.plantilla, clase: CLASE_DEL_CODIGO[familia] } }),
    leerFormato: async (red, formato) => FORMATOS.find((x) => x.red === red && x.formato === formato) ?? null,
    crearEncargo: async (n) => {
      const previos = [...m.encargos.values()].filter((x) => x.parte_id === n.parte_id && x.brief_id === n.brief_id && x.tipo_de_grupo === n.tipo_de_grupo).sort((a, b) => b.version_encargo - a.version_encargo)
      let version = 1
      let salaRef = n.sala_ref
      if (n.re_revision) {
        version = (previos[0]?.version_encargo ?? 0) + 1
        salaRef = { ...(n.sala_ref ?? {}), re_revision: n.re_revision }
      } else if (n.rearmado) {
        version = (previos[0]?.version_encargo ?? 0) + 1
        salaRef = { ...(n.sala_ref ?? {}), rearmado: n.rearmado }
      } else if (previos[0]) {
        const d = decidirReapertura(rastroDe(previos[0]), previos.filter((x) => x.dry_run !== true).map(rastroDe), n.reabrir_causa)
        if (d.accion === 'devolver') return { ok: true, encargo: previos[0], nuevo: false }
        version = d.version
        if (d.por_causa) salaRef = { ...(n.sala_ref ?? {}), reapertura: { causa_corregida: d.por_causa, desde_version: previos[0].version_encargo } }
      }
      const id = `00000000-0000-4000-8000-${String(m.encargos.size + 1).padStart(12, '0')}`
      // 19-nov · varias campañas: como el almacén real (sin la lectura de la fila: la memoria no tiene calendario)
      const campana = n.campana_id ?? previos[0]?.campana_id ?? null
      const e: Encargo = { id, client_id: n.client_id, ...(campana ? { campana_id: campana } : {}), parte_id: n.parte_id, brief_id: n.brief_id, tipo_de_grupo: n.tipo_de_grupo, familia: n.familia, version_encargo: version, estado: 'abierto', estado_del_motor: n.estado_del_motor, con_desacuerdo: false, imagen_generada: false, tope_usd: o.tope ?? n.tope_usd, gasto_usd: 0, dry_run: n.dry_run, prueba: n.prueba, sala_ref: salaRef, salida_output_id: null, hitl_queue_id: null }
      m.encargos.set(id, e)
      return { ok: true, encargo: e, nuevo: true }
    },
    leerEncargo: async (id) => { const e = m.encargos.get(id); return e ? JSON.parse(JSON.stringify(e)) : null },
    // 11-nov · regla (b) · las versiones reales del mismo brief y grupo (como el almacén real)
    hermanosDe: async (enc) => [...m.encargos.values()].filter((x) => x.parte_id === enc.parte_id && x.brief_id === enc.brief_id && x.tipo_de_grupo === enc.tipo_de_grupo && x.dry_run !== true).map(rastroDe),
    turnoAbierto: async (id) => [...(m.turnos.get(id)?.values() ?? [])].find((t) => t.estado === 'corriendo') ?? null,
    acusarTurno: async (id, n, ejecucion) => {
      const t = m.turnos.get(id)?.get(n)
      if (!t || t.estado !== 'corriendo') return 'no_abierto'
      if (t.workflow_execution_id) return 'ya_tomado'
      t.workflow_execution_id = ejecucion
      return 'tomado'
    },
    guardar: async (c) => {
      const e = m.encargos.get(c.encargo_id)!
      e.estado_del_motor = JSON.parse(JSON.stringify(c.estado_del_motor)); e.gasto_usd = c.gasto_usd
      if (c.estado) e.estado = c.estado
      if (c.con_desacuerdo !== undefined) e.con_desacuerdo = c.con_desacuerdo
      if (c.imagen_generada !== undefined) e.imagen_generada = c.imagen_generada
      if (c.salida_output_id !== undefined) e.salida_output_id = c.salida_output_id
      if (c.hitl_queue_id !== undefined) e.hitl_queue_id = c.hitl_queue_id
      if (c.turno) { const t = m.turnos.get(c.encargo_id) ?? new Map(); t.set(c.turno.n, { ...(t.get(c.turno.n) ?? {}), ...c.turno }); m.turnos.set(c.encargo_id, t) }
      if (c.artefacto) m.artefactos.push({ encargo_id: c.encargo_id, tipo: c.artefacto.tipo, version: c.artefacto.version, sha256: c.artefacto.sha256 })
      for (const g of c.gastos ?? []) { if (g.ref_tabla && g.ref_id && m.gastos.some((x) => x.ref_tabla === g.ref_tabla && x.ref_id === g.ref_id)) continue; m.gastos.push(g) }
      for (const u of c.usos_de_fotos ?? []) m.usos.push(u)
    },
    anotarGastoDeCopia: async ({ encargo_id, gasto }) => {
      if (gasto.ref_tabla && gasto.ref_id && m.gastos.some((x) => x.ref_tabla === gasto.ref_tabla && x.ref_id === gasto.ref_id)) return 'ya_estaba'
      m.gastos.push(gasto)
      const e = m.encargos.get(encargo_id)!
      const total = +(e.estado_del_motor.gasto_usd + gasto.cost_usd).toFixed(6)
      e.estado_del_motor = { ...e.estado_del_motor, gasto_usd: total }; e.gasto_usd = total
      return 'anotado'
    },
  }
  m.P = {
    almacen, ahora: () => new Date('2026-10-10T12:00:00Z'),
    fuentes: async () => ({ ...FUENTES, ...(o.fuentes ?? {}) }),
    parte: async () => ({ texto: o.parte ?? PARTE_REAL }),
    plan: async (id) => { m.llamadas.planes.push(id); return o.plan === undefined ? 'PLAN DE TRABAJO DE PRUEBA: serie de posts de producto antes de la pauta.' : o.plan },
    imagen: async (p) => {
      m.llamadas.imagen++
      if (!p.dry_run) m.llamadas.imagenReal++
      m.llamadas.imagenFotos.push(p.foto?.id ?? null)
      m.llamadas.imagenOtras.push((p.otras_fotos ?? []).map((x) => x.id))
      m.llamadas.imagenCalidades.push({ size: p.size, quality: p.quality, prompt: p.prompt })
      if (m.imagenFalla(m.llamadas.imagen)) return { ok: false, error: 'proveedor caído' }
      const sinFoto = p.foto ? m.referenciaNoUsada(m.llamadas.imagen) : null
      const referencia = p.foto ? (sinFoto ? { referencia: { usada: false, motivo: sinFoto } } : { referencia: { usada: true, ...(p.otras_fotos?.length ? { otras_usadas: p.otras_fotos.map((x) => x.url) } : {}) } }) : {}
      return p.dry_run ? { ok: true, url: `https://dry.test/${m.llamadas.imagen}.png`, generation_id: `dry-${m.llamadas.imagen}`, costo_usd: 0, ...referencia } : { ok: true, url: `https://img.test/${m.llamadas.imagen}.png`, generation_id: `g-${m.llamadas.imagen}`, costo_usd: 0.014, ...referencia }
    },
    revisor: async (p) => { m.llamadas.revisor++; if (!p.dry_run) m.llamadas.revisorReal++; m.llamadas.revisorImagenes.push(p.imagenes_urls); m.llamadas.revisorPedidos.push(p.texto); m.llamadas.revisorArgs.push({ client_id: p.client_id, ref_id: p.ref_id, n: p.n }); return m.revisorTexto(m.llamadas.revisor) },
    renderLaminas: async (p) => {
      m.llamadas.render++; if (!p.dry_run) m.llamadas.renderReal++; m.llamadas.renderPedidos.push(p)
      if (m.renderFalla(m.llamadas.render)) return { ok: false, error: 'el brazo no respondió' }
      const med = p.plataforma === 'instagram-feed' ? [1080, 1350] : [1080, 1920]
      return { ok: true, urls: p.slides.map((_, i) => `https://${p.dry_run ? 'dry' : 'lam'}.test/${p.encargo_id}/${i + 1}-${med[0]}x${med[1]}.png`), ancho: med[0], alto: med[1], fonts_usadas: [p.marca.fonts.family], fonts_faltantes: [], timings_ms: [] }
    },
    descargar: async (url) => { const q = /-(\d{2,5})x(\d{2,5})\.png$/.exec(url); return q ? png(Number(q[1]), Number(q[2])) : png(1024, 1024) },
    guardarArchivos: async (ruta, archivos) => { m.llamadas.guardadoDeArchivos++; m.llamadas.archivos.push(...archivos.map((a) => a.nombre)); for (const a of archivos) if (/\.(md|txt|json)$/.test(a.nombre)) m.llamadas.contenidos[a.nombre] = a.bytes.toString('utf8'); return { ok: true, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://bucket.test/${ruta}/${a.nombre}`])) } },
    salida: async (p) => { m.llamadas.salida++; m.llamadas.salidas.push(p as never); return { ok: true, output_id: '99999999-9999-4999-8999-999999999999' } },
    bandeja: async (p) => { m.llamadas.bandeja.push(p as never); return { ok: true, id: '88888888-8888-4888-8888-888888888888' } },
    avisar: async (p) => { m.llamadas.avisos.push({ canal: p.canal, texto: p.texto }) },
  }
  return m
}

export type Guion = Record<string, (n: number, tarea: string) => { texto?: string; error?: string; costo_usd?: number }>

/** recorre el encargo: cada vez que el orquestador espera a un empleado, responde el guion; devuelve la última respuesta y el rastro de pasos */
export async function correr(M: Memoria, encargoId: string, guion: Guion, max = 60): Promise<{ ultima: Respuesta; pasos: string[]; tareas: Record<string, string[]>; pedidos: Record<string, Array<Record<string, unknown>>> }> {
  let ultima = await avanzar(M.P, encargoId)
  const pasos: string[] = []
  const tareas: Record<string, string[]> = {}
  const pedidos: Record<string, Array<Record<string, unknown>>> = {}
  const veces: Record<string, number> = {}
  for (let i = 0; i < max && ultima.cuerpo.accion === 'esperar'; i++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string; pedido?: { task?: string } & Record<string, unknown> }
    ;(pedidos[t.paso] ??= []).push((t.pedido ?? {}) as Record<string, unknown>)
    pasos.push(t.paso)
    veces[t.paso] = (veces[t.paso] ?? 0) + 1
    const tarea = t.pedido?.task ?? ''
    ;(tareas[t.paso] ??= []).push(tarea)
    const g = guion[t.paso]
    if (!g) throw new Error(`el guion no tiene respuesta para «${t.paso}»`)
    const r = g(veces[t.paso], tarea)
    ultima = await recibirResultado(M.P, encargoId, t.n, { ...r, workflow_execution_id: `ex-${t.n}`, costo_usd: r.costo_usd ?? 0.07 })
  }
  return { ultima, pasos, tareas, pedidos }
}

// ── respuestas de modelo simuladas (JSON)
const j = (x: unknown) => JSON.stringify(x)
export const REGLAS_CEVICHE = {
  obligatorio: [
    { id: 'o1', texto: 'el plato completo, no recortado', claves: ['plato completo', 'plato entero'], cita: 'El plato aparece completo, no recortado.' },
    { id: 'o2', texto: 'el plato de ceviche ocupa el centro', claves: ['ceviche'], cita: 'El plato de ceviche ocupa el centro del encuadre.' },
  ],
  prohibido: [
    { id: 'p1', texto: 'personas', claves: ['personas'], cita: 'No aparecen personas' },
    { id: 'p2', texto: 'logo sobre el plato', claves: ['logo'], cita: 'no aparece el logo superpuesto sobre el plato' },
    { id: 'p3', texto: 'texto quemado', claves: ['texto'], cita: 'no aparece texto quemado en la imagen' },
  ],
}
export const direccionGenerada = (reglas = REGLAS_CEVICHE) => j({ resumen: 'Luz natural lateral, madera clara, plato completo al centro', estilo: 'fotografía de comida directa', decision: { modo: 'generada', motivo: 'ninguna foto real sirve para este brief' }, reglas_de_imagen: reglas })
export const direccionReal = (foto_id: string) => j({ resumen: 'Foto real del producto, luz natural', estilo: 'sin retoque', decision: { modo: 'real', foto_id, motivo: 'la foto muestra el producto sin marcas ajenas' }, reglas_de_imagen: { obligatorio: [], prohibido: [] } })
export const BUENOS_PROMPTS = j({ prompts: [
  { prompt: 'Un plato de ceviche con el plato completo visible, luz natural lateral, mesa de madera clara. Sin personas, sin texto, sin logos.', idea_en_una_linea: 'Cenital con luz de ventana' },
  { prompt: 'Ceviche en un bowl, plato entero a nivel de mesa, fondo de cocina real desenfocado. Sin personas, sin texto, sin logo.', idea_en_una_linea: 'Nivel de mesa' },
  { prompt: 'Un ceviche en un bowl, plato completo. --ar 4:5', idea_en_una_linea: 'Trae parámetros del generador' },
], tamaño: 'Feed de Instagram' })
export const observacion = (indices: number[], opts: { falta?: string; ajeno?: string } = {}) => j({
  imagenes: indices.map((indice) => ({
    indice, reglas: [
      { id: 'o1', presente: opts.falta === 'o1' ? false : true, evidencia: 'visible' }, { id: 'o2', presente: true, evidencia: 'centro' },
      { id: 'p1', presente: false, evidencia: 'no hay' }, { id: 'p2', presente: false, evidencia: 'no hay' }, { id: 'p3', presente: false, evidencia: 'no hay' },
    ],
    texto_en_imagen: opts.ajeno ? [opts.ajeno] : [], marcas: [], personas: 0, producto: 'ceviche',
  })),
  preferencia: indices,
})
export const PIEZA_OK = j({ pie_de_foto: 'Ceviche de Olón a $7.00. Pídelo por WhatsApp al 0997744288.', hashtags: ['#ceviche', '#olon'], llamado: 'Pídelo por WhatsApp', nota_para_quien_publica: 'Publicar en el grid.' })
export const FICHAS_VACIAS = j({ fichas: [] })
