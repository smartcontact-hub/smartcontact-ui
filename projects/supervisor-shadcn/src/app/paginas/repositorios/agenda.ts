import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { type Agenda, type AgendaContact as Contacto, AgendasStore } from '@features/admin/repositories/state/agendas.store';

import { Barra } from '@app/comun/barra';
import { Mas } from '@app/comun/mas';
import { Nombre } from '@app/comun/nombre';
import { Texto, Vacio } from '@app/comun/piezas';
import { cuantos, num, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { TiposDeRepositorio } from './tipos';

type Campo = 'name' | 'company' | 'phone';
interface Leida {
  readonly linea: string;
  readonly name: string;
  readonly company: string;
  readonly phone: string;
  readonly pega: '' | 'Sin teléfono' | 'Ya está';
}
const cifras = (t: string) => t.replace(/[^\d+]/g, '');
const TELEFONO = /\+?\d[\d\s().-]{5,}\d/;

/** Saca nombre, empresa y teléfono de una línea pegada de donde sea: una hoja de cálculo, un correo o una lista a mano. */
export function leerLinea(linea: string, ya: ReadonlySet<string>): Leida {
  const phone = (TELEFONO.exec(linea)?.[0] ?? '').trim().replace(/\s+/g, ' ');
  const trozos = linea.replace(phone, '\t').split(/\t|;|,|\s[-–|]\s/).map((x) => x.replace(/^[\s:()-]+|[\s:()-]+$/g, '')).filter(Boolean);
  return { linea, name: trozos[0] ?? phone, company: trozos[1] ?? '', phone, pega: !phone ? 'Sin teléfono' : ya.has(cifras(phone)) ? 'Ya está' : '' };
}

/** Una agenda: una tabla en la que se escribe, y una lista que se pega de golpe. */
@Component({
  selector: 'app-agenda',
  imports: [RouterLink, NgIcon, HlmButton, HlmDialogImports, HlmInputGroupImports, HlmTextareaImports, Barra, Mas, Nombre, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (guardada()) {
      <app-barra [cambiado]="cambiado()" [valido]="valida()" falta="Hay contactos sin nombre o sin teléfono" [aviso]="valida() ? resumen() : 'Hay contactos sin nombre o sin teléfono'" (guarda)="guarda()" (descarta)="b.set(original())"><app-mas (elimina)="elimina()" /></app-barra>
      <div class="pagina">
        <app-nombre [nombre]="b().name" (nombreChange)="pon({ name: $event })" [descripcion]="b().description" (descripcionChange)="pon({ description: $event ?? '' })" />

        <div class="mt-8 flex flex-wrap items-center gap-3">
          <hlm-input-group class="w-full sm:w-72"><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="busca" placeholder="Nombre, empresa o teléfono" aria-label="Buscar contactos" autocomplete="off" /></hlm-input-group>
          <span class="text-muted-foreground text-sm" role="status">{{ cuantos(hallados().length, 'contacto', 'contactos') }}</span>
          <button hlmBtn variant="outline" class="ms-auto" (click)="pegando.set(true)"><ng-icon name="lucideCopy" />Pegar una lista</button>
        </div>

        <div class="mt-4" role="table" aria-label="Contactos">
          <div role="row" class="text-muted-foreground grid grid-cols-[minmax(0,1fr)_9rem_2rem] gap-2 border-b pb-2 text-sm @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem_2rem]"><span role="columnheader">Nombre</span><span role="columnheader" class="@max-xl:hidden">Empresa</span><span role="columnheader">Teléfono</span><span role="columnheader" class="sr-only">Quitar</span></div>
          <div role="row" class="bg-muted/40 -mx-2 mt-1 grid grid-cols-[minmax(0,1fr)_9rem_2rem] items-center gap-2 rounded-lg px-2 py-1 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem_2rem]"><form class="contents" (submit)="$event.preventDefault(); anade()">
            <span role="cell"><input #n class="celda" [(appTexto)]="nuevo.name" placeholder="Nuevo contacto" aria-label="Nombre del contacto nuevo" autocomplete="off" /></span>
            <span role="cell" class="@max-xl:hidden"><input class="celda" [(appTexto)]="nuevo.company" placeholder="Empresa" aria-label="Empresa del contacto nuevo" autocomplete="off" /></span>
            <span role="cell"><input class="celda tabular-nums" inputmode="tel" [(appTexto)]="nuevo.phone" placeholder="Teléfono" aria-label="Teléfono del contacto nuevo" autocomplete="off" /></span>
            <span role="cell"><button hlmBtn type="submit" size="icon-sm" [variant]="listo() ? 'default' : 'ghost'" [disabled]="!listo()" (click)="n.focus()" aria-label="Añadir el contacto"><ng-icon name="lucidePlus" /></button></span>
          </form></div>
          @for (c of visibles(); track c.id) {
            <div role="row" class="group/f hover:bg-muted/40 -mx-2 grid grid-cols-[minmax(0,1fr)_9rem_2rem] items-center gap-2 rounded-lg px-2 py-0.5 @xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem_2rem]">
              <span role="cell"><input class="celda font-medium" [appTexto]="entero(c)" (appTextoChange)="cambia(c, 'name', $event)" [attr.aria-label]="'Nombre de ' + entero(c)" autocomplete="off" /></span>
              <span role="cell" class="@max-xl:hidden"><input class="celda text-muted-foreground" [appTexto]="c.company ?? ''" (appTextoChange)="cambia(c, 'company', $event)" [attr.aria-label]="'Empresa de ' + entero(c)" autocomplete="off" /></span>
              <span role="cell"><input class="celda tabular-nums" inputmode="tel" [appTexto]="c.phone" (appTextoChange)="cambia(c, 'phone', $event)" [attr.aria-label]="'Teléfono de ' + entero(c)" autocomplete="off" /></span>
              <span role="cell"><button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground" (click)="quita(c.id)" [attr.aria-label]="'Quitar a ' + entero(c)"><ng-icon name="lucideX" /></button></span>
            </div>
          }
        </div>
        @if (!hallados().length) { <app-vacio icono="lucideContact" [titulo]="busca() ? 'Nadie con ese nombre' : 'Todavía no hay contactos'" [texto]="busca() ? '' : 'Escribe el primero arriba o pega una lista entera.'" /> }
        @if (hallados().length > visibles().length) { <button hlmBtn variant="outline" class="mt-4 w-full" (click)="tope.set(tope() + 100)">Ver {{ siguientes() }} más de {{ num(hallados().length - visibles().length) }}</button> }
      </div>

      <hlm-dialog [state]="pegando() ? 'open' : 'closed'" (stateChanged)="pegando.set($event === 'open')">
        <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-3xl">
          <hlm-dialog-header><h2 hlmDialogTitle>Pegar una lista</h2><p hlmDialogDescription>De una hoja de cálculo, de un correo o escrita a mano. Un contacto por línea</p></hlm-dialog-header>
          <div class="grid gap-4 @xl:grid-cols-2">
            <textarea hlmTextarea class="field-sizing-fixed h-72 resize-none" [(appTexto)]="texto" [placeholder]="ejemplo" aria-label="Lista de contactos"></textarea>
            <div class="bg-muted/40 relative h-72 overflow-y-auto rounded-lg p-2" aria-live="polite">
              @for (x of leidas(); track $index) {
                <div class="flex min-h-10 items-center gap-3 px-2 py-1 text-sm" [class.opacity-55]="x.pega"><span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ x.name }}</span>@if (x.company) { <span class="text-muted-foreground block truncate text-xs">{{ x.company }}</span> }</span><span class="shrink-0 tabular-nums">{{ x.pega || x.phone }}</span></div>
              } @empty { <p class="text-muted-foreground grid h-full place-items-center px-6 text-center text-sm">Aquí verás cómo se entiende cada línea antes de añadirla</p> }
            </div>
          </div>
          <hlm-dialog-footer class="items-center"><span class="text-muted-foreground text-sm sm:me-auto">{{ notas() }}</span><button hlmBtn variant="outline" (click)="pegando.set(false)">Cancelar</button><button hlmBtn [disabled]="!buenas().length" (click)="anadeTodas()">{{ buenas().length ? 'Añadir ' + cuantos(buenas().length, 'contacto', 'contactos') : 'Añadir' }}</button></hlm-dialog-footer>
        </hlm-dialog-content>
      </hlm-dialog>
    } @else {
      <app-vacio class="m-auto" icono="lucideContact" titulo="Esta agenda ya no existe" texto="Puede que alguien la haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/agendas">Ver las agendas</a></app-vacio>
    }
  `,
})
export class AgendaPagina {
  readonly id = input.required<string>();
  private readonly store = inject(AgendasStore);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly cuantos = cuantos;
  protected readonly num = num;
  protected readonly ejemplo = 'Teresa Ribera, Talleres Ribera, 900 100 200\nAlmacén central 900 200 300\nFélix Molina; Gestoría Molina; +34 900 300 400';
  protected readonly guardada = computed(() => this.store.items().find((a) => a.id === Number(this.id())));
  protected readonly original = computed(() => ({ name: this.guardada()?.name ?? '', description: this.guardada()?.description ?? '', contacts: this.guardada()?.contacts ?? [] }));
  protected readonly b = signal<Pick<Agenda, 'name' | 'description' | 'contacts'>>({ name: '', description: '', contacts: [] });
  readonly cambiado = computed(() => { const [b, o] = [this.b(), this.original()]; return !!this.guardada() && (b.name !== o.name || b.description !== o.description || (b.contacts !== o.contacts && JSON.stringify(b.contacts) !== JSON.stringify(o.contacts))); });
  readonly valida = computed(() => this.b().name.trim().length > 1 && this.b().contacts.every((c) => c.name.trim() && cifras(c.phone).length > 2));
  constructor() {
    effect(() => {
      this.id();
      untracked(() => { this.b.set(this.original()); this.busca.set(''); });
    });
    effect(() => {
      this.busca();
      untracked(() => this.tope.set(50));
    });
  }
  protected pon(x: Partial<Agenda>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }
  protected entero = (c: Contacto) => (c.surname ? `${c.name} ${c.surname}` : c.name);

  protected readonly busca = signal('');
  protected readonly tope = signal(50);
  protected readonly hallados = computed(() => {
    const q = plano(this.busca().trim());
    const n = cifras(q);
    return q ? this.b().contacts.filter((c) => plano(`${this.entero(c)} ${c.company ?? ''}`).includes(q) || (n.length > 2 && cifras(c.phone).includes(n))) : this.b().contacts;
  });
  protected readonly visibles = computed(() => this.hallados().slice(0, this.tope()));
  protected readonly siguientes = computed(() => Math.min(100, this.hallados().length - this.visibles().length));

  protected readonly nuevo = { name: signal(''), company: signal(''), phone: signal('') };
  protected readonly listo = computed(() => !!this.nuevo.name().trim() && cifras(this.nuevo.phone()).length > 2);
  private siguiente = () => this.b().contacts.reduce((m, c) => Math.max(m, c.id), 0) + 1;
  protected anade(): void {
    if (!this.listo()) return;
    this.pon({ contacts: [{ id: this.siguiente(), name: this.nuevo.name().trim(), company: this.nuevo.company().trim(), phone: this.nuevo.phone().trim() }, ...this.b().contacts] });
    Object.values(this.nuevo).forEach((s) => s.set(''));
  }
  protected cambia(c: Contacto, campo: Campo, valor: string): void {
    // Al escribir el nombre entero ya no hace falta el apellido aparte.
    this.pon({ contacts: this.b().contacts.map((x) => (x.id === c.id ? { ...x, [campo]: valor, ...(campo === 'name' ? { surname: undefined } : {}) } : x)) });
  }
  protected quita(id: number): void {
    this.pon({ contacts: this.b().contacts.filter((c) => c.id !== id) });
  }

  // ─── Pegar una lista ───
  protected readonly pegando = signal(false);
  protected readonly texto = signal('');
  protected readonly leidas = computed(() => {
    const ya = new Set(this.b().contacts.map((c) => cifras(c.phone)));
    return this.texto().split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 500).map((x) => { const r = leerLinea(x, ya); if (r.phone) ya.add(cifras(r.phone)); return r; });
  });
  protected readonly buenas = computed(() => this.leidas().filter((x) => !x.pega));
  protected readonly notas = computed(() => {
    const [sin, ya] = [this.leidas().filter((x) => x.pega === 'Sin teléfono').length, this.leidas().filter((x) => x.pega === 'Ya está').length];
    return [sin ? `${sin} sin teléfono` : '', ya ? `${ya} ya ${ya === 1 ? 'estaba' : 'estaban'}` : ''].filter(Boolean).join(', ');
  });
  protected anadeTodas(): void {
    if (!this.pegando()) return;
    let id = this.siguiente();
    this.pon({ contacts: [...this.buenas().map(({ name, company, phone }) => ({ id: id++, name, company, phone })), ...this.b().contacts] });
    this.texto.set('');
    this.pegando.set(false);
  }

  // ─── Guardar ───
  protected readonly resumen = computed(() => {
    const d = this.b().contacts.length - this.original().contacts.length;
    return d > 0 ? cuantos(d, 'contacto más', 'contactos más') : d < 0 ? cuantos(-d, 'contacto menos', 'contactos menos') : '';
  });
  guarda(): void {
    const antes = this.guardada();
    if (!antes || !this.valida()) return;
    this.store.updateItem(antes.id, { ...this.b(), name: this.b().name.trim(), updatedAt: this.mundo.hoy() });
    this.b.set(this.original());
    this.historial.registra('Repositorios', `Cambió la agenda ${this.b().name}`, () => { this.store.updateItem(antes.id, antes); this.b.set(this.original()); });
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('agendas', Number(this.id()))) void this.router.navigate(['/repositorios/agendas']);
  }
}
