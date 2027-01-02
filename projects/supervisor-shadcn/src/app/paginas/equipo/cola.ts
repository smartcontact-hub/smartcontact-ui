import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { GROUP_PRIORITIES, type GroupPriority, OUTBOUND_NUMBERS, resolveGroup } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { resumenDeLaSemana } from '@features/admin/repositories/state/horarios.core.mjs';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { TipificacionesStore } from '@features/admin/repositories/state/tipificaciones.store';

import { Apartado, Fila } from '@app/comun/apartado';
import { Filtro } from '@app/comun/filtro';
import { BarraGuardar } from '@app/comun/guardar';
import { Cara, Selector, Texto, Vacio } from '@app/comun/piezas';
import { SemanaMini } from '@app/comun/semana';
import { type Canal, CANALES, ORDEN_DE_CANALES, type Presencia, PRESENCIAS } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { cuantos, lista, sinCeros } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { colasDelRecorrido, RecorridosStore } from '@app/core/recorridos';

import { Esperas, MAXIMOS, OBJETIVOS } from './esperas';
import { ESTRATEGIAS } from './estrategias';

interface Borrador {
  readonly nombre: string;
  readonly canales: readonly Canal[];
  readonly prioridad: GroupPriority;
  readonly reparto: string;
  readonly objetivo: number;
  readonly maximo: number;
  readonly suena: number;
  readonly personas: readonly number[];
  readonly niveles: Readonly<Record<number, number>>;
  readonly horario: number | null;
  readonly descanso: number;
  readonly clasifica: boolean;
  readonly tipificacion: number | null;
  readonly comenta: boolean;
  readonly dicePuesto: boolean;
  readonly diceEspera: boolean;
  readonly saliente: string;
}
const PRIORIDADES: Readonly<Record<GroupPriority, string>> = { Baja: 'Baja', Media: 'Normal', Alta: 'Alta', Máxima: 'El primero de todos' };
const SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

