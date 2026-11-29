#!/usr/bin/env bash
# El Chromium de Playwright y sus librerías del sistema, en un runner de GitHub, sin depender de que los espejos de apt
# contesten a la primera. Lo llaman todos los workflows que corren Playwright (lo vigila
# `scripts/__tests__/workflow-navegador.test.mjs`): antes eran seis copias de las mismas dos líneas y su comentario.
#
# Por qué existe (medido sobre las 500 ejecuciones de `ci` del 2026-10-20 al 2026-11-26). `--with-deps` hace un
# `apt-get update` y un `apt-get install` contra los espejos de Ubuntu, y eso tumbó jobs con el código ya verde:
#   · 2026-11-11, `main`: «Temporary failure resolving 'azure.archive.ubuntu.com'» en los diez jobs de e2e a la vez, y
#     `main` se quedó en rojo 24 horas, hasta el siguiente empujón;
#   · 2026-11-19, PR de Horarios: «503 Service Unavailable» de security.ubuntu.com en dos partes del Supervisor;
#   · 2026-10-26, PR de tipificaciones: una parte se quedó colgada en el `apt-get update` 116 minutos, hasta que alguien
#     canceló la ejecución.
# Ninguno era del cambio: el mismo commit, relanzado, o el siguiente pasaron en verde.
#
# Qué hace:
#   1. Quita los repos APT de Chrome y de Microsoft que trae el runner. De ellos no se instala nada (Playwright baja su
#      propio Chromium y `--with-deps` solo saca librerías de los repos de Ubuntu), pero `apt-get update` lee su índice,
#      y un índice desincronizado («Hash Sum mismatch», 2026-09-09) o un 403 (Microsoft, 2026-10-22) mataban el job.
#   2. Le dice a apt que reintente cada descarga y que no espere más de 30 s a un servidor que no contesta.
#   3. Lo intenta hasta tres veces, con 5 minutos como mucho cada vez (hoy tarda unos 20 s), esperando 30 y 60 s entre
#      intentos. Si las tres fallan, el job se pone rojo con un error que dice que es la red, no el código.
set -uo pipefail

sudo rm -f /etc/apt/sources.list.d/google-chrome.list /etc/apt/sources.list.d/microsoft-prod.*
printf '%s\n' 'Acquire::Retries "5";' 'Acquire::http::Timeout "30";' 'Acquire::https::Timeout "30";' \
  | sudo tee /etc/apt/apt.conf.d/80-sc-reintentos > /dev/null

# Las dos variables existen para el test de comportamiento, que lo corre sin esperas: en el CI valen lo de por defecto.
INTENTOS="${SC_INTENTOS_NAVEGADOR:-3}"
PAUSA="${SC_PAUSA_NAVEGADOR:-30}"
for intento in $(seq 1 "$INTENTOS"); do
  if timeout --kill-after=30 300 npx playwright install --with-deps chromium; then
    exit 0
  fi
  if [ "$intento" -lt "$INTENTOS" ]; then
    echo "::warning::La instalación de Chromium falló (intento ${intento} de ${INTENTOS}). Suele ser un espejo de apt; se reintenta."
    sleep $((intento * PAUSA))
  fi
done
echo "::error::Chromium no se pudo instalar en ${INTENTOS} intentos: es la red del runner (apt o la descarga), no el cambio. Relanza el job."
exit 1
