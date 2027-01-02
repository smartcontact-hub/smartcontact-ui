import { Component, computed, inject, input, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { COUNTRY_PREFIXES } from '@features/config/data/country-prefixes';
import { toast } from '@spartan-ng/brain/sonner';

import { Apartado, Fila } from '@app/comun/apartado';
import { Barra } from '@app/comun/barra';
import { Filtro } from '@app/comun/filtro';
import { Filtros, type UnFiltro } from '@app/comun/filtros';
import { Cara, Selector, Texto, Vacio } from '@app/comun/piezas';
import { Renglon } from '@app/comun/renglon';
import { recordada } from '@app/core/almacen';
import { VerBienvenida } from '@app/core/bienvenida';
import { PRESENCIAS } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { diaRelativo, hora } from '@app/core/formato';
import { type Area, type Cambio, Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { COLORES, type Color, type Modo, Tema } from '@app/core/tema';
import { momentoDe } from '@features/simulador/reloj-simulado';

interface General { pausas: readonly string[]; cuarentena: number; verOtros: boolean; paises: readonly string[] }
interface Seguridad { dosPasos: boolean; largo: number; caduca: number; especiales: boolean; sesion: number }
interface Aviso { id: number; url: string; cuando: string; activo: boolean }
const CUANDO = [{ valor: 'termina', texto: 'Termina una conversación' }, { valor: 'perdida', texto: 'Se pierde una llamada' }, { valor: 'resumen', texto: 'Hay un resumen listo' }, { valor: 'persona', texto: 'Alguien cambia de estado' }];

@Component({
  selector: 'app-ajustes',
  imports: [NgIcon, HlmBadge, HlmButton, HlmInputImports, HlmItemImports, HlmSwitchImports, Apartado, Fila, Barra, Filtro, Filtros, Renglon, Cara, Selector, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra [texto]="seccion() === 'historial' ? 'Lo que ha cambiado cada uno. Casi todo se puede deshacer.' : 'Se guarda al momento. Si te equivocas, está en el Historial.'" />
    <div class="pagina">
      @switch (seccion()) {
        @case ('general') {
          <app-apartado titulo="Motivos de pausa" texto="Lo que se puede elegir al dejar de estar libre.">
            <div class="flex flex-wrap gap-2">
              @for (p of general().pausas; track p) { <span hlmBadge variant="secondary" class="h-8 gap-1 ps-3 pe-1 text-sm font-normal">{{ p }}<button class="hover:bg-foreground/10 focus-visible:ring-ring/50 grid size-6 place-items-center rounded-full outline-none focus-visible:ring-3" (click)="ponGeneral({ pausas: sinPausa(p) }, 'Quitó la pausa ' + p)" [attr.aria-label]="'Quitar ' + p"><ng-icon name="lucideX" class="text-sm" /></button></span> }
            </div>
            <form class="mt-3 flex max-w-xs gap-2" (submit)="$event.preventDefault(); anadePausa()"><input hlmInput [(appTexto)]="pausa" placeholder="Por ejemplo, Reunión" aria-label="Pausa nueva" autocomplete="off" /><button hlmBtn type="submit" variant="outline" [disabled]="!pausa().trim()">Añadir</button></form>
          </app-apartado>
          <app-apartado titulo="Si alguien no contesta" texto="Para que las llamadas no sigan sonando en una silla vacía.">
            <div class="-mt-3 divide-y">
              <app-fila nombre="Dejar de pasarle llamadas" ayuda="Vuelve a estar libre cuando toque su pantalla"><app-select class="w-48 @max-xl:w-44" etiqueta="Dejar de pasarle llamadas" [opciones]="cuarentenas" [valor]="general().cuarentena" (valorChange)="ponGeneral({ cuarentena: $any($event) }, 'Cambió cuándo se deja de pasar llamadas')" /></app-fila>
              <app-fila nombre="Ver cómo están los demás" ayuda="Cada persona ve si sus compañeros están libres antes de pasar una llamada"><hlm-switch [checked]="general().verOtros" (checkedChange)="ponGeneral({ verOtros: $event }, 'Cambió quién ve los estados')" aria-label="Ver cómo están los demás" /></app-fila>
            </div>
          </app-apartado>
          <app-apartado titulo="A qué países se puede llamar" texto="Empiezan todos cerrados. Es lo que más fraude evita.">
            <app-filtro nombre="Países" [opciones]="paises" [valores]="general().paises" (valoresChange)="ponPaises($any($event))" />
            <p class="text-muted-foreground mt-3 text-sm">{{ losPaises() }}</p>
          </app-apartado>
          <app-apartado titulo="Empezar de cero" texto="Solo en esta versión de ejemplo.">
            <div class="flex flex-wrap gap-2">
            <button hlmBtn variant="outline" (click)="bienvenida.otraVez()"><ng-icon name="lucideSparkles" />Ver la bienvenida</button>
            <button hlmBtn variant="outline" (click)="reinicia()"><ng-icon name="lucideRotateCcw" />Volver a los datos de partida</button>
            </div>
          </app-apartado>
        }
        @case ('seguridad') {
          <app-apartado titulo="Entrar">
            <div class="-mt-3 divide-y">
              <app-fila nombre="Pedir un código del móvil" ayuda="Además de la contraseña, a quien entra en el panel"><hlm-switch [checked]="seguridad().dosPasos" (checkedChange)="ponSeguridad({ dosPasos: $event }, ($event ? 'Pidió' : 'Dejó de pedir') + ' el código del móvil al entrar')" aria-label="Pedir un código del móvil" /></app-fila>
              <app-fila nombre="Cerrar la sesión sin uso"><app-select class="w-40" etiqueta="Cerrar la sesión sin uso" [opciones]="sesiones" [valor]="seguridad().sesion" (valorChange)="ponSeguridad({ sesion: $any($event) }, 'Cambió cuándo se cierra la sesión')" /></app-fila>
            </div>
          </app-apartado>
          <app-apartado titulo="Contraseñas" texto="Una larga vale más que una complicada que se cambia cada mes.">
            <div class="-mt-3 divide-y">
              <app-fila nombre="Largo mínimo"><app-select class="w-40" etiqueta="Largo mínimo" [opciones]="largos" [valor]="seguridad().largo" (valorChange)="ponSeguridad({ largo: $any($event) }, 'Cambió el largo mínimo de las contraseñas')" /></app-fila>
              <app-fila nombre="Caducan"><app-select class="w-40" etiqueta="Caducan" [opciones]="caducidades" [valor]="seguridad().caduca" (valorChange)="ponSeguridad({ caduca: $any($event) }, 'Cambió cada cuánto caducan las contraseñas')" /></app-fila>
              <app-fila nombre="Obligar a un símbolo" ayuda="Como ! o #"><hlm-switch [checked]="seguridad().especiales" (checkedChange)="ponSeguridad({ especiales: $event }, 'Cambió si hace falta un símbolo')" aria-label="Obligar a un símbolo" /></app-fila>
            </div>
          </app-apartado>
          <app-apartado titulo="Si crees que ha entrado alguien" texto="Cierra todas las sesiones y manda a cada persona un enlace para poner una contraseña nueva.">
            <button hlmBtn variant="destructive" (click)="regenera()"><ng-icon name="lucideShield" />Cambiar todas las contraseñas</button>
          </app-apartado>
        }
        @case ('apariencia') {
          <app-apartado titulo="Claro u oscuro" texto="Solo en este navegador.">
            <div class="grid max-w-lg grid-cols-3 gap-3" role="radiogroup" aria-label="Claro u oscuro">
              @for (m of modos; track m.id) {
                <button role="radio" [attr.aria-checked]="tema.modo() === m.id" class="focus-visible:ring-ring/50 group rounded-xl text-left outline-none focus-visible:ring-3" (click)="tema.modo.set(m.id)">
                  <span class="flex h-20 overflow-hidden rounded-xl border-2" [class]="tema.modo() === m.id ? 'border-primary' : 'border-border group-hover:border-foreground/20'">@for (k of m.como; track $index) { <span class="flex flex-1 flex-col gap-1.5 p-3" [class]="k ? 'bg-zinc-900' : 'bg-white'"><span class="h-1.5 w-8 rounded-full" [class]="k ? 'bg-zinc-600' : 'bg-zinc-300'"></span><span class="h-1.5 w-full rounded-full" [class]="k ? 'bg-zinc-800' : 'bg-zinc-100'"></span><span class="h-1.5 w-3/4 rounded-full" [class]="k ? 'bg-zinc-800' : 'bg-zinc-100'"></span></span> }</span>
                  <span class="mt-2 block text-sm" [class.font-medium]="tema.modo() === m.id">{{ m.nombre }}</span>
                </button>
              }
            </div>
          </app-apartado>
          <app-apartado titulo="Color" texto="Cambia el marco y los botones, no los canales ni los avisos. Frutiger Aero cambia también la letra y la luz.">
            <div class="grid max-w-2xl grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3" role="radiogroup" aria-label="Color">
              @for (c of colores; track c.id) {
                <button role="radio" [attr.aria-checked]="tema.color() === c.id" class="focus-visible:ring-ring/50 rounded-xl text-left outline-none focus-visible:ring-3" (click)="tema.color.set(c.id)">
                  <span class="flex h-16 items-end gap-1.5 rounded-xl border p-3" [class]="tema.color() === c.id ? 'ring-primary ring-2 ring-offset-2 ring-offset-background' : ''" [style.background]="c.marco"><span class="size-3 rounded-full" [style.background]="c.punto"></span></span>
                  <span class="mt-2 block text-sm" [class.font-medium]="tema.color() === c.id">{{ c.nombre }}</span>
                </button>
              }
            </div>
          </app-apartado>
        }
        @case ('integraciones') {
          <app-apartado titulo="Avisar a otro programa" texto="Cuando pasa algo, se manda a la dirección que digas. Sirve para el CRM o para una hoja de cálculo.">
            <hlm-item-group class="-mt-3 gap-0" role="list">
              @for (a of avisos(); track a.id) {
                <app-renglon [titulo]="nombreCuando(a.cuando)" [detalle]="a.url" [apagado]="!a.activo">
                  <hlm-switch delante [checked]="a.activo" (checkedChange)="cambiaAviso(a.id, { activo: $event })" [aria-label]="'Activar ' + a.url" />
                  <button acciones hlmBtn variant="ghost" size="sm" (click)="prueba(a)">Probar</button><button acciones hlmBtn variant="ghost" size="icon-sm" (click)="quitaAviso(a)" [attr.aria-label]="'Quitar ' + a.url"><ng-icon name="lucideX" /></button>
                </app-renglon>
              }
            </hlm-item-group>
            <form class="mt-4 flex flex-wrap gap-2" (submit)="$event.preventDefault(); anadeAviso()"><app-select class="w-60 @max-xl:w-full" etiqueta="Cuándo" [opciones]="cuando" [(valor)]="nuevoCuando" /><input hlmInput class="min-w-48 flex-1" type="url" [(appTexto)]="nuevaUrl" placeholder="https://" aria-label="Dirección" /><button hlmBtn type="submit" variant="outline" [disabled]="!nuevaUrl().startsWith('https://') || nuevaUrl().length < 12">Añadir</button></form>
          </app-apartado>
        }
        @case ('historial') {
          <div class="flex flex-wrap items-center gap-2"><app-filtros [filtros]="filtros()" (pon)="($event.clave === 'area' ? area : quien).set($event.valores)" /></div>
          @for (d of dias(); track d.nombre) {
            <h2 class="mt-7 mb-1 text-sm font-medium">{{ d.nombre }}</h2>
            <hlm-item-group class="gap-0" role="list">
              @for (c of d.cambios; track c.id) {
                <app-renglon [titulo]="c.texto" [detalle]="c.quien + ', ' + c.hora + ', en ' + c.area + (c.detalle ? '. ' + c.detalle : '')" [apagado]="c.deshecho">
                  <app-cara cara [nombre]="c.quien" />
                  @if (c.deshecho) { <span class="text-muted-foreground shrink-0">Deshecho</span> }
                  @if (!c.deshecho && historial.reversibles().has(c.id)) { <button acciones hlmBtn variant="outline" size="sm" (click)="historial.deshace(c.id)"><ng-icon name="lucideUndo2" />Deshacer</button> }
                </app-renglon>
              }
            </hlm-item-group>
          } @empty { <app-vacio icono="lucideHistory" titulo="Ningún cambio así" texto="Prueba con menos filtros." /> }
        }
        @default { <app-vacio icono="lucideSettings" titulo="Ese ajuste no existe" texto="Elige uno del menú." /> }
      }
    </div>
  `,
})
export class Ajustes {
  readonly seccion = input.required<string>();
  protected readonly historial = inject(Historial);
  protected readonly tema = inject(Tema);
  protected readonly bienvenida = inject(VerBienvenida);
  private readonly confirmar = inject(Confirmar);
  private readonly mundo = inject(Mundo);

  // ─── General ───
  protected readonly general = recordada<General>('general', { pausas: Object.values(PRESENCIAS).filter((p) => p.pausa && p.nombre !== 'No disponible').map((p) => p.nombre), cuarentena: 3, verOtros: true, paises: ['PT', 'FR'] });
  protected readonly pausa = signal('');
  protected readonly cuarentenas = [{ valor: 1, texto: 'A la primera' }, { valor: 2, texto: 'Tras dos seguidas' }, { valor: 3, texto: 'Tras tres seguidas' }, { valor: 5, texto: 'Tras cinco seguidas' }, { valor: 0, texto: 'Nunca' }];
  protected readonly paises = COUNTRY_PREFIXES.map((p) => ({ valor: p.code as string | number, texto: p.name }));
  protected readonly losPaises = computed(() => {
    const xs = this.general().paises;
    return xs.length ? `España y ${xs.length === 1 ? 'otro país' : `otros ${xs.length} países`}` : 'Solo España';
  });
  protected ponGeneral(x: Partial<General>, texto: string): void {
    const antes = this.general();
    this.general.set({ ...antes, ...x });
    this.historial.registra('Ajustes', texto, () => this.general.set(antes));
  }
  protected ponPaises(paises: readonly string[]): void {
    const mas = paises.length > this.general().paises.length;
    const cual = mas ? paises.find((p) => !this.general().paises.includes(p)) : this.general().paises.find((p) => !paises.includes(p));
    this.ponGeneral({ paises }, `${mas ? 'Abrió' : 'Cerró'} las llamadas a ${this.paises.find((p) => p.valor === cual)?.texto ?? 'otros países'}`);
  }
  protected sinPausa = (p: string) => this.general().pausas.filter((x) => x !== p);
  protected anadePausa(): void {
    const p = this.pausa().trim();
    if (!p || this.general().pausas.some((x) => x.toLowerCase() === p.toLowerCase())) return;
    this.ponGeneral({ pausas: [...this.general().pausas, p] }, `Añadió la pausa ${p}`);
    this.pausa.set('');
  }
  protected async reinicia(): Promise<void> {
    if (!(await this.confirmar.pide({ titulo: 'Volver a los datos de partida', texto: 'Se borra todo lo que hayas cambiado en este navegador.', accion: 'Empezar de cero', destructiva: true }))) return;
    try {
      const quedan = ['shadcn-modo', 'shadcn-color'];
      for (const k of Object.keys(localStorage)) if (!quedan.includes(k)) localStorage.removeItem(k);
      sessionStorage.clear();
    } catch {
      // sin almacenamiento no hay nada que borrar
    }
    location.href = '/';
  }

  // ─── Seguridad ───
  protected readonly seguridad = recordada<Seguridad>('seguridad', { dosPasos: true, largo: 12, caduca: 0, especiales: false, sesion: 60 });
  protected readonly largos = [8, 10, 12, 16].map((n) => ({ valor: n, texto: `${n} caracteres` }));
  protected readonly caducidades = [{ valor: 0, texto: 'Nunca' }, ...[30, 60, 90].map((n) => ({ valor: n, texto: `Cada ${n} días` }))];
  protected readonly sesiones = [{ valor: 15, texto: 'A los 15 min' }, { valor: 60, texto: 'A la hora' }, { valor: 480, texto: 'A las 8 horas' }];
  protected ponSeguridad(x: Partial<Seguridad>, texto: string): void {
    const antes = this.seguridad();
    this.seguridad.set({ ...antes, ...x });
    this.historial.registra('Ajustes', texto, () => this.seguridad.set(antes));
  }
  protected async regenera(): Promise<void> {
    const n = this.mundo.personas().filter((p) => p.status === 'active').length;
    if (!(await this.confirmar.pide({ titulo: `Cambiar la contraseña de ${n} personas`, texto: 'Se cierran sus sesiones ahora mismo, también las de quien está hablando con un cliente. Esto no se puede deshacer.', escribe: String(n), accion: 'Cambiar todas', destructiva: true }))) return;
    this.historial.registra('Ajustes', 'Cambió todas las contraseñas', undefined, `${n} personas`);
  }

  // ─── Apariencia ───
  protected readonly modos: readonly { id: Modo; nombre: string; como: readonly boolean[] }[] = [{ id: 'claro', nombre: 'Claro', como: [false] }, { id: 'oscuro', nombre: 'Oscuro', como: [true] }, { id: 'sistema', nombre: 'Como el equipo', como: [false, true] }];
  protected readonly colores: readonly { id: Color; nombre: string; marco: string; punto: string }[] = COLORES;

  // ─── Integraciones ───
  protected readonly cuando = CUANDO;
  protected nombreCuando = (v: string) => CUANDO.find((c) => c.valor === v)?.texto ?? v;
  protected readonly avisos = recordada<readonly Aviso[]>('avisos', [{ id: 1, url: 'https://crm.example.com/conversaciones', cuando: 'termina', activo: true }, { id: 2, url: 'https://hojas.example.com/perdidas', cuando: 'perdida', activo: false }]);
  protected readonly nuevoCuando = signal<string | null>('termina');
  protected readonly nuevaUrl = signal('');
  private ponAvisos(xs: readonly Aviso[], texto: string): void {
    const antes = this.avisos();
    this.avisos.set(xs);
    this.historial.registra('Ajustes', texto, () => this.avisos.set(antes));
  }
  protected cambiaAviso(id: number, x: Partial<Aviso>): void {
    this.ponAvisos(this.avisos().map((a) => (a.id === id ? { ...a, ...x } : a)), x.activo ? 'Encendió un aviso a otro programa' : 'Apagó un aviso a otro programa');
  }
  protected quitaAviso(a: Aviso): void {
    this.ponAvisos(this.avisos().filter((x) => x.id !== a.id), 'Quitó un aviso a otro programa');
  }
  protected anadeAviso(): void {
    this.ponAvisos([...this.avisos(), { id: Math.max(0, ...this.avisos().map((a) => a.id)) + 1, url: this.nuevaUrl().trim(), cuando: this.nuevoCuando() ?? 'termina', activo: true }], 'Añadió un aviso a otro programa');
    this.nuevaUrl.set('');
  }
  protected prueba(a: Aviso): void {
    toast('Ejemplo enviado', { description: `${new URL(a.url).host} ha contestado en 180 ms` });
  }

  // ─── Historial ───
  protected readonly area = signal<readonly (string | number)[]>([]);
  protected readonly quien = signal<readonly (string | number)[]>([]);
  protected readonly areas = computed(() => [...new Set(this.historial.cambios().map((c) => c.area))].map((a: Area) => ({ valor: a as string | number, texto: a as string })));
  protected readonly quienes = computed(() => [...new Set(this.historial.cambios().map((c) => c.quien))].map((q) => ({ valor: q as string | number, texto: q })));
  protected readonly filtros = computed<readonly UnFiltro[]>(() => [{ clave: 'area', nombre: 'Dónde', icono: 'lucideLayers', opciones: this.areas(), valores: this.area() }, { clave: 'quien', nombre: 'Quién', icono: 'lucideUser', opciones: this.quienes(), valores: this.quien() }]);
  protected readonly dias = computed(() => {
    const hoy = this.mundo.hoy();
    const m = new Map<string, { nombre: string; cambios: (Cambio & { hora: string })[] }>();
    for (const c of this.historial.cambios()) {
      if ((this.area().length && !this.area().includes(c.area)) || (this.quien().length && !this.quien().includes(c.quien))) continue;
      const t = momentoDe(c.ms);
      const nombre = diaRelativo(t.dia, hoy);
      const d = m.get(nombre) ?? { nombre: nombre[0].toUpperCase() + nombre.slice(1), cambios: [] };
      d.cambios.push({ ...c, hora: hora(t.segundo) });
      m.set(nombre, d);
    }
    return [...m.values()];
  });
}
