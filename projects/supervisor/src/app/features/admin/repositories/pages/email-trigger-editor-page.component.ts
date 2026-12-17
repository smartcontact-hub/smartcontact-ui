import { Component, computed, inject, input, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TooltipModule } from 'primeng/tooltip';
import {
  ScButtonComponent as ButtonComponent,
  ScCheckboxComponent as CheckboxComponent,
  ScDatepickerComponent as DatepickerComponent,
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
import { EMAIL_RE } from '@core/utils/validators';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';
import { useAndamiajeDeEditor } from '@shared/utils/andamiaje-editor';
import { nombreDeCopia } from '@shared/utils/copy-name';
import { createFormDirtyState } from '@shared/utils/form-dirty-state';

import {
  ahora,
  EmailTriggersStore,
  kindOfField,
  MailboxesStore,
  operatorsFor,
  TRIGGER_ACTIONS,
  TRIGGER_FIELDS,
  type TriggerAction,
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
  readonly action: TriggerAction;
  readonly target: string;
  readonly templateId: number | null;
  readonly copyTo: string;
  /** Las cuentas que lo aplican. Se guarda en ellas (`Mailbox.triggerIds`): es la misma relación que marca la cuenta. */
  readonly mailboxIds: readonly number[];
}

/** El alta, como en Voice: «Cuerpo del email», «Contenga» y «Cola» con «Ningún grupo». */
const VACIO: TriggerDraft = {
  name: '',
  description: '',
  label: '',
  field: 'body',
  operator: 'contains',
  value: '',
  action: 'queue',
  target: '',
  templateId: null,
  copyTo: '',
  mailboxIds: [],
};

/**
 * Las dos secciones que se acordaron con el equipo (2026-12-17): General y Configuración. La condición, la acción y las
 * cuentas van juntas en Configuración porque dependen unas de otras: se leen de un vistazo, «si llega esto, haz esto,
 * en estas cuentas».
 */
const SECCIONES = {
  general: 'trigger-section-general',
  config: 'trigger-section-config',
} as const;

/** De qué sección es cada campo, para marcar en el índice las que tienen cambios sin guardar (DD-122). */
const SECCION_DEL_CAMPO: Readonly<Record<keyof TriggerDraft, string>> = {
  name: SECCIONES.general,
  description: SECCIONES.general,
  label: SECCIONES.general,
  field: SECCIONES.config,
  operator: SECCIONES.config,
  value: SECCIONES.config,
  action: SECCIONES.config,
  target: SECCIONES.config,
  templateId: SECCIONES.config,
  copyTo: SECCIONES.config,
  mailboxIds: SECCIONES.config,
};

/** Un obligatorio: si falta, en qué sección y qué campo, su aviso bajo el campo y cómo se nombra en el índice (DD-219). */
interface Obligatorio {
  readonly clave: string;
  readonly falta: boolean;
  readonly seccion: string;
  readonly ancla: string;
  readonly aviso: string;
  readonly etiqueta: string;
}

/** Una fecha guardada (`AAAA-MM-DD`) o una hora (`HH:mm`) como la quiere el selector, y de vuelta. */
const dos = (n: number): string => String(n).padStart(2, '0');
function fechaDe(valor: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
function horaDe(valor: string): Date | null {
  const m = /^(\d{2}):(\d{2})$/.exec(valor);
  if (!m) return null;
  const d = new Date(2000, 0, 1);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}

/**
 * El editor de un trigger (repositorio de Email, DD-185), calcado de Voice: General (nombre, descripción y etiqueta) y
 * Configuración, con la condición (un campo del correo, un operador y un valor), la acción y las cuentas que lo aplican.
 * Con el molde de las fichas (DD-122, DD-170): el nombre y el índice a la izquierda y una sección a la vista.
 *
 * Como en Voice: cada campo ofrece sus operadores («Contenga» en los de texto; «Menor que», «Igual que» y «Mayor que» en
 * Fecha y Hora, con su selector) y cada acción, su destino: «Cola», un grupo o ninguno; «Autorespuesta», una plantilla de
 * correo; «Enviar copia», una dirección; «Transferir», un grupo. Obligatorios, el nombre, el valor de la condición y la
 * dirección de la copia.
 */
@Component({
  selector: 'sc-email-trigger-editor-page',
  imports: [
    AltaPieComponent,
    ButtonComponent,
    CheckboxComponent,
    DatepickerComponent,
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
  protected readonly mailboxes = inject(MailboxesStore);
  private readonly groups = inject(GroupsStore);
  private readonly templates = inject(TemplatesStore);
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
      { id: SECCIONES.config, labelKey: 'repositories.emails.trigger.section_config', icon: 'settings' },
    ].map((s) => ({ ...s, href: this.nav.href(s.id) })),
  );

  /** El alta con el índice de la edición (DD-143): cada sección, completa cuando no le falta nada. */
  protected readonly alta = seccionesDeAlta({
    secciones: this.navSections,
    completa: (id) =>
      !this.obligatorios().some((o) => o.falta && o.seccion === id) &&
      !this.avisosDeContenido().some((a) => a.seccion === id),
  });

  /** Cómo se mueve uno por las secciones (DD-280). Las palabras de las secciones de antes llevan a Configuración. */
  protected readonly nav = navegacionDeFicha({
    alta: this.alta,
    esAlta: () => this.mode() === 'create',
    seccion: () => this.seccion(),
    slugs: {
      general: SECCIONES.general,
      configuracion: SECCIONES.config,
    },
    antiguos: { condicion: SECCIONES.config, accion: SECCIONES.config, cuenta: SECCIONES.config },
    avisos: () => this.avisos(),
  });

  /* ── Las opciones, las de Voice ───────────────────────────────────────── */

  protected readonly fieldOptions = computed(() => {
    this.lang();
    return TRIGGER_FIELDS.map((value) => ({ value, label: this.translate.instant(`repositories.emails.trigger.fields.${value}`) }));
  });

  /** Los operadores del campo elegido: «Contenga» en los de texto; «Menor que», «Igual que» y «Mayor que» en Fecha y Hora. */
  protected readonly operatorOptions = computed(() => {
    this.lang();
    return operatorsFor(this.form().field).map((value) => ({
      value,
      label: this.translate.instant(`repositories.emails.trigger.operators.${value}`),
    }));
  });

  protected readonly valueKind = computed(() => kindOfField(this.form().field));

  protected readonly actionOptions = computed(() => {
    this.lang();
    return TRIGGER_ACTIONS.map((value) => ({
      value,
      label: this.translate.instant(`repositories.emails.trigger.actions.${value}`),
    }));
  });

  private readonly grupos = computed(() => this.groups.groups().map((g) => ({ value: g.name, label: g.name })));

  /** «Cola» deja el correo en la cola de un grupo o en la de ninguno; «Transferir» siempre lleva a un grupo, como en Voice. */
  protected readonly targetOptions = computed(() => {
    this.lang();
    if (this.form().action !== 'queue') return this.grupos();
    return [{ value: '', label: this.translate.instant('repositories.emails.mailbox.no_target') }, ...this.grupos()];
  });

  /** Las plantillas de una autorespuesta: las de correo del repositorio de Plantillas. */
  protected readonly templateOptions = computed(() =>
    this.templates
      .templates()
      .filter((p) => p.type === 'email')
      .map((p) => ({ value: p.id, label: p.title })),
  );

  /** El ejemplo del valor, según lo que se busca: un texto del correo o una dirección. Fecha y Hora llevan el de su selector. */
  protected readonly valuePlaceholder = computed(() => {
    this.lang();
    const f = this.form().field;
    return this.translate.instant(f === 'from' || f === 'to' ? 'repositories.emails.trigger.value_placeholder_address' : 'repositories.emails.trigger.value_placeholder');
  });

  /* ── Lo obligatorio (DD-219) ──────────────────────────────────────────── */

  /**
   * LO OBLIGATORIO, en el orden de la ficha: el nombre; el valor de la condición; y el destino de la acción que lo pide
   * (la dirección de la copia y, si no hubiera grupos o plantillas que proponer, el grupo o la plantilla). Una sola lista
   * para el botón, los avisos de cada campo y el índice (DD-219).
   */
  private readonly obligatorios = computed<readonly Obligatorio[]>(() => {
    const f = this.form();
    const o = (clave: string, falta: boolean, seccion: string, ancla: string, aviso: string, etiqueta: string): Obligatorio => ({
      clave,
      falta,
      seccion,
      ancla,
      aviso,
      etiqueta,
    });
    const t = 'repositories.emails.trigger.';
    return [
      o('name', !f.name.trim(), SECCIONES.general, 'trigger-name', 'repositories.errors.name_required', 'common.summary_missing_name'),
      o('value', !f.value.trim(), SECCIONES.config, 'trigger-value', `${t}errors.value_required`, `${t}missing_value`),
      o('copyTo', f.action === 'send_copy' && !f.copyTo.trim(), SECCIONES.config, 'trigger-copy-to', `${t}errors.copy_required`, `${t}missing_copy`),
      o('target', f.action === 'transfer' && !f.target, SECCIONES.config, 'trigger-target', `${t}errors.group_required`, `${t}missing_group`),
      o('template', f.action === 'self_reply' && f.templateId === null, SECCIONES.config, 'trigger-template', `${t}errors.template_required`, `${t}missing_template`),
    ];
  });

  private readonly faltas = computed<readonly string[]>(() => this.obligatorios().filter((o) => o.falta).map((o) => o.clave));

  private readonly ocasion = ocasionDeAvisar({
    editando: () => this.mode() === 'edit',
    cambios: () => this.formDirty(),
    faltas: () => this.faltas(),
  });

  /** El aviso rojo de un obligatorio que falta y ya se dice (DD-219). */
  protected errorDe(clave: string): string | undefined {
    this.lang();
    if (clave === 'copyTo' && this.copiaMal()) return this.translate.instant('repositories.emails.errors.email_invalid');
    const o = this.obligatorios().find((x) => x.clave === clave);
    return o?.falta && this.ocasion.acusa(clave) ? this.translate.instant(o.aviso) : undefined;
  }

  /** El aviso gris de un obligatorio que falta y aún no se dice en rojo. */
  protected ayudaDe(clave: string): string | undefined {
    this.lang();
    const o = this.obligatorios().find((x) => x.clave === clave);
    return o?.falta && !this.ocasion.acusa(clave) ? ayudaDeObligatorio(this.translate.instant(o.aviso)) : undefined;
  }

  /** Se dejó el campo de un obligatorio: si sigue vacío, desde ahora en rojo. No al abrir su lista para elegir. */
  protected dejar(event: FocusEvent, clave: string): void {
    if (dejoElCampo(event) && this.faltas().includes(clave)) this.ocasion.tocar(clave);
  }

  /** La dirección de la copia escrita que no es un correo: un error de contenido, que se dice en vivo. */
  private readonly copiaMal = computed(() => {
    const f = this.form();
    return f.action === 'send_copy' && !!f.copyTo.trim() && !EMAIL_RE.test(f.copyTo.trim());
  });

  private readonly avisosDeContenido = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    return this.copiaMal()
      ? [{ seccion: SECCIONES.config, texto: this.translate.instant('repositories.emails.errors.email_invalid'), ancla: 'trigger-copy-to' }]
      : [];
  });

  /** Los avisos del índice (DD-219): lo que falta, cuando ya se dice en rojo, y lo mal escrito, que se dice en vivo. */
  private readonly avisos = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    const faltan = this.obligatorios()
      .filter((o) => o.falta && this.ocasion.acusaEnIndice(o.clave))
      .map((o) => ({ seccion: o.seccion, texto: this.translate.instant(o.aviso), ancla: o.ancla }));
    return [...faltan, ...this.avisosDeContenido()];
  });

  /** Lo que falta en cada sección, en una línea para el índice del alta: «Valor de la condición, dirección de la copia». */
  private readonly faltasPorSeccion = computed<Readonly<Record<string, string>>>(() => {
    this.lang();
    const por: Record<string, string[]> = {};
    for (const o of this.obligatorios()) if (o.falta) (por[o.seccion] ??= []).push(this.translate.instant(o.etiqueta));
    const out: Record<string, string> = {};
    for (const [id, items] of Object.entries(por)) out[id] = items.join(', ').replace(/^./, (c) => c.toUpperCase());
    return { ...out, ...avisosDelIndice(this.avisosDeContenido()) };
  });

  /** Lo que dice cada sección en el índice: en el alta, lo que falta (en gris hasta dejarla); al editar, el aviso a la vista (DD-217). */
  protected readonly sectionErrorHints = computed<Readonly<Record<string, string>>>(() => {
    if (this.mode() === 'create') return this.faltasPorSeccion();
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

  /** Debajo del nombre, al editar: la cuenta que lo aplica (su dirección) o cuántas, si son varias. En el alta, nada. */
  protected readonly headlineMeta = computed(() => {
    this.lang();
    if (this.mode() === 'create') return '';
    const ids = this.dirtyState.pristineValue().mailboxIds;
    if (ids.length === 1) return this.mailboxes.items().find((m) => m.id === ids[0])?.name ?? '';
    return ids.length > 1 ? this.translate.instant('repositories.emails.trigger.applied_in', { count: ids.length }) : '';
  });

  protected readonly canSave = computed(
    () => this.faltas().length === 0 && !this.copiaMal() && (this.mode() === 'create' || this.formDirty()),
  );

  /** Por qué está apagado el botón, para su tooltip: lo que falta, lo mal escrito o, sin cambios, «No hay cambios». */
  protected readonly motivoApagado = computed(() => {
    this.lang();
    if (this.canSave()) return '';
    const falta = this.obligatorios().find((o) => o.falta);
    if (falta) return this.translate.instant(falta.aviso);
    if (this.copiaMal()) return this.translate.instant('repositories.emails.errors.email_invalid');
    return this.translate.instant('common.no_changes');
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
    this.form.set({ ...draft, mailboxIds: this.cuentasQueLoAplican(trigger.id) });
    this.dirtyState.markPristine();
  }

  /** Las cuentas que tienen marcado este trigger, en el orden de la lista de cuentas. */
  private cuentasQueLoAplican(id: number): readonly number[] {
    return this.mailboxes
      .items()
      .filter((m) => m.triggerIds.includes(id))
      .map((m) => m.id);
  }

  /**
   * Duplicar es un alta, como en Agendas y los demás repositorios (DD-234, DD-292): `?seedFromId` abre «Nuevo trigger»
   * con la condición, la acción y las cuentas de la original, y su nombre «X (1)». El trigger no existe hasta «Crear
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
    this.form.set({
      ...draft,
      name: nombreDeCopia(origen.name, this.store.items().map((t) => t.name)),
      mailboxIds: this.cuentasQueLoAplican(origen.id),
    });
  }

  protected update<K extends keyof TriggerDraft>(key: K, value: TriggerDraft[K]): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  /**
   * Otro campo del correo, como en Voice: si su operador no vale para él, el primero de los suyos; y si cambia lo que se
   * escribe (un texto, una fecha o una hora), el valor se vacía, porque el de antes no se lee en el nuevo.
   */
  protected setField(value: unknown): void {
    if (!TRIGGER_FIELDS.includes(value as TriggerField)) return;
    const field = value as TriggerField;
    this.form.update((f) => {
      const ops = operatorsFor(field);
      return {
        ...f,
        field,
        operator: ops.includes(f.operator) ? f.operator : ops[0],
        value: kindOfField(field) === kindOfField(f.field) ? f.value : '',
      };
    });
  }

  /** Otra acción. Las que siempre llevan destino en Voice (un grupo al transferir, una plantilla al contestar) proponen el primero. */
  protected setAction(value: unknown): void {
    if (!TRIGGER_ACTIONS.includes(value as TriggerAction)) return;
    const action = value as TriggerAction;
    this.form.update((f) => ({
      ...f,
      action,
      target: action === 'transfer' && !f.target ? (this.grupos()[0]?.value ?? '') : f.target,
      templateId: action === 'self_reply' && f.templateId === null ? (this.templateOptions()[0]?.value ?? null) : f.templateId,
    }));
  }

  protected readonly fechaValor = computed(() => fechaDe(this.form().value));
  protected readonly horaValor = computed(() => horaDe(this.form().value));

  protected setFecha(d: Date | null): void {
    this.update('value', d ? `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}` : '');
  }

  protected setHora(d: Date | null): void {
    this.update('value', d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : '');
  }

  protected hasMailbox(id: number): boolean {
    return this.form().mailboxIds.includes(id);
  }

  protected toggleMailbox(id: number): void {
    this.form.update((f) => {
      const marcadas = new Set(f.mailboxIds);
      if (marcadas.has(id)) marcadas.delete(id);
      else marcadas.add(id);
      return { ...f, mailboxIds: this.mailboxes.items().map((m) => m.id).filter((m) => marcadas.has(m)) };
    });
  }

  /** Deja el trigger marcado en las cuentas elegidas y en ninguna más: al final de las que no lo tenían, como en Voice. */
  private aplicarEnCuentas(triggerId: number, ids: readonly number[]): void {
    const quiero = new Set(ids);
    for (const m of this.mailboxes.items()) {
      const tiene = m.triggerIds.includes(triggerId);
      if (quiero.has(m.id) && !tiene) this.mailboxes.updateItem(m.id, { triggerIds: [...m.triggerIds, triggerId] });
      else if (!quiero.has(m.id) && tiene) this.mailboxes.updateItem(m.id, { triggerIds: m.triggerIds.filter((t) => t !== triggerId) });
    }
  }

  protected save(): void {
    // El botón está apagado si falta algo, pero se llega aquí también con Ctrl/Cmd + S: no crea ni guarda, dice lo que
    // falta en rojo y lleva al primer campo.
    const falta = this.obligatorios().find((o) => o.falta);
    const mal = this.avisosDeContenido()[0];
    if (falta || mal) {
      this.ocasion.intentar();
      const sitio = falta ?? mal!;
      this.nav.irACampo(sitio.seccion, sitio.ancla);
      return;
    }
    if (!this.canSave()) return;
    this.ocasion.olvidar();
    const f = this.form();
    const draft: TriggerDraft = {
      ...f,
      name: f.name.trim(),
      description: f.description.trim(),
      label: f.label.trim(),
      value: f.value.trim(),
      copyTo: f.copyTo.trim(),
    };
    const { mailboxIds, ...datos } = draft;
    if (this.mode() === 'create') {
      const created = this.store.addItem({ ...datos, createdAt: ahora(), modifiedAt: ahora() });
      this.aplicarEnCuentas(created.id, mailboxIds);
      this.dirtyState.markPristine();
      const creado = this.translate.instant('repositories.emails.trigger.toasts.created', { name: created.name });
      // La edición se abre en la sección que estaba abierta, y el toast, ya en la ficha a la que se llega (DD-211 §5).
      void this.router
        .navigate(['/admin/emails/triggers/editar', created.id], { replaceUrl: true, queryParams: this.nav.parametros(this.nav.activa()) })
        .then(() => this.resultado.contar(creado));
      return;
    }
    this.store.updateItem(this.triggerId!, { ...datos, createdAt: this.createdAt, modifiedAt: ahora() });
    this.aplicarEnCuentas(this.triggerId!, mailboxIds);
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
