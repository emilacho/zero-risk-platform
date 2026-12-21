/**
 * M16 paso 2 · EL ENSAYO 3D GRIS DE UN PLANO (CC3 · DALE de Emilio 01-dic 07:50Z · GO Lenovo).
 * Antes de pedir el clip caro, el plano se ensaya en gris: figuras de colores planos, el decorado en cajas y la cámara moviéndose.
 * El video gris viaja después como VIDEO DE REFERENCIA del clip (solo cámara, tiempos, encuadre y puesta: `video-de-referencia.ts`).
 *
 * Reparto del trabajo:
 *  · el agente (la mesa, con el director) DESCRIBE la escena con datos: qué figuras hay, de dónde a dónde caminan, qué objetos, y la cámara;
 *  · este módulo VERIFICA esos datos (rangos, topes, que no falte nada) y arma la composición WebGL que dibuja `render-html`
 *    (three.js y GSAP los trae el servicio: `librerias: ['three', 'gsap']`). El agente nunca escribe código.
 * Puro: sin red, sin base, sin navegador. US$ 0.
 * Solo para el servidor: NUNCA importarlo desde una pantalla del tablero (usa `new Function`, que la CSP del panel no deja correr).
 *
 * Ejes (los mismos que el ensayo de Blender del paso 1, en metros): x a la DERECHA, y hacia el FONDO (lejos de la cámara), z hacia ARRIBA.
 * El piso está en z = 0; la pared del fondo, si la hay, en y = `pared_y`.
 */

export const COLORES_DE_FIGURA = {
  azul: 0x1a4de6,
  amarillo: 0xf2cc1a,
  rojo: 0xd93a2b,
  verde: 0x2fa84f,
  naranja: 0xf28a1a,
  morado: 0x7a3fd1,
  blanco: 0xe8e8e8,
} as const
export type ColorDeFigura = keyof typeof COLORES_DE_FIGURA
export type FormaDeObjeto = 'caja' | 'cilindro' | 'esfera'

export interface PuntoDelPiso { x: number; y: number }
export interface Punto3D { x: number; y: number; z: number }

export interface FiguraDelEnsayo {
  /** a quién representa («el mesero», «la clienta») · lo usa el pedido del clip para decir qué figura es quién */
  es: string
  color: ColorDeFigura
  /** altura de la figura en metros (por omisión ALTO_DE_FIGURA_M) */
  alto_m?: number
  desde: PuntoDelPiso
  /** a dónde llega al terminar el plano · sin esto, no se mueve */
  hasta?: PuntoDelPiso
  /** cuánto gira sobre sí misma durante el plano, en grados (positivo = de frente → hacia la derecha de la imagen) · sin giro, mira hacia la cámara (hacia -y): la «nariz» de la cabeza marca a dónde mira */
  giro_grados?: number
  /** hacia dónde mira al empezar, en grados desde la cámara (0 = de frente a la cámara, 90 = hacia la derecha de la imagen, 180 = de espaldas, -90 = hacia la izquierda) */
  mira_grados?: number
}

export interface ObjetoDelEnsayo {
  /** qué es («la mesa», «el mostrador») */
  es: string
  forma: FormaDeObjeto
  /** el centro de su base, en el piso */
  en: PuntoDelPiso
  ancho_m: number
  fondo_m: number
  alto_m: number
}

export interface CamaraDelEnsayo {
  desde: Punto3D
  /** dónde termina la cámara · sin esto, queda fija */
  hasta?: Punto3D
  /** a qué punto mira al empezar */
  mira: Punto3D
  /** a qué punto mira al terminar · sin esto, al mismo */
  mira_hasta?: Punto3D
  /** lente en milímetros, sensor de 36 mm sobre el lado más largo, como Blender (por omisión LENTE_POR_OMISION_MM) */
  lente_mm?: number
}

export interface EscenaDelPlano {
  /** el número del plano de la hoja que ensaya */
  plano: number
  figuras: FiguraDelEnsayo[]
  objetos?: ObjetoDelEnsayo[]
  /** la pared del fondo, a esta profundidad · sin esto, no hay pared */
  pared_y?: number
  camara: CamaraDelEnsayo
  /** 21-dic · M1 (4) · decisión de Emilio 21:21Z «no copies este tramo»: los tramos del ensayo que el clip no copia, con lo que pasa en ellos (en inglés, como el pedido) */
  no_copiar?: Array<{ desde_s: number; hasta_s: number; que: string }>
}

