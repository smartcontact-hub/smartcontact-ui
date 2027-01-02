import { Component, computed, inject, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { IntencionesStore } from '@features/admin/repositories/state/intenciones.store';

import { Selector, Texto } from '@app/comun/piezas';
import { cuantos, num, pct, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

/** Palabras que no dicen de qué va una frase. */
const VACIAS = new Set('a al algo ahora aqui asi buenas buenos como con cual cuando de del desde dia dias dos el ella en es esa ese eso esta este esto estoy ha han hasta hay hola la las le lo los mas me mi mis muy nada ni no nos o para pero por porque pues que quiero quien se sea ser si sin sobre solo son su sus tal tambien tengo todavia todo tres tu un una uno unos usted va vez y ya yo queria'.split(' '));
/** La raíz aproximada: «facturas» y «factura» cuentan igual. */
const raices = (t: string): readonly string[] => plano(t).split(/[^a-z0-9ñ]+/).filter((p) => p.length > 2 && !VACIAS.has(p)).map((p) => p.slice(0, 6));

/** Arriba de las intenciones: se escribe como un cliente y se ve qué se entiende. Debajo, lo que esta semana no se entendió. */
@Component({
  selector: 'app-prueba-intenciones',
  imports: [NgIcon, HlmButton, HlmInputGroupImports, Selector, Texto],
  host: { class: 'block' },
  template: `
    <div class="bg-muted/50 rounded-2xl p-5">
      <label for="pi-frase" class="text-sm font-medium">Escribe algo como lo diría un cliente</label>
      <hlm-input-group class="bg-background mt-2 h-11"><hlm-input-group-addon><ng-icon name="lucideMic" /></hlm-input-group-addon><input hlmInputGroupInput id="pi-frase" [(appTexto)]="frase" placeholder="Me han cobrado dos veces la factura" autocomplete="off" /></hlm-input-group>
      <div class="mt-3 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-live="polite">
        @if (!frase().trim()) {
          <span class="text-muted-foreground">O prueba con</span>@for (e of ejemplos; track e) { <button hlmBtn variant="outline" size="sm" (click)="frase.set(e)">{{ e }}</button> }
        } @else if (candidatas().length) {
          @for (c of candidatas(); track c.id) { <span class="flex items-center gap-2" [class]="$first ? 'font-medium' : 'text-muted-foreground'"><span class="bg-foreground/10 h-1.5 w-16 overflow-hidden rounded-full" aria-hidden="true"><span class="block h-full rounded-full" [class]="$first ? 'bg-primary' : 'bg-muted-foreground/50'" [style.width.%]="c.parte"></span></span>{{ c.name }} <span class="font-normal tabular-nums">{{ pct(c.parte) }}</span></span> }
        } @else { <ng-icon name="lucideTriangleAlert" class="text-warning-ink text-base" /><span>No lo entiende.</span><span class="flex items-center gap-2">Es <app-select class="w-52" etiqueta="Intención" placeholder="Elige una intención" [opciones]="opciones()" [valor]="null" (valorChange)="ensena(frase(), $event)" /></span> }
      </div>
    </div>

    @if (sinEntender().length) {
      <section class="mt-8" aria-labelledby="t-sin">
        <div class="flex flex-wrap items-baseline justify-between gap-2"><h2 id="t-sin" class="text-base font-medium">Esta semana no se entendió</h2><span class="text-muted-foreground text-sm">{{ num(perdidas()) }} de {{ num(oidas()) }} llamadas, {{ pct((perdidas() / oidas()) * 100) }}</span></div>
        <ul class="mt-3 divide-y border-y">
          @for (x of sinEntender().slice(0, tope()); track x.frase) {
            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 sm:flex-nowrap"><p class="min-w-0 flex-1 basis-full text-sm sm:basis-auto">«{{ x.frase }}»</p><span class="text-muted-foreground shrink-0 text-sm tabular-nums">{{ x.veces > 1 ? cuantos(x.veces - 1, 'parecida', 'parecidas') + ' más' : '' }}</span><app-select class="w-48 shrink-0 max-sm:ms-auto" [etiqueta]="'Qué intención es: ' + x.frase" placeholder="Elegir intención" [opciones]="opciones()" [valor]="null" (valorChange)="ensena(x.frase, $event)" /></li>
          }
        </ul>
        @if (sinEntender().length > tope()) { <button hlmBtn variant="ghost" size="sm" class="mt-2" (click)="tope.set(99)">Ver {{ sinEntender().length - tope() }} más</button> }
      </section>
    }
    <h2 class="mt-8 -mb-3 text-base font-medium">Todas</h2>
  `,
})
export class PruebaDeIntenciones {
  private readonly store = inject(IntencionesStore);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  protected readonly pct = pct;
  protected readonly num = num;
  protected readonly cuantos = cuantos;
  protected readonly frase = signal('');
  protected readonly tope = signal(5);
  protected readonly ejemplos = ['No me funciona internet', 'Quiero cambiar de dirección', '¿Dónde está mi pedido?'];
  protected readonly opciones = computed(() => [{ valor: 0, texto: 'Intención nueva' }, ...this.store.items().map((x) => ({ valor: x.id, texto: x.name }))]);
  private readonly sabidas = computed(() => this.store.items().map((x) => ({ id: x.id, name: x.name, ejemplos: x.examples.split(',').map((e) => new Set(raices(e))).filter((s) => s.size) })));

  /** Cuánto se parece a los ejemplos de cada intención: la parte de las palabras de un ejemplo que están en la frase. */
  private puntua(frase: string): readonly { id: number; name: string; parte: number }[] {
    const dichas = new Set(raices(frase));
    if (!dichas.size) return [];
    return this.sabidas()
      .map((x) => ({ id: x.id, name: x.name, parte: Math.min(97, Math.max(0, ...x.ejemplos.map((e) => { const n = [...e].filter((p) => dichas.has(p)).length; return ((n / e.size) * 0.75 + (n / dichas.size) * 0.25) * 100; }))) }))
      .filter((x) => x.parte >= 35)
      .sort((a, b) => b.parte - a.parte);
  }
  protected readonly candidatas = computed(() => this.puntua(this.frase()).slice(0, 3));

  /** La primera frase del cliente en cada llamada atendida de la semana, tal como salió en la transcripción. */
  private readonly primeras = computed(() => {
    const m = new Map<string, number>();
    for (const c of this.mundo.conversaciones()) {
      if (c.canal !== 'phone' || c.saliente || c.perdida) continue;
      const f = c.motivo.dialogo.find(([v]) => v === 'c')?.[1];
      if (f) m.set(f, (m.get(f) ?? 0) + 1);
    }
    return m;
  });
  protected readonly oidas = computed(() => [...this.primeras().values()].reduce((a, x) => a + x, 0));
  protected readonly sinEntender = computed(() => [...this.primeras()].filter(([f]) => !this.puntua(f).length).map(([frase, veces]) => ({ frase, veces })).sort((a, b) => b.veces - a.veces));
  protected readonly perdidas = computed(() => this.sinEntender().reduce((a, x) => a + x.veces, 0));

  protected ensena(frase: string, cual: number | null): void {
    if (cual === null) return;
    const limpia = frase.replaceAll(',', '').replace(/[.]$/, '').trim();
    if (cual === 0) {
      const name = this.mundo.conversaciones().find((c) => c.motivo.dialogo.some(([, t]) => t === frase))?.motivo.nombre ?? limpia.split(' ').slice(0, 4).join(' ');
      const n = this.store.addItem({ name, examples: limpia, category: 'General', description: '' });
      this.historial.registra('Repositorios', `Creó la intención ${name}`, () => this.store.deleteItem(n.id), `«${limpia}»`);
      return;
    }
    const antes = this.store.items().find((x) => x.id === cual);
    if (!antes) return;
    this.store.updateItem(cual, { examples: `${antes.examples}, ${limpia}` });
    this.historial.registra('Repositorios', `Cambió la intención ${antes.name}`, () => this.store.updateItem(cual, { examples: antes.examples }), `Ahora también entiende «${limpia}»`);
  }
}
