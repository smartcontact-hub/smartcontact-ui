import { Component, computed, inject, input, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TooltipModule } from 'primeng/tooltip';
import {
  ScButtonComponent as ButtonComponent,
  ScFormSectionNavComponent as FormSectionNavComponent,
  type FormNavSection,
  ScInputTextComponent as InputTextComponent,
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
  MailboxesStore,
  TRIGGER_FIELDS,
  TRIGGER_OPERATORS,
  type TriggerField,
  type TriggerOperator,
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

interface TriggerDraft {
  readonly name: string;
  readonly description: string;
  readonly label: string;
  readonly field: TriggerField;
  readonly operator: TriggerOperator;
  readonly value: string;
  readonly action: EmailAction;
  readonly target: string;
  readonly mailboxId: number | null;
}

const VACIO: TriggerDraft = {
  name: '',
  description: '',
  label: '',
  field: 'body',
  operator: 'contains',
  value: '',
  action: 'transfer',
  target: '',
  mailboxId: null,
};

/** Las secciones de la ficha, en el orden de Voice: si llega un correo así, haz esto, en esta cuenta. */
const SECCIONES = {
  general: 'trigger-section-general',
  condition: 'trigger-section-condition',
  action: 'trigger-section-action',
  mailbox: 'trigger-section-mailbox',
} as const;

/** De qué sección es cada campo, para marcar en el índice las que tienen cambios sin guardar (DD-122). */
const SECCION_DEL_CAMPO: Readonly<Record<keyof TriggerDraft, string>> = {
  name: SECCIONES.general,
  description: SECCIONES.general,
  label: SECCIONES.general,
  field: SECCIONES.condition,
  operator: SECCIONES.condition,
  value: SECCIONES.condition,
  action: SECCIONES.action,
  target: SECCIONES.action,
  mailboxId: SECCIONES.mailbox,
};

/**
 * El editor de un trigger (repositorio de Email, DD-185), con las secciones de Voice: General (nombre, etiqueta y
 * descripción), la condición (un campo del correo, un operador y un valor), la acción (transferir o cola, y a qué grupo)
 * y la cuenta de correo a la que se aplica. Cada sección con el cuerpo del molde de Agendas (DD-292).
 *
 * CON ÍNDICE (rama experimental): el molde de las fichas (DD-122, DD-170), como Tipificaciones. El nombre y el índice a
 * la izquierda y una sección a la vista, con su `?seccion=` al editar y «Atrás» y «Siguiente» en el alta (DD-143, DD-280).
 */
@Component({
  selector: 'sc-email-trigger-editor-page',
  imports: [
    AltaPieComponent,
    ButtonComponent,
    FormSectionNavComponent,
    InputTextComponent,
    NgTemplateOutlet,
    SectionCardComponent,
    SelectComponent,
    SubsectionComponent,
    TooltipModule,
    TranslateModule,
  ],
  templateUrl: './email-trigger-editor-page.component.html',
  styleUrl: './email-editor-page.scss',
})
export class EmailTriggerEditorPageComponent implements DirtyAware, OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(EmailTriggersStore);
  private readonly mailboxes = inject(MailboxesStore);
  private readonly groups = inject(GroupsStore);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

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
  private triggerId: number | null = null;
  private createdAt = '';

  protected readonly form = signal<TriggerDraft>(VACIO);
  private readonly dirtyState = createFormDirtyState(() => this.form());
  readonly formDirty = this.dirtyState.dirty;

  /* ── El índice ────────────────────────────────────────────────────────── */

  protected readonly secciones = SECCIONES;

  /** `?seccion=` de la dirección. */
  readonly seccion = input<string | undefined>();

  protected readonly navSections = computed<readonly FormNavSection[]>(() =>
    [
      { id: SECCIONES.general, labelKey: 'repositories.emails.section_general', icon: 'tune' },
      { id: SECCIONES.condition, labelKey: 'repositories.emails.trigger.section_condition', icon: 'filter_alt' },
      { id: SECCIONES.action, labelKey: 'repositories.emails.trigger.section_action', icon: 'alt_route' },
      { id: SECCIONES.mailbox, labelKey: 'repositories.emails.trigger.section_mailbox', icon: 'mail' },
    ].map((s) => ({ ...s, href: this.nav.href(s.id) })),
  );

  /** El alta con el índice de la edición (DD-143): solo General tiene algo obligatorio (el nombre). */
  protected readonly alta = seccionesDeAlta({
    secciones: this.navSections,
    completa: (id) => id !== SECCIONES.general || this.faltas().length === 0,
  });

  /** Cómo se mueve uno por las secciones (DD-280). */
  protected readonly nav = navegacionDeFicha({
    alta: this.alta,
    esAlta: () => this.mode() === 'create',
    seccion: () => this.seccion(),
    slugs: {
      general: SECCIONES.general,
      condicion: SECCIONES.condition,
      accion: SECCIONES.action,
      cuenta: SECCIONES.mailbox,
    },
    avisos: () => this.avisos(),
  });

  protected readonly fieldOptions = computed(() => {
    this.lang();
    return TRIGGER_FIELDS.map((value) => ({ value, label: this.translate.instant(`repositories.emails.trigger.fields.${value}`) }));
  });
  protected readonly operatorOptions = computed(() => {
    this.lang();
    return TRIGGER_OPERATORS.map((value) => ({ value, label: this.translate.instant(`repositories.emails.trigger.operators.${value}`) }));
  });
  protected readonly actionOptions = computed(() => {
    this.lang();
    return (['transfer', 'queue'] as const).map((value) => ({
      value,
      label: this.translate.instant(`repositories.emails.mailbox.action_${value}`),
    }));
  });
  protected readonly targetOptions = computed(() => {
    this.lang();
    return [
      { value: '', label: this.translate.instant('repositories.emails.mailbox.no_target') },
      ...this.groups.groups().map((g) => ({ value: g.name, label: g.name })),
    ];
  });
  protected readonly mailboxOptions = computed(() => {
    this.lang();
    return [
      { value: null, label: this.translate.instant('repositories.emails.trigger.mailbox_none') },
      ...this.mailboxes.items().map((m) => ({ value: m.id as number | null, label: m.name })),
    ];
  });

  /*
   * Lo que falta, como en Agendas, Grupos y Agentes (DD-219, DD-292): «Crear trigger» y «Guardar» apagados mientras falte
   * el nombre, con el motivo en su tooltip; el aviso, en gris bajo el campo desde el principio y en rojo al dejarlo vacío.
   */
  private readonly faltas = computed<readonly string[]>(() => (this.form().name.trim() ? [] : ['repositories.errors.name_required']));
  private readonly ocasion = ocasionDeAvisar({
    editando: () => this.mode() === 'edit',
    cambios: () => this.formDirty(),
    faltas: this.faltas,
  });
  protected readonly nameError = computed<string | undefined>(() => {
    this.lang();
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

  /** Los avisos del índice (DD-219): el nombre que falta, cuando ya se dice en rojo. */
  private readonly avisos = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    const falta = this.faltas()[0];
    return falta && this.ocasion.acusaEnIndice(falta)
      ? [{ seccion: SECCIONES.general, texto: this.translate.instant(falta), ancla: 'trigger-name' }]
      : [];
  });

  /** Lo que dice cada sección en el índice: en el alta, lo que falta (en gris hasta dejarla); al editar, el aviso a la vista (DD-217). */
  protected readonly sectionErrorHints = computed<Readonly<Record<string, string>>>(() => {
    this.lang();
    if (this.mode() === 'create' && this.faltas().length > 0) {
      return { [SECCIONES.general]: this.translate.instant('common.summary_missing_name').replace(/^./, (c: string) => c.toUpperCase()) };
    }
    return avisosDelIndice(this.avisos());
  });

  protected readonly sectionsWithChanges = computed<ReadonlySet<string>>(() => {
    if (this.mode() !== 'edit') return new Set<string>();
    return new Set([...this.dirtyState.changedKeys()].map((k) => SECCION_DEL_CAMPO[k as keyof TriggerDraft]));
  });

  /* ── La cabecera ──────────────────────────────────────────────────────── */

  protected readonly titulo = computed(() => {
    this.lang();
    return this.form().name.trim() || this.translate.instant('repositories.emails.trigger.create_title');
  });

  /** Debajo del nombre, al editar: la cuenta de correo a la que se aplica (su dirección), si tiene una. En el alta, nada. */
  protected readonly headlineMeta = computed(() => {
    if (this.mode() === 'create') return '';
    const id = this.dirtyState.pristineValue().mailboxId;
    return this.mailboxes.items().find((m) => m.id === id)?.name ?? '';
  });

  protected readonly canSave = computed(() => this.faltas().length === 0 && (this.mode() === 'create' || this.formDirty()));

  /** Por qué está apagado el botón, para su tooltip: lo que falta o, sin cambios, «No hay cambios». */
  protected readonly motivoApagado = computed(() => {
    this.lang();
    if (this.canSave()) return '';
    return this.translate.instant(this.faltas()[0] ?? 'common.no_changes');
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
    const trigger = this.store.items().find((t) => t.id === Number(raw));
    if (!trigger) {
      void this.router.navigateByUrl('/admin/emails', { replaceUrl: true });
      return;
    }
    this.mode.set('edit');
    this.triggerId = trigger.id;
    this.nombreGuardado.set(trigger.name);
    this.createdAt = trigger.createdAt;
    const { id: _id, createdAt: _c, modifiedAt: _m, ...draft } = trigger;
    this.form.set(draft);
    this.dirtyState.markPristine();
  }

  /**
   * Duplicar es un alta, como en Agendas y los demás repositorios (DD-234, DD-292): `?seedFromId` abre «Nuevo trigger»
   * con la condición, la acción y la cuenta de la original, y su nombre «X (1)». El trigger no existe hasta «Crear
   * trigger», y la copia es el punto de partida: «Descartar cambios» vuelve a ella y salir sin tocar nada no pregunta.
   */
  private seedFromDuplicate(): void {
    const seed = this.route.snapshot.queryParamMap.get('seedFromId');
    if (!seed) return;
    const origen = this.store.items().find((t) => t.id === Number(seed));
    if (!origen) {
      void this.router.navigateByUrl('/admin/emails?vista=triggers', { replaceUrl: true });
      return;
    }
    const { id: _id, createdAt: _c, modifiedAt: _m, ...draft } = origen;
    this.form.set({ ...draft, name: nombreDeCopia(origen.name, this.store.items().map((t) => t.name)) });
  }

  protected update<K extends keyof TriggerDraft>(key: K, value: TriggerDraft[K]): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  protected save(): void {
    // El botón está apagado si falta el nombre, pero se llega aquí también con Ctrl/Cmd + S: no crea ni guarda, dice lo
    // que falta en rojo y lleva al campo.
    if (this.faltas().length > 0) {
      this.ocasion.intentar();
      this.nav.irACampo(SECCIONES.general, 'trigger-name');
      return;
    }
    if (!this.canSave()) return;
    this.ocasion.olvidar();
    const f = this.form();
    const draft = { ...f, name: f.name.trim(), description: f.description.trim(), label: f.label.trim(), value: f.value.trim() };
    if (this.mode() === 'create') {
      const created = this.store.addItem({ ...draft, createdAt: ahora(), modifiedAt: ahora() });
      this.dirtyState.markPristine();
      const creado = this.translate.instant('repositories.emails.trigger.toasts.created', { name: created.name });
      // La edición se abre en la sección que estaba abierta, y el toast, ya en la ficha a la que se llega (DD-211 §5).
      void this.router
        .navigate(['/admin/emails/triggers/editar', created.id], { replaceUrl: true, queryParams: this.nav.parametros(this.nav.activa()) })
        .then(() => this.resultado.contar(creado));
      return;
    }
    this.store.updateItem(this.triggerId!, { ...draft, createdAt: this.createdAt, modifiedAt: ahora() });
    this.nombreGuardado.set(draft.name);
    this.form.set(draft);
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('repositories.emails.trigger.toasts.updated', { name: draft.name }));
  }

  protected discard(): void {
    this.form.set(this.dirtyState.pristineValue());
    this.ocasion.olvidar();
    if (this.mode() === 'create') this.alta.reiniciar();
  }
}
