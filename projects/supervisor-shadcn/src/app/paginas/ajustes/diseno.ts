import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Barra } from '@app/comun/barra';
import { SieteDias } from '@app/comun/semana';
import { Leccion, LoMarcado } from './leccion';

/**
 * Las decisiones de diseño de la herramienta, contadas como en un libro: una idea, dos ejemplos y una regla que sirve para
 * la pantalla siguiente. Los ejemplos son las piezas de verdad, así que cambian con el tema y con lo que cambie en ellas.
 */
@Component({
  selector: 'app-diseno',
  imports: [RouterLink, NgIcon, HlmButton, HlmFieldImports, HlmInputImports, Barra, Leccion, LoMarcado, SieteDias],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra texto="Por qué cada pantalla es como es">
      <button hlmBtn variant="outline" [attr.aria-pressed]="borroso()" class="aria-pressed:bg-primary/10! aria-pressed:border-primary/40!" title="Entornar los ojos" (click)="borroso.set(!borroso())"><ng-icon name="lucideEye" /><span class="max-lg:sr-only">Entornar los ojos</span></button>
      <button hlmBtn variant="outline" [attr.aria-pressed]="gris()" class="aria-pressed:bg-primary/10! aria-pressed:border-primary/40!" title="Quitar el color" (click)="gris.set(!gris())"><ng-icon name="lucideContrast" /><span class="max-lg:sr-only">Quitar el color</span></button>
    </app-barra>

    <div class="pagina leccionario" [class.borroso]="borroso()" [class.gris]="gris()">
      <p class="max-w-[62ch] text-lg leading-relaxed text-pretty">Diez decisiones, cada una con dos ejemplos y una regla para la próxima pantalla. Señala o toca una nota y se enfoca aquello de lo que habla. Arriba están los dos trucos de siempre para juzgar una pantalla: <ng-icon name="lucideEye" class="align-[-0.15em]" aria-hidden="true" />&nbsp;entornar los ojos y <ng-icon name="lucideContrast" class="align-[-0.15em]" aria-hidden="true" />&nbsp;quitarle el color. Y al final te espera <a routerLink="." fragment="practica" class="text-primary underline underline-offset-4">una con seis fallos</a> para que los busques tú.</p>

      <nav aria-label="Las diez decisiones" class="mt-8 grid gap-x-8 gap-y-6 @2xl:grid-cols-3">
        @for (g of grupos; track g.nombre) {
          <div>
            <h2 class="text-muted-foreground text-xs">{{ g.nombre }}</h2>
            <ol class="mt-1.5">
              @for (x of g.lecciones; track x.n) { <li><a routerLink="." [fragment]="'leccion-' + x.n" class="hover:bg-muted focus-visible:ring-ring/50 -mx-2 flex gap-2.5 rounded-md px-2 py-1 text-sm outline-none focus-visible:ring-3"><span class="text-muted-foreground w-5 shrink-0 text-right tabular-nums">{{ x.n }}</span>{{ x.titulo }}</a></li> }
            </ol>
          </div>
        }
      </nav>

      <h2 class="grupo">Qué se lee primero</h2>
      <div class="lecciones">
        <app-leccion [numero]="1" [titulo]="t(1)" salvo="en Análisis, donde se viene a comparar. Ahí las cifras van juntas." ruta="/" donde="Ahora" regla="Antes de dibujar nada, escribe la pregunta. Lo más grande de la pantalla es su respuesta.">
          Quien entra en Ahora viene con una pregunta: si hay alguien esperando. Seis cifras iguales le obligan a contestársela. Una frase ya viene contestada.
          <div antes class="grid grid-cols-2 gap-2 @lg:grid-cols-3">
            @for (k of cifras; track k[0]) {
              <div class="rounded-lg border p-3">
                <div class="text-muted-foreground text-xs">@if (k[0] === 'AHT') { <span appTrazo="underline" nota="Siglas que hay que saberse de memoria.">{{ k[0] }}</span> } @else { {{ k[0] }} }</div>
                <div class="mt-2.5 text-xl leading-6 font-semibold tabular-nums">@if (k[0] === 'En cola') { <span appTrazo="circle" nota="Lo urgente está aquí, del mismo tamaño que todo lo demás." class="inline-block">{{ k[1] }}</span> } @else { {{ k[1] }} }</div>
              </div>
            }
          </div>
          <div ahora>
            <div class="text-2xl font-semibold tracking-tight"><span appTrazo="underline" nota="La respuesta, en una frase y lo más grande de la pantalla.">3 clientes esperando</span></div>
            <p class="text-muted-foreground mt-2 text-sm">El que más lleva 20:07, <span appTrazo="highlight" nota="Y a dónde hay que ir, sin abrir nada más." class="text-foreground">en Citas</span></p>
            <div class="mt-6 flex justify-between gap-4 text-sm"><span>Contestadas a tiempo hoy</span><span class="text-muted-foreground tabular-nums">87 %, objetivo 80 %</span></div>
            <div class="bg-muted mt-2 h-1.5 rounded-full"><div class="bg-success h-full w-[87%] rounded-full"></div></div>
          </div>
        </app-leccion>

        <app-leccion [numero]="2" [titulo]="t(2)" salvo="en una tabla de números. Lo que ayuda ahí es que estén alineados." ruta="/equipo" donde="Equipo" regla="Si todo pesa, nada pesa. En una ficha, antes de agrandar lo importante, apaga lo que no lo es.">
          Una cosa grande por pantalla, la de la lección anterior. Dentro de cada fila o ficha, el mismo tamaño para todo: negrita solo para el nombre y gris para el resto.
          <div antes class="mx-auto w-fit">
            <div class="grid gap-1" appTrazo="bracket" nota="Cuatro líneas en negrita. El ojo no sabe por cuál empezar.">
              <div class="text-lg font-bold">Carmen Rivas</div>
              <div class="font-bold"><span appTrazo="crossed-off" nota="Etiquetas de más: un correo ya se ve que es un correo.">Correo:</span> carmen.rivas&#64;example.com</div>
              <div class="font-bold">Grupo: Citas</div>
              <div class="font-bold">Estado: En descanso</div>
            </div>
          </div>
          <div ahora class="mx-auto grid w-fit gap-1 text-sm">
            <div><span class="font-medium" appTrazo="underline" nota="Una sola cosa en negrita: el nombre.">Carmen Rivas</span></div>
            <div class="text-muted-foreground grid gap-1" appTrazo="bracket" nota="Los mismos datos, del mismo tamaño y más claros. Están cuando los buscas."><span>carmen.rivas&#64;example.com</span><span>Citas, en descanso</span></div>
          </div>
        </app-leccion>

        <app-leccion [numero]="3" [titulo]="t(3)" salvo="si llegas desde otra ficha. Entonces la flecha dice a dónde vuelve." ruta="/repositorios/horarios/1" donde="un horario" [real]="true" regla="Por cada palabra que ya está en pantalla, pregúntate si la segunda vez ayuda. Casi nunca.">
          La miga de pan parecía obligatoria. Pero el menú ya dice en qué sección estás, el panel dice en qué lista y el título dice qué has abierto.
          <div antes class="text-sm">
            <div class="text-muted-foreground flex flex-wrap items-center gap-1.5 border-b pb-3">Repositorios <ng-icon name="lucideChevronRight" /> Horarios <ng-icon name="lucideChevronRight" /> <span appTrazo="circle" nota="Una vez." class="text-foreground px-1">Horario general</span></div>
            <div class="mt-5 flex items-center justify-between gap-3"><span class="text-xl font-semibold"><span appTrazo="circle" nota="Y otra, justo debajo.">Horario general</span></span></div>
            <div class="text-muted-foreground mt-5">Horario estándar de oficina</div>
          </div>
          <div ahora class="text-sm">
            <div class="flex items-center gap-2.5 border-b pb-3"><span appTrazo="box" nota="La flecha vuelve a donde estabas. No hace falta el camino entero." class="grid size-6 place-items-center"><ng-icon name="lucideArrowLeft" class="text-base" /></span><span class="ms-9 text-lg font-medium" appTrazo="underline" nota="El nombre, una vez. Y la línea que sobra, para el contenido.">Horario general</span></div>
            <div class="text-muted-foreground mt-5">Horario estándar de oficina</div>
          </div>
        </app-leccion>
      </div>

      <h2 class="grupo">Que se entienda sin leer</h2>
      <div class="lecciones">
        <app-leccion [numero]="4" [titulo]="t(4)" salvo="en los canales. Cada uno tiene su color en toda la plataforma y ya se reconoce." ruta="/" donde="Ahora" regla="Antes de darle color a algo, piensa qué tiene que hacer quien lo vea. Si es nada, gris.">
          Un color para cada estado parece ordenado, pero gasta el único aviso que se ve de lejos. Aquí el rojo es para lo que alguien tiene que mover ya: quien espera de más, un grupo sin nadie libre, una llamada sin devolver.
          <ul antes class="mx-auto grid max-w-80 gap-2.5 text-sm">
            @for (e of estados; track e[0]; let i = $index) {
              <li class="flex items-center justify-between gap-4"><span>{{ e[0] }}</span>
                @if (i === 2) { <span class="rounded-full px-2.5 py-0.5 text-xs font-medium text-white" [style.background]="e[2]" appTrazo="circle" nota="El que va mal es este. Cuesta verlo entre tanto color.">{{ e[1] }}</span> }
                @else { <span class="rounded-full px-2.5 py-0.5 text-xs font-medium text-white" [style.background]="e[2]">{{ e[1] }}</span> }
              </li>
            }
          </ul>
          <ul ahora class="mx-auto grid max-w-80 gap-2.5 text-sm">
            @for (e of estados; track e[0]; let i = $index) {
              <li class="flex items-center justify-between gap-4"><span [class.font-medium]="i === 2">{{ e[0] }}</span>
                @if (i === 2) { <span class="bg-destructive/10 text-destructive rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums" appTrazo="circle" nota="Un solo rojo, con el tiempo que lleva. Se ve desde la puerta.">20:07</span> }
                @else { <span class="text-muted-foreground py-0.5 text-xs">{{ e[3] }}</span> }
              </li>
            }
          </ul>
        </app-leccion>

        <app-leccion [numero]="5" [titulo]="t(5)" salvo="en una gráfica con dos líneas. La leyenda hace falta, y cuanto más cerca, mejor." ruta="/repositorios/horarios" donde="Horarios" [real]="true" regla="Enséñalo a alguien sin decirle qué es. Lo que te pregunte va escrito dentro del dibujo.">
          El primer dibujo de un horario eran siete rayas finas: bonito y mudo. El de ahora enseña los siete días que vienen, con sus horas y el motivo de los que cierran.
          <div antes class="mx-auto max-w-80">
            <div class="me-5 grid gap-2 py-2" appTrazo="bracket" nota="¿Cada raya es un día? ¿Empieza en lunes? ¿A qué hora abre? Hay que adivinarlo.">
              @for (d of [58, 58, 58, 58, 58, 21, 0]; track $index) { <div class="bg-muted relative h-2 overflow-hidden rounded-full"><span class="bg-primary/75 absolute inset-y-0 rounded-full" [style.left.%]="d === 21 ? 37 : 33" [style.width.%]="d"></span></div> }
            </div>
          </div>
          <div ahora class="mx-auto max-w-80">
            @if (horario(); as h) { <app-siete-dias [horario]="h" appTrazo="bracket" nota="Hoy va el primero. El día que cierra dice por qué, y las horas están al lado." class="me-5" /> }
          </div>
        </app-leccion>

        <app-leccion [numero]="6" [titulo]="t(6)" salvo="en una tabla larga, donde la raya ayuda a no saltar de fila." ruta="/analisis" donde="Análisis" regla="Quita todas las rayas. Vuelve a poner solo las que eches de menos.">
          Un marco es la forma más rápida de separar dos cosas, y la que más ruido deja. Con un hueco mayor se entiende lo mismo y se lee antes.
          <div antes class="rounded-lg border p-3 text-sm" appTrazo="bracket" nota="Cuatro marcos y cuatro rayas para tres datos.">
            <div class="border-b pb-2 font-medium">Citas</div>
            <div class="mt-3 grid grid-cols-3 gap-2">
              @for (x of trio; track x[0]) { <div class="rounded-md border p-2"><div class="text-muted-foreground border-b pb-1 text-xs">{{ x[0] }}</div><div class="pt-1 font-medium tabular-nums">{{ x[1] }}</div></div> }
            </div>
          </div>
          <div ahora class="text-sm">
            <div class="font-medium">Citas</div>
            <div class="mt-4 flex">
              @for (x of trio; track x[0]) {
                <div><div class="text-muted-foreground text-xs">{{ x[0] }}</div><div class="mt-0.5 text-lg font-medium tabular-nums">{{ x[1] }}</div></div>
                @if ($first) { <span class="hueco w-10" appTrazo="hueco" nota="Este hueco hace de marco. El dato va pegado a su nombre y lejos del siguiente."></span> } @else if (!$last) { <span class="w-10"></span> }
              }
            </div>
          </div>
        </app-leccion>

        <app-leccion [numero]="7" [titulo]="t(7)" salvo="en una lista muy densa. Se encoge todo, pero el de fuera sigue siendo el mayor." ruta="/entrar" donde="la entrada" regla="El hueco de fuera, el doble que el de dentro. Con eso sobra la mitad de las rayas.">
          Cuando todo está a la misma distancia, el ojo no sabe qué va con qué. Aquí hay 8 píxeles entre un campo y su nombre, y 16 hasta el siguiente. Los huecos están pintados para que se vean.
          <div antes class="mx-auto max-w-64 text-sm">
            <div class="leading-none font-medium">Correo</div><div class="hueco h-3">12</div><div class="h-8 rounded-lg border"></div>
            <div class="hueco h-3">12</div><div class="w-fit leading-none font-medium" appTrazo="circle" nota="Lo mismo por arriba que por abajo. ¿De qué campo es este nombre?">Contraseña</div><div class="hueco h-3">12</div><div class="h-8 rounded-lg border"></div>
          </div>
          <div ahora class="mx-auto max-w-64 text-sm">
            <div class="leading-none font-medium">Correo</div><div class="hueco h-2">8</div><div class="h-8 rounded-lg border"></div>
            <div class="hueco h-4" appTrazo="bracket" nota="Aquí el doble: se ve dónde acaba uno y empieza el otro.">16</div>
            <div><div class="leading-none font-medium">Contraseña</div><div class="hueco h-2">8</div><div class="h-8 rounded-lg border"></div></div>
          </div>
        </app-leccion>
      </div>

      <h2 class="grupo">Menos que decidir</h2>
      <div class="lecciones">
        <app-leccion [numero]="8" [titulo]="t(8)" salvo="en una lista con un botón por fila. Se llena solo el de la más urgente." ruta="/repositorios/festivos" donde="Festivos" regla="En cada pantalla, un solo botón lleno. Si te salen dos, es que son dos pantallas.">
          Un botón lleno dice «esto es lo siguiente». Si hay tres, no lo dice ninguno, y el de eliminar pesa igual que el de guardar.
          <div antes class="flex justify-center">
            <span class="flex flex-wrap justify-center gap-2" appTrazo="underline" nota="Tres botones llenos. ¿Cuál es el que toca?"><button type="button" hlmBtn>Eliminar</button><button type="button" hlmBtn>Descartar</button><button type="button" hlmBtn>Guardar</button></span>
          </div>
          <div ahora class="flex items-center justify-center gap-2">
            <button type="button" hlmBtn variant="ghost">Descartar</button>
            <button type="button" hlmBtn appTrazo="underline" nota="Lo que se viene a hacer, lleno. Lo otro, al lado y sin fondo.">Guardar</button>
            <button type="button" hlmBtn variant="ghost" size="icon" class="ms-9" appTrazo="circle" nota="Lo que casi nunca se toca, guardado. Eliminar está aquí."><ng-icon name="lucideEllipsis" /></button>
          </div>
        </app-leccion>

        <app-leccion [numero]="9" [titulo]="t(9)" salvo="si la tercera opción se usa a diario de verdad." ruta="/ajustes/apariencia" donde="Apariencia" [real]="true" regla="Lo que se cambia a diario, con un interruptor. Lo que se elige una vez, en Ajustes y con todas sus opciones.">
          El menú de tu cuenta tenía siete filas. Tres eran para elegir entre claro y oscuro, y dos no se tocan casi nunca. Ahora tiene tres, y lo demás sigue entero en Ajustes.
          <div antes class="mx-auto w-56 rounded-lg border p-1 text-sm shadow-md">
            <div class="text-muted-foreground px-2 py-1 text-xs">Aspecto</div>
            <div appTrazo="bracket" nota="Tres filas, cuando casi siempre se pasa de uno a otro.">@for (x of ['Claro', 'Oscuro', 'Como el sistema']; track x) { <div class="flex items-center gap-2 px-2 py-1"><span class="size-3 rounded-full border" [class]="$first ? 'border-primary border-4' : ''"></span>{{ x }}</div> }</div>
            <div class="mt-1 border-t px-2 pt-2 pb-1">Cambiar el color</div>
            <div class="px-2 py-1"><span appTrazo="crossed-off" nota="Esto se mira una vez. Está en Ajustes, General.">Ver la bienvenida</span></div>
            <div class="px-2 py-1">Cambios recientes</div>
            <div class="mt-1 border-t px-2 pt-2 pb-1">Salir</div>
          </div>
          <div ahora class="mx-auto w-56 rounded-lg border p-1 text-sm shadow-md">
            <div class="flex items-center gap-2 px-2 py-1"><ng-icon name="lucideMoon" />Modo oscuro<span appTrazo="circle" nota="Dice cómo está y se cambia en el mismo sitio." class="ms-auto flex"><span class="bg-input flex h-4.5 w-8 items-center rounded-full p-0.5"><span class="bg-background size-3.5 rounded-full shadow-xs"></span></span></span></div>
            <div class="flex items-center gap-2 px-2 py-1"><ng-icon name="lucideHistory" />Cambios recientes</div>
            <div class="mt-1 flex items-center gap-2 border-t px-2 pt-2 pb-1"><ng-icon name="lucideLogOut" />Salir</div>
          </div>
        </app-leccion>

        <app-leccion [numero]="10" [titulo]="t(10)" salvo="al eliminar algo que se usa en otro sitio. Ahí se pregunta, y se dice dónde." ruta="/ajustes/historial" donde="el Historial" regla="Pregunta solo si no tiene vuelta atrás. Para todo lo demás, deshacer.">
          «¿Seguro?» se contesta sin leer a partir de la segunda vez. Hacerlo al momento y dejar la vuelta atrás a la vista protege más y cuesta menos.
          <div antes class="mx-auto max-w-72 rounded-xl border p-4 text-sm shadow-lg">
            <div class="text-base font-medium"><span appTrazo="underline" nota="Un aviso igual que todos los demás. Nadie lo lee.">¿Seguro que quieres continuar?</span></div>
            <p class="text-muted-foreground mt-1.5">Se va a quitar la etiqueta «Urgente».</p>
            <div class="mt-4 flex justify-end gap-2"><button type="button" hlmBtn variant="outline" size="sm">Cancelar</button><button type="button" hlmBtn size="sm" appTrazo="circle" nota="Un clic más cada vez, aunque casi siempre fuera lo que querías.">Aceptar</button></div>
          </div>
          <div ahora class="mx-auto flex max-w-80 items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg">
            <ng-icon name="lucideCheck" class="text-success-ink text-base" /><span class="min-w-0 flex-1">Has quitado la etiqueta «Urgente»</span><span class="font-medium" appTrazo="circle" nota="Equivocarse cuesta un clic. Acertar, ninguno.">Deshacer</span>
          </div>
        </app-leccion>
      </div>

      <h2 class="grupo">Ahora tú</h2>
      <p class="text-muted-foreground mt-1 mb-6 max-w-[62ch] text-sm">Una ficha de grupo inventada, con seis fallos de las lecciones de arriba. Búscalos antes de mirar.</p>
      <app-leccion [practica]="true">
        <div antes class="text-sm">
          <div class="text-muted-foreground flex items-center gap-1.5">Equipo <ng-icon name="lucideChevronRight" /> Grupos <ng-icon name="lucideChevronRight" /> Citas</div>
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span class="text-xl font-semibold" appTrazo="circle" nota="El nombre, dos veces seguidas. Lección 3.">Citas</span>
            <span class="flex gap-2" appTrazo="underline" nota="Tres botones llenos, y ninguno manda. Lección 8."><button type="button" hlmBtn size="sm">Duplicar</button><button type="button" hlmBtn size="sm">Exportar</button><button type="button" hlmBtn size="sm">Guardar</button></span>
          </div>
          <div class="me-4 mt-5 rounded-lg border p-3" appTrazo="bracket" nota="Cajas dentro de una caja, para tres números. Lección 6.">
            <div class="grid grid-cols-3 gap-2">
              @for (x of [['SL', '81 %'], ['ASA', '00:48'], ['AHT', '03:47']]; track x[0]) { <div class="rounded-md border p-2.5"><div class="text-muted-foreground text-xs">@if (x[0] === 'ASA') { <span appTrazo="underline" nota="Tres siglas, y ninguna dice si hay alguien esperando. Lección 1.">{{ x[0] }}</span> } @else { {{ x[0] }} }</div><div class="mt-1 text-base font-medium tabular-nums">{{ x[1] }}</div></div> }
            </div>
          </div>
          <div class="mt-5 grid gap-5 @lg:grid-cols-2">
            <ul class="grid content-start gap-2">
              @for (e of [['Laura Díaz', 'Libre', '#2e7d32'], ['Hugo Serra', 'Hablando', '#1565c0'], ['Carmen Rivas', 'Descanso, 43 min', '#6a1b9a']]; track e[0]) {
                <li class="flex items-center justify-between gap-3"><span>{{ e[0] }}</span>
                  @if ($last) { <span class="me-7 rounded-full px-2 py-0.5 text-xs font-medium text-white" [style.background]="e[2]" appTrazo="circle" nota="Lleva 43 minutos de descanso y es un color más. Lección 4.">{{ e[1] }}</span> }
                  @else { <span class="me-7 rounded-full px-2 py-0.5 text-xs font-medium text-white" [style.background]="e[2]">{{ e[1] }}</span> }
                </li>
              }
            </ul>
            <div class="leading-none">
              <div class="font-medium">Espera máxima</div><div class="mt-2.5 h-8 rounded-lg border"></div>
              <div class="mt-2.5 w-fit font-medium" appTrazo="circle" nota="Todo a la misma distancia: ¿de qué campo es? Lección 7.">Mensaje</div><div class="mt-2.5 h-8 rounded-lg border"></div>
            </div>
          </div>
        </div>
      </app-leccion>

      <h2 class="grupo">Con qué está hecho</h2>
      <p class="text-muted-foreground mt-1 max-w-[62ch] text-sm">Cinco letras, cuatro trabajos para el color y tres huecos. Cambia de tema en <a routerLink="/ajustes/apariencia" class="text-primary underline underline-offset-4">Apariencia</a> y esto cambia contigo.</p>
      <div class="mirada mt-6 grid gap-x-12 gap-y-10 @3xl:grid-cols-3">
        <section>
          <h3 class="font-medium">Cinco tamaños de letra</h3>
          <dl class="mt-4 grid gap-3">
            @for (x of letras; track x.px) { <div class="flex items-baseline justify-between gap-4"><dt [class]="x.clase">{{ x.ejemplo }}</dt><dd class="text-muted-foreground shrink-0 text-xs tabular-nums">{{ x.px }}</dd></div> }
          </dl>
        </section>
        <section>
          <h3 class="font-medium">Un color para cada trabajo</h3>
          <dl class="mt-4 grid gap-3 text-sm">
            @for (x of colores; track x.nombre) { <div class="flex items-center gap-3"><dt class="flex -space-x-1.5">@for (c of x.tonos; track c) { <span class="ring-background size-6 rounded-full ring-2" [class]="c"></span> }</dt><dd>{{ x.nombre }}<span class="text-muted-foreground block text-xs">{{ x.para }}</span></dd></div> }
          </dl>
        </section>
        <section>
          <h3 class="font-medium">Huecos que se doblan</h3>
          <dl class="mt-4 grid gap-3 text-sm">
            @for (x of huecos; track x.px) { <div class="flex items-center gap-3"><dt class="text-muted-foreground w-5 text-right text-xs tabular-nums">{{ x.px }}</dt><dd class="flex items-center gap-3"><span class="bg-primary/70 h-3.5 rounded-[3px]" [style.width.px]="x.px"></span>{{ x.para }}</dd></div> }
          </dl>
        </section>
      </div>

      <h2 class="grupo">Seis preguntas para cualquier pantalla</h2>
      <p class="text-muted-foreground mt-1 max-w-[62ch] text-sm">Valen para esta herramienta y para la que abras mañana.</p>
      <ol class="mt-6 grid gap-x-12 gap-y-7 @2xl:grid-cols-2">
        @for (p of preguntas; track p[0]) { <li class="flex gap-4"><span class="text-primary w-5 shrink-0 text-lg leading-6 font-medium tabular-nums">{{ $index + 1 }}</span><div><h3 class="font-medium">{{ p[0] }}</h3><p class="text-muted-foreground mt-1 max-w-[52ch] text-sm leading-relaxed">{{ p[1] }}</p></div></li> }
      </ol>
      <p class="text-muted-foreground mt-16 max-w-[62ch] border-t pt-6 text-sm">La manera de contarlo, con un antes y un ahora, es la del libro <a href="https://refactoringui.com" target="_blank" rel="noopener" class="text-primary underline underline-offset-4">Refactoring UI</a>. Las decisiones, los textos y los ejemplos son de esta herramienta.</p>
    </div>
  `,
})
export class Diseno {
  protected readonly borroso = signal(false);
  protected readonly gris = signal(false);
  private readonly horarios = inject(HorariosStore);
  protected readonly horario = computed(() => this.horarios.items()[0]);

  protected readonly grupos = [
    { nombre: 'Qué se lee primero', lecciones: [{ n: 1, titulo: 'Di la respuesta, no los datos' }, { n: 2, titulo: 'Apaga lo demás en vez de gritar' }, { n: 3, titulo: 'Dilo una sola vez' }] },
    { nombre: 'Que se entienda sin leer', lecciones: [{ n: 4, titulo: 'El color, solo para lo que pide algo' }, { n: 5, titulo: 'Un dibujo se lee sin leyenda' }, { n: 6, titulo: 'Separa con aire antes que con rayas' }, { n: 7, titulo: 'Entre grupos, el doble de hueco' }] },
    { nombre: 'Menos que decidir', lecciones: [{ n: 8, titulo: 'Un solo botón manda' }, { n: 9, titulo: 'En el menú, solo lo de cada día' }, { n: 10, titulo: 'Mejor deshacer que preguntar' }] },
  ] as const;
  protected readonly t = (n: number): string => this.grupos.flatMap((g) => [...g.lecciones]).find((x) => x.n === n)?.titulo ?? '';

  protected readonly cifras = [['En cola', '3'], ['Atendidas', '412'], ['Abandonadas', '25'], ['SL', '87 %'], ['AHT', '03:47'], ['Logueados', '24']] as const;
  protected readonly estados = [['Ventas', 'Operativo', '#2e7d32', 'Nadie espera'], ['Facturación', 'En pausa', '#6a1b9a', 'Nadie espera'], ['Citas', 'Saturado', '#c2410c', ''], ['Pedidos', 'Estable', '#1565c0', 'Nadie espera']] as const;
  protected readonly trio = [['Esperan', '2'], ['Libres', '0 de 4'], ['A tiempo', '81 %']] as const;
  protected readonly letras = [
    { px: 24, clase: 'text-2xl font-semibold tracking-tight', ejemplo: '3 esperando' },
    { px: 18, clase: 'text-lg font-medium tracking-tight', ejemplo: 'Horario general' },
    { px: 16, clase: 'text-base font-medium', ejemplo: 'Cuándo se atiende' },
    { px: 14, clase: 'text-sm', ejemplo: 'Atención al cliente' },
    { px: 12, clase: 'text-muted-foreground text-xs', ejemplo: 'hace 3 h 40 min' },
  ];
  protected readonly colores = [
    { nombre: 'Leer', para: 'Dos tintas: lo principal y lo que acompaña', tonos: ['bg-foreground', 'bg-muted-foreground'] },
    { nombre: 'Hacer', para: 'El botón, el enlace y lo elegido', tonos: ['bg-primary'] },
    { nombre: 'Avisar', para: 'Bien, ojo y mal', tonos: ['bg-success', 'bg-warning', 'bg-destructive'] },
    { nombre: 'Reconocer', para: 'Teléfono, chat, WhatsApp y correo', tonos: ['bg-canal-telefono', 'bg-canal-chat', 'bg-canal-whatsapp', 'bg-canal-email'] },
  ];
  protected readonly huecos = [{ px: 8, para: 'Un campo y su nombre' }, { px: 16, para: 'Un campo y el siguiente' }, { px: 32, para: 'Encima y debajo de cada apartado' }];
  protected readonly preguntas = [
    ['Si entornas los ojos, ¿qué queda?', 'Lo que siga viéndose es lo que la pantalla dice de verdad. Si no es lo importante, sobra algo por delante.'],
    ['¿Y en blanco y negro?', 'Si sin color no se sabe qué va mal, lo estaba diciendo solo el color. Falta una palabra, un peso o un sitio.'],
    ['¿Cuántos botones llenos hay?', 'Uno. Con dos, quien llega tiene que decidir antes de empezar.'],
    ['¿Qué pasa con cero y con mil?', 'Casi todo se dibuja con cinco filas. Vacía, tiene que decir por dónde se empieza. Llena, tiene que poder buscarse.'],
    ['¿Se puede decir en voz alta?', 'Lee los textos como si se los dijeras a alguien. «Gestión de franjas» no se dice. «A qué hora abrimos» sí.'],
    ['¿Y si me equivoco?', 'Haz el gesto más torpe que se te ocurra. Si da miedo, falta un «Deshacer».'],
  ] as const;

  constructor() {
    const aDonde = toSignal(inject(ActivatedRoute).fragment);
    effect(() => {
      const id = aDonde();
      if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 60);
    });
  }
}
