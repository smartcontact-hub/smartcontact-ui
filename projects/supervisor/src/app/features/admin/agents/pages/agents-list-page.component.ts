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
import { CeldaVaciaComponent, ChannelIconComponent, type LabelColor, ListPageComponent, PresenceAvatarComponent } from '@shared/components';
import {
  type ScColumnCellContext,
  type ScColumnDef,
  ColumnDef,
  ScConfirmService,
  ScEmptyStateComponent as EmptyStateComponent,
  ScGroupPopoverComponent as GroupPopoverComponent,
  ScTagComponent as TagComponent,
} from '@smartcontact-hub/components';
import {
  AGENT_TYPE_LABEL_KEYS,
  Agent,
  CON_PERMISO_CONTRASENAS,
  contrasenaInicial,
  contrasenaNueva,
  EXTENSION_ICONS,
  ExtensionType,
  PRESENCE_LABEL_KEYS,
  PRESENCE_SORT_RANK,
  PRESENCE_TAGS,
  PresenceStatus,
} from '../data/agents-data';
import { AgentsStore } from '../state/agents.store';
import { CHANNEL_FAMILIES, FAMILY_LABEL_KEYS, compareChannels } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { EquiposStore } from '@features/admin/repositories/state/equipos.store';
import { GroupAgentLinksStore } from '@features/admin/services/group-agent-links.store';
import { injectConfirmarBorrado, injectConfirmarBorradoVarios } from '@features/admin/services/confirmar-borrado';
import { Channel } from '@features/admin/services/group-agent-links.types';
import { permittedFamilies } from '@features/admin/services/group-channels.core.mjs';
import { TooltipModule } from 'primeng/tooltip';

/* v2 — schema bumped from a Set<string> to an ordered string[] when the
 * ColumnSelector gained drag-to-reorder + per-column defaultVisible.
 * Older `_v1` caches no longer parse and are silently ignored. */
/* v5 (2026-09-24): columnas nuevas (Email, Teléfono, Grabación), fuera Activación, y el ID detrás del nombre.
 * Una lista guardada no las conoce. Salta la v4, que usó la rama `comparar/fichas` en el mismo origen local. */
/* v6 (2026-10-23): Teléfono y Estado salen de inicio (SISMAC-4060, DD-225). Una lista guardada los seguiría escondiendo:
 * el selector solo añade a lo guardado las columnas que no conoce. */
/* PIN, Contraseña y Regenerar contraseña (DD-285) llegan escondidas: el selector añade a lo guardado las que no conoce con
 * su `defaultVisible`, así que no hace falta otra versión. */
const COLUMN_PREF_KEY = 'sc-agents-columns-v6';

@Component({
  selector: 'sc-agents-list-page',
  imports: [
    TooltipModule,
    CeldaVaciaComponent,
    ButtonComponent,
    TagComponent,
    EmptyStateComponent,
    IconComponent,
    ChannelIconComponent,
    PresenceAvatarComponent,
    GroupPopoverComponent,
    ListPageComponent,
    TranslateModule,
  ],
  templateUrl: './agents-list-page.component.html',
  styleUrl: './agents-list-page.component.scss',
})
export class AgentsListPageComponent {
  private readonly agentsStore = inject(AgentsStore);
  private readonly groupsStore = inject(GroupsStore);
  private readonly equipos = inject(EquiposStore);
  private readonly linksStore = inject(GroupAgentLinksStore);
  private readonly xlsx = inject(XlsxExportService);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();
  private readonly router = inject(Router);
  private readonly confirmarBorrado = injectConfirmarBorrado('agents.delete_dialog.title');
  private readonly confirmarBorradoVarios = injectConfirmarBorradoVarios('agents.delete_dialog.title_bulk');
  private readonly confirmar = inject(ScConfirmService);

  /** Con el permiso de ver contraseñas, la lista ofrece Contraseña y Regenerar contraseña (DD-285). */
  protected readonly conContrasenas = CON_PERMISO_CONTRASENAS;
  /** Las filas con la contraseña a la vista: cada una se enseña con su ojo, y al salir de la lista se olvida. */
  protected readonly contrasenasVisibles = signal<ReadonlySet<number>>(new Set());

