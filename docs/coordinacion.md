# Coordinación — un hilo que abre hilos (piloto)

> Piloto desde el 2026-11-13, en el frente del Supervisor (Horarios). Es el manual del **coordinador**: el hilo fijo de
> un Project de la app de Claude que habla con el usuario, abre un hilo por tarea y lo lleva hasta su PR. Los hilos
> trabajan como cualquier sesión (`CLAUDE.md`, `AGENTS.md`, su hand-off); aquí solo está lo que cambia por encima.

## Por qué

- Un hilo con varias tandas se compacta y se para en cada espera (un CI tarda unos 17 min; un sabotaje de sondas, 30).
  Con un hilo por PR cada uno empieza limpio y las esperas corren a la vez.
- El repo ya aguanta varias sesiones a la vez: frentes con su hand-off ([`NEXT-SESSION.md`](../NEXT-SESSION.md)),
  `npm run sesiones`, la DD repetida se renumera (lo vigila `docs:coherence`) y un hook avisa si `origin/main` cambió
  ficheros de tu rama (LEARNINGS #21). En la nube, además, cada hilo tiene su contenedor: no comparten `dist/` ni puertos.

## Qué hace el coordinador

1. Al empezar: `NEXT-SESSION.md`, el hand-off del frente, el índice de [`LEARNINGS.md`](../LEARNINGS.md), qué hilos
   siguen vivos (`list_sessions`) y qué hilos resueltos no han pasado aún por el cuaderno ([El cuaderno](#el-cuaderno)).
2. Decide con el usuario qué entra y en qué orden. El usuario habla con el coordinador, no con los hilos.
3. Abre un hilo por PR con `create_session` (mismo entorno y repositorio), con el encargo como primer mensaje.
4. Lo sigue con `list_events` y le contesta con `send_message`. No hace el trabajo del hilo.
5. Funde sin preguntar todo PR a `main` con el CI en verde, también los de tokens y componentes del DS: de uno en
   uno, en el orden en que quedan listos (si uno depende de otro, antes aquel), y se lo dice al usuario después. Lo
   hace él o el hilo que dedique a fundir; los demás hilos no funden, para que dos fusiones no se pisen. Si un PR
   choca con `main`, trae `main` a su rama, resuelve el choque y funde cuando el CI de ese commit esté en verde.
   Tras cada fusión lee el CI de `main` (`npm run ci:verdict`). «Sin preguntar» no es la autofusión de GitHub, que
   no deja escribir el mensaje del squash ([`AGENTS.md`](../AGENTS.md) §Pull requests y commits). La única
   excepción es una rama experimental (una versión para comparar, un prototipo, un Lab): nunca entra sin un sí del
   usuario para esa rama. Decisión del usuario, 2026-11-30: que se funda todo, en orden y sin choques; sustituye a
   la del 2026-11-16, que pedía su sí antes de un cambio del DS.
6. Tras cada fusión, a cada hilo vivo: «trae `main` (`git merge origin/main`) y vuelve a pasar tus pruebas».
7. Al acabar un hilo: su parte al usuario, en llano; lo que diga su línea «Para el cuaderno», al cuaderno
   ([El cuaderno](#el-cuaderno)); y el hilo archivado.
8. Limpia las ramas en lote, cuando se juntan varias. La de un PR fundido la borra GitHub al fundir (el repo lo
   tiene activado); la de un PR cerrado sin fundir se borra sin más: su PR la guarda («Restore branch»). La de una
   versión experimental que el usuario descartó al elegir otra se archiva (etiqueta `archive/<nombre>`) y se borra;
   el hilo que recoge su elección dice en su parte qué ramas pierden. Una experimental sin elección no se toca, ni
   una de otra persona. Desde la nube el proxy no deja borrar ramas ni crear etiquetas (medido el 2026-11-30): va en
   una sesión de Remote Control en el Mac del usuario.

## El encargo

```
Frente: docs/handoff/<frente>.md
Qué: <una frase: lo que verá el usuario cuando esté hecho>
No toques: <pantallas, componentes o ficheros que lleva otro hilo>
Parte de: <DD, ficheros y líneas>
DD reservada: DD-<n>
Se comprueba con: <la sonda, en rojo con el fallo puesto>
Tiempo: <objetivo, p. ej. «unos 60 minutos»>; si no llega, no recorta: dice qué falta y por qué
Para y pregunta si: <decisiones de producto o visuales>
Reglas del Project: <las que le tocan: rama experimental o main, /better-ui, cómo se llama cada versión, sparring>
Cuaderno: <la nota de la tarea y su «Dónde estamos», copiado; o «ninguna»>
Cierra con: PR con la plantilla, `preflight:scope` antes del push, CI leído con `ci:verdict`, su tramo del hand-off
  y el parte en llano, que acaba con «Para el cuaderno: <lo que hay que recordar fuera del repo> | nada»
```

La línea «Reglas del Project» existe porque los hilos reciben las instrucciones del Project como descripción del
proyecto, no como reglas (medido en un hilo el 2026-11-16). Lo que el hilo tenga que cumplir viaja en su encargo.

«Tiempo» orienta, no corta: según la guía de Anthropic para Opus 5.6, un objetivo acelera las tareas largas, pero
algunas se pararon antes de acabar (sin medir aquí). Por eso la línea pide decir lo que falta en vez de darlo por hecho.

Tampoco les llegan los ganchos de `.claude/settings.json`: el hilo arranca sin el repo, lo clona después, y los
ganchos se cargan al arrancar. Medido en un hilo el 2026-11-18: `gh run list --limit 1`, que `bash-guard` deniega
cuando se le pasa a mano, corrió sin aviso, y el Node y la firma de `cloud-node.sh` y `cloud-identity.mjs` no
estaban puestos. Por eso «Cierra con» nombra lo que en local vigilan los ganchos.

## Cuatro reglas para no pisarse

1. **Una pantalla, un hilo.** Dos hilos no tocan a la vez la misma pantalla ni el mismo componente del DS: lo que
   comparte ficheros va en serie.
2. **El número de DD lo reparte el coordinador**: el siguiente libre en `origin/main` más los ya repartidos a hilos
   vivos. Si aun así chocan, renumera el que funde después (cabecera de [`DECISIONS-HISTORIAL.md`](./DECISIONS-HISTORIAL.md)).
3. **Cada hilo escribe solo su tramo** del hand-off de su frente. Los registros compartidos (`DECISIONS.md` y su
   historial, `CHANGELOG.md`, `LEARNINGS.md`) van en el PR del hilo; si chocan, los resuelve el que funde después, trayendo `main`.
4. **Una entrega, una sesión.** La COA, la especificación y la congelada de un ticket entregado las cambia una sola
   sesión, en la nube o en el Mac, las tres a la vez y con `/actualizar-entrega` ([`PROTOTIPOS.md`](./PROTOTIPOS.md),
   «Una entrega son tres piezas»). En la COA nunca se notifica a los seguidores: se cambia en el editor, con la casilla
   desmarcada y vista antes de pulsar. Una página nueva no se publica sin el sí de producto: no tiene esa casilla y
   avisa a todo el espacio. Si la entrega toca a un hilo, su encargo lo dice en «Reglas del Project».

## Cuándo no abrir hilo

- Una decisión visual que pide al usuario en cada paso: el coordinador solo añadiría un salto.
- Una pregunta de una respuesta: la contesta el coordinador.
- Algo que espera a otro (un export del Kit, una respuesta de producto): queda en el hand-off, sin hilo abierto.

## Retoques con el usuario mirando

Cuando el usuario mira una pantalla y pide ajustes finos uno tras otro, cada uno tiene que verse en uno o dos minutos
(DD-295). Medido el 2026-12-17, el tiempo no se iba en ver el cambio (1,1 s en una pantalla) sino en lo que se pagaba
con cada uno: pruebas de la pantalla (1,8 min en Horarios), `preflight` (2,2–2,5), CI (unos 10), capturas de sc-docs si
tocaba el DS (4,5), y el ir y venir entre la nube y su Mac. Así:

1. **Los hace una sola sesión, en su Mac** (Remote Control en su carpeta o en un worktree), con `npm run retoque`
   sirviendo la pantalla: recarga en caliente, también de los componentes del DS, y el Mac despierto mientras sirve.
   El hilo de la nube no toca la rama mientras tanto: dos sesiones sobre la misma pantalla se pisan, y cada tanda
   subida desde la nube tarda en llegar al Mac.
2. **Entre retoques no se comprueba nada**: ni pruebas, ni `npm run revision`, ni `preflight`, ni líneas base, ni doc
   del DS, ni subida. El retoque se enseña en cuanto se ve.
3. **Al darla por buena**, `npm run retoque -- --cierre` y todo lo de siempre, una vez: revisión, pruebas de la
   pantalla, `preflight`, subida, CI y, si tocó el DS, su ejemplo y sus capturas. Ninguna comprobación se quita: solo
   cambia cuándo se pasan. Con el retoque abierto los ganchos no dejan subir; al cerrarlo vuelven a pedirlo todo.

El coordinador se lo dice al hilo en cuanto el usuario empieza a pedir retoques mirando en local.

## El cuaderno

El usuario lleva un cuaderno privado: las tareas largas para retomarlas meses después, cómo funciona el producto
real, las actas y las ideas. **Es la fuente de verdad de todo lo que no vive en el repo.** Lo del repo sigue en el
repo (hand-off, DD, LEARNINGS) y no se copia allí: basta el enlace. **La memoria del Project solo guarda punteros
cortos** (qué nota, qué hand-off, qué PR), nunca el contenido: si una ficha de memoria crece con hechos, los hechos
van al cuaderno y la ficha se queda en el enlace. Dónde está el cuaderno y cómo se escribe lo dicen la memoria del
Project y el propio cuaderno; aquí no, porque este repo es público.

En local lo escriben unos avisos de la configuración del usuario al cerrar cada sesión. En un hilo no corren: no
están en su contenedor, el barrido lee conversaciones que solo existen en la máquina del usuario y en un hilo nadie
dice «cerramos» (acaba al fundir su PR). Medido el 2026-11-18: dos semanas de hilos sin un solo apunte en el
cuaderno, y lo de Horarios que no vive en el repo estaba solo en la memoria del Project. Un gancho en este repo tampoco
serviría: no corre en los hilos (ver [El encargo](#el-encargo)) y en local duplicaría los apuntes de los avisos.

1. **Al empezar**, el hilo no abre el cuaderno: su encargo trae la línea «Cuaderno:» con la nota de la tarea y su
   «Dónde estamos» copiado, o «ninguna».
2. **Al cerrar**, el parte del hilo acaba con «Para el cuaderno:»: lo aprendido del producto, una idea nueva o una
   decisión de producto, cada cosa con su fuente; o «nada». Lo que ya está en su PR no se repite.
3. **Escribe solo el coordinador**, al acabar cada hilo (paso 7): aplica las reglas del propio cuaderno a esa línea
   y a los enlaces del hilo, en un commit por hilo que nombra el id del hilo. Un solo escritor porque los hilos van
   en paralelo y sus apuntes chocarían en las mismas notas.
4. **Al empezar el coordinador** (paso 1), busca los hilos resueltos cuyo id no nombra ningún commit del cuaderno y
   los pasa: es el barrido de la nube.
5. **Nada del cuaderno sale de él**: ni a este repo, ni a un PR, ni a un commit de trabajo.

## El piloto

Tres hilos en Horarios:

1. «Ahora» con la hora del cambio en la lista («Abierto · cierra 18:00», «Cerrado · abre lun 09:00»), pendiente
   desde DD-251.
2. El hueco a la derecha del tooltip: capturas de tres opciones para que el usuario decida (DD-254, «Descartadas»).
3. «El nombre es obligatorio» en una línea: se abre cuando llegue a `main` el export del Kit con el ancho de 252.

Al acabar se cuenta: tiempo de encargo a PR verde, rondas de CI por PR, choques (ficheros o DD repetidos) y veces
que hubo que preguntar al usuario. Con eso se decide si se extiende a los otros frentes.

## Las instrucciones del Project

Viven en la configuración del Project (General), no aquí: llevan preferencias personales del usuario y este repo es
público. Desde el 2026-11-16 mandan al coordinador a este manual y añaden cómo trabajar con el usuario: sparring que
acaba en una decisión, el diseño delegado, cada exploración en su rama, los enlaces en una sola lista y la regla de
fundir del paso 5. Si una de ellas cambia lo que dice este fichero, se cambia aquí, en un PR.
