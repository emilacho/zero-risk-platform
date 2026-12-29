/**
 * SPRINT 3 · M17c · 21 FÓRMULAS DE GANCHO como fichas de la biblioteca (dale de Emilio 30-nov 21:25Z vía Lenovo · reel `DgUqSWPBpQM`).
 * Adaptadas del archivo `hooks.json` del repositorio youtube-agent-skill · Copyright (c) 2026 Jake Schincariol · licencia MIT (el texto de la licencia está en
 * `raw/evidencia/2026-11-30-ganchos-21-formulas/LICENSE-MIT.txt`). Traducidas y llevadas al video corto: el gancho es el primer segundo de la pieza, no los
 * primeros 15 s de un video largo. Paleta para el gancho ÚNICO de la mesa, no menú: sin puntajes ni clasificador (no se usa `hookscore.py`).
 * Agnósticas: los ejemplos son de cualquier rubro, ningún cliente por su nombre.
 */
import type { FichaDelEstudio } from './ficha'

const FUENTE = 'fórmulas de gancho del repositorio youtube-agent-skill (MIT, Jake Schincariol), adaptadas al video corto'

const gancho = (f: Omit<FichaDelEstudio, 'clase' | 'fuente'>): FichaDelEstudio => ({ ...f, clase: 'gancho', fuente: FUENTE })