/** 21-dic · M1 (4) · el color de cada figura en inglés, como lo nombra el pedido del clip («the blue figure is …») */
export const COLOR_EN_INGLES: Readonly<Record<ColorDeFigura, string>> = { azul: 'blue', amarillo: 'yellow', rojo: 'red', verde: 'green', naranja: 'orange', morado: 'purple', blanco: 'white' }

export const FIGURAS_MAX = 6
export const OBJETOS_MAX = 12
/** nada del ensayo va más allá de esto desde el centro (en metros): una escena de reel, no un estadio */
export const ALCANCE_M = 30
export const ALTO_DE_FIGURA_M = 1.7
export const LENTE_POR_OMISION_MM = 35
export const LENTE_MIN_MM = 12
export const LENTE_MAX_MM = 200
export const MEDIDA_MIN_M = 0.05
export const MEDIDA_MAX_M = 20
export const ALTO_DE_FIGURA_MIN_M = 0.3
export const ALTO_DE_FIGURA_MAX_M = 3
export const NOMBRE_MAX = 60
/** la cámara no puede mirar un punto pegado a ella (no hay hacia dónde mirar) */
const DISTANCIA_MIN_DE_MIRADA_M = 0.1

const esNumero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const tieneColor = (c: unknown): c is ColorDeFigura => typeof c === 'string' && Object.prototype.hasOwnProperty.call(COLORES_DE_FIGURA, c)
const FORMAS: readonly FormaDeObjeto[] = ['caja', 'cilindro', 'esfera']

function revisarPunto(p: unknown, donde: string, con3d: boolean, errores: string[]): void {
  const o = (p ?? {}) as Record<string, unknown>
  const ejes = con3d ? (['x', 'y', 'z'] as const) : (['x', 'y'] as const)
  if (typeof p !== 'object' || p === null || Array.isArray(p)) { errores.push(`${donde}: falta el punto (${ejes.join(', ')} en metros)`); return }
  for (const e of ejes) {
    const v = o[e]
    if (!esNumero(v)) errores.push(`${donde}: «${e}» debe ser un número en metros`)
    else if (Math.abs(v) > ALCANCE_M) errores.push(`${donde}: «${e}» = ${v} m pasa de ${ALCANCE_M} m`)
  }
  if (con3d && esNumero(o.z) && o.z < 0) errores.push(`${donde}: «z» = ${o.z} m queda bajo el piso`)
}

function revisarNombre(x: unknown, donde: string, errores: string[]): void {
  if (typeof x !== 'string' || !x.trim()) errores.push(`${donde}: falta qué es`)
  else if (x.trim().length > NOMBRE_MAX) errores.push(`${donde}: «es» pasa de ${NOMBRE_MAX} letras`)
}

const distancia = (a: Punto3D, b: Punto3D) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/**
 * verifica la escena que escribió el agente para un plano · `planosDeLaHoja` = los números de plano que existen.
 * No corrige ni adivina: lo que está mal se nombra y la escena no se usa (el plano va sin ensayo, como siempre).
 */
