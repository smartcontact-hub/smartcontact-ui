import { Component, computed, inject, input, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TooltipModule } from 'primeng/tooltip';
import {
  ScButtonComponent as ButtonComponent,
  ScCheckboxComponent as CheckboxComponent,
  ScFormSectionNavComponent as FormSectionNavComponent,
  type FormNavSection,
  ScInputNumberComponent as InputNumberComponent,
  ScInputTextComponent as InputTextComponent,
  ScMessageComponent,
  ScPasswordComponent as PasswordComponent,
  ScSectionCardComponent as SectionCardComponent,
  ScSelectComponent as SelectComponent,
  ScSubsectionComponent as SubsectionComponent,
} from '@smartcontact-hub/components';

import type { DirtyAware } from '@core/guards';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { injectLangChange } from '@core/utils/lang-change';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { useAndamiajeDeEditor } from '@shared/utils/andamiaje-editor';
import { nombreDeCopia } from '@shared/utils/copy-name';
import { createFormDirtyState } from '@shared/utils/form-dirty-state';

import {
  ahora,
  type EmailAction,
  EmailTriggersStore,
  type MailServer,
  MailboxesStore,
  SERVIDOR_VACIO,
} from '../state/emails.store';
import { ResultadoAccionService, SectionLinksService } from '@core/services';
import { AltaPieComponent } from '@shared/components';
import {
  avisosDelIndice,
  ayudaDeObligatorio,
  dejoElCampo,
  ocasionDeAvisar,
  seccionesDeAlta,
  type AvisoDeFicha,
} from '@shared/utils/alta-secciones';
import { navegacionDeFicha } from '@shared/utils/navegacion-de-ficha';

interface MailboxDraft {
  readonly name: string;
  readonly incoming: MailServer;
  readonly outgoing: MailServer;
  readonly triggerIds: readonly number[];
  readonly defaultAction: EmailAction;
  readonly defaultTarget: string;
}

const VACIO: MailboxDraft = {
  name: '',
  incoming: SERVIDOR_VACIO,
  outgoing: SERVIDOR_VACIO,
  triggerIds: [],
  defaultAction: 'transfer',
  defaultTarget: '',
};

/** Las secciones de la ficha, en el orden de Voice. */
const SECCIONES = {
  general: 'mailbox-section-general',
  incoming: 'mailbox-section-incoming',
  outgoing: 'mailbox-section-outgoing',
  triggers: 'mailbox-section-triggers',
  action: 'mailbox-section-action',
} as const;

/** De qué sección es cada campo, para marcar en el índice las que tienen cambios sin guardar (DD-122). */
const SECCION_DEL_CAMPO: Readonly<Record<keyof MailboxDraft, string>> = {
  name: SECCIONES.general,
  incoming: SECCIONES.incoming,
  outgoing: SECCIONES.outgoing,
  triggerIds: SECCIONES.triggers,
  defaultAction: SECCIONES.action,
  defaultTarget: SECCIONES.action,
};

/**
 * El editor de una cuenta de correo (repositorio de Email, DD-185), con las secciones de Voice: General (el nombre), los
 * datos del correo entrante y del saliente (cada uno con su prueba), los triggers que se le aplican y la acción por
 * defecto. Cada sección con el cuerpo del molde de Agendas (DD-292): `surface="subtle"` con su `sc-subsection`; Guardar y
 * «Descartar cambios» en la barra de arriba, Guardar apagado mientras falte algo y con el motivo en su tooltip (DD-219).
 *
 * CON ÍNDICE (rama experimental): el molde de las fichas (DD-122, DD-170), como Tipificaciones. El nombre y el índice a
 * la izquierda y una sección a la vista, con su `?seccion=` al editar y «Atrás» y «Siguiente» en el alta (DD-143, DD-280).
 */
