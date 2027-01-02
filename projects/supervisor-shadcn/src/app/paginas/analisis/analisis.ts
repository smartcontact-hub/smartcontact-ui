import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmButtonGroupImports } from '@spartan-ng/helm/button-group';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';

import { Barra } from '@app/comun/barra';
import { Barras } from '@app/comun/barras';
import { Lineas, type PuntoDeLinea } from '@app/comun/lineas';
import { type Opcion, Selector } from '@app/comun/piezas';
import { dec, diaCorto, diaLargo, num, pct, reloj, sumarDias } from '@app/core/formato';
import { Historico, mesesDeLey } from '@app/core/historico';
import { type Conversacion, FUERA_DE_HORARIO, Mundo } from '@app/core/mundo';
import { MOTIVOS } from '@app/core/motivos';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const HORAS = Array.from({ length: 13 }, (_, i) => i + 8);
const LEY = 95;

type Clave = 'entran' | 'pierden' | 'duran' | 'enfadan';
interface Medida {
  readonly clave: Clave;
  readonly nombre: string;
  readonly valor: (xs: readonly Conversacion[]) => number | null;
  readonly formato: (n: number) => string;
  /** Cómo se dice la diferencia con el periodo anterior. */
  readonly cambio: (ahora: number, antes: number) => string;
  /** Si subir es malo. Que entren más o menos no es ni bueno ni malo. */
  readonly malo: boolean;
}
const puntos = (a: number, b: number) => {
  const d = Math.round(a) - Math.round(b);
  return d ? `${Math.abs(d)} ${Math.abs(d) === 1 ? 'punto' : 'puntos'} ${d > 0 ? 'más' : 'menos'}` : 'Igual';
};
const llamadas = (xs: readonly Conversacion[]) => xs.filter((c) => c.canal === 'phone' && c.porque !== FUERA_DE_HORARIO);
const parte = (n: number, de: number) => (de < 5 ? null : (100 * n) / de);
const MEDIDAS: readonly Medida[] = [
  { clave: 'entran', nombre: 'Conversaciones', valor: (xs) => xs.length, formato: num, malo: false, cambio: (a, b) => { const d = Math.round((100 * (a - b)) / Math.max(1, b)); return d ? `${Math.abs(d)} % ${d > 0 ? 'más' : 'menos'}` : 'Igual'; } },
  { clave: 'pierden', nombre: 'Llamadas perdidas', valor: (xs) => { const l = llamadas(xs); return parte(l.filter((c) => c.perdida).length, l.length); }, formato: pct, malo: true, cambio: puntos },
  { clave: 'duran', nombre: 'Duración media', valor: (xs) => { const l = llamadas(xs).filter((c) => !c.perdida); return l.length < 5 ? null : l.reduce((a, c) => a + c.duracion, 0) / l.length; }, formato: reloj, malo: false, cambio: (a, b) => { const d = Math.round(a - b); return d ? `${Math.abs(d)} s ${d > 0 ? 'más' : 'menos'}` : 'Igual'; } },
  { clave: 'enfadan', nombre: 'Clientes enfadados', valor: (xs) => { const l = xs.filter((c) => !c.perdida); return parte(l.filter((c) => c.animo === 'mal').length, l.length); }, formato: pct, malo: true, cambio: puntos },
];

