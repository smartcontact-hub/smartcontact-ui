import { Component, input } from '@angular/core';

/**
 * Las ilustraciones de las tarjetas del Lab: un esquema de lo que prueba cada una (el menú lateral, la ficha, la
 * tabla…) dibujado sobre las formas con degradado de la portada. Los degradados (`#lab-grad-*`) los define una vez la
 * página; aquí solo se usan. Los colores salen de los tokens, así que el oscuro sale solo.
 *
 * Decorado: oculto al lector y sin foco. Al pasar por su tarjeta, las formas del fondo se acercan y la ventana sube un
 * poco, como en las tarjetas pequeñas de la portada.
 */
@Component({
  selector: 'app-lab-arte',
  template: `
    <svg
      class="arte"
      [class.arte--apagada]="apagada()"
      viewBox="0 0 440 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect class="arte__fondo" width="440" height="200" />
      @switch (tema()) {
        @case ('sidebar') {
          <g class="arte__formas">
            <circle cx="70" cy="170" r="110" fill="url(#lab-grad-esfera)" />
            <circle cx="40" cy="200" r="56" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="150" y="30" width="320" height="200" rx="14" />
            <rect class="arte__panel" x="150.5" y="30.5" width="96" height="199" rx="14" />
            @for (y of [56, 78, 100, 166, 188]; track y) {
              <rect class="arte__raya arte__raya--fuerte" x="166" [attr.y]="y" width="56" height="6" rx="3" />
            }
            <rect class="arte__acento" x="160" y="118" width="78" height="18" rx="9" />
            <rect class="arte__raya" x="178" y="144" width="44" height="5" rx="2.5" />
            <rect class="arte__raya" x="178" y="154" width="36" height="5" rx="2.5" />
            @for (y of [60, 80, 100, 120]; track y) {
              <rect class="arte__raya" x="266" [attr.y]="y" [attr.width]="y === 60 ? 120 : 170" height="7" rx="3.5" />
            }
          </g>
        }
        @case ('fichas') {
          <g class="arte__formas">
            <rect x="10" y="80" width="150" height="140" rx="18" transform="rotate(-14 85 150)" fill="url(#lab-grad-cristal)" />
            <circle cx="70" cy="70" r="44" fill="url(#lab-grad-esfera)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="120" y="28" width="350" height="200" rx="14" />
            @for (y of [54, 72, 90, 108]; track y; let i = $index) {
              <circle [class]="i === 1 ? 'arte__acento' : 'arte__punto'" cx="140" [attr.cy]="y + 3" r="4" />
              <rect class="arte__raya" x="152" [attr.y]="y" width="40" height="6" rx="3" />
            }
            <rect class="arte__raya arte__raya--fuerte" x="214" y="52" width="90" height="8" rx="4" />
            @for (y of [74, 112, 150]; track y) {
              <rect class="arte__raya" x="214" [attr.y]="y" width="50" height="5" rx="2.5" />
              <rect class="arte__campo" x="214" [attr.y]="y + 10" width="120" height="18" rx="5" />
            }
            @for (y of [50, 104, 158]; track y) {
              <rect class="arte__panel arte__panel--borde" x="352" [attr.y]="y" width="104" height="44" rx="8" />
              <circle class="arte__acento-suave" cx="370" [attr.cy]="y + 22" r="9" />
              <rect class="arte__raya" x="386" [attr.y]="y + 15" width="54" height="5" rx="2.5" />
              <rect class="arte__raya" x="386" [attr.y]="y + 25" width="36" height="5" rx="2.5" />
            }
          </g>
        }
        @case ('tablas') {
          <g class="arte__formas">
            <circle cx="60" cy="150" r="96" fill="url(#lab-grad-esfera)" />
            <circle cx="110" cy="190" r="46" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="110" y="26" width="360" height="200" rx="14" />
            <path class="arte__panel" d="M110.5 40a14 14 0 0 1 14-14h331a14 14 0 0 1 14 14v14h-359z" />
            @for (x of [130, 210, 290, 370]; track x) {
              <rect class="arte__raya arte__raya--fuerte" [attr.x]="x" y="37" width="48" height="6" rx="3" />
            }
            @for (y of [68, 92, 116, 140, 164, 188]; track y; let i = $index) {
              @if (i === 2) {
                <rect class="arte__acento-suave" x="118" [attr.y]="y - 8" width="326" height="22" rx="6" />
              }
              <rect class="arte__raya" x="130" [attr.y]="y" width="62" height="6" rx="3" />
              <rect class="arte__raya" x="210" [attr.y]="y" width="44" height="6" rx="3" />
              <rect class="arte__raya" x="290" [attr.y]="y" width="56" height="6" rx="3" />
              <rect class="arte__raya" x="370" [attr.y]="y" width="30" height="6" rx="3" />
            }
            <rect class="arte__acento" x="454" y="66" width="6" height="58" rx="3" />
          </g>
        }
        @case ('lab-admin') {
          <g class="arte__formas">
            <circle cx="380" cy="40" r="80" fill="url(#lab-grad-esfera)" />
          </g>
          <g class="arte__capa">
            @for (c of [[40, 34], [150, 34], [40, 112], [150, 112]]; track $index) {
              <rect class="arte__ventana" [attr.x]="c[0]" [attr.y]="c[1]" width="98" height="66" rx="10" />
              <circle class="arte__acento-suave" [attr.cx]="c[0] + 20" [attr.cy]="c[1] + 22" r="9" />
              <rect class="arte__raya arte__raya--fuerte" [attr.x]="c[0] + 36" [attr.y]="c[1] + 18" width="46" height="6" rx="3" />
              <rect class="arte__raya" [attr.x]="c[0] + 14" [attr.y]="c[1] + 42" width="70" height="5" rx="2.5" />
            }
            <rect class="arte__ventana" x="268" y="34" width="150" height="144" rx="12" />
            @for (y of [58, 80, 102, 124]; track y) {
              <rect class="arte__raya" x="286" [attr.y]="y" width="112" height="6" rx="3" />
            }
            <rect class="arte__acento" x="286" y="148" width="64" height="16" rx="8" />
          </g>
        }
        @case ('lab-color-atencion') {
          <g class="arte__formas">
            <circle cx="400" cy="180" r="90" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            @for (c of muestras; track c; let i = $index) {
              <circle class="arte__muestra" [attr.cx]="58 + i * 46" cy="62" r="17" [style.fill]="'var(--sc-color-' + c + '-500)'" />
            }
            <circle class="arte__elegida" cx="58" cy="62" r="23" />
            <rect class="arte__ventana" x="40" y="108" width="360" height="72" rx="14" />
            <rect class="arte__boton" x="60" y="128" width="112" height="32" rx="8" />
            <rect class="arte__raya arte__raya--claro" x="84" y="141" width="64" height="6" rx="3" />
            <rect class="arte__campo" x="186" y="128" width="96" height="32" rx="8" />
            <rect class="arte__raya" x="204" y="141" width="60" height="6" rx="3" />
            <rect class="arte__raya" x="300" y="135" width="80" height="6" rx="3" />
            <rect class="arte__raya" x="300" y="148" width="54" height="6" rx="3" />
          </g>
        }
        @case ('lab-sidebar') {
          <g class="arte__formas">
            <rect x="300" y="-30" width="170" height="150" rx="24" transform="rotate(-16 385 45)" fill="url(#lab-grad-cristal)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="40" y="30" width="170" height="200" rx="14" />
            <rect class="arte__panel" x="40.5" y="30.5" width="120" height="199" rx="14" />
            @for (y of [56, 78, 100, 122, 144]; track y; let i = $index) {
              <circle [class]="i === 2 ? 'arte__acento' : 'arte__punto'" cx="58" [attr.cy]="y + 3" r="5" />
              <rect class="arte__raya arte__raya--fuerte" x="70" [attr.y]="y" [attr.width]="i === 2 ? 66 : 54" height="6" rx="3" />
            }
            <rect class="arte__ventana" x="236" y="30" width="170" height="200" rx="14" />
            <rect class="arte__panel" x="236.5" y="30.5" width="40" height="199" rx="14" />
            @for (y of [56, 78, 100, 122, 144]; track y; let i = $index) {
              <circle [class]="i === 2 ? 'arte__acento' : 'arte__punto'" cx="256" [attr.cy]="y + 3" r="5" />
            }
            <rect class="arte__raya" x="292" y="56" width="96" height="7" rx="3.5" />
            <rect class="arte__raya" x="292" y="74" width="72" height="7" rx="3.5" />
          </g>
        }
        @case ('lab-tabla') {
          <g class="arte__formas">
            <circle cx="40" cy="40" r="80" fill="url(#lab-grad-esfera)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="60" y="28" width="380" height="200" rx="14" />
            <path class="arte__panel" d="M60.5 42a14 14 0 0 1 14-14h20v200h-20a14 14 0 0 1-14-14z" />
            @for (y of [48, 68, 88, 108]; track y) {
              <circle class="arte__punto" cx="78" [attr.cy]="y" r="4" />
            }
            <rect class="arte__raya arte__raya--fuerte" x="112" y="46" width="86" height="8" rx="4" />
            @for (y of [74, 96, 118, 140, 162]; track y) {
              <rect class="arte__raya" x="112" [attr.y]="y" width="70" height="6" rx="3" />
              <rect class="arte__raya" x="200" [attr.y]="y" width="90" height="6" rx="3" />
              <rect class="arte__raya" x="308" [attr.y]="y" width="50" height="6" rx="3" />
            }
            <circle class="arte__flotante" cx="396" cy="168" r="20" />
            <circle class="arte__raya--claro" cx="396" cy="168" r="6" />
          </g>
        }
        @case ('lab-simulador') {
          <!-- Centralita simulada (DD-283): un horario a la izquierda escribe, el Dashboard a la derecha lee; arriba, el
               reloj del mundo. -->
          <g class="arte__formas">
            <circle cx="60" cy="180" r="90" fill="url(#lab-grad-esfera)" />
            <circle cx="410" cy="30" r="60" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="40" y="58" width="130" height="120" rx="12" />
            <rect class="arte__raya arte__raya--fuerte" x="56" y="76" width="56" height="7" rx="3.5" />
            @for (y of [98, 116, 134]; track y; let i = $index) {
              <rect class="arte__raya" x="56" [attr.y]="y" width="30" height="6" rx="3" />
              <rect [class]="i === 1 ? 'arte__acento' : 'arte__campo'" x="96" [attr.y]="y - 4" width="58" height="14" rx="7" />
            }
            <circle class="arte__acento" cx="190" cy="118" r="5" />
            <rect class="arte__ventana" x="206" y="34" width="234" height="190" rx="14" />
            <rect class="arte__panel arte__panel--borde" x="350" y="48" width="76" height="20" rx="10" />
            <rect class="arte__raya" x="362" y="55" width="40" height="6" rx="3" />
            @for (x of [222, 290]; track x) {
              <rect class="arte__campo" [attr.x]="x" y="84" width="56" height="34" rx="8" />
            }
            @for (b of barras; track $index; let i = $index) {
              <rect [class]="i === barras.length - 1 ? 'arte__acento' : 'arte__raya arte__raya--fuerte'" [attr.x]="226 + i * 24" [attr.y]="206 - b" width="14" [attr.height]="b" rx="4" />
            }
          </g>
        }
        @case ('lab-ola-grande') {
          <!-- Ola grande: la ola que rompe y la tabla con su estela bajando por la pared. -->
          <g class="arte__formas">
            <circle cx="372" cy="50" r="30" fill="url(#lab-grad-lima)" />
            <path d="M0 200V150C70 150 92 34 196 30c62-2 92 40 78 72-10-22-40-30-60-12-26 24 0 62 60 62h166v48z" fill="url(#lab-grad-mar)" />
          </g>
          <g class="arte__capa">
            <path class="arte__raya--claro" d="M96 104c26 34 52 50 84 56-36 4-66-14-84-56z" />
            <rect class="arte__raya--claro" x="176" y="156" width="52" height="8" rx="4" transform="rotate(8 202 160)" />
          </g>
        }
        @case ('lab-vui-horarios') {
          <!-- Diseñador VUI con horarios: el árbol del flujo a la izquierda, con su nodo elegido, y a la derecha la semana del
               nodo, con hasta tres franjas por día (fase 1). -->
          <g class="arte__formas">
            <circle cx="400" cy="190" r="80" fill="url(#lab-grad-esfera)" />
            <circle cx="40" cy="30" r="56" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="40" y="34" width="140" height="180" rx="12" />
            @for (r of arbolVui; track $index; let i = $index) {
              <circle [class]="i === 2 ? 'arte__acento' : 'arte__punto'" [attr.cx]="56 + r.nivel * 14" [attr.cy]="r.y + 3" r="4" />
              <rect [class]="i === 2 ? 'arte__raya arte__raya--fuerte' : 'arte__raya'" [attr.x]="66 + r.nivel * 14" [attr.y]="r.y" [attr.width]="r.ancho" height="6" rx="3" />
            }
            <rect class="arte__ventana" x="196" y="34" width="244" height="180" rx="14" />
            <rect class="arte__raya arte__raya--fuerte" x="214" y="52" width="72" height="7" rx="3.5" />
            @for (d of semanaVui; track $index; let i = $index) {
              <rect class="arte__campo" x="214" [attr.y]="78 + i * 18" width="208" height="12" rx="6" />
              @for (f of d; track $index) {
                <rect class="arte__acento" [attr.x]="214 + f[0] * 8.6" [attr.y]="78 + i * 18" [attr.width]="(f[1] - f[0]) * 8.6" height="12" rx="6" />
              }
            }
          </g>
        }
        @case ('lab-vui-clon') {
          <!-- Diseñador VUI calcado del de hoy (DD-305): una sola ventana, el árbol a la izquierda con su nodo elegido, la barra
               de scroll que los separa y, a la derecha, las pestañas, Voz+Dtmf | Horarios | Origen y la rejilla de la semana
               con tres pares de inicio y fin por día, escrita de lunes a viernes. -->
          <g class="arte__formas">
            <circle cx="410" cy="30" r="64" fill="url(#lab-grad-esfera)" />
            <circle cx="30" cy="180" r="52" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="24" y="22" width="392" height="160" rx="10" />
            @for (r of arbolClon; track $index; let i = $index) {
              @if (i === 2) {
                <rect class="arte__acento-suave" [attr.x]="48 + r.nivel * 14" [attr.y]="r.y - 4" [attr.width]="r.ancho + 16" height="14" rx="2" />
              }
              <rect [class]="i === 2 ? 'arte__acento' : 'arte__punto'" [attr.x]="50 + r.nivel * 14" [attr.y]="r.y" width="6" height="6" rx="1.5" />
              <rect [class]="i === 2 ? 'arte__raya arte__raya--fuerte' : 'arte__raya'" [attr.x]="60 + r.nivel * 14" [attr.y]="r.y + 1" [attr.width]="r.ancho" height="4" rx="2" />
            }
            <rect class="arte__raya arte__raya--fuerte" x="198" y="36" width="3" height="118" rx="1.5" />
            <rect class="arte__raya" x="216" y="38" width="34" height="5" rx="2.5" />
            <rect class="arte__raya arte__raya--fuerte" x="262" y="38" width="44" height="5" rx="2.5" />
            <rect class="arte__acento" x="258" y="50" width="52" height="3" rx="1.5" />
            @for (x of [212, 276, 340]; track x; let i = $index) {
              <rect [class]="i === 1 ? 'arte__acento' : 'arte__campo'" [attr.x]="x" y="60" width="64" height="12" rx="1" />
            }
            @for (c of rejillaClon; track $index) {
              <rect [class]="c.llena ? 'arte__acento' : 'arte__campo'" [attr.x]="c.x" [attr.y]="c.y" width="18" height="8" rx="1.5" />
            }
            <rect class="arte__campo" x="318" y="164" width="38" height="11" rx="1" />
            <rect class="arte__acento" x="362" y="164" width="40" height="11" rx="1" />
          </g>
        }
        @case ('desde-cero') {
          <!-- El Supervisor desde cero: el menú a la izquierda y el recorrido de una llamada, que entra por un puesto y se
               reparte por cables hasta las colas, con quien espera encendido. -->
          <g class="arte__formas">
            <circle cx="60" cy="160" r="88" fill="url(#lab-grad-esfera)" />
            <circle cx="404" cy="36" r="52" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <rect class="arte__ventana" x="52" y="40" width="352" height="200" rx="14" />
            <rect class="arte__panel" x="52.5" y="40.5" width="72" height="199" rx="14" />
            @for (y of [62, 78, 94, 118, 134]; track y; let i = $index) {
              <rect [class]="i === 0 ? 'arte__acento' : 'arte__raya'" x="66" [attr.y]="y" width="42" height="6" rx="3" />
            }
            @for (c of ['M186 113H212', 'M254 113C272 113 268 73 286 73', 'M254 113H286', 'M254 113C272 113 268 153 286 153']; track c; let i = $index) {
              <path class="arte__cable" [attr.d]="c" [attr.stroke-width]="i === 0 ? 7 : i === 1 ? 5 : 2.5" />
            }
            <rect class="arte__campo" x="144" y="102" width="42" height="22" rx="6" />
            <rect class="arte__campo" x="212" y="102" width="42" height="22" rx="6" />
            @for (y of [62, 102, 142]; track y; let i = $index) {
              <rect [class]="i === 0 ? 'arte__acento' : 'arte__campo'" x="286" [attr.y]="y" width="56" height="22" rx="6" />
              <circle class="arte__punto" cx="356" [attr.cy]="y + 11" r="5" />
              <circle class="arte__punto" cx="370" [attr.cy]="y + 11" r="5" />
            }
          </g>
        }
        @case ('academy') {
          <!-- Academy, dos versiones: a la izquierda, el vídeo de una lección con su línea de tiempo; a la derecha, los
               pasos de una tarea y, al lado, su pantalla. -->
          <g class="arte__formas">
            <circle cx="50" cy="40" r="84" fill="url(#lab-grad-esfera)" />
            <circle cx="400" cy="180" r="64" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            <!-- Un poco más abajo que las demás, para que la etiqueta de estado no pise la ventana. -->
            <g transform="translate(22 22) scale(0.9)">
              <rect class="arte__ventana" x="36" y="42" width="172" height="122" rx="12" />
              <rect class="arte__panel" x="46" y="52" width="152" height="78" rx="7" />
              <circle class="arte__acento" cx="122" cy="91" r="17" />
              <path class="arte__raya--claro" d="M117 83l13 8-13 8z" />
              <rect class="arte__raya" x="46" y="144" width="152" height="6" rx="3" />
              <rect class="arte__acento" x="46" y="144" width="58" height="6" rx="3" />
              <rect class="arte__ventana" x="232" y="42" width="172" height="122" rx="12" />
              @for (y of [62, 86, 110, 134]; track y; let i = $index) {
                <circle [class]="i === 1 ? 'arte__acento' : 'arte__punto'" cx="250" [attr.cy]="y + 3" r="5" />
                <rect [class]="i === 1 ? 'arte__raya arte__raya--fuerte' : 'arte__raya'" x="262" [attr.y]="y" width="42" height="6" rx="3" />
              }
              <rect class="arte__panel arte__panel--borde" x="318" y="54" width="74" height="98" rx="7" />
              <rect class="arte__raya" x="328" y="66" width="40" height="5" rx="2.5" />
              <rect class="arte__campo" x="328" y="80" width="54" height="14" rx="4" />
              <rect class="arte__acento-suave" x="328" y="102" width="54" height="14" rx="4" />
              <rect class="arte__acento" x="328" y="128" width="32" height="12" rx="6" />
            </g>
          </g>
        }
        @case ('prueba') {
          <!-- Pruebas con usuarios (DD-256): dos versiones lado a lado, una con su ✓, y la barra de la prueba debajo. -->
          <g class="arte__formas">
            <circle cx="380" cy="40" r="90" fill="url(#lab-grad-esfera)" />
            <circle cx="60" cy="190" r="60" fill="url(#lab-grad-lima)" />
          </g>
          <g class="arte__capa">
            @for (x of [70, 236]; track x; let i = $index) {
              <rect class="arte__ventana" [attr.x]="x" y="34" width="140" height="104" rx="12" />
              <rect class="arte__raya arte__raya--fuerte" [attr.x]="x + 16" y="54" width="60" height="7" rx="3.5" />
              <rect class="arte__raya" [attr.x]="x + 16" y="72" width="100" height="5" rx="2.5" />
              <rect class="arte__raya" [attr.x]="x + 16" y="84" width="84" height="5" rx="2.5" />
              <rect [class]="i === 1 ? 'arte__acento' : 'arte__campo'" [attr.x]="x + 16" y="106" width="56" height="16" rx="8" />
            }
            <circle class="arte__flotante" cx="364" cy="44" r="16" />
            <path class="arte__raya--claro" d="M357 44l5 5 9-10" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="stroke: var(--sc-bg-surface)" />
            <rect class="arte__panel arte__panel--borde" x="120" y="156" width="200" height="28" rx="14" />
            <rect class="arte__raya" x="136" y="167" width="52" height="6" rx="3" />
            <rect class="arte__acento" x="252" y="162" width="58" height="16" rx="8" />
          </g>
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }

    /* Con tope de alto: en las tarjetas de dos columnas la proporción la dejaba en 214 px y la ilustración se comía
       media tarjeta. Con el tope recorta arriba y abajo (\`slice\`), y el dibujo está centrado. */
    .arte {
      display: block;
      inline-size: 100%;
      block-size: auto;
      max-block-size: 10rem;
      aspect-ratio: 440 / 200;
    }

    /* Archivada: la misma ilustración, sin color. Dice «esto ya pasó» antes de leer la etiqueta. */
    .arte--apagada {
      filter: grayscale(1);
      opacity: 0.7;
    }

    .arte__fondo {
      fill: var(--sc-bg-default);
    }

    .arte__ventana {
      fill: var(--sc-bg-surface);
      stroke: var(--sc-border-default);
      stroke-width: 1;
    }

    .arte__panel {
      fill: var(--sc-bg-subtle);
    }

    .arte__panel--borde {
      stroke: var(--sc-border-subtle);
      stroke-width: 1;
    }

    .arte__campo {
      fill: var(--sc-bg-surface);
      stroke: var(--sc-border-strong);
      stroke-width: 1;
    }

    .arte__raya {
      fill: var(--sc-border-default);
    }

    .arte__cable {
      fill: none;
      stroke: var(--sc-border-default);
    }

    .arte__raya--fuerte {
      fill: var(--sc-border-strong);
    }

    .arte__raya--claro {
      fill: var(--sc-bg-surface);
    }

    .arte__punto {
      fill: var(--sc-border-strong);
    }

    .arte__acento,
    .arte__boton,
    .arte__flotante {
      fill: url(#lab-grad-mar);
    }

    .arte__flotante {
      filter: drop-shadow(0 6px 10px rgb(var(--sc-shadow-color-rgb) / 0.22));
    }

    .arte__acento-suave {
      fill: var(--sc-bg-primary-subtle);
    }

    .arte__elegida {
      fill: none;
      stroke: var(--sc-border-focus);
      stroke-width: 2;
    }

    /* Al pasar por la tarjeta: el fondo se acerca y la ventana sube, como hojas a distinta profundidad. */
    .arte__formas,
    .arte__capa {
      transform-box: fill-box;
      transform-origin: center;
      transition: transform 900ms var(--demo-ease-salida);
    }

    :host-context(.lab-tarjeta:hover) .arte__formas {
      transform: scale(1.08) rotate(-3deg);
    }

    :host-context(.lab-tarjeta:hover) .arte__capa {
      transform: translateY(-4px);
    }

    @media (prefers-reduced-motion: reduce) {
      .arte__formas,
      .arte__capa {
        transition: none;
        transform: none !important;
      }
    }
  `,
})
export class LabArteComponent {
  /** Qué se dibuja: el `id` de la exploración o del laboratorio. */
  readonly tema = input.required<string>();
  /** Sin color, para lo archivado. */
  readonly apagada = input(false);

