---
name: auditoria-semanal
description: Auditoría de JUICIO semanal (la corre una rutina cloud) — encuentra lo que los gates de `verify` no pueden ver (deuda de diseño, deriva semántica de docs, PRs terminados que nadie mergea), lo triña (gate-able / arréglalo / intencional) y lo deja en `docs/AUDIT-SEMANAL.md` vía un PR. Si no hay hallazgos reales, NO abre PR. La versión de juicio, en cadencia, de `docs/AUDIT-DEUDA-2026-06.md`.
---

# /auditoria-semanal

Tu trabajo es producir **accionables reales**, no un informe que nadie lee. El
listón: cada semana, o sacas hallazgos que un humano querría arreglar, o dices
"sin hallazgos" y te callas. Un informe de relleno es peor que ninguno — enseña a
ignorar la rutina. Sé el crítico más duro *pero justo* del repo.

## 0. Antes de auditar — lee el marco y sabe qué NO es tu trabajo

**Lee primero** (son la lente y la lista de lo intencional, no los re-audites):
- `AGENTS.md` — convenciones, anti-patterns, trampas conocidas. La autoridad.
- `LEARNINGS.md` — reglas de proceso ganadas.
- `.impeccable.md` — qué es **sagrado / no tocar** vs qué se puede pulir.
- `docs/DOCS-INDEX.md` — la regla de oro: cada info tiene UN source of truth, los demás son punteros, **nunca copias**. Y qué docs son *dormant-by-design*.
- `docs/customs-catalog.md` — las divergencias vs Figma que son **a propósito** (no las marques como bug).

**Fuera de tu alcance — NO lo audites, ya lo caza el CI en cada push:**
toda la cadena `npm run verify` (los pasos de su script en `package.json`, sin cifra aquí: `tokens:*`, `audit:theme-scale`,
`audit:border-surfaces`, `audit:components`, `audit:datatables`,
`audit:primeng-coupling`, `usage:check`, `i18n:check`, `test:unit`,
`docs:guard`, `docs:coherence`, `build`, `test:components`, `typecheck`,
`lint`) y los `e2e:*` (forms, reglas, theme-contrast, focus-ring, structure).
Si algo de eso está roto, es un fallo de CI, no un hallazgo tuyo. Tú vives en lo
que ninguna máquina vigila.

## 1. Las cinco pasadas

### Pasada A — Deuda de diseño y consistencia de código (la lente AUDIT-DEUDA)
Juicio puro, cero solape con `verify`. Busca lo que **multiplica esfuerzo o rompe
consistencia**, no nitpicks:
- Patrones reinventados por feature (CRUD/listas/selección/stores que reimplementan lo mismo).
- Duplicación **verbatim** real (mismo template/CVA/computeds copiados entre componentes).
- Dos eras de API conviviendo sin criterio escrito (`@Input/@Output` legacy vs `input()/output()/model()`).
- Componentes que divergen de la convención DS aunque pasen los gates.
- **Calidad del copy en los cuatro idiomas** (el gate de i18n vigila la FORMA — claves 1:1,
  variables intactas, una sola traducción por frase — pero no sabe si el texto está bien
  escrito). Mira las claves que hayan cambiado esa semana: traducción literal que en su
  idioma no se dice así, término del dominio traducido a capricho (conversación, grupo ACD,
  retranscribir), tono que se sale del resto, y vacíos o errores que constatan en vez de
  decir qué hacer. Cita `en.json:línea` (o el idioma que sea) y propón el texto exacto.

Cada hallazgo: **`file:line` (o las dos ubicaciones de la duplicación)** + el fix en
una línea + severidad (P0/P1/P2). **Tope duro: ≤ 5 hallazgos**, rankeados por
impacto. Esta pasada es la más subjetiva; el tope es lo que impide que dispares
relleno. Si de verdad no hay 5 que valgan la pena, saca menos. Si no hay ninguno,
"sin hallazgos".

