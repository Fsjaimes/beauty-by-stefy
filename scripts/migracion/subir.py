#!/usr/bin/env python3
"""
Subida firmada de fotos migradas a Cloudinary (Tareas 12 y 12b).

- Lee credenciales de .dev.vars (y opcionalmente .env / .env.local para VITE_CLOUDINARY_CLOUD).
- Usa los mismos parámetros firmados que functions/api/firma-subida.js
  (allowed_formats, asset_folder=catalogo, invalidate=true, overwrite=true,
  public_id=catalogo/<CODIGO>, transformation=c_limit,w_2000,h_2000) con firma SHA-1.
- Reintentos con backoff exponencial y reanudación automática mediante archivo de estado.
- Modo --simular POR DEFECTO (no toca la red). Solo sube con --ejecutar.
"""

import argparse
import hashlib
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path


def cargar_archivo_env(ruta: Path) -> dict:
    valores = {}
    if not ruta.exists():
        return valores
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        k, v = linea.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k:
            valores[k] = v
    return valores


def cargar_credenciales(ruta_dev_vars: Path) -> dict:
    # Prioridad: variables de entorno del proceso > .dev.vars > .env.local > .env
    merged = {}
    raiz = ruta_dev_vars.parent
    for cand in (raiz / ".env", raiz / ".env.local", ruta_dev_vars):
        merged.update({k: v for k, v in cargar_archivo_env(cand).items() if v})
    for k in ("VITE_CLOUDINARY_CLOUD", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"):
        if os.environ.get(k):
            merged[k] = os.environ[k]

    cloud = merged.get("CLOUDINARY_CLOUD_NAME") or merged.get("VITE_CLOUDINARY_CLOUD") or ""
    api_key = merged.get("CLOUDINARY_API_KEY") or ""
    api_secret = merged.get("CLOUDINARY_API_SECRET") or ""
    return {
        "cloud_name": cloud,
        "api_key": api_key,
        "api_secret": api_secret,
    }


# Mismo contrato de parámetros que functions/api/firma-subida.js (verificado por test_subir.py)
CARPETA_CATALOGO = "catalogo"
FORMATOS_PERMITIDOS = "jpg,jpeg,png,webp,heic,heif"
TRANSFORMACION_ENTRANTE = "c_limit,w_2000,h_2000"


def construir_parametros_firma(codigo: str) -> dict:
    """Construye los parámetros firmados idénticos a construirParametrosFirma() en firma-subida.js."""
    codigo_limpio = codigo.strip().upper()
    return {
        "allowed_formats": FORMATOS_PERMITIDOS,
        "asset_folder": CARPETA_CATALOGO,
        "invalidate": "true",
        "overwrite": "true",
        "public_id": f"{CARPETA_CATALOGO}/{codigo_limpio}",
        "transformation": TRANSFORMACION_ENTRANTE,
    }


def firmar_parametros(params: dict, api_secret: str) -> str:
    """Genera firma SHA-1 según especificación de Cloudinary Upload API."""
    excluidos = {"file", "api_key", "resource_type", "cloud_name", "signature"}
    pares = sorted((k, str(v)) for k, v in params.items() if k not in excluidos and v is not None and v != "")
    cadena = "&".join(f"{k}={v}" for k, v in pares) + api_secret
    return hashlib.sha1(cadena.encode("utf-8")).hexdigest()


def codificar_multipart(campos: dict, campo_archivo: str, ruta_archivo: Path) -> tuple[bytes, str]:
    boundary = f"----AntigravityCloudinary{uuid.uuid4().hex}"
    partes = []
    for k, v in campos.items():
        partes.append(f"--{boundary}\r\n".encode("utf-8"))
        partes.append(f'Content-Disposition: form-data; name="{k}"\r\n\r\n'.encode("utf-8"))
        partes.append(f"{v}\r\n".encode("utf-8"))

    mime = mimetypes.guess_type(str(ruta_archivo))[0] or "image/jpeg"
    contenido = ruta_archivo.read_bytes()
    partes.append(f"--{boundary}\r\n".encode("utf-8"))
    partes.append(
        f'Content-Disposition: form-data; name="{campo_archivo}"; filename="{ruta_archivo.name}"\r\n'.encode("utf-8")
    )
    partes.append(f"Content-Type: {mime}\r\n\r\n".encode("utf-8"))
    partes.append(contenido)
    partes.append(b"\r\n")
    partes.append(f"--{boundary}--\r\n".encode("utf-8"))

    cuerpo = b"".join(partes)
    content_type = f"multipart/form-data; boundary={boundary}"
    return cuerpo, content_type


def subir_una_foto(
    ruta_foto: Path,
    codigo: str,
    creds: dict,
    reintentos: int = 3,
    timeout: int = 30,
) -> dict:
    url = f"https://api.cloudinary.com/v1_1/{creds['cloud_name']}/image/upload"
    ultimo_error = None

    for intento in range(1, reintentos + 1):
        ts = str(int(time.time()))
        params_firma = {
            **construir_parametros_firma(codigo),
            "timestamp": ts,
        }
        firma = firmar_parametros(params_firma, creds["api_secret"])
        campos = {
            **params_firma,
            "api_key": creds["api_key"],
            "signature": firma,
        }
        cuerpo, content_type = codificar_multipart(campos, "file", ruta_foto)
        req = urllib.request.Request(
            url,
            data=cuerpo,
            headers={"Content-Type": content_type},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data
        except urllib.error.HTTPError as e:
            detalle = e.read().decode("utf-8", errors="replace")[:300]
            ultimo_error = f"HTTP {e.code}: {detalle}"
            # No reintentar errores 4xx salvo 429 (rate limit)
            if 400 <= e.code < 500 and e.code != 429:
                raise RuntimeError(ultimo_error) from e
        except Exception as e:
            ultimo_error = str(e)

        if intento < reintentos:
            espera = 2 ** intento
            time.sleep(espera)

    raise RuntimeError(f"Falló tras {reintentos} intentos ({ultimo_error})")


def main():
    parser = argparse.ArgumentParser(
        description="Sube las fotos migradas a Cloudinary como catalogo/<CODIGO> (modo --simular por defecto)."
    )
    parser.add_argument("--fotos", default="migracion/salida/fotos", help="Carpeta con los archivos <CODIGO>.jpg")
    parser.add_argument("--env", default=".dev.vars", help="Ruta al archivo .dev.vars con credenciales")
    parser.add_argument("--estado", default="migracion/salida/subida_estado.json", help="Archivo JSON para reanudación")
    parser.add_argument("--reintentos", type=int, default=3, help="Reintentos por foto ante error transitorio")
    parser.add_argument("--limite", type=int, default=0, help="Limitar cantidad de fotos a procesar (0 = todas)")
    parser.add_argument("--forzar", action="store_true", help="Resubir incluso códigos ya marcados en el estado")
    modo = parser.add_mutually_exclusive_group()
    modo.add_argument("--simular", action="store_true", help="Modo simulación sin red (por defecto)")
    modo.add_argument("--ejecutar", action="store_true", help="Ejecuta la subida real a Cloudinary")
    args = parser.parse_args()

    ejecutar = bool(args.ejecutar)
    fotos_dir = Path(args.fotos)
    estado_path = Path(args.estado)
    dev_vars_path = Path(args.env)

    if not fotos_dir.exists():
        print(f"Error: no existe la carpeta de fotos {fotos_dir}", file=sys.stderr)
        sys.exit(1)

    archivos = sorted(fotos_dir.glob("*.jpg"))
    estado = {}
    if estado_path.exists():
        try:
            estado = json.loads(estado_path.read_text(encoding="utf-8"))
        except Exception:
            estado = {}

    pendientes = []
    saltadas = 0
    for f in archivos:
        codigo = f.stem
        if not args.forzar and codigo in estado:
            saltadas += 1
            continue
        pendientes.append((codigo, f))

    if args.limite > 0:
        pendientes = pendientes[: args.limite]

    total_bytes = sum(f.stat().st_size for _, f in pendientes)
    creds = cargar_credenciales(dev_vars_path)

    if not ejecutar:
        print("=== MODO SIMULACIÓN (sin conexión de red) ===")
        print(f"Carpeta de fotos   : {fotos_dir}")
        print(f"Total fotos .jpg   : {len(archivos)}")
        print(f"Ya subidas (estado): {saltadas}")
        print(f"Pendientes a subir : {len(pendientes)} ({total_bytes / (1024 * 1024):.2f} MB)")
        print(f"Archivo credenciales: {dev_vars_path} ({'encontrado' if dev_vars_path.exists() else 'no encontrado'})")
        print(f"  cloud_name : {'OK (' + creds['cloud_name'] + ')' if creds['cloud_name'] else 'FALTA (VITE_CLOUDINARY_CLOUD o CLOUDINARY_CLOUD_NAME)'}")
        print(f"  api_key    : {'OK' if creds['api_key'] else 'FALTA (CLOUDINARY_API_KEY)'}")
        print(f"  api_secret : {'OK' if creds['api_secret'] else 'FALTA (CLOUDINARY_API_SECRET)'}")
        print(f"Carpeta destino    : asset_folder={CARPETA_CATALOGO}")
        print(f"Parámetros firmados: allowed_formats={FORMATOS_PERMITIDOS}, asset_folder={CARPETA_CATALOGO}, invalidate=true, overwrite=true, public_id={CARPETA_CATALOGO}/<CODIGO>, transformation={TRANSFORMACION_ENTRANTE}")
        print("\nMuestra de operaciones que se ejecutarían:")
        for codigo, f in pendientes[:15]:
            kb = f.stat().st_size / 1024
            p = construir_parametros_firma(codigo)
            print(
                f"  [SIMULAR] {f.name:14s} ({kb:6.1f} KB) → "
                f"asset_folder={p['asset_folder']} public_id={p['public_id']} "
                f"(overwrite={p['overwrite']}, invalidate={p['invalidate']})"
            )
        if len(pendientes) > 15:
            print(f"  … y {len(pendientes) - 15} fotos más (hasta {pendientes[-1][0]}).")
        print("\nPara ejecutar la subida real, configura .dev.vars y corre con --ejecutar.")
        return

    # Validación estricta de credenciales antes de hacer cualquier petición
    faltantes = [k for k in ("cloud_name", "api_key", "api_secret") if not creds[k]]
    if faltantes:
        print(f"Error: faltan credenciales en {dev_vars_path}: {', '.join(faltantes)}", file=sys.stderr)
        sys.exit(1)

    t0 = time.time()
    subidas_ok = 0
    errores = []

    for idx, (codigo, f) in enumerate(pendientes, 1):
        public_id = f"{CARPETA_CATALOGO}/{codigo}"
        try:
            res = subir_una_foto(f, codigo, creds, reintentos=args.reintentos)
            estado[codigo] = {
                "public_id": res.get("public_id", public_id),
                "version": res.get("version"),
                "bytes": res.get("bytes"),
                "secure_url": res.get("secure_url"),
                "subido_en": int(time.time()),
            }
            subidas_ok += 1
            estado_path.parent.mkdir(parents=True, exist_ok=True)
            estado_path.write_text(json.dumps(estado, ensure_ascii=False, indent=2), encoding="utf-8")
            if idx % 25 == 0 or idx == len(pendientes):
                print(f"[{idx}/{len(pendientes)}] OK {public_id} (total subidas: {subidas_ok}, errores: {len(errores)})")
        except Exception as e:
            errores.append((codigo, str(e)))
            print(f"[{idx}/{len(pendientes)}] ERROR {public_id}: {e}", file=sys.stderr)

    elapsed = time.time() - t0
    print(f"\nFinalizado en {elapsed:.1f}s: subidas={subidas_ok}, saltadas={saltadas}, errores={len(errores)}.")
    if errores:
        sys.exit(2)


if __name__ == "__main__":
    main()
