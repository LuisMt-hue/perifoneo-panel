import unittest

from georef import ajustar, aplicar, mercator, inversa, pegar


class Georef(unittest.TestCase):
    def test_mercator_ida_y_vuelta(self):
        lon, lat = inversa(mercator(-70.25, -17.99))
        self.assertAlmostEqual(lon, -70.25, 7)
        self.assertAlmostEqual(lat, -17.99, 7)

    def test_ajuste_exacto(self):
        px = [(0, 0), (100, 0), (0, 100), (50, 70)]
        mundo = [(1000 + 5 * x, 2000 - 5 * y) for x, y in px]
        m, errores = ajustar(px, mundo)
        self.assertLess(max(errores), 1e-6)
        x, y = aplicar(m, (10, 10))
        self.assertAlmostEqual(x, 1050, 6)
        self.assertAlmostEqual(y, 1950, 6)

    def test_ajuste_pide_tres_puntos(self):
        with self.assertRaises(ValueError):
            ajustar([(0, 0), (1, 1)], [(0, 0), (1, 1)])

    def test_pega_a_la_calle_cercana(self):
        calles = [[(0, 0), (100, 0)]]
        self.assertEqual(pegar((40, 10), calles, 35), (40, 0))

    def test_no_pega_si_esta_lejos(self):
        self.assertEqual(pegar((40, 80), [[(0, 0), (100, 0)]], 35), (40, 80))


if __name__ == '__main__':
    unittest.main()
