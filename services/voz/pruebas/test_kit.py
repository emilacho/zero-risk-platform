"""Pruebas del kit sonoro (M6b · 30-nov · CC3) SIN earshot (biblioteca estándar; `python -m unittest` sin instalar nada).
La fábrica real se prueba aparte con `pruebas/kit_real.py` (necesita earshot fijado al commit)."""
import io
import json
import socket
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
import zipfile
from pathlib import Path
from unittest import mock

from voz import kit as K
from voz.kit import ESTILOS, LOGO_POR_OMISION, LOGOS, PAPEL_LOGO, SEMILLA_MAX, PedidoDeKit, armar_kit, empaquetar, validar_pedido_kit
from voz.logica import LIMITES
from voz.servidor import crear_servidor

BASE = {'kit': 1, 'name': 'launch', 'sr': 48000, 'roles': {
    'hit': {'sound': 'cut_hit/punch', 'takes': 3, 'bed_db': 7.5},
    'pop': {'sound': 'ui_pop/soft', 'takes': 2, 'seed': 5},
    'suck': None,
}}


class PedidoDelKit(unittest.TestCase):
    def test_por_omision(self):
        p, e = validar_pedido_kit({})
        self.assertIsNone(e)
        self.assertEqual(p, PedidoDeKit('launch', 0, LOGO_POR_OMISION))

    def test_bueno(self):
        self.assertEqual(validar_pedido_kit({'estilo': 'calm', 'semilla': 42, 'logo': 'logo_sting/spark'})[0], PedidoDeKit('calm', 42, 'logo_sting/spark'))

    def test_todos_los_estilos_y_logos(self):
        for e in ESTILOS:
            self.assertIsNone(validar_pedido_kit({'estilo': e})[1], e)
        for l in LOGOS:
            self.assertIsNone(validar_pedido_kit({'logo': l})[1], l)

    def test_semilla_en_los_bordes(self):
        self.assertEqual(validar_pedido_kit({'semilla': 0})[0].semilla, 0)
        self.assertEqual(validar_pedido_kit({'semilla': SEMILLA_MAX})[0].semilla, SEMILLA_MAX)

    def test_rechazos(self):
        for cuerpo, palabra in [
            ([], 'objeto'), ('x', 'objeto'), (None, 'objeto'),
            ({'estilo': 'epico'}, 'estilo'), ({'estilo': None}, 'estilo'),
            ({'semilla': -1}, 'semilla'), ({'semilla': SEMILLA_MAX + 1}, 'semilla'), ({'semilla': 1.5}, 'semilla'),
            ({'semilla': True}, 'semilla'), ({'semilla': '3'}, 'semilla'),
            ({'logo': 'pro_logo_sting/zap_bloom'}, 'logo'), ({'logo': ''}, 'logo'),
        ]:
            p, e = validar_pedido_kit(cuerpo)
            self.assertIsNone(p, cuerpo)
            self.assertIn(palabra, e, cuerpo)


class ArmarKit(unittest.TestCase):
    def test_semilla_0_deja_las_tomas_de_fabrica_y_suma_el_logo(self):
        k = armar_kit(BASE, PedidoDeKit('launch', 0, 'logo_sting/zip_ping'))
        self.assertEqual(k['roles']['hit'], BASE['roles']['hit'])
        self.assertEqual(k['roles']['pop']['seed'], 5)
        self.assertNotIn('seed', k['roles']['hit'])
        self.assertIsNone(k['roles']['suck'])
        self.assertEqual(k['roles'][PAPEL_LOGO], {'sound': 'logo_sting/zip_ping', 'takes': 1, 'align': 'onset'})
        self.assertEqual(k['name'], 'launch')

    def test_semilla_del_cliente_en_cada_papel_encendido(self):
        k = armar_kit(BASE, PedidoDeKit('launch', 77, LOGO_POR_OMISION))
        self.assertEqual(k['roles']['hit']['seed'], 77)
        self.assertEqual(k['roles']['pop']['seed'], 77)
        self.assertEqual(k['roles'][PAPEL_LOGO]['seed'], 77)
        self.assertIsNone(k['roles']['suck'])
        self.assertEqual(k['roles']['hit']['bed_db'], 7.5)

    def test_no_toca_el_kit_del_estilo(self):
        antes = json.dumps(BASE, sort_keys=True)
        armar_kit(BASE, PedidoDeKit('launch', 9, LOGO_POR_OMISION))
        self.assertEqual(json.dumps(BASE, sort_keys=True), antes)

    def test_errores_del_estilo(self):
        with self.assertRaises(ValueError):
            armar_kit({'roles': None}, PedidoDeKit('launch', 0, LOGO_POR_OMISION))
        with self.assertRaises(ValueError):
            armar_kit({'roles': {PAPEL_LOGO: {'sound': 'x'}}}, PedidoDeKit('launch', 0, LOGO_POR_OMISION))


