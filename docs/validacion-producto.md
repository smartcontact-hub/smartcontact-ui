# Validación de producto sobre la app de desarrollo — estado por punto

> **Qué es.** El registro de lo que el equipo de producto ha dado por cerrado, o sigue viendo abierto, al revisar la
> app que entrega desarrollo contra el requisito de cada punto (hoja de validación del Supervisor: nº de punto,
> requisito, comentarios fechados y estado `PENDING` / `ON HOLD` / `DONE`). Es **memoria del equipo**, no una tarea:
> no cambia el COA, ni Figma, ni el prototipo, y no pide código.
>
> **Cómo se mantiene.** Cada pasada añade un tramo arriba, con su fecha. Un punto se mueve de estado **aquí** cuando la
> hoja lo mueve; el motivo y la fecha de revisión van con él. Lo que se decide de diseño sigue en `DECISIONS.md`
> (este doc solo lo cita).
>
> ⚠️ **«Done» no siempre es «visto en desarrollo».** Dos puntos de Agentes (7 y 8) están en Done **porque no se pueden
> comprobar**, no porque se hayan comprobado. Si alguien los necesita como evidencia, no lo son (LEARNINGS #17).
>
> ⚠️ **El número 26 sale en dos secciones distintas** (Grupos y Plantillas). Cítalo siempre con su sección.

## 2026-12-09 · Pasada de la sección Grupos y de Agentes y Plantillas

### Resumen

| Sección | Punto | Tema | Antes | Ahora |
| --- | --- | --- | --- | --- |
| Grupos | 17 | Creación y edición: Canales | ON HOLD | **DONE** |
| Grupos | 26 | Teléfono saliente y tiempos (Llamadas salientes) | ON HOLD | **DONE** |
| Grupos | 43 | Agentes asignados: columnas, niveles y checks de cabecera | ON HOLD | **DONE** |
| Grupos | — | Estrategia **Ring All** en creación y edición | — | **Falta por parte de desarrollo** |
| Plantillas | 26 | UI de «Asignados» y «Sin asignar», sus vacíos | PENDING | **PENDING** (sigue) |
| Agentes | 7 | Sin ningún agente: estado vacío de la tabla | — | **DONE** (no se puede comprobar) |
| Agentes | 8 | Tabla: scroll, cabecera fija, Skeleton, redimensionar | — | **DONE** (no se puede comprobar) |

### Grupos · 17 — Creación y edición: Canales (→ Done)

- Al marcar o desmarcar canales se habilitan los parámetros de cada uno.
- **Teléfono**: viene marcado por defecto.
- **Chat**: una casilla con «Web Chat» y «WhatsApp» debajo. Marcar «Chat» marca las dos; con una sola, «Chat» queda a
  medias. «Web Chat» sale si el cliente tiene Chat activado en BO; lo mismo con «WhatsApp».
- **Email**: la opción sale si el cliente tiene el correo activado en BO.
- Se puede crear un grupo **sin canales**.

### Grupos · 26 — Llamadas salientes (→ Done)

- **Teléfono saliente**, en «Llamadas salientes»: obligatorio con Call Blending. Se elige entre los números de la
  cuenta, no se escribe. Ayuda: «El número que ve el cliente cuando le llaman.»
- **Tiempo de ringing** y **Tiempo entre llamadas**: desplegable de 5, 10, 15, 20, 25 y 30 segundos, y 1, 2, 3, 4, 5, 10,
  15 y 30 min (el mismo en los dos).

### Grupos · 43 — Agentes asignados (→ Done)

Requisito:

- No es obligatorio meter a ningún agente para crear el grupo.
- En la columna «Agente» van la foto, el nombre y el email, sin el punto de estado por ahora.
- Con la estrategia **Niveles** en un canal sale la columna «Nivel {canal}» («Nivel Teléfono», «Nivel Chat»,
  «Nivel Email») junto a ese canal, con un desplegable por agente.
- El check de la cabecera de cada columna cambia a **todos los agentes que se ven**. Con 2 o más, pregunta antes en un
  globo junto a la casilla, con la cifra y el verbo (cerrarlo sin responder es «no»): «¿Asignar 5 agentes al grupo?»
  con el botón «Asignar»; igual «¿Quitar 5 agentes del grupo?», «¿Habilitar 5 agentes?», «¿Deshabilitar 5 agentes?»,
  «¿Activar Teléfono a 5 agentes?» y «¿Quitar Teléfono a 5 agentes?».

Cómo se cerró (los comentarios, por fecha):

1. **Niveles sin elegir.** Primero, que se pueda crear y editar el grupo sin seleccionar niveles (sin nivel, el agente
   se comportaba como de nivel 11). El 03/12, que sin nivel cada canal usara el nivel 1 (el desplegable con 1, y crear y
   guardar sin tocarlo; salía «—» y pedía «Selecciona un nivel entre 1 y 10.»).
2. **La lista del nivel salía cortada.** El desplegable debe aparecer por encima de la tabla para verse entero. Revisado
   el 03/12 con el build nuevo: la lista ya se ve entera (comparado app a la izquierda, Figma a la derecha).
3. **04/12, el cierre.** Como en Voice: el guion «—» se puede elegir y equivale a **nivel 11** (recibe después de los
   niveles 1 a 10), sin aviso de error y se puede guardar. Pasa a Done al verlo en desarrollo.

Decisión de diseño asociada: **DD-276** (sustituye a DD-148 en el valor por defecto y en las opciones del nivel).

### Grupos · Ring All — falta por parte de desarrollo

La estrategia **Ring All** de la creación y edición de grupos no está en la app de desarrollo. Sin punto asignado en
esta pasada: queda anotado como pendiente de desarrollo. Lo que el prototipo ya decidió de Ring All (a dos agentes,
aviso de costes) está en DD-206.

### Plantillas · 26 — UI de «Asignados» y «Sin asignar» (sigue PENDING)

Requisito:

- **Asignados**: muestra únicamente los agentes que tienen asignada la plantilla. Un agente que se desmarca aquí sigue
  en la lista, desmarcado, hasta cambiar de filtro o de búsqueda. Si no hay ninguno: «Aún no hay agentes asignados.»
- **Sin asignar**: muestra únicamente los agentes que no tienen la plantilla. Un agente que se marca aquí sigue en la
  lista, marcado, hasta cambiar de filtro o de búsqueda (así la fila no salta bajo el cursor); después ya sale en
  Asignados. Si no queda ninguno: «Todos los agentes están asignados.»

Lo que ha visto producto, por fecha:

- **04/12 — «No sigue el diseño».** Filtro «Sin asignar» sin agentes: sale el texto «Todos los agentes están
  asignados.» (ahora, «No hay agentes sin asignar.»), dentro de un «Sin resultados» con «Limpiar búsqueda».
- **09/12 — «El empty state no es correcto».** Faltan el icono, el título, el subtítulo y el botón, **tanto en
  «Asignados» como en «Sin asignar»**. La captura muestra la tabla vacía con solo la línea «Todos los agentes están
  asignados.»

Cerrarlo, cuando se retome: el vacío de las dos pestañas es el estado vacío del DS completo (icono, título, subtítulo y
acción), con la frase del requisito en cada caso. Sin tocar nada hasta que se pida.

### Agentes · 7 — Sin ningún agente (→ Done, no comprobable)

Requisito: sin ningún agente, la tabla dice «Aún no hay agentes», «Crea tu primer agente para empezar a recibir
llamadas y conversaciones.» y el botón «Nuevo agente», que abre la creación de un agente.

- 30/11: no se puede comprobar.
- 08/12: sigue sin poder verse en desarrollo, porque hay agentes.

Pasa a Done **por no poder comprobarse**, no por haberse visto.

### Agentes · 8 — Tabla (→ Done, no comprobable)

Requisito: la tabla permite scroll vertical y horizontal y la cabecera se queda fija al bajar. Sin paginador: salen
todas las filas. Usa el Skeleton de PrimeNG durante la carga, igual que la tabla de Grupos. Las columnas se redimensionan
arrastrando el borde de su cabecera, y el ancho se guarda con la configuración de columnas.

- 30/11: no se puede comprobar si la cabecera se mantiene fija.
- 08/12: no hay paginador. Con 5 agentes no hay scroll, así que sigue sin verse si la cabecera se queda fija al bajar.

Pasa a Done **por no poder comprobarse**.