  /** CTA "Nuevo agente" proyectado a la TopBar (modelo "todo arriba" S59):
   * la banda de page-header desaparece; identidad → breadcrumb, acción → barra. */
  private readonly topbarActions = viewChild<TemplateRef<unknown>>('topbarActions');

  constructor() {
    useTopbarActions(this.topbarActions);
  }

  /**
   * Por dónde atiende: la unión de las familias de sus enlaces activos (Teléfono, Chat y Email, DD-147), cada una
   * RECORTADA a las que su grupo ofrece hoy, que es como las lee la ficha del grupo (DD-121). Un enlace puede
   * guardar una que su grupo ya no tiene (se la quitaron al grupo, datos de antes) y la lista la pintaba: en el
   * seed, un Email que el agente 18 no atiende en ningún grupo (medido el 2026-09-26).
   */
  protected channelsForAgent(agentId: number): readonly Channel[] {
    const offeredBy = new Map(this.groupsStore.groups().map((g) => [g.id, new Set<Channel>(permittedFamilies(g.channels, this.agentsStore.getAgent(agentId)?.allowedChannels))]));
    const set = new Set<Channel>();
    for (const link of this.linksStore.linksForAgent(agentId)) {
      const offered = offeredBy.get(link.groupId);
      if (!link.active || !offered) continue;
      for (const c of link.channels) if (offered.has(c)) set.add(c);
    }
    return CHANNEL_FAMILIES.filter((c) => set.has(c));
  }

  /** El nombre de una familia, el mismo que en la tabla de agentes del grupo («Chat»: Web Chat y WhatsApp). */
  protected channelLabelKey(channel: Channel): string {
    return FAMILY_LABEL_KEYS[channel];
  }

  /** Derived: group refs for the given agent (id, name, active flag). */
  protected groupsForAgent(
    agentId: number,
  ): readonly { id: number; name: string; active: boolean }[] {
    const byId = new Map(this.groupsStore.groups().map((g) => [g.id, g]));
    return this.linksStore
      .linksForAgent(agentId)
      .map((l) => {
        const g = byId.get(l.groupId);
        return g ? { id: g.id, name: g.name, active: l.active } : null;
      })
      .filter((g): g is { id: number; name: string; active: boolean } => g !== null);
  }

  protected readonly plusIcon = 'add';
  protected readonly emptyIcon = 'headphones';
  protected readonly recordingIcon = 'radio_button_checked';

  protected readonly typeKeys = AGENT_TYPE_LABEL_KEYS;
  protected readonly presenceKeys = PRESENCE_LABEL_KEYS;
  protected readonly agents = this.agentsStore.agents;

  /** Filas marcadas: la lista las pinta, exportar las usa y el clic derecho las elimina; sin barra de lote (DD-215). */
  protected readonly selectedIds = signal<ReadonlySet<number>>(new Set());
  protected readonly columnPrefKey = COLUMN_PREF_KEY;
  protected readonly columnDefs = computed<readonly ColumnDef[]>(() => {
    this.lang(); // cabeceras al día al cambiar de idioma (ver `injectLangChange`)
    /* Lo que sale de inicio es lo que usa todo el mundo, con el teléfono y el estado (SISMAC-4060, DD-225). Opcionales: el
     * ID, que solo usa posventa en sus incidencias, y el tipo, que solo existe en CusCare. */
    return [
      { key: 'name', label: this.translate.instant('agents.table.name'), locked: true },
      { key: 'code', label: this.translate.instant('agents.table.code'), defaultVisible: false },
      { key: 'extension', label: this.translate.instant('agents.table.extension') },
      /* De Voice, como la app de desarrollo (DD-285): escondidas de inicio. Contraseña y Regenerar, solo con su permiso. */
      { key: 'pin', label: this.translate.instant('agents.table.pin'), defaultVisible: false },
      ...(this.conContrasenas
        ? [
            { key: 'password', label: this.translate.instant('agents.table.password'), defaultVisible: false },
            { key: 'regenerate', label: this.translate.instant('agents.table.regenerate'), defaultVisible: false },
          ]
        : []),
      { key: 'email', label: this.translate.instant('agents.table.email') },
      { key: 'phone', label: this.translate.instant('agents.table.phone') },
      { key: 'channels', label: this.translate.instant('agents.table.channels') },
      { key: 'type', label: this.translate.instant('agents.table.type'), defaultVisible: false },
      { key: 'presence', label: this.translate.instant('agents.table.presence') },
      { key: 'recording', label: this.translate.instant('agents.table.recording') },
      { key: 'groups', label: this.translate.instant('agents.table.groups') },
      // Las marcas para filtrar (revisión de agentes del 2026-10-09): en Voice, la columna con la que filtran.
      { key: 'teams', label: this.translate.instant('repositories.equipos.title') },
    ];
  });

