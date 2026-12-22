"""LA COLA de locuciones de `voz-fija`: se pide, se espera turno, se genera de a una y se recoge.

Una locución tarda minutos en CPU, más de lo que un turno de la plataforma puede esperar con la conexión abierta. Por eso el pedido no
espera: recibe su estado y la plataforma vuelve a preguntar (como con el video).
  · IDEMPOTENTE por `clave`: el mismo pedido con la misma clave devuelve el trabajo que ya existe, no genera de nuevo; la misma clave con
    OTRO texto u otra voz es un conflicto (no se pisa un trabajo con otro);
  · un fallo del motor queda como `fallo` con su motivo y el servicio sigue; pedirlo otra vez con la misma clave lo reintenta;
  · topes: `cola_max` esperando, `guardados_max` terminados (se olvida el terminado más viejo). Si el servicio se duerme o reinicia, la cola
    se pierde: la plataforma vuelve a pedir con la misma clave y se genera otra vez.
Solo biblioteca estándar (se prueba sin el motor).
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field
from typing import Callable, Sequence

from .logica import EXPRESIONES, LIMITES, RITMO, PedidoDeVoz, a_pcm, duracion_s, wav_de_pcm

#: el motor: (texto, voz, idioma=…, exaggeration=…) → muestras en [-1, 1] a 24 kHz (22-dic · S4-16 (b): idioma y expresión del pedido)
Motor = Callable[[str, str], Sequence[float]]


@dataclass
class Trabajo:
    pedido: PedidoDeVoz
    estado: str = 'en_cola'  # en_cola · generando · listo · fallo
    pedido_en: float = 0.0
    terminado_en: float | None = None
    wav: bytes | None = None
    duracion_s: float | None = None
    ms: int | None = None
    error: str | None = None
    orden: int = field(default=0)


class Cola:
    def __init__(self, motor: Motor, reloj: Callable[[], float] = time.time, estirar: Callable[[bytes, float], bytes] | None = None) -> None:
        self._motor = motor
        # 22-dic · el ritmo (atempo) después de generar; se inyecta para probar sin ffmpeg
        if estirar is None:
            from .ritmo import estirar as estirar_con_ffmpeg
            estirar = estirar_con_ffmpeg
        self._estirar = estirar
        self._reloj = reloj
        self._trabajos: dict[str, Trabajo] = {}
        self._cerrojo = threading.Lock()
        self._hay = threading.Condition(self._cerrojo)
        self._contador = 0

    # ── lo que llama el servidor ──
    def pedir(self, p: PedidoDeVoz) -> tuple[int, dict]:
        """(código HTTP, estado) · 202 aceptado o ya existente · 409 la clave ya es de otro pedido · 429 la cola está llena"""
        with self._cerrojo:
            t = self._trabajos.get(p.clave)
            if t is not None:
                if (t.pedido.texto, t.pedido.voz, t.pedido.idioma, t.pedido.expresion, t.pedido.ritmo) != (p.texto, p.voz, p.idioma, p.expresion, p.ritmo):
                    return 409, {'error': 'esa clave ya es de otro pedido (otro texto, otra voz, otro idioma, otra expresión u otro ritmo)'}
                if t.estado == 'fallo':  # pedirlo otra vez reintenta
                    self._encolar(t)
                    self._hay.notify()
                return 202, self._vista(t)
            if sum(1 for x in self._trabajos.values() if x.estado == 'en_cola') >= LIMITES['cola_max']:
                return 429, {'error': f"la cola está llena ({LIMITES['cola_max']} pedidos esperando): vuelve a pedir más tarde"}
            t = Trabajo(pedido=p)
            self._trabajos[p.clave] = t
            self._encolar(t)
            self._olvidar_viejos()
            self._hay.notify()
            return 202, self._vista(t)

    def estado(self, clave: str) -> dict | None:
        with self._cerrojo:
            t = self._trabajos.get(clave)
            return None if t is None else self._vista(t)

    def audio(self, clave: str) -> tuple[bytes, float] | None:
        """el wav y su duración, solo si está listo"""
        with self._cerrojo:
            t = self._trabajos.get(clave)
            if t is None or t.estado != 'listo' or t.wav is None or t.duracion_s is None:
                return None
            return t.wav, t.duracion_s

    # ── el trabajador ──
    def atender_uno(self, esperar: bool = True) -> bool:
        """genera el siguiente en cola; False si no había (con `esperar`, duerme hasta que llegue uno)"""
        with self._cerrojo:
            t = self._siguiente()
            while t is None and esperar:
                self._hay.wait()
                t = self._siguiente()
            if t is None:
                return False
            t.estado = 'generando'
            p = t.pedido
        t0 = self._reloj()
        try:
            muestras = list(self._motor(p.texto, p.voz, idioma=p.idioma, exaggeration=EXPRESIONES[p.expresion]))
            error = None if muestras else 'el motor no devolvió audio'
        except Exception as e:  # el motor falló: se anota, el servicio sigue
            muestras, error = [], f'el motor no pudo hablar ({type(e).__name__})'
        pcm = b''
        if not error:
            pcm = a_pcm(muestras)
            if p.ritmo != RITMO:  # 22-dic · el ritmo, después de generar; si falla, la locución falla (no sale a la velocidad de siempre callada)
                try:
                    pcm = self._estirar(pcm, p.ritmo)
                    error = None if len(pcm) >= 2 else 'el ritmo dejó el audio vacío'
                except Exception as e:
                    error = f'no se pudo aplicar el ritmo ({type(e).__name__})'
        ms = int((self._reloj() - t0) * 1000)
        with self._cerrojo:
            t.terminado_en = self._reloj()
            t.ms = ms
            if error:
                t.estado, t.error, t.wav, t.duracion_s = 'fallo', error, None, None
            else:
                t.estado, t.error, t.wav, t.duracion_s = 'listo', None, wav_de_pcm(pcm), duracion_s(len(pcm) // 2)
            self._olvidar_viejos()
        return True

    def arrancar_trabajador(self) -> threading.Thread:
        """un solo trabajador: el motor usa toda la CPU, así que las locuciones van de a una"""
        def bucle() -> None:
            while True:
                self.atender_uno(True)

        h = threading.Thread(target=bucle, name='voz-fija-trabajador', daemon=True)
        h.start()
        return h

    # ── internas (con el cerrojo tomado) ──
    def _encolar(self, t: Trabajo) -> None:
        self._contador += 1
        t.orden, t.estado, t.pedido_en, t.error, t.terminado_en = self._contador, 'en_cola', self._reloj(), None, None

    def _siguiente(self) -> Trabajo | None:
        en_cola = [x for x in self._trabajos.values() if x.estado == 'en_cola']
        return min(en_cola, key=lambda x: x.orden) if en_cola else None

    def _olvidar_viejos(self) -> None:
        terminados = sorted((x for x in self._trabajos.values() if x.estado in ('listo', 'fallo')), key=lambda x: x.terminado_en or 0)
        while len(terminados) > LIMITES['guardados_max']:
            del self._trabajos[terminados.pop(0).pedido.clave]

    def _vista(self, t: Trabajo) -> dict:
        # 22-dic · S4-16 (b) · el estado dice con qué idioma y expresión se lee: la plataforma no acepta un audio que no los cumpla
        v: dict = {'clave': t.pedido.clave, 'estado': t.estado, 'voz': t.pedido.voz, 'idioma': t.pedido.idioma, 'expresion': t.pedido.expresion, 'ritmo': t.pedido.ritmo}
        if t.estado == 'en_cola':
            v['delante'] = sum(1 for x in self._trabajos.values() if x.estado == 'generando' or (x.estado == 'en_cola' and x.orden < t.orden))
        if t.estado == 'listo':
            v['duracion_s'] = t.duracion_s
        if t.ms is not None and t.estado in ('listo', 'fallo'):
            v['ms'] = t.ms
        if t.error:
            v['error'] = t.error
        return v
