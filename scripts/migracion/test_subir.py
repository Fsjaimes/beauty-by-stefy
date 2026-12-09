#!/usr/bin/env python3
"""
Pruebas unitarias y verificación cruzada de firma entre scripts/migracion/subir.py
y functions/api/firma-subida.js (generarFirmaCloudinary + construirParametrosFirma).
"""

import json
import subprocess
import unittest
from pathlib import Path

import subir


RAIZ = Path(__file__).resolve().parents[2]
FIRMA_JS = RAIZ / "functions" / "api" / "firma-subida.js"


def ejecutar_firma_js(codigo: str, timestamp: int, api_secret: str) -> dict:
    script = (
        f"import {{ construirParametrosFirma, generarFirmaCloudinary }} from {json.dumps(FIRMA_JS.as_uri())};"
        f"const params = construirParametrosFirma({json.dumps(codigo)});"
        f"const signature = await generarFirmaCloudinary({{ ...params, timestamp: {timestamp} }}, {json.dumps(api_secret)});"
        "console.log(JSON.stringify({ params, signature }));"
    )
    res = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(res.stdout)


class TestFirmaCruzadaCloudinary(unittest.TestCase):
    def test_vector_oficial_cloudinary(self):
        firma = subir.firmar_parametros(
            {
                "timestamp": 1315060510,
                "public_id": "sample_image",
                "eager": "w_400,h_300,c_pad|w_260,h_200,c_crop",
            },
            "abcd",
        )
        self.assertEqual(firma, "bfd09f95f331f558cbd1320e67aa8d488770583e")

    def test_coincide_con_vector_conocido_de_firma_subida_js(self):
        params = subir.construir_parametros_firma("LAB-001")
        self.assertEqual(params["asset_folder"], "catalogo")
        self.assertEqual(params["public_id"], "catalogo/LAB-001")
        firma = subir.firmar_parametros({**params, "timestamp": 1700000000}, "secreto-prueba")
        self.assertEqual(firma, "65e07e90829bf19f0b293ee6a615e0d41e8f9c54")

    def test_paridad_viva_con_functions_api_firma_subida_js(self):
        for codigo, ts, secret in [
            ("LAB-001", 1700000000, "secreto-prueba"),
            ("TON-001", 1735689600, "otro-secreto-2026"),
            ("BRO-115", 1767225600, "clave-larga-con-simbolos_!@#"),
        ]:
            esperado_js = ejecutar_firma_js(codigo, ts, secret)
            params_py = subir.construir_parametros_firma(codigo)
            firma_py = subir.firmar_parametros({**params_py, "timestamp": ts}, secret)

            self.assertEqual(params_py, esperado_js["params"])
            self.assertEqual(firma_py, esperado_js["signature"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
