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
#   4. Antes de reintentar, para el `apt-get` que dejó vivo el intento cortado y repara dpkg si quedó a medias. `timeout`
#      solo para a `npx`: el `apt-get` que Playwright lanza con `sudo` sigue descargando y se queda con el cerrojo de
#      dpkg, y los intentos 2 y 3 morían en un segundo con «Could not get lock /var/lib/dpkg/lock-frontend». Pasó en los
#      dos rojos de `main` por la instalación entre el 2026-11-30 y el 2026-12-14 (2026-12-03, dos partes del Supervisor;
#      2026-12-08, una): el primer intento agotó sus 5 minutos con un espejo lento y los reintentos no llegaron a probar.
#      Por si dpkg aún está terminando, apt espera al cerrojo hasta 2 minutos en vez de rendirse al momento.
set -uo pipefail

sudo rm -f /etc/apt/sources.list.d/google-chrome.list /etc/apt/sources.list.d/microsoft-prod.*
printf '%s\n' 'Acquire::Retries "5";' 'Acquire::http::Timeout "30";' 'Acquire::https::Timeout "30";' \
  'DPkg::Lock::Timeout "120";' \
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
    sudo pkill -x apt-get || true
    sleep $((intento * PAUSA))
    sudo dpkg --configure -a || true
  fi
done
echo "::error::Chromium no se pudo instalar en ${INTENTOS} intentos: es la red del runner (apt o la descarga), no el cambio. Relanza el job."
exit 1