/** Cuatro preguntas, no un almacén de informes. Cada una se contesta en el título y se demuestra debajo. */
@Component({
  selector: 'app-analisis',
  imports: [NgIcon, NgTemplateOutlet, RouterLink, HlmButton, HlmButtonGroupImports, HlmToggleGroupImports, HlmSkeletonImports, Barra, Barras, Lineas, Selector],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra [texto]="que() === 'ley' ? 'Los doce últimos meses' : periodo()" />
    <div class="pagina">
      <div class="flex flex-wrap items-center gap-2">
        <app-select [opciones]="opcionesDeCola()" [(valor)]="cola" etiqueta="Grupo" class="w-52 @max-xl:w-full" />
        @if (que() !== 'ley') {
          @if (que() !== 'horas') {
            <hlm-toggle-group type="single" class="desliza" [value]="largo()" (valueChange)="$event && ponLargo($any($event))" aria-label="Cuánto tiempo">
              <button hlmToggleGroupItem value="1">Semana</button><button hlmToggleGroupItem value="4">Cuatro semanas</button>
            </hlm-toggle-group>
          }
          <hlm-button-group aria-label="Qué fechas">
            <button hlmBtn variant="outline" size="icon" [disabled]="atras() >= tope()" (click)="atras.set(atras() + 1)" aria-label="Más atrás"><ng-icon name="lucideChevronLeft" /></button>
            <span hlmButtonGroupText class="bg-background min-w-28 justify-center font-normal tabular-nums">{{ rango() }}</span>
            <button hlmBtn variant="outline" size="icon" [disabled]="atras() === 0" (click)="atras.set(atras() - 1)" aria-label="Más adelante"><ng-icon name="lucideChevronRight" /></button>
          </hlm-button-group>
        }
      </div>

      @switch (que()) {
        @case ('marcha') { <div class="mt-7">
          @if (marcha(); as mh) {
            <h2 class="text-lg font-medium tracking-tight">{{ mh.frase }}</h2>
            <div class="mt-5 grid grid-cols-2 gap-x-2 gap-y-1 border-b @3xl:grid-cols-4" role="group" aria-label="Qué medida ver en la gráfica">
              @for (m of mh.medidas; track m.clave) {
                <button type="button" class="hover:bg-muted/50 focus-visible:ring-ring/50 relative rounded-t-lg p-3 pb-4 text-left outline-none transition-[background-color] duration-150 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full focus-visible:ring-3" [class]="medida() === m.clave ? 'after:bg-primary' : ''" [attr.aria-pressed]="medida() === m.clave" (click)="medida.set(m.clave)">
                  <span class="block text-sm" [class]="medida() === m.clave ? 'text-foreground' : 'text-muted-foreground'">{{ m.nombre }}</span>
                  <span class="mt-1 flex flex-wrap items-baseline gap-x-2"><span class="text-2xl font-medium tracking-tight tabular-nums">{{ m.texto }}</span><span class="text-xs" [class]="m.tono">{{ m.cambio }}</span></span>
                </button>
              }
            </div>
            <app-lineas class="mt-6" [puntos]="mh.puntos" [nombres]="nombres()" [alto]="280" [formato]="mh.formato" [descripcion]="mh.nombre + ', día a día, comparado con el periodo anterior'" />
            @if (porGrupo(); as gs) {
              <section class="mt-9" aria-labelledby="t-grupos">
                <h3 id="t-grupos" class="text-base font-medium">{{ mh.nombre }} en cada grupo</h3>
                <p class="text-muted-foreground mt-1 text-sm">La raya es {{ largo() === '1' ? 'la semana anterior' : 'lo de las cuatro anteriores' }}</p>
                <ol class="mt-3">
                  @for (g of gs; track g.id) {
                    <li><button type="button" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 grid w-[calc(100%+1rem)] grid-cols-[minmax(0,1fr)_3.5rem_6rem] items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 text-left text-sm outline-none focus-visible:ring-3 @2xl:grid-cols-[13rem_minmax(0,1fr)_3.5rem_6rem]" [title]="'Ver solo ' + g.nombre" (click)="cola.set(g.id)">
                      <span class="truncate">{{ g.nombre }}</span>
                      <span class="relative h-5 @max-2xl:order-last @max-2xl:col-span-3"><span class="bg-chart-1 absolute inset-y-0 start-0 min-w-0.5 rounded-r-[4px]" [style.width.%]="g.ancho"></span>@if (g.antes !== null) { <span class="bg-foreground ring-background absolute -inset-y-0.5 w-0.5 rounded-full ring-1" [style.left.%]="g.antes"></span> }</span>
                      <span class="text-right tabular-nums">{{ g.texto }}</span><span class="text-right text-xs" [class]="g.tono">{{ g.cambio }}</span>
                    </button></li>
                  }
                </ol>
              </section>
            } @else {
              <p class="mt-7 flex flex-wrap gap-2"><a hlmBtn variant="outline" [routerLink]="['/equipo/grupos', cola()]">Abrir el grupo</a><button hlmBtn variant="ghost" (click)="cola.set(0)">Volver a todos</button></p>
            }
          } @else { <ng-container [ngTemplateOutlet]="cargando" /> }
        </div> }

        @case ('motivos') { <div class="mt-7">
          @if (motivos(); as ms) {
            <section>
              <h2 class="text-lg font-medium tracking-tight">{{ fraseDeMotivos() }}</h2>
              <p class="text-muted-foreground mt-1 max-w-3xl text-sm">La raya es lo que entró {{ largo() === '1' ? 'la semana anterior' : 'en las cuatro semanas anteriores' }}. Toca un motivo para oír sus conversaciones.</p>
              <div class="mt-6">
                <div class="text-muted-foreground mb-1 grid grid-cols-[minmax(0,1fr)_3.25rem_4.25rem] gap-4 text-xs @2xl:grid-cols-[13rem_minmax(0,1fr)_4.5rem_5.5rem]">
                  <span>Motivo</span><span class="text-right @max-2xl:hidden">Conversaciones</span><span class="text-right">Cambio</span><span class="text-right">Enfadados</span>
                </div>
                <ol>
                  @for (m of ms; track m.id) {
                    <li>
                      <a routerLink="/conversaciones" [queryParams]="{ motivo: m.id }" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 grid grid-cols-[minmax(0,1fr)_3.25rem_4.25rem] items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 text-sm outline-none focus-visible:ring-3 @2xl:grid-cols-[13rem_minmax(0,1fr)_4.5rem_5.5rem]">
                        <span class="flex min-w-0 items-baseline gap-2"><span class="truncate">{{ m.nombre }}</span><span class="text-muted-foreground shrink-0 text-xs tabular-nums @2xl:hidden">{{ num(m.n) }}</span></span>
                        <span class="flex items-center gap-2 @max-2xl:order-last @max-2xl:col-span-3">
                          <span class="relative h-5 flex-1"><span class="bg-chart-1 absolute inset-y-0 start-0 min-w-0.5 rounded-r-[4px]" [style.width.%]="m.ancho"></span><span class="bg-foreground absolute -inset-y-0.5 w-0.5 rounded-full ring-1 ring-background" [style.left.%]="m.antes"></span></span><span class="text-muted-foreground w-10 text-right text-xs tabular-nums @max-2xl:hidden">{{ num(m.n) }}</span>
                        </span>
                        <span class="text-right text-xs tabular-nums" [class]="m.cambio > 15 ? 'text-foreground font-medium' : 'text-muted-foreground'">{{ m.cambio > 0 ? '+' : '' }}{{ m.cambio }}&nbsp;%</span>
                        <span class="text-right text-xs tabular-nums" [class]="m.enfado >= 30 ? 'text-destructive font-medium' : 'text-muted-foreground'">{{ m.enfado }}&nbsp;%</span>
                      </a>
                    </li>
                  }
                </ol>
              </div>
            </section>
          } @else { <ng-container [ngTemplateOutlet]="cargando" /> }
        </div> }

        @case ('horas') { <div class="mt-7">
          @if (mapa(); as mp) {
            <section>
              <h2 class="text-lg font-medium tracking-tight">{{ mp.frase }}</h2>
              <p class="text-muted-foreground mt-1 max-w-3xl text-sm">De cada cien llamadas, cuántas se pierden. Son cuatro semanas juntas: con una sola, un mal rato parecería una costumbre.</p>
              <div class="mt-6">
                <div class="overflow-x-auto">
                  <div class="grid min-w-[40rem] grid-cols-[5.5rem_repeat(13,minmax(0,1fr))] gap-0.5" role="table" aria-label="Llamadas perdidas por día y hora">
                    <div role="row" class="contents">
                    <span role="columnheader"><span class="sr-only">Día</span></span>
                    @for (h of horas; track h) { <span role="columnheader" class="text-muted-foreground pb-1 text-center text-xs tabular-nums">{{ h }}:00</span> }
                    </div>
                    @for (f of mp.filas; track f.dia) {
                      <div role="row" class="contents">
                      <span role="rowheader" class="text-muted-foreground flex items-center text-sm first-letter:uppercase">{{ f.dia }}</span>
                      @for (c of f.celdas; track $index) {
                        <span role="cell" class="grid h-10 place-items-center rounded-sm text-xs tabular-nums transition-[outline-color] duration-150" [style.background]="c.fondo" [class]="c.fuerte ? 'text-white' : 'text-foreground'" [title]="c.titulo">{{ c.n ? c.pct : '' }}</span>
                      }
                      </div>
                    }
                  </div>
                </div>
                <div class="text-muted-foreground mt-4 flex items-center gap-2 text-xs"><span>Ninguna</span>@for (p of escala; track p) { <span class="h-3 w-7 rounded-sm" [style.background]="tono(p)"></span> }<span>16&nbsp;% o más</span></div>
                @if (mp.consejo) {
                  <p class="bg-muted/60 mt-5 flex items-start gap-3 rounded-lg p-3 text-sm"><ng-icon name="lucideUserPlus" class="mt-0.5 text-base" /><span>{{ mp.consejo }} <a routerLink="/equipo/grupos" class="font-medium underline underline-offset-4">Repartir los grupos</a></span></p>
                }
                @if (mp.cerrado) {
                  <p class="bg-muted/60 mt-2 flex items-start gap-3 rounded-lg p-3 text-sm"><ng-icon name="lucideMoon" class="mt-0.5 text-base" /><span>{{ mp.cerrado }} <a routerLink="/repositorios/horarios" class="font-medium underline underline-offset-4">Ver los horarios</a></span></p>
                }
              </div>
            </section>
          } @else { <ng-container [ngTemplateOutlet]="cargando" /> }
        </div> }

        @case ('ley') { <div class="mt-7">
          <section>
              <h2 class="text-lg font-medium tracking-tight">{{ fraseDeLey() }}</h2>
              <p class="text-muted-foreground mt-1 max-w-3xl text-sm">La Ley de Atención a la Clientela pide que el {{ leyMinima }}&nbsp;% de quienes piden hablar con una persona lo consigan en menos de tres minutos.</p>
              <div class="mt-6">
              <app-barras [datos]="meses()" [series]="serieDeLey" [alto]="300" eje="Mes" [minimo]="90" [maximo]="100" [desde]="{ valor: leyMinima, nombre: 'Mínimo legal, 95 %' }" [formato]="enPct" descripcion="Porcentaje de llamadas atendidas en menos de tres minutos, mes a mes" />
            </div>
          </section>
        </div> }
      }
    </div>
    <ng-template #cargando>
      <div class="grid gap-3 rounded-xl border p-6" aria-label="Cargando" role="status"><hlm-skeleton class="h-6 w-80 max-w-full" /><hlm-skeleton class="h-4 w-56" />@for (i of [90, 74, 66, 52, 40, 33]; track i) { <hlm-skeleton class="mt-1 h-6" [style.width.%]="i" /> }</div>
    </ng-template>
  `,
})
export class Analisis {
  private readonly mundo = inject(Mundo);
  private readonly historico = inject(Historico);
  protected readonly num = num;
  protected readonly horas = HORAS;
  protected readonly leyMinima = LEY;
  protected readonly escala = [0, 4, 8, 12, 16];
  protected readonly enPct = (n: number) => `${dec(n)} %`;
  protected readonly serieDeLey = [{ nombre: 'En menos de tres minutos', color: 'var(--chart-1)' }];
  protected readonly cola = signal<number | null>(0);
  protected readonly opcionesDeCola = computed<readonly Opcion<number>[]>(() => [{ valor: 0, texto: 'Todos los grupos' }, ...this.mundo.colas().filter((c) => c.id !== 9).map((c) => ({ valor: c.id, texto: c.name }))]);

  constructor() {
    void this.historico.prepara();
  }

  // ─── Qué periodo se mira ───
  /** Qué pregunta se contesta: viene en la dirección, para que cada una tenga su sitio en el menú. */
  readonly vista = input<string>();
  protected readonly que = computed(() => this.vista() ?? 'marcha');
  protected readonly largo = signal<'1' | '4'>('1');
  protected readonly atras = signal(0);
  /** Hasta dónde se puede ir atrás teniendo con qué comparar. */
  protected readonly tope = computed(() => (this.que() === 'horas' || this.largo() === '4' ? 0 : Math.max(0, (this.historico.semanas()?.length ?? 0) - 2)));
  protected ponLargo(v: '1' | '4'): void {
    this.largo.set(v);
    this.atras.set(0);
  }
  private readonly semanas = computed(() => {
    const cola = this.cola();
    return this.historico.semanas()?.map((s) => ({ lunes: s.lunes, lista: s.conversaciones.filter((c) => !c.saliente && (!cola || c.colaId === cola)) })) ?? null;
  });
  private readonly vistas = computed(() => {
    const s = this.semanas();
    const n = Number(this.largo());
    const fin = (s?.length ?? 0) - Math.min(this.atras(), this.tope());
    if (!s || fin < 2 * n) return null;
    return { ahora: s.slice(fin - n, fin), antes: s.slice(fin - 2 * n, fin - n) };
  });
  protected readonly rango = computed(() => {
    const s = this.que() === 'horas' ? this.semanas()?.slice(-4) : this.vistas()?.ahora;
    if (!s) return '…';
    const corto = (d: string) => diaCorto(d).split(' ').slice(1).join(' ');
    const [de, a] = [corto(s[0].lunes), corto(sumarDias(s[s.length - 1].lunes, 6))];
    return `${de.split(' ')[1] === a.split(' ')[1] ? de.split(' ')[0] : de} al ${a}`;
  });
  protected readonly periodo = computed(() => (this.que() === 'horas' ? 'Cuatro semanas completas' : this.largo() === '1' ? 'Una semana, comparada con la anterior' : 'Cuatro semanas, comparadas con las cuatro anteriores'));
  protected readonly nombres = computed<readonly [string, string]>(() => (this.largo() === '1' ? ['Esta semana', 'La anterior'] : ['Estas cuatro semanas', 'Las cuatro anteriores']));

  // ─── Cómo ha ido ───
  /** La medida elegida, grupo a grupo: de dónde sale lo que se ve en la gráfica. */
  protected readonly porGrupo = computed(() => {
    const v = this.vistas();
    if (!v || this.cola()) return null;
    const m = MEDIDAS.find((x) => x.clave === this.medida()) ?? MEDIDAS[0];
    const [ahora, antes] = [v.ahora, v.antes].map((s) => s.flatMap((x) => x.lista));
    const filas = this.mundo.colas().flatMap((g) => {
      const [a, b] = [m.valor(ahora.filter((c) => c.colaId === g.id)), m.valor(antes.filter((c) => c.colaId === g.id))];
      if (a == null || g.id === 9) return [];
      const igual = b == null || m.formato(a) === m.formato(b);
      return [{ id: g.id, nombre: g.name, a, b, texto: m.formato(a), cambio: b == null ? '' : m.cambio(a, b), tono: !m.malo || igual ? 'text-muted-foreground' : a > b ? 'text-destructive' : 'text-success-ink' }];
    }).sort((x, y) => y.a - x.a);
    const max = Math.max(1, ...filas.map((f) => Math.max(f.a, f.b ?? 0)));
    return filas.map((f) => ({ ...f, ancho: (f.a / max) * 100, antes: f.b == null ? null : (f.b / max) * 100 }));
  });
  /** El grupo que más llamadas de más ha perdido frente al periodo anterior. */
  private culpable(ahora: readonly Conversacion[], antes: readonly Conversacion[]): string {
    const [peor] = this.mundo.colas().map((g) => {
      const [a, b] = [ahora, antes].map((xs) => llamadas(xs.filter((c) => c.colaId === g.id)));
      const tasa = b.length ? b.filter((c) => c.perdida).length / b.length : 0;
      return { nombre: g.name, mas: a.filter((c) => c.perdida).length - tasa * a.length };
    }).sort((x, y) => y.mas - x.mas);
    return peor && peor.mas >= 3 ? `, sobre todo en ${peor.nombre}` : '';
  }
  protected readonly medida = signal<Clave>('pierden');
  protected readonly marcha = computed(() => {
    const v = this.vistas();
    if (!v) return null;
    const [ahora, antes] = [v.ahora, v.antes].map((s) => s.flatMap((x) => x.lista));
    const medidas = MEDIDAS.map((m) => {
      const [a, b] = [m.valor(ahora), m.valor(antes)];
      const igual = a == null || b == null || m.formato(a) === m.formato(b);
      return { ...m, a, b, igual, texto: a == null ? '—' : m.formato(a), cambio: a == null || b == null ? '' : m.cambio(a, b), tono: !m.malo || igual ? 'text-muted-foreground' : a > b ? 'text-destructive' : 'text-success-ink' };
    });
    const elegida = medidas.find((m) => m.clave === this.medida()) ?? medidas[0];
    const porDia = (s: typeof v.ahora) => {
      const dias = new Map<string, Conversacion[]>();
      for (const { lunes } of s) for (let d = 0; d < 7; d++) dias.set(sumarDias(lunes, d), []);
      for (const c of s.flatMap((x) => x.lista)) dias.get(c.dia)?.push(c);
      return [...dias].map(([dia, xs]) => ({ dia, valor: elegida.valor(xs) }));
    };
    const [hoy, ayer] = [porDia(v.ahora), porDia(v.antes)];
    const perdidas = medidas.find((m) => m.clave === 'pierden');
    const cuando = this.largo() === '1' ? 'la semana anterior' : 'las cuatro anteriores';
    return {
      medidas,
      nombre: elegida.nombre,
      formato: elegida.formato,
      frase: perdidas?.a == null ? 'No hubo llamadas' : `Se ${perdidas.a < 1.5 ? 'perdió una de cada cien llamadas' : `perdieron ${Math.round(perdidas.a)} de cada cien llamadas`}, ${perdidas.b == null || perdidas.igual ? `las mismas que ${cuando}` : `${perdidas.a < perdidas.b ? 'menos' : 'más'} que ${cuando}${perdidas.a > perdidas.b && !this.cola() ? this.culpable(ahora, antes) : ''}`}`,
      puntos: hoy.map((p, i): PuntoDeLinea => ({ etiqueta: diaCorto(p.dia).split(' ').slice(0, this.largo() === '1' ? 2 : 3).slice(this.largo() === '1' ? 0 : 1).join(' '), larga: diaLargo(p.dia).replace(/^./, (x) => x.toUpperCase()), ahora: p.valor, antes: ayer[i]?.valor ?? null })),
    };
  });

  protected readonly motivos = computed(() => {
    const v = this.vistas();
    if (!v) return null;
    const cuenta = (lista: readonly { motivo: { id: string }; animo: string }[]) => {
      const m = new Map<string, { n: number; mal: number }>();
      for (const c of lista) {
        const x = m.get(c.motivo.id) ?? { n: 0, mal: 0 };
        x.n++;
        if (c.animo === 'mal') x.mal++;
        m.set(c.motivo.id, x);
      }
      return m;
    };
    const ultima = cuenta(v.ahora.flatMap((x) => x.lista));
    const anterior = cuenta(v.antes.flatMap((x) => x.lista));
    const filas = MOTIVOS.flatMap((m) => {
      const u = ultima.get(m.id);
      if (!u) return [];
      const a = anterior.get(m.id)?.n ?? u.n;
      return [{ id: m.id, nombre: m.nombre, n: u.n, a, enfado: Math.round((100 * u.mal) / u.n), cambio: Math.round((100 * (u.n - a)) / Math.max(1, a)) }];
    }).sort((a, b) => b.n - a.n).slice(0, 12);
    const max = Math.max(1, ...filas.map((f) => Math.max(f.n, f.a)));
    return filas.map((f) => ({ ...f, ancho: (f.n / max) * 100, antes: (f.a / max) * 100 }));
  });
  protected readonly fraseDeMotivos = computed(() => {
    const m = this.motivos() ?? [];
    const peor = [...m].filter((x) => x.n >= 10 && x.id !== 'queja').sort((a, b) => b.enfado - a.enfado)[0] ?? m[0];
    return m.length ? `Lo que más piden es «${m[0].nombre.toLowerCase()}». Lo que más enfada, «${peor.nombre.toLowerCase()}»` : '';
  });

  protected tono = (p: number) => (p < 2 ? 'var(--muted)' : `color-mix(in oklch, var(--destructive) ${Math.min(100, 10 + p * 5.5)}%, var(--background))`);
  protected readonly mapa = computed(() => {
    const s = this.semanas()?.slice(-4);
    if (!s || s.length < 4) return null;
    const casillas = DIAS.map(() => HORAS.map(() => ({ n: 0, perdidas: 0, cerrado: 0 })));
    let fuera = 0;
    let finde = 0;
    for (const { lista } of s)
      for (const c of lista) {
        if (c.canal !== 'phone') continue;
        const h = Math.floor(c.segundo / 3600) - 8;
        const d = (new Date(`${c.dia}T12:00:00Z`).getUTCDay() + 6) % 7;
        const aqui = h >= 0 && h < HORAS.length;
        // Quien llama con el grupo cerrado no es gente que falte: se cuenta aparte, porque se arregla con el horario.
        if (c.porque === FUERA_DE_HORARIO) {
          fuera++;
          if (d > 4) finde++;
          if (aqui) casillas[d][h].cerrado++;
          continue;
        }
        if (!aqui) continue;
        casillas[d][h].n++;
        if (c.perdida) casillas[d][h].perdidas++;
      }
    const celdas = casillas.flatMap((fila, d) => fila.map((c, h) => ({ ...c, d, h, pct: c.n ? Math.round((100 * c.perdidas) / c.n) : 0 })));
    const peor = celdas.filter((c) => c.n >= 12).sort((a, b) => b.pct - a.pct || b.perdidas - a.perdidas)[0];
    const total = celdas.reduce((a, c) => a + c.perdidas, 0);
    return {
      filas: DIAS.map((dia, d) => ({
        dia,
        celdas: celdas.filter((c) => c.d === d).map((c) => ({ n: c.n, pct: c.pct, fondo: this.tono(c.pct), fuerte: c.pct >= 13, titulo: `${dia} a las ${HORAS[c.h]}:00. ${c.n ? `${c.perdidas} perdidas de ${c.n}` : c.cerrado ? `Cerrado, llamaron ${c.cerrado}` : 'Sin llamadas'}` })),
      })),
      frase: peor ? `El peor momento es el ${DIAS[peor.d]} a las ${HORAS[peor.h]}:00: se pierde ${peor.pct >= 30 && peor.pct <= 36 ? 'una de cada tres' : `el ${peor.pct} %`}` : 'No se pierden llamadas',
      consejo: peor && total > 20 ? `En cuatro semanas se han perdido ${num(total)} llamadas. Una persona más de ${HORAS[peor.h]}:00 a ${HORAS[peor.h] + 1}:00 es donde más se notaría.` : '',
      cerrado: fuera > 20 ? `Otras ${num(fuera)} llamaron con el grupo cerrado${finde / fuera > 0.5 ? ', la mayoría en fin de semana' : ''}.` : '',
    };
  });

  private readonly ley = computed(() => mesesDeLey(this.mundo.hoy()));
  protected readonly meses = computed(() => this.ley().map((m) => ({ etiqueta: m.mes, larga: `${m.largo[0].toUpperCase()}${m.largo.slice(1)}, ${num(m.llamadas)} llamadas`, valores: [m.aTiempo] })));
  protected readonly fraseDeLey = computed(() => {
    const m = this.ley();
    const u = m[m.length - 1];
    const mal = m.filter((x) => x.aTiempo < LEY).length;
    return `${u.aTiempo >= LEY ? 'Este mes sí' : 'Este mes no'}, con un ${dec(u.aTiempo)} %. En el último año, ${mal} de 12 meses por debajo`;
  });
}