### Pasada B — Deriva semántica de docs (lo que `docs:guard`/`docs:coherence` NO ven)
`docs:guard` vela la forma (todo .md mapeado, links resuelven) y `docs:coherence`
vela refs a comandos/scripts + que el README nombre los guards. **Ninguno mira el
SIGNIFICADO.** Ahí entras tú. Para leer la verdad, corre los **generadores en
read-only** (sin `--write`) y compara su salida con lo que afirman los docs:
- **Conteos desfasados**: un doc a mano que ya no cuadra con un manifiesto autogenerado (p. ej. nº de componentes del README vs el inventario generado).
- **Auto-contradicciones**: un doc que declara una regla y la incumple (p. ej. "newest-first" con lo nuevo al final).
- **Notas de índice envejecidas**: una nota que describe un estado ya superado.
- **Afirmaciones doc-vs-código**: valores concretos de `customs-catalog.md` (warn=amber, primary=navy, info=sky…) que ya no coincidan con el preset/CSS.
- **Parejas de duplicación sancionadas** que hayan divergido (`guia-tokens.md` ↔ `projects/design-tokens/README.md`).

### Pasada C — Trabajo TERMINADO que no cruzó la última puerta

Corta, mecánica, y la que más valor dio el día que se descubrió el patrón. El repo tiene
gates para lo que ENTRA y **ninguno para lo que se queda fuera**: un PR abierto no molesta a
nadie, así que se pudre en silencio. `verify` no puede vigilarlo —corre offline y determinista,
y consultar GitHub lo volvería flaky—, pero tú sí: corres en la nube, y allí `gh` solo tiene `api`.

```bash
gh api "repos/{owner}/{repo}/pulls?state=open&per_page=100"
```

De cada PR, `created_at` da su edad. Lo mergeable sale de `gh api repos/{owner}/{repo}/pulls/<n>`
(`mergeable`), y el CI de `gh api repos/{owner}/{repo}/commits/<head.sha>/check-runs`. O, más corto,
las herramientas MCP de GitHub.

Marca como hallazgo **todo PR abierto con más de 7 días** — uno por PR, con su edad, si es
mergeable y si su CI está verde. El fix depende de qué es:

- **Un PR a `main` terminado** (no borrador): fundir o cerrar.
- **Un borrador de una rama experimental** (una versión de una pantalla para comparar, un prototipo):
  no se funde sin un sí para esa rama ([`docs/coordinacion.md`](../../../docs/coordinacion.md), paso 5),
  así que «mergear» no es su fix. Es conservarlo abierto como versión, archivarlo (etiqueta
  `archive/<nombre>` y cerrar) o cerrarlo sin más. Las tres las decide el usuario.

Nada de "revisar el backlog de PRs" como hallazgo genérico: un PR, una línea, su edad.

*Por qué existe esta pasada (2026-08-13)*: `docs/AUDIT-SEMANAL.md` en `main` decía "aún no ha
corrido ninguna auditoría" mientras **esta misma rutina** llevaba dos pasadas y 14 hallazgos
verificados esperando en el PR #22 desde hacía 9 días. Había tres PRs así — uno era un
`npm audit fix` de 7 vulnerabilidades, otro las lecciones de una sesión que nunca llegaron a
`LEARNINGS.md`. **La rutina se estaba quedando fuera a sí misma**, y no tenía forma de verlo.

### Pasada D — El panel de Cloudflare (lo que ningún gate del repo puede ver)

Los seis sitios se construyen con lo que diga el panel de Cloudflare, no el repo: comando de
build, output dir, rama de producción y `NODE_VERSION`. Un cambio ahí rompe todos los commits por
igual y en silencio (2026-09-09: supervisor publicaba sin sello porque su comando no pasaba por
`stamp-build.mjs`). `npm run audit:cf-config` lo lee por API y compara. Necesita un token
(`CLOUDFLARE_API_TOKEN`): si no lo tienes, escribe **«no comprobado (sin token)»**, nunca «bien».
Cada desviación que saque es un hallazgo P1 de una línea, y el fix es de Rafa: corregirlo en el
panel o por API.