export function revisarEscena(e: unknown, planosDeLaHoja: number[]): { ok: true; escena: EscenaDelPlano } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (typeof e !== 'object' || e === null || Array.isArray(e)) return { ok: false, errores: ['la escena es un objeto { plano, figuras, objetos, pared_y, camara }'] }
  const o = e as Record<string, unknown>
  if (!Number.isInteger(o.plano) || !planosDeLaHoja.includes(o.plano as number)) errores.push(`el plano ${String(o.plano)} no está en la hoja`)

  if (!Array.isArray(o.figuras)) errores.push('«figuras» es una lista (puede ir vacía)')
  else {
    if (o.figuras.length > FIGURAS_MAX) errores.push(`más de ${FIGURAS_MAX} figuras`)
    for (const [i, f] of (o.figuras as unknown[]).entries()) {
      const d = `figura ${i + 1}`
      const x = (f ?? {}) as Record<string, unknown>
      revisarNombre(x.es, d, errores)
      if (!tieneColor(x.color)) errores.push(`${d}: el color es uno de ${Object.keys(COLORES_DE_FIGURA).join(', ')}`)
      if (x.alto_m !== undefined && !(esNumero(x.alto_m) && x.alto_m >= ALTO_DE_FIGURA_MIN_M && x.alto_m <= ALTO_DE_FIGURA_MAX_M)) errores.push(`${d}: la altura va de ${ALTO_DE_FIGURA_MIN_M} a ${ALTO_DE_FIGURA_MAX_M} m`)
      revisarPunto(x.desde, `${d} (desde)`, false, errores)
      if (x.hasta !== undefined) revisarPunto(x.hasta, `${d} (hasta)`, false, errores)
      if (x.giro_grados !== undefined && !(esNumero(x.giro_grados) && Math.abs(x.giro_grados) <= 720)) errores.push(`${d}: el giro va de -720 a 720 grados`)
      if (x.mira_grados !== undefined && !(esNumero(x.mira_grados) && Math.abs(x.mira_grados) <= 360)) errores.push(`${d}: hacia dónde mira va de -360 a 360 grados`)
    }
    const colores = (o.figuras as Array<Record<string, unknown>>).map((f) => f?.color).filter(tieneColor)
    if (new Set(colores).size !== colores.length) errores.push('dos figuras con el mismo color: el pedido del clip no sabría cuál es cuál')
  }

  if (o.objetos !== undefined) {
    if (!Array.isArray(o.objetos)) errores.push('«objetos» es una lista')
    else {
      if (o.objetos.length > OBJETOS_MAX) errores.push(`más de ${OBJETOS_MAX} objetos`)
      for (const [i, b] of (o.objetos as unknown[]).entries()) {
        const d = `objeto ${i + 1}`
        const x = (b ?? {}) as Record<string, unknown>
        revisarNombre(x.es, d, errores)
        if (!FORMAS.includes(x.forma as FormaDeObjeto)) errores.push(`${d}: la forma es ${FORMAS.join(', ')}`)
        revisarPunto(x.en, `${d} (en)`, false, errores)
        for (const m of ['ancho_m', 'fondo_m', 'alto_m'] as const) {
          if (!(esNumero(x[m]) && x[m] >= MEDIDA_MIN_M && x[m] <= MEDIDA_MAX_M)) errores.push(`${d}: «${m}» va de ${MEDIDA_MIN_M} a ${MEDIDA_MAX_M} m`)
        }
      }
    }
  }

  if (o.pared_y !== undefined && !(esNumero(o.pared_y) && o.pared_y > 0 && o.pared_y <= ALCANCE_M)) errores.push(`la pared va al fondo, entre 0 y ${ALCANCE_M} m`)

  const c = (o.camara ?? null) as Record<string, unknown> | null
  if (typeof c !== 'object' || c === null || Array.isArray(c)) errores.push('falta la cámara { desde, hasta, mira, mira_hasta, lente_mm }')
  else {
    revisarPunto(c.desde, 'cámara (desde)', true, errores)
    if (c.hasta !== undefined) revisarPunto(c.hasta, 'cámara (hasta)', true, errores)
    revisarPunto(c.mira, 'cámara (mira)', true, errores)
    if (c.mira_hasta !== undefined) revisarPunto(c.mira_hasta, 'cámara (mira_hasta)', true, errores)
    if (c.lente_mm !== undefined && !(esNumero(c.lente_mm) && c.lente_mm >= LENTE_MIN_MM && c.lente_mm <= LENTE_MAX_MM)) errores.push(`cámara: el lente va de ${LENTE_MIN_MM} a ${LENTE_MAX_MM} mm`)
    if (!errores.some((x) => x.startsWith('cámara'))) {
      const p = c as unknown as CamaraDelEnsayo
      if (distancia(p.desde, p.mira) < DISTANCIA_MIN_DE_MIRADA_M) errores.push('cámara: al empezar mira un punto pegado a ella')
      if (distancia(p.hasta ?? p.desde, p.mira_hasta ?? p.mira) < DISTANCIA_MIN_DE_MIRADA_M) errores.push('cámara: al terminar mira un punto pegado a ella')
    }
  }
  if (o.no_copiar !== undefined) {
    if (!Array.isArray(o.no_copiar)) errores.push('«no_copiar» es una lista de tramos { desde_s, hasta_s, que }')
    else
      for (const [i, t] of (o.no_copiar as unknown[]).entries()) {
        const x = (t ?? {}) as Record<string, unknown>
        if (!(esNumero(x.desde_s) && esNumero(x.hasta_s) && x.desde_s >= 0 && x.hasta_s > x.desde_s)) errores.push(`tramo que no se copia ${i + 1}: va de un segundo a otro mayor`)
        if (typeof x.que !== 'string' || !x.que.trim()) errores.push(`tramo que no se copia ${i + 1}: falta qué pasa en él`)
      }
  }
  return errores.length ? { ok: false, errores } : { ok: true, escena: o as unknown as EscenaDelPlano }
}

