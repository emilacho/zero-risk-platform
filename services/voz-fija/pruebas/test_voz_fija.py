"""Pruebas de `voz-fija` SIN el motor real (biblioteca estándar: corren sin torch con `python -m unittest`)."""
import json
import struct
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from voz_fija.cola import Cola
from voz_fija.logica import CLAVE, FRECUENCIA, LIMITES, VOCES, a_wav, autorizado, duracion_s, leer_json, validar_pedido
from voz_fija.servidor import crear_servidor

AQUI = Path(__file__).resolve().parent.parent


def pedido(clave='p1', texto='Hola desde Guayaquil', voz='cb_locutor_grave'):
    p, e = validar_pedido({'clave': clave, 'texto': texto, 'voz': voz})
    assert e is None, e
    return p


class Llave(unittest.TestCase):
    def test_sin_llave_configurada_nadie_pasa(self):
        self.assertFalse(autorizado('x', None))
        self.assertFalse(autorizado('x', ''))

    def test_sin_llave_recibida_o_distinta_no_pasa(self):
        self.assertFalse(autorizado(None, 'secreta'))
        self.assertFalse(autorizado('secretA', 'secreta'))
        self.assertFalse(autorizado('secreta-mas', 'secreta'))

    def test_llave_igual_pasa(self):
        self.assertTrue(autorizado('secreta', 'secreta'))


class Pedido(unittest.TestCase):
    def test_pedido_bueno_y_espacios(self):
        p, e = validar_pedido({'clave': 'enc:1:p2', 'texto': '  Hola   mundo ', 'voz': 'cb_mujer_calma'})
        self.assertIsNone(e)
        self.assertEqual((p.clave, p.texto, p.voz), ('enc:1:p2', 'Hola mundo', 'cb_mujer_calma'))

    def test_las_cuatro_voces_tienen_su_muestra_en_la_imagen(self):
        self.assertEqual(sorted(VOCES), ['cb_hombre_energico', 'cb_locutor_grave', 'cb_mujer_alegre', 'cb_mujer_calma'])
        for v, archivo in VOCES.items():
            ruta = AQUI / 'muestras' / archivo
            self.assertTrue(ruta.is_file(), v)
            self.assertEqual(ruta.read_bytes()[:4], b'RIFF', v)

    def test_rechazos(self):
        largo = 'a' * (LIMITES['texto_max_caracteres'] + 1)
        casos = [
            ([], 'objeto JSON'),
            ({'texto': 'x', 'voz': 'cb_locutor_grave'}, '`clave`'),
            ({'clave': '', 'texto': 'x', 'voz': 'cb_locutor_grave'}, '`clave`'),
            ({'clave': 'a/b', 'texto': 'x', 'voz': 'cb_locutor_grave'}, '`clave`'),
            ({'clave': 'k' * 201, 'texto': 'x', 'voz': 'cb_locutor_grave'}, '`clave`'),
            ({'clave': 'k', 'texto': '   ', 'voz': 'cb_locutor_grave'}, 'falta `texto`'),
            ({'clave': 'k', 'texto': 3, 'voz': 'cb_locutor_grave'}, 'falta `texto`'),
            ({'clave': 'k', 'texto': largo, 'voz': 'cb_locutor_grave'}, 'pasa de 600'),
            ({'clave': 'k', 'texto': 'x', 'voz': 'em_alex'}, 'voz desconocida'),
            ({'clave': 'k', 'texto': 'x', 'voz': '__class__'}, 'voz desconocida'),
            ({'clave': 'k', 'texto': 'x'}, 'voz desconocida'),
        ]
        for cuerpo, motivo in casos:
            p, e = validar_pedido(cuerpo)
            self.assertIsNone(p, cuerpo)
            self.assertIn(motivo, e, cuerpo)

    def test_el_tope_justo_pasa(self):
        p, e = validar_pedido({'clave': 'k', 'texto': 'a' * LIMITES['texto_max_caracteres'], 'voz': 'cb_mujer_alegre'})
        self.assertIsNone(e)
        p, e = validar_pedido({'clave': 'k' * 200, 'texto': 'x', 'voz': 'cb_mujer_alegre'})
        self.assertIsNone(e)

    def test_clave_solo_caracteres_seguros(self):
        for bien in ('a', 'enc:abc-1_2.p3', 'A9'):
            self.assertTrue(CLAVE.match(bien), bien)
        for mal in ('a b', 'a/b', 'a?b', '../x', 'ñ', 'a\nb'):
            self.assertIsNone(CLAVE.match(mal), mal)

    def test_json(self):
        self.assertEqual(leer_json(b'{"a": 1}'), ({'a': 1}, None))
        self.assertEqual(leer_json(b'no')[1], 'el cuerpo no es JSON')
        self.assertEqual(leer_json(b'\xff')[1], 'el cuerpo no es JSON')
        self.assertEqual(leer_json(b' ' * (LIMITES['cuerpo_max_bytes'] + 1))[1], 'cuerpo demasiado grande')