### Pasada E — ¿Se enterarían las pruebas? ¿Y esto aún hace falta?

Dos preguntas, y un solo caso de cada una por semana: el listón es un hallazgo comprobado, no un barrido.

**E1. Romper a propósito.** Elige la pantalla del Supervisor que más cambió en la semana (`git log --name-only`). En una
COPIA del árbol, nunca en la rama, planta de tres a cinco fallos que notaría quien la usa: guardar avisa en verde y pierde un
campo, eliminar deja algo enlazado, exportar saca de más, descartar no devuelve algo. Compila y pasa las pruebas de esa
pantalla.

- Antes, las mismas pruebas sin los fallos: si no salen verdes, no estás midiendo nada.
- Un fallo que nadie caza solo cuenta si se VE: otra defensa puede taparlo (un grupo que apunta a una tipificación borrada ya
  se abre sin ella). Compruébalo a mano en la copia antes de apuntarlo.
- El hallazgo es la prueba que falta: el gesto entero, salir, volver a entrar y mirar el dato, no el aviso verde. Modelo:
  `e2e/supervisor/guardar-se-queda.spec.ts`.

**E2. Demostrar que aún hace falta.** Coge UNA pieza vieja (una migración, un rodeo por un fallo de una librería, una
excepción de un gate) e intenta demostrar que sigue haciendo falta: quién escribe lo que lee, qué prueba cae sin ella, qué DD
la sostiene y si su motivo sigue siendo cierto. Si no lo consigues, es el hallazgo, con lo que podría salir mal al quitarla.
No la quites en este PR.

## 2. Triaje por hallazgo — la regla de la casa

Regla del repo (`.claude/skills/reflect/SKILL.md`): *"una comprobación que se puede
automatizar debe ser un gate, no documentación"*. Así que cada hallazgo se clasifica:

- **gate-able** → es mecánico, una máquina podría vigilarlo. Descríbelo como *"debería ser un guard en `verify`"* **en prosa** — di qué compara y contra qué. Que deje de repetirse cada semana es el objetivo. ⚠️ NO escribas la ruta literal del script propuesto (ver §3).
- **arréglalo** → item de backlog con `file:line`. Va al backlog de `AUDIT-SEMANAL.md`.
- **intencional** → cruza contra `.impeccable.md` / `customs-catalog.md` / los docs *dormant-by-design* de `DOCS-INDEX` (consumer-onboarding, org-profile, playbook-archivar…). Si es a propósito, **NO lo marques**. Ni lo menciones.

## 3. Contrato anti-slop + seguridad de CI (lo que separa esto de la rutina vieja)

- **Todo hallazgo cita `file:line`.** Sin ubicación concreta, no es un hallazgo — es una opinión. No la escribas. (Espíritu de `reflect`: "no concrete moment → no claim".)
- **Si una pasada no encuentra nada real, escribe "sin hallazgos".** Inventar para llenar está **prohibido**.
- **Nada de lo que ya cubren los gates de `verify` ni los `e2e:*`** (§0).
- **Semana sin hallazgos en ninguna pasada → NO abres PR.** Cero ruido.

**Seguridad de CI (CRÍTICO — `docs/AUDIT-SEMANAL.md` lo escanea `docs:coherence` en cada `verify`, para siempre):**
- `docs:coherence` CHECK A falla el build si el doc cita un `npm run <algo>` o un `scripts/<algo>.mjs` **que no existe**.
- Por eso, al proponer un gate nuevo (que aún no existe), **descríbelo en prosa** — *"un guard nuevo que cuente los componentes y los compare con el manifiesto"* — **nunca** con su path (`scripts/…​.mjs`) ni con un `npm run …:…` inventado. Precedente: `docs-coherence.mjs` exime `scripts/paths.mjs` en `PROPOSED_SCRIPTS`; no dependas de eso, simplemente no teclees el token.
- Referencia scripts/comandos **reales** con moderación; prefiere prosa. Un `file:line` de código (`README.md:19`, `foo.store.ts:50`) es seguro — CHECK A no lo mira.

