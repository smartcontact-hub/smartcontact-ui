import {
  Component,
  computed,
  inject,
  signal,
  type TemplateRef,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { type MenuItem } from 'primeng/api';
import { ScIconComponent as IconComponent } from '@smartcontact-hub/icons';
import { ScButtonComponent as ButtonComponent } from '@smartcontact-hub/components';

import { type CeldasExportadas, hojaComoSeVe, type PeticionDeExportar, ResultadoAccionService, XlsxExportService } from '@core/services';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { injectLangChange } from '@core/utils/lang-change';

import { CeldaVaciaComponent, IllustratedAvatarComponent, ListPageComponent } from '@shared/components';
import {
  ColumnDef,
  type ScColumnCellContext,
  type ScColumnDef,
  ScEmptyStateComponent as EmptyStateComponent,
  ScInlineRenameCellComponent as InlineRenameCellComponent,
  ScTagComponent as TagComponent,
} from '@smartcontact-hub/components';
import { USER_TYPE_LABEL_KEYS, USER_TYPES, User, UserType } from '../data/users-data';
import { UsersStore } from '../state/users.store';
import { TooltipModule } from 'primeng/tooltip';
import { injectBorradoSimple } from '@features/admin/services/confirmar-borrado';

const COLUMN_PREF_KEY = 'sc-users-columns-v1';

@Component({
  selector: 'sc-users-list-page',
  imports: [
    TooltipModule,
    CeldaVaciaComponent,
    ButtonComponent,
    EmptyStateComponent,
    IconComponent,
    InlineRenameCellComponent,
    IllustratedAvatarComponent,
    ListPageComponent,
    TagComponent,
    TranslateModule,
  ],
  templateUrl: './users-list-page.component.html',
  styleUrl: './users-list-page.component.scss',
})
export class UsersListPageComponent {
  private readonly usersStore = inject(UsersStore);
  private readonly xlsx = inject(XlsxExportService);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();
  private readonly router = inject(Router);

  /** CTA proyectado a la TopBar (modelo "todo arriba" S59): la banda de
   * page-header desaparece; identidad → breadcrumb, acción → barra. */
  private readonly topbarActions = viewChild<TemplateRef<unknown>>('topbarActions');

  constructor() {
    useTopbarActions(this.topbarActions);
  }

  protected readonly plusIcon = 'add';
  protected readonly emptyIcon = 'person';

  protected readonly typeLabelKeys = USER_TYPE_LABEL_KEYS;
  protected readonly users = this.usersStore.users;

  /**
   * Translated user-type label table — built once on init so the filter
   * can do `O(1)` map lookups instead of calling `translate.instant()`
   * inside `.filter()` (per-row, per-keystroke). Language is static
   * (`'es'`) at runtime so the cache doesn't need an invalidation hook;
   * revisit if a runtime language switcher is ever added.
   */
  private readonly translatedTypeLabels = (() => {
    const map = new Map<UserType, string>();
    for (const t of USER_TYPES) {
      map.set(t, this.translate.instant(this.typeLabelKeys[t]));
    }
    return map;
  })();

  /** Selección: la lista la marca; de ella cuelga el borrado de varios (DD-227). */
  protected readonly selectedIds = signal<ReadonlySet<User['id']>>(new Set());
  protected readonly deleteTarget = signal<readonly User[] | null>(null);
  private readonly borradoSimple = injectBorradoSimple<User>({
    target: this.deleteTarget,
    titleKey: 'users.delete_dialog.title',
    titleBulkKey: 'users.delete_dialog.title_bulk',
    params: (u) => ({ name: u[0]!.name, count: u.length }),
    accept: () => this.confirmDelete(null),
    cancel: () => this.cancelDelete(),
  });
  protected readonly renamingId = signal<number | null>(null);
  protected readonly columnPrefKey = COLUMN_PREF_KEY;

  protected readonly columnDefs = computed<readonly ColumnDef[]>(() => {
    this.lang(); // cabeceras al día al cambiar de idioma (ver `injectLangChange`)
    return [
      { key: 'name', label: this.translate.instant('users.table.name'), locked: true },
      { key: 'email', label: this.translate.instant('users.table.email') },
      { key: 'identifier', label: this.translate.instant('users.table.identifier') },
      { key: 'type', label: this.translate.instant('users.table.type') },
      { key: 'status', label: this.translate.instant('users.table.status') },
    ];
  });

  /** Qué filas casan con la búsqueda (la consulta llega ya en minúsculas). */
  protected readonly matchesSearch = (u: User, q: string): boolean =>
    u.name.toLowerCase().includes(q) ||
    u.email.toLowerCase().includes(q) ||
    u.identifier.toLowerCase().includes(q) ||
    (this.translatedTypeLabels.get(u.type) ?? '').toLowerCase().includes(q);

  protected typeLabel(type: UserType): string {
    return this.translate.instant(this.typeLabelKeys[type]);
  }

  /* ── La tabla, ahora `sc-datatable` (B4) ──────────────────────────────
   * Las seis celdas son composiciones propias de la página (renombrado
   * inline, pills, kebab) o llevan tipografía propia, así que van todas por
   * `cellTemplate`: el `<td>` lo pinta el DS y una regla encapsulada de esta
   * página no lo alcanzaría.
   *
   * `columns` es un `computed()` que LEE los `viewChild` a propósito. Esos
   * `TemplateRef` resuelven tarde, y una lista construida en el campo se
   * quedaría con `cellTemplate: undefined` para siempre — la tabla pintaría
   * `row[field]` en crudo. Al ser computed, se recalcula en cuanto resuelven.
   */
  private readonly nameTpl = viewChild<TemplateRef<ScColumnCellContext<User>>>('nameTpl');
  private readonly emailTpl = viewChild<TemplateRef<ScColumnCellContext<User>>>('emailTpl');
  private readonly identifierTpl =
    viewChild<TemplateRef<ScColumnCellContext<User>>>('identifierTpl');
  private readonly typeTpl = viewChild<TemplateRef<ScColumnCellContext<User>>>('typeTpl');
  private readonly statusTpl = viewChild<TemplateRef<ScColumnCellContext<User>>>('statusTpl');
  protected readonly columns = computed<readonly ScColumnDef<User>[]>(() => {
    this.lang(); // cabeceras al día al cambiar de idioma (ver `injectLangChange`)
    return [
      {
        field: 'name',
        skeleton: 'avatar',
        header: this.translate.instant('users.table.name'),
        sortable: true,
        cellTemplate: this.nameTpl(),
      },
      {
        field: 'email',
        header: this.translate.instant('users.table.email'),
        sortable: true,
        cellTemplate: this.emailTpl(),
      },
      {
        field: 'identifier',
        header: this.translate.instant('users.table.identifier'),
        sortable: true,
        cellTemplate: this.identifierTpl(),
        /* Anchos MEDIDOS del dato más largo (2026-09-14): Nombre y Email se reparten el resto, y la
         * tabla lleva `tableMinWidth`: por debajo se desplaza en vez de cortar el email. */
        width: '9rem',
      },
      {
        field: 'type',
        skeleton: 'tag',
        header: this.translate.instant('users.table.type'),
        sortable: true,
        cellTemplate: this.typeTpl(),
        /* El tipo más largo de los cuatro idiomas es «Superviseur hors ligne» (DD-132): 131 de texto, 11 del marco
         * de la etiqueta y 28 de la celda, 170 px (medido el 2026-09-28). A 8,5rem se cortaban los dos Supervisor
         * ya en español (DD-102: el dato más largo en los cuatro idiomas). */
        width: '10.75rem',
      },
      {
        field: 'status',
        skeleton: 'tag',
        header: this.translate.instant('users.table.status'),
        sortable: true,
        cellTemplate: this.statusTpl(),
        width: '6.5rem',
      },
    ];
  });

  /** Mientras se renombra una fila, abrirla no hace nada (y no enseña el cursor de mano). */
  protected readonly isOpenable = (user: User): boolean => this.renamingId() !== user.id;

  protected clearSelection(): void {
    this.selectedIds.set(new Set());
  }

  protected onCreateClick(): void {
    void this.router.navigateByUrl('/admin/usuarios/crear');
  }

  /** Abrir la ficha, con la fila o con «Editar», entra por Identidad, la primera de su índice (DD-213). Hasta
   *  entonces entraba por Acceso (DD-122). */
  protected onRowOpen(user: User): void {
    void this.router.navigate(['/admin/usuarios/editar', user.id]);
  }

  /** Menú de cada fila: el mismo con «⋮» y con clic derecho (lo abre la lista). */
  /** Con varios marcados, el clic derecho sobre uno de ellos ofrece solo «Eliminar»: lo mismo que el botón de la barra. */
  protected readonly selectionMenu = (rows: readonly User[]): MenuItem[] => [
    {
      label: this.translate.instant('common.delete_count', { count: rows.length }),
      icon: 'sc-icon-font sc-icon-font--delete',
      styleClass: 'sc-menu-item--danger',
      command: () => this.deleteTarget.set(rows),
    },
  ];

  protected readonly rowMenu = (user: User): MenuItem[] => this.buildMenuItems(user);

  private buildMenuItems(user: User): MenuItem[] {
    return [
      {
        label: this.translate.instant('common.edit'),
        icon: 'sc-icon-font sc-icon-font--edit',
        command: () => this.onRowEdit(user),
      },
      {
        label: this.translate.instant('common.duplicate'),
        icon: 'sc-icon-font sc-icon-font--content_copy',
        command: () => this.onRowDuplicate(user),
      },
      { separator: true },
      {
        // Puntos suspensivos porque lleva a la puerta tecleada, no a un
        // borrado inmediato (C4 del plan): convención de menús de escritorio
        // — "…" significa "esto abre algo antes de hacerlo".
        label: this.translate.instant('common.delete'),
        icon: 'sc-icon-font sc-icon-font--delete',
        styleClass: 'sc-menu-item--danger',
        command: () => this.onRowDelete(user),
      },
    ];
  }

  protected onRowEdit(user: User): void {
    this.onRowOpen(user);
  }

  protected onRowDuplicate(user: User): void {
    // Navega al form de creación con el source precargado vía queryParam.
    // El form-page detecta `?seedFromId` y precarga los campos copiables
    // (todos excepto los unique: name, email, identifier).
    // Si abandona sin guardar, no queda nada persistido (S47 cleanup).
    void this.router.navigate(['/admin/usuarios/crear'], {
      queryParams: { seedFromId: user.id },
    });
  }

  protected onRowDelete(user: User): void {
    this.deleteTarget.set([user]);
  }

  protected onRenameCommit(id: number, value: string): void {
    this.usersStore.updateUser(id, { name: value });
    this.renamingId.set(null);
    // El resultado, en un toast (DD-211 §5).
    this.resultado.contar(this.translate.instant('users.toasts.duplicated', { name: value }));
  }

  protected onRenameCancel(_id: number): void {
    this.renamingId.set(null);
  }

  protected requestDeleteSelection(): void {
    const ids = this.selectedIds();
    const targets = this.users().filter((u) => ids.has(u.id));
    if (targets.length > 0) this.deleteTarget.set(targets);
  }

  protected confirmDelete(remainingIds: readonly number[] | null): void {
    const target = this.deleteTarget();
    if (!target) return;

    let toasted: User[];
    if (remainingIds === null) {
      toasted = [...target];
    } else {
      const idSet = new Set(remainingIds);
      toasted = target.filter((u) => idSet.has(u.id));
    }
    const ids = toasted.map((u) => u.id);

    if (ids.length === 1) {
      this.usersStore.deleteUser(ids[0]!);
      this.resultado.contar(this.translate.instant('users.toasts.deleted_single', { name: toasted[0]!.name, }));
    } else {
      this.usersStore.deleteUsers(ids);
      this.resultado.contar(this.translate.instant('users.toasts.deleted_bulk', { count: ids.length }));
    }

    this.deleteTarget.set(null);
    this.clearSelection();
  }

  protected cancelDelete(): void {
    this.deleteTarget.set(null);
  }

  /** Lo que se ve, como se ve (DD-284): las columnas a la vista en su orden y las filas en el de la tabla. */
  protected onExport(peticion: PeticionDeExportar<User>): void {
    const t = (key: string): string => this.translate.instant(key);
    const celdas: CeldasExportadas<User> = {
      name: [{ cabecera: t('users.export.name'), valor: (u) => u.name }],
      email: [{ cabecera: t('users.export.email'), valor: (u) => u.email }],
      identifier: [{ cabecera: t('users.export.identifier'), valor: (u) => u.identifier }],
      type: [{ cabecera: t('users.export.type'), valor: (u) => this.typeLabel(u.type) }],
      status: [{ cabecera: t('users.export.status'), valor: (u) => t(`users.status.${u.status}`) }],
    };
    this.xlsx.export({
      ...hojaComoSeVe(peticion, celdas),
      sheetName: t('users.export.sheet'),
      filePrefix: 'usuarios',
      resultado: this.translate.instant(peticion.filas.length === 1 ? 'users.toasts.exported_one' : 'users.toasts.exported', {
        count: peticion.filas.length,
      }),
    });
  }

}
