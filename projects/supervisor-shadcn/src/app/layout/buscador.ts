import { Component, computed, effect, inject, model, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { BrnCommand } from '@spartan-ng/brain/command';
import { HlmCommandImports } from '@spartan-ng/helm/command';

import { plano } from '@app/core/formato';
import { MAPA, type Sitio } from '@app/core/mapa';
import { Mundo } from '@app/core/mundo';
import { RecorridosStore } from '@app/core/recorridos';
import { Tema } from '@app/core/tema';
import { TiposDeRepositorio } from '@app/paginas/repositorios/tipos';

interface Resultado {
  readonly clave: string;
  readonly texto: string;
  readonly detalle?: string;
  readonly icono: string;
  readonly busca?: string;
  readonly ir: () => void;
}

@Component({
  selector: 'app-buscador',
  imports: [NgIcon, HlmCommandImports],
  template: `
    <hlm-command-dialog [state]="abierto() ? 'open' : 'closed'" (stateChange)="cambia($event === 'open')" dialogContentClass="w-[min(36rem,calc(100vw-2rem))] sm:max-w-xl top-[20%]! translate-y-0!">
      @if (abierto()) {
        <hlm-command [filter]="todo" [(search)]="texto">
          <hlm-command-input placeholder="Busca una persona, un grupo o qué quieres hacer" />
          <hlm-command-list class="max-h-[min(24rem,60vh)]">
            <div *hlmCommandEmptyState hlmCommandEmpty>Nada con ese nombre</div>
            @for (g of grupos(); track g.nombre) {
              <hlm-command-group>
                <hlm-command-group-label>{{ g.nombre }}</hlm-command-group-label>
                @for (r of g.lista; track r.clave) {
                  <button hlm-command-item [value]="r.clave" (selected)="elige(r)">
                    <ng-icon [name]="r.icono" class="text-muted-foreground" /><span class="truncate">{{ r.texto }}</span>
                    @if (r.detalle) {
                      <span class="text-muted-foreground ms-auto truncate ps-3 text-xs">{{ r.detalle }}</span>
                    }
                  </button>
                }
              </hlm-command-group>
            }
          </hlm-command-list>
        </hlm-command>
      }
    </hlm-command-dialog>
  `,
})
export class Buscador {
  readonly abierto = model(false);
  private readonly router = inject(Router);
  private readonly mundo = inject(Mundo);
  private readonly recorridos = inject(RecorridosStore);
  private readonly tema = inject(Tema);
  protected readonly texto = signal('');
  /** El filtro lo hace esta pantalla (sin acentos y con sinónimos): la lista enseña todo lo que recibe. */
  protected readonly todo = () => true;

  private ve = (ruta: string) => () => void this.router.navigateByUrl(ruta);
  private sitio = (x: Sitio, en?: string): Resultado => ({ clave: `s${en ?? ''}${x.ruta}`, texto: x.nombre, detalle: en, icono: x.icono, busca: x.busca, ir: this.ve(x.ruta) });
  private readonly fijas: readonly { nombre: string; lista: readonly Resultado[] }[] = [
    {
      nombre: 'Hacer',
      lista: [
        { clave: 'alta', texto: 'Dar de alta a una persona', icono: 'lucideUserPlus', busca: 'nuevo agente usuario crear añadir', ir: this.ve('/equipo?alta=1') },
        { clave: 'devolver', texto: 'Devolver llamadas perdidas', icono: 'lucidePhoneMissed', busca: 'abandonadas', ir: this.ve('/?ver=perdidas') },
        { clave: 'probar', texto: 'Probar una llamada', icono: 'lucidePlay', busca: 'recorrido ivr vui flujo simular', ir: this.ve('/recorridos/1?probar=1') },
        { clave: 'tema', texto: 'Cambiar entre claro y oscuro', icono: 'lucideMoon', busca: 'tema modo noche', ir: () => this.tema.modo.set(this.tema.oscuro() ? 'claro' : 'oscuro') },
      ],
    },
    { nombre: 'Ir a', lista: MAPA.flat().map((x) => this.sitio(x)) },
  ];
  /** Lo que está dentro de una sección sale al escribir: sin escribir, el menú ya lo enseña. */
  private readonly dentro = MAPA.flat().flatMap((s) => (s.dentro ?? []).map((x) => this.sitio(x, s.nombre)));
  private readonly deDatos = computed(() => [
    { nombre: 'Personas', lista: this.mundo.personas().map((p): Resultado => ({ clave: `p${p.id}`, texto: p.name, detalle: this.mundo.nombreDeCola(this.mundo.colasDe(p.id)[0]), icono: 'lucideUser', busca: p.email ?? '', ir: this.ve(`/equipo/${p.id}`) })) },
    { nombre: 'Grupos', lista: this.mundo.colas().map((c): Resultado => ({ clave: `c${c.id}`, texto: c.name, icono: 'lucideLayers', ir: this.ve(`/equipo/grupos/${c.id}`) })) },
    { nombre: 'Recorridos', lista: this.recorridos.items().map((r): Resultado => ({ clave: `r${r.id}`, texto: r.nombre, detalle: r.entrada, icono: 'lucideWorkflow', ir: this.ve(`/recorridos/${r.id}`) })) },
  ]);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly guardados = computed(() => this.tipos.tipos.flatMap((t) => t.items().map((x): Resultado => ({ clave: `g${t.ruta}-${x.id}`, texto: x.nombre, detalle: t.nombre, icono: t.icono, busca: x.detalle, ir: this.ve(t.pagina ? `/repositorios/${t.ruta}/${x.id}` : `/repositorios/${t.ruta}?abrir=${x.id}`) }))));
  private readonly clientes = computed(() => {
    const vistos = new Map<number, Resultado>();
    for (const c of this.mundo.conversaciones()) {
      if (vistos.has(c.cliente.id)) continue;
      vistos.set(c.cliente.id, { clave: `k${c.cliente.id}`, texto: c.cliente.nombre, detalle: c.motivo.nombre, icono: 'lucideContact', ir: this.ve(`/conversaciones/${c.id}?cliente=${c.cliente.id}`) });
    }
    return [...vistos.values()];
  });

  protected readonly grupos = computed(() => {
    const q = plano(this.texto().trim());
    if (!q) return this.fijas;
    const vale = (r: Resultado) => plano(`${r.texto} ${r.busca ?? ''}`).includes(q);
    return [...this.deDatos(), this.fijas[0], { nombre: 'Ir a', lista: [...this.fijas[1].lista, ...this.dentro] }, { nombre: 'En Repositorios', lista: q.length > 1 ? this.guardados() : [] }, { nombre: 'Clientes', lista: q.length > 2 ? this.clientes() : [] }]
      .map((g) => ({ ...g, lista: g.lista.filter(vale).slice(0, 6) }))
      .filter((g) => g.lista.length);
  });

  /** Al escribir cambia la lista entera: la primera queda elegida, para que Intro la abra sin bajar con la flecha. */
  private readonly orden = viewChild(BrnCommand);
  constructor() {
    effect(() => {
      const o = this.orden();
      this.texto();
      if (o?.items().length) untracked(() => o.keyManager.setFirstItemActive());
    });
  }

  protected cambia(si: boolean): void {
    this.abierto.set(si);
    if (!si) this.texto.set('');
  }
  protected elige(r: Resultado): void {
    this.cambia(false);
    r.ir();
  }
}