export const FICHAS_DE_GANCHO: readonly FichaDelEstudio[] = [
  gancho({
    id: 'gancho_la_cifra', nombre: 'La cifra',
    que_es: 'Un número que quien ve no conocía, dicho sin adornos, y enseguida su consecuencia.',
    que_logra: ['sorpresa que frena el scroll', 'credibilidad: el número suena a dato, no a opinión'],
    como_se_ve: ['el número grande en pantalla desde el primer cuadro', 'la consecuencia en una frase corta debajo o en la voz'],
    pide: { duro: ['la cifra real y con fuente (del material del cliente o de una fuente que se pueda nombrar): sin fuente no va'], ayuda: ['decir la fuente en pantalla'] },
    ejemplos: ['«7 de cada 10 extintores de oficina están vencidos. Así se revisa el tuyo.»', '«El 60 % de los pedidos llega antes de las 13:00. Por eso abrimos a las 11.»'],
  }),
  gancho({
    id: 'gancho_el_resultado_de_otro', nombre: 'El resultado de otro',
    que_es: 'El resultado de alguien con nombre, y después cómo lo logró.',
    que_logra: ['prueba social concreta', 'deseo: «yo también quiero eso»'],
    como_se_ve: ['la persona o su negocio en cuadro', 'el antes y el número del resultado'],
    pide: { duro: ['una persona o empresa real, con su permiso, y su resultado real: no se inventa el número ni el caso'], ayuda: ['el material del caso (foto, registro)'] },
    ejemplos: ['«Esta planta pasó su auditoría sin observaciones por primera vez en 5 años. Esto cambió.»'],
  }),
  gancho({
    id: 'gancho_el_error', nombre: 'El error',
    que_es: 'Nombrar el error que quien ve probablemente está cometiendo ahora mismo.',
    que_logra: ['identificación inmediata («eso hago yo»)', 'urgencia por saber la corrección'],
    como_se_ve: ['el error mostrado en el primer plano', 'la frase que lo nombra, corta'],
    pide: { duro: ['que el error sea real y que la corrección sea correcta según el material del cliente'], ayuda: ['un error que se pueda comprobar en un segundo'] },
    ejemplos: ['«Si guardas el extintor detrás de la puerta, no lo vas a encontrar cuando lo necesites.»', '«Si recalientas el arroz así, pierdes la textura.»'],
  }),
  gancho({
    id: 'gancho_contra_la_corriente', nombre: 'Contra la corriente',
    que_es: 'Decir el consejo que todos repiten y contradecirlo.',
    que_logra: ['curiosidad por lo inesperado', 'posiciona a la marca con criterio propio'],
    como_se_ve: ['el consejo de siempre, tachado o interrumpido', 'la prueba en los segundos siguientes'],
    pide: { duro: ['evidencia real de lo contrario en la misma pieza'], ayuda: [] },
    ejemplos: ['«Todos dicen que más extintores es más seguro. No: importa dónde están.»'],
  }),
  gancho({
    id: 'gancho_lo_que_vas_a_ver', nombre: 'Lo que vas a ver',
    que_es: 'Prometer que se va a mostrar algo concreto, y mostrarlo pronto.',
    que_logra: ['expectativa con fecha corta', 'retención hasta que aparece'],
    como_se_ve: ['la promesa en el primer segundo', 'lo prometido en cuadro antes de la mitad de la pieza'],
    pide: { duro: ['tener de verdad lo que se promete mostrar (filmado o en fotos del cliente)'], ayuda: [] },
    ejemplos: ['«Te muestro por dentro cómo se recarga un extintor.»', '«Así sale la masa de la cámara de fermentado.»'],
  }),
  gancho({
    id: 'gancho_el_mas', nombre: 'El más',
    que_es: 'Lo mejor, lo más rápido o lo más fuerte de su categoría.',
    que_logra: ['un reclamo fácil de recordar'],
    como_se_ve: ['el superlativo y, al lado, contra qué ganó'],
    pide: { duro: ['que el superlativo sea cierto y comparable: decir contra qué ganó'], ayuda: [] },
    ejemplos: ['«La forma más rápida de revisar la presión de un extintor: 5 segundos.»'],
  }),
  gancho({
    id: 'gancho_el_reloj', nombre: 'El reloj',
    que_es: 'Ponerle tiempo a lo que se gana: «en 30 segundos vas a saber…».',
    que_logra: ['compromiso: el tiempo es corto y concreto', 'promesa medible'],
    como_se_ve: ['el tiempo en pantalla, a veces con un contador'],
    pide: { duro: ['que el tiempo sea verdad: la pieza cumple dentro de ese tiempo'], ayuda: [] },
    ejemplos: ['«En 20 segundos sabes si tu extintor sirve.»', '«En 15 segundos, el plato del día.»'],
  }),
  gancho({
    id: 'gancho_lo_probe', nombre: 'Lo probé',
    que_es: 'Un experimento en primera persona con un costo dicho (tiempo, dinero, riesgo).',
    que_logra: ['algo en juego que se quiere ver resolver', 'cercanía'],
    como_se_ve: ['quien lo prueba a cámara o en acción', 'el costo dicho en el primer segundo'],
    pide: { duro: ['que el experimento se haya hecho de verdad, con su costo real'], ayuda: [] },
    ejemplos: ['«Dejamos el mismo pan 3 días en 3 bolsas distintas.»'],
  }),
  gancho({
    id: 'gancho_la_pregunta', nombre: 'La pregunta',
    que_es: 'Hacer exactamente la pregunta que quien ve escribe en el buscador.',
    que_logra: ['reconocimiento inmediato', 'la pieza se guarda como respuesta'],
    como_se_ve: ['la pregunta en pantalla, con las palabras del público'],
    pide: { duro: ['que la pregunta sea del público (comentarios, mensajes, búsquedas), no de la marca'], ayuda: [] },
    ejemplos: ['«¿Cada cuánto se recarga un extintor?»', '«¿Tienen opciones sin gluten?»'],
  }),
  gancho({
    id: 'gancho_antes_y_despues', nombre: 'Antes y después',
    que_es: 'Dos estados y un solo corte entre ellos.',
    que_logra: ['el cambio se entiende sin palabras', 'satisfacción visual'],
    como_se_ve: ['el antes, un corte seco y el después, con el mismo encuadre'],
    pide: { duro: ['las dos imágenes reales del mismo lugar o cosa: no se fabrica el después'], ayuda: ['el mismo encuadre en las dos tomas'] },
    ejemplos: ['la bodega desordenada y, tras el corte, señalizada', 'la mesa vacía y la mesa servida'],
  }),
  gancho({
    id: 'gancho_desarmado', nombre: 'Desarmado en público',
    que_es: 'Tomar algo real y desarmarlo frente a quien ve.',
    que_logra: ['curiosidad por lo de adentro', 'autoridad: se nota que se sabe'],
    como_se_ve: ['las piezas o los casos uno a uno sobre la mesa', 'cuántos se revisaron, dicho al inicio'],
    pide: { duro: ['decir qué se desarmó y cuántos: que sea real'], ayuda: ['más de un ejemplo (uno solo es una anécdota)'] },
    ejemplos: ['«Abrimos 5 extintores vencidos. Esto encontramos.»'],
  }),
  gancho({
    id: 'gancho_la_combinacion', nombre: 'La combinación',
    que_es: 'Dos cosas con nombre que, juntas, dan un resultado que ninguna da sola.',
    que_logra: ['un «truco» fácil de recordar y de repetir'],
    como_se_ve: ['las dos cosas en cuadro y luego el resultado'],
    pide: { duro: ['que las dos cosas existan y que el resultado necesite las dos'], ayuda: [] },
    ejemplos: ['«Detector de humo más alarma conectada: el aviso te llega al celular.»', '«Pan de ayer más nuestra salsa: la mejor tostada.»'],
  }),
  gancho({
    id: 'gancho_la_advertencia', nombre: 'La advertencia',
    que_es: 'Un costo que quien ve está a punto de pagar.',
    que_logra: ['atención inmediata', 'urgencia'],
    como_se_ve: ['la advertencia corta en pantalla', 'lo que hay que revisar, en cuadro'],
    pide: { duro: ['que el costo sea real y grande: si es pequeño, el gancho miente'], ayuda: [] },
    ejemplos: ['«Antes de la inspección, revisa esta etiqueta.»'],
  }),
  gancho({
    id: 'gancho_la_lista', nombre: 'La lista',
    que_es: 'Un conjunto contado, con el número en la primera línea.',
    que_logra: ['claridad: se sabe cuánto falta', 'se guarda'],
    como_se_ve: ['el número grande al inicio', 'cada punto, un plano'],
    pide: { duro: ['que la cuenta sea exacta'], ayuda: ['puntos distintos entre sí'] },
    ejemplos: ['«3 señales de que tu extintor ya no sirve.»', '«4 platos que solo hacemos los viernes.»'],
  }),
  gancho({
    id: 'gancho_el_comprobante', nombre: 'El comprobante',
    que_es: 'Mostrar primero la prueba y explicar después.',
    que_logra: ['credibilidad sin discurso'],
    como_se_ve: ['la prueba en cuadro desde el primer segundo (registro, certificado, pantalla)', 'la explicación después'],
    pide: { duro: ['la prueba real (una foto o captura del material del cliente): una prueba contada no es prueba'], ayuda: [] },
    ejemplos: ['el certificado de la recarga en cuadro y luego qué revisa', 'la calificación del local en pantalla y luego por qué'],
  }),
  gancho({
    id: 'gancho_desde_adentro', nombre: 'Desde adentro',
    que_es: 'Información de adentro de un sistema que el público no ve.',
    que_logra: ['sensación de acceso exclusivo', 'autoridad'],
    como_se_ve: ['el lugar o el proceso de adentro en cuadro'],
    pide: { duro: ['tener de verdad ese acceso: no se finge'], ayuda: [] },
    ejemplos: ['«Esto es lo primero que mira un inspector de bomberos.»', '«Lo que pasa en la cocina 10 minutos antes de abrir.»'],
  }),
  gancho({
    id: 'gancho_lo_imposible', nombre: 'Lo que suena imposible',
    que_es: 'Decir algo que suena falso y probarlo enseguida.',
    que_logra: ['incredulidad que retiene', 'recuerdo fuerte cuando se prueba'],
    como_se_ve: ['la frase increíble', 'la prueba que arranca en los segundos siguientes'],
    pide: { duro: ['que sea verdad y que la prueba esté en la pieza'], ayuda: [] },
    ejemplos: ['«Este extintor apaga un fuego de cocina en 3 segundos.» (con la prueba filmada)'],
  }),
  gancho({
    id: 'gancho_la_comparacion', nombre: 'La comparación',
    que_es: 'Dos o tres opciones con nombre y un ganador.',
    que_logra: ['decisión fácil para quien ve', 'tensión de «¿cuál gana?»'],
    como_se_ve: ['las opciones lado a lado', 'el ganador marcado'],
    pide: { duro: ['una comparación real y justa: decir cuál pierde y por qué'], ayuda: [] },
    ejemplos: ['«Polvo químico o CO2 para tu oficina: uno gana.»', '«El mismo café en 3 métodos.»'],
  }),
  gancho({
    id: 'gancho_el_origen', nombre: 'El origen',
    que_es: 'De dónde salió de verdad un resultado de la marca.',
    que_logra: ['historia propia', 'cercanía con quien está detrás'],
    como_se_ve: ['el objeto, lugar o momento donde empezó'],
    pide: { duro: ['que el origen sea real'], ayuda: [] },
    ejemplos: ['«Esta receta salió de la libreta de la abuela. Aquí está.»'],
  }),
  gancho({
    id: 'gancho_la_fecha', nombre: 'La fecha',
    que_es: 'Algo que cambia en una fecha.',
    que_logra: ['urgencia legítima', 'relevancia del momento'],
    como_se_ve: ['la fecha en pantalla desde el primer cuadro'],
    pide: { duro: ['una fecha real que se pueda comprobar'], ayuda: [] },
    ejemplos: ['«Desde el 1 de enero cambia la norma de señalización.»', '«El menú de temporada termina el domingo.»'],
  }),
  gancho({
    id: 'gancho_te_hablo_a_ti', nombre: 'Te hablo a ti',
    que_es: 'Nombrar a quien ve, con precisión, en las primeras palabras.',
    que_logra: ['que la persona correcta se detenga', 'filtra al público'],
    como_se_ve: ['la frase que nombra al público, en pantalla y en voz'],
    pide: { duro: [], ayuda: ['saber quién es el público de la pieza (del brief o del manual)'] },
    ejemplos: ['«Si tienes un local con cocina, mira esto antes de la inspección.»', '«Si pides almuerzo para tu oficina, esto es para ti.»'],
  }),
]