/** el lente (mm, sensor de 36 mm sobre el lado más largo, como Blender) → el ángulo VERTICAL que pide three, en grados */
export function anguloVertical(lenteMm: number, ancho: number, alto: number): number {
  const ang = 2 * Math.atan(36 / (2 * lenteMm))
  const v = alto >= ancho ? ang : 2 * Math.atan(Math.tan(ang / 2) * (alto / ancho))
  return (v * 180) / Math.PI
}

export interface ComposicionDelEnsayo {
  html: string
  segundos: number
  /** lo que el pedido a `render-html` debe llevar en `librerias` */
  librerias: Array<'three' | 'gsap'>
}

/** los datos que la composición lleva adentro (lo que dibuja el navegador) */
export interface DatosDelEnsayo {
  segundos: number
  ancho: number
  alto: number
  fov: number
  pared_y: number | null
  figuras: Array<{ color: number; alto: number; desde: PuntoDelPiso; hasta: PuntoDelPiso; giro: number; mira: number }>
  objetos: Array<{ forma: FormaDeObjeto; en: PuntoDelPiso; ancho: number; fondo: number; alto: number }>
  camara: { desde: Punto3D; hasta: Punto3D; mira: Punto3D; mira_hasta: Punto3D }
}

export interface InstanteDelEnsayo {
  figuras: Array<{ en: PuntoDelPiso; grados: number }>
  camara: Punto3D
  mira: Punto3D
}

/**
 * dónde está cada cosa en el segundo `s` del plano: lo que se mueve va con curva suave (arranca y frena despacio, como Blender por omisión).
 * Se escribe UNA vez, como texto de JavaScript simple: el navegador corre este mismo texto dentro de la composición y la plataforma
 * lo convierte en función para probarlo. Así lo que se prueba es exactamente lo que dibuja (no depende de cómo se compile este archivo).
 */
export const FUENTE_DEL_INSTANTE = `function (d, s) {
  var u = Math.min(1, Math.max(0, s / d.segundos));
  var t = u * u * (3 - 2 * u);
  var c = d.camara;
  return {
    figuras: d.figuras.map(function (f) { return { en: { x: f.desde.x + (f.hasta.x - f.desde.x) * t, y: f.desde.y + (f.hasta.y - f.desde.y) * t }, grados: f.mira + f.giro * t }; }),
    camara: { x: c.desde.x + (c.hasta.x - c.desde.x) * t, y: c.desde.y + (c.hasta.y - c.desde.y) * t, z: c.desde.z + (c.hasta.z - c.desde.z) * t },
    mira: { x: c.mira.x + (c.mira_hasta.x - c.mira.x) * t, y: c.mira.y + (c.mira_hasta.y - c.mira.y) * t, z: c.mira.z + (c.mira_hasta.z - c.mira.z) * t }
  };
}`
export const estadoDelInstante = new Function(`return (${FUENTE_DEL_INSTANTE})`)() as (d: DatosDelEnsayo, s: number) => InstanteDelEnsayo

/** JSON seguro dentro de <script>: ningún «<» (no puede cerrar la etiqueta ni abrir un comentario) */
export const jsonEnScript = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c')

/**
 * la composición de UN plano (ya revisado con `revisarEscena`) para `render-html`: un lienzo WebGL, una línea de tiempo GSAP en pausa
 * que el motor mueve cuadro por cuadro, y la escena entera como datos. Lo que se mueve lo hace con curva suave (la de Blender por omisión).
 */
const piso = (p: PuntoDelPiso): PuntoDelPiso => ({ x: p.x, y: p.y })
const espacio = (p: Punto3D): Punto3D => ({ x: p.x, y: p.y, z: p.z })

