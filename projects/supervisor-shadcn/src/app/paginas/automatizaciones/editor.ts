import { Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';

import { Fila } from '@app/comun/apartado';
import { Filtro } from '@app/comun/filtro';
import { Panel, PanelFijo } from '@app/comun/panel';
import { CanalEtiqueta, Selector, Texto } from '@app/comun/piezas';
import { CANALES, ORDEN_DE_CANALES } from '@app/core/canales';
import { diaRelativo, duracion, euros, hora, num } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { MOTIVOS } from '@app/core/motivos';
import { Mundo } from '@app/core/mundo';
import { type Campo, CAMPOS, type Condicion, coste, cumple, type Regla, ReglasStore } from '@app/core/reglas';
import { Gente } from '@app/core/gente';

export type Borrador = Omit<Regla, 'id'> & { readonly id: number | null };
export const REGLA_NUEVA: Borrador = { id: null, nombre: '', activa: true, alguna: false, condiciones: [], transcribir: true, analizar: true, avisar: '' };
export const condicionNueva = (campo: Campo = 'cola', valores: readonly (string | number)[] = []): Condicion => ({ id: Math.random().toString(36).slice(2, 8), campo, no: false, valores, segundos: 120 });

/** Una regla se escribe como una frase y enseña a qué conversaciones de la última semana habría tocado. */
@Component({
  selector: 'app-editor-regla',
  imports: [NgIcon, HlmButton, HlmFieldImports, HlmInputImports, HlmDrawerImports, HlmSwitchImports, Fila, Filtro, CanalEtiqueta, Selector, Texto, PanelFijo],
  template: `
    <hlm-drawer [direction]="panel.lado()" [state]="abierto() ? 'open' : 'closed'" (stateChanged)="abierto.set($event === 'open')">
      <hlm-drawer-content *hlmDrawerPortal="let ctx" [class]="panel.clase + 'data-[vaul-drawer-direction=right]:sm:max-w-xl'"><div appPanelFijo>
        <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground absolute top-3 right-3 z-10" aria-label="Cerrar" (click)="abierto.set(false)"><ng-icon name="lucideX" /></button>
        <hlm-drawer-header class="text-left! border-b"><h2 hlmDrawerTitle>{{ b().id === null ? 'Regla nueva' : 'Cambiar la regla' }}</h2><p hlmDrawerDescription class="sr-only">Elige qué conversaciones y qué hacer con ellas</p></hlm-drawer-header>
        <div class="relative flex-1 overflow-y-auto p-4">
          <div hlmField><label hlmFieldLabel for="r-nom">Nombre</label><input hlmInput id="r-nom" [appTexto]="b().nombre" (appTextoChange)="pon({ nombre: $event })" [placeholder]="sugerido()" autocomplete="off" /></div>

          <div class="mt-8 flex min-h-8 items-center justify-between gap-3">
            <h3 class="font-medium">Cuándo</h3>
            @if (b().condiciones.length > 1) { <app-select clase="h-8" class="w-44" etiqueta="Cómo se combinan" [opciones]="combina" [valor]="b().alguna" (valorChange)="pon({ alguna: $event === true })" /> }
          </div>
          <ul class="mt-2 grid gap-2">
            @for (c of b().condiciones; track c.id) {
              <li class="bg-muted/60 flex flex-wrap items-center gap-2 rounded-lg p-2">
                <app-select clase="h-8 bg-background" class="w-36 max-sm:basis-[calc(100%-3rem)]" etiqueta="Qué se mira" [opciones]="campos" [valor]="c.campo" (valorChange)="ponCondicion(c.id, { campo: $any($event), valores: [], no: false })" />
                <app-select clase="h-8 bg-background" class="w-28 max-sm:order-2" etiqueta="Comparación" [opciones]="tiempo(c.campo) ? comparaTiempo : compara" [valor]="c.no" (valorChange)="ponCondicion(c.id, { no: $event === true })" />
                @if (tiempo(c.campo)) { <app-select clase="h-8 bg-background" class="w-28 max-sm:order-2" etiqueta="Cuánto" [opciones]="tiempos" [valor]="c.segundos" (valorChange)="ponCondicion(c.id, { segundos: $any($event) })" /> }
                @else { <app-filtro class="bg-background rounded-md max-sm:order-2" nombre="Elegir" [opciones]="opciones(c.campo)" [valores]="c.valores" (valoresChange)="ponCondicion(c.id, { valores: $event })" /> }
                <button hlmBtn variant="ghost" size="icon-sm" class="ms-auto" (click)="quita(c.id)" aria-label="Quitar esta condición"><ng-icon name="lucideX" /></button>
              </li>
            } @empty { <li class="text-muted-foreground text-sm">Con todas las conversaciones.</li> }
          </ul>
          @if (iguales(); as i) { <p class="text-muted-foreground mt-2 text-sm">{{ i }}</p> }
          <button hlmBtn variant="outline" size="sm" class="mt-2" (click)="anade()"><ng-icon name="lucidePlus" />Añadir condición</button>

          <h3 class="mt-8 font-medium">Entonces</h3>
          <div class="mt-1 divide-y">
            <app-fila nombre="Transcribir la llamada"><hlm-switch [checked]="b().transcribir" (checkedChange)="pon({ transcribir: $event })" aria-label="Transcribir la llamada" /></app-fila>
            <app-fila nombre="Resumir y clasificar"><hlm-switch [checked]="b().analizar" (checkedChange)="pon({ analizar: $event })" aria-label="Resumir y clasificar" /></app-fila>
            <app-fila nombre="Avisar a alguien" ayuda="Le llega con el resumen"><app-select class="w-44" etiqueta="Avisar a" [opciones]="aQuien()" [valor]="b().avisar || 'nadie'" (valorChange)="pon({ avisar: $event === 'nadie' ? '' : $any($event) })" /></app-fila>
          </div>
        </div>

        <div class="bg-muted/60 border-t p-4">
          <p class="text-sm"><span class="font-medium tabular-nums">{{ num(toca().length) }} de {{ num(total()) }}</span> conversaciones de la última semana, unos {{ dinero(precio()) }}</p>
          <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15"><div class="bg-primary h-full rounded-full" [style.width.%]="(toca().length / (total() || 1)) * 100"></div></div>
          <ul class="text-muted-foreground mt-3 grid gap-1.5 text-sm">
            @for (x of ejemplos(); track x.id) { <li class="flex items-center gap-2"><app-canal [canal]="x.canal" [solo]="true" /><span class="text-foreground min-w-0 flex-1 truncate">{{ x.cliente.nombre }}, {{ x.motivo.nombre.toLowerCase() }}</span><span class="shrink-0 tabular-nums">{{ cuando(x.dia) }} {{ hora(x.segundo) }}</span></li> }
            @empty { <li>Ninguna cumple todo a la vez. Quita alguna condición.</li> }
          </ul>
        </div>
        <hlm-drawer-footer class="flex-row justify-end border-t">
          <button hlmBtn variant="outline" (click)="abierto.set(false)">Cancelar</button>
          <button hlmBtn [disabled]="!valida()" (click)="guarda()">{{ b().id === null ? 'Crear regla' : 'Guardar' }}</button>
        </hlm-drawer-footer>
      </div></hlm-drawer-content>
    </hlm-drawer>
  `,
})
export class EditorRegla {
  protected readonly panel = inject(Panel);
  readonly abierto = model(false);
  readonly regla = input.required<Borrador>();
  private readonly mundo = inject(Mundo);
  private readonly reglas = inject(ReglasStore);
  private readonly historial = inject(Historial);
  private readonly gente = inject(Gente);
  protected readonly num = num;
  protected readonly dinero = euros;
  protected readonly hora = hora;
  protected cuando = (dia: string) => diaRelativo(dia, this.mundo.hoy());
  protected readonly campos = (Object.keys(CAMPOS) as Campo[]).map((valor) => ({ valor, texto: CAMPOS[valor].nombre }));
  protected tiempo = (c: Campo) => !!CAMPOS[c].tiempo;
  protected readonly combina = [{ valor: false, texto: 'Se cumplen todas' }, { valor: true, texto: 'Basta con una' }];
  protected readonly compara = [{ valor: false, texto: 'es' }, { valor: true, texto: 'no es' }];
  protected readonly comparaTiempo = [{ valor: false, texto: 'pasa de' }, { valor: true, texto: 'no llega a' }];
  protected readonly tiempos = [30, 60, 120, 180, 300, 600, 900].map((s) => ({ valor: s, texto: duracion(s) }));
  protected readonly aQuien = computed(() => [{ valor: 'nadie', texto: 'A nadie' }, ...this.gente.todas().filter((p) => p.usuario && p.activa).map((p) => ({ valor: p.nombre, texto: p.nombre }))]);

  protected readonly b = signal<Borrador>(REGLA_NUEVA);
  constructor() {
    effect(() => {
      if (this.abierto()) untracked(() => this.b.set(this.regla()));
    });
  }
  protected pon(x: Partial<Borrador>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }
  protected ponCondicion(id: string, x: Partial<Condicion>): void {
    this.pon({ condiciones: this.b().condiciones.map((c) => (c.id === id ? { ...c, ...x } : c)) });
  }
  protected anade(): void {
    const usados = new Set(this.b().condiciones.map((c) => c.campo));
    this.pon({ condiciones: [...this.b().condiciones, condicionNueva((Object.keys(CAMPOS) as Campo[]).find((c) => !usados.has(c)) ?? 'cola')] });
  }
  protected quita(id: string): void {
    this.pon({ condiciones: this.b().condiciones.filter((c) => c.id !== id) });
  }
  protected opciones(campo: Campo): readonly { valor: string | number; texto: string }[] {
    switch (campo) {
      case 'cola': return this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name }));
      case 'canal': return ORDEN_DE_CANALES.map((c) => ({ valor: c, texto: CANALES[c].nombre }));
      case 'persona': return this.mundo.personas().map((p) => ({ valor: p.id, texto: p.name }));
      default: return MOTIVOS.map((m) => ({ valor: m.id, texto: m.nombre }));
    }
  }
  private readonly posibles = computed(() => this.mundo.conversaciones().filter((c) => !c.perdida));
  protected readonly total = computed(() => this.posibles().length);
  protected readonly toca = computed(() => this.posibles().filter((x) => cumple(this.b(), x)));
  protected readonly precio = computed(() => this.toca().reduce((a, x) => a + coste(this.b(), x), 0));
  protected readonly ejemplos = computed(() => this.toca().slice(0, 3));
  /** Si no se escribe un nombre, se queda con este. */
  protected readonly sugerido = computed(() => {
    const k = this.b().condiciones.find((c) => c.valores.length);
    return k ? k.valores.slice(0, 2).map((v) => this.reglas.valor(k.campo, v)).join(' y ') : 'Todas las conversaciones';
  });
  /** Otra regla que ya mira exactamente lo mismo: se avisa antes de tener dos. */
  protected readonly iguales = computed(() => {
    const clave = (r: Pick<Regla, 'condiciones'>) => r.condiciones.filter((c) => c.valores.length && !c.no).map((c) => `${c.campo}:${[...c.valores].sort().join()}`).sort().join('|');
    const mia = clave(this.b());
    const otra = mia ? this.reglas.items().find((r) => r.id !== this.b().id && clave(r) === mia) : null;
    return otra ? `«${otra.nombre}» ya mira lo mismo${otra.activa ? '' : ', pero está apagada'}.` : '';
  });
  protected readonly valida = computed(() => this.b().transcribir || this.b().analizar || !!this.b().avisar);

  protected guarda(): void {
    if (!this.abierto()) return;
    const { id, ...datos } = this.b();
    const regla = { ...datos, nombre: datos.nombre.trim() || this.sugerido() };
    if (id === null) {
      const r = this.reglas.anade(regla);
      this.historial.registra('Automatizaciones', `Creó la regla ${r.nombre}`, () => this.reglas.borra(r.id));
    } else {
      const antes = this.reglas.items().find((r) => r.id === id);
      this.reglas.cambia(id, regla);
      this.historial.registra('Automatizaciones', `Cambió la regla ${regla.nombre}`, antes ? () => this.reglas.cambia(id, antes) : undefined);
    }
    this.abierto.set(false);
  }
}
