import { Component, computed, effect, type ElementRef, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { FestivosStore } from '@features/admin/repositories/state/festivos.store';
import { type CalendarioDeFestivos, diaDeLaSemana, type Festivo } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Barra } from '@app/comun/barra';
import { Filtro } from '@app/comun/filtro';
import { Mas } from '@app/comun/mas';
import { Nombre } from '@app/comun/nombre';
import { Selector, Texto, Vacio } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { LUGARES, oficiales } from '@app/core/festivos';
import { cuantos, diaLargo } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { TiposDeRepositorio } from './tipos';

interface Borrador {
  readonly name: string;
  readonly description: string;
  readonly days: readonly Festivo[];
  readonly horarios: readonly number[];
}
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Un calendario de festivos: el año entero a la vista. Se pulsa un día y se cierra. */
@Component({
  selector: 'app-calendario-festivos',
  imports: [RouterLink, NgIcon, HlmButton, HlmCheckboxImports, HlmDialogImports, HlmInputImports, Barra, Filtro, Mas, Nombre, Selector, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col', '(document:pointerdown)': 'fuera($event)' },
  template: `
    @if (guardado()) {
      <app-barra [cambiado]="cambiado()" [valido]="valida()" falta="Le falta el nombre" [aviso]="b().horarios.length > 1 ? 'Cambia en ' + b().horarios.length + ' horarios a la vez' : ''" (guarda)="guarda()" (descarta)="b.set(original())"><app-mas (elimina)="elimina()" /></app-barra>
      <div class="pagina">
        <app-nombre data-apila class="@max-xl:flex-wrap" [nombre]="b().name" (nombreChange)="pon({ name: $event })" [descripcion]="b().description" (descripcionChange)="pon({ description: $event ?? '' })">
          <span estado>{{ b().horarios.length ? 'Cierra estos días en ' + cuantos(b().horarios.length, 'horario', 'horarios') : 'Ningún horario lo aplica: no cierra nada' }}</span>
          <app-filtro nombre="Horarios" [opciones]="horarios()" [valores]="b().horarios" (valoresChange)="pon({ horarios: $any($event) })" />
        </app-nombre>

        <div class="mt-8 grid items-start gap-x-12 gap-y-10 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-labelledby="t-anio">
            <div class="flex items-center gap-1">
              <button hlmBtn variant="ghost" size="icon-sm" class="-ms-2" (click)="anio.set(anio() - 1)" aria-label="Año anterior"><ng-icon name="lucideChevronLeft" /></button>
              <h2 id="t-anio" class="min-w-12 text-center text-base font-medium tabular-nums">{{ anio() }}</h2>
              <button hlmBtn variant="ghost" size="icon-sm" (click)="anio.set(anio() + 1)" aria-label="Año siguiente"><ng-icon name="lucideChevronRight" /></button>
              <button hlmBtn variant="outline" class="ms-auto" (click)="abreOficiales()"><ng-icon name="lucidePlus" />Festivos oficiales</button>
            </div>
            <div #rejilla class="relative mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(9rem,calc(50%-0.75rem)),1fr))] gap-x-6 gap-y-6">
              @for (m of meses(); track m.nombre) {
                <div role="group" [attr.aria-label]="m.nombre">
                  <h3 class="text-sm font-medium first-letter:uppercase">{{ m.nombre }}</h3>
                  <div class="mt-2 grid grid-cols-7 gap-px">
                    @for (x of letras; track $index) { <span class="text-muted-foreground/80 pb-0.5 text-center text-[11px] uppercase" aria-hidden="true">{{ x }}</span> }
                    @for (d of m.dias; track d.iso) {
                      <button type="button" class="focus-visible:ring-ring/50 relative grid aspect-square place-items-center rounded-md text-xs tabular-nums outline-none transition-[background-color] duration-100 focus-visible:z-10 focus-visible:ring-3" [class]="d.clase" [style.grid-column-start]="$first ? d.columna : null" [title]="d.titulo" [attr.aria-label]="d.titulo" [attr.aria-pressed]="!!d.festivo" (click)="abre($event, d.iso)">{{ d.n }}</button>
                    }
                  </div>
                </div>
              }
              @if (dia(); as d) {
                <form #globo class="bg-popover entra absolute z-30 grid w-64 gap-3 rounded-xl border p-3 shadow-lg" [style.left.px]="sitio().x" [style.top.px]="sitio().y" (submit)="$event.preventDefault(); ponDia()" (keydown.escape)="cierra()">
                  <div class="text-sm font-medium first-letter:uppercase">{{ diaLargo(d) }}</div>
                  <input hlmInput #nombre [(appTexto)]="dNombre" placeholder="Qué se celebra" aria-label="Nombre del festivo" autocomplete="off" />
                  <label class="flex items-center gap-2 text-sm"><hlm-checkbox [checked]="dCada()" (checkedChange)="dCada.set($event === true)" />Se repite cada año</label>
                  <div class="flex items-center gap-2">@if (ya()) { <button hlmBtn type="button" variant="ghost" size="sm" class="text-destructive -ms-1" (click)="quita(ya()!.id)">Quitar</button> }<button hlmBtn type="submit" size="sm" class="ms-auto" [disabled]="!dNombre().trim()">{{ ya() ? 'Cambiar' : 'Cerrar este día' }}</button></div>
                </form>
              }
            </div>
          </section>

          <section aria-labelledby="t-dias">
            <h2 id="t-dias" class="text-base font-medium">{{ cuantos(delAnio().length, 'día cerrado', 'días cerrados') }} en {{ anio() }}</h2>
            <ul class="mt-3 divide-y border-y">
              @for (x of delAnio(); track x.f.id) {
                <li class="group/d flex min-h-11 items-center gap-3 py-1.5 text-sm" [class.opacity-55]="x.pasado">
                  <span class="text-muted-foreground w-14 shrink-0 tabular-nums">{{ x.corto }}</span>
                  <span class="min-w-0 flex-1"><span class="block truncate">{{ x.f.name }}</span>@if (x.nota) { <span class="text-muted-foreground block truncate text-xs">{{ x.nota }}</span> }</span>
                  <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground" (click)="quita(x.f.id)" [attr.aria-label]="'Quitar ' + x.f.name"><ng-icon name="lucideX" /></button>
                </li>
              } @empty { <li class="text-muted-foreground py-6 text-sm">Ninguno. Pulsa un día del calendario o añade los oficiales</li> }
            </ul>
          </section>
        </div>
      </div>

      <hlm-dialog [state]="eligiendo() ? 'open' : 'closed'" (stateChanged)="eligiendo.set($event === 'open')">
        <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-md">
          <hlm-dialog-header><h2 hlmDialogTitle>Festivos oficiales de {{ anio() }}</h2><p hlmDialogDescription>Los locales de tu ciudad se añaden a mano. Revisa las fechas en el BOE.</p></hlm-dialog-header>
          <app-select etiqueta="Dónde" [opciones]="lugares" [valor]="lugar()" (valorChange)="cambiaLugar($event)" />
          <ul class="relative -mx-2 max-h-[46vh] overflow-y-auto">
            @for (o of lista(); track o.date) {
              <li><label class="flex min-h-10 items-center gap-3 rounded-lg px-2 text-sm" [class]="o.puesto ? 'opacity-55' : 'hover:bg-muted/60 cursor-pointer'"><hlm-checkbox [checked]="o.puesto || marcados().includes(o.date)" [disabled]="o.puesto" (checkedChange)="marca(o.date)" [aria-label]="o.name" /><span class="flex-1">{{ o.name }}</span><span class="text-muted-foreground tabular-nums">{{ o.puesto ? 'Ya está' : o.cuando }}</span></label></li>
            }
          </ul>
          <hlm-dialog-footer><button hlmBtn variant="outline" (click)="eligiendo.set(false)">Cancelar</button><button hlmBtn [disabled]="!marcados().length" (click)="anadeOficiales()">{{ marcados().length ? 'Añadir ' + cuantos(marcados().length, 'día', 'días') : 'Añadir' }}</button></hlm-dialog-footer>
        </hlm-dialog-content>
      </hlm-dialog>
    } @else {
      <app-vacio class="m-auto" icono="lucideCalendarOff" titulo="Este calendario ya no existe" texto="Puede que alguien lo haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/festivos">Ver los calendarios</a></app-vacio>
    }
  `,
})
export class FestivosPagina {
  readonly id = input.required<string>();
  private readonly store = inject(FestivosStore);
  private readonly repoHorarios = inject(HorariosStore);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly cuantos = cuantos;
  protected readonly letras = ['l', 'm', 'x', 'j', 'v', 's', 'd'];
  protected readonly diaLargo = diaLargo;
  protected readonly guardado = computed<CalendarioDeFestivos | undefined>(() => this.store.items().find((f) => f.id === Number(this.id())));
  protected readonly horarios = computed(() => this.repoHorarios.items().map((h) => ({ valor: h.id, texto: h.name })));
  protected readonly original = computed<Borrador>(() => ({ name: this.guardado()?.name ?? '', description: this.guardado()?.description ?? '', days: this.guardado()?.days ?? [], horarios: this.repoHorarios.items().filter((h) => h.holidayCalendarIds.includes(Number(this.id()))).map((h) => h.id) }));
  protected readonly b = signal<Borrador>({ name: '', description: '', days: [], horarios: [] });
  readonly valida = computed(() => this.b().name.trim().length > 1);
  readonly cambiado = computed(() => !!this.guardado() && JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  protected readonly anio = signal(Number(this.mundo.hoy().slice(0, 4)));

  constructor() {
    // A final de año lo que interesa es el que viene.
    if (this.mundo.hoy().slice(5) >= '12-15') this.anio.update((n) => n + 1);
    effect(() => {
      this.id();
      untracked(() => this.b.set(this.original()));
    });
  }
  protected pon(x: Partial<Borrador>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }

  // ─── El año ───
  private readonly cerrados = computed(() => new Map(this.b().days.flatMap((f): [string, Festivo][] => (f.yearly ? [[`${this.anio()}${f.date.slice(4)}`, f]] : f.date.startsWith(String(this.anio())) ? [[f.date, f]] : []))));
  protected readonly meses = computed(() => {
    const hoy = this.mundo.hoy();
    return MESES.map((nombre, m) => ({
      nombre,
      dias: Array.from({ length: new Date(Date.UTC(this.anio(), m + 1, 0)).getUTCDate() }, (_, i) => {
        const iso = `${this.anio()}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
        const semana = diaDeLaSemana(iso);
        const festivo = this.cerrados().get(iso);
        return { iso, n: i + 1, columna: semana + 1, festivo, titulo: `${diaLargo(iso)}${festivo ? `, ${festivo.name}` : ''}`, clase: `${festivo ? 'bg-primary text-primary-foreground font-medium' : `hover:bg-muted ${semana > 4 ? 'text-muted-foreground' : ''}`} ${iso === hoy ? 'ring-foreground/60 ring-1' : ''}` };
      }),
    }));
  });
  protected readonly delAnio = computed(() => {
    const usan = this.repoHorarios.items().filter((h) => this.b().horarios.includes(h.id));
    return [...this.cerrados()].sort(([a], [b]) => a.localeCompare(b)).map(([iso, f]) => {
      const d = diaDeLaSemana(iso);
      const ya = usan.length > 0 && usan.every((h) => !h.week[d].length);
      const dia = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][d];
      return { f, pasado: iso < this.mundo.hoy(), corto: `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1].slice(0, 3)}`, nota: ya ? `${dia}, ya estaba cerrado` : d === 4 || d === 0 ? `${dia}, puente` : `${dia}${f.yearly ? '' : `, solo ${iso.slice(0, 4)}`}` };
    });
  });

  // ─── Cerrar un día ───
  private readonly rejilla = viewChild<ElementRef<HTMLElement>>('rejilla');
  private readonly globo = viewChild<ElementRef<HTMLElement>>('globo');
  private readonly campo = viewChild<ElementRef<HTMLInputElement>>('nombre');
  protected readonly dia = signal<string | null>(null);
  protected readonly sitio = signal({ x: 0, y: 0 });
  protected readonly dNombre = signal('');
  protected readonly dCada = signal(true);
  protected readonly ya = computed(() => this.cerrados().get(this.dia() ?? ''));
  protected abre(e: Event, iso: string): void {
    const caja = this.rejilla()?.nativeElement;
    if (!caja) return;
    const [r, c] = [(e.currentTarget as HTMLElement).getBoundingClientRect(), caja.getBoundingClientRect()];
    const debajo = r.bottom + 190 < innerHeight;
    this.sitio.set({ x: Math.max(0, Math.min(r.left - c.left - 20, c.width - 256)), y: debajo ? r.bottom - c.top + 6 : r.top - c.top - 172 });
    this.dia.set(iso);
    this.dNombre.set(this.ya()?.name ?? '');
    this.dCada.set(this.ya()?.yearly ?? false);
    setTimeout(() => this.campo()?.nativeElement.focus());
  }
  protected cierra(): void {
    this.dia.set(null);
  }
  protected fuera(e: Event): void {
    if (this.dia() && !this.globo()?.nativeElement.contains(e.target as Node)) this.cierra();
  }
  protected ponDia(): void {
    const [iso, name] = [this.dia(), this.dNombre().trim()];
    if (!iso || !name) return;
    const ya = this.ya();
    const d = { name, date: ya && ya.yearly && this.dCada() ? ya.date : iso, yearly: this.dCada() };
    this.pon({ days: ya ? this.b().days.map((x) => (x.id === ya.id ? { ...d, id: x.id } : x)) : [...this.b().days, { ...d, id: this.siguiente() }] });
    this.cierra();
  }
  private siguiente = () => Math.max(0, ...this.b().days.map((d) => d.id)) + 1;
  protected quita(id: number): void {
    this.pon({ days: this.b().days.filter((d) => d.id !== id) });
    this.cierra();
  }

  // ─── Los oficiales ───
  protected readonly eligiendo = signal(false);
  protected readonly lugares = LUGARES.map((x) => ({ valor: x, texto: x }));
  protected readonly lugar = signal('Toda España');
  protected readonly marcados = signal<readonly string[]>([]);
  protected readonly lista = computed(() => oficiales(this.lugar(), this.anio()).map((o) => ({ ...o, puesto: this.cerrados().has(o.date), cuando: diaLargo(o.date) })));
  protected abreOficiales(): void {
    this.cambiaLugar(this.lugar());
    this.eligiendo.set(true);
  }
  protected cambiaLugar(x: string | null): void {
    this.lugar.set(x ?? 'Toda España');
    this.marcados.set(this.lista().filter((o) => !o.puesto).map((o) => o.date));
  }
  protected marca(iso: string): void {
    this.marcados.update((xs) => alternar(xs, iso));
  }
  protected anadeOficiales(): void {
    if (!this.eligiendo()) return;
    let id = this.siguiente();
    this.pon({ days: [...this.b().days, ...this.lista().filter((o) => this.marcados().includes(o.date)).map(({ name, date, yearly }) => ({ id: id++, name, date, yearly }))] });
    this.eligiendo.set(false);
  }

  // ─── Guardar ───
  guarda(): void {
    const f = this.guardado();
    if (!f) return;
    const [antes, b] = [this.original(), this.b()];
    const aplica = (x: Borrador) => {
      this.store.updateItem(f.id, { name: x.name.trim(), description: x.description.trim(), days: [...x.days] });
      for (const h of this.repoHorarios.items()) if (h.holidayCalendarIds.includes(f.id) !== x.horarios.includes(h.id)) this.repoHorarios.updateItem(h.id, { holidayCalendarIds: [...alternar(h.holidayCalendarIds, f.id)] });
      this.b.set(this.original());
    };
    aplica(b);
    this.historial.registra('Repositorios', `Cambió ${b.name.trim()}`, () => aplica(antes));
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('festivos', Number(this.id()))) void this.router.navigate(['/repositorios/festivos']);
  }
}
