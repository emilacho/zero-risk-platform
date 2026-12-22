"""LAS RUTAS de `voz-fija`, separadas del motor para probarlas con un servidor de verdad y un motor falso.

  GET  /salud             → {ok, voces}
  POST /pedir             → 202 {clave, estado, …} · cuerpo {"clave": "...", "texto": "...", "voz": "cb_locutor_grave", "idioma"?: "es", "expresion"?: "media", "ritmo"?: 1.0}
  GET  /estado/<clave>    → 200 {clave, estado: en_cola|generando|listo|fallo, delante?, duracion_s?, ms?, error?} · 404 si no existe
  GET  /audio/<clave>     → 200 audio/wav (cabecera x-duracion-s) · 404 si no existe · 409 si todavía no está listo
Todo menos /salud exige `x-voz-key` = VOZ_KEY. Un cuerpo más grande que el límite se rechaza ANTES de leerlo.
"""
from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote

from .cola import Cola
from .logica import CLAVE, LIMITES, VOCES, autorizado, leer_json, validar_pedido


def crear_servidor(cola: Cola, llave: str | None, host: str = '0.0.0.0', puerto: int = 8080) -> ThreadingHTTPServer:
    class Atender(BaseHTTPRequestHandler):
        server_version = 'voz-fija'

        def log_message(self, formato: str, *args: object) -> None:  # sin registro: el texto puede traer datos del cliente
            pass

        def _json(self, codigo: int, cuerpo: object) -> None:
            b = json.dumps(cuerpo, ensure_ascii=False).encode('utf-8')
            self.send_response(codigo)
            self.send_header('content-type', 'application/json; charset=utf-8')
            self.send_header('content-length', str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def _clave_de(self, prefijo: str) -> str | None:
            c = unquote(self.path[len(prefijo):])
            return c if CLAVE.match(c) else None

        def do_GET(self) -> None:
            if self.path in ('/salud', '/health'):
                return self._json(200, {'ok': True, 'voces': list(VOCES)})
            if not autorizado(self.headers.get('x-voz-key'), llave):
                return self._json(401, {'error': 'no autorizado'})
            if self.path.startswith('/estado/'):
                clave = self._clave_de('/estado/')
                if clave is None:
                    return self._json(400, {'error': 'clave inválida'})
                e = cola.estado(clave)
                return self._json(200, e) if e else self._json(404, {'error': 'no hay pedido con esa clave (pídelo otra vez)'})
            if self.path.startswith('/audio/'):
                clave = self._clave_de('/audio/')
                if clave is None:
                    return self._json(400, {'error': 'clave inválida'})
                a = cola.audio(clave)
                if a is None:
                    e = cola.estado(clave)
                    return self._json(404, {'error': 'no hay pedido con esa clave (pídelo otra vez)'}) if e is None else self._json(409, {'error': f"todavía no está listo ({e['estado']})", **e})
                wav, dur = a
                self.send_response(200)
                self.send_header('content-type', 'audio/wav')
                self.send_header('content-length', str(len(wav)))
                self.send_header('x-duracion-s', str(dur))
                self.end_headers()
                self.wfile.write(wav)
                return None
            return self._json(404, {'error': 'no existe'})

        def do_POST(self) -> None:
            # el tamaño se mira ANTES de todo: lo grande se rechaza sin leerlo y cerrando; lo chico se lee entero antes de contestar
            # (contestar 401/404 con el cuerpo sin leer hace que la conexión se corte mientras el que pide todavía lo manda)
            try:
                largo = int(self.headers.get('content-length') or 0)
            except ValueError:
                self.close_connection = True
                return self._json(400, {'error': 'content-length inválido'})
            if largo < 0:
                self.close_connection = True
                return self._json(400, {'error': 'content-length inválido'})
            if largo > LIMITES['cuerpo_max_bytes']:
                self.close_connection = True
                return self._json(413, {'error': 'cuerpo demasiado grande'})
            bruto = self.rfile.read(largo) if largo > 0 else b''
            if not autorizado(self.headers.get('x-voz-key'), llave):
                return self._json(401, {'error': 'no autorizado'})
            if self.path != '/pedir':
                return self._json(404, {'error': 'no existe'})
            cuerpo, error = leer_json(bruto)
            if error:
                return self._json(400, {'error': error})
            pedido, error = validar_pedido(cuerpo)
            if error or pedido is None:
                return self._json(400, {'error': error})
            codigo, respuesta = cola.pedir(pedido)
            return self._json(codigo, respuesta)

    return ThreadingHTTPServer((host, puerto), Atender)
