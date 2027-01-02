import { Component, computed, effect, inject, input, model, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinner } from '@spartan-ng/helm/spinner';
import type { MailServer } from '@features/admin/repositories/state/emails.store';

import { Selector, Texto } from '@app/comun/piezas';
import { type Buzon, Correos } from '@app/core/correo';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

type Paso = 'cuenta' | 'servidor' | 'grupo';
type Lado = 'incoming' | 'outgoing';
type Prueba = 'nada' | 'probando' | 'bien' | 'mal';

/** Conectar una cuenta: con Google o Microsoft es un botón; con otro servidor, cuatro datos ya medio puestos y una prueba. */
@Component({
  selector: 'app-conectar-correo',
  imports: [NgIcon, HlmButton, HlmDialogImports, HlmFieldImports, HlmInputImports, HlmSpinner, Selector, Texto],
  template: `
    <hlm-dialog [state]="abierto() ? 'open' : 'closed'" (stateChanged)="abierto.set($event === 'open')">
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-lg">
        <hlm-dialog-header>
          <h2 hlmDialogTitle>{{ cuenta() ? 'Datos de correo' : paso() === 'grupo' ? 'Conectada' : 'Nueva cuenta de correo' }}</h2>
          <p hlmDialogDescription>{{ paso() === 'cuenta' ? 'La dirección a la que escriben tus clientes' : direccion() }}</p>
        </hlm-dialog-header>

        @switch (paso()) {
          @case ('cuenta') {
            <div hlmField><label hlmFieldLabel for="cc-dir">Dirección</label><input hlmInput id="cc-dir" type="email" [(appTexto)]="direccion" placeholder="ventas@example.com" autocomplete="off" [attr.aria-invalid]="!!repetida() || null" aria-describedby="cc-rep" /><p id="cc-rep" class="text-destructive text-sm empty:hidden" role="alert">{{ repetida() }}</p></div>
            <div class="grid gap-2" role="group" aria-label="Dónde está ese correo">
              @for (p of proveedores; track p.id) {
                <button hlmBtn variant="outline" size="lg" class="h-12 justify-start px-4" [disabled]="!valida() || !!yendo()" (click)="elige(p.id)">
                  @if (yendo() === p.id) { <hlm-spinner /> } @else if (p.id === 'microsoft') { <img src="/logos/microsoft-logo.svg" width="16" height="16" alt="" /> } @else { <ng-icon [name]="p.icono" class="text-muted-foreground text-base" /> }
                  <span class="flex-1 text-left">{{ p.nombre }}</span><span class="text-muted-foreground text-sm font-normal">{{ p.ayuda }}</span>
                </button>
              }
            </div>
          }
          @case ('servidor') {
            <form class="grid gap-5" (submit)="$event.preventDefault(); prueba()">
              @for (l of lados; track l.id) {
                <fieldset class="grid gap-2">
                  <legend class="mb-2 flex w-full items-center gap-2 text-sm font-medium">{{ l.nombre }}
                    @switch (estado()[l.id]) {
                      @case ('probando') { <hlm-spinner class="text-muted-foreground" /> }
                      @case ('bien') { <span class="text-success-ink flex items-center gap-1 font-normal"><ng-icon name="lucideCircleCheck" />Funciona</span> }
                    }
                  </legend>
                  <div class="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                    <input hlmInput [appTexto]="servidor()[l.id].host" (appTextoChange)="pon(l.id, { host: $event })" [attr.aria-label]="'Host, ' + l.nombre" [attr.aria-invalid]="estado()[l.id] === 'mal' || null" [attr.aria-describedby]="'cc-' + l.id" autocomplete="off" />
                    <input hlmInput inputmode="numeric" [appTexto]="servidor()[l.id].port" (appTextoChange)="pon(l.id, { port: $event })" [attr.aria-label]="'Puerto, ' + l.nombre" autocomplete="off" />
                  </div>
                  <p [id]="'cc-' + l.id" class="text-destructive text-sm empty:hidden" role="alert">{{ estado()[l.id] === 'mal' ? 'No contesta. Revisa el host y el puerto.' : '' }}</p>
                </fieldset>
              }
              <div hlmField><label hlmFieldLabel for="cc-con">Contraseña</label><input hlmInput id="cc-con" type="password" [(appTexto)]="contrasena" autocomplete="new-password" [placeholder]="cuenta() ? 'Hay una guardada' : ''" /><p hlmFieldDescription>Esto es una maqueta: escribe cualquier cosa, no se guarda.</p></div>
            </form>
          }
          @case ('grupo') {
            <div class="bg-success/10 flex items-center gap-3 rounded-lg p-4 text-sm"><ng-icon name="lucideCircleCheck" class="text-success text-xl" />Recibe y envía correctamente</div>
            <div hlmField><label hlmFieldLabel for="cc-gru">A qué grupo van sus correos</label><app-select id="cc-gru" [opciones]="grupos()" [(valor)]="grupo" /><p hlmFieldDescription>Luego puedes repartirlos con triggers.</p></div>
          }
        }

        <hlm-dialog-footer>
          @if (paso() === 'servidor' && !cuenta()) { <button hlmBtn variant="ghost" class="sm:me-auto" (click)="paso.set('cuenta')"><ng-icon name="lucideArrowLeft" />Atrás</button> }
          <button hlmBtn variant="outline" (click)="abierto.set(false)">Cancelar</button>
          @if (paso() === 'servidor') { <button hlmBtn [disabled]="probando() || (!cuenta() && !contrasena())" (click)="prueba()">{{ cuenta() ? 'Probar y guardar' : 'Probar y conectar' }}</button> }
          @if (paso() === 'grupo') { <button hlmBtn [disabled]="!grupo()" (click)="crea()">Crear cuenta</button> }
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class ConectarCorreo {
  readonly abierto = model(false);
  /** La cuenta que se está cambiando; null para una nueva. */
  readonly cuenta = input.required<Buzon | null>();
  private readonly correos = inject(Correos);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly proveedores = [
    { id: 'google', nombre: 'Google', icono: 'lucideMail', ayuda: 'Gmail o Workspace' },
    { id: 'microsoft', nombre: 'Microsoft', icono: '', ayuda: 'Outlook o 365' },
    { id: 'otro', nombre: 'Otro servidor', icono: 'lucideSettings', ayuda: 'IMAP y SMTP' },
  ] as const;
  protected readonly lados: readonly { id: Lado; nombre: string }[] = [{ id: 'incoming', nombre: 'Correo entrante' }, { id: 'outgoing', nombre: 'Correo saliente' }];
  protected readonly paso = signal<Paso>('cuenta');
  protected readonly direccion = signal('');
  protected readonly contrasena = signal('');
  protected readonly yendo = signal('');
  private readonly con = signal<NonNullable<Buzon['proveedor']>>('otro');
  protected readonly estado = signal<Readonly<Record<Lado, Prueba>>>({ incoming: 'nada', outgoing: 'nada' });
  protected readonly servidor = signal<Readonly<Record<Lado, MailServer>>>({ incoming: { host: '', port: '', user: '', password: '' }, outgoing: { host: '', port: '', user: '', password: '' } });
  protected readonly grupo = signal<string | null>(null);
  protected readonly grupos = computed(() => this.mundo.colas().filter((g) => g.channels.includes('email')).map((g) => ({ valor: g.name, texto: g.name })));
  protected readonly valida = computed(() => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(this.direccion().trim()) && !this.repetida());
  protected readonly repetida = computed(() => (!this.cuenta() && this.correos.buzones.items().some((b) => b.name.toLowerCase() === this.direccion().trim().toLowerCase()) ? 'Ya hay una cuenta con esta dirección' : ''));
  protected readonly probando = computed(() => Object.values(this.estado()).includes('probando'));
  private reloj: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    effect(() => {
      if (!this.abierto()) return;
      untracked(() => {
        this.reloj.forEach(clearTimeout);
        const c = this.cuenta();
        this.paso.set(c ? 'servidor' : 'cuenta');
        this.direccion.set(c?.name ?? '');
        this.contrasena.set('');
        this.yendo.set('');
        this.estado.set({ incoming: 'nada', outgoing: 'nada' });
        this.grupo.set(this.grupos()[0]?.valor ?? null);
        if (c) this.servidor.set({ incoming: c.incoming, outgoing: c.outgoing });
      });
    });
  }
  private luego(ms: number, hace: () => void): void {
    this.reloj.push(setTimeout(() => this.abierto() && hace(), ms));
  }
  protected elige(p: NonNullable<Buzon['proveedor']>): void {
    this.con.set(p);
    const [user, dominio] = [this.direccion().trim(), this.direccion().trim().split('@')[1]];
    this.servidor.set({ incoming: { host: `imap.${dominio}`, port: '993', user, password: '' }, outgoing: { host: `smtp.${dominio}`, port: '587', user, password: '' } });
    this.estado.set({ incoming: 'nada', outgoing: 'nada' });
    if (p === 'otro') return this.paso.set('servidor');
    this.yendo.set(p);
    this.luego(1200, () => { this.yendo.set(''); this.paso.set('grupo'); });
  }
  protected pon(l: Lado, x: Partial<MailServer>): void {
    this.servidor.update((s) => ({ ...s, [l]: { ...s[l], ...x } }));
    this.estado.update((e) => ({ ...e, [l]: 'nada' }));
  }
  private vale = (l: Lado) => { const s = this.servidor()[l]; const p = Number(s.port); return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s.host.trim()) && p > 0 && p < 65536; };
  protected prueba(): void {
    if (this.probando()) return;
    this.estado.set({ incoming: 'probando', outgoing: 'probando' });
    this.luego(700, () => this.estado.update((e) => ({ ...e, incoming: this.vale('incoming') ? 'bien' : 'mal' })));
    this.luego(1300, () => {
      this.estado.update((e) => ({ ...e, outgoing: this.vale('outgoing') ? 'bien' : 'mal' }));
      if (!this.vale('incoming') || !this.vale('outgoing')) return;
      const c = this.cuenta();
      if (!c) return this.luego(500, () => this.paso.set('grupo'));
      this.correos.buzones.updateItem(c.id, { ...this.servidor() });
      this.historial.registra('Repositorios', `Cambió los datos de correo de ${c.name}`, () => this.correos.buzones.updateItem(c.id, { incoming: c.incoming, outgoing: c.outgoing }), 'Email');
      this.luego(500, () => this.abierto.set(false));
    });
  }
  protected crea(): void {
    if (!this.abierto()) return;
    const ahora = new Date(this.mundo.sim.ahora().ms).toISOString().slice(0, 19);
    const nueva: Omit<Buzon, 'id'> = { name: this.direccion().trim(), createdAt: ahora, modifiedAt: ahora, totalEmails: 0, ...this.servidor(), triggerIds: [], defaultAction: 'transfer', defaultTarget: this.grupo() ?? '', proveedor: this.con() };
    const b = this.correos.buzones.addItem(nueva);
    this.abierto.set(false);
    this.historial.registra('Repositorios', `Creó la cuenta ${b.name}`, () => this.correos.buzones.deleteItem(b.id), 'Email');
    void this.router.navigate(['/repositorios/email', b.id]);
  }
}
