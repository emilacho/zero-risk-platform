"""Pruebas de `voz-fija` SIN el motor real (biblioteca estándar: corren sin torch con `python -m unittest`)."""
import math
import os
import shutil
import socket
import io
import json
import struct
import wave
import threading
import time
import unittest
from unittest import mock
import urllib.error
import urllib.request
from pathlib import Path

from voz_fija.cola import Cola
from voz_fija.logica import CLAVE, EXPRESIONES, FRECUENCIA, IDIOMAS, LIMITES, RITMO_MAX, RITMO_MIN, VOCES, a_pcm, a_wav, autorizado, duracion_s, leer_json, validar_pedido, wav_de_pcm
from voz_fija.ritmo import argumentos_de_atempo, estirar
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

    def test_l6_de_cc6_los_tamanos_de_la_cabecera_son_los_del_audio(self):
        """🟡 l6 de CC6 · RIFF = 36 + datos y data = datos; `wave` (biblioteca estándar) lo abre con las muestras que se le dieron"""
        for n in (0, 1, 7, FRECUENCIA // 3):
            w = a_wav([0.25] * n)
            self.assertEqual(len(w), 44 + 2 * n, n)
            self.assertEqual(struct.unpack('<I', w[4:8])[0], 36 + 2 * n, n)
            self.assertEqual(w[36:40], b'data', n)
            self.assertEqual(struct.unpack('<I', w[40:44])[0], 2 * n, n)
            with wave.open(io.BytesIO(w)) as leido:
                self.assertEqual((leido.getnchannels(), leido.getsampwidth(), leido.getframerate(), leido.getnframes()), (1, 2, FRECUENCIA, n), n)


class MotorFalso:
    """devuelve 0,5 s de audio; puede fallar o tardar; recuerda lo que leyó"""

    def __init__(self, falla=False, muestras=None, espera=None):
        self.falla, self.muestras, self.espera, self.leidos = falla, muestras, espera, []

    def __call__(self, texto, voz, idioma='es', exaggeration=0.5):
        self.leidos.append((texto, voz))
        self.ajustes = getattr(self, 'ajustes', []) + [(idioma, exaggeration)]
        if self.espera is not None:
            self.espera.wait(5)
        if self.falla:
            raise ValueError('roto')
        return self.muestras if self.muestras is not None else [0.1] * (FRECUENCIA // 2)


class ControlesDeLaVoz(unittest.TestCase):
    """22-dic · S4-16 (b) · idioma y expresión del pedido; sin ellos, lo de siempre"""

    def test_sin_los_campos_es_lo_de_siempre(self):
        p, e = validar_pedido({'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma'})
        self.assertIsNone(e)
        self.assertEqual((p.idioma, p.expresion), ('es', 'media'))
        m = MotorFalso()
        c = Cola(m)
        c.pedir(p)
        c.atender_uno(esperar=False)
        self.assertEqual(m.ajustes, [('es', 0.5)])

    def test_los_23_idiomas_de_chatterbox_y_las_tres_expresiones(self):
        self.assertEqual(len(IDIOMAS), 23)
        self.assertEqual(EXPRESIONES, {'sobria': 0.3, 'media': 0.5, 'viva': 0.7})
        p, e = validar_pedido({'clave': 'k', 'texto': 'Hello', 'voz': 'cb_mujer_calma', 'idioma': 'en', 'expresion': 'viva'})
        self.assertIsNone(e)
        m = MotorFalso()
        c = Cola(m)
        c.pedir(p)
        c.atender_uno(esperar=False)
        self.assertEqual(m.ajustes, [('en', 0.7)])
        self.assertEqual((c.estado('k')['idioma'], c.estado('k')['expresion']), ('en', 'viva'))

    def test_lo_que_no_se_entiende_se_rechaza(self):
        for extra, motivo in (({'idioma': 'xx'}, 'idioma desconocido'), ({'idioma': 'ES'}, 'idioma desconocido'), ({'idioma': None}, 'idioma desconocido'),
                              ({'expresion': 'alegre'}, 'expresión desconocida'), ({'expresion': 0.7}, 'expresión desconocida')):
            p, e = validar_pedido({'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma', **extra})
            self.assertIsNone(p, extra)
            self.assertIn(motivo, e, extra)

    def test_misma_clave_otro_idioma_u_otra_expresion_es_conflicto(self):
        c = Cola(MotorFalso())
        base = {'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma'}
        c.pedir(validar_pedido(base)[0])
        self.assertEqual(c.pedir(validar_pedido({**base, 'idioma': 'en'})[0])[0], 409)
        self.assertEqual(c.pedir(validar_pedido({**base, 'expresion': 'sobria'})[0])[0], 409)
        self.assertEqual(c.pedir(validar_pedido({**base, 'idioma': 'es', 'expresion': 'media'})[0])[0], 202)


class Ritmo(unittest.TestCase):
    """22-dic · S4-16 (b) · Lenovo 18:55Z · el ritmo, DESPUÉS de generar, con `atempo` (velocidad sin tono), solo 0,9–1,1"""

    def cola(self, salida=None, falla=False):
        self.vistos = []

        def estirar_falso(pcm, ritmo):
            self.vistos.append((pcm, ritmo))
            if falla:
                raise RuntimeError('ffmpeg roto')
            return pcm[: len(pcm) // 2] if salida is None else salida
        return Cola(MotorFalso(), estirar=estirar_falso)

    def pide(self, c, **extra):
        p, e = validar_pedido({'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma', **extra})
        self.assertIsNone(e, extra)
        c.pedir(p)
        c.atender_uno(esperar=False)
        return c.estado('k')

    def test_sin_ritmo_no_se_toca_el_audio(self):
        c = self.cola()
        v = self.pide(c)
        self.assertEqual(self.vistos, [])
        self.assertEqual((v['estado'], v['ritmo'], v['duracion_s']), ('listo', 1.0, 0.5))
        self.assertEqual(c.audio('k'), (a_wav([0.1] * (FRECUENCIA // 2)), 0.5))

    def test_con_ritmo_se_estira_lo_generado_y_sale_eso(self):
        c = self.cola()
        v = self.pide(c, ritmo=1.1)
        pcm = a_pcm([0.1] * (FRECUENCIA // 2))
        self.assertEqual(self.vistos, [(pcm, 1.1)])
        self.assertEqual((v['estado'], v['ritmo'], v['duracion_s']), ('listo', 1.1, 0.25))
        self.assertEqual(c.audio('k'), (wav_de_pcm(pcm[: len(pcm) // 2]), 0.25))

    def test_si_el_ritmo_falla_la_locucion_falla(self):
        for salida, falla, motivo in ((None, True, 'no se pudo aplicar el ritmo (RuntimeError)'), (b'', False, 'el ritmo dejó el audio vacío')):
            v = self.pide(self.cola(salida=salida, falla=falla), ritmo=0.9)
            self.assertEqual((v['estado'], v['error']), ('fallo', motivo))

    def test_solo_de_0_9_a_1_1_y_solo_numeros(self):
        self.assertEqual((RITMO_MIN, RITMO_MAX), (0.9, 1.1))
        for r in (0.9, 1, 1.1):
            self.assertIsNone(validar_pedido({'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma', 'ritmo': r})[1], r)
        for r in (0.89, 1.11, 1.3, True, '1.0', None):
            p, e = validar_pedido({'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma', 'ritmo': r})
            self.assertIsNone(p, r)
            self.assertIn('el ritmo va de 0.9 a 1.1', e, r)

    def test_misma_clave_otro_ritmo_es_conflicto(self):
        c = Cola(MotorFalso(), estirar=lambda pcm, r: pcm)
        base = {'clave': 'k', 'texto': 'Hola', 'voz': 'cb_mujer_calma'}
        c.pedir(validar_pedido(base)[0])
        self.assertEqual(c.pedir(validar_pedido({**base, 'ritmo': 1.1})[0])[0], 409)
        self.assertEqual(c.pedir(validar_pedido({**base, 'ritmo': 1})[0])[0], 202)

    def test_los_argumentos_de_ffmpeg(self):
        a = argumentos_de_atempo(1.1)
        self.assertEqual(a[a.index('-af') + 1], 'atempo=1.1000')
        self.assertEqual(a.count('s16le'), 2)
        self.assertEqual(a.count(str(FRECUENCIA)), 2)
        self.assertEqual((a[a.index('-i') + 1], a[-1]), ('pipe:0', 'pipe:1'))
        for r in (0.89, 1.11):
            with self.assertRaises(ValueError):
                argumentos_de_atempo(r)

    def test_y14_de_cc6_ffmpeg_que_falla_lanza_aunque_deje_audio_a_medias(self):
        """🟡 y14 de CC6: un ffmpeg que sale con error y deja un pedazo NO da una locución cortada; lanza y la cola la anota como fallo"""
        Salida = lambda codigo, audio: mock.Mock(returncode=codigo, stdout=audio, stderr=b'')
        with mock.patch('voz_fija.ritmo.subprocess.run', return_value=Salida(1, b'\x01\x00' * 100)):
            with self.assertRaises(RuntimeError):
                estirar(b'\x00\x00' * 400, 1.1)
        with mock.patch('voz_fija.ritmo.subprocess.run', return_value=Salida(0, b'')):
            with self.assertRaises(RuntimeError):
                estirar(b'\x00\x00' * 400, 1.1)
        with mock.patch('voz_fija.ritmo.subprocess.run', return_value=Salida(0, b'\x01\x00' * 100)) as run:
            self.assertEqual(estirar(b'\x00\x00' * 400, 1.1, 'ffmpeg-fijo'), b'\x01\x00' * 100)
        self.assertEqual(run.call_args.args[0][0], 'ffmpeg-fijo')
        self.assertEqual(run.call_args.kwargs['input'], b'\x00\x00' * 400)
        # por la cola: el pedazo no sale como locución lista
        with mock.patch('voz_fija.ritmo.subprocess.run', return_value=Salida(1, b'\x01\x00' * 100)):
            v = self.pide(Cola(MotorFalso()), ritmo=1.1)
        self.assertEqual((v['estado'], v['error']), ('fallo', 'no se pudo aplicar el ritmo (RuntimeError)'))

    def test_la_imagen_trae_ffmpeg_con_atempo_y_no_lo_purga(self):
        """sin ffmpeg en la imagen, todo pedido con ritmo fallaría en Railway"""
        d = (AQUI / 'Dockerfile').read_text(encoding='utf-8')
        final = d[d.rindex('FROM '):]
        self.assertRegex(final, r'apt-get install -y --no-install-recommends [^;]* ffmpeg')
        self.assertRegex(final, r'apt-mark manual [^;]* ffmpeg')
        self.assertLess(final.index('apt-mark manual'), final.index('apt-get purge'))
        self.assertIn('ffmpeg -hide_banner -filters | grep -q atempo', final)

    @unittest.skipUnless(os.environ.get('VOZ_FIJA_FFMPEG') or shutil.which('ffmpeg'), 'sin ffmpeg (en la imagen sí está)')
    def test_medido_con_ffmpeg_real_cambia_la_duracion_y_no_el_tono(self):
        """un tono de 220 Hz de 2 s: a 1,1 dura 2/1,1 s y sigue en 220 Hz (cruces por cero); a 0,9, 2/0,9 s"""
        seg = 2
        tono = [0.5 * math.sin(2 * math.pi * 220 * i / FRECUENCIA) for i in range(seg * FRECUENCIA)]
        for r in (0.9, 1.1):
            fuera = estirar(a_pcm(tono), r, os.environ.get('VOZ_FIJA_FFMPEG'))
            m = struct.unpack(f'<{len(fuera) // 2}h', fuera)
            self.assertAlmostEqual(len(m) / FRECUENCIA, seg / r, delta=0.03, msg=r)
            medio = m[len(m) // 4: 3 * len(m) // 4]
            cruces = sum(1 for a, b in zip(medio, medio[1:]) if (a < 0) != (b < 0))
            self.assertAlmostEqual(cruces / 2 / (len(medio) / FRECUENCIA), 220, delta=4, msg=r)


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

    def test_w2_de_cc6_un_fallo_de_torch_no_tumba_al_trabajador(self):
        """🟡 w2 de CC6 · torch lanza RuntimeError (memoria) u otras: el trabajo queda en `fallo` y el siguiente pedido se genera"""

        class FalloPropio(Exception):
            pass

        for excepcion in (RuntimeError('CUDA/CPU sin memoria'), MemoryError(), FalloPropio('x')):
            leidos = []

            def motor(texto, voz, idioma='es', exaggeration=0.5, e=excepcion):
                leidos.append(texto)
                if texto == 'rompe':
                    raise e
                return [0.1] * (FRECUENCIA // 2)

            c = Cola(motor)
            c.arrancar_trabajador()
            c.pedir(pedido(clave='a', texto='rompe'))
            c.pedir(pedido(clave='b', texto='sigue'))
            for _ in range(300):
                if c.estado('b')['estado'] == 'listo':
                    break
                time.sleep(0.01)
            nombre = type(excepcion).__name__
            self.assertEqual(c.estado('a'), {'clave': 'a', 'estado': 'fallo', 'voz': 'cb_locutor_grave', 'idioma': 'es', 'expresion': 'media', 'ritmo': 1.0, 'ms': c.estado('a')['ms'], 'error': f'el motor no pudo hablar ({nombre})'}, nombre)
            self.assertEqual(c.estado('b')['estado'], 'listo', nombre)
            self.assertEqual(leidos, ['rompe', 'sigue'], nombre)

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

    def test_sin_llave_el_cuerpo_se_lee_y_se_contesta_401_limpio(self):
        """contestar 401 con el cuerpo sin leer cortaba la conexión mientras el cliente todavía lo mandaba (en Windows, 2 de cada 5 corridas)"""
        cuerpo = {'clave': 'a', 'texto': 'x' * 500, 'voz': 'cb_locutor_grave'}
        for i in range(40):
            for llave in (None, 'mala'):
                s, _, b = self.pedirle('POST', '/pedir', cuerpo, llave=llave)
                self.assertEqual((s, json.loads(b)), (401, {'error': 'no autorizado'}), (i, llave))
            s, _, _ = self.pedirle('POST', '/otra', cuerpo)
            self.assertEqual(s, 404, i)
        self.assertEqual(len(self.motor.leidos), 0)

    def test_sin_llave_el_servidor_espera_el_cuerpo_antes_de_contestar(self):
        """lo mismo, sin azar: el cliente manda la cabecera y DESPUÉS el cuerpo. El servidor no contesta hasta tener el cuerpo entero;
        si contestara (y cerrara) antes, el cuerpo que el cliente manda después choca con una conexión cerrada"""
        cuerpo = json.dumps({'clave': 'a', 'texto': 'hola', 'voz': 'cb_locutor_grave'}).encode()
        cabecera = (f'POST /pedir HTTP/1.1\r\nHost: x\r\nx-voz-key: mala\r\ncontent-type: application/json\r\ncontent-length: {len(cuerpo)}\r\n\r\n').encode()
        with socket.create_connection(('127.0.0.1', self.srv.server_address[1]), timeout=5) as s:
            s.sendall(cabecera)
            s.settimeout(0.5)
            with self.assertRaises(socket.timeout, msg='contestó sin haber leído el cuerpo'):
                s.recv(65536)
            s.settimeout(5)
            s.sendall(cuerpo)
            recibido = b''
            while True:
                trozo = s.recv(65536)
                if not trozo:
                    break
                recibido += trozo
        self.assertIn(b' 401 ', recibido.split(b'\r\n', 1)[0])
        self.assertTrue(recibido.endswith(json.dumps({'error': 'no autorizado'}, ensure_ascii=False).encode()))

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
