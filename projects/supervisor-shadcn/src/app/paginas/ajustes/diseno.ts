import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Barra } from '@app/comun/barra';
import { SieteDias } from '@app/comun/semana';
import { Leccion } from './leccion';
import { Practica } from './practica';
import { Apunte, LoMarcado } from './trazos';

/**
 * Las decisiones de diseño de la herramienta, contadas como en un libro: una idea, dos ejemplos y una regla que sirve para
 * la pantalla siguiente. Los ejemplos son las piezas de verdad, así que cambian con el tema y con lo que cambie en ellas.
 */
@Component({
  selector: 'app-diseno',
  imports: [RouterLink, NgIcon, HlmButton, HlmFieldImports, HlmInputImports, Apunte, Barra, Leccion, LoMarcado, Practica, SieteDias],
  host: { class: 'bg-muted/60 flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra texto="Por qué cada pantalla es como es" class="bg-background!" />

    <div class="pagina leccionario">
      <div class="bg-card grid gap-x-10 gap-y-6 rounded-2xl border p-4 @xl:p-6 @3xl:grid-cols-[1.35fr_1fr] @3xl:p-8">
        <div>
          <h2 class="text-2xl leading-8 font-semibold tracking-tight text-balance">Diez decisiones, explicadas a lápiz</h2>
          <p class="text-foreground/80 mt-3 max-w-[52ch] text-lg leading-relaxed text-pretty">Cada una enseña cómo se suele hacer, cómo está aquí y qué hacer en tu próxima pantalla. Al final hay <a routerLink="." fragment="practica" class="text-primary font-medium underline underline-offset-4">una con seis fallos</a> para que los caces tú.</p>
        </div>
        <ul class="bg-muted grid content-center gap-3 rounded-xl px-5 py-4 text-base">
          <li class="flex items-center gap-4"><svg viewBox="0 0 44 24" class="h-6 w-11 shrink-0" data-lado="antes" aria-hidden="true"><path class="flecha puesta" pathLength="1" d="M35 5C25 1 6 2 4 11c-1 9 20 11 30 8 9-3 9-13-4-16-9-2-20 0-24 4" /></svg>En rojo, lo que falla</li>
          <li class="flex items-center gap-4"><svg viewBox="0 0 44 24" class="h-6 w-11 shrink-0" data-lado="ahora" aria-hidden="true"><path class="flecha puesta" pathLength="1" d="M3 14c12-3 26-3 38-2C30 13 18 15 6 18" /></svg>En verde, lo que funciona</li>
          <li class="flex items-center gap-4"><ng-icon name="lucideMousePointer2" class="text-muted-foreground w-11! shrink-0 text-lg" aria-hidden="true" />Pasa por un ejemplo, o tócalo, y se apaga lo demás</li>
        </ul>
      </div>

      <nav aria-label="Las diez decisiones" class="mt-4 grid gap-4 @3xl:grid-cols-3">
        @for (g of grupos; track g.nombre) {
          <div class="bg-card rounded-2xl border p-4 @xl:p-5">
            <h2 class="px-2 text-base font-medium">{{ g.nombre }}</h2>
            <ol class="mt-2">
              @for (x of g.lecciones; track x.n) { <li><a routerLink="." [fragment]="'leccion-' + x.n" class="hover:bg-muted focus-visible:ring-ring/50 flex gap-3 rounded-lg px-2 py-1.5 text-base leading-6 outline-none focus-visible:ring-3"><span class="text-muted-foreground w-5 shrink-0 tabular-nums">{{ x.n }}</span>{{ x.titulo }}</a></li> }
            </ol>
          </div>
        }
      </nav>

      <!-- Siempre a la vista: por dónde vas y cuánto queda. -->
      <div class="por-donde">
        <p class="min-w-0 basis-full truncate text-sm font-medium @xl:flex-1 @xl:basis-0">{{ parte() }}</p>
        <nav class="flex w-full justify-between gap-1 @xl:w-auto @xl:gap-2.5" aria-label="Ir a una lección">
          @for (g of grupos; track g.nombre) {
            <span class="flex @sm:gap-0.5">@for (x of g.lecciones; track x.n) { <a routerLink="." [fragment]="'leccion-' + x.n" class="paso" [class.hecho]="x.n < actual()" [attr.aria-current]="x.n === actual() ? 'step' : null" [attr.aria-label]="'Lección ' + x.n + ', ' + x.titulo" [title]="x.titulo">{{ x.n }}</a> }</span>
          }
          <a routerLink="." fragment="practica" class="paso" [attr.aria-current]="actual() === 11 ? 'step' : null" aria-label="Ahora tú, una pantalla con seis fallos" title="Ahora tú"><ng-icon name="lucidePencil" /></a>
        </nav>
      </div>

      <div class="portada"><p>Primera parte</p><h2>{{ grupos[0].nombre }}</h2><p>Antes de leer nada, la vista ya ha elegido dónde mirar. Estas tres eligen por ella.</p></div>
      <div class="lecciones">
        <app-leccion [numero]="1" [titulo]="t(1)" regla="Escribe la pregunta con la que llega la gente. Lo más grande de la pantalla es su respuesta." [cuenta]="['6 cifras', '1 frase']" malo="Hay que buscar la respuesta" bueno="La respuesta ya está escrita" prueba="ojos" seVe="En la primera, seis manchas iguales. En la segunda queda una, y es la respuesta." salvo="En Análisis, donde se viene a comparar. Ahí las cifras van juntas." ruta="/" donde="Ahora">
          Quien entra en Ahora quiere saber si hay alguien esperando. Con seis cifras iguales tiene que buscarlo y calcularlo. La frase se lo da hecho, y le dice a dónde ir.
          <div antes>
            <app-apunte class="ms-3 mb-8 block!" de="siglas" texto="¿y esto qué es?" />
            <div class="grid grid-cols-2 gap-2 @lg:grid-cols-3">
              @for (k of cifras; track k[0]) {
                <div class="rounded-lg border p-3">
                  <div class="text-muted-foreground text-xs">@if (k[0] === 'AHT') { <span appTrazo="underline" clave="siglas">{{ k[0] }}</span> } @else { {{ k[0] }} }</div>
                  <div class="mt-2 text-xl leading-6 font-semibold tabular-nums">@if (k[0] === 'En cola') { <span appTrazo="circle" clave="cola" class="inline-block">{{ k[1] }}</span> } @else { {{ k[1] }} }</div>
                </div>
              }
            </div>
            <app-apunte class="ms-auto mt-9 me-2 block!" de="cola" texto="lo urgente, como uno más" />
          </div>
          <div ahora>
            <app-apunte class="ms-24 mb-7 block!" de="frase" texto="lo primero que se lee" />
            <div class="text-2xl font-semibold tracking-tight"><span appTrazo="underline" clave="frase">3 clientes esperando</span></div>
            <p class="text-muted-foreground mt-2.5 text-sm">El que más lleva 20:07, <span appTrazo="highlight" clave="donde" class="text-foreground">en Citas</span></p>
            <app-apunte class="ms-36 mt-7 block!" de="donde" texto="y a dónde hay que ir" />
          </div>
        </app-leccion>

        <app-leccion [numero]="2" [titulo]="t(2)" regla="Antes de agrandar lo importante, apaga lo que no lo es." [cuenta]="['4 negritas', '1']" malo="Todo grita a la vez" bueno="Se ve primero el nombre" prueba="ojos" seVe="En la primera, un bloque. En la segunda todavía se distingue el nombre." salvo="En una tabla de números. Ahí lo que ayuda es que estén alineados." ruta="/equipo" donde="Equipo">
          Si todo pesa, nada pesa. Dentro de una ficha vale el mismo tamaño para todo: negrita para el nombre y gris para el resto. Y fuera las etiquetas que sobran: «En descanso» ya se entiende que es un estado.
          <div antes class="mx-auto w-fit">
            <div class="flex items-center gap-x-12">
              <div class="grid gap-1.5 text-sm" appTrazo="bracket" clave="todo">
                <div class="text-lg leading-6 font-bold">Carmen Rivas</div>
                <div class="font-bold whitespace-nowrap">carmen&#64;example.com</div>
                <div class="font-bold">Grupo: Citas</div>
                <div class="font-bold"><span appTrazo="strike-through" clave="estado">Estado:</span> En descanso</div>
              </div>
              <app-apunte class="max-w-20" de="todo" texto="¿qué miro?" />
            </div>
            <app-apunte class="ms-6 mt-8 block!" de="estado" texto="ya se entiende" />
          </div>
          <div ahora class="mx-auto flex w-fit items-center gap-x-12 text-sm">
            <div class="grid shrink-0 gap-1.5">
              <div><span class="text-base font-medium" appTrazo="underline" clave="nombre">Carmen Rivas</span></div>
              <div class="text-muted-foreground grid gap-1.5 whitespace-nowrap" appTrazo="bracket" clave="resto"><span>carmen&#64;example.com</span><span>Citas, en descanso</span></div>
            </div>
            <div class="grid gap-5"><app-apunte de="nombre" texto="lo único que pesa" /><app-apunte class="max-w-28" de="resto" texto="está, si lo buscas" /></div>
          </div>
        </app-leccion>

        <app-leccion [numero]="3" [titulo]="t(3)" regla="Por cada palabra que ya está en pantalla, pregúntate si la segunda vez ayuda. Casi nunca." [cuenta]="['2 líneas', '1']" malo="El nombre se lee dos veces" bueno="Se lee una" [real]="true" salvo="Si llegas desde otra ficha. Entonces la flecha dice a dónde vuelve." ruta="/repositorios/horarios/1" donde="un horario">
          La miga de pan parecía obligatoria. Pero el menú ya dice en qué sección estás, el panel dice en qué lista y el título dice qué has abierto. Sin ella queda una línea más para el contenido.
          <div antes class="text-sm">
            <div class="text-muted-foreground flex flex-wrap items-center gap-1.5 border-b pb-4">Repositorios <ng-icon name="lucideChevronRight" /> Horarios <ng-icon name="lucideChevronRight" /> <span appTrazo="circle" clave="una" class="text-foreground ms-2 px-1">Horario general</span></div>
            <div class="mt-9 flex items-center gap-9 @xl:gap-12"><span class="text-xl font-semibold whitespace-nowrap"><span appTrazo="circle" clave="otra">Horario general</span></span><app-apunte class="max-w-28" de="una otra" texto="dos veces lo mismo" /></div>
          </div>
          <div ahora class="text-sm">
            <div class="mb-8 flex items-end gap-6"><app-apunte class="max-w-28" de="flecha" texto="vuelve a donde estabas" /><app-apunte de="solo" texto="con una vez basta" /></div>
            <div class="flex items-center gap-8 border-b pb-4"><span appTrazo="box" clave="flecha" class="grid size-6 place-items-center"><ng-icon name="lucideArrowLeft" class="text-base" /></span><span class="text-lg font-medium" appTrazo="underline" clave="solo">Horario general</span></div>
            <div class="text-muted-foreground mt-5">Horario estándar de oficina</div>
          </div>
        </app-leccion>
      </div>

      <div class="portada"><p>Segunda parte</p><h2>{{ grupos[1].nombre }}</h2><p>El color, la forma y la distancia hablan antes que las palabras. Estas cuatro hacen que digan lo mismo.</p></div>
      <div class="lecciones">
        <app-leccion [numero]="4" [titulo]="t(4)" regla="Antes de darle color a algo, piensa qué tiene que hacer quien lo vea. Si es nada, gris." [cuenta]="['4 colores', '1']" malo="Cuesta ver cuál va mal" bueno="Se ve antes de leer" prueba="color" seVe="En la primera, cuatro pastillas casi iguales. En la segunda solo queda una, la de Citas." salvo="En los canales. Cada uno tiene su color en toda la plataforma y ya se reconoce." ruta="/" donde="Ahora">
          Un color para cada estado parece ordenado, pero gasta el único aviso que se ve de lejos. Aquí el rojo es para lo que alguien tiene que mover ya: quien espera de más, un grupo sin nadie libre, una llamada sin devolver.
          <div antes class="mx-auto w-full max-w-72">
            <ul class="grid gap-2.5 text-sm">
              @for (e of estados; track e[0]) {
                <li class="flex items-center justify-between gap-4"><span>{{ e[0] }}</span>
                  @if ($last) { <span class="me-3 rounded-full px-2.5 py-0.5 text-xs font-medium text-white" [style.background]="e[2]" appTrazo="circle" clave="mal">{{ e[1] }}</span> }
                  @else { <span class="me-3 rounded-full px-2.5 py-0.5 text-xs font-medium text-white" [style.background]="e[2]">{{ e[1] }}</span> }
                </li>
              }
            </ul>
            <app-apunte class="ms-20 mt-9 block!" de="mal" texto="el que va mal es este" />
          </div>
          <div ahora class="mx-auto w-full max-w-72">
            <ul class="grid gap-2.5 text-sm">
              @for (e of estados; track e[0]) {
                <li class="flex items-center justify-between gap-4"><span>{{ e[0] }}</span>
                  @if ($last) { <span class="bg-destructive/10 text-destructive me-3 rounded-full px-2.5 py-0.5 text-xs font-medium" appTrazo="circle" clave="rojo">{{ e[1] }}</span> }
                  @else { <span class="text-muted-foreground me-3 px-2.5 py-0.5 text-xs">{{ e[1] }}</span> }
                </li>
              }
            </ul>
            <app-apunte class="ms-16 mt-9 block!" de="rojo" texto="se ve desde la puerta" />
          </div>
        </app-leccion>

        <app-leccion [numero]="5" [titulo]="t(5)" regla="Enséñalo a alguien sin decirle qué es. Lo que te pregunte va escrito dentro del dibujo." [cuenta]="['3 preguntas', '0']" malo="Hay que adivinarlo" bueno="Lo lleva todo escrito" [real]="true" salvo="Con varias líneas que se cruzan. Ahí hace falta una leyenda, y mejor pegada a la gráfica." ruta="/repositorios/horarios" donde="Horarios">
          El primer dibujo de un horario era bonito y no decía nada. El de ahora enseña los siete días que vienen, con hoy el primero, las horas al lado y el motivo de los que cierran.
          <div antes class="mx-auto flex w-full max-w-88 items-center gap-13">
            <div class="grid flex-1 gap-2.5 py-2" appTrazo="bracket" clave="rayas">
              @for (d of [58, 58, 58, 58, 58, 21, 0]; track $index) { <div class="bg-muted relative h-2 overflow-hidden rounded-full"><span class="bg-primary/75 absolute inset-y-0 rounded-full" [style.left.%]="d === 21 ? 37 : 33" [style.width.%]="d"></span></div> }
            </div>
            <app-apunte class="max-w-30" de="rayas" texto="¿son días? ¿desde el lunes? ¿a qué hora abre?" />
          </div>
          <div ahora class="mx-auto w-full max-w-84">
            @if (horario(); as h) { <app-siete-dias [horario]="h" appTrazo="bracket" clave="dias" class="me-5 block" /> }
            <app-apunte class="ms-auto mt-9 me-3 block!" de="dias" texto="y dice por qué cierra" />
          </div>
        </app-leccion>

        <app-leccion [numero]="6" [titulo]="t(6)" regla="Quita todas las rayas. Vuelve a poner solo las que eches de menos." [cuenta]="['8 rayas', '0']" malo="Mucha caja para tres datos" bueno="Solo quedan los datos" salvo="En una tabla larga, donde la raya ayuda a no saltar de fila. Ni entre cosas muy distintas: cada lección de esta página va en su caja." ruta="/analisis" donde="Análisis">
          Un marco es la forma más rápida de separar dos cosas, y la que más ruido deja. Si el dato va pegado a su nombre y lejos del siguiente, se entiende lo mismo y se lee antes.
          <div antes class="me-4 text-sm">
            <div class="rounded-lg border p-3" appTrazo="bracket" clave="marcos">
              <div class="border-b pb-2 font-medium">Citas</div>
              <div class="mt-3 grid grid-cols-3 gap-2">
                @for (x of trio; track x[0]) { <div class="rounded-md border p-2"><div class="text-muted-foreground border-b pb-1 text-xs">{{ x[0] }}</div><div class="pt-1 font-medium tabular-nums">{{ x[1] }}</div></div> }
              </div>
            </div>
            <app-apunte class="mx-auto mt-9 block!" de="marcos" texto="cuatro marcos y cuatro rayas" />
          </div>
          <div ahora class="mx-auto w-fit text-sm">
            <div class="font-medium">Citas</div>
            <div class="mt-4 flex">
              @for (x of trio; track x[0]) {
                <div><div class="text-muted-foreground text-xs">{{ x[0] }}</div><div class="mt-0.5 text-lg font-medium tabular-nums">{{ x[1] }}</div></div>
                @if ($first) { <span class="hueco mx-1 w-8" appTrazo="hueco" clave="aire"></span> } @else if (!$last) { <span class="w-10"></span> }
              }
            </div>
            <app-apunte class="ms-14 mt-8 block!" de="aire" texto="esto hace de marco" />
          </div>
        </app-leccion>

        <app-leccion [numero]="7" [titulo]="t(7)" regla="Entre dos cosas distintas, el doble de hueco que dentro de cada una." [cuenta]="['Todo a 12', '8 y 16']" malo="No se sabe qué va con qué" bueno="Se ven dos grupos" prueba="huecos" seVe="En la primera, 12 píxeles por todas partes. En la segunda, 8 dentro y 16 fuera." salvo="En una lista muy densa. Se encoge todo, pero el hueco de fuera sigue siendo el mayor." ruta="/entrar" donde="la entrada">
          Lo que está cerca parece de la misma familia. Con 12 píxeles por todas partes, un nombre pertenece tanto al campo de arriba como al de abajo.
          <div antes class="mx-auto flex w-full max-w-84 items-center gap-12 text-sm">
            <div class="min-w-0 flex-1">
              <div class="leading-none font-medium">Correo</div><div class="hueco h-3">12</div><div class="h-8 rounded-lg border"></div>
              <div class="hueco h-3">12</div><div class="w-fit leading-none font-medium" appTrazo="underline" clave="cual">Contraseña</div><div class="hueco h-3">12</div><div class="h-8 rounded-lg border"></div>
            </div>
            <app-apunte class="max-w-24" de="cual" texto="¿de qué campo es?" />
          </div>
          <div ahora class="mx-auto flex w-full max-w-84 items-center gap-12 text-sm">
            <div class="min-w-0 flex-1">
              <div class="leading-none font-medium">Correo</div><div class="hueco h-2">8</div><div class="h-8 rounded-lg border"></div>
              <div class="hueco h-4" appTrazo="bracket" clave="corte">16</div>
              <div class="leading-none font-medium">Contraseña</div><div class="hueco h-2">8</div><div class="h-8 rounded-lg border"></div>
            </div>
            <app-apunte class="max-w-24" de="corte" texto="aquí se corta" />
          </div>
        </app-leccion>
      </div>

      <div class="portada"><p>Tercera parte</p><h2>{{ grupos[2].nombre }}</h2><p>Cada cosa que se puede tocar es una pregunta. Estas tres hacen menos preguntas.</p></div>
      <div class="lecciones">
        <app-leccion [numero]="8" [titulo]="t(8)" regla="En cada pantalla, un solo botón de color. Si te salen dos, es que son dos pantallas." [cuenta]="['3 de color', '1']" malo="Los tres piden que los pulses" bueno="Se sabe cuál toca" prueba="ojos" seVe="En la primera, tres manchas iguales. En la segunda, una: Guardar." salvo="Cuando las dos salidas son igual de buenas, como coger una llamada o pasarla. Ahí, los dos iguales." ruta="/repositorios/festivos" donde="Festivos">
          Un botón de color dice «esto es lo siguiente». Si hay tres, no lo dice ninguno, y el de eliminar pesa igual que el de guardar.
          <div antes class="mx-auto w-fit">
            <div class="flex flex-wrap gap-2" appTrazo="underline" clave="tres"><button type="button" hlmBtn>Eliminar</button><button type="button" hlmBtn>Descartar</button><button type="button" hlmBtn>Guardar</button></div>
            <app-apunte class="mx-auto mt-10 block!" de="tres" texto="¿por cuál empiezo?" />
          </div>
          <div ahora class="mx-auto w-fit">
            <app-apunte class="ms-auto mb-9 block!" de="mas" texto="Eliminar, aquí dentro" />
            <div class="flex items-center gap-2">
              <button type="button" hlmBtn variant="ghost">Descartar</button>
              <button type="button" hlmBtn appTrazo="underline" clave="uno">Guardar</button>
              <button type="button" hlmBtn variant="ghost" size="icon" class="ms-5 me-4" appTrazo="circle" clave="mas"><ng-icon name="lucideEllipsis" /></button>
            </div>
            <app-apunte class="ms-12 mt-10 block!" de="uno" texto="a esto se viene" />
          </div>
        </app-leccion>

        <app-leccion [numero]="9" [titulo]="t(9)" regla="A mano, lo que se cambia a menudo. Lo que se elige una vez, en Ajustes." [cuenta]="['7 filas', '3']" malo="Hay que leerlo entero" bueno="Se ve de un vistazo" [real]="true" salvo="Si mucha gente usa «Como el sistema». Un interruptor solo sabe decir sí o no." ruta="/ajustes/apariencia" donde="Apariencia">
          El menú de tu cuenta tenía tres filas solo para elegir entre claro y oscuro, y otras dos que no se tocan casi nunca. Lo que se ha quitado no se ha perdido: está entero en Ajustes.
          <div antes class="mx-auto flex w-full max-w-92 gap-11 text-sm">
            <div class="min-w-0 flex-1 rounded-lg border p-1 shadow-md">
              <div class="text-muted-foreground px-2 py-1 text-xs">Aspecto</div>
              <div appTrazo="bracket" clave="tres">@for (x of ['Claro', 'Oscuro', 'Como el sistema']; track x) { <div class="flex items-center gap-2 px-2 py-1"><span class="size-3 shrink-0 rounded-full border" [class]="$first ? 'border-primary border-4' : ''"></span>{{ x }}</div> }</div>
              <div class="mt-1 border-t px-2 pt-2 pb-1">Cambiar el color</div>
              <div class="px-2 py-1"><span appTrazo="strike-through" clave="unavez">Ver la bienvenida</span></div>
              <div class="px-2 py-1">Cambios recientes</div>
              <div class="mt-1 border-t px-2 pt-2 pb-1">Salir</div>
            </div>
            <div class="grid w-24 shrink-0 content-start gap-12 pt-8"><app-apunte de="tres" texto="tres filas para una cosa" /><app-apunte de="unavez" texto="se mira una vez" /></div>
          </div>
          <div ahora class="mx-auto flex w-full max-w-92 gap-10 text-sm">
            <div class="h-fit min-w-0 flex-1 rounded-lg border p-1 shadow-md">
              <div class="flex items-center gap-2 px-2 py-1"><ng-icon name="lucideMoon" />Modo oscuro<span appTrazo="circle" clave="modo" class="ms-auto flex"><span class="bg-input flex h-4.5 w-8 items-center rounded-full p-0.5"><span class="bg-background size-3.5 rounded-full shadow-xs"></span></span></span></div>
              <div class="flex items-center gap-2 px-2 py-1"><ng-icon name="lucideHistory" />Cambios recientes</div>
              <div class="mt-1 flex items-center gap-2 border-t px-2 pt-2 pb-1"><ng-icon name="lucideLogOut" />Salir</div>
            </div>
            <app-apunte class="max-w-24 shrink-0" de="modo" texto="se ve cómo está y se cambia" />
          </div>
        </app-leccion>

        <app-leccion [numero]="10" [titulo]="t(10)" regla="Pregunta solo si no tiene vuelta atrás. Para todo lo demás, deshacer." [cuenta]="['2 clics', '1']" malo="Se pregunta todas las veces" bueno="Se hace, y se puede volver" salvo="Al eliminar algo que se usa en otro sitio. Ahí se pregunta, y se dice dónde." ruta="/ajustes/historial" donde="el Historial">
          «¿Seguro?» se contesta sin leer a partir de la segunda vez. Hacerlo al momento y dejar la vuelta atrás a la vista protege más: equivocarse cuesta un clic, y acertar ninguno.
          <div antes class="mx-auto w-full max-w-72 text-sm">
            <app-apunte class="mx-auto mb-8 block!" de="seguro" texto="nadie lo lee" />
            <div class="rounded-xl border p-4 shadow-lg">
              <div class="text-base font-medium"><span appTrazo="underline" clave="seguro">¿Seguro que quieres continuar?</span></div>
              <p class="text-muted-foreground mt-1.5">Se va a quitar la etiqueta «Urgente».</p>
              <div class="mt-4 flex justify-end gap-3"><button type="button" hlmBtn variant="outline" size="sm">Cancelar</button><button type="button" hlmBtn size="sm" class="me-2" appTrazo="circle" clave="aceptar">Aceptar</button></div>
            </div>
            <app-apunte class="ms-6 mt-7 block!" de="aceptar" texto="se pulsa sin mirar" />
          </div>
          <div ahora class="mx-auto w-full max-w-80 text-sm">
            <div class="flex items-center gap-3 rounded-xl border py-3 ps-4 pe-5 shadow-lg">
              <ng-icon name="lucideCheck" class="text-success-ink shrink-0 text-base" /><span class="min-w-0 flex-1">Has quitado la etiqueta «Urgente»</span><span class="font-medium" appTrazo="circle" clave="deshacer">Deshacer</span>
            </div>
            <app-apunte class="ms-auto mt-9 me-6 block!" de="deshacer" texto="solo si te equivocas" />
          </div>
        </app-leccion>
      </div>

      <div class="portada"><p>Para practicar</p><h2>Ahora tú</h2><p>Una ficha de grupo inventada, con seis fallos de las lecciones de arriba.</p></div>
      <app-practica>
        <div fallos class="text-sm">
          <div class="text-muted-foreground flex items-center gap-1.5">Equipo <ng-icon name="lucideChevronRight" /> Grupos <ng-icon name="lucideChevronRight" /> Citas</div>
          <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span class="text-xl font-semibold" appTrazo="circle" nota="El nombre, dos veces seguidas." [leccion]="3">Citas</span>
            <span class="flex gap-2" appTrazo="underline" nota="Tres botones de color, y ninguno manda." [leccion]="8"><button type="button" hlmBtn size="sm">Duplicar</button><button type="button" hlmBtn size="sm">Exportar</button><button type="button" hlmBtn size="sm">Guardar</button></span>
          </div>
          <div class="me-5 mt-5 rounded-lg border p-3" appTrazo="bracket" nota="Cajas dentro de una caja, para tres números." [leccion]="6">
            <div class="grid grid-cols-3 gap-2">
              @for (x of [['SL', '81 %'], ['ASA', '00:48'], ['AHT', '03:47']]; track x[0]) { <div class="rounded-md border p-2.5"><div class="text-muted-foreground text-xs">@if (x[0] === 'ASA') { <span appTrazo="underline" nota="Tres siglas, y ninguna dice si hay alguien esperando." [leccion]="1">{{ x[0] }}</span> } @else { {{ x[0] }} }</div><div class="mt-1 text-base font-medium tabular-nums">{{ x[1] }}</div></div> }
            </div>
          </div>
          <div class="mt-5 grid gap-5 @lg:grid-cols-[1.4fr_1fr]">
            <div class="me-4 flex justify-between gap-3 whitespace-nowrap">
              <ul class="grid content-start gap-2">@for (e of agentes; track e[0]) { <li class="leading-5">{{ e[0] }}</li> }</ul>
              <ul class="grid h-fit content-start justify-items-end gap-2" appTrazo="bracket" nota="Un color para cada estado. El que lleva 43 minutos de descanso no destaca." [leccion]="4">@for (e of agentes; track e[0]) { <li class="rounded-full px-2 text-xs leading-5 font-medium whitespace-nowrap text-white" [style.background]="e[2]">{{ e[1] }}</li> }</ul>
            </div>
            <div class="leading-none">
              <div class="font-medium">Espera máxima</div><div class="mt-3 h-8 rounded-lg border"></div>
              <div class="mt-3 w-fit font-medium" appTrazo="circle" nota="Todo a la misma distancia: ¿de qué campo es el nombre?" [leccion]="7">Mensaje</div><div class="mt-3 h-8 rounded-lg border"></div>
            </div>
          </div>
        </div>
        <div arreglada class="text-sm">
          <div class="flex items-center gap-3"><ng-icon name="lucideArrowLeft" class="text-base" /><span class="text-lg font-medium">Citas</span><span class="ms-auto flex items-center gap-1"><button type="button" hlmBtn size="sm">Guardar</button><button type="button" hlmBtn variant="ghost" size="icon-sm"><ng-icon name="lucideEllipsis" /></button></span></div>
          <div class="mt-5 text-2xl font-semibold tracking-tight">2 clientes esperando</div>
          <p class="text-muted-foreground mt-1">El que más lleva 20 min. Hoy, 81 % contestadas a tiempo.</p>
          <div class="mt-7 grid gap-x-10 gap-y-6 @lg:grid-cols-[1.4fr_1fr]">
            <ul class="grid content-start gap-2">@for (e of agentes; track e[0]) { <li class="flex items-center justify-between gap-3 leading-5">{{ e[0] }}<span class="text-xs" [class]="$last ? 'bg-destructive/10 text-destructive -me-2 rounded-full px-2 leading-5 font-medium' : 'text-muted-foreground'">{{ e[1] }}</span></li> }</ul>
            <div class="leading-none">
              <div class="font-medium">Espera máxima</div><div class="mt-2 h-8 rounded-lg border"></div>
              <div class="mt-4 font-medium">Mensaje</div><div class="mt-2 h-8 rounded-lg border"></div>
            </div>
          </div>
        </div>
      </app-practica>

      <div id="a-mano" class="portada"><p>Para tener a mano</p><h2>Con qué está hecho</h2><p>Cinco letras, cuatro trabajos para el color y tres huecos.</p></div>
      <div class="grid gap-4 @3xl:grid-cols-3">
        <section class="bg-card rounded-2xl border p-4 @xl:p-6">
          <h3 class="text-lg font-medium">Cinco tamaños de letra</h3>
          <dl class="mt-5 grid gap-3.5">
            @for (x of letras; track x.px) { <div class="flex items-baseline justify-between gap-4"><dt [class]="x.clase">{{ x.ejemplo }}</dt><dd class="text-muted-foreground shrink-0 text-sm tabular-nums">{{ x.px }}</dd></div> }
          </dl>
        </section>
        <section class="bg-card rounded-2xl border p-4 @xl:p-6">
          <h3 class="text-lg font-medium">Un color para cada trabajo</h3>
          <dl class="mt-5 grid gap-4">
            @for (x of colores; track x.nombre) { <div class="flex items-center gap-3"><dt class="flex min-w-20 -space-x-1.5">@for (c of x.tonos; track c) { <span class="ring-card size-6 rounded-full ring-2" [class]="c"></span> }</dt><dd class="text-base leading-5 font-medium">{{ x.nombre }}<span class="text-muted-foreground mt-0.5 block text-sm font-normal">{{ x.para }}</span></dd></div> }
          </dl>
        </section>
        <section class="bg-card rounded-2xl border p-4 @xl:p-6">
          <h3 class="text-lg font-medium">Huecos que se doblan</h3>
          <dl class="mt-5 grid gap-5">
            @for (x of huecos; track x.px) { <div><dt class="flex items-center gap-2.5 text-base font-medium tabular-nums"><span class="bg-primary/70 h-4 rounded-[3px]" [style.width.px]="x.px"></span>{{ x.px }}</dt><dd class="text-muted-foreground mt-1 text-sm">{{ x.para }}</dd></div> }
          </dl>
        </section>
      </div>

      <section class="bg-card mt-4 rounded-2xl border p-4 @xl:p-6 @3xl:p-8">
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h3 class="text-2xl leading-8 font-semibold tracking-tight">Seis preguntas para cualquier pantalla</h3>
          <button hlmBtn variant="outline" (click)="copia()"><ng-icon [name]="copiado() ? 'lucideCheck' : 'lucideCopy'" />{{ copiado() ? 'Copiadas' : 'Copiar las seis' }}</button>
        </div>
        <ol class="mt-6 grid gap-x-12 gap-y-7 @3xl:grid-cols-2">
          @for (p of preguntas; track p[0]) { <li class="flex gap-4"><span class="apunte text-primary! w-5 shrink-0 text-[2rem]! leading-7!" aria-hidden="true">{{ $index + 1 }}</span><div><h4 class="text-lg font-medium">{{ p[0] }}</h4><p class="text-foreground/80 mt-1 max-w-[48ch] text-base leading-relaxed text-pretty">{{ p[1] }}</p></div></li> }
        </ol>
      </section>
      <p class="text-muted-foreground mt-8 max-w-[62ch] text-sm leading-relaxed">La manera de contarlo, con un antes y un ahora, es la del libro <a href="https://refactoringui.com" target="_blank" rel="noopener" class="text-primary underline underline-offset-4">Refactoring UI</a>. Las decisiones, los textos y los ejemplos son de esta herramienta.</p>
    </div>
  `,
})
export class Diseno {
  /** La lección que se está leyendo; la 11 es la práctica y la 12, lo de tener a mano. */
  protected readonly actual = signal(1);
  protected readonly parte = computed(() => (this.actual() > 11 ? 'Para tener a mano' : this.actual() > 10 ? 'Para practicar' : (this.grupos.find((g) => g.lecciones.some((x) => x.n === this.actual()))?.nombre ?? '')));
  protected readonly copiado = signal(false);
  private readonly horarios = inject(HorariosStore);
  protected readonly horario = computed(() => this.horarios.items()[0]);

  protected readonly grupos = [
    { nombre: 'Qué se lee primero', lecciones: [{ n: 1, titulo: 'Di la respuesta, no los datos' }, { n: 2, titulo: 'Apaga lo demás en vez de gritar' }, { n: 3, titulo: 'Dilo una sola vez' }] },
    { nombre: 'Que se entienda sin leer', lecciones: [{ n: 4, titulo: 'El color, solo para lo que pide algo' }, { n: 5, titulo: 'Un buen dibujo se explica solo' }, { n: 6, titulo: 'Separa con aire antes que con rayas' }, { n: 7, titulo: 'Entre grupos, el doble de hueco' }] },
    { nombre: 'Menos que decidir', lecciones: [{ n: 8, titulo: 'Un solo botón manda' }, { n: 9, titulo: 'En el menú, solo lo de cada día' }, { n: 10, titulo: 'Mejor deshacer que preguntar' }] },
  ] as const;
  protected readonly t = (n: number): string => this.grupos.flatMap((g) => [...g.lecciones]).find((x) => x.n === n)?.titulo ?? '';

  protected readonly cifras = [['AHT', '03:47'], ['Atendidas', '412'], ['Abandonadas', '25'], ['SL', '87 %'], ['Logueados', '24'], ['En cola', '3']] as const;
  protected readonly estados = [['Ventas', 'Nadie espera', '#2e7d32'], ['Facturación', 'En pausa', '#6a1b9a'], ['Pedidos', 'Cerrado', '#1565c0'], ['Citas', 'Espera 20 min', '#c2410c']] as const;
  protected readonly agentes = [['Laura Díaz', 'Libre', '#2e7d32'], ['Hugo Serra', 'Hablando', '#1565c0'], ['Carmen Rivas', 'Descanso, 43 min', '#6a1b9a']] as const;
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
    ['¿Cuántos botones de color hay?', 'Uno. Con dos, quien llega tiene que decidir antes de empezar.'],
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

    const yo = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruye = inject(DestroyRef);
    afterNextRender(() => {
      // La que cruza el tercio de arriba de la ventana es la que se está leyendo.
      const mira = new IntersectionObserver((x) => {
        const llega = x.find((e) => e.isIntersecting);
        if (llega) this.actual.set(llega.target.id === 'practica' ? 11 : llega.target.id === 'a-mano' ? 12 : Number(llega.target.id.slice(8)));
      }, { rootMargin: '-30% 0px -69% 0px' });
      yo.querySelectorAll('app-leccion, app-practica, #a-mano').forEach((e) => mira.observe(e));
      destruye.onDestroy(() => mira.disconnect());
    });
  }

  protected copia(): void {
    void navigator.clipboard.writeText(this.preguntas.map(([p], i) => `${i + 1}. ${p}`).join('\n')).then(() => {
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    });
  }
}