  /** Los equipos de cada uno, por su nombre (Repositorios › Equipos). */
  private readonly teamNames = computed(() => new Map(this.equipos.items().map((g) => [g.id, g.name])));

  protected teamsOf(agent: Agent): string {
    const names = this.teamNames();
    return (agent.teams ?? []).flatMap((id) => names.get(id) ?? []).join(', ');
  }

  /* ── La tabla, ahora `sc-datatable` ───────────────────────────────────
   * Las nueve celdas son composiciones propias de la página (avatar +
   * renombrado inline, chips de canal, selector de presencia, kebab…), así
   * que todas van por `cellTemplate`: el DS no conoce el tipo `Agent` ni
   * tiene por qué.
   *
   * `columns` es un `computed()` que LEE los `viewChild` a propósito. Esos
   * `TemplateRef` resuelven tarde, y una lista construida en el campo se
   * quedaría con `cellTemplate: undefined` para siempre — la tabla pintaría
   * `row[field]` en crudo. Al ser computed, se recalcula en cuanto resuelven.
   *
   * El `field` de cada columna es EL MISMO `key` que usa el `columnDefs` del
   * `sc-column-selector`: es lo que casa `[visibleColumns]` con el selector
   * (y lo que hay persistido en `sc-agents-columns-v6`).
   */
  private readonly codeTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('codeTpl');
  private readonly nameTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('nameTpl');
  private readonly extensionTpl =
    viewChild<TemplateRef<ScColumnCellContext<Agent>>>('extensionTpl');
  private readonly pinTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('pinTpl');
  private readonly passwordTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('passwordTpl');
  private readonly regenerateTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('regenerateTpl');
  private readonly emailTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('emailTpl');
  private readonly phoneTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('phoneTpl');
  private readonly channelsTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('channelsTpl');
  private readonly typeTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('typeTpl');
  private readonly presenceTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('presenceTpl');
  private readonly recordingTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('recordingTpl');
  private readonly groupsTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('groupsTpl');
  private readonly teamsTpl = viewChild<TemplateRef<ScColumnCellContext<Agent>>>('teamsTpl');

