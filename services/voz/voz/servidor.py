"""LAS RUTAS del servicio de voz, separadas del motor para probarlas con un servidor de verdad y un motor falso.

  GET  /salud            → {ok, voces, kit}
  POST /hablar           → audio/wav · cabeceras x-duracion-s y x-ms · exige `x-voz-key` = VOZ_KEY
  cuerpo: {"texto": "...", "voz": "em_alex", "velocidad": 1.0}
  POST /kit              → application/zip (las tomas .wav + kit.lock.json) · cabecera x-ms · exige `x-voz-key` = VOZ_KEY
  cuerpo: {"estilo": "launch", "semilla": 0, "logo": "logo_sting/soft_bloom"}   (M6b · 30-nov · el kit sonoro de un cliente)

Un solo pedido a la vez (el motor y la fábrica usan toda la CPU): los demás esperan su turno.
Un cuerpo más grande que el límite se rechaza ANTES de leerlo (nota 1 de CC6 a #1298).
"""
from __future__ import annotations

import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Callable, Sequence

from .kit import PedidoDeKit, validar_pedido_kit
from .logica import LIMITES, VOCES, a_wav, autorizado, duracion_s, leer_json, validar_pedido

#: el motor: (texto, voz, velocidad) → muestras en [-1, 1] a 24 kHz
Motor = Callable[[str, str, float], Sequence[float]]
#: la fábrica del kit: (pedido) → bytes del zip
Fabrica = Callable[[PedidoDeKit], bytes]


def crear_servidor(motor: Motor, llave: str | None, host: str = '0.0.0.0', puerto: int = 8080, fabrica: Fabrica | None = None) -> ThreadingHTTPServer:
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

        def _cuerpo(self) -> tuple[object, str | None, int]:
            """(json, error, código) · el largo se mira ANTES de leer: un cuerpo grande no se lee"""
            try:
                largo = int(self.headers.get('content-length') or 0)
            except ValueError:
                return None, 'content-length inválido', 400
            if largo < 0:
                return None, 'content-length inválido', 400
            if largo > LIMITES['cuerpo_max_bytes']:
                self.close_connection = True
                return None, 'cuerpo demasiado grande', 413
            cuerpo, error = leer_json(self.rfile.read(largo) if largo > 0 else b'')
            if error:
                return None, error, 413 if 'grande' in error else 400
            return cuerpo, None, 200

        def do_GET(self) -> None:
            if self.path in ('/salud', '/health'):
                return self._json(200, {'ok': True, 'voces': list(VOCES), 'kit': fabrica is not None})
            return self._json(404, {'error': 'no existe'})

        def do_POST(self) -> None:
            if not autorizado(self.headers.get('x-voz-key'), llave):
                return self._json(401, {'error': 'no autorizado'})
            if self.path == '/hablar':
                return self._hablar()
            if self.path == '/kit':
                return self._kit()
            return self._json(404, {'error': 'no existe'})

        def _hablar(self) -> None:
            cuerpo, error, codigo = self._cuerpo()
            if error:
                return self._json(codigo, {'error': error})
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

        def _kit(self) -> None:
            if fabrica is None:
                return self._json(503, {'error': 'este servicio no fabrica kits'})
            cuerpo, error, codigo = self._cuerpo()
            if error:
                return self._json(codigo, {'error': error})
            pedido, error = validar_pedido_kit(cuerpo)
            if error or pedido is None:
                return self._json(400, {'error': error})
            t0 = time.time()
            try:
                with turno:
                    zip_ = fabrica(pedido)
            except Exception as e:  # la fábrica falló: se dice, no se cae el servicio
                return self._json(500, {'error': f'no se pudo fabricar el kit ({type(e).__name__})'})
            if not zip_:
                return self._json(500, {'error': 'la fábrica no devolvió el kit'})
            self.send_response(200)
            self.send_header('content-type', 'application/zip')
            self.send_header('content-length', str(len(zip_)))
            self.send_header('x-ms', str(int((time.time() - t0) * 1000)))
            self.end_headers()
            self.wfile.write(zip_)

    return ThreadingHTTPServer((host, puerto), Atender)
