---
name: recorrer-tarea
description: Recorre una tarea real en una pantalla del Supervisor, paso a paso y en el navegador, y busca lo que la persona acaba creyendo y no es verdad. Úsala cuando pidan revisar un flujo, una tarea o la usabilidad de una pantalla, no su aspecto.
---

# /recorrer-tarea

Las `better-*` miran cómo está hecha una pantalla; esta mira qué le pasa a quien viene a hacer algo en ella. Pregunta
una sola cosa: **al terminar, ¿lo que la persona cree que ha pasado es lo que ha pasado?** Un error que se ve se corrige;
uno que no se ve llega a un cliente.

Es consejo, no un gate, y no toca código: los hallazgos se enseñan.

## Antes de empezar

1. **Una tarea, no una pantalla.** Escríbela en una frase, con quién la hace, cada cuánto y qué se rompe si sale mal:
   «Un agente llama porque no puede entrar; su supervisor le da una contraseña nueva; cada semana; si sale mal, no
   atiende». Si te dan una pantalla, elige su tarea más cara de equivocar y di cuál. De una a dos tareas por pasada.
2. **Lo decidido.** Busca la pantalla en `docs/DECISIONS.md`. Un hallazgo que choca con una DD se enseña como «choca con
   la DD-N, y esto es lo nuevo», nunca como un descuido.
3. **En el navegador, de principio a fin**, con los datos de siempre y sin preparar la pantalla para que salga bien:
   columnas, filtros y permisos como los tiene quien llega. Captura en cada paso. En local,
   `npm run ng -- serve supervisor --port 4405`.

## Las siete preguntas

En cada paso, las que apliquen. Una que no aplica se dice y se salta.

1. **¿Sabe qué tocar?** Lo que hace falta está a la vista, o hay algo a la vista que lleva a ello. Lo que está escondido de
   inicio cuenta como escondido.
2. **¿Qué cree que ha pasado?** Escribe la frase que diría después de cada acción y compárala con el dato. Primero se
   quita la señal que dice más de lo que se sabe; después se añade la que falta.
3. **¿Tiene lo que pide el paso siguiente?** El dato que necesita ahora (la clave nueva, a quién avisar) está delante, sin
   recordarlo de otra pantalla.
4. **¿Un mismo gesto hace dos cosas?** Con un filtro puesto, con filas marcadas que ya no se ven, con otra pestaña: lo que
   se va a tocar es lo que se ve. Prueba también el doble clic y el control de al lado.
5. **¿Hasta dónde llega?** Quién más lo nota (el agente en una llamada, el grupo que se queda sin nadie, el cliente en
   cola), si se dice **antes** de aceptar, y qué deshace de verdad «Deshacer» o «Descartar cambios».
6. **¿Y si se interrumpe?** Atrás, recargar, volver mañana, otra persona cambiándolo a la vez.
7. **¿«No» o «no contesta»?** Un rechazo y un servidor que no responde son dos mensajes: tras el segundo no se sabe si se
   hizo, y la pantalla no puede decir «no se ha guardado». El prototipo no tiene servidor: esto sale como pregunta para
   la entrega, no como fallo de la pantalla.

## Qué es un hallazgo

- **Visto, no deducido.** Lo has reproducido y tienes la captura. Lo que solo sale de leer el código se marca «sin ver».
- **Gravedad = daño × frecuencia, y lo que no se nota sube un escalón.** `ALTA`: acaba mal y no se entera, o se queda
  sin poder terminar. `MEDIA`: termina con un rodeo o preguntando a otro. `BAJA`: duda y sigue.
- **Si la causa está en una pieza compartida** (`sc-list-page`, un diálogo), pruébalo en otra pantalla que la use y
  cuéntalo una vez, con las pantallas donde lo has visto.
- **El arreglo más barato primero**: quitar, usar lo que ya hay, cambiar el texto, mover, añadir.
- **Lo que no se puede saber mirando** (si alguien lo encuentra, si lo entiende) no se afirma: se dice qué lo desmentiría
  y se prueba con personas (`probar-prototipos`, que también vale con una sola versión).
- Lo que sea de contraste, texto, espacio o foco es de su `better-*`: se anota en una línea y no se juzga aquí.

## Lo que esta revisión no pide

Cosas que dicen los libros y aquí ya están decididas de otra manera; proponerlas es ruido:

- Dejar «Guardar» encendido y quejarse al pulsar: va apagado, con lo que falta a la vista (DD-219).
- Cambiar las confirmaciones por «Deshacer»: borrar pregunta, con su verbo y su nombre (DD-218, DD-242).
- Contar el resultado en el propio botón: va en el toast (DD-211).
- Un nombre bajo cada icono: la regla de los cinco segundos y el tooltip (DD-200).
- Texto de 16, interlineado de 1,6, rejilla de 8: mandan el Kit y la escalera 7 · 14 · 28.
- Notas del 1 al 10, celebraciones, y porcentajes de mejora que nadie ha medido aquí.

## Cómo se cuenta

Primero, en una frase, si la tarea sale o no. Después, una tabla ordenada por gravedad, con diez filas como mucho:

| Gravedad | Paso | Qué ve | Qué cree | Qué es verdad | Arreglo |
| --- | --- | --- | --- | --- | --- |

Cierra con lo que has recorrido y ha salido bien, lo que no has podido ver y las preguntas para la entrega. Si no hay
hallazgos, «La tarea sale y dice la verdad en cada paso» es un resultado completo: no se rellena.
