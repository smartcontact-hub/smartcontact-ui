import { Component, computed, inject, model, signal } from '@angular/core';
import { Router } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { FACTORY_AGENT_DEFAULTS } from '@features/admin/agents/data/agents-data';

import { Selector, Texto } from '@app/comun/piezas';
import { Gente, PAPELES, type Papel } from '@app/core/gente';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

/** Cuatro datos y a trabajar. Lo demás nace con lo que lleva casi todo el mundo y se cambia en su ficha. */
@Component({
  selector: 'app-alta',
  imports: [HlmDialogImports, HlmButton, HlmFieldImports, HlmInputImports, HlmRadioGroupImports, Selector, Texto],
  template: `
    <hlm-dialog [state]="abierta() ? 'open' : 'closed'" (stateChanged)="abierta.set($event === 'open')">
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-md">
        <hlm-dialog-header><h2 hlmDialogTitle>Dar de alta</h2><p hlmDialogDescription>Recibe un correo para entrar. Lo demás se puede cambiar luego en su ficha.</p></hlm-dialog-header>
        <form class="grid gap-4" (submit)="$event.preventDefault(); crea()">
          <div hlmField><label hlmFieldLabel for="a-nombre">Nombre y apellido</label><input hlmInput id="a-nombre" [(appTexto)]="nombre" autocomplete="off" /></div>
          <div hlmField>
            <label hlmFieldLabel for="a-correo">Correo</label>
            <input hlmInput id="a-correo" type="email" [(appTexto)]="correo" autocomplete="off" [attr.aria-invalid]="repetido() || null" aria-describedby="a-correo-ayuda" />
            @if (repetido()) { <p id="a-correo-ayuda" class="text-destructive text-sm">Ya hay alguien con ese correo</p> }
          </div>
          <fieldset class="grid gap-2">
            <legend class="mb-2 text-sm font-medium">Qué hará</legend>
            <hlm-radio-group [value]="papel()" (valueChange)="papel.set($any($event))" class="gap-1">
              @for (p of papeles; track p.id) {
                <label class="hover:bg-muted/60 has-data-checked:bg-muted flex cursor-pointer items-start gap-3 rounded-lg p-3"><hlm-radio [value]="p.id" class="mt-0.5"><hlm-radio-indicator indicator /></hlm-radio><span class="grid"><span class="text-sm font-medium">{{ p.nombre }}</span><span class="text-muted-foreground text-sm">{{ p.ayuda }}</span></span></label>
              }
            </hlm-radio-group>
          </fieldset>
          @if (papel() === 'atiende') { <div hlmField><label hlmFieldLabel for="a-cola">En qué grupo empieza</label><app-select id="a-cola" [opciones]="colas()" [(valor)]="cola" /></div> }
          <hlm-dialog-footer><button hlmBtn type="button" variant="outline" (click)="abierta.set(false)">Cancelar</button><button hlmBtn type="submit" [disabled]="!valido()">Dar de alta</button></hlm-dialog-footer>
        </form>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class Alta {
  readonly abierta = model(false);
  private readonly gente = inject(Gente);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly nombre = signal('');
  protected readonly correo = signal('');
  protected readonly papel = signal<Papel>('atiende');
  protected readonly cola = signal<number | null>(1);
  protected readonly papeles = (Object.keys(PAPELES) as Papel[]).map((id) => ({ id, ...PAPELES[id] }));
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name })));
  protected readonly repetido = computed(() => !!this.correo().trim() && this.gente.todas().some((p) => p.correo.toLowerCase() === this.correo().trim().toLowerCase()));
  protected readonly valido = computed(() => this.nombre().trim().length > 2 && /.+@.+\..+/.test(this.correo()) && !this.repetido());

  protected crea(): void {
    if (!this.valido() || !this.abierta()) return;
    const name = this.nombre().trim();
    const email = this.correo().trim();
    let clave: string;
    if (this.papel() === 'atiende') {
      const colaId = this.cola() ?? 1;
      const a = this.gente.agentes.addAgent({
        name, email, extension: String(200 + this.mundo.personas().length + 1), extensionType: 'webrtc', agentType: 'normal', status: 'active', presenceStatus: 'desconectado',
        permissions: FACTORY_AGENT_DEFAULTS.permissions, pickupType: 'auto', labels: [], teams: [],
      } as Parameters<typeof this.gente.agentes.addAgent>[0]);
      this.mundo.ponerColas(a.id, [colaId]);
      clave = String(a.id);
      this.historial.registra('Equipo', `Dio de alta a ${name}`, () => { this.mundo.ponerColas(a.id, []); this.gente.agentes.deleteAgent(a.id); }, this.mundo.nombreDeCola(colaId));
    } else {
      const u = this.gente.usuarios.addUser({ ...this.gente.usuarios.users()[0], name, email, type: Gente.tipoDe(this.papel()) });
      clave = `u${u.id}`;
      this.historial.registra('Equipo', `Dio de alta a ${name}`, () => this.gente.usuarios.deleteUser(u.id), PAPELES[this.papel()].nombre);
    }
    this.abierta.set(false);
    this.nombre.set('');
    this.correo.set('');
    void this.router.navigate(['/equipo', clave]);
  }
}
