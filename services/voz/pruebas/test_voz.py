"""Pruebas del servicio de voz SIN el motor real (biblioteca estándar; el CI las corre con `python -m unittest` sin instalar torch)."""
import json
import struct
import threading
import time
import unittest
import urllib.error
import urllib.request

from voz.logica import LIMITES, VOCES, a_wav, autorizado, duracion_s, leer_json, validar_pedido
from voz.servidor import crear_servidor


class Llave(unittest.TestCase):
    def test_sin_llave_configurada_nadie_pasa(self):
        self.assertFalse(autorizado('x', None))
        self.assertFalse(autorizado('x', ''))

    def test_sin_llave_recibida_no_pasa(self):
        self.assertFalse(autorizado(None, 'secreta'))

    def test_llave_distinta_no_pasa(self):
        self.assertFalse(autorizado('secretA', 'secreta'))
        self.assertFalse(autorizado('secreta-mas', 'secreta'))

    def test_llave_igual_pasa(self):
        self.assertTrue(autorizado('secreta', 'secreta'))


class Pedido(unittest.TestCase):
    def test_pedido_bueno(self):
        p, e = validar_pedido({'texto': '  Hola   mundo ', 'voz': 'em_alex', 'velocidad': 1.1})
        self.assertIsNone(e)
        self.assertEqual((p.texto, p.voz, p.velocidad), ('Hola mundo', 'em_alex', 1.1))

    def test_velocidad_por_omision(self):
        p, _ = validar_pedido({'texto': 'Hola', 'voz': 'ef_dora'})
        self.assertEqual(p.velocidad, 1.0)

    def test_rechazos(self):
        casos = [
            ([], 'objeto'),
            ({'voz': 'em_alex'}, 'texto'),
            ({'texto': '   ', 'voz': 'em_alex'}, 'texto'),
            ({'texto': 'x' * (LIMITES['texto_max_caracteres'] + 1), 'voz': 'em_alex'}, 'caracteres'),
            ({'texto': 'Hola', 'voz': 'am_adam'}, 'voz desconocida'),
            ({'texto': 'Hola'}, 'voz desconocida'),
            ({'texto': 'Hola', 'voz': 'em_alex', 'velocidad': '1'}, 'número'),
            ({'texto': 'Hola', 'voz': 'em_alex', 'velocidad': True}, 'número'),
            ({'texto': 'Hola', 'voz': 'em_alex', 'velocidad': LIMITES['velocidad_max'] + 0.01}, 'va de'),
            ({'texto': 'Hola', 'voz': 'em_alex', 'velocidad': LIMITES['velocidad_min'] - 0.01}, 'va de'),
        ]
        for cuerpo, motivo in casos:
            with self.subTest(cuerpo=str(cuerpo)[:60]):
                p, e = validar_pedido(cuerpo)
                self.assertIsNone(p)
                self.assertIn(motivo, e)

    def test_texto_justo_en_el_limite_pasa(self):
        p, e = validar_pedido({'texto': 'x' * LIMITES['texto_max_caracteres'], 'voz': 'em_alex'})
        self.assertIsNone(e)
        self.assertIsNotNone(p)

    def test_velocidad_en_los_bordes_pasa(self):
        for v in (LIMITES['velocidad_min'], LIMITES['velocidad_max']):
            p, e = validar_pedido({'texto': 'Hola', 'voz': 'em_alex', 'velocidad': v})
            self.assertIsNone(e, v)

    def test_json(self):
        self.assertEqual(leer_json(b'{"a":1}'), ({'a': 1}, None))
        self.assertEqual(leer_json(b'no')[1], 'el cuerpo no es JSON')
        self.assertEqual(leer_json(b'x' * (LIMITES['cuerpo_max_bytes'] + 1))[1], 'cuerpo demasiado grande')


class Wav(unittest.TestCase):
    def test_cabecera_y_muestras(self):
        w = a_wav([0.0, 1.0, -1.0, 2.0], 24000)
        self.assertEqual(w[:4], b'RIFF')
        self.assertEqual(w[8:16], b'WAVEfmt ')
        canales, frecuencia = struct.unpack('<HI', w[22:28])
        self.assertEqual((canales, frecuencia), (1, 24000))
        self.assertEqual(struct.unpack('<I', w[40:44])[0], 8)
        # 2.0 se recorta a 1.0
        self.assertEqual(struct.unpack('<4h', w[44:52]), (0, 32767, -32767, 32767))

    def test_bytes_por_segundo_y_alineacion(self):
        # 🟡 s11 de CC6 (#1298): con `frecuencia` en vez de `frecuencia * 2` el wav suena mal o el armado lo rechaza
        w = a_wav([0.0] * 10, 24000)
        bytes_por_segundo, alineacion, bits = struct.unpack('<IHH', w[28:36])
        self.assertEqual((bytes_por_segundo, alineacion, bits), (48000, 2, 16))

    def test_lo_abre_el_modulo_wave_con_su_duracion(self):
        import io
        import wave
        with wave.open(io.BytesIO(a_wav([0.25] * 36000, 24000))) as w:
            self.assertEqual((w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()), (1, 2, 24000, 36000))
            self.assertAlmostEqual(w.getnframes() / w.getframerate(), 1.5)

    def test_duracion(self):
        self.assertEqual(duracion_s(36000), 1.5)


