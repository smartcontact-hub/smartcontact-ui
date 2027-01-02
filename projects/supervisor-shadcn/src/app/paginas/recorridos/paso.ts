import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { type Horario, resumenDeLaSemana } from '@features/admin/repositories/state/horarios.core.mjs';

import { Selector } from '@app/comun/piezas';
import { SieteDias } from '@app/comun/semana';
import { sinCeros } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';
import { TiposDeRepositorio } from '@app/paginas/repositorios/tipos';
import { type Fallo, type Nodo, nuevoNodo, type Salida, type TipoDeNodo, TIPOS, TIPOS_QUE_ACABAN, TIPOS_QUE_SIGUEN } from '@app/core/recorridos';

const resumen = (h: Horario) => sinCeros(resumenDeLaSemana(h.week, ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], 'Siempre cerrado', 'Siempre abierto'));

/** Lo que se puede tocar de un paso. Solo lo que ese paso usa. */
@Component({
  selector: 'app-paso',
  imports: [NgIcon, RouterLink, HlmButton, HlmDropdownMenuImports, HlmFieldImports, HlmInputImports, HlmTextareaImports, Selector, SieteDias],
  host: { class: 'block' },
  template: `
    @let n = nodo();
    <div class="grid gap-5 p-4">
      @for (f of fallos(); track f.texto) {
        <p class="bg-warning/15 text-warning-ink flex items-start gap-2 rounded-lg p-3 text-sm"><ng-icon name="lucideTriangleAlert" class="mt-0.5 shrink-0 text-base" />{{ f.texto }}</p>
      }
      @if (n.tipo === 'cola') {
        <div hlmField>
          <label hlmFieldLabel for="p-cola">Quién atiende</label>
          <app-select id="p-cola" [opciones]="colas()" [valor]="n.colaId ?? null" (valorChange)="pon({ colaId: $event ?? undefined })" />
          @if (enCola(); as e) { <p hlmFieldDescription>Ahora {{ e.enEspera.length ? 'esperan ' + e.enEspera.length : 'no espera nadie' }} y hay {{ e.libres }} de {{ e.enTurno }} libres.</p> }
        </div>
      } @else if (n.tipo === 'horario') {
        <div hlmField>
          <label hlmFieldLabel for="p-horario">Horario</label>
          <app-select id="p-horario" [opciones]="horarios()" [valor]="n.horarioId ?? null" (valorChange)="pon({ horarioId: $event ?? undefined })" />
          <p hlmFieldDescription>{{ semana() }}. <a [routerLink]="['/repositorios/horarios', n.horarioId]">Cambiar las horas</a>@if (enCuantos() > 1) { <span> en los {{ enCuantos() }} sitios que lo usan</span> }</p>
        </div>
        @if (horario(); as h) { <app-siete-dias [horario]="h" /> }
      } @else {
        <div hlmField><label hlmFieldLabel for="p-nombre">Nombre</label><input hlmInput id="p-nombre" [value]="n.nombre" (input)="pon({ nombre: $any($event.target).value })" /></div>
      }
      @if (n.tipo === 'desvio') {
        <div hlmField><label hlmFieldLabel for="p-tel">Teléfono</label><input hlmInput id="p-tel" type="tel" [value]="n.telefono ?? ''" (input)="pon({ telefono: $any($event.target).value })" /></div>
      }
      @if (n.tipo !== 'horario' && n.tipo !== 'desvio') {
        <div hlmField>
          <label hlmFieldLabel for="p-texto">{{ escrito() ? 'Lo que lee el cliente' : 'Lo que oye el cliente' }}</label>
          <textarea hlmTextarea id="p-texto" rows="3" [value]="n.texto ?? ''" (input)="pon({ texto: $any($event.target).value })"></textarea>
          @if (!escrito() && n.texto) { <button hlmBtn variant="ghost" size="sm" type="button" class="w-fit" (click)="suena(n.texto)"><ng-icon name="lucideVolume2" />Oírlo</button> }
        </div>
      }
      @if (n.tipo === 'pregunta') {
        <div hlmField><label hlmFieldLabel for="p-datos">Datos que se guardan</label><input hlmInput id="p-datos" [value]="(n.datos ?? []).join(', ')" (change)="pon({ datos: separa($any($event.target).value) })" /><p hlmFieldDescription>Separados por comas. Quien atienda los verá en pantalla.</p></div>
      }
      @if (n.tipo === 'opciones') {
        <fieldset class="grid gap-2">
          <legend class="mb-2 text-sm font-medium">Opciones<span class="text-muted-foreground block font-normal">{{ escrito() ? 'El nombre y lo que diría el cliente' : 'La tecla, el nombre y lo que diría el cliente' }}</span></legend>
          @for (s of n.salidas; track s.id) {
            <div class="grid gap-2 rounded-lg border p-3">
              <div class="flex items-center gap-2">
                @if (!escrito()) { <input hlmInput class="w-10 px-0 text-center" maxlength="1" [value]="s.tecla ?? ''" (input)="salida(s, { tecla: $any($event.target).value })" aria-label="Tecla" placeholder="–" /> }
                <input hlmInput class="flex-1" [value]="s.nombre" (input)="salida(s, { nombre: $any($event.target).value })" aria-label="Nombre de la opción" />
                <button hlmBtn type="button" size="icon-sm" variant="ghost" [disabled]="n.salidas.length < 2" (click)="quita(s)" [attr.aria-label]="'Quitar ' + s.nombre"><ng-icon name="lucideX" /></button>
              </div>
              <input hlmInput [value]="s.frases ?? ''" (input)="salida(s, { frases: $any($event.target).value })" aria-label="Frases que la activan" placeholder="Qué diría el cliente" />
            </div>
          }
          <button hlmBtn type="button" variant="outline" size="sm" class="w-fit" (click)="otra()"><ng-icon name="lucidePlus" />Otra opción</button>
        </fieldset>
      }
      @if (siguiente(); as s) {
        <div class="border-t pt-4">
          <button hlmBtn type="button" variant="outline" size="sm" [hlmDropdownMenuTrigger]="tipos" align="start"><ng-icon name="lucidePlus" />Añadir un paso después</button>
        </div>
      }
      @if (!raiz()) {
        <div [class]="siguiente() ? '-mt-2' : 'border-t pt-4'"><button hlmBtn type="button" variant="destructive" size="sm" (click)="borra.emit()"><ng-icon name="lucideTrash2" />Quitar este paso</button></div>
      }
    </div>
    <ng-template #tipos>
      <hlm-dropdown-menu class="w-64">
        @for (t of anadibles(); track t) { <button hlmDropdownMenuItem (triggered)="intercala(t)"><ng-icon [name]="catalogo[t].icono" /><span class="grid text-left"><span>{{ catalogo[t].nombre }}</span><span class="text-muted-foreground text-xs">{{ catalogo[t].ayuda }}</span></span></button> }
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class Paso {
  readonly nodo = input.required<Nodo>();
  readonly raiz = input(false);
  readonly escrito = input(false);
  readonly fallos = input<readonly Fallo[]>([]);
  readonly cambia = output<Nodo>();
  readonly borra = output<void>();
  private readonly mundo = inject(Mundo);
  private readonly horariosStore = inject(HorariosStore);
  private readonly tipos = inject(TiposDeRepositorio);
  protected readonly catalogo = TIPOS;
  protected readonly anadibles = computed(() => (this.siguiente()?.nodo ? TIPOS_QUE_SIGUEN : [...TIPOS_QUE_SIGUEN, ...TIPOS_QUE_ACABAN]));
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name })));
  protected readonly horarios = computed(() => this.horariosStore.items().map((h) => ({ valor: h.id, texto: h.name, detalle: resumen(h) })));
  protected readonly enCola = computed(() => this.mundo.estadoDeColas().find((e) => e.cola.id === this.nodo().colaId));
  protected readonly horario = computed(() => this.horariosStore.items().find((x) => x.id === this.nodo().horarioId));
  protected readonly enCuantos = computed(() => this.tipos.tipo('horarios')?.items().find((x) => x.id === this.nodo().horarioId)?.usos?.length ?? 0);
  protected readonly semana = computed(() => {
    const h = this.horario();
    return h ? resumen(h) : 'Sin horario';
  });
  protected readonly siguiente = computed(() => (this.nodo().salidas.length === 1 ? this.nodo().salidas[0] : null));
  protected separa = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);

  protected pon(c: Partial<Nodo>): void {
    this.cambia.emit({ ...this.nodo(), ...c });
  }
  protected salida(s: Salida, c: Partial<Salida>): void {
    this.pon({ salidas: this.nodo().salidas.map((x) => (x.id === s.id ? { ...x, ...c } : x)) });
  }
  protected quita(s: Salida): void {
    this.pon({ salidas: this.nodo().salidas.filter((x) => x.id !== s.id) });
  }
  protected otra(): void {
    const n = this.nodo().salidas.length + 1;
    this.pon({ salidas: [...this.nodo().salidas, { id: `s${Date.now().toString(36)}`, nombre: `Opción ${n}`, tecla: String(n), peso: 20, nodo: null }] });
  }
  /** El paso nuevo se queda con lo que venía detrás. */
  protected intercala(t: TipoDeNodo): void {
    const s = this.siguiente();
    if (!s) return;
    const nuevo = nuevoNodo(t);
    const detras: Nodo = nuevo.salidas.length ? { ...nuevo, salidas: nuevo.salidas.map((x, i) => (i === 0 ? { ...x, nodo: s.nodo } : x)) } : nuevo;
    this.salida(s, { nodo: detras });
  }
  protected suena(t: string): void {
    const voz = globalThis.speechSynthesis;
    voz?.cancel();
    voz?.speak(Object.assign(new SpeechSynthesisUtterance(t), { lang: 'es-ES' }));
  }
}
