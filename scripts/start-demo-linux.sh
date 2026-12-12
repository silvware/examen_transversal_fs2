#!/usr/bin/env bash
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"

if [ ! -d node_modules ]; then
  echo "[demo] Instalando dependencias del frontend..."
  npm ci
fi

chmod +x backend/mvnw

echo "[demo] Iniciando backend H2 en http://localhost:8080 ..."
(
  cd backend
  exec ./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
) &
BACKEND_PID=$!

limpiar() {
  kill "$BACKEND_PID" 2>/dev/null || true
}
trap limpiar EXIT INT TERM

echo "[demo] Iniciando frontend en http://localhost:3000 ..."
npm start
