#!/usr/bin/env bash
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

if command -v mariadb >/dev/null 2>&1; then
  if ! mariadb -u pasteleria -ppasteleria -h 127.0.0.1 \
      -e "SELECT 1" pasteleria >/dev/null 2>&1; then
    echo "[demo] No se pudo conectar a la base pasteleria con el usuario pasteleria."
    echo "[demo] Inicia MariaDB/MySQL y revisa RUNNING_ON_ARCH_LINUX.md."
    exit 1
  fi
else
  echo "[demo] Cliente mariadb no encontrado; se omite la comprobación de la base."
fi

if [ ! -d node_modules ]; then
  echo "[demo] Instalando dependencias del frontend..."
  npm ci
fi

chmod +x backend/mvnw

echo "[demo] Iniciando backend MySQL en http://localhost:8080 ..."
(
  cd backend
  exec ./mvnw spring-boot:run
) &
BACKEND_PID=$!

limpiar() {
  kill "$BACKEND_PID" 2>/dev/null || true
}
trap limpiar EXIT INT TERM

echo "[demo] Iniciando frontend en http://localhost:3000 ..."
npm start
