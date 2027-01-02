import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import type { Template, TemplateType } from '@features/admin/templates/data/templates-data';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';
import { VariablesStore } from '@features/admin/repositories/state/variables.store';

import { Barra } from '@app/comun/barra';
import { Mas } from '@app/comun/mas';
import { Nombre } from '@app/comun/nombre';
import { Cara, Texto, Vacio } from '@app/comun/piezas';
import { CANALES } from '@app/core/canales';
import { Correos } from '@app/core/correo';
import { diaCorto, diaLargo, hora, lista } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { TiposDeRepositorio } from './tipos';

interface Trozo {
  readonly t: string;
  readonly clase: string;
}
const MARCAS: Readonly<Record<string, string>> = { '*': 'font-semibold', _: 'italic', '~': 'line-through' };
const ESTILOS = [{ marca: '*', nombre: 'Negrita', letra: 'N', clase: 'font-semibold' }, { marca: '_', nombre: 'Cursiva', letra: 'K', clase: 'italic' }, { marca: '~', nombre: 'Tachado', letra: 'S', clase: 'line-through' }] as const;

/** Una plantilla: se escribe a la izquierda y a la derecha se ve como le llega a un cliente de verdad. */
@Component({
  selector: 'app-plantilla',
  imports: [RouterLink, NgIcon, HlmButton, HlmToggleGroupImports, HlmTextareaImports, Barra, Mas, Nombre, Cara, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (guardada()) {
      <app-barra [cambiado]="cambiado()" [valido]="valida()" falta="Le falta el título o el contenido" (guarda)="guarda()" (descarta)="b.set(original())"><app-mas (elimina)="elimina()" /></app-barra>
      <div class="pagina">
        <app-nombre [nombre]="b().title" (nombreChange)="pon({ title: $event })"><span estado>{{ usos() }}</span></app-nombre>
        <div class="mt-8 grid items-start gap-x-12 gap-y-8 @2xl:grid-cols-[minmax(0,1fr)_18rem] @4xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div class="grid gap-4">
            <div class="-mb-2 text-sm font-medium">Para qué canal es</div>
            <hlm-toggle-group type="single" class="desliza" [value]="b().type" (valueChange)="$event && pon({ type: $any($event) })" aria-label="Canal">
              @for (c of canales; track c) { <button hlmToggleGroupItem [value]="c"><ng-icon [name]="info[c].icono" [class]="info[c].texto" />{{ info[c].nombre }}</button> }
            </hlm-toggle-group>
            <div class="focus-within:border-ring focus-within:ring-ring/50 rounded-xl border transition-[border-color,box-shadow] duration-150 focus-within:ring-3">
              <div class="flex flex-wrap items-center gap-1 border-b p-1.5">
                @for (e of estilos; track e.marca) { <button hlmBtn variant="ghost" size="icon-sm" (click)="envuelve(m, e.marca)" [attr.aria-label]="e.nombre" [title]="e.nombre"><span [class]="e.clase">{{ e.letra }}</span></button> }
                <span class="bg-border mx-1 h-5 w-px" aria-hidden="true"></span>
                @for (v of variables(); track v.id) { <button hlmBtn variant="secondary" size="xs" class="font-normal" [title]="'Poner ' + v.name.toLowerCase()" (click)="inserta(m, v.key)">{{ v.key }}</button> }
                @if (repoVariables.items().length > variables().length) { <button hlmBtn variant="link" size="sm" (click)="todas.set(true)">Más variables</button> }
              </div>
              <textarea #m hlmTextarea class="min-h-56 rounded-t-none border-0 p-4 shadow-none focus-visible:ring-0 dark:bg-transparent" [appTexto]="b().body" (appTextoChange)="pon({ body: $event })" aria-label="Contenido" placeholder="Hola, {cliente}…"></textarea>
            </div>
            @if (sueltas().length) { <p class="text-warning-ink flex items-start gap-2 text-sm"><ng-icon name="lucideTriangleAlert" class="mt-0.5 text-base" /><span>No hay ninguna variable {{ enLista(sueltas()) }}. El cliente lo leería tal cual. <a routerLink="/repositorios/variables" class="underline underline-offset-4">Ver las variables</a></span></p> }
          </div>

          <section aria-labelledby="t-vista" class="@2xl:sticky @2xl:top-4">
            <div class="flex items-center justify-between gap-3"><h2 id="t-vista" class="text-base font-medium">Así le llega a {{ cliente().nombre.split(' ')[0] }}</h2><button hlmBtn variant="ghost" size="sm" (click)="otro()"><ng-icon name="lucideRepeat" />Otro cliente</button></div>
            @if (b().type === 'email') {
              <div class="mt-3 overflow-hidden rounded-xl border shadow-sm">
                <div class="flex items-center gap-3 border-b p-4"><span class="marca marca-isotipo text-primary size-9 shrink-0" aria-hidden="true"></span><div class="min-w-0 text-sm"><div class="truncate font-medium">{{ b().title || 'Sin título' }}</div><div class="text-muted-foreground truncate">{{ buzon() }}</div></div></div>
                <div class="min-h-52 p-4 text-sm leading-relaxed whitespace-pre-line">@for (x of leida(); track $index) {<span [class]="x.clase">{{ x.t }}</span>}</div>
              </div>
            } @else {
              <div class="mt-3 flex min-h-80 flex-col overflow-hidden rounded-3xl border shadow-sm" [class]="b().type === 'whatsapp' ? 'bg-canal-whatsapp/8' : 'bg-muted/40'">
                <div class="bg-background flex items-center gap-3 border-b px-4 py-3"><app-cara [nombre]="b().type === 'whatsapp' ? 'Smart Contact' : agente" tamano="size-8 text-xs" /><div class="text-sm"><div class="font-medium">{{ b().type === 'whatsapp' ? 'Atención al cliente' : agente }}</div><div class="text-muted-foreground text-xs">{{ b().type === 'whatsapp' ? 'Cuenta de empresa' : 'Atención al cliente' }}</div></div></div>
                <div class="mt-auto p-4">
                  @if (b().body.trim()) { <div class="bg-background w-fit max-w-[88%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm leading-relaxed shadow-xs"><p class="whitespace-pre-line">@for (x of leida(); track $index) {<span [class]="x.clase">{{ x.t }}</span>}</p><div class="text-muted-foreground mt-1 text-right text-xs tabular-nums">{{ ahora() }}</div></div> }
                  @else { <p class="text-muted-foreground text-center text-sm">Aún no hay nada escrito</p> }
                </div>
              </div>
            }
          </section>
        </div>
      </div>
    } @else {
      <app-vacio class="m-auto" icono="lucideMessageSquareQuote" titulo="Esta plantilla ya no existe" texto="Puede que alguien la haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/plantillas">Ver las plantillas</a></app-vacio>
    }
  `,
})
export class PlantillaPagina {
  readonly id = input.required<string>();
  private readonly store = inject(TemplatesStore);
  protected readonly repoVariables = inject(VariablesStore);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly correos = inject(Correos);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly canales: readonly TemplateType[] = ['chat', 'whatsapp', 'email'];
  protected readonly info = CANALES;
  protected readonly estilos = ESTILOS;
  protected readonly enLista = lista;
  protected readonly agente = 'María García';
  protected readonly guardada = computed(() => this.store.templates().find((t) => t.id === Number(this.id())));
  protected readonly original = computed(() => ({ title: this.guardada()?.title ?? '', type: this.guardada()?.type ?? 'chat', body: this.guardada()?.body ?? '' }) as Pick<Template, 'title' | 'type' | 'body'>);
  protected readonly b = signal<Pick<Template, 'title' | 'type' | 'body'>>({ title: '', type: 'chat', body: '' });
  readonly cambiado = computed(() => !!this.guardada() && JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  readonly valida = computed(() => this.b().title.trim().length > 1 && !!this.b().body.trim());
  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.b.set(this.original()));
    });
  }
  protected pon(x: Partial<Template>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }
  protected readonly usos = computed(() => {
    const quien = this.correos.buzones.items().filter((b) => b.triggerIds.some((id) => this.correos.reglas.items().find((r) => r.id === id)?.templateId === Number(this.id()))).map((b) => b.name);
    return quien.length ? `Se contesta con ella en ${lista(quien)}` : `Cambiada el ${diaCorto(this.guardada()?.updatedAt ?? '2026-12-31')}`;
  });

  // ─── Escribir ───
  protected readonly todas = signal(false);
  /** Las que pegan con cualquier mensaje van primero; el resto, al pedirlas. */
  protected readonly variables = computed(() => (this.todas() ? this.repoVariables.items() : this.repoVariables.items().filter((v) => ['{cliente}', '{agente}', '{fecha}', '{hora}', '{ref}'].includes(v.key))));
  private cambia(campo: HTMLTextAreaElement, f: (t: string, a: number, z: number) => [string, number, number]): void {
    const [t, a, z] = f(this.b().body, campo.selectionStart, campo.selectionEnd);
    this.pon({ body: t });
    setTimeout(() => { campo.focus(); campo.setSelectionRange(a, z); });
  }
  protected inserta(campo: HTMLTextAreaElement, que: string): void {
    this.cambia(campo, (t, a, z) => {
      const suelta = `${/[\p{L}\d.,;:!?)}]$/u.test(t.slice(0, a)) ? ' ' : ''}${que}${/^[\p{L}\d({]/u.test(t.slice(z)) ? ' ' : ''}`;
      return [t.slice(0, a) + suelta + t.slice(z), a + suelta.length, a + suelta.length];
    });
  }
  protected envuelve(campo: HTMLTextAreaElement, marca: string): void {
    this.cambia(campo, (t, a, z) => [t.slice(0, a) + marca + t.slice(a, z) + marca + t.slice(z), a + 1, z + 1]);
  }
  protected readonly sueltas = computed(() => [...new Set(this.b().body.match(/\{[^}\s]*\}/g) ?? [])].filter((k) => !this.repoVariables.items().some((v) => v.key === k)));

  // ─── Leerlo como el cliente ───
  private readonly cual = signal(0);
  private readonly clientes = computed(() => [...new Map(this.mundo.conversaciones().slice(0, 60).map((c) => [c.cliente.id, c])).values()].slice(0, 12));
  private readonly caso = computed(() => this.clientes()[this.cual() % Math.max(1, this.clientes().length)]);
  protected readonly cliente = computed(() => this.caso()?.cliente ?? { nombre: 'Marta Mora' });
  protected otro(): void {
    this.cual.update((n) => n + 1);
  }
  protected readonly ahora = computed(() => hora(this.mundo.segundo()));
  protected readonly buzon = computed(() => this.correos.buzones.items()[0]?.name ?? 'hola@example.com');
  protected readonly leida = computed<readonly Trozo[]>(() => {
    const valores: Readonly<Record<string, string>> = { '{cliente}': this.cliente().nombre, '{agente}': this.agente, '{ref}': String(40218 + this.cual() * 37), '{fecha}': diaLargo(this.mundo.hoy()), '{hora}': this.ahora(), '{empresa}': 'Smart Contact', '{importe}': '45,50 €' };
    const texto = this.repoVariables.items().reduce((t, v) => t.replaceAll(v.key, valores[v.key] ?? (v.defaultValue || v.name.toLowerCase())), this.b().body);
    const salida: Trozo[] = [];
    for (const parte of texto.split(/(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~)/)) {
      const clase = parte.length > 2 && parte[0] === parte.at(-1) ? MARCAS[parte[0]] : undefined;
      if (parte) salida.push(clase ? { t: parte.slice(1, -1), clase } : { t: parte, clase: '' });
    }
    return salida;
  });

  // ─── Guardar ───
  guarda(): void {
    const antes = this.guardada();
    if (!antes || !this.valida()) return;
    this.store.updateTemplate(antes.id, { ...this.b(), title: this.b().title.trim() });
    this.b.set(this.original());
    this.historial.registra('Repositorios', `Cambió la plantilla ${this.b().title}`, () => { this.store.updateTemplate(antes.id, antes); this.b.set(this.original()); });
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('plantillas', Number(this.id()))) void this.router.navigate(['/repositorios/plantillas']);
  }
}
