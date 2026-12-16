import { afterNextRender, Component, computed, DOCUMENT, inject, Injector, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { ScTabsComponent as TabsComponent } from '@smartcontact-hub/components';

import { injectLangChange } from '@core/utils/lang-change';

import { RepoListPageComponent } from '../components/repo-list-page.component';
import type { RepoColumnDef, RepoPageConfig } from '../components/repo-types';
import { type EmailTrigger, EmailTriggersStore, type Mailbox, MailboxesStore } from '../state/emails.store';

type Vista = 'cuentas' | 'triggers';

/** La pestaña en la que se estaba: volver de un editor por la miga («Email») deja la misma, no siempre la primera. */
let ultimaVista: Vista = 'cuentas';

/** Lo que guarda la fecha de una fila (ISO hasta el segundo), como lo lee la columna de fecha de las listas: el día. */
const dia = (iso: string): string => iso.slice(0, 10);

/** Las columnas de Voice (nombre, creación, modificación y, en las cuentas, los emails recibidos), con el formato y el
 *  nombre de las demás listas: la fecha sin la hora, y «Creada» y «Modificada» como la «Modificada» de Agendas,
 *  concordando con lo que se lista (DD-292). */
const columnasCuentas: readonly RepoColumnDef<Mailbox>[] = [
  { key: 'name', labelKey: 'repositories.columns.name', kind: 'text', accessor: (m) => m.name, emphasis: true, sortable: true },
  { key: 'createdAt', labelKey: 'repositories.emails.mailbox.col_created', kind: 'date', width: '9.5rem', accessor: (m) => dia(m.createdAt), sortable: true },
  { key: 'modifiedAt', labelKey: 'repositories.emails.mailbox.col_modified', kind: 'date', width: '9.5rem', accessor: (m) => dia(m.modifiedAt), sortable: true },
  { key: 'totalEmails', labelKey: 'repositories.emails.total', kind: 'count', width: '9rem', accessor: (m) => String(m.totalEmails), sortable: true },
];

const columnasTriggers: readonly RepoColumnDef<EmailTrigger>[] = [
  { key: 'name', labelKey: 'repositories.columns.name', kind: 'text', accessor: (t) => t.name, emphasis: true, sortable: true },
  { key: 'createdAt', labelKey: 'repositories.emails.trigger.col_created', kind: 'date', width: '9.5rem', accessor: (t) => dia(t.createdAt), sortable: true },
  { key: 'modifiedAt', labelKey: 'repositories.emails.trigger.col_modified', kind: 'date', width: '9.5rem', accessor: (t) => dia(t.modifiedAt), sortable: true },
];

/**
 * El repositorio de Email (DD-185): las cuentas de correo y los triggers de la pestaña Emails de Voice, cada uno en su
 * pestaña del DS y con la lista de todos los repositorios (DD-292): buscador, «Acciones», columnas, selección, «⋮» con
 * Editar, Duplicar y Eliminar, la fila que abre su editor y «+ Nueva cuenta de correo» o «+ Nuevo trigger» arriba.
 * Borrar en uso avisa y suelta (DD-252): una cuenta deja sin cuenta a sus triggers, y un trigger sale de las cuentas que
 * lo aplican.
 *
 * Cada pestaña monta su lista: sus columnas, su búsqueda y su selección no se mezclan (las dos cuentan desde el id 1).
 * La pestaña elegida va en la dirección (`?vista=triggers`), para poder enlazarla.
 */
@Component({
  selector: 'sc-emails-page',
  imports: [RepoListPageComponent, TabsComponent],
  template: `
    @if (vista() === 'cuentas') {
      <sc-repo-list-page [config]="cuentas" [store]="mailboxes">
        <sc-tabs scListBeforeToolbar class="emails__pestanas" [ariaLabel]="tabsAria()" [tabs]="pestanas()" [value]="vista()" (valueChange)="elegir($event)" />
      </sc-repo-list-page>
    } @else {
      <sc-repo-list-page [config]="triggersConfig" [store]="triggers">
        <sc-tabs scListBeforeToolbar class="emails__pestanas" [ariaLabel]="tabsAria()" [tabs]="pestanas()" [value]="vista()" (valueChange)="elegir($event)" />
      </sc-repo-list-page>
    }
  `,
  /* Las pestañas eligen qué tabla se ve, y la tabla ocupa el sitio de su panel: de la tira a la barra de la tabla, lo
   * que deja el panel de `p-tabs` en el tema (`tabpanel.padding`, Aura 0.75rem en primeng.dev). `sc-tabs` va sin
   * paneles, así que el hueco lo pone quien pinta debajo. Pegada a la raya de las pestañas, la barra se leía como parte
   * de ellas. */
  styles: `
    .emails__pestanas {
      display: block;
      margin-block-end: var(--sc-cmp-tabs-tabpanel-padding-top);
    }
  `,
})
export class EmailsPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly lang = injectLangChange();
  protected readonly mailboxes = inject(MailboxesStore);
  protected readonly triggers = inject(EmailTriggersStore);

  protected readonly vista = signal<Vista>(this.vistaDeLaRuta() ?? ultimaVista);

  protected readonly tabsAria = computed(() => {
    this.lang();
    return this.translate.instant('repositories.emails.tabs_aria') as string;
  });

  protected readonly pestanas = computed(() => {
    this.lang();
    return [
      { value: 'cuentas', label: this.translate.instant('repositories.emails.mailboxes') as string },
      { value: 'triggers', label: this.translate.instant('repositories.emails.triggers') as string },
    ];
  });

  protected readonly cuentas: RepoPageConfig<Mailbox> = {
    titleKey: 'repositories.emails.title',
    entitySingularKey: 'repositories.emails.mailbox_singular',
    createTitleKey: 'repositories.emails.mailbox.create_title',
    entityPluralKey: 'repositories.emails.mailboxes_plural',
    toastsKey: 'repositories.emails.mailbox.toasts',
    simpleDelete: {
      titleKey: 'repositories.emails.mailbox.delete_dialog.title',
      titleBulkKey: 'repositories.emails.mailbox.delete_dialog.title_bulk',
    },
    icon: 'mail',
    breadcrumbExtraKey: 'repositories.emails.title',
    columns: columnasCuentas,
    fields: [{ key: 'name', labelKey: 'repositories.columns.name', type: 'text', required: true }],
    searchKeys: ['name'],
    filePrefix: 'emails-cuentas',
    sheetNameKey: 'repositories.emails.mailboxes',
    editRoute: '/admin/emails/cuentas',
    // Duplicar, como en los demás repositorios: abre «Nueva cuenta de correo» rellena (DD-234).
    duplicable: true,
    duplicateAsCreate: true,
    columnChoices: true,
    uso: { aviso: (ids) => this.avisoCuentas(ids), soltar: (ids) => this.soltarCuentas(ids) },
  };

  protected readonly triggersConfig: RepoPageConfig<EmailTrigger> = {
    titleKey: 'repositories.emails.title',
    entitySingularKey: 'repositories.emails.trigger_singular',
    createTitleKey: 'repositories.emails.trigger.create_title',
    entityPluralKey: 'repositories.emails.triggers_plural',
    toastsKey: 'repositories.emails.trigger.toasts',
    simpleDelete: {
      titleKey: 'repositories.emails.trigger.delete_dialog.title',
      titleBulkKey: 'repositories.emails.trigger.delete_dialog.title_bulk',
    },
    icon: 'bolt',
    breadcrumbExtraKey: 'repositories.emails.title',
    columns: columnasTriggers,
    fields: [{ key: 'name', labelKey: 'repositories.columns.name', type: 'text', required: true }],
    searchKeys: ['name', 'description'],
    filePrefix: 'emails-triggers',
    sheetNameKey: 'repositories.emails.triggers',
    editRoute: '/admin/emails/triggers',
    duplicable: true,
    duplicateAsCreate: true,
    columnChoices: true,
    uso: { aviso: (ids) => this.avisoTriggers(ids), soltar: (ids) => this.soltarTriggers(ids) },
  };

  /** Cambia de pestaña. La tira se vuelve a montar con su lista, así que el foco, si estaba en ella, vuelve a la elegida. */
  protected elegir(valor: string | number | undefined): void {
    const siguiente: Vista = valor === 'triggers' ? 'triggers' : 'cuentas';
    if (siguiente === this.vista()) return;
    const enLaTira = !!this.document.activeElement?.closest('.sc-tabs');
    ultimaVista = siguiente;
    this.vista.set(siguiente);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { vista: siguiente === 'triggers' ? 'triggers' : null },
      replaceUrl: true,
    });
    if (enLaTira) {
      afterNextRender(() => this.document.querySelector<HTMLElement>('.sc-tabs [role="tab"][aria-selected="true"]')?.focus(), {
        injector: this.injector,
      });
    }
  }

  private vistaDeLaRuta(): Vista | null {
    const v = this.route.snapshot.queryParamMap.get('vista');
    return v === 'triggers' || v === 'cuentas' ? v : null;
  }

  /* ── Borrar en uso (DD-252): quién se queda apuntando a lo que se borra ─────────────────────────────────────────── */

  /** Una cuenta la usan los triggers que cuelgan de ella. */
  private avisoCuentas(ids: readonly number[]): string | null {
    const quitar = new Set(ids);
    const n = this.triggers.items().filter((t) => t.mailboxId !== null && quitar.has(t.mailboxId)).length;
    return n === 0 ? null : this.aviso('mailbox', ids.length, n);
  }

  private soltarCuentas(ids: readonly number[]): void {
    const quitar = new Set(ids);
    for (const t of this.triggers.items()) if (t.mailboxId !== null && quitar.has(t.mailboxId)) this.triggers.updateItem(t.id, { mailboxId: null });
  }

  /** Un trigger lo usan las cuentas que lo tienen marcado. */
  private avisoTriggers(ids: readonly number[]): string | null {
    const quitar = new Set(ids);
    const n = this.mailboxes.items().filter((m) => m.triggerIds.some((id) => quitar.has(id))).length;
    return n === 0 ? null : this.aviso('trigger', ids.length, n);
  }

  private soltarTriggers(ids: readonly number[]): void {
    const quitar = new Set(ids);
    for (const m of this.mailboxes.items()) {
      if (m.triggerIds.some((id) => quitar.has(id))) this.mailboxes.updateItem(m.id, { triggerIds: m.triggerIds.filter((id) => !quitar.has(id)) });
    }
  }

  private aviso(que: 'mailbox' | 'trigger', borrados: number, usos: number): string {
    const clave = `repositories.emails.${que}.${borrados > 1 ? 'in_use_bulk' : 'in_use'}${usos === 1 ? '_one' : ''}`;
    return this.translate.instant(clave, { count: usos }) as string;
  }
}