@Component({
  selector: 'app-cola',
  imports: [
    NgIcon, RouterLink, HlmButton, HlmDropdownMenuImports, HlmFieldImports, HlmInputImports, HlmRadioGroupImports, HlmSwitchImports, HlmToggleGroupImports,
    Apartado, Fila, Filtro, BarraGuardar, Cara, Selector, Texto, Vacio, SemanaMini, Esperas,
  ],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (cola()) {
      <div class="entra mx-auto w-full max-w-5xl px-4 pt-2 pb-10 md:px-6">
        <div class="flex items-center gap-2">
          <a hlmBtn variant="ghost" size="icon-sm" class="-ms-2" routerLink="/equipo/grupos" aria-label="Volver a los grupos"><ng-icon name="lucideArrowLeft" /></a>
          <h1 class="min-w-0 flex-1 truncate text-2xl font-medium tracking-tight">{{ cola()?.name }}</h1>
          <a hlmBtn variant="outline" routerLink="/conversaciones" [queryParams]="{ cola: id() }" class="max-sm:hidden">Ver sus conversaciones</a>
          <button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button>
        </div>

        <div class="mt-8">
          <app-apartado titulo="Cuánto espera el cliente" texto="Lo que esperó de verdad la última semana. Cambia los tiempos y mira qué habría pasado.">
            <div class="grid gap-4 sm:grid-cols-3">
              <div hlmField><label hlmFieldLabel for="k-obj">Contestar antes de</label><app-select id="k-obj" [opciones]="objetivos" [valor]="b().objetivo" (valorChange)="pon({ objetivo: $any($event) })" /></div>
              <div hlmField><label hlmFieldLabel for="k-max">Espera máxima</label><app-select id="k-max" [opciones]="maximos" [valor]="b().maximo" (valorChange)="pon({ maximo: $any($event) })" /></div>
              <div hlmField><label hlmFieldLabel for="k-sue">Suena en cada persona</label><app-select id="k-sue" [opciones]="tonos" [valor]="b().suena" (valorChange)="pon({ suena: $any($event) })" /></div>
            </div>
            <app-esperas class="mt-6" [cola]="+id()" [objetivo]="b().objetivo" [maximo]="b().maximo" />
          </app-apartado>

          <app-apartado titulo="Quién lo atiende" [texto]="cuantos(b().personas.length, 'persona', 'personas') + ', ' + enTurno() + ' en turno ahora.'">
            <ul class="grid gap-x-6 sm:grid-cols-2">
              @for (p of visibles(); track p.id) {
                <li class="group flex min-h-12 items-center gap-3 border-b py-2">
                  <app-cara [nombre]="p.name" [presencia]="p.presencia" />
                  <div class="min-w-0 flex-1"><a [routerLink]="['/equipo', p.id]" class="block truncate text-sm font-medium hover:underline">{{ p.name }}</a><span class="text-muted-foreground block truncate text-xs">{{ p.estado }}</span></div>
                  @if (b().reparto === 'Niveles') { <app-select class="w-28" clase="h-8" [etiqueta]="'Nivel de ' + p.name" [opciones]="niveles" [valor]="b().niveles[p.id] ?? 1" (valorChange)="pon({ niveles: conNivel(p.id, $any($event)) })" /> }
                  <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground" (click)="pon({ personas: sin(p.id) })" [attr.aria-label]="'Quitar a ' + p.name"><ng-icon name="lucideX" /></button>
                </li>
              } @empty { <li class="text-muted-foreground py-2 text-sm sm:col-span-2">Nadie todavía. Lo que entre aquí esperará sin que conteste nadie.</li> }
            </ul>
            <div class="mt-4 flex flex-wrap gap-2">
              <app-filtro nombre="Añadir personas" [opciones]="todos()" [valores]="b().personas" (valoresChange)="pon({ personas: $any($event) })" />
              @if (b().personas.length > 8) { <button hlmBtn variant="ghost" size="sm" (click)="enteros.set(!enteros())">{{ enteros() ? 'Ver menos' : 'Ver las ' + b().personas.length }}</button> }
            </div>
          </app-apartado>

          <app-apartado titulo="A quién le toca" texto="Cuando hay varias personas libres a la vez.">
            <hlm-radio-group [value]="b().reparto" (valueChange)="pon({ reparto: $any($event) })" class="grid gap-2 sm:grid-cols-2">
              @for (e of estrategias; track e.valor) {
                <label class="has-data-checked:border-primary has-data-checked:bg-primary/5 hover:bg-muted/50 flex cursor-pointer items-start gap-3 rounded-lg border p-3"><hlm-radio [value]="e.valor" class="mt-0.5"><hlm-radio-indicator indicator /></hlm-radio><span><span class="block text-sm font-medium">{{ e.nombre }}</span><span class="text-muted-foreground mt-0.5 block text-sm">{{ e.ayuda }}</span></span></label>
              }
            </hlm-radio-group>
          </app-apartado>

          <app-apartado titulo="Cuándo atiende" texto="El horario se comparte. Si lo cambias en Repositorios, cambia en todos los grupos que lo usan.">
            <div class="grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <div hlmField><label hlmFieldLabel for="k-hor">Horario</label><app-select id="k-hor" [opciones]="horarios()" [valor]="b().horario" (valorChange)="pon({ horario: $any($event) })" /><p hlmFieldDescription>{{ resumen() }}</p></div>
              @if (horario(); as h) { <app-semana [semana]="h.week" [texto]="resumen()" /> }
            </div>
            @if (horario(); as h) { <a hlmBtn variant="link" class="mt-2 px-0" [routerLink]="['/repositorios/horarios', h.id]">Abrir «{{ h.name }}»</a> }
          </app-apartado>

          <app-apartado titulo="Al colgar" texto="Lo que se le pide a quien atiende antes de darle la siguiente.">
            <div class="divide-y">
              <app-fila nombre="Descanso entre llamadas" ayuda="Tiempo para terminar de apuntar"><app-select class="w-28" etiqueta="Descanso entre llamadas" [opciones]="descansos" [valor]="b().descanso" (valorChange)="pon({ descanso: $any($event) })" /></app-fila>
              <app-fila nombre="Decir de qué iba" ayuda="Elige una opción de la lista"><hlm-switch [checked]="b().clasifica" (checkedChange)="pon({ clasifica: $event })" aria-label="Decir de qué iba" /></app-fila>
              @if (b().clasifica) { <app-fila nombre="Con qué lista"><app-select class="w-56 max-w-full" etiqueta="Con qué lista" [opciones]="tipificaciones()" [valor]="b().tipificacion" (valorChange)="pon({ tipificacion: $any($event) })" /></app-fila> }
              <app-fila nombre="Dejar un comentario" ayuda="Lo ve quien atienda a ese cliente la próxima vez"><hlm-switch [checked]="b().comenta" (checkedChange)="pon({ comenta: $event })" aria-label="Dejar un comentario" /></app-fila>
            </div>
          </app-apartado>

          <app-apartado titulo="Lo demás" texto="Casi nunca hace falta tocarlo.">
            @if (!abierto()) { <button hlmBtn variant="outline" (click)="abierto.set(true)"><ng-icon name="lucideChevronDown" />Nombre, canales, prioridad y avisos</button> }
            @else {
              <div class="grid gap-5">
                <div hlmField><label hlmFieldLabel for="k-nom">Nombre</label><input hlmInput id="k-nom" [appTexto]="b().nombre" (appTextoChange)="pon({ nombre: $event })" /></div>
                <div hlmField><span hlmFieldLabel>Canales</span><hlm-toggle-group type="multiple" variant="outline" [value]="$any(b().canales)" (valueChange)="pon({ canales: $any($event) ?? [] })" class="flex-wrap">@for (k of canales; track k) { <button hlmToggleGroupItem [value]="k">{{ nombreDe(k) }}</button> }</hlm-toggle-group></div>
                <div class="grid gap-5 sm:grid-cols-2">
                  <div hlmField><label hlmFieldLabel for="k-pri">Prioridad</label><app-select id="k-pri" [opciones]="prioridades" [valor]="b().prioridad" (valorChange)="pon({ prioridad: $any($event) })" /><p hlmFieldDescription>Si alguien atiende varios grupos, qué le llega antes</p></div>
                  <div hlmField><label hlmFieldLabel for="k-sal">Número que ve el cliente</label><app-select id="k-sal" [opciones]="numeros" [valor]="b().saliente" (valorChange)="pon({ saliente: $any($event) })" /><p hlmFieldDescription>Cuando le llamamos nosotros</p></div>
                </div>
                <div class="divide-y border-t"><app-fila nombre="Decir en qué puesto va" ayuda="«Es usted el tercero de la cola»"><hlm-switch [checked]="b().dicePuesto" (checkedChange)="pon({ dicePuesto: $event })" aria-label="Decir en qué puesto va" /></app-fila><app-fila nombre="Decir cuánto falta" ayuda="«Le atenderemos en unos dos minutos»"><hlm-switch [checked]="b().diceEspera" (checkedChange)="pon({ diceEspera: $event })" aria-label="Decir cuánto falta" /></app-fila></div>
              </div>
            }
          </app-apartado>
        </div>
      </div>
      <app-guardar [cambiado]="cambiado()" [valido]="b().nombre.trim().length > 2 && b().canales.length > 0" (guarda)="guarda()" (descarta)="b.set(original())" />
    } @else {
      <app-vacio class="m-auto" icono="lucideLayers" titulo="Este grupo ya no existe" texto="Puede que alguien la haya eliminado."><a hlmBtn variant="outline" routerLink="/equipo/grupos">Ver los grupos</a></app-vacio>
    }
    <ng-template #mas>
      <hlm-dropdown-menu class="w-52">
        <button hlmDropdownMenuItem (triggered)="duplica()"><ng-icon name="lucideCopy" />Duplicar</button>
        <hlm-dropdown-menu-separator />
        <button hlmDropdownMenuItem variant="destructive" (triggered)="elimina()"><ng-icon name="lucideTrash2" />Eliminar</button>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class ColaPagina {
  readonly id = input.required<string>();
  private readonly mundo = inject(Mundo);
  private readonly grupos = inject(GroupsStore);
  private readonly repoHorarios = inject(HorariosStore);
  private readonly repoTipificaciones = inject(TipificacionesStore);
  private readonly recorridos = inject(RecorridosStore);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  private readonly router = inject(Router);

  protected readonly cuantos = cuantos;
  protected readonly estrategias = ESTRATEGIAS;
  protected readonly canales = ORDEN_DE_CANALES;
  protected nombreDe = (k: Canal) => CANALES[k].nombre;
  protected readonly objetivos = OBJETIVOS;
  protected readonly maximos = MAXIMOS;
  protected readonly tonos = [10, 15, 20, 25, 30].map((s) => ({ valor: s, texto: `${s} s` }));
  protected readonly descansos = [0, 5, 10, 20, 30, 60, 120].map((s) => ({ valor: s, texto: s === 0 ? 'Ninguno' : s < 60 ? `${s} s` : `${s / 60} min` }));
  protected readonly niveles = [1, 2, 3, 4, 5].map((n) => ({ valor: n, texto: `Nivel ${n}` }));
  protected readonly prioridades = [...GROUP_PRIORITIES].reverse().map((p) => ({ valor: p, texto: PRIORIDADES[p] }));
  protected readonly numeros = OUTBOUND_NUMBERS.map((n) => ({ valor: n, texto: n.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') }));
  protected readonly abierto = signal(false);
  protected readonly enteros = signal(false);

  protected readonly cola = computed(() => this.mundo.cola(Number(this.id())));
  protected readonly original = computed<Borrador>(() => {
    const g = this.cola();
    const r = g ? resolveGroup(g) : null;
    return {
      nombre: r?.name ?? '', canales: r?.channels ?? [], prioridad: r?.priority ?? 'Media', reparto: r?.strategy ?? 'Más tiempo inactivo',
      objetivo: r?.phoneQueue.serviceLevelSec ?? 20, maximo: r?.phoneQueue.maxQueueWaitSec ?? 300, suena: r?.phoneQueue.transferSec ?? 20,
      personas: g ? this.mundo.personasDe(g.id) : [], niveles: g ? this.mundo.nivelesDe(g.id) : {}, horario: r?.schedules?.[0] ?? null,
      descanso: r?.advanced.wrapUpSec ?? 5, clasifica: r?.wrapUp.classify ?? false, tipificacion: r?.wrapUp.typificationId ?? this.repoTipificaciones.items()[0]?.id ?? null, comenta: r?.wrapUp.comments ?? false,
      dicePuesto: r?.announcements.announcePosition ?? false, diceEspera: r?.announcements.announceAvgWait ?? false, saliente: r?.phone || OUTBOUND_NUMBERS[0],
    };
  });
  protected readonly b = signal<Borrador>({ nombre: '', canales: [], prioridad: 'Media', reparto: '', objetivo: 20, maximo: 300, suena: 20, personas: [], niveles: {}, horario: null, descanso: 5, clasifica: false, tipificacion: null, comenta: false, dicePuesto: false, diceEspera: false, saliente: '' });
  readonly cambiado = computed(() => !!this.cola() && JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.b.set(this.original()));
    });
  }
  protected pon(x: Partial<Borrador>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }
  protected sin = (id: number) => this.b().personas.filter((x) => x !== id);
  protected conNivel = (id: number, n: number) => ({ ...this.b().niveles, [id]: n });

  private readonly presencias = computed(() => new Map(this.mundo.equipo().map((e) => [e.persona.id, e.presencia])));
  private readonly gente = computed(() =>
    this.b().personas.flatMap((id) => {
      const a = this.mundo.persona(id);
      const presencia: Presencia = this.presencias().get(id) ?? 'desconectado';
      return a ? [{ id, name: a.name, presencia, estado: PRESENCIAS[presencia].nombre }] : [];
    }),
  );
  protected readonly visibles = computed(() => (this.enteros() ? this.gente() : this.gente().slice(0, 8)));
  protected readonly enTurno = computed(() => this.gente().filter((p) => p.presencia !== 'desconectado').length);
  protected readonly todos = computed(() => this.mundo.personas().filter((p) => p.status === 'active').map((p) => ({ valor: p.id, texto: p.name })));
  protected readonly horarios = computed(() => this.repoHorarios.items().map((h) => ({ valor: h.id, texto: h.name })));
  protected readonly horario = computed(() => this.repoHorarios.items().find((h) => h.id === this.b().horario));
  protected readonly resumen = computed(() => {
    const h = this.horario();
    return h ? sinCeros(resumenDeLaSemana(h.week, SEMANA, 'Cerrado', 'Siempre abierto')) : 'Sin horario, atiende siempre';
  });
  protected readonly tipificaciones = computed(() => this.repoTipificaciones.items().map((t) => ({ valor: t.id, texto: t.name })));

  protected guarda(): void {
    const g = this.cola();
    if (!g) return;
    const b = this.b();
    const antes = { g, personas: this.mundo.personasDe(g.id), niveles: this.mundo.nivelesDe(g.id) };
    const r = resolveGroup(g);
    this.grupos.updateGroup(g.id, {
      name: b.nombre.trim(), channels: b.canales, priority: b.prioridad, strategy: b.reparto, schedules: b.horario == null ? [] : [b.horario], phone: b.saliente,
      phoneQueue: { ...r.phoneQueue, serviceLevelSec: b.objetivo, maxQueueWaitSec: b.maximo, transferSec: b.suena },
      advanced: { ...r.advanced, serviceLevelSec: b.objetivo, maxQueueWaitSec: b.maximo, transferSec: b.suena, wrapUpSec: b.descanso },
      wrapUp: { ...r.wrapUp, classify: b.clasifica, typificationId: b.clasifica ? b.tipificacion : r.wrapUp.typificationId, comments: b.comenta },
      announcements: { ...r.announcements, announcePosition: b.dicePuesto, announceAvgWait: b.diceEspera },
    });
    this.mundo.ponerPersonas(g.id, b.personas, b.niveles);
    this.b.set(this.original());
    this.historial.registra('Grupos', `Cambió el grupo ${b.nombre.trim()}`, () => {
      this.grupos.updateGroup(g.id, antes.g);
      this.mundo.ponerPersonas(g.id, antes.personas, antes.niveles);
      this.b.set(this.original());
    });
  }
  protected duplica(): void {
    const g = this.cola();
    if (!g) return;
    const { id: _id, code: _code, ...datos } = g;
    const n = this.grupos.addGroup({ ...datos, name: `${g.name} (copia)` });
    this.mundo.ponerPersonas(n.id, this.mundo.personasDe(g.id));
    this.historial.registra('Grupos', `Duplicó ${g.name}`, () => this.grupos.deleteGroup(n.id));
    void this.router.navigate(['/equipo/grupos', n.id]);
  }
  protected async elimina(): Promise<void> {
    const g = this.cola();
    if (!g) return;
    const usan = this.recorridos.items().filter((r) => colasDelRecorrido(r.raiz).includes(g.id));
    const personas = this.mundo.personasDe(g.id);
    const si = await this.confirmar.pide({
      titulo: `Eliminar ${g.name}`,
      texto: usan.length ? `${lista(usan.map((r) => r.nombre))} ${usan.length === 1 ? 'lleva' : 'llevan'} clientes a este grupo. Si lo eliminas, esas llamadas se quedan sin destino hasta que lo cambies.` : 'Ningún recorrido llega a este grupo. Sus conversaciones se conservan.',
      accion: 'Eliminar', destructiva: true,
    });
    if (!si) return;
    this.b.set(this.original());
    await this.router.navigateByUrl('/equipo/grupos');
    this.mundo.ponerPersonas(g.id, []);
    this.grupos.deleteGroup(g.id);
    this.historial.registra('Grupos', `Eliminó el grupo ${g.name}`, () => {
      const { id: _id, code: _code, ...datos } = g;
      const n = this.grupos.addGroup(datos);
      if (n.id !== g.id) this.grupos.updateGroup(n.id, { id: g.id, code: g.code });
      this.mundo.ponerPersonas(g.id, personas);
    });
  }
}