  protected readonly columns = computed<readonly ScColumnDef<Agent>[]>(() => {
    this.lang(); // cabeceras al día al cambiar de idioma (ver `injectLangChange`)
    /* Anchos MEDIDOS del dato más largo de cada columna corta en los cuatro idiomas. El nombre crece hasta 24rem y, en
     * una tabla más ancha, el sobrante va a la columna del «⋮» (DD-187 §7, en `sc-list-page`); la tabla lleva
     * `tableMinWidth`, así que por debajo se desplaza en vez de cortar. Todas llevan
     * ancho en rem, también las opcionales: `sc-list-page` descuenta las ocultas del ancho mínimo. */
    return [
      {
        field: 'name',
        skeleton: 'avatar',
        header: this.translate.instant('agents.table.name'),
        sortable: true,
        cellTemplate: this.nameTpl(),
      },
      {
        // Detrás del nombre y opcional: es un código que solo usa posventa. Antes iba el primero.
        field: 'code',
        header: this.translate.instant('agents.table.code'),
        sortable: true,
        cellTemplate: this.codeTpl(),
        width: '6rem',
      },
      {
        field: 'extension',
        header: this.translate.instant('agents.table.extension'),
        sortable: true,
        cellTemplate: this.extensionTpl(),
        width: '7.5rem',
      },
      {
        field: 'pin',
        header: this.translate.instant('agents.table.pin'),
        sortable: true,
        cellTemplate: this.pinTpl(),
        width: '5rem',
      },
      ...(this.conContrasenas
        ? [
            {
              // Diez caracteres en monoespaciada (10 × 8,4) y el ojo (28) con su hueco (7): 119 px de dato.
              field: 'password',
              header: this.translate.instant('agents.table.password'),
              cellTemplate: this.passwordTpl(),
              stopRowClick: true,
              width: '10.5rem',
            },
            {
              // La cabecera, «Regenerar contraseña», es lo más ancho de la columna (en francés, «Régénérer le mot de passe»).
              field: 'regenerate',
              header: this.translate.instant('agents.table.regenerate'),
              cellTemplate: this.regenerateTpl(),
              stopRowClick: true,
              width: '13rem',
            },
          ]
        : []),
      {
        field: 'email',
        header: this.translate.instant('agents.table.email'),
        sortable: true,
        cellTemplate: this.emailTpl(),
        width: '16.75rem',
      },
      {
        field: 'phone',
        header: this.translate.instant('agents.table.phone'),
        sortable: true,
        cellTemplate: this.phoneTpl(),
        width: '8rem',
      },
      {
        field: 'channels',
        header: this.translate.instant('agents.table.channels'),
        sortable: true,
        cellTemplate: this.channelsTpl(),
        /* Tres familias: 48 px de glifos + 21 de huecos + 28 de relleno de celda (DD-147). Desde que se ordena
         * (2026-10-06) manda la cabecera con su flecha: «Channels», 111 px (medido a 1440). */
        width: '7.25rem',
      },
      {
        // `field: 'type'` no existe en `Agent` (la propiedad es `agentType`), así
        // que el orden client-side de p-table sobre esta columna compara
        // undefined con undefined: es un no-op estable. Quien ordena de verdad es
        // `compareAgents`, que sí sabe leer `agentType`. El `field` no se puede
        // renombrar: es la identidad de la columna para el selector y lo que hay
        // guardado en localStorage.
        field: 'type',
        skeleton: 'tag',
        header: this.translate.instant('agents.table.type'),
        sortable: true,
        cellTemplate: this.typeTpl(),
        width: '9rem',
      },
      {
        field: 'presence',
        skeleton: 'tag',
        header: this.translate.instant('agents.table.presence'),
        // De más a menos disponible (`PRESENCE_SORT_RANK`, SISMAC-4060). Hasta DD-225 era la única que no se ordenaba (DD-180).
        sortable: true,
        cellTemplate: this.presenceTpl(),
        /* «Post-conversando» (122) + punto (7) + hueco (7) = 136 px de dato; con 10rem quedaban 132 (2026-09-24). */
        width: '10.25rem',
      },
      {
        field: 'recording',
        header: this.translate.instant('agents.table.recording'),
        sortable: true,
        cellTemplate: this.recordingTpl(),
        /* La cabecera en francés, «Enregistrement», con su flecha de orden. Con 9,5rem le sobraban 1,5 px en macOS y en el CI
         * se salía 1 (las letras pintan más anchas en Linux): 4 px de margen, como las demás (2026-10-06). */
        width: '9.75rem',
      },
      {
        field: 'groups',
        header: this.translate.instant('agents.table.groups'),
        sortable: true,
        // La cifra, de mayor a menor al primer clic, como «Agentes» en la lista de grupos (SISMAC-4060, DD-225).
        defaultSortOrder: -1,
        cellTemplate: this.groupsTpl(),
        /* La cabecera con su flecha: «Groupes», 105 px (medido a 1440, 2026-10-06). */
        width: '6.875rem',
      },
      {
        field: 'teams',
        header: this.translate.instant('repositories.equipos.title'),
        sortable: true,
        cellTemplate: this.teamsTpl(),
        /* «Groupes d'agents» con su flecha; los nombres largos se cortan con «…» y su `title`. */
        width: '11rem',
      },
    ];
  });