## 4. Salida — `docs/AUDIT-SEMANAL.md` + un PR

Doc **único y vivo** (ya registrado en `DOCS-INDEX`), con secciones fechadas y
backlog de checkboxes al estilo `AUDIT-DEUDA-2026-06.md` (`[x]` = cerrado). Añade
la sección de esta semana **arriba** (newest-first); no borres las anteriores
salvo para marcar `[x]` lo que ya se arregló. Formato de cada sección:

```
## <YYYY-MM-DD>

> Método: pasada A (deuda de código, ≤5) + pasada B (deriva de docs) + pasada C (PRs parados >7d) + pasada D (panel de Cloudflare)
> + pasada E (un fallo plantado y una pieza vieja a prueba).
> Contra AGENTS.md/.impeccable.md.

### Deuda de código
- [ ] **P0/P1** <qué> (`file:line`) → <fix en una línea>. [gate-able | arréglalo]

### Deriva de docs
- [ ] <qué afirma el doc> (`doc:line`) vs <la verdad> (`fuente:line` o el generador) → <fix>. [gate-able | arréglalo]

### Trabajo sin mergear
- [ ] PR #N «título» — abierto hace Nd, mergeable, CI verde → mergear o cerrar.

```

Entrega vía PR:
1. Rama: si el entorno fija una rama de trabajo, usa esa (reiníciala desde la rama por defecto si su PR ya se mergeó); si no, `git switch -c audit/semanal-<YYYY-MM-DD>` desde la rama por defecto actualizada.
2. Escribe la sección nueva en `docs/AUDIT-SEMANAL.md`.
3. **Corre `npm run docs:guard && npm run docs:coherence` localmente** — (con el gate como ÚLTIMO comando y su salida a un fichero, sin `| tail` detrás: el hook de Bash lo deniega) si rojo, lo más probable es que hayas tecleado un `scripts/*.mjs`/`npm run` inexistente (§3); quítalo y re-corre. No abras el PR en rojo.
4. Abre el PR con la herramienta MCP de GitHub (`create_pull_request`): en la nube `gh` solo tiene `api`, así que `gh pr create` no existe. Título `chore(audit): auditoría semanal <YYYY-MM-DD>` y cuerpo = resumen de los hallazgos; el servidor le añade un pie que hay que quitar (`pr-footer-guard`): tras crearlo, lee el PR y reenvía el cuerpo sin la raya y la línea de atribución con `update_pull_request`. El push exige antes `npm run preflight:scope -- --run`. Si ya hay un PR de auditoría abierto sin mergear, **actualízalo** en vez de abrir otro.
5. Fundirlo es aceptar el backlog. Si solo toca `docs/AUDIT-SEMANAL.md`, lo funde `audit-automerge.yml` con el CI
   en verde; si toca más, se funde como cualquier PR a `main` ([`docs/coordinacion.md`](../../../docs/coordinacion.md),
   paso 5). Las casillas se marcan después, en `main`.

**Cabecera de cada sección: qué miraste.** Añade una línea «Fuentes comparadas» con lo que de verdad
contrastaste (generadores corridos, docs leídos, rango de commits y de claves i18n revisadas). Una
pasada sin hallazgos y sin esa línea no distingue «limpio» de «no miré».

**Correcciones de una línea.** Si el fix de un hallazgo `arréglalo` es una cifra o una frase de un
doc, hazlo en el mismo PR y marca la casilla `[x]`; el backlog es para lo que necesita decisión.

## 5. El orden que sigues en cada run

1. Actualiza a la rama por defecto (`git pull`), lee el marco (§0).
2. Corre los generadores en read-only para tener la verdad-terreno (pasada B).
3. Las cinco pasadas → triña cada hallazgo (§2).
4. ¿Cero hallazgos reales? → registra "sin hallazgos" en tu propio output y **termina sin PR**.
5. ¿Hay hallazgos? → escribe la sección, corre los dos guards de docs, abre/actualiza el PR (§4).
6. Nunca inventes para justificar la run. Una run honesta en silencio vale más que un PR de humo.