class Empaquetar(unittest.TestCase):
    def carpeta(self, extra=()):
        d = Path(tempfile.mkdtemp())
        (d / 'kit.lock.json').write_text('{"roles": {}}', encoding='utf-8')
        (d / 'hit_1.wav').write_bytes(b'RIFF-hit')
        (d / 'a_1.wav').write_bytes(b'RIFF-a')
        for n in extra:
            (d / n).write_bytes(b'otra cosa')
        return d

    def test_solo_tomas_y_lock_en_orden(self):
        z = zipfile.ZipFile(io.BytesIO(empaquetar(self.carpeta(('kit.json', 'notas.txt', 'cache.bin')))))
        self.assertEqual(z.namelist(), ['a_1.wav', 'hit_1.wav', 'kit.lock.json'])
        self.assertEqual(z.read('hit_1.wav'), b'RIFF-hit')

    def test_ordena_aunque_el_disco_entregue_en_otro_orden(self):
        # en Windows el disco ya entrega en orden alfabético; en Linux (Railway) no: se simula un disco desordenado
        d = self.carpeta()
        al_reves = sorted(d.iterdir(), reverse=True)
        with mock.patch.object(Path, 'iterdir', lambda self: iter(al_reves)):
            z = zipfile.ZipFile(io.BytesIO(empaquetar(d)))
        self.assertEqual(z.namelist(), ['a_1.wav', 'hit_1.wav', 'kit.lock.json'])

    def test_mismo_kit_mismos_bytes(self):
        a = empaquetar(self.carpeta())
        time.sleep(1.1)  # otra hora en el disco: el zip no la lleva
        self.assertEqual(a, empaquetar(self.carpeta()))

    def test_sin_lock_no_hay_kit(self):
        d = self.carpeta()
        (d / 'kit.lock.json').unlink()
        with self.assertRaises(ValueError):
            empaquetar(d)

    def test_tope_de_tamano(self):
        viejo = K.ZIP_MAX_BYTES
        try:
            K.ZIP_MAX_BYTES = 10
            with self.assertRaises(ValueError):
                empaquetar(self.carpeta())
        finally:
            K.ZIP_MAX_BYTES = viejo


