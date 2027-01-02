import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { type AgentPermissions, type DestinoCol, type DestinoKey, DESTINO_KEYS, FACTORY_AGENT_DEFAULTS, matrixCell, type PresenceStatus, setMatrixCell } from '@features/admin/agents/data/agents-data';
import { delAgente } from '@features/simulador/centralita.core.mjs';

import { Apartado, Fila } from '@app/comun/apartado';
import { BarraGuardar } from '@app/comun/guardar';
import { Cara, Texto, Vacio } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { type Canal, CANALES, ORDEN_DE_CANALES, type Presencia, PRESENCIAS } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { duracion, hora, num } from '@app/core/formato';
import { Gente, PAPELES, type Papel } from '@app/core/gente';
import { Historial } from '@app/core/historial';
import { type Familia, Mundo } from '@app/core/mundo';

interface Borrador {
  readonly nombre: string;
  readonly correo: string;
  readonly papel: Papel;
  readonly colas: readonly number[];
  readonly canales: Readonly<Record<number, readonly Familia[]>>;
  readonly etiquetas: readonly number[];
  readonly extension: string;
  readonly puesto: string;
  readonly descuelga: string;
  readonly permisos: AgentPermissions;
}
const DESTINOS: Readonly<Record<DestinoKey, string>> = { agentes_grupos: 'Compañeros y grupos', fijos: 'Fijos', moviles: 'Móviles', internacionales: 'Internacionales', especial: 'Tarifa especial (80x, 90x)' };
const FAMILIAS: Readonly<Record<Familia, string>> = { phone: 'Teléfono', chat: 'Chat', email: 'Email' };
const DE = 8 * 3600;
const A = 22 * 3600;