  /** Los ocho colores del laboratorio de color de atención, de la paleta del DS. */
  protected readonly muestras = ['sky', 'blue', 'violet', 'purple', 'emerald', 'teal', 'amber', 'orange'] as const;
  /** El árbol del diseñador VUI: nivel y largo de cada fila; la tercera es el nodo elegido. */
  protected readonly arbolVui = [
    { nivel: 0, y: 52, ancho: 54 },
    { nivel: 1, y: 72, ancho: 62 },
    { nivel: 1, y: 92, ancho: 70 },
    { nivel: 2, y: 112, ancho: 52 },
    { nivel: 2, y: 132, ancho: 60 },
    { nivel: 1, y: 152, ancho: 66 },
    { nivel: 2, y: 172, ancho: 48 },
    { nivel: 0, y: 192, ancho: 58 },
  ];

  /** La semana del nodo, de lunes a sábado, en horas de 0 a 24: comidas y cenas, el lunes cerrado. */
  protected readonly semanaVui: readonly (readonly (readonly [number, number])[])[] = [
    [],
    [[13, 16], [20, 23.5]],
    [[13, 16], [20, 23.5]],
    [[9, 11], [13, 16], [20, 23.5]],
    [[13, 16], [20, 24]],
    [[13, 16]],
  ];

  /** El árbol del VUI calcado del de hoy: nivel y largo de cada fila; la tercera es el nodo elegido. */
  protected readonly arbolClon = [
    { nivel: 0, y: 40, ancho: 46 },
    { nivel: 1, y: 58, ancho: 64 },
    { nivel: 1, y: 76, ancho: 56 },
    { nivel: 2, y: 94, ancho: 70 },
    { nivel: 2, y: 112, ancho: 50 },
    { nivel: 1, y: 130, ancho: 62 },
    { nivel: 2, y: 148, ancho: 44 },
  ];

  /** La rejilla de la semana: siete días por tres pares de inicio y fin; de lunes a viernes, mañana y tarde escritas. */
  protected readonly rejillaClon = Array.from({ length: 6 * 7 }, (_, i) => {
    const fila = Math.floor(i / 7);
    const dia = i % 7;
    return { x: 230 + dia * 24, y: 84 + fila * 12, llena: dia < 5 && fila < 4 };
  });

  /** Las barras del Dashboard de la centralita: el día creciendo hasta la hora del mundo (la última, en acento). */
  protected readonly barras = [28, 46, 64, 52, 74, 88, 60, 40] as const;
}