class ServidorDelKit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pedidos = []
        cls.dentro, cls.max_dentro, cls.cerrojo = 0, 0, threading.Lock()

        def lento():
            with cls.cerrojo:
                cls.dentro += 1
                cls.max_dentro = max(cls.max_dentro, cls.dentro)
            time.sleep(0.3)
            with cls.cerrojo:
                cls.dentro -= 1

        def motor(texto, voz, velocidad):
            if texto == 'lento':
                lento()
            return [0.1] * 2400

        def fabrica(p):
            cls.pedidos.append(p)
            if p.semilla == 666:
                raise RuntimeError('boom')
            if p.semilla == 1:
                return b''
            if p.semilla == 2:
                lento()
            return b'PK-zip-de-' + p.estilo.encode()

        cls.s = crear_servidor(motor, 'secreta', host='127.0.0.1', puerto=0, fabrica=fabrica)
        cls.sin = crear_servidor(motor, 'secreta', host='127.0.0.1', puerto=0)
        for s in (cls.s, cls.sin):
            threading.Thread(target=s.serve_forever, daemon=True).start()
        cls.url = f'http://127.0.0.1:{cls.s.server_address[1]}'
        cls.url_sin = f'http://127.0.0.1:{cls.sin.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        for s in (cls.s, cls.sin):
            s.shutdown()
            s.server_close()

    def pedir(self, ruta, cuerpo=None, llave='secreta', metodo='POST', url=None):
        datos = None if cuerpo is None else (cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo).encode())
        r = urllib.request.Request((url or self.url) + ruta, data=datos, method=metodo)
        if llave:
            r.add_header('x-voz-key', llave)
        try:
            with urllib.request.urlopen(r, timeout=10) as res:
                return res.status, dict(res.headers), res.read()
        except urllib.error.HTTPError as e:
            return e.code, dict(e.headers), e.read()

    def crudo(self, cabeceras: str, cuerpo: bytes = b'') -> bytes:
        """un pedido a mano por socket: para mandar un content-length que no corresponde"""
        with socket.create_connection(('127.0.0.1', self.s.server_address[1]), timeout=5) as c:
            c.sendall(('POST /kit HTTP/1.1\r\nHost: x\r\nx-voz-key: secreta\r\n' + cabeceras + '\r\n').encode() + cuerpo)
            # leer hasta que el servidor cierre: la respuesta puede llegar en varios pedazos (cabecera y cuerpo por separado)
            r = b''
            while (parte := c.recv(4096)):
                r += parte
            return r

    def test_salud_dice_si_fabrica_kits(self):
        self.assertTrue(json.loads(self.pedir('/salud', metodo='GET', llave=None)[2])['kit'])
        self.assertFalse(json.loads(self.pedir('/salud', metodo='GET', llave=None, url=self.url_sin)[2])['kit'])

    def test_sin_llave_401_y_no_fabrica(self):
        antes = len(self.pedidos)
        self.assertEqual(self.pedir('/kit', {}, llave=None)[0], 401)
        self.assertEqual(self.pedir('/kit', {}, llave='otra')[0], 401)
        self.assertEqual(len(self.pedidos), antes)

    def test_kit_bien(self):
        c, h, b = self.pedir('/kit', {'estilo': 'calm', 'semilla': 3})
        self.assertEqual(c, 200)
        self.assertEqual(h['content-type'], 'application/zip')
        self.assertEqual(b, b'PK-zip-de-calm')
        self.assertIn('x-ms', h)
        self.assertEqual(self.pedidos[-1], PedidoDeKit('calm', 3, LOGO_POR_OMISION))

    def test_pedido_malo_400_y_no_fabrica(self):
        antes = len(self.pedidos)
        c, _, b = self.pedir('/kit', {'estilo': 'epico'})
        self.assertEqual(c, 400)
        self.assertIn('estilo', json.loads(b)['error'])
        self.assertEqual(self.pedir('/kit', b'no es json')[0], 400)
        self.assertEqual(len(self.pedidos), antes)

    def test_fabrica_falla_500_y_sigue_vivo(self):
        c, _, b = self.pedir('/kit', {'semilla': 666})
        self.assertEqual(c, 500)
        self.assertIn('RuntimeError', json.loads(b)['error'])
        self.assertEqual(self.pedir('/kit', {'semilla': 1})[0], 500)
        self.assertEqual(self.pedir('/salud', metodo='GET')[0], 200)

    def test_sin_fabrica_503(self):
        self.assertEqual(self.pedir('/kit', {}, url=self.url_sin)[0], 503)

    def test_cuerpo_grande_413(self):
        self.assertEqual(self.pedir('/kit', b'x' * (LIMITES['cuerpo_max_bytes'] + 10))[0], 413)
        self.assertEqual(self.pedir('/hablar', b'x' * (LIMITES['cuerpo_max_bytes'] + 10))[0], 413)

    def test_cuerpo_grande_se_rechaza_sin_leerlo(self):
        # anuncia 1 GB y no manda nada: si el servidor intentara leerlo, se quedaría esperando y el socket daría timeout
        r = self.crudo(f'content-length: {10 ** 9}\r\n')
        self.assertTrue(r.startswith(b'HTTP/1.0 413') or r.startswith(b'HTTP/1.1 413'), r[:40])
        # el largo justo en el límite sí se lee (y como no es JSON, 400)
        n = LIMITES['cuerpo_max_bytes']
        self.assertIn(b' 400 ', self.crudo(f'content-length: {n}\r\n', b'x' * n)[:20])

    def test_content_length_invalido_400(self):
        for v in ('abc', '-5'):
            r = self.crudo(f'content-length: {v}\r\n')
            self.assertIn(b' 400 ', r[:20], v)
            self.assertIn('content-length inválido'.encode(), r, v)

    def test_un_pedido_a_la_vez_entre_voz_y_kit(self):
        hilos = [threading.Thread(target=self.pedir, args=('/kit', {'semilla': 2})) for _ in range(2)]
        hilos += [threading.Thread(target=self.pedir, args=('/hablar', {'texto': 'lento', 'voz': 'em_alex'})) for _ in range(2)]
        for h in hilos:
            h.start()
        for h in hilos:
            h.join()
        self.assertEqual(self.max_dentro, 1)


if __name__ == '__main__':
    unittest.main()
