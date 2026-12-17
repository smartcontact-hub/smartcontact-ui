import { Component, computed, inject, Injector, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TooltipModule } from 'primeng/tooltip';
import {
  ScButtonComponent as ButtonComponent,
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
import { ResultadoAccionService } from '@core/services';
import { ayudaDeObligatorio, dejoElCampo, llegarAAncla, ocasionDeAvisar } from '@shared/utils/alta-secciones';

interface TriggerDraft {
  readonly name: string;
  readonly description: string;
  readonly label: string;
  readonly field: TriggerField;
  readonly operator: TriggerOperator;
  readonly value: string;
  readonly action: EmailAction;
  readonly target: string;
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
};

/**
 * El editor de un trigger (repositorio de Email, DD-185), con las secciones de Voice: General (nombre, etiqueta y
 * descripción), la condición (un campo del correo, un operador y un valor), la acción (transferir o cola, y a qué grupo)
 * y las cuentas que lo usan (solo para leer: triggers compartidos, rama experimental). Con el molde de los editores de
 * Repositorios, el de Agendas (DD-292).
 */
@Component({
  selector: 'sc-email-trigger-editor-page',
  imports: [ButtonComponent, InputTextComponent, SectionCardComponent, RouterLink, SelectComponent, SubsectionComponent, TooltipModule, TranslateModule],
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

  private readonly injector = inject(Injector);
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
  private readonly idGuardado = signal<number | null>(null);
  private createdAt = '';

  protected readonly form = signal<TriggerDraft>(VACIO);
  private readonly dirtyState = createFormDirtyState(() => this.form());
  readonly formDirty = this.dirtyState.dirty;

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
  /** TRIGGERS COMPARTIDOS (rama experimental): las cuentas que lo tienen marcado, por su nombre. Solo se lee: se marca en
   *  cada cuenta. Un trigger nuevo no lo usa ninguna. */
  protected readonly cuentasQueLoUsan = computed(() => {
    const id = this.idGuardado();
    if (id === null) return [];
    return this.mailboxes
      .items()
      .filter((m) => m.triggerIds.includes(id))
      .sort((a, b) => a.name.localeCompare(b.name));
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
    this.idGuardado.set(trigger.id);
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
      llegarAAncla('trigger-name', this.injector);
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
      // El toast, ya en la ficha a la que se llega (DD-211 §5).
      void this.router.navigateByUrl(`/admin/emails/triggers/editar/${created.id}`, { replaceUrl: true }).then(() => this.resultado.contar(creado));
      return;
    }
    this.store.updateItem(this.idGuardado()!, { ...draft, createdAt: this.createdAt, modifiedAt: ahora() });
    this.nombreGuardado.set(draft.name);
    this.form.set(draft);
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('repositories.emails.trigger.toasts.updated', { name: draft.name }));
  }

  protected discard(): void {
    this.form.set(this.dirtyState.pristineValue());
    this.ocasion.olvidar();
  }
}