  /**
   * Qué filas casan con la búsqueda (la consulta llega ya en minúsculas): cualquier campo de texto de la tabla, se
   * vea o no su columna, con los rótulos en el idioma de la pantalla (2026-09-24). Los iconos (canales, tipo de
   * extensión) y lo que solo sale al pasar el ratón
   * (los grupos) no cuentan: casaría una fila sin que se viera por qué.
   */
  protected readonly matchesSearch = (a: Agent, q: string): boolean =>
    [
      a.name,
      a.code,
      a.extension,
      a.email,
      a.phone,
      this.translate.instant(this.typeKeys[a.agentType]),
      a.presenceStatus ? this.translate.instant(this.presenceKeys[a.presenceStatus]) : undefined,
      this.teamsOf(a),
    ].some((value) => value?.toLowerCase().includes(q) ?? false);

  /* El orden lo resuelve ESTA página y no la tabla: `type` se ordena por `agentType` (no hay `row.type`) y `name`
   * compara con locale 'es'. Devuelve el orden ascendente; la dirección la pone la lista. */
  protected readonly compareAgents = (a: Agent, b: Agent, field: string): number => {
    switch (field) {
      case 'name':
        return a.name.localeCompare(b.name, 'es');
      case 'code':
        return a.code.localeCompare(b.code);
      case 'extension':
        return a.extension.localeCompare(b.extension);
      case 'pin':
        return (a.pin ?? '').localeCompare(b.pin ?? '');
      case 'email':
        return (a.email ?? '').localeCompare(b.email ?? '');
      case 'phone':
        return (a.phone ?? '').localeCompare(b.phone ?? '');
      case 'type':
        return a.agentType.localeCompare(b.agentType);
      case 'recording':
        return Number(a.permissions.recording) - Number(b.permissions.recording);
      case 'channels':
        return compareChannels(this.channelsForAgent(a.id), this.channelsForAgent(b.id), CHANNEL_FAMILIES);
      case 'presence':
        return this.comparePresence(a.presenceStatus, b.presenceStatus);
      case 'groups':
        return this.groupsForAgent(a.id).length - this.groupsForAgent(b.id).length;
      case 'teams':
        return this.teamsOf(a).localeCompare(this.teamsOf(b), 'es');
      default:
        return 0;
    }
  };


  /** El estado, por su puesto (`PRESENCE_SORT_RANK`); los personalizados, entre ellos por su nombre. Sin estado, al final. */
  private comparePresence(a: PresenceStatus | undefined, b: PresenceStatus | undefined): number {
    const rank = (p: PresenceStatus | undefined) => (p ? PRESENCE_SORT_RANK[p] : Number.MAX_SAFE_INTEGER);
    const name = (p: PresenceStatus | undefined) => (p ? this.translate.instant(this.presenceKeys[p]) : '');
    return rank(a) - rank(b) || name(a).localeCompare(name(b), this.translate.getCurrentLang());
  }

  /**
   * Clave i18n del tipo de agente. Es un método y no un indexado en plantilla
   * porque el contexto de `<ng-template let-agent>` es `any`, y `typeKeys[any]`
   * sobre un `Record<AgentType, string>` es un índice implícitamente `any` que
   * el AOT rechaza (TS7053). Con la fila dentro de un `@for` tipado no pasaba.
   */
  protected typeLabelKey(agent: Agent): string {
    return this.typeKeys[agent.agentType];
  }

  protected onCreateClick(): void {
    void this.router.navigateByUrl('/admin/agentes/crear');
  }

  /** Abrir la ficha, con la fila o con «Editar», entra por General, la primera de su índice (DD-213). Hasta
   *  entonces entraba por Grupos asignados (DD-122). */
  protected onRowOpen(agent: Agent): void {
    void this.router.navigate(['/admin/agentes/editar', agent.id]);
  }

  /** La cifra de grupos lleva a donde se cambian, «Grupos asignados» de su ficha (DD-159, DD-213). */
  protected openGroups(agent: Agent): void {
    void this.router.navigate(['/admin/agentes/editar', agent.id], { queryParams: { seccion: 'grupos' } });
  }

