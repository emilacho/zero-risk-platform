/**
 * EL FONDO ILUSTRADO · «súmale todo» parte 3 (CC4 · DALE de Emilio 1-dic 08:07Z · opción A de LENOVO 16:51Z: SOLO EL MOTOR · US$ 0).
 *
 * Un fondo pintado con los colores de la marca, para una pieza SIN video (clientes sin material): formas simples que se mueven despacio
 * (un círculo que flota, dos olas que se mecen, formas chicas que suben) y el texto del plano encima. Sin escena, sin personajes, sin marcas ajenas.
 * Boceto que vio LENOVO: `raw/evidencia/2026-12-01-boceto-fondo-ilustrado/boceto-fondo-ilustrado.png`.
 *  · Dos estilos (los del boceto): `plano_con_grano` (formas planas + grano de imprenta) y `papel_recortado` (borde cortado a tijera + sombra de papel).
 *  · Se pinta en la misma página, en un `<canvas>`, cada vez que el render pide un cuadro (`seek(t)` de la línea de animación): determinista,
 *    sin azar ni reloj ni red (la semilla decide todo).
 *  · Solo entra si el pedido NO trae video y trae un fondo válido. Con video, el fondo se ignora y la pieza sale como siempre.
 *  · NADA de la oficina lo pide todavía: cuándo una pieza va ilustrada lo decide la mesa con lo que le entrega el portero, y eso espera la firma
 *    de Emilio (backlog del Sprint 4). Agnóstico: no sabe de rubros ni de clientes.
 *
 * Pinceles: cuatro piezas de huashu-art-motion `9febcec` (MIT · Copyright (c) 2026 alchaincyf), reescritas en ES5 y recortadas a lo que se usa:
 * el azar con semilla (mulberry32), el contorno a camino, el corte de tijera (`cut`) y el grano de imprenta (`grain`). Su aviso va en el script.
 */
import { color } from './anuncio-html'

export const ESTILOS_ILUSTRADOS = ['plano_con_grano', 'papel_recortado'] as const
export type EstiloIlustrado = (typeof ESTILOS_ILUSTRADOS)[number]

/** los colores del fondo: `fondo` (el papel), `a` (la ola de adelante y la mitad de las formas chicas), `b` (el círculo y la otra mitad), `c` (la ola de atrás) */
export interface ColoresDelFondo { fondo: string; a: string; b: string; c: string }
export interface FondoIlustrado { estilo: EstiloIlustrado; colores: ColoresDelFondo; semilla: number }

/** la ficha de cada estilo (para la biblioteca y para quien elija) */
export const FICHAS_DE_ESTILOS: Record<EstiloIlustrado, { nombre: string; como_se_ve: string; ayuda: string; fuente: string }> = {
  plano_con_grano: {
    nombre: 'Plano con grano',
    como_se_ve: 'formas planas sin borde con los colores de la marca y un grano de imprenta encima; tranquilo y cálido',
    ayuda: 'marcas con una paleta clara de 3 o 4 colores; textos cortos encima',
    fuente: 'pinceles de huashu-art-motion (MIT): grano de imprenta',
  },
  papel_recortado: {
    nombre: 'Papel recortado',
    como_se_ve: 'cada forma cortada a tijera, con borde quebrado y la sombra de un papel clavado en la pared; artesanal',
    ayuda: 'marcas cercanas, hechas a mano; colores con buen contraste entre sí',
    fuente: 'pinceles de huashu-art-motion (MIT): corte de tijera',
  },
}

const HEX = /^#[0-9a-f]{6}$/i
/** la semilla más alta (entera, sin signo, 31 bits) */
export const SEMILLA_MAXIMA = 2 ** 31 - 1

/** el fondo que se puede pintar: estilo del catálogo, los 4 colores en hex de 6 cifras, semilla entera entre 0 y el máximo · null = no va */
export function fondoIlustradoValido(x: unknown): FondoIlustrado | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const estilo = ESTILOS_ILUSTRADOS.find((e) => e === o.estilo)
  const c = o.colores && typeof o.colores === 'object' ? (o.colores as Record<string, unknown>) : null
  const semilla = o.semilla
  if (!estilo || !c || typeof semilla !== 'number' || !Number.isInteger(semilla) || semilla < 0 || semilla > SEMILLA_MAXIMA) return null
  const colores = { fondo: c.fondo, a: c.a, b: c.b, c: c.c }
  if (!Object.values(colores).every((v) => typeof v === 'string' && HEX.test(v))) return null
  return { estilo, colores: colores as ColoresDelFondo, semilla }
}

/**
 * el pintor que corre DENTRO de la página (un solo lugar: las pruebas lo ejecutan tal cual). `__ZR_FONDO__` se reemplaza por
 * `{ ancho, alto, estilo, colores, semilla }`. Se suma a `window.__zrAlSeek`: la línea de animación lo llama en cada `seek(t)`.
 */