class Servidor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.llamadas = []

        cls.dentro, cls.max_dentro, cls.cerrojo = 0, 0, threading.Lock()

        def motor(texto, voz, velocidad):
            cls.llamadas.append((texto, voz, velocidad))
            if texto == 'lento':  # cuenta cuántos pedidos están dentro del motor a la vez
                with cls.cerrojo:
                    cls.dentro += 1
                    cls.max_dentro = max(cls.max_dentro, cls.dentro)
                time.sleep(0.3)
                with cls.cerrojo:
                    cls.dentro -= 1
            if texto == 'falla':
                raise RuntimeError('boom')
            if texto == 'mudo':
                return []
            return [0.1] * 24000

        cls.s = crear_servidor(motor, 'secreta', host='127.0.0.1', puerto=0)
        cls.url = f'http://127.0.0.1:{cls.s.server_address[1]}'
        threading.Thread(target=cls.s.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.s.shutdown()
        cls.s.server_close()

    def pedir(self, ruta, cuerpo=None, llave='secreta', metodo='POST'):
        datos = None if cuerpo is None else (cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo).encode())
        r = urllib.request.Request(self.url + ruta, data=datos, method=metodo)
        if llave:
            r.add_header('x-voz-key', llave)
        try:
            with urllib.request.urlopen(r, timeout=10) as res:
                return res.status, dict(res.headers), res.read()
        except urllib.error.HTTPError as e:
            return e.code, dict(e.headers), e.read()

    def test_salud_sin_llave(self):
        c, _, b = self.pedir('/salud', metodo='GET', llave=None)
        self.assertEqual(c, 200)
        self.assertEqual(json.loads(b)['voces'], list(VOCES))

    def test_hablar_sin_llave_401_y_no_llama_al_motor(self):
        antes = len(self.llamadas)
        c, _, _ = self.pedir('/hablar', {'texto': 'Hola', 'voz': 'em_alex'}, llave=None)
        self.assertEqual(c, 401)
        c, _, _ = self.pedir('/hablar', {'texto': 'Hola', 'voz': 'em_alex'}, llave='otra')
        self.assertEqual(c, 401)
        self.assertEqual(len(self.llamadas), antes)

    def test_hablar_bien(self):
        c, h, b = self.pedir('/hablar', {'texto': 'Hola   ahí', 'voz': 'ef_dora', 'velocidad': 0.9})
        self.assertEqual(c, 200)
        self.assertEqual(h['content-type'], 'audio/wav')
        self.assertEqual(h['x-duracion-s'], '1.0')
        self.assertEqual(b[:4], b'RIFF')
        self.assertEqual(self.llamadas[-1], ('Hola ahí', 'ef_dora', 0.9))

    def test_pedido_malo_400(self):
        c, _, b = self.pedir('/hablar', {'texto': 'Hola', 'voz': 'nadie'})
        self.assertEqual(c, 400)
        self.assertIn('voz desconocida', json.loads(b)['error'])
        c, _, _ = self.pedir('/hablar', b'no es json')
        self.assertEqual(c, 400)

    def test_cuerpo_grande_413(self):
        c, _, _ = self.pedir('/hablar', b'x' * (LIMITES['cuerpo_max_bytes'] + 10))
        self.assertEqual(c, 413)

    def test_motor_falla_500_y_sigue_vivo(self):
        c, _, b = self.pedir('/hablar', {'texto': 'falla', 'voz': 'em_alex'})
        self.assertEqual(c, 500)
        self.assertIn('RuntimeError', json.loads(b)['error'])
        c, _, _ = self.pedir('/hablar', {'texto': 'mudo', 'voz': 'em_alex'})
        self.assertEqual(c, 500)
        c, _, _ = self.pedir('/salud', metodo='GET')
        self.assertEqual(c, 200)

    def test_un_pedido_a_la_vez_en_el_motor(self):
        hilos = [threading.Thread(target=self.pedir, args=('/hablar', {'texto': 'lento', 'voz': 'em_alex'})) for _ in range(3)]
        for h in hilos:
            h.start()
        for h in hilos:
            h.join()
        self.assertEqual(self.max_dentro, 1)

    def test_ruta_desconocida_404(self):
        self.assertEqual(self.pedir('/otra', {'texto': 'Hola', 'voz': 'em_alex'})[0], 404)
        self.assertEqual(self.pedir('/otra', metodo='GET')[0], 404)


if __name__ == '__main__':
    unittest.main()
