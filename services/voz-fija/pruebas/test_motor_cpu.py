"""El motor carga los pesos en CPU aunque el archivo se haya guardado en GPU (10-dic · Railway, despliegue 29eb28fc).
Sin torch ni chatterbox de verdad: se reemplazan por módulos falsos (solo biblioteca estándar), como el resto de las pruebas."""
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock


class TorchFalso(types.ModuleType):
    def __init__(self):
        super().__init__('torch')
        self.llamadas = []
        self.hilos = None

    def load(self, *a, **k):
        self.llamadas.append(k)
        return {}

    def device(self, nombre):
        return ('device', nombre)

    def set_num_threads(self, n):
        self.hilos = n

    def manual_seed(self, s):
        pass


def modulos_falsos(torch, carga_original, al_cargar=None):
    perth = types.ModuleType('perth')
    perth.PerthImplicitWatermarker = object
    mtl = types.ModuleType('chatterbox.mtl_tts')

    class Chatterbox:
        @staticmethod
        def from_local(ruta, dispositivo):
            # así lo hace chatterbox 0.1.4: torch.load(ckpt_dir / "s3gen.pt", weights_only=True), sin map_location
            torch.load(Path(ruta) / 's3gen.pt', weights_only=True)
            if al_cargar:
                al_cargar()
            return object()

    mtl.ChatterboxMultilingualTTS = Chatterbox
    paquete = types.ModuleType('chatterbox')
    paquete.mtl_tts = mtl
    return {'torch': torch, 'perth': perth, 'chatterbox': paquete, 'chatterbox.mtl_tts': mtl}


class MotorEnCpu(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        from voz_fija.logica import VOCES
        for archivo in VOCES.values():
            (Path(self.dir.name) / archivo).write_bytes(b'')

    def cargar(self, torch, al_cargar=None):
        original = torch.load
        with mock.patch.dict(sys.modules, modulos_falsos(torch, original, al_cargar)):
            import voz_fija.motor as motor
            with mock.patch.object(motor, 'MUESTRAS', Path(self.dir.name)):
                return motor.cargar_motor(), original

    def test_los_pesos_se_cargan_en_cpu(self):
        torch = TorchFalso()
        self.cargar(torch)
        self.assertEqual(len(torch.llamadas), 1)
        self.assertEqual(torch.llamadas[0].get('map_location'), ('device', 'cpu'))
        self.assertTrue(torch.llamadas[0].get('weights_only'))

    def test_despues_de_cargar_torch_load_queda_como_estaba(self):
        torch = TorchFalso()
        _, original = self.cargar(torch)
        self.assertEqual(torch.load, original)

    def test_si_la_carga_falla_torch_load_tambien_se_restaura(self):
        torch = TorchFalso()
        original = torch.load

        def romper():
            raise RuntimeError('pesos rotos')

        with self.assertRaises(RuntimeError):
            self.cargar(torch, romper)
        self.assertEqual(torch.load, original)


if __name__ == '__main__':
    unittest.main()