export const PINTOR_DEL_FONDO = `/* pinceles: huashu-art-motion (MIT License, Copyright (c) 2026 alchaincyf) · https://github.com/alchaincyf/huashu-art-motion */
(function(){
var F=__ZR_FONDO__;var W=F.ancho,H=F.alto,C=F.colores,TAU=Math.PI*2,s=Math.min(W,H)/1080;
var el=document.getElementById('fondo');if(!el||!el.getContext)return;var g=el.getContext('2d');
function rng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function poly(pts){var p=new Path2D();for(var i=0;i<pts.length;i++){if(i)p.lineTo(pts[i][0],pts[i][1]);else p.moveTo(pts[i][0],pts[i][1])}p.closePath();return p}
function cut(pts,seed,step,amp){var r=rng(seed),out=[];for(var i=0;i<pts.length;i++){var a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/step));for(var k=0;k<n;k++){var q=k/n;out.push([a[0]+(b[0]-a[0])*q+(r()-0.5)*amp*2,a[1]+(b[1]-a[1])*q+(r()-0.5)*amp*2])}}return poly(out)}
var grano=null;
function granoDe(){if(grano)return grano;var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d'),img=x.createImageData(W,H),d=img.data,r=rng(F.semilla*97+3);for(var i=0;i<W*H;i++){if(r()<0.06){d[i*4]=40;d[i*4+1]=30;d[i*4+2]=20;d[i*4+3]=Math.round(255*0.12*(0.4+r()*0.6))}}x.putImageData(img,0,0);grano=c;return c}
function elipse(cx,cy,rx,ry){var o=[];for(var k=0;k<48;k++)o.push([cx+Math.cos(k/48*TAU)*rx,cy+Math.sin(k/48*TAU)*ry]);return o}
function ola(y,amp,fase){var o=[[0,H]];for(var k=0;k<25;k++)o.push([k/24*W,y+Math.sin(k/24*TAU*1.2+fase)*amp]);o.push([W,H]);return o}
function gota(x,y,r,ang){var o=[];for(var k=0;k<24;k++){var a=k/24*TAU,rr=r*(1+0.35*Math.cos(a));o.push([x+Math.cos(a+ang)*rr,y+Math.sin(a+ang)*rr*0.7])}return o}
function forma(pts,col,n){if(F.estilo==='papel_recortado'){var p=cut(pts,F.semilla*31+n,16*s,2.5*s);g.save();g.shadowColor='rgba(0,0,0,0.28)';g.shadowBlur=8*s;g.shadowOffsetX=8*s;g.shadowOffsetY=10*s;g.fillStyle=col;g.fill(p);g.restore()}else{g.fillStyle=col;g.fill(poly(pts))}}
function pintar(t){g.fillStyle=C.fondo;g.fillRect(0,0,W,H);var r=rng(F.semilla);
forma(elipse(W*0.74+Math.sin(t*0.4)*20*s,H*0.27+Math.cos(t*0.3)*14*s,230*s,230*s),C.b,11);
forma(ola(H*0.755,40*s,t*0.8),C.a,12);forma(ola(H*0.845,30*s,t*1.1+2),C.c,13);
var alto=H*0.68;for(var k=0;k<6;k++){var x=W*(0.07+r()*0.85),y0=H*(0.16+r()*0.47),vel=(18+r()*22)*s,tam=(18+r()*30)*s;var y=((y0-t*vel)%alto+alto)%alto+H*0.08;forma(gota(x+Math.sin(t+k)*12*s,y,tam,t*0.5+k),k%2?C.a:C.b,20+k)}
if(F.estilo==='plano_con_grano')g.drawImage(granoDe(),0,0)}
window.__zrAlSeek=(window.__zrAlSeek||[]).concat([pintar]);
})();`

/** el lienzo del fondo (va donde iría el video: misma clase `.base`, a pantalla completa) */
export const lienzoDelFondo = (ancho: number, alto: number): string => `<canvas id="fondo" class="base" width="${ancho}" height="${alto}"></canvas>`

/** el `<script>` del pintor con sus datos (JSON con `<` escapado: nunca cierra la etiqueta) */
export function scriptDelFondo(f: FondoIlustrado, ancho: number, alto: number): string {
  const colores = { fondo: color(f.colores.fondo, '#ffffff'), a: color(f.colores.a, '#000000'), b: color(f.colores.b, '#000000'), c: color(f.colores.c, '#000000') }
  const json = JSON.stringify({ ancho, alto, estilo: f.estilo, colores, semilla: f.semilla }).replace(/</g, '\\u003c')
  return `<script>${PINTOR_DEL_FONDO.replace('__ZR_FONDO__', () => json)}</script>`
}
