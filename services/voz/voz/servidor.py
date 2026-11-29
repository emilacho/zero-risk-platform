"""LAS RUTAS del servicio de voz, separadas del motor para probarlas con un servidor de verdad y un motor falso.

  GET  /salud            → {ok, voces}
  POST /hablar           → audio/wav · cabeceras x-duracion-s y x-ms · exige `x-voz-key` = VOZ_KEY
  cuerpo: {"texto": "...", "voz": "em_alex", "velocidad": 1.0}

Un solo pedido a la vez (el motor usa toda la CPU): los demás esperan su turno.
"""
from __future__ import annotations

import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Callable, Sequence

from .logica import VOCES, a_wav, autorizado, duracion_s, leer_json, validar_pedido

#: el motor: (texto, voz, velocidad) → muestras en [-1, 1] a 24 kHz
Motor = Callable[[str, str, float], Sequence[float]]


def crear_servidor(motor: Motor, llave: str | None, host: str = '0.0.0.0', puerto: int = 8080) -> ThreadingHTTPServer:
    turno = threading.Lock()

    class Atender(BaseHTTPRequestHandler):
        server_version = 'voz'

        def log_message(self, formato: str, *args: object) -> None:  # sin registro del texto: puede traer datos del cliente
            pass

        def _json(self, codigo: int, cuerpo: object) -> None:
            b = json.dumps(cuerpo, ensure_ascii=False).encode('utf-8')
            self.send_response(codigo)
            self.send_header('content-type', 'application/json; charset=utf-8')
            self.send_header('content-length', str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def do_GET(self) -> None:
            if self.path in ('/salud', '/health'):
                return self._json(200, {'ok': True, 'voces': list(VOCES)})
            return self._json(404, {'error': 'no existe'})

        def do_POST(self) -> None:
            if not autorizado(self.headers.get('x-voz-key'), llave):
                return self._json(401, {'error': 'no autorizado'})
            if self.path != '/hablar':
                return self._json(404, {'error': 'no existe'})
            largo = int(self.headers.get('content-length') or 0)
            cuerpo, error = leer_json(self.rfile.read(largo) if largo > 0 else b'')
            if error:
                return self._json(413 if 'grande' in error else 400, {'error': error})
            pedido, error = validar_pedido(cuerpo)
            if error or pedido is None:
                return self._json(400, {'error': error})
            t0 = time.time()
            try:
                with turno:
                    muestras = list(motor(pedido.texto, pedido.voz, pedido.velocidad))
            except Exception as e:  # el motor falló: se dice, no se cae el servicio
                return self._json(500, {'error': f'el motor no pudo hablar ({type(e).__name__})'})
            if not muestras:
                return self._json(500, {'error': 'el motor no devolvió audio'})
            wav = a_wav(muestras)
            self.send_response(200)
            self.send_header('content-type', 'audio/wav')
            self.send_header('content-length', str(len(wav)))
            self.send_header('x-duracion-s', str(duracion_s(len(muestras))))
            self.send_header('x-ms', str(int((time.time() - t0) * 1000)))
            self.end_headers()
            self.wfile.write(wav)

    return ThreadingHTTPServer((host, puerto), Atender)
