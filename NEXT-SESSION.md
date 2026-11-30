# NEXT-SESSION — puerta de entrada

> **Esto es el índice, no el hand-off.** El estado de cada línea de trabajo vive en su propio
> fichero, en [`docs/handoff/`](docs/handoff/). Este fichero solo cambia cuando nace o muere un
> frente — así **dos sesiones abiertas a la vez no se pisan**.

## ▶️ EMPIEZA AQUÍ

1. Mira la tabla de frentes, **abre el del trabajo que vas a hacer** (su tramo de arriba es el vigente; los anteriores viven
   en git y en el tag `archive/handoff-<frente>-<fecha>`, y `docs:coherence` los mantiene pocos:
   ≤ 400 líneas y ≤ 6 tramos) y luego el **índice** de
   [`LEARNINGS.md`](LEARNINGS.md) (la tabla; el cuerpo de una regla, cuando te aplique). La
   tarjeta de punto de decisión ya la llevas en `CLAUDE.md`.
2. **Coge lo primero de su sección "SIGUIENTE" y hazlo.** No preguntes qué hacer: está ordenado
   y todo lo que hay ahí se ejecuta sin permiso.
3. **`npm run sesiones` contesta «¿puedo cerrar este chat?» para TODAS las cajas a la vez**:
   qué worktree tiene un PR verde esperando a que lo fundas, cuál tiene commits sin subir, cuál
   sobra ya, y si dos cajas llevan el mismo commit. Córrelo al abrir (para no repetir trabajo que
   otra sesión ya tiene) y al cerrar (una caja se cierra VACÍA: PR fundido y CI leído, no verde y
   sin fundir). Nació el 2026-09-10 midiendo este repo: nueve worktrees vivos, tres con el trabajo
   ya en `main`, y una rama viviendo en dos cajas a la vez (`x` y su `x-2`, el mismo SHA): eso lo
   canta como GEMELAS, no como trabajo duplicado; duplicado es el mismo título en ramas distintas.
   ⚠️ **Lo que diga «borra el worktree» está medido**: antes de proponerlo mira el `status` de SU
   árbol y pasa `git cherry` por sus commits, así que no te manda borrar una caja con ficheros a
   medio editar ni con un commit que nunca llegó a `main`. Si ves `SIN GUARDAR` o `BLOQUEADO`,
   esa caja no se toca.

4. Lo de **"ESPERANDO A RAFA" no se pregunta**. Está aparcado a propósito; solo se toca si él lo saca.
5. Si tocas un fondo o un título → `docs/DECISIONS.md` DD-33 y DD-34. Si tocas una app RÉPLICA
   (`agent`, `cuscare`) → **DD-35**: no se tokenizan a propósito.
6. **Trabaja en TU worktree** (`EnterWorktree name:<tarea>`), no en el árbol principal. Norma de
   Rafa del 2026-09-03, después de que dos sesiones se pisaran el mismo día: el árbol compartido
   comparte `dist/` **y la rama checkouteada**, así que los builds se corrompen entre sí (el
   síntoma engaña: `Cannot find module '@smartcontact-hub/icons'`, que parece una dependencia
   rota) y el checkout se mueve bajo tus pies mientras lees el `git log`. Lo cuentan las dos
   sesiones desde su lado en `docs/handoff/design-system.md` (s42 y s43).
   ⚠️ El worktree **no** aísla el puerto del e2e smoke (:4280, el único sin override): si otra
   sesión está en preflight, toca esperar.

7. **Al cerrar, tu tramo se llama por la FECHA**, no por un contador: en el hand-off del frente,
   `## ✅ <fecha ISO> · <lo que pasó>`, y su **sello va debajo de su propio título**, no en la
   cabecera. Los dos cambios son del 2026-09-04 y salen del mismo sitio: un contador `sNN` es un
   entero global que dos sesiones en paralelo no pueden incrementar a la vez (ese día las dos se
   llamaron «s43»), y una cabecera con estado es lo que se pelea en cada fusión. La fecha y una
   sección propia no necesitan que nadie se coordine.

8. **Si eres el coordinador de un Project** (el hilo que habla con el usuario y abre un hilo por tarea), tu manual es
   [`docs/coordinacion.md`](docs/coordinacion.md): el encargo, el número de DD que repartes, una pantalla por hilo y
   la fusión de uno en uno. Es un piloto desde el 2026-11-13, en el frente del Supervisor (Horarios).

⚠️ Un hand-off es una **pista, no un hecho**: lleva la fecha de cuando se midió. Confírmalo
antes de construir encima.

---

## 🧭 Frentes abiertos

| Frente                                                                | Hand-off                                                         |
| --------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Design System + herramienta** — tokens, componentes, Figma, tooling | [`docs/handoff/design-system.md`](docs/handoff/design-system.md) |
| **Supervisor Dashboard** — adaptación del Monitor del Supervisor      | [`docs/handoff/supervisor-dashboard.md`](docs/handoff/supervisor-dashboard.md) |
| **Sidebar del Supervisor** — plegado a 80px y apertura de categorías (SISMAC-4340) | [`docs/handoff/supervisor-sidebar.md`](docs/handoff/supervisor-sidebar.md) |
| **Fichas de administración y Configuración del AED** — las fichas de agente, grupo y usuario, sus listados y asignaciones, Contact Center, Tipificaciones, Recursos, y Repositorios con sus horarios (las decisiones de cada tramo, en su hand-off y en el índice temático de `docs/DECISIONS.md`) | [`docs/handoff/supervisor-fichas.md`](docs/handoff/supervisor-fichas.md) |
| **Pruebas con personas** — el modo prueba común para desempatar versiones, la sala de control del Lab y la skill `probar-prototipos` (DD-256) | [`docs/handoff/pruebas-usuarios.md`](docs/handoff/pruebas-usuarios.md) |
| **Calidad visual** — agrupación medida, revisión previa a enseñar, datos de tortura y editorial, caja de sección compacta, monitor coherente, `figma-pendiente` con el plan de la sesión en Figma, referencias (DD-123 a DD-125, DD-127) | [`docs/handoff/calidad-visual.md`](docs/handoff/calidad-visual.md) |

