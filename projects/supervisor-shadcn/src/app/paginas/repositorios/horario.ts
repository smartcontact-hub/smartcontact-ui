import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { diaDeLaSemana, estadoEn, type FechaEspecial, horaDe, type Horario, partirMedianoche, type Periodo, resolverDia, type Semana, siguienteId, unirMedianoche } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Apartado } from '@app/comun/apartado';
import { Barra } from '@app/comun/barra';
import { Filtro } from '@app/comun/filtro';
import { Mas } from '@app/comun/mas';
import { Fecha } from '@app/comun/fecha';
import { Nombre } from '@app/comun/nombre';
import { Texto, Vacio } from '@app/comun/piezas';
import { cuantos, diaCorto, diaLargo, lista, num, sumarDias } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { RecorridosStore, recorrer } from '@app/core/recorridos';

import { EditorSemana } from './editor-semana';
import { TiposDeRepositorio } from './tipos';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaDeMes = (md: string) => `${Number(md.slice(3))} ${MESES[Number(md.slice(0, 2)) - 1]}`;
const VACIO: Horario = { id: 0, name: '', timezone: '', description: '', status: 'active', week: [[], [], [], [], [], [], []], periods: [], specials: [], holidayCalendarIds: [] };

@Component({
  selector: 'app-horario',
  imports: [RouterLink, Barra, NgIcon, HlmButton, HlmFieldImports, HlmInputImports, HlmPopoverImports, HlmToggleGroupImports, Apartado, Fecha, Filtro, Mas, Nombre, Texto, Vacio, EditorSemana],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (guardado()) {
      <app-barra [cambiado]="cambiado()" [valido]="valida()" falta="Le falta el nombre" [aviso]="alGuardar()" (guarda)="guarda()" (descarta)="h.set(original())"><app-mas (elimina)="elimina()" /></app-barra>
      <div class="pagina">
        <app-nombre [nombre]="h().name" (nombreChange)="pon({ name: $event })" [descripcion]="h().description" (descripcionChange)="pon({ description: $event ?? '' })">
          <span estado class="size-2 shrink-0 rounded-full" [class]="estado().abierto ? 'bg-success' : 'bg-muted-foreground/40'"></span><span estado>{{ estado().texto }}. {{ usan() }}</span>
        </app-nombre>

        <section class="mt-8" aria-labelledby="t-semana">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 id="t-semana" [class]="h().periods.length ? 'sr-only' : 'text-base font-medium'">Cuándo se atiende</h2>
            @if (h().periods.length) {
            <hlm-toggle-group type="single" [value]="cual()" (valueChange)="$event && cual.set($any($event))" aria-label="Qué semana" class="desliza flex-wrap">
              <button hlmToggleGroupItem value="normal">Todo el año</button>
              @for (p of h().periods; track p.id) { <button hlmToggleGroupItem [value]="'' + p.id">{{ p.name }}, {{ mes(p.from) }} a {{ mes(p.to) }}</button> }
            </hlm-toggle-group>
            }
            <div class="flex gap-2">
              @if (temporada(); as t) { <button hlmBtn variant="ghost" size="sm" (click)="quitaTemporada(t.id)"><ng-icon name="lucideTrash2" />Quitar {{ t.name }}</button> }
              <hlm-popover align="end" sideOffset="6" [state]="poniendo() ? 'open' : 'closed'" (stateChanged)="poniendo.set($event === 'open')">
                <button hlmBtn hlmPopoverTrigger variant="outline"><ng-icon name="lucidePlus" />Temporada</button>
                <hlm-popover-content *hlmPopoverPortal="let ctx" class="w-72">
                  <form class="grid gap-3" (submit)="$event.preventDefault(); creaTemporada()">
                    <div hlmField><label hlmFieldLabel for="t-nom">Nombre</label><input hlmInput id="t-nom" [(appTexto)]="tNombre" placeholder="Verano" autocomplete="off" /></div>
                    <div class="grid grid-cols-2 gap-2"><div hlmField><label hlmFieldLabel for="t-de">Desde</label><app-fecha campo="t-de" [(valor)]="tDesde" [desde]="mundo.hoy()" /></div><div hlmField><label hlmFieldLabel for="t-a">Hasta</label><app-fecha campo="t-a" [(valor)]="tHasta" [desde]="tDesde() || mundo.hoy()" [min]="tDesde()" /></div></div>
                    <p class="text-muted-foreground text-sm">Se repite cada año. Empieza con las horas de todo el año.</p>
                    <button hlmBtn type="submit" [disabled]="!tNombre().trim() || !tDesde() || !tHasta()">Añadir</button>
                  </form>
                </hlm-popover-content>
              </hlm-popover>
            </div>
          </div>
          <app-editor-semana class="mt-5" [semana]="semana()" (semanaChange)="ponSemana($event)" [llamadas]="llamadas()" [ahora]="cual() === 'normal' ? ahora() : null" />
          <div class="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm @xl:ms-[6.5rem]">
            @if (fuera(); as f) { <span class="text-foreground">{{ f }}</span> }
            @if (hayLlamadas()) { <span class="flex items-center gap-1.5 text-xs"><span class="bg-foreground/20 h-3 w-2 rounded-t-[2px]"></span>Lo que entró cada hora la última semana</span> }
          </div>
        </section>

        <div class="mt-10 border-t pt-8">
          <app-apartado titulo="Los días distintos" texto="Un festivo cierra el día entero. Un día suelto puede cerrar o tener otras horas.">
            <div class="grid gap-8 @4xl:grid-cols-[minmax(0,1fr)_17rem]">
              <div>
                <app-filtro nombre="Festivos" [opciones]="calendarios()" [valores]="h().holidayCalendarIds" (valoresChange)="pon({ holidayCalendarIds: $any($event) })" />
                <ul class="mt-4 divide-y">
                  @for (s of h().specials; track s.id) {
                    <li class="flex min-h-12 items-center gap-3 py-2 text-sm"><div class="min-w-0 flex-1"><div class="truncate font-medium">{{ s.name }}</div><div class="text-muted-foreground">{{ dia(s.date) }}{{ s.yearly ? ', cada año' : '' }}</div></div><span>{{ s.slots.length ? horas(s) : 'Cerrado' }}</span><button hlmBtn variant="ghost" size="icon-sm" (click)="quitaDia(s.id)" [attr.aria-label]="'Quitar ' + s.name"><ng-icon name="lucideX" /></button></li>
                  }
                </ul>
                <form class="mt-4 grid gap-2" (submit)="$event.preventDefault(); creaDia()">
                  <div class="flex flex-wrap gap-2"><input hlmInput class="min-w-40 flex-1" [(appTexto)]="dNombre" placeholder="Por ejemplo, Inventario" aria-label="Nombre del día" autocomplete="off" /><div class="w-40"><label for="d-fecha" class="sr-only">Fecha</label><app-fecha campo="d-fecha" [(valor)]="dFecha" [desde]="mundo.hoy()" [min]="mundo.hoy()" /></div></div>
                  <div class="flex flex-wrap items-center gap-2"><hlm-toggle-group type="single" class="desliza" [value]="dModo()" (valueChange)="$event && dModo.set($any($event))"><button hlmToggleGroupItem value="cerrado">Cerrado</button><button hlmToggleGroupItem value="horas">Otras horas</button></hlm-toggle-group>
                  @if (dModo() === 'horas') { <input hlmInput type="time" step="900" class="w-28" [(appTexto)]="dDe" aria-label="Abre" /><input hlmInput type="time" step="900" class="w-28" [(appTexto)]="dA" aria-label="Cierra" /> }
                  <button hlmBtn type="submit" variant="outline" class="ms-auto" [disabled]="!dNombre().trim() || !dFecha()">Añadir día</button></div>
                </form>
              </div>
              <div>
                <div class="text-sm font-medium">Así quedan las próximas seis semanas</div>
                <div class="text-muted-foreground mt-3 grid grid-cols-7 gap-1 text-center text-xs uppercase" aria-hidden="true">@for (x of letras; track $index) { <span>{{ x }}</span> }</div>
                <ol class="mt-1 grid grid-cols-7 gap-1">
                  @for (x of proximos(); track x.iso) {
                    <li class="relative flex aspect-square items-center justify-center rounded-md text-xs tabular-nums" [class]="x.clase" [style.grid-column-start]="$first ? x.columna : null" [title]="x.titulo"><span aria-hidden="true">{{ x.n }}</span><span class="sr-only">{{ x.titulo }}</span></li>
                  }
                </ol>
                <ul class="text-muted-foreground mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs"><li class="flex items-center gap-1.5"><span class="bg-primary/15 size-2.5 rounded-[3px]"></span>Abre</li><li class="flex items-center gap-1.5"><span class="bg-muted size-2.5 rounded-[3px]"></span>Cierra</li><li class="flex items-center gap-1.5"><span class="bg-warning/30 size-2.5 rounded-[3px]"></span>Día distinto</li></ul>
              </div>
            </div>
          </app-apartado>
        </div>
      </div>
    } @else {
      <app-vacio class="m-auto" icono="lucideCalendarClock" titulo="Este horario ya no existe" texto="Puede que alguien lo haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/horarios">Ver los horarios</a></app-vacio>
    }
  `,
})
export class HorarioPagina {
  readonly id = input.required<string>();
  private readonly store = inject(HorariosStore);
  private readonly festivos = inject(FestivosStore);
  private readonly grupos = inject(GroupsStore);
  private readonly recorridos = inject(RecorridosStore);
  protected readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly router = inject(Router);
  protected readonly letras = ['l', 'm', 'x', 'j', 'v', 's', 'd'];
  protected mes = fechaDeMes;
  protected horas = (s: FechaEspecial) => s.slots.map((f) => `${horaDe(f[0])} a ${horaDe(f[1])}`).join(', ');
  protected dia = (iso: string) => diaLargo(iso);

  protected readonly guardado = computed(() => this.store.items().find((x) => x.id === Number(this.id())));
  /** Mientras se edita, una noche se ve en sus dos trozos; al guardar se vuelve a unir. */
  protected readonly original = computed<Horario>(() => {
    const g = this.guardado();
    return g ? { ...g, week: partirMedianoche(g.week), periods: g.periods.map((p) => ({ ...p, week: partirMedianoche(p.week) })) } : VACIO;
  });
  protected readonly h = signal<Horario>(VACIO);
  readonly valida = computed(() => this.h().name.trim().length > 1);
  readonly cambiado = computed(() => !!this.guardado() && JSON.stringify(this.h()) !== JSON.stringify(this.original()));
  protected readonly cual = signal('normal');
  constructor() {
    effect(() => {
      this.id();
      untracked(() => {
        this.h.set(this.original());
        this.cual.set('normal');
      });
    });
  }
  protected pon(x: Partial<Horario>): void {
    this.h.update((h) => ({ ...h, ...x }));
  }

  // ─── La semana ───
  protected readonly temporada = computed(() => this.h().periods.find((p) => String(p.id) === this.cual()));
  protected readonly semana = computed<Semana>(() => this.temporada()?.week ?? this.h().week);
  protected ponSemana(week: Semana): void {
    const t = this.temporada();
    this.pon(t ? { periods: this.h().periods.map((p) => (p.id === t.id ? { ...p, week } : p)) } : { week });
  }
  protected readonly poniendo = signal(false);
  protected readonly tNombre = signal('');
  protected readonly tDesde = signal('');
  protected readonly tHasta = signal('');
  protected creaTemporada(): void {
    if (!this.tNombre().trim() || !this.tDesde() || !this.tHasta()) return;
    const p: Periodo = { id: siguienteId(this.h().periods), name: this.tNombre().trim(), color: 'amber', from: this.tDesde().slice(5), to: this.tHasta().slice(5), year: null, week: this.h().week };
    this.pon({ periods: [...this.h().periods, p] });
    this.cual.set(String(p.id));
    this.poniendo.set(false);
    for (const s of [this.tNombre, this.tDesde, this.tHasta]) s.set('');
  }
  protected quitaTemporada(id: number): void {
    this.cual.set('normal');
    this.pon({ periods: this.h().periods.filter((p) => p.id !== id) });
  }

  private readonly colas = computed(() => this.grupos.groups().filter((g) => g.schedules?.includes(Number(this.id()))));
  private readonly entran = computed(() => {
    const ids = new Set(this.colas().map((c) => c.id));
    const hoy = this.mundo.hoy();
    return Array.from({ length: 7 }, (_, i) => this.mundo.diaEntero(sumarDias(hoy, -i - 1))).flat().filter((c) => ids.has(c.colaId) && !c.saliente && c.canal !== 'email');
  });
  protected readonly hayLlamadas = computed(() => this.entran().length > 0);
  protected readonly llamadas = computed(() => {
    const m = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    for (const c of this.entran()) m[diaDeLaSemana(c.dia)][Math.floor(c.segundo / 3600)]++;
    return m;
  });
  protected readonly fuera = computed(() => {
    const xs = this.entran();
    if (!xs.length) return '';
    const semana = this.semana();
    const n = xs.filter((c) => !semana[diaDeLaSemana(c.dia)].some((f) => c.segundo / 60 >= f[0] && c.segundo / 60 < f[1])).length;
    return n ? `${num(n)} de ${num(xs.length)} llamadas y chats habrían llegado con esto cerrado` : 'Todo lo que entró la última semana cae dentro';
  });
  protected readonly ahora = computed(() => ({ dia: diaDeLaSemana(this.mundo.hoy()), minuto: Math.floor(this.mundo.segundo() / 60) }));
  protected readonly estado = computed(() => {
    const reglas = { ...this.h(), week: unirMedianoche(this.h().week) };
    const hoy = this.mundo.hoy();
    const e = estadoEn(reglas, hoy, Math.floor(this.mundo.segundo() / 60), this.festivos.items());
    const cuando = e.cambia ? `${e.cambia.fecha === hoy ? '' : `el ${diaCorto(e.cambia.fecha)} `}a las ${horaDe(e.cambia.minutos).replace(/^0/, '')}` : '';
    return { abierto: e.abierto, texto: e.abierto ? (cuando ? `Abierto ahora, cierra ${cuando}` : 'Siempre abierto') : cuando ? `Cerrado ahora, abre ${cuando}` : 'Cerrado' };
  });

  // ─── Días distintos ───
  protected readonly calendarios = computed(() => this.festivos.items().map((f) => ({ valor: f.id, texto: f.name })));
  protected readonly dNombre = signal('');
  protected readonly dFecha = signal('');
  protected readonly dModo = signal<'cerrado' | 'horas'>('cerrado');
  protected readonly dDe = signal('09:00');
  protected readonly dA = signal('14:00');
  protected creaDia(): void {
    if (!this.dNombre().trim() || !this.dFecha()) return;
    const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    const horas = this.dModo() === 'horas' && min(this.dA()) > min(this.dDe());
    const s: FechaEspecial = { id: siguienteId(this.h().specials), name: this.dNombre().trim(), date: this.dFecha(), yearly: false, slots: horas ? [[min(this.dDe()), min(this.dA())]] : [] };
    this.pon({ specials: [...this.h().specials, s].sort((a, b) => a.date.localeCompare(b.date)) });
    this.dNombre.set('');
    this.dFecha.set('');
  }
  protected quitaDia(id: number): void {
    this.pon({ specials: this.h().specials.filter((s) => s.id !== id) });
  }
  protected readonly proximos = computed(() => {
    const hoy = this.mundo.hoy();
    const reglas = { ...this.h(), week: unirMedianoche(this.h().week) };
    return Array.from({ length: 42 }, (_, i) => {
      const iso = sumarDias(hoy, i);
      const d = resolverDia(reglas, iso, this.festivos.items());
      const distinto = d.tipo === 'festivo' || d.tipo === 'especial';
      const motivo = d.festivo?.name ?? d.especial?.name ?? '';
      const horas = d.tramos.length ? d.tramos.map((f) => `${horaDe(f[0])} a ${horaDe(f[1])}`).join(', ') : 'cerrado';
      return { iso, n: Number(iso.slice(8)), columna: diaDeLaSemana(iso) + 1, titulo: `${diaLargo(iso)}: ${motivo ? `${motivo}, ` : ''}${horas}`, clase: `${distinto ? 'bg-warning/30 ' : d.minutosAbiertos ? 'bg-primary/15 ' : 'bg-muted text-muted-foreground '}${i === 0 ? 'ring-foreground ring-1' : ''}` };
    });
  });

  // ─── Guardar ───
  protected readonly usan = computed(() => {
    const colas = this.colas().map((c) => c.name.split(',')[0]);
    const rutas = this.recorridos.items().filter((r) => recorrer(r.raiz).some((x) => x.tipo === 'horario' && x.horarioId === Number(this.id()))).map((r) => r.nombre);
    return colas.length + rutas.length ? `Lo usan ${lista([...colas, ...rutas])}` : 'Todavía no lo usa nadie';
  });
  protected readonly alGuardar = computed(() => (this.colas().length > 1 ? `Cambia en ${cuantos(this.colas().length, 'grupo', 'grupos')} a la vez` : ''));
  guarda(): void {
    const antes = this.guardado();
    if (!antes) return;
    const h = this.h();
    const { id, ...datos } = { ...h, name: h.name.trim(), week: unirMedianoche(h.week), periods: h.periods.map((p) => ({ ...p, week: unirMedianoche(p.week) })) };
    this.store.updateItem(id, datos);
    this.h.set(this.original());
    this.historial.registra('Repositorios', `Cambió el horario ${datos.name}`, () => {
      this.store.updateItem(id, antes);
      this.h.set(this.original());
    });
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('horarios', Number(this.id()))) void this.router.navigate(['/repositorios/horarios']);
  }
}