  /** Menú de cada fila: el mismo con «⋮» y con clic derecho (lo abre la lista). */
  protected readonly rowMenu = (agent: Agent): MenuItem[] => this.buildMenuItems(agent);

  private buildMenuItems(agent: Agent): MenuItem[] {
    return [
      {
        label: this.translate.instant('common.edit'),
        icon: 'sc-icon-font sc-icon-font--edit',
        command: () => this.onRowEdit(agent),
      },
      {
        label: this.translate.instant('common.duplicate'),
        icon: 'sc-icon-font sc-icon-font--content_copy',
        command: () => this.onRowDuplicate(agent),
      },
      { separator: true },
      {
        // Sin puntos suspensivos: lleva a una confirmación simple, no a la puerta tecleada (DD-215).
        label: this.translate.instant('common.delete'),
        icon: 'sc-icon-font sc-icon-font--delete',
        styleClass: 'sc-menu-item--danger',
        command: () => void this.onRowDelete(agent),
      },
    ];
  }

  protected onRowEdit(agent: Agent): void {
    this.onRowOpen(agent);
  }

  protected onRowDuplicate(agent: Agent): void {
    // Navega al form de creación con el source precargado en memoria.
    // El form-page detecta `?seedFromId` y precarga los campos copiables
    // (todos excepto los unique: name, email, extension, pin).
    // Si el usuario abandona sin guardar, no queda nada persistido — los
    // borradores amarillos en la lista se eliminaron en S47 (DD#XX).
    void this.router.navigate(['/admin/agentes/crear'], {
      queryParams: { seedFromId: agent.id },
    });
  }

  /** Borrar: la confirmación simple del DS (DD-215); al aceptar, fuera el agente y sus enlaces, y el toast. */
  protected async onRowDelete(agent: Agent): Promise<void> {
    if (!(await this.confirmarBorrado(agent.name))) return;
    this.agentsStore.deleteAgent(agent.id);
    this.linksStore.removeAgent(agent.id);
    this.resultado.contar(this.translate.instant('agents.toasts.deleted_single', { name: agent.name }));
  }

  /**
   * Con varios marcados, el clic derecho sobre uno de ellos ofrece solo «Eliminar», como en la lista de grupos
   * (SISMAC-4060, DD-225): editar varios a la vez queda para otra fase (DD-215).
   */
  protected readonly selectionMenu = (agents: readonly Agent[]): MenuItem[] => [
    {
      label: this.translate.instant('common.delete_count', { count: agents.length }),
      icon: 'sc-icon-font sc-icon-font--delete',
      styleClass: 'sc-menu-item--danger',
      command: () => void this.onBulkDelete(agents),
    },
  ];

  /** Eliminar los marcados: la misma confirmación, con su cifra; fuera los agentes, sus enlaces y la selección. */
  protected async onBulkDelete(agents: readonly Agent[]): Promise<void> {
    if (!(await this.confirmarBorradoVarios(agents.length))) return;
    this.agentsStore.deleteAgents(agents.map((a) => a.id));
    for (const agent of agents) this.linksStore.removeAgent(agent.id);
    this.selectedIds.set(new Set());
    this.resultado.contar(this.translate.instant('agents.toasts.deleted_bulk', { count: agents.length }));
  }



  protected presenceLabelKey(presence: PresenceStatus): string {
    return this.presenceKeys[presence];
  }

  protected presenceLabelColor(presence: PresenceStatus): LabelColor | null {
    const tag = PRESENCE_TAGS[presence];
    return 'labelColor' in tag ? tag.labelColor : null;
  }

  protected presenceBordered(presence: PresenceStatus): boolean {
    const tag = PRESENCE_TAGS[presence];
    return !('bordered' in tag) || tag.bordered !== false;
  }

  protected presenceSeverity(presence: PresenceStatus): 'secondary' {
    const tag = PRESENCE_TAGS[presence];
    return 'severity' in tag ? tag.severity : 'secondary';
  }

  protected extensionIcon(type: ExtensionType): string {
    return EXTENSION_ICONS[type];
  }

  /** La contraseña de un agente: la regenerada o, si no, la de la semilla. */
  protected contrasena(agent: Agent): string {
    return agent.password ?? contrasenaInicial(agent.id);
  }

