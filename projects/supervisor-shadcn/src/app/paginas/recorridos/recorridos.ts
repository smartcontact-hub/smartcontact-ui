import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';

import { Cabecera, CanalEtiqueta, Selector, Texto } from '@app/comun/piezas';
import { type Canal, CANALES, ORDEN_DE_CANALES } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { cuantos, lista, num } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { colasDelRecorrido, fallos, type Nodo, nuevoNodo, type Recorrido, RecorridosStore } from '@app/core/recorridos';

import { trazar } from './trazado';

@Component({
  selector: 'app-recorridos',
  imports: [NgIcon, RouterLink, HlmButton, HlmCardImports, HlmDialogImports, HlmFieldImports, HlmInputImports, HlmSwitchImports, Cabecera, CanalEtiqueta, Selector, Texto],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="entra">
      <app-cabecera titulo="Recorridos" texto="Por dónde entra cada cliente y todo lo que le pasa hasta que habla con alguien.">
        <button hlmBtn (click)="creando.set(true)"><ng-icon name="lucidePlus" />Nuevo recorrido</button>
      </app-cabecera>
      <ul class="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (r of tarjetas(); track r.id) {
          <li hlmCard class="group/tarjeta relative gap-0 overflow-hidden py-0">
            <a [routerLink]="['/recorridos', r.id]" class="focus-visible:ring-ring/50 rounded-t-xl outline-none after:absolute after:inset-0 focus-visible:ring-3 focus-visible:ring-inset" [attr.aria-label]="'Abrir ' + r.nombre">
              <div class="bg-muted/40 border-b p-4" [class.opacity-40]="!r.activo">
                <svg [attr.viewBox]="'-6 -6 ' + (r.dibujo.ancho + 12) + ' ' + (r.dibujo.alto + 12)" class="h-36 w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                  @for (c of r.dibujo.cables; track c.clave) { <path [attr.d]="c.d" fill="none" stroke="var(--chart-1)" stroke-opacity=".38" [attr.stroke-width]="3 + c.grosor * 1.6" /> }
                  @for (p of r.dibujo.puestos; track p.clave) { <rect [attr.x]="p.x" [attr.y]="p.y" [attr.width]="p.ancho" [attr.height]="p.alto" rx="16" [attr.fill]="color(p.nodo)" /> }
                </svg>
              </div>
            </a>
            <div class="flex items-start justify-between gap-3 p-4">
              <div class="min-w-0">
                <h2 class="truncate font-medium">{{ r.nombre }}</h2>
                <p class="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-sm"><app-canal [canal]="r.canal" [solo]="true" />{{ r.entrada }}</p>
                <p class="text-muted-foreground mt-2 text-sm">{{ !r.activo ? 'Parado' : r.nuevo ? 'Aún no ha entrado nadie' : num(r.alDia) + ' al día' }}. Llega a {{ r.colas }}</p>
                @if (r.avisos) { <p class="text-warning-ink mt-2 flex items-center gap-1.5 text-sm"><ng-icon name="lucideTriangleAlert" />{{ cuantos(r.avisos, 'cosa que arreglar', 'cosas que arreglar') }}</p> }
              </div>
              <hlm-switch class="relative z-1" [checked]="r.activo" (checkedChange)="activa(r.id, $event)" [aria-label]="r.nombre + ', en marcha'" />
            </div>
          </li>
        }
      </ul>
    </div>

    <hlm-dialog [state]="creando() ? 'open' : 'closed'" (stateChanged)="creando.set($event === 'open')">
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-md">
        <hlm-dialog-header><h2 hlmDialogTitle>Nuevo recorrido</h2><p hlmDialogDescription>Empieza con un saludo, el horario y un grupo. Luego lo cambias.</p></hlm-dialog-header>
        <form class="grid gap-4" (submit)="$event.preventDefault(); crea()">
          <div hlmField><label hlmFieldLabel for="r-nombre">Nombre</label><input hlmInput id="r-nombre" [(appTexto)]="nombre" placeholder="Línea de empresas" autocomplete="off" /></div>
          <div class="grid grid-cols-2 gap-4">
            <div hlmField><label hlmFieldLabel for="r-canal">Canal</label><app-select id="r-canal" [opciones]="canales" [(valor)]="canal" /></div>
            <div hlmField><label hlmFieldLabel for="r-entrada">{{ canal() === 'phone' ? 'Número' : 'Dónde está' }}</label><input hlmInput id="r-entrada" [(appTexto)]="entrada" autocomplete="off" [attr.aria-invalid]="!!repetido() || null" aria-describedby="r-rep" /></div>
            <p id="r-rep" class="text-destructive col-span-2 -mt-2 text-sm empty:hidden" role="alert">{{ repetido() }}</p>
          </div>
          <div hlmField><label hlmFieldLabel for="r-cola">Quién atiende</label><app-select id="r-cola" [opciones]="colas()" [(valor)]="cola" /></div>
          <hlm-dialog-footer><button hlmBtn type="button" variant="outline" (click)="creando.set(false)">Cancelar</button><button hlmBtn type="submit" [disabled]="!nombre().trim() || !!repetido()">Crear y abrir</button></hlm-dialog-footer>
        </form>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class Recorridos {
  private readonly store = inject(RecorridosStore);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  private readonly router = inject(Router);
  protected readonly num = num;
  protected readonly cuantos = cuantos;
  protected readonly creando = signal(false);
  protected readonly nombre = signal('');
  protected readonly entrada = signal('');
  protected readonly canal = signal<Canal | null>('phone');
  protected readonly cola = signal<number | null>(1);
  protected readonly canales = ORDEN_DE_CANALES.filter((c) => c !== 'email').map((c) => ({ valor: c, texto: CANALES[c].nombre }));
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name })));

  /** Un número solo puede llevar a un sitio. */
  protected readonly repetido = computed(() => {
    const limpio = (t: string) => t.toLowerCase().replace(/[\s.-]/g, '');
    const e = limpio(this.entrada());
    const otro = e && this.store.items().find((r) => r.canal === this.canal() && limpio(r.entrada) === e);
    return otro ? `Ya lo usa «${otro.nombre}»` : '';
  });

  /** El color de cada paso en la miniatura: dónde acaba la gente se ve de lejos. */
  protected color = (n: Nodo | null) => (!n ? 'var(--destructive)' : n.tipo === 'cola' || n.tipo === 'desvio' ? 'var(--chart-1)' : n.tipo === 'horario' ? 'var(--warning)' : 'var(--chart-3)');

  protected readonly tarjetas = computed(() => {
    const llegadas = this.mundo.conversaciones().filter((c) => !c.saliente);
    return this.store.items().map((r) => ({
      ...r,
      dibujo: trazar(r.raiz),
      alDia: Math.round(llegadas.filter((c) => c.canal === r.canal && r.colas.includes(c.colaId)).length / 5),
      colas: lista(colasDelRecorrido(r.raiz).map((id) => this.mundo.nombreDeCola(id).split(',')[0])) || 'ningún grupo',
      avisos: fallos(r.raiz, this.mundo.nombreDeCola, (id) => this.mundo.personasDe(id).length).length,
    }));
  });

  protected async activa(id: number, activo: boolean): Promise<void> {
    const r = this.store.recorrido(id);
    if (!r) return;
    if (!activo && !(await this.confirmar.pide({ titulo: `Parar «${r.nombre}»`, texto: `Quien entre por ${r.entrada} no podrá hablar con nadie hasta que lo vuelvas a poner en marcha.`, accion: 'Parar', destructiva: true }))) {
      this.store.cambia(id, { activo: true });
      return;
    }
    this.store.cambia(id, { activo });
    this.historial.registra('Recorridos', `${activo ? 'Puso en marcha' : 'Paró'} «${r.nombre}»`, () => this.store.cambia(id, { activo: !activo }));
  }
  protected crea(): void {
    if (!this.nombre().trim() || this.repetido()) return;
    const une = (n: Nodo, i: number, nodo: Nodo): Nodo => ({ ...n, salidas: n.salidas.map((s, k) => (k === i ? { ...s, nodo } : s)) });
    const colaId = this.cola() ?? 1;
    const cerrado = une({ ...nuevoNodo('mensaje'), nombre: 'Estamos cerrados', texto: 'Ahora estamos cerrados. Le atenderemos en cuanto abramos.' }, 0, nuevoNodo('fin'));
    const horario = une(une(nuevoNodo('horario'), 0, { ...nuevoNodo('cola'), colaId, texto: 'Un momento, le paso.' }), 1, cerrado);
    const raiz = une({ ...nuevoNodo('mensaje'), nombre: 'Bienvenida', texto: 'Hola, gracias por llamar.' }, 0, horario);
    const nuevo: Omit<Recorrido, 'id'> = { nombre: this.nombre().trim(), entrada: this.entrada().trim() || 'Sin número todavía', canal: this.canal() ?? 'phone', activo: false, nuevo: true, colas: [colaId], raiz };
    const r = this.store.anade(nuevo);
    this.historial.registra('Recorridos', `Creó «${r.nombre}»`, () => this.store.borra(r.id));
    this.creando.set(false);
    void this.router.navigate(['/recorridos', r.id]);
  }
}