**Al cerrar, reescribe SOLO el fichero de tu frente.** Si abres una línea de trabajo nueva, crea
su fichero, añade su fila aquí y nómbralo en la fila de `DOCS-INDEX`.

**Un PR verde sin fundir no es trabajo entregado**: los seis sitios sirven `main`, así que hasta que entre
no existe para nadie. Todo PR a `main` con el CI en verde se funde sin preguntar, también si cambia tokens o
componentes del DS: de uno en uno, en orden y trayendo `main` si choca, como dice
[`docs/coordinacion.md`](docs/coordinacion.md) (paso 5). En un Project lo funde el coordinador o su hilo de
fundir, no cada hilo. Después se lee `npm run ci:verdict`, que fundir cuenta como
pushear. **Un borrador de una rama experimental no entra en esa regla**: es una versión para comparar, no
trabajo a medio entregar, y no se funde sin un sí para esa rama. Los que hay abiertos y qué hacer con cada
uno lo dice la última pasada de [`docs/AUDIT-SEMANAL.md`](docs/AUDIT-SEMANAL.md) («Trabajo sin mergear»).

## 💤 Frentes en reposo

Las tres réplicas (Agent, Agent Mini y CusCare) y CusCare con el DS. Están publicadas y se reconstruyen con cada
fusión, pero nadie trabaja en ellas. **De aquí no se coge nada sin que se pida**, aunque su hand-off conserve una
sección «SIGUIENTE» o «Pendiente»: en una réplica, lo que quede lo pide alguien señalándolo en el original, no una
lista. Para retomar uno, mueve su fila a la tabla de arriba en el mismo PR que lo toque.

| Frente | Hand-off |
| --- | --- |
| **Agent** — réplica medida del Comunicador (SISMAC-3780) | [`docs/handoff/agent.md`](docs/handoff/agent.md) |
| **Agent Mini** — dialpad standalone (réplica del mini aed) | [`docs/handoff/agent-mini.md`](docs/handoff/agent-mini.md) |
| **CusCare** — réplica de la herramienta de tickets | [`docs/handoff/cuscare.md`](docs/handoff/cuscare.md) |
| **CusCare con el DS** — la misma herramienta, hecha con `sc-*` (app `cuscare-ds`) | [`docs/handoff/cuscare-ds.md`](docs/handoff/cuscare-ds.md) |

---

## 🟢 EN PRODUCCIÓN — 6 sitios, todos desde `main`

| Proyecto     | URL                         | Qué es                                 |
| ------------ | --------------------------- | -------------------------------------- |
| `sc-docs`    | **sc-doc.pages.dev**        | Showcase del DS                        |
| `supervisor` | **sc-supervisor.pages.dev** | La app real, con datos de demostración |
| `agent`      | **sc-agent.pages.dev**      | Réplica del dashboard del agente       |
| `cuscare`    | **sc-cuscare.pages.dev**    | Réplica de la herramienta de tickets   |
| `cuscare-ds` | **sc-cuscare-ds.pages.dev** | CusCare hecha con el DS (independiente de `cuscare`) |
| `agent-mini` | **agent-mini.pages.dev**    | Réplica del dialpad mini (standalone)  |

⚠️ Cloudflare da preview por rama en los 6. **Si apuntas un proyecto a una rama, NO la borres al
mergear sin repuntarlo a `main` antes** — pasó con `feat/cuscare` y volvió a pasar con `agent-mini`
(estaba clavado en `worktree-agent-mini`, que GitHub borró al mergear; repuntado a `main` el
2026-09-01). La URL sigue sirviendo el último build aunque la rama desaparezca, así que **no se
nota hasta que echas en falta un cambio**. Nota: `agent-mini.pages.dev` no lleva prefijo `sc-`
como el resto; renombrarlo a `sc-agent-mini` cambiaría la URL (y el enlace en sc-docs), pendiente si Rafa lo quiere.

---

## 📚 Dónde vive cada cosa

[`docs/DOCS-INDEX.md`](docs/DOCS-INDEX.md) manda: qué documento es el _source of truth_ de qué.
Regla de oro al cerrar — **solo se toca el doc cuyo contenido cambió esa sesión.**
Trampas de trabajo: [`AGENTS.md`](AGENTS.md) → _Known Traps_.

---

## Aparcado con razón (sin cambios)

| Item                                            | Por qué                                            |
| ----------------------------------------------- | -------------------------------------------------- |
| Soltar `primeicons`                             | PrimeNG lo sigue usando por dentro: 316 `pi pi-*` en sus `.mjs` (22.1.5, medido el 2026-11-29) |
| `line-height` sin unidad                        | Sin token destino en el Kit                        |
| Storybook fases 2/3 (DD-29)                     | Proyecto propio, no deuda                          |
| `group-assignment-table`, `agent-channel-table` | Formularios disfrazados de tabla, NO migran        |
| Paginación de tablas                            | Valor ≈ 0 hoy (6-84 filas); la tabla de agentes del grupo la quitó a propósito (DD-176 §5) |
| El ciclo diario de publicar e instalar los paquetes `@smartcontact-hub/*` | Aparcado (DD-17): las apps consumen el DS in-repo. Los paquetes sí se publican, con cada release, y su contrato es estable desde 1.0.0 (DD-58) |