export function composicionDelEnsayo(escena: EscenaDelPlano, segundos: number, ancho: number, alto: number): ComposicionDelEnsayo {
  const datos: DatosDelEnsayo = {
    segundos,
    ancho,
    alto,
    fov: anguloVertical(escena.camara.lente_mm ?? LENTE_POR_OMISION_MM, ancho, alto),
    pared_y: escena.pared_y ?? null,
    // solo los ejes de cada punto: una llave de más que escribió el agente no entra al documento (CC5 sobre #1327)
    figuras: escena.figuras.map((f) => ({ color: COLORES_DE_FIGURA[f.color], alto: f.alto_m ?? ALTO_DE_FIGURA_M, desde: piso(f.desde), hasta: piso(f.hasta ?? f.desde), giro: f.giro_grados ?? 0, mira: f.mira_grados ?? 0 })),
    objetos: (escena.objetos ?? []).map((b) => ({ forma: b.forma, en: piso(b.en), ancho: b.ancho_m, fondo: b.fondo_m, alto: b.alto_m })),
    camara: { desde: espacio(escena.camara.desde), hasta: espacio(escena.camara.hasta ?? escena.camara.desde), mira: espacio(escena.camara.mira), mira_hasta: espacio(escena.camara.mira_hasta ?? escena.camara.mira) },
  }
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>html,body{margin:0;background:#000}#root{position:relative;width:${ancho}px;height:${alto}px;overflow:hidden}canvas{display:block}</style>
</head>
<body>
<div id="root" data-composition-id="root" data-width="${ancho}" data-height="${alto}" data-start="0" data-duration="${segundos}">
<canvas id="lienzo" width="${ancho}" height="${alto}"></canvas>
</div>
<script src="gsap.min.js"></script>
<script src="three.min.js"></script>
<script>
const D = ${jsonEnScript(datos)}
const b = (p, z) => new THREE.Vector3(p.x, z === undefined ? p.z : z, -p.y)
const render = new THREE.WebGLRenderer({ canvas: document.getElementById('lienzo'), antialias: true, preserveDrawingBuffer: true })
render.setSize(D.ancho, D.alto, false)
render.setPixelRatio(1)
const escena = new THREE.Scene()
escena.background = new THREE.Color(0x2a2a2a)
const GRIS = new THREE.MeshLambertMaterial({ color: 0x8c8c8c })
const piso = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), GRIS); piso.rotation.x = -Math.PI / 2; escena.add(piso)
if (D.pared_y !== null) { const pared = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), GRIS); pared.position.set(0, 20, -D.pared_y); escena.add(pared) }
for (const o of D.objetos) {
  const g = o.forma === 'caja' ? new THREE.BoxGeometry(o.ancho, o.alto, o.fondo) : o.forma === 'cilindro' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 32) : new THREE.SphereGeometry(0.5, 32, 16)
  const m = new THREE.Mesh(g, GRIS)
  if (o.forma !== 'caja') m.scale.set(o.ancho, o.alto, o.fondo)
  m.position.copy(b(o.en, o.alto / 2)); escena.add(m)
}
const figuras = D.figuras.map((f) => {
  const mat = new THREE.MeshLambertMaterial({ color: f.color })
  const g = new THREE.Group()
  const cabeza = f.alto * 0.13, cuerpo = f.alto - 2 * cabeza
  const c = new THREE.Mesh(new THREE.CylinderGeometry(f.alto * 0.15, f.alto * 0.15, cuerpo, 24), mat); c.position.y = cuerpo / 2; g.add(c)
  const n = new THREE.Mesh(new THREE.SphereGeometry(cabeza, 24, 16), mat); n.position.y = cuerpo + cabeza; g.add(n)
  const nariz = new THREE.Mesh(new THREE.BoxGeometry(cabeza * 0.5, cabeza * 0.5, cabeza * 0.9), mat); nariz.position.set(0, cuerpo + cabeza, cabeza); g.add(nariz)
  escena.add(g); return { f, g }
})
escena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.2))
const sol = new THREE.DirectionalLight(0xffffff, 1.6); sol.position.set(3, 6, 3); escena.add(sol)
const cam = new THREE.PerspectiveCamera(D.fov, D.ancho / D.alto, 0.05, 200)
const estadoDelInstante = (${FUENTE_DEL_INSTANTE})
const estado = { t: 0 }
function dibujar() {
  const e = estadoDelInstante(D, estado.t)
  figuras.forEach(({ g }, i) => { g.position.copy(b(e.figuras[i].en, 0)); g.rotation.y = (e.figuras[i].grados * Math.PI) / 180 })
  cam.position.copy(b(e.camara))
  cam.lookAt(b(e.mira))
  render.render(escena, cam)
}
const tl = gsap.timeline({ paused: true })
tl.to(estado, { t: D.segundos, duration: D.segundos, ease: 'none', onUpdate: dibujar }, 0)
dibujar()
window.__timelines = window.__timelines || {}
window.__timelines['root'] = tl
</script>
</body>
</html>
`
  return { html, segundos, librerias: ['three', 'gsap'] }
}