@Component({
  selector: 'app-persona',
  imports: [NgIcon, RouterLink, HlmButton, HlmCheckboxImports, HlmDropdownMenuImports, HlmFieldImports, HlmInputImports, HlmRadioGroupImports, HlmSwitchImports, HlmToggleGroupImports, Apartado, Fila, BarraGuardar, Cara, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (persona(); as p) {
      <div class="entra mx-auto w-full max-w-5xl px-4 pt-2 pb-10 md:px-6">
        <div class="flex items-start gap-2 max-sm:flex-wrap">
          <a hlmBtn variant="ghost" size="icon-sm" class="-ms-2 sm:mt-3.5" routerLink="/equipo" aria-label="Volver al equipo"><ng-icon name="lucideArrowLeft" /></a>
          <app-cara [nombre]="p.nombre" [grande]="true" class="max-sm:hidden" />
          <div class="min-w-0 flex-1 max-sm:basis-[calc(100%-5rem)] sm:ms-2">
            <h1 class="text-2xl font-medium tracking-tight">{{ p.nombre }}</h1>
            <p class="text-muted-foreground mt-0.5 truncate text-sm">{{ p.correo }}@if (p.agente) {<span class="max-sm:hidden">, extensión {{ p.agente.extension }}</span>}</p>
          </div>
          @if (p.agente && p.activa) {
            <button hlmBtn variant="outline" [hlmDropdownMenuTrigger]="estados" align="end"><span class="size-2 rounded-full" [class]="estado().punto"></span>{{ estado().nombre }}<ng-icon name="lucideChevronDown" /></button>
          }
          <button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button>
        </div>
        @if (!p.activa) {
          <div class="bg-muted mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3 ps-4 text-sm"><span>{{ p.nombre }} no tiene acceso. No recibe conversaciones ni puede entrar.</span><button hlmBtn variant="outline" size="sm" (click)="acceso()">Devolver el acceso</button></div>
        }

        <div class="mt-8">
          @if (p.agente) {
            <app-apartado titulo="Su día">
              <dl class="flex flex-wrap gap-x-10 gap-y-4">
                @for (x of cifras(); track x.nombre) { <div><dt class="text-muted-foreground text-sm">{{ x.nombre }}</dt><dd class="mt-0.5 text-xl font-medium tabular-nums">{{ x.valor }}</dd></div> }
              </dl>
              <div class="bg-muted relative mt-6 h-10 overflow-hidden rounded-md" role="img" [attr.aria-label]="'Conversaciones de hoy de ' + p.nombre">
                @for (m of marcas(); track m.id) { <span class="absolute inset-y-1.5 min-w-[3px] rounded-[2px]" [class]="canal(m.canal).fondo" [style.left.%]="m.x" [style.width.%]="m.w" [title]="m.titulo"></span> }
                <span class="bg-foreground/50 absolute inset-y-0 w-px" [style.left.%]="ahora()"></span>
              </div>
              <div class="text-muted-foreground relative mt-1.5 h-4 text-xs tabular-nums" aria-hidden="true">@for (h of horas; track h.h) { <span class="absolute first:translate-x-0 last:-translate-x-full -translate-x-1/2" [style.left.%]="h.x">{{ h.h }}:00</span> }</div>
              <ul class="text-muted-foreground mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">@for (k of suyos(); track k) { <li class="flex items-center gap-1.5"><span class="size-2.5 rounded-[3px]" [class]="canal(k).fondo"></span>{{ canal(k).nombre }}</li> }</ul>
              <a hlmBtn variant="link" class="mt-3 px-0" routerLink="/conversaciones" [queryParams]="{ persona: p.clave }">Ver sus conversaciones</a>
            </app-apartado>

            <app-apartado titulo="Qué atiende" texto="Los grupos de los que recibe y por qué canales.">
              <ul class="-mt-3 divide-y">
                @for (c of colas(); track c.id) {
                  <li class="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 py-2">
                    <label class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm"><hlm-checkbox [checked]="b().colas.includes(c.id)" (checkedChange)="tocaCola(c.id)" [aria-label]="c.nombre" /><span class="truncate" [class.font-medium]="b().colas.includes(c.id)">{{ c.nombre }}</span></label>
                    @if (b().colas.includes(c.id) && c.familias.length > 1) {
                      <hlm-toggle-group type="multiple" variant="outline" size="sm" [value]="$any(b().canales[c.id] ?? c.familias)" (valueChange)="ponCanales(c.id, $any($event))" [attr.aria-label]="'Canales en ' + c.nombre">@for (f of c.familias; track f) { <button hlmToggleGroupItem [value]="f">{{ familia(f) }}</button> }</hlm-toggle-group>
                    } @else if (b().colas.includes(c.id)) { <span class="text-muted-foreground text-sm">{{ familia(c.familias[0]) }}</span> }
                  </li>
                }
              </ul>
            </app-apartado>

            <app-apartado titulo="Qué puede hacer">
              <div class="divide-y">
                <app-fila nombre="Llamar a clientes"><hlm-switch [checked]="b().permisos.callsEnabled" (checkedChange)="permiso({ callsEnabled: $event })" aria-label="Llamar a clientes" /></app-fila>
                <app-fila nombre="Pasar una llamada" ayuda="A otra persona, a otro grupo o a un número de fuera"><hlm-switch [checked]="b().permisos.transfersEnabled" (checkedChange)="permiso({ transfersEnabled: $event })" aria-label="Pasar una llamada" /></app-fila>
                <app-fila nombre="Devolver llamadas perdidas" ayuda="Ve la lista de quien llamó y no fue atendido"><hlm-switch [checked]="b().permisos.pendingConversations" (checkedChange)="permiso({ pendingConversations: $event })" aria-label="Devolver llamadas perdidas" /></app-fila>
                <app-fila nombre="Escuchar sus grabaciones"><hlm-switch [checked]="b().permisos.recording" (checkedChange)="permiso({ recording: $event })" aria-label="Escuchar sus grabaciones" /></app-fila>
              </div>
              <button hlmBtn variant="ghost" size="sm" class="mt-2 -ms-2.5" [attr.aria-expanded]="destinos()" (click)="destinos.set(!destinos())"><ng-icon name="lucideChevronRight" class="transition-transform duration-150" [class.rotate-90]="destinos()" />A qué números</button>
              @if (destinos()) {
                <table class="mt-2 w-full max-w-md text-sm">
                  <thead><tr class="text-muted-foreground"><th class="py-2 text-left font-normal"><span class="sr-only">Destino</span></th><th class="w-24 py-2 font-normal">Llamar</th><th class="w-24 py-2 font-normal">Pasar</th></tr></thead>
                  <tbody>@for (d of claves; track d) { <tr class="border-t"><th scope="row" class="py-3 text-left font-normal">{{ destino(d) }}</th>@for (c of columnas; track c) { <td class="text-center"><hlm-checkbox class="inline-flex" [checked]="celda(d, c)" [disabled]="c === 'llamada' ? !b().permisos.callsEnabled : !b().permisos.transfersEnabled" (checkedChange)="ponCelda(d, c)" [aria-label]="destino(d) + ', ' + (c === 'llamada' ? 'llamar' : 'pasar')" /></td> }</tr> }</tbody>
                </table>
              }
            </app-apartado>
          }

          <app-apartado titulo="Acceso al panel" [texto]="p.agente ? 'Además de atender, puede entrar aquí.' : 'Qué ve y qué cambia al entrar.'">
            <hlm-radio-group [value]="b().papel" (valueChange)="pon({ papel: $any($event) })" class="grid gap-2 sm:grid-cols-2">
              @for (x of papeles(); track x.id) {
                <label class="has-data-checked:border-primary has-data-checked:bg-primary/5 hover:bg-muted/50 flex cursor-pointer items-start gap-3 rounded-lg border p-3"><hlm-radio [value]="x.id" class="mt-0.5"><hlm-radio-indicator indicator /></hlm-radio><span><span class="block text-sm font-medium">{{ x.nombre }}</span><span class="text-muted-foreground mt-0.5 block text-sm">{{ x.ayuda }}</span></span></label>
              }
            </hlm-radio-group>
            @if (!p.agente) { <button hlmBtn variant="outline" class="mt-4" (click)="queAtienda()"><ng-icon name="lucideHeadphones" />Que también atienda clientes</button> }
          </app-apartado>

          <app-apartado titulo="Datos">
            <div class="grid gap-5 sm:grid-cols-2">
              <div hlmField><label hlmFieldLabel for="p-nom">Nombre</label><input hlmInput id="p-nom" [appTexto]="b().nombre" (appTextoChange)="pon({ nombre: $event })" /></div>
              <div hlmField><label hlmFieldLabel for="p-cor">Correo</label><input hlmInput id="p-cor" type="email" [appTexto]="b().correo" (appTextoChange)="pon({ correo: $event })" /></div>
              @if (p.agente) {
                <div hlmField><label hlmFieldLabel for="p-ext">Extensión</label><input hlmInput id="p-ext" inputmode="numeric" [appTexto]="b().extension" (appTextoChange)="pon({ extension: $event })" /></div>
                <div hlmField><span hlmFieldLabel>Habla desde</span><hlm-toggle-group type="single" variant="outline" [value]="b().puesto" (valueChange)="$event && pon({ puesto: $any($event) })"><button hlmToggleGroupItem value="webrtc">El navegador</button><button hlmToggleGroupItem value="phone">Un teléfono</button></hlm-toggle-group></div>
                <div hlmField class="sm:col-span-2"><span hlmFieldLabel>Al entrar una llamada</span><hlm-toggle-group type="single" variant="outline" [value]="b().descuelga" (valueChange)="$event && pon({ descuelga: $any($event) })"><button hlmToggleGroupItem value="manual">La coge cuando quiere</button><button hlmToggleGroupItem value="auto">Se descuelga sola</button></hlm-toggle-group></div>
              }
            </div>
            @if (p.agente) {
              <div class="mt-5 text-sm font-medium">Etiquetas</div>
              <div class="mt-2 flex flex-wrap gap-1.5">@for (e of etiquetas(); track e.id) { <button hlmBtn size="sm" [variant]="b().etiquetas.includes(e.id) ? 'secondary' : 'outline'" [attr.aria-pressed]="b().etiquetas.includes(e.id)" (click)="pon({ etiquetas: alternar(b().etiquetas, e.id) })">@if (b().etiquetas.includes(e.id)) { <ng-icon name="lucideCheck" /> }{{ e.name }}</button> }</div>
            }
          </app-apartado>
        </div>
      </div>
      <app-guardar [cambiado]="cambiado()" [valido]="b().nombre.trim().length > 2 && b().correo.includes('@')" (guarda)="guarda()" (descarta)="b.set(original())" />
    } @else {
      <app-vacio class="m-auto" icono="lucideUser" titulo="No encontramos a esa persona" texto="Puede que se haya eliminado."><a hlmBtn variant="outline" routerLink="/equipo">Ver el equipo</a></app-vacio>
    }
    <ng-template #estados><hlm-dropdown-menu class="w-48">@for (e of posibles; track e) { <button hlmDropdownMenuItem (triggered)="ponEstado(e)"><span class="size-2 rounded-full" [class]="de(e).punto"></span>{{ de(e).nombre }}</button> }</hlm-dropdown-menu></ng-template>
    <ng-template #mas>
      <hlm-dropdown-menu class="w-52">
        <button hlmDropdownMenuItem (triggered)="contrasena()"><ng-icon name="lucideKeyRound" />Enviar contraseña nueva</button>
        <hlm-dropdown-menu-separator />
        <button hlmDropdownMenuItem [variant]="persona()?.activa ? 'destructive' : 'default'" (triggered)="acceso()"><ng-icon [name]="persona()?.activa ? 'lucideBan' : 'lucideKeyRound'" />{{ persona()?.activa ? 'Quitar el acceso' : 'Devolver el acceso' }}</button>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class PersonaPagina {
  readonly id = input.required<string>();
  private readonly gente = inject(Gente);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  private readonly router = inject(Router);
  protected readonly alternar = alternar;
  protected readonly claves = DESTINO_KEYS;
  protected readonly columnas: readonly DestinoCol[] = ['llamada', 'transferencia'];
  protected readonly posibles: readonly Presencia[] = ['disponible', 'comida', 'bano', 'formacion', 'administrativo', 'desconectado'];
  protected readonly horas = [8, 11, 15, 18, 22].map((h) => ({ h, x: ((h * 3600 - DE) / (A - DE)) * 100 }));
  protected readonly destinos = signal(false);
  protected destino = (d: DestinoKey) => DESTINOS[d];
  protected familia = (f: Familia) => FAMILIAS[f];
  protected canal = (c: Canal) => CANALES[c];
  protected de = (p: Presencia) => PRESENCIAS[p];

  protected readonly persona = computed(() => this.gente.persona(this.id()));
  protected readonly etiquetas = computed(() => this.gente.etiquetas.labels());
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ id: c.id, nombre: c.name, familias: this.mundo.familiasDe(c.id) })));
  protected readonly papeles = computed(() =>
    (Object.keys(PAPELES) as Papel[])
      .filter((id) => id !== 'atiende' || this.persona()?.agente)
      .map((id) => ({ id, ...(id === 'atiende' ? { nombre: 'Sin panel', ayuda: 'Solo entra en su puesto de atención.' } : PAPELES[id]) })),
  );
  protected readonly estado = computed(() => PRESENCIAS[this.mundo.equipo().find((e) => e.persona.id === this.persona()?.agente?.id)?.presencia ?? 'desconectado']);

  protected readonly original = computed<Borrador>(() => {
    const p = this.persona();
    const a = p?.agente;
    return {
      nombre: p?.nombre ?? '', correo: p?.correo ?? '', papel: p?.papel ?? 'consulta', colas: p?.colas ?? [], canales: a ? this.mundo.canalesDe(a.id) : {}, etiquetas: p?.etiquetas ?? [],
      extension: a?.extension ?? '', puesto: a?.extensionType ?? 'webrtc', descuelga: a?.pickupType ?? 'manual', permisos: a?.permissions ?? FACTORY_AGENT_DEFAULTS.permissions,
    };
  });
  protected readonly b = signal<Borrador>({ nombre: '', correo: '', papel: 'consulta', colas: [], canales: {}, etiquetas: [], extension: '', puesto: 'webrtc', descuelga: 'manual', permisos: FACTORY_AGENT_DEFAULTS.permissions });
  readonly cambiado = computed(() => !!this.persona() && JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.b.set(this.original()));
    });
  }
  protected pon(x: Partial<Borrador>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }
  protected permiso(x: Partial<AgentPermissions>): void {
    this.pon({ permisos: { ...this.b().permisos, ...x } });
  }
  protected celda = (d: DestinoKey, c: DestinoCol) => matrixCell(this.b().permisos, d, c);
  protected ponCelda(d: DestinoKey, c: DestinoCol): void {
    const permisos = { ...this.b().permisos };
    setMatrixCell(permisos, d, c, !this.celda(d, c));
    this.pon({ permisos });
  }
  protected tocaCola(id: number): void {
    this.pon({ colas: alternar(this.b().colas, id) });
  }
  protected ponCanales(id: number, xs: readonly Familia[] | null): void {
    if (xs?.length) this.pon({ canales: { ...this.b().canales, [id]: (['phone', 'chat', 'email'] as const).filter((f) => xs.includes(f)) } });
  }

  // ─── Su día ───
  private readonly minuto = computed(() => Math.floor(this.mundo.segundo() / 60));
  private readonly suyas = computed(() => {
    this.minuto();
    const id = this.persona()?.agente?.id;
    return untracked(this.mundo.foto)?.contactos.filter((c) => c.agenteId === id && c.inicio != null && (c.estado === 'atendida' || c.estado === 'en_curso')) ?? [];
  });
  protected readonly suyos = computed(() => ORDEN_DE_CANALES.filter((k) => this.suyas().some((c) => c.canal === k)));
  protected readonly ahora = computed(() => ((this.minuto() * 60 - DE) / (A - DE)) * 100);
  protected readonly marcas = computed(() => {
    const ahora = this.minuto() * 60;
    return this.suyas().map((c) => {
      const de = c.inicio ?? c.llegada;
      const a = c.estado === 'en_curso' ? ahora : de + c.duracion;
      return { id: c.id, canal: c.canal, x: ((de - DE) / (A - DE)) * 100, w: ((a - de) / (A - DE)) * 100, titulo: `${hora(de)}, ${CANALES[c.canal].nombre}, ${duracion(a - de)}, ${this.mundo.nombreDeCola(c.grupoId)}` };
    });
  });
  protected readonly cifras = computed(() => {
    this.minuto();
    const a = this.persona()?.agente;
    const foto = untracked(this.mundo.foto);
    if (!a || !foto) return [];
    const d = delAgente(foto, a.id);
    return [
      { nombre: 'Atendidas hoy', valor: num(d.atendidas) },
      { nombre: 'Duración media', valor: d.atendidas ? duracion(d.media) : 'Sin datos' },
      { nombre: 'Las pasó a otro grupo', valor: num(d.transferidas) },
      { nombre: 'Sonaron y no cogió', valor: num(d.rechazadas) },
    ];
  });

  // ─── Guardar ───
  protected guarda(): void {
    const p = this.persona();
    if (!p) return;
    const b = this.b();
    const o = this.original();
    const pone = (x: Borrador) => {
      const comun = { name: x.nombre.trim(), email: x.correo.trim() };
      if (p.agente) {
        this.gente.agentes.updateAgent(p.agente.id, { ...comun, labels: x.etiquetas, extension: x.extension, extensionType: x.puesto as 'webrtc', pickupType: x.descuelga as 'auto', permissions: x.permisos });
        this.mundo.ponerColas(p.agente.id, x.colas, x.canales);
      }
      const usuario = this.gente.persona(p.clave)?.usuario;
      if (usuario && x.papel === 'atiende') this.gente.usuarios.deleteUser(usuario.id);
      else if (usuario) this.gente.usuarios.updateUser(usuario.id, { ...comun, type: Gente.tipoDe(x.papel) });
      else if (x.papel !== 'atiende') this.gente.usuarios.addUser({ ...this.gente.usuarios.users()[0], ...comun, type: Gente.tipoDe(x.papel) });
      this.b.set(this.original());
    };
    pone(b);
    this.historial.registra('Equipo', `Cambió la ficha de ${b.nombre.trim()}`, () => pone(o));
  }
  protected ponEstado(e: Presencia): void {
    const a = this.persona()?.agente;
    if (!a) return;
    const antes = (a.presenceStatus ?? 'desconectado') as PresenceStatus;
    this.mundo.cambiarPresencia(a.id, e as PresenceStatus);
    this.historial.registra('Equipo', `${a.name}: ${PRESENCIAS[e].nombre.toLowerCase()}`, () => this.mundo.cambiarPresencia(a.id, antes));
  }
  protected queAtienda(): void {
    const p = this.persona();
    if (!p) return;
    const a = this.gente.agentes.addAgent({
      name: p.nombre, email: p.correo, extension: String(200 + this.mundo.personas().length + 1), extensionType: 'webrtc', agentType: 'normal', status: 'active', presenceStatus: 'desconectado', permissions: FACTORY_AGENT_DEFAULTS.permissions, pickupType: 'manual', labels: [], teams: [],
    } as Parameters<typeof this.gente.agentes.addAgent>[0]);
    this.historial.registra('Equipo', `${p.nombre} también atiende`, () => { this.gente.agentes.deleteAgent(a.id); void this.router.navigate(['/equipo', p.clave]); }, 'Elige sus grupos');
    void this.router.navigate(['/equipo', a.id], { replaceUrl: true });
  }
  protected contrasena(): void {
    this.historial.registra('Equipo', `Contraseña nueva enviada a ${this.persona()?.nombre}`, undefined, this.persona()?.correo);
  }
  protected async acceso(): Promise<void> {
    const p = this.persona();
    if (!p) return;
    if (p.activa && !(await this.confirmar.pide({ titulo: `Quitar el acceso a ${p.nombre}`, texto: 'Se cierra su sesión y deja de recibir conversaciones. Su historial se queda y puedes devolverle el acceso cuando quieras.', accion: 'Quitar el acceso', destructiva: true }))) return;
    const pone = (status: 'active' | 'inactive') => {
      if (p.agente) this.gente.agentes.updateAgent(p.agente.id, { status });
      if (p.usuario) this.gente.usuarios.updateUser(p.usuario.id, { status });
    };
    pone(p.activa ? 'inactive' : 'active');
    this.historial.registra('Equipo', p.activa ? `${p.nombre} ya no tiene acceso` : `${p.nombre} vuelve a tener acceso`, () => pone(p.activa ? 'active' : 'inactive'));
  }
}
