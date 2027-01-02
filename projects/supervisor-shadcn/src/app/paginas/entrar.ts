import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinner } from '@spartan-ng/helm/spinner';

import { Texto } from '@app/comun/piezas';

@Component({
  selector: 'app-entrar',
  imports: [NgIcon, HlmButton, HlmFieldImports, HlmInputImports, HlmInputGroupImports, HlmSpinner, Texto],
  template: `
    <main class="bg-sidebar relative grid min-h-svh place-items-center overflow-hidden p-4">
      <!-- Las dos hebras de la marca, a tamaño de pared. -->
      <svg class="text-sidebar-foreground pointer-events-none absolute inset-0 size-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        @for (i of hebras; track i) {
          <path [attr.d]="'M-60 ' + (60 + i * 16) + 'C 420 ' + (80 + i * 12) + ', 780 ' + (720 - i * 12) + ', ' + '1260 ' + (740 - i * 16)" stroke="var(--sidebar-primary)" [attr.opacity]="0.5 - i * 0.045" />
          <path [attr.d]="'M-60 ' + (740 - i * 16) + 'C 420 ' + (720 - i * 12) + ', 780 ' + (80 + i * 12) + ', ' + '1260 ' + (60 + i * 16)" stroke="currentColor" [attr.opacity]="0.28 - i * 0.025" />
        }
      </svg>
      <div class="bg-background entra relative w-full max-w-sm rounded-2xl p-6 shadow-2xl sm:p-8">
        <div class="mb-8 flex items-center justify-center gap-2.5" role="img" aria-label="Smart Contact"><span class="marca marca-isotipo size-10"></span><span class="marca marca-logotipo h-10 w-[8.4rem]"></span></div>
        @if (paso() === 'entrar') {
          <h1 class="text-xl font-medium tracking-tight">Entra en tu cuenta</h1>
          <button hlmBtn variant="outline" class="mt-6 w-full" (click)="entra()"><img src="/logos/microsoft-logo.svg" width="16" height="16" alt="" />Seguir con Microsoft</button>
          <div class="text-muted-foreground my-5 flex items-center gap-3 text-xs"><span class="bg-border h-px flex-1"></span>o con tu correo<span class="bg-border h-px flex-1"></span></div>
          <form class="grid gap-4" (submit)="$event.preventDefault(); envia()" novalidate>
            <div hlmField><label hlmFieldLabel for="l-cor">Correo</label><input hlmInput id="l-cor" type="email" autocomplete="username" [(appTexto)]="correo" [attr.aria-invalid]="!!fallo() || null" aria-describedby="l-fallo" /></div>
            <div hlmField>
              <div class="flex items-center justify-between"><label hlmFieldLabel for="l-con">Contraseña</label><button type="button" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm text-sm outline-none focus-visible:ring-3" (click)="paso.set('olvido')">La he olvidado</button></div>
              <hlm-input-group><input hlmInputGroupInput id="l-con" [type]="ver() ? 'text' : 'password'" autocomplete="current-password" [(appTexto)]="contrasena" /><hlm-input-group-addon align="inline-end"><button hlmInputGroupButton type="button" size="icon-xs" (click)="ver.set(!ver())" [attr.aria-label]="ver() ? 'Ocultar la contraseña' : 'Ver la contraseña'" [attr.aria-pressed]="ver()"><ng-icon name="lucideEye" /></button></hlm-input-group-addon></hlm-input-group>
            </div>
            <p id="l-fallo" class="text-destructive text-sm empty:hidden" role="alert">{{ fallo() }}</p>
            <button hlmBtn type="submit" class="w-full" [disabled]="yendo()">@if (yendo()) { <hlm-spinner /> }Entrar</button>
          </form>
        } @else {
          <h1 class="text-xl font-medium tracking-tight">{{ paso() === 'olvido' ? 'Contraseña nueva' : 'Mira tu correo' }}</h1>
          @if (paso() === 'olvido') {
            <p class="text-muted-foreground mt-2 text-sm">Te mandamos un enlace para ponerla</p>
            <form class="mt-6 grid gap-4" (submit)="$event.preventDefault(); correoValido() && paso.set('enviado')"><div hlmField><label hlmFieldLabel for="l-olv">Correo</label><input hlmInput id="l-olv" type="email" autocomplete="username" [(appTexto)]="correo" /></div><button hlmBtn type="submit" class="w-full" [disabled]="!correoValido()">Mandar el enlace</button></form>
          } @else { <p class="text-muted-foreground mt-2 text-sm">Si hay una cuenta con {{ correo() }}, el enlace llega en un par de minutos. Mira también en el correo no deseado.</p> }
          <button hlmBtn variant="ghost" class="mt-4 w-full" (click)="paso.set('entrar')"><ng-icon name="lucideArrowLeft" />Volver</button>
        }
      </div>
    </main>
  `,
})
export class Entrar {
  private readonly router = inject(Router);
  protected readonly hebras = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly paso = signal<'entrar' | 'olvido' | 'enviado'>('entrar');
  protected readonly correo = signal('mario.vidal@example.com');
  protected readonly contrasena = signal('');
  protected readonly ver = signal(false);
  protected readonly fallo = signal('');
  protected readonly yendo = signal(false);
  protected readonly correoValido = computed(() => /.+@.+\..+/.test(this.correo().trim()));
  protected envia(): void {
    this.fallo.set(!this.correoValido() ? 'Revisa el correo, le falta algo.' : !this.contrasena() ? 'Escribe tu contraseña. Aquí vale cualquiera.' : '');
    if (!this.fallo()) this.entra();
  }
  protected entra(): void {
    this.yendo.set(true);
    setTimeout(() => void this.router.navigateByUrl('/'), 500);
  }
}
