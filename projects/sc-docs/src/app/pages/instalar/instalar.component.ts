import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ScSkeletonComponent } from '@smartcontact-hub/components';

import { CabeceraComponent } from '../../shared/cabecera.component';
import { StorySnippetComponent } from '../../storybook';
import { GuiaInstalar, RELEASES, guiaInstalar } from './instalar.core.mjs';

/** Un trozo de una frase de la guía: texto llano o `código`. */
interface Trozo {
  readonly codigo: boolean;
  readonly texto: string;
}

/** Lo que la cabecera dice mientras llega la versión: la frase no depende de ella. */
const GUIA_SIN_VERSION = guiaInstalar({ version: '', peers: {} });

/**
 * «Instalar» (`/components/instalar`): cómo llevar el DS a una app Angular, en cuatro pasos y con lo que suele fallar.
 *
 * Nada se escribe aquí. Los pasos salen de `instalar.core.mjs`, la misma fuente que la ficha para la IA
 * (`ia/instalar.md`, de `scripts/docs-ia.mjs`): la página y el asistente dicen lo mismo. La versión y lo que la app tiene
 * que traer llegan en `components/_instalar.json`, que `docs:ia` escribe en cada build desde el CHANGELOG y el
 * `package.json` del paquete: la guía nunca enseña una versión que no se puede instalar.
 */
@Component({
  selector: 'app-instalar',
  imports: [CabeceraComponent, NgTemplateOutlet, ScSkeletonComponent, StorySnippetComponent],
  templateUrl: './instalar.component.html',
  styleUrl: './instalar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InstalarComponent {
  protected readonly cabecera = GUIA_SIN_VERSION;
  protected readonly releases = RELEASES;

  private readonly datos = signal<{ version: string; peers: Record<string, string> } | null>(null);
  /** Distingue «aún cargando» de «no se pudo»: unos pasos vacíos parecerían que no hay nada que hacer. */
  protected readonly fallo = signal(false);

  protected readonly guia = computed<GuiaInstalar | null>(() => {
    const d = this.datos();
    return d ? guiaInstalar(d) : null;
  });

  constructor() {
    fetch('/components/_instalar.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { version?: string; peers?: Record<string, string> }) =>
        d.version ? this.datos.set({ version: d.version, peers: d.peers ?? {} }) : this.fallo.set(true),
      )
      .catch(() => this.fallo.set(true));
  }

  /** «Instala `x` y `y`» → texto y código por separado: se pintan sin `innerHTML`. */
  protected trozos(frase: string): readonly Trozo[] {
    return frase.split('`').map((texto, i) => ({ codigo: i % 2 === 1, texto }));
  }
}