  protected contrasenaVisible(agent: Agent): boolean {
    return this.contrasenasVisibles().has(agent.id);
  }

  protected alternarContrasena(agent: Agent): void {
    this.contrasenasVisibles.update((visibles) => {
      const next = new Set(visibles);
      if (!next.delete(agent.id)) next.add(agent.id);
      return next;
    });
  }

  /**
   * Regenerar pregunta en un globo pegado al botón (como «Expirar contraseña» en la ficha): la de ahora deja de valer y no
   * se puede deshacer. Hecho, la nueva queda a la vista en su fila y lo cuenta el toast (DD-285).
   */
  protected async regenerarContrasena(agent: Agent, event: MouseEvent): Promise<void> {
    const ok = await this.confirmar.request({
      title: this.translate.instant('agents.password.regenerate_title', { name: agent.name }),
      body: this.translate.instant('agents.password.regenerate_body'),
      acceptLabel: this.translate.instant('agents.password.regenerate'),
      rejectLabel: this.translate.instant('common.cancel'),
      acceptTone: 'danger',
      target: event.currentTarget ?? event.target,
    });
    if (!ok) return;
    this.agentsStore.updateAgent(agent.id, { password: contrasenaNueva() });
    this.contrasenasVisibles.update((visibles) => new Set(visibles).add(agent.id));
    this.resultado.contar(this.translate.instant('agents.toasts.password_regenerated', { name: agent.name }));
  }

  /**
   * Lo que se ve, como se ve (DD-284, que enmienda DD-225 §10): las columnas a la vista en su orden y las filas en el de la
   * tabla. La extensión da dos columnas, su número y su tipo, que la celda dice con el icono; los canales, por su nombre.
   */
  protected onExport(peticion: PeticionDeExportar<Agent>): void {
    const t = (key: string): string => this.translate.instant(key);
    const celdas: CeldasExportadas<Agent> = {
      name: [{ cabecera: t('agents.export.name'), valor: (a) => a.name }],
      code: [{ cabecera: t('agents.export.code'), valor: (a) => a.code }],
      extension: [
        { cabecera: t('agents.export.extension'), valor: (a) => a.extension },
        { cabecera: t('agents.export.extension_type'), valor: (a) => t(`agents.ext_kind.${a.extensionType}`) },
      ],
      // La contraseña no sale nunca en el Excel, aunque se vea, y Regenerar es una acción (DD-285).
      pin: [{ cabecera: t('agents.export.pin'), valor: (a) => a.pin ?? '' }],
      email: [{ cabecera: t('agents.export.email'), valor: (a) => a.email ?? '' }],
      phone: [{ cabecera: t('agents.export.phone'), valor: (a) => a.phone ?? '' }],
      channels: [
        {
          cabecera: t('agents.export.channels'),
          valor: (a) =>
            this.channelsForAgent(a.id)
              .map((c) => t(FAMILY_LABEL_KEYS[c]))
              .join(', '),
        },
      ],
      type: [{ cabecera: t('agents.export.type'), valor: (a) => t(this.typeKeys[a.agentType]) }],
      presence: [{ cabecera: t('agents.export.status'), valor: (a) => (a.presenceStatus ? t(this.presenceKeys[a.presenceStatus]) : '') }],
      recording: [{ cabecera: t('agents.export.recording'), valor: (a) => t(a.permissions.recording ? 'common.yes' : 'common.no') }],
      groups: [
        {
          cabecera: t('agents.export.groups'),
          valor: (a) =>
            this.groupsForAgent(a.id)
              .map((g) => g.name)
              .join(', '),
        },
      ],
      teams: [{ cabecera: t('repositories.equipos.title'), valor: (a) => this.teamsOf(a) }],
    };
    const cuantos = peticion.filas.length;
    this.xlsx.export({
      ...hojaComoSeVe(peticion, celdas),
      sheetName: t('agents.export.sheet'),
      filePrefix: 'agentes',
      resultado: this.translate.instant(cuantos === 1 ? 'agents.toasts.exported_one' : 'agents.toasts.exported', { count: cuantos }),
    });
  }
}