class Wav(unittest.TestCase):
    def test_cabecera_y_recorte(self):
        w = a_wav([0.0, 1.0, -1.0, 2.0, -2.0])
        self.assertEqual(w[:4], b'RIFF')
        self.assertEqual(w[8:12], b'WAVE')
        self.assertEqual(struct.unpack('<I', w[24:28])[0], FRECUENCIA)
        self.assertEqual(struct.unpack('<I', w[40:44])[0], 10)
        self.assertEqual(struct.unpack('<5h', w[44:54]), (0, 32767, -32767, 32767, -32767))
        self.assertEqual(duracion_s(FRECUENCIA * 3), 3.0)


class MotorFalso:
    """devuelve 0,5 s de audio; puede fallar o tardar; recuerda lo que leyó"""

    def __init__(self, falla=False, muestras=None, espera=None):
        self.falla, self.muestras, self.espera, self.leidos = falla, muestras, espera, []

    def __call__(self, texto, voz):
        self.leidos.append((texto, voz))
        if self.espera is not None:
            self.espera.wait(5)
        if self.falla:
            raise ValueError('roto')
        return self.muestras if self.muestras is not None else [0.1] * (FRECUENCIA // 2)


class ColaDeLocuciones(unittest.TestCase):
    def test_pedir_generar_recoger(self):
        m = MotorFalso()
        c = Cola(m)
        codigo, e = c.pedir(pedido())
        self.assertEqual((codigo, e['estado'], e['delante']), (202, 'en_cola', 0))
        self.assertIsNone(c.audio('p1'))
        self.assertTrue(c.atender_uno(esperar=False))
        e = c.estado('p1')
        self.assertEqual((e['estado'], e['duracion_s']), ('listo', 0.5))
        self.assertIn('ms', e)
        wav, dur = c.audio('p1')
        self.assertEqual((wav[:4], dur), (b'RIFF', 0.5))
        self.assertEqual(m.leidos, [('Hola desde Guayaquil', 'cb_locutor_grave')])

    def test_idempotente_por_clave(self):
        m = MotorFalso()
        c = Cola(m)
        c.pedir(pedido())
        c.atender_uno(esperar=False)
        codigo, e = c.pedir(pedido())
        self.assertEqual((codigo, e['estado']), (202, 'listo'))
        self.assertFalse(c.atender_uno(esperar=False))
        self.assertEqual(len(m.leidos), 1)

    def test_misma_clave_otro_texto_u_otra_voz_es_conflicto(self):
        c = Cola(MotorFalso())
        c.pedir(pedido())
        self.assertEqual(c.pedir(pedido(texto='otro texto'))[0], 409)
        self.assertEqual(c.pedir(pedido(voz='cb_mujer_alegre'))[0], 409)
        self.assertEqual(c.estado('p1')['voz'], 'cb_locutor_grave')

    def test_un_fallo_se_anota_y_pedirlo_otra_vez_reintenta(self):
        m = MotorFalso(falla=True)
        c = Cola(m)
        c.pedir(pedido())
        c.atender_uno(esperar=False)
        e = c.estado('p1')
        self.assertEqual((e['estado'], e['error']), ('fallo', 'el motor no pudo hablar (ValueError)'))
        self.assertIsNone(c.audio('p1'))
        m.falla = False
        codigo, e = c.pedir(pedido())
        self.assertEqual((codigo, e['estado']), (202, 'en_cola'))
        self.assertNotIn('error', e)
        c.atender_uno(esperar=False)
        self.assertEqual(c.estado('p1')['estado'], 'listo')

    def test_audio_vacio_es_un_fallo(self):
        c = Cola(MotorFalso(muestras=[]))
        c.pedir(pedido())
        c.atender_uno(esperar=False)
        self.assertEqual(c.estado('p1')['error'], 'el motor no devolvió audio')

    def test_por_orden_de_llegada_y_cuantos_hay_delante(self):
        m = MotorFalso()
        c = Cola(m)
        for i in (1, 2, 3):
            c.pedir(pedido(clave=f'p{i}', texto=f'texto {i}'))
        self.assertEqual([c.estado(f'p{i}')['delante'] for i in (1, 2, 3)], [0, 1, 2])
        c.atender_uno(esperar=False)
        self.assertEqual([c.estado(f'p{i}')['delante'] for i in (2, 3)], [0, 1])
        c.atender_uno(esperar=False)
        c.atender_uno(esperar=False)
        self.assertEqual([t for t, _ in m.leidos], ['texto 1', 'texto 2', 'texto 3'])

    def test_lo_que_se_genera_cuenta_como_delante(self):
        espera = threading.Event()
        c = Cola(MotorFalso(espera=espera))
        c.pedir(pedido(clave='a'))
        h = threading.Thread(target=lambda: c.atender_uno(esperar=False))
        h.start()
        for _ in range(100):
            if c.estado('a')['estado'] == 'generando':
                break
            time.sleep(0.01)
        self.assertEqual(c.estado('a')['estado'], 'generando')
        c.pedir(pedido(clave='b'))
        self.assertEqual(c.estado('b')['delante'], 1)
        espera.set()
        h.join(5)

    def test_cola_llena_429(self):
        c = Cola(MotorFalso())
        for i in range(LIMITES['cola_max']):
            self.assertEqual(c.pedir(pedido(clave=f'p{i}'))[0], 202)
        codigo, e = c.pedir(pedido(clave='uno-mas'))
        self.assertEqual(codigo, 429)
        self.assertIn('cola está llena', e['error'])
        # la clave que ya existe se sigue contestando aunque la cola esté llena
        self.assertEqual(c.pedir(pedido(clave='p0'))[0], 202)

    def test_se_olvidan_los_terminados_mas_viejos(self):
        reloj = [0.0]
        c = Cola(MotorFalso(), reloj=lambda: reloj[0])
        total = LIMITES['guardados_max'] + 2
        for i in range(total):
            reloj[0] += 1
            c.pedir(pedido(clave=f'p{i}'))
            c.atender_uno(esperar=False)
        self.assertIsNone(c.estado('p0'))
        self.assertIsNone(c.estado('p1'))
        self.assertEqual(c.estado('p2')['estado'], 'listo')
        self.assertEqual(c.estado(f'p{total - 1}')['estado'], 'listo')

    def test_el_trabajador_atiende_solo(self):
        c = Cola(MotorFalso())
        c.arrancar_trabajador()
        c.pedir(pedido())
        for _ in range(200):
            if c.estado('p1')['estado'] == 'listo':
                break
            time.sleep(0.01)
        self.assertEqual(c.estado('p1')['estado'], 'listo')


class Servidor(unittest.TestCase):
    def setUp(self):
        self.motor = MotorFalso()
        self.cola = Cola(self.motor)
        self.srv = crear_servidor(self.cola, 'k', host='127.0.0.1', puerto=0)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.base = f'http://127.0.0.1:{self.srv.server_address[1]}'

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()

    def pedirle(self, metodo, ruta, cuerpo=None, llave='k', crudo=None, cabeceras=None):
        datos = crudo if crudo is not None else (json.dumps(cuerpo).encode() if cuerpo is not None else None)
        h = {'content-type': 'application/json', **({'x-voz-key': llave} if llave else {}), **(cabeceras or {})}
        r = urllib.request.Request(self.base + ruta, data=datos, method=metodo, headers=h)
        try:
            with urllib.request.urlopen(r, timeout=5) as resp:
                return resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            return e.code, e.headers, e.read()

    def test_salud_sin_llave(self):
        s, _, b = self.pedirle('GET', '/salud', llave=None)
        self.assertEqual((s, json.loads(b)), (200, {'ok': True, 'voces': list(VOCES)}))

    def test_todo_lo_demas_pide_llave(self):
        for metodo, ruta, cuerpo in (('POST', '/pedir', {'clave': 'a', 'texto': 'x', 'voz': 'cb_locutor_grave'}), ('GET', '/estado/a', None), ('GET', '/audio/a', None)):
            for llave in (None, 'mala'):
                s, _, _ = self.pedirle(metodo, ruta, cuerpo, llave=llave)
                self.assertEqual(s, 401, (metodo, ruta, llave))
        self.assertEqual(len(self.motor.leidos), 0)

    def test_el_camino_entero(self):
        s, _, b = self.pedirle('POST', '/pedir', {'clave': 'enc:1:p1', 'texto': 'Hola', 'voz': 'cb_mujer_alegre'})
        self.assertEqual((s, json.loads(b)['estado']), (202, 'en_cola'))
        s, _, b = self.pedirle('GET', '/audio/enc:1:p1')
        self.assertEqual((s, json.loads(b)['estado']), (409, 'en_cola'))
        self.cola.atender_uno(esperar=False)
        s, _, b = self.pedirle('GET', '/estado/enc%3A1%3Ap1')
        self.assertEqual((s, json.loads(b)['estado']), (200, 'listo'))
        s, h, b = self.pedirle('GET', '/audio/enc:1:p1')
        self.assertEqual((s, h['content-type'], h['x-duracion-s'], b[:4]), (200, 'audio/wav', '0.5', b'RIFF'))

    def test_errores_del_servidor(self):
        self.assertEqual(self.pedirle('GET', '/estado/no-existe')[0], 404)
        self.assertEqual(self.pedirle('GET', '/audio/no-existe')[0], 404)
        self.assertEqual(self.pedirle('GET', '/estado/a%2Fb')[0], 400)
        self.assertEqual(self.pedirle('GET', '/otra')[0], 404)
        self.assertEqual(self.pedirle('POST', '/otra', {})[0], 404)
        self.assertEqual(self.pedirle('POST', '/pedir', crudo=b'no json')[0], 400)
        s, _, b = self.pedirle('POST', '/pedir', {'clave': 'a', 'texto': 'x', 'voz': 'em_alex'})
        self.assertEqual((s, 'voz desconocida' in json.loads(b)['error']), (400, True))
        self.pedirle('POST', '/pedir', {'clave': 'a', 'texto': 'x', 'voz': 'cb_mujer_calma'})
        self.assertEqual(self.pedirle('POST', '/pedir', {'clave': 'a', 'texto': 'y', 'voz': 'cb_mujer_calma'})[0], 409)

    def test_cuerpo_grande_se_rechaza_sin_leerlo(self):
        r = urllib.request.Request(self.base + '/pedir', data=b'{}', method='POST', headers={'x-voz-key': 'k', 'content-length': str(LIMITES['cuerpo_max_bytes'] + 1)})
        try:
            urllib.request.urlopen(r, timeout=5)
            self.fail('debía rechazar')
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 413)
        except (ConnectionError, urllib.error.URLError):
            pass  # el servidor cierra sin leer: también vale
        self.assertEqual(len(self.motor.leidos), 0)


if __name__ == '__main__':
    unittest.main()
