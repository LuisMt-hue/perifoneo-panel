import unittest

from georef import encuadrar, revisar


class Encuadre(unittest.TestCase):
    def test_caja_vertical_se_ensancha(self):
        x0, y0, x1, y1 = encuadrar([(0, 0), (100, 400)], 1.6, 0.1)
        self.assertAlmostEqual((x1 - x0) / (y1 - y0), 1.6)
        self.assertAlmostEqual(y1 - y0, 480)
        self.assertAlmostEqual((x0 + x1) / 2, 50)

    def test_caja_ancha_crece_en_alto(self):
        x0, y0, x1, y1 = encuadrar([(0, 0), (400, 100)], 1.6, 0.1)
        self.assertAlmostEqual((x1 - x0) / (y1 - y0), 1.6)
        self.assertAlmostEqual(x1 - x0, 480)


class Revisar(unittest.TestCase):
    def test_completo(self):
        revisar('d', ['02', '01'], 2)

    def test_repetido(self):
        with self.assertRaisesRegex(ValueError, 'repetido'):
            revisar('d', ['01', '01'], 2)

    def test_faltante(self):
        with self.assertRaisesRegex(ValueError, 'falta.*02'):
            revisar('d', ['01'], 2)


if __name__ == '__main__':
    unittest.main()