@Component({
  selector: 'sc-email-cuenta-editor-page',
  imports: [
    AltaPieComponent,
    ButtonComponent,
    CheckboxComponent,
    FormSectionNavComponent,
    InputNumberComponent,
    InputTextComponent,
    NgTemplateOutlet,
    PasswordComponent,
    SectionCardComponent,
    SelectComponent,
    SubsectionComponent,
    TooltipModule,
    TranslateModule,
    ScMessageComponent,
  ],
  templateUrl: './email-cuenta-editor-page.component.html',
  styleUrl: './email-editor-page.scss',
})
export class EmailCuentaEditorPageComponent implements DirtyAware, OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(MailboxesStore);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();
  protected readonly triggers = inject(EmailTriggersStore);
  private readonly groups = inject(GroupsStore);
  private readonly sectionLinks = inject(SectionLinksService);

  private readonly topbarActions = viewChild<TemplateRef<unknown>>('topbarActions');

  constructor() {
    useTopbarActions(this.topbarActions);
    useAndamiajeDeEditor({
      sucio: () => this.formDirty(),
      guardar: () => this.save(),
      nombreEnMiga: () => (this.mode() === 'edit' ? this.nombreGuardado() : null),
    });
  }

  protected readonly mode = signal<'create' | 'edit'>('create');

  /** La miga de la edición dice el nombre guardado, como en Grupos y Agentes (DD-238): el que se teclea aún no es el
   *  suyo. Al crear, el de la ruta. */
  private readonly nombreGuardado = signal<string | null>(null);
  private mailboxId: number | null = null;
  private createdAt = '';
  private readonly totalEmails = signal(0);

  /** Las dos secciones de servidor, en el orden de Voice. */
  protected readonly lados = ['incoming', 'outgoing'] as const;

  protected readonly form = signal<MailboxDraft>(VACIO);
  private readonly dirtyState = createFormDirtyState(() => this.form());
  readonly formDirty = this.dirtyState.dirty;

  /* ── El índice ────────────────────────────────────────────────────────── */

  protected readonly secciones = SECCIONES;

  /** `?seccion=` de la dirección. */
  readonly seccion = input<string | undefined>();

  protected readonly navSections = computed<readonly FormNavSection[]>(() =>
    [
      { id: SECCIONES.general, labelKey: 'repositories.emails.section_general', icon: 'tune' },
      { id: SECCIONES.incoming, labelKey: 'repositories.emails.mailbox.section_incoming', icon: 'move_to_inbox' },
      { id: SECCIONES.outgoing, labelKey: 'repositories.emails.mailbox.section_outgoing', icon: 'outbox' },
      { id: SECCIONES.triggers, labelKey: 'repositories.emails.triggers', icon: 'bolt' },
      { id: SECCIONES.action, labelKey: 'repositories.emails.mailbox.default_action', icon: 'alt_route' },
    ].map((s) => ({ ...s, href: this.nav.href(s.id) })),
  );

  /** El alta con el índice de la edición (DD-143): solo General tiene algo obligatorio (el nombre, sin repetir). */
  protected readonly alta = seccionesDeAlta({
    secciones: this.navSections,
    completa: (id) => id !== SECCIONES.general || (this.faltas().length === 0 && !this.nameTaken()),
  });

  /** Cómo se mueve uno por las secciones (DD-280). */
  protected readonly nav = navegacionDeFicha({
    alta: this.alta,
    esAlta: () => this.mode() === 'create',
    seccion: () => this.seccion(),
    slugs: {
      general: SECCIONES.general,
      entrante: SECCIONES.incoming,
      saliente: SECCIONES.outgoing,
      triggers: SECCIONES.triggers,
      accion: SECCIONES.action,
    },
    avisos: () => this.avisos(),
  });

  /** La plantilla de un servidor recibe su lado sin tipo: aquí vuelve a ser uno de los dos. */
  protected lado(side: unknown): 'incoming' | 'outgoing' {
    return side === 'outgoing' ? 'outgoing' : 'incoming';
  }

  protected readonly actionOptions = computed(() => {
    this.lang();
    return (['transfer', 'queue'] as const).map((value) => ({
      value,
      label: this.translate.instant(`repositories.emails.mailbox.action_${value}`),
    }));
  });

  /** Los grupos a los que se puede llevar un correo, por su nombre. */
  protected readonly targetOptions = computed(() => {
    this.lang();
    return [
      { value: '', label: this.translate.instant('repositories.emails.mailbox.no_target') },
      ...this.groups.groups().map((g) => ({ value: g.name, label: g.name })),
    ];
  });

  protected readonly nameTaken = computed(() => {
    const name = this.form().name.trim().toLowerCase();
    return !!name && this.store.items().some((m) => m.id !== this.mailboxId && m.name.trim().toLowerCase() === name);
  });

  /*
   * Lo que falta, como en Agendas, Grupos y Agentes (DD-219, DD-292): «Crear cuenta» y «Guardar» apagados mientras falte
   * el nombre o se repita, con el motivo en su tooltip; el aviso, en gris bajo el campo desde el principio y en rojo al
   * dejarlo vacío. Un nombre repetido es un error de contenido: se dice en vivo.
   */
  private readonly faltas = computed<readonly string[]>(() => (this.form().name.trim() ? [] : ['repositories.errors.name_required']));
  private readonly ocasion = ocasionDeAvisar({
    editando: () => this.mode() === 'edit',
    cambios: () => this.formDirty(),
    faltas: this.faltas,
  });
  protected readonly nameError = computed<string | undefined>(() => {
    this.lang();
    if (this.nameTaken()) return this.translate.instant('repositories.emails.mailbox.name_taken');
    const falta = this.faltas()[0];
    return falta && this.ocasion.acusa(falta) ? this.translate.instant(falta) : undefined;
  });
  protected readonly nameHint = computed<string | undefined>(() => {
    this.lang();
    const falta = this.faltas()[0];
    return falta && !this.ocasion.acusa(falta) ? ayudaDeObligatorio(this.translate.instant(falta)) : undefined;
  });

  protected dejarNombre(event: FocusEvent): void {
    const falta = this.faltas()[0];
    if (falta && dejoElCampo(event)) this.ocasion.tocar(falta);
  }

  /** Los avisos del índice (DD-219): el nombre que falta, si se dice ya en rojo, o el repetido, que se dice en vivo. */
  private readonly avisos = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    const falta = this.faltas()[0];
    if (falta && this.ocasion.acusaEnIndice(falta)) {
      return [{ seccion: SECCIONES.general, texto: this.translate.instant(falta), ancla: 'mailbox-name' }];
    }
    if (this.nameTaken()) {
      return [{ seccion: SECCIONES.general, texto: this.translate.instant('repositories.emails.mailbox.name_taken'), ancla: 'mailbox-name' }];
    }
    return [];
  });

  /** Lo que dice cada sección en el índice: en el alta, lo que falta (en gris hasta dejarla); al editar, el aviso a la vista (DD-217). */
  protected readonly sectionErrorHints = computed<Readonly<Record<string, string>>>(() => {
    this.lang();
    if (this.mode() !== 'create') return avisosDelIndice(this.avisos());
    if (this.faltas().length > 0) return { [SECCIONES.general]: this.translate.instant('common.summary_missing_name').replace(/^./, (c: string) => c.toUpperCase()) };
    return avisosDelIndice(this.avisos());
  });

  protected readonly sectionsWithChanges = computed<ReadonlySet<string>>(() => {
    if (this.mode() !== 'edit') return new Set<string>();
    return new Set([...this.dirtyState.changedKeys()].map((k) => SECCION_DEL_CAMPO[k as keyof MailboxDraft]));
  });

  /* ── La cabecera ──────────────────────────────────────────────────────── */

  protected readonly titulo = computed(() => {
    this.lang();
    return this.form().name.trim() || this.translate.instant('repositories.emails.mailbox.create_title');
  });

  /** Debajo del nombre, al editar: cuántos correos ha recibido. En el alta, nada (lo que falta lo dice el índice). */
  protected readonly headlineMeta = computed(() => {
    this.lang();
    if (this.mode() === 'create') return '';
    const n = this.totalEmails();
    return this.translate.instant(`repositories.emails.mailbox.emails_count${n === 1 ? '_one' : ''}`, { count: n });
  });

  protected readonly canSave = computed(
    () => this.faltas().length === 0 && !this.nameTaken() && (this.mode() === 'create' || this.formDirty()),
  );

  /** Por qué está apagado el botón, para su tooltip: lo que falta, el nombre repetido o, sin cambios, «No hay cambios». */
  protected readonly motivoApagado = computed(() => {
    this.lang();
    if (this.canSave()) return '';
    const falta = this.faltas()[0];
    if (falta) return this.translate.instant(falta);
    return this.translate.instant(this.nameTaken() ? 'repositories.emails.mailbox.name_taken' : 'common.no_changes');
  });

  ngOnInit(): void {
    const raw = this.route.snapshot.paramMap.get('id');
    if (raw === null) {
      // El alta no lleva la sección en la dirección: la abierta vive en el alta (DD-122 §4).
      if (this.route.snapshot.queryParamMap.has('seccion')) {
        void this.sectionLinks.go(this.sectionLinks.section(this.route, null), { replace: true });
      }
      this.seedFromDuplicate();
      this.dirtyState.markPristine();
      return;
    }
    const mailbox = this.store.items().find((m) => m.id === Number(raw));
    if (!mailbox) {
      void this.router.navigateByUrl('/admin/emails', { replaceUrl: true });
      return;
    }
    this.mode.set('edit');
    this.mailboxId = mailbox.id;
    this.nombreGuardado.set(mailbox.name);
    this.createdAt = mailbox.createdAt;
    this.totalEmails.set(mailbox.totalEmails);
    this.form.set({
      name: mailbox.name,
      incoming: mailbox.incoming,
      outgoing: mailbox.outgoing,
      triggerIds: mailbox.triggerIds,
      defaultAction: mailbox.defaultAction,
      defaultTarget: mailbox.defaultTarget,
    });
    this.dirtyState.markPristine();
  }

  /**
   * Duplicar es un alta, como en Agendas y los demás repositorios (DD-234, DD-292): `?seedFromId` abre «Nueva cuenta de
   * correo» con los datos de la original y su nombre «X (1)». Las contraseñas no viajan: no se ven en el alta, y cada
   * cuenta lleva la suya. La cuenta no existe hasta «Crear cuenta», y la copia es el punto de partida: «Descartar
   * cambios» vuelve a ella y salir sin tocar nada no pregunta.
   */
  private seedFromDuplicate(): void {
    const seed = this.route.snapshot.queryParamMap.get('seedFromId');
    if (!seed) return;
    const origen = this.store.items().find((m) => m.id === Number(seed));
    if (!origen) {
      void this.router.navigateByUrl('/admin/emails', { replaceUrl: true });
      return;
    }
    this.form.set({
      name: nombreDeCopia(origen.name, this.store.items().map((m) => m.name)),
      incoming: { ...origen.incoming, password: '' },
      outgoing: { ...origen.outgoing, password: '' },
      triggerIds: origen.triggerIds,
      defaultAction: origen.defaultAction,
      defaultTarget: origen.defaultTarget,
    });
  }

  protected setName(name: string): void {
    this.form.update((f) => ({ ...f, name }));
  }

  /** El puerto se guarda como texto; el campo lo trata como número, y vacío si no hay uno válido. */
  protected portOf(which: 'incoming' | 'outgoing'): number | null {
    const port = Number(this.form()[which].port);
    return Number.isInteger(port) && port > 0 ? port : null;
  }

  protected setServer(which: 'incoming' | 'outgoing', key: keyof MailServer, value: string): void {
    this.form.update((f) => ({ ...f, [which]: { ...f[which], [key]: value } }));
  }

  protected hasTrigger(id: number): boolean {
    return this.form().triggerIds.includes(id);
  }

  protected toggleTrigger(id: number): void {
    this.form.update((f) => ({
      ...f,
      triggerIds: f.triggerIds.includes(id) ? f.triggerIds.filter((t) => t !== id) : [...f.triggerIds, id],
    }));
  }

  protected setAction(value: unknown): void {
    if (value === 'transfer' || value === 'queue') this.form.update((f) => ({ ...f, defaultAction: value }));
  }

  protected setTarget(value: unknown): void {
    this.form.update((f) => ({ ...f, defaultTarget: typeof value === 'string' ? value : '' }));
  }

  /** El resultado de la última prueba de un servidor, junto a su botón (DD-191). La prueba no sale a ninguna parte: dice
   *  si hay datos para intentarla. */
  protected readonly prueba = signal<{ which: 'incoming' | 'outgoing'; ok: boolean; texto: string } | null>(null);

  protected test(which: 'incoming' | 'outgoing'): void {
    const s = this.form()[which];
    const ok = !!(s.host.trim() && s.port.trim() && s.user.trim());
    // El resultado, junto al botón que lo probó (DD-191).
    this.prueba.set({
      which,
      ok,
      texto: this.translate.instant(ok ? `repositories.emails.mailbox.test_ok_${which}` : 'repositories.emails.mailbox.test_missing'),
    });
  }

  protected save(): void {
    // El botón está apagado si falta el nombre, pero se llega aquí también con Ctrl/Cmd + S: no crea ni guarda, dice lo
    // que falta en rojo y lleva al campo. Con el nombre repetido, igual: su aviso ya está en rojo.
    if (this.faltas().length > 0 || this.nameTaken()) {
      this.ocasion.intentar();
      this.nav.irACampo(SECCIONES.general, 'mailbox-name');
      return;
    }
    if (!this.canSave()) return;
    this.ocasion.olvidar();
    const f = this.form();
    const draft = { ...f, name: f.name.trim() };
    if (this.mode() === 'create') {
      const created = this.store.addItem({ ...draft, createdAt: ahora(), modifiedAt: ahora(), totalEmails: 0 });
      this.dirtyState.markPristine();
      const creado = this.translate.instant('repositories.emails.mailbox.toasts.created', { name: created.name });
      // La edición se abre en la sección que estaba abierta, y el toast, ya en la ficha a la que se llega (DD-211 §5).
      void this.router
        .navigate(['/admin/emails/cuentas/editar', created.id], { replaceUrl: true, queryParams: this.nav.parametros(this.nav.activa()) })
        .then(() => this.resultado.contar(creado));
      return;
    }
    this.store.updateItem(this.mailboxId!, { ...draft, createdAt: this.createdAt, modifiedAt: ahora(), totalEmails: this.totalEmails() });
    this.nombreGuardado.set(draft.name);
    this.form.set(draft);
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('repositories.emails.mailbox.toasts.updated', { name: draft.name }));
  }

  protected discard(): void {
    this.form.set(this.dirtyState.pristineValue());
    this.ocasion.olvidar();
    if (this.mode() === 'create') this.alta.reiniciar();
  }
}
