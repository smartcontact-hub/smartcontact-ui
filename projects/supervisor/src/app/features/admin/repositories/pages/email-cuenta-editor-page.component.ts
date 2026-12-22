import { Component, computed, inject, input, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkDrag, CdkDropList, type CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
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
import { ScIconComponent as IconComponent } from '@smartcontact-hub/icons';

import type { DirtyAware } from '@core/guards';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { injectLangChange } from '@core/utils/lang-change';
import { EMAIL_RE } from '@core/utils/validators';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { useAndamiajeDeEditor } from '@shared/utils/andamiaje-editor';
import { nombreDeCopia } from '@shared/utils/copy-name';
import { createFormDirtyState } from '@shared/utils/form-dirty-state';

import {
  ahora,
  type EmailAction,
  EmailTriggersStore,
  MAILBOX_ACTIONS,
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

type Lado = 'incoming' | 'outgoing';

/** Los cuatro datos de un servidor, en el orden de Voice. */
const DATOS_SERVIDOR = ['host', 'port', 'user', 'password'] as const satisfies readonly (keyof MailServer)[];
type DatoServidor = (typeof DATOS_SERVIDOR)[number];

interface MailboxDraft {
  readonly name: string;
  readonly incoming: MailServer;
  readonly outgoing: MailServer;
  readonly triggerIds: readonly number[];
  readonly defaultAction: EmailAction;
  readonly defaultTarget: string;
}

/** El alta, como en Voice: «Transferir» de acción por defecto y el grupo por elegir. */
const VACIO: MailboxDraft = {
  name: '',
  incoming: SERVIDOR_VACIO,
  outgoing: SERVIDOR_VACIO,
  triggerIds: [],
  defaultAction: 'transfer',
  defaultTarget: '',
};

/**
 * Las tres secciones que se acordaron con el equipo (2026-12-17): General; los datos del correo, el entrante y el saliente
 * juntos; y los triggers, con la acción por defecto dentro.
 */
const SECCIONES = {
  general: 'mailbox-section-general',
  mail: 'mailbox-section-mail',
  triggers: 'mailbox-section-triggers',
} as const;

/** De qué sección es cada campo, para marcar en el índice las que tienen cambios sin guardar (DD-122). */
const SECCION_DEL_CAMPO: Readonly<Record<keyof MailboxDraft, string>> = {
  name: SECCIONES.general,
  incoming: SECCIONES.mail,
  outgoing: SECCIONES.mail,
  triggerIds: SECCIONES.triggers,
  defaultAction: SECCIONES.triggers,
  defaultTarget: SECCIONES.triggers,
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

/**
 * El editor de una cuenta de correo (repositorio de Email, DD-185), calcado de Voice: el nombre, los datos del correo
 * entrante y del saliente (cada uno con su prueba), los triggers que aplica y la acción por defecto. Con el molde de las
 * fichas (DD-122, DD-170): el nombre y el índice a la izquierda y una sección a la vista, con su `?seccion=` al editar y
 * «Atrás» y «Siguiente» en el alta (DD-143, DD-280). Cada sección, con el cuerpo del molde de Agendas (DD-292).
 *
 * Lo obligatorio es lo de Voice: el nombre; cada servidor, completo o vacío (los cuatro datos o ninguno); y el grupo de la
 * acción por defecto. El usuario de un servidor tiene que ser una dirección de correo. Los triggers se marcan aquí pero no
 * se crean: tienen su pestaña. Se ordenan arrastrando, y ese orden es el de ejecución (DD-301).
 */
@Component({
  selector: 'sc-email-cuenta-editor-page',
  imports: [
    AltaPieComponent,
    ButtonComponent,
    CdkDrag,
    CdkDropList,
    CheckboxComponent,
    FormSectionNavComponent,
    IconComponent,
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
  private readonly triggers = inject(EmailTriggersStore);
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

  /** Los dos servidores, en el orden de Voice. */
  protected readonly lados: readonly Lado[] = ['incoming', 'outgoing'];
  protected readonly datos = DATOS_SERVIDOR;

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
      { id: SECCIONES.mail, labelKey: 'repositories.emails.mailbox.section_mail', icon: 'mail' },
      { id: SECCIONES.triggers, labelKey: 'repositories.emails.triggers', icon: 'bolt' },
    ].map((s) => ({ ...s, href: this.nav.href(s.id) })),
  );

  /** El alta con el índice de la edición (DD-143): cada sección, completa cuando no le falta nada. */
  protected readonly alta = seccionesDeAlta({
    secciones: this.navSections,
    completa: (id) =>
      !this.obligatorios().some((o) => o.falta && o.seccion === id) &&
      !this.avisosDeContenido().some((a) => a.seccion === id),
  });

  /** Cómo se mueve uno por las secciones (DD-280). Las palabras de las cinco secciones de antes siguen llevando a la suya. */
  protected readonly nav = navegacionDeFicha({
    alta: this.alta,
    esAlta: () => this.mode() === 'create',
    seccion: () => this.seccion(),
    slugs: {
      general: SECCIONES.general,
      correo: SECCIONES.mail,
      triggers: SECCIONES.triggers,
    },
    antiguos: { entrante: SECCIONES.mail, saliente: SECCIONES.mail, accion: SECCIONES.triggers },
    avisos: () => this.avisos(),
  });

  /** La plantilla de un servidor recibe su lado sin tipo: aquí vuelve a ser uno de los dos. */
  protected lado(side: unknown): Lado {
    return side === 'outgoing' ? 'outgoing' : 'incoming';
  }

  protected readonly actionOptions = computed(() => {
    this.lang();
    return MAILBOX_ACTIONS.map((value) => ({
      value,
      label: this.translate.instant(`repositories.emails.mailbox.action_${value}`),
    }));
  });

  /** Los grupos a los que va el correo por defecto, por su nombre. Sin «Ningún grupo»: en Voice es obligatorio. */
  protected readonly targetOptions = computed(() => this.groups.groups().map((g) => ({ value: g.name, label: g.name })));

  /**
   * Los triggers, como los lista Voice: arriba los que aplica, en su orden, y después los demás (`orden` guarda los que
   * van delante: al abrir, los aplicados). Es una lista que se ordena arrastrando (DD-301): de arriba abajo, el primero
   * que se cumple decide, y la acción por defecto va fija al final, fuera de la lista. Marcar no mueve la fila, así que
   * una casilla no salta bajo el dedo; los marcados se guardan en el orden de la lista. Se arrastran también los no
   * marcados, como en Voice: su sitio cuenta al marcarlos.
   */
  private readonly orden = signal<readonly number[]>([]);
  protected readonly triggerList = computed(() => {
    const todos = this.triggers.items();
    const puesto = new Map(this.orden().map((id, i) => [id, i]));
    return [...todos].sort((a, b) => (puesto.get(a.id) ?? Infinity) - (puesto.get(b.id) ?? Infinity) || a.id - b.id);
  });

  protected readonly nameTaken = computed(() => {
    const name = this.form().name.trim().toLowerCase();
    return !!name && this.store.items().some((m) => m.id !== this.mailboxId && m.name.trim().toLowerCase() === name);
  });

  /* ── Lo obligatorio (DD-219) ──────────────────────────────────────────── */

  /**
   * LA CONTRASEÑA GUARDADA no vuelve a la pantalla (DD-304): al editar, su campo llega vacío y dice que hay una. Escribir otra la
   * cambia; dejarlo vacío la conserva. Cuenta como escrita mientras el servidor tenga algún otro dato: si se vacían los
   * tres, el servidor queda vacío entero y se borra con ellos.
   */
  private readonly guardadas = signal<Readonly<Record<Lado, string>>>({ incoming: '', outgoing: '' });

  protected hayGuardada(lado: Lado): boolean {
    const s = this.form()[lado];
    return !!this.guardadas()[lado] && !s.password && (['host', 'port', 'user'] as const).some((d) => s[d].trim());
  }

  /** Si un dato de un servidor está puesto: escrito o, la contraseña, guardada. */
  private lleno(lado: Lado, dato: DatoServidor): boolean {
    return !!this.form()[lado][dato].trim() || (dato === 'password' && this.hayGuardada(lado));
  }

  /** Un servidor a medias: con algún dato, pero no los cuatro. Vacío entero vale, como en Voice. */
  private aMedias(lado: Lado): boolean {
    const llenos = DATOS_SERVIDOR.filter((d) => this.lleno(lado, d)).length;
    return llenos > 0 && llenos < DATOS_SERVIDOR.length;
  }

  /**
   * LO OBLIGATORIO, en el orden de la ficha: el nombre; cada dato que falta de un servidor a medias; y el grupo por
   * defecto. Cada uno con su sección, su campo, su aviso y cómo se nombra en el índice. De aquí salen el botón apagado,
   * el aviso gris o rojo de cada campo y el índice: una sola lista, así no pueden decir cosas distintas (DD-219).
   */
  private readonly obligatorios = computed<readonly Obligatorio[]>(() => {
    const f = this.form();
    const out: Obligatorio[] = [
      {
        clave: 'name',
        falta: !f.name.trim(),
        seccion: SECCIONES.general,
        ancla: 'mailbox-name',
        aviso: 'repositories.errors.name_required',
        etiqueta: 'common.summary_missing_name',
      },
    ];
    for (const lado of this.lados) {
      const parcial = this.aMedias(lado);
      for (const dato of DATOS_SERVIDOR) {
        out.push({
          clave: `${lado}.${dato}`,
          falta: parcial && !this.lleno(lado, dato),
          seccion: SECCIONES.mail,
          ancla: this.idDe(lado, dato),
          aviso: `repositories.emails.mailbox.errors.incomplete_${lado}`,
          etiqueta: `repositories.emails.mailbox.missing_${lado}`,
        });
      }
    }
    out.push({
      clave: 'target',
      falta: !f.defaultTarget,
      seccion: SECCIONES.triggers,
      ancla: 'mailbox-target',
      aviso: 'repositories.emails.mailbox.errors.target_required',
      etiqueta: 'repositories.emails.mailbox.missing_target',
    });
    return out;
  });

  private readonly faltas = computed<readonly string[]>(() => this.obligatorios().filter((o) => o.falta).map((o) => o.clave));

  private readonly ocasion = ocasionDeAvisar({
    editando: () => this.mode() === 'edit',
    cambios: () => this.formDirty(),
    faltas: () => this.faltas(),
  });

  protected idDe(lado: Lado, dato: DatoServidor): string {
    return `mailbox-${lado}-${dato}`;
  }

  /** El aviso rojo de un obligatorio que falta y ya se dice (DD-219). */
  private errorDe(clave: string): string | undefined {
    const o = this.obligatorios().find((x) => x.clave === clave);
    return o?.falta && this.ocasion.acusa(clave) ? this.translate.instant(o.aviso) : undefined;
  }

  /** El aviso gris de un obligatorio que falta y aún no se dice en rojo. */
  private ayudaDe(clave: string): string | undefined {
    const o = this.obligatorios().find((x) => x.clave === clave);
    return o?.falta && !this.ocasion.acusa(clave) ? ayudaDeObligatorio(this.translate.instant(o.aviso)) : undefined;
  }

  /** Se dejó el campo de un obligatorio: si sigue vacío, desde ahora en rojo. No al abrir su lista para elegir. */
  protected dejar(event: FocusEvent, clave: string): void {
    if (dejoElCampo(event) && this.faltas().includes(clave)) this.ocasion.tocar(clave);
  }

  protected readonly nameError = computed<string | undefined>(() => {
    this.lang();
    if (this.nameTaken()) return this.translate.instant('repositories.emails.mailbox.name_taken');
    return this.errorDe('name');
  });
  protected readonly nameHint = computed<string | undefined>(() => {
    this.lang();
    return this.ayudaDe('name');
  });

  /** El usuario escrito que no es una dirección de correo: un error de contenido, que se dice en vivo (como en Voice). */
  private userMal(lado: Lado): boolean {
    const user = this.form()[lado].user.trim();
    return !!user && !EMAIL_RE.test(user);
  }

  /** El aviso rojo de un dato de servidor: el usuario mal escrito, o lo que falta para completarlo. */
  protected errorDeDato(lado: Lado, dato: DatoServidor): string | undefined {
    this.lang();
    if (dato === 'user' && this.userMal(lado)) return this.translate.instant('repositories.emails.errors.email_invalid');
    return this.errorDe(`${lado}.${dato}`);
  }

  protected ayudaDeDato(lado: Lado, dato: DatoServidor): string | undefined {
    this.lang();
    if (dato === 'user' && this.userMal(lado)) return undefined;
    if (dato === 'password' && this.hayGuardada(lado)) return this.translate.instant('repositories.emails.mailbox.password_saved');
    return this.ayudaDe(`${lado}.${dato}`);
  }

  /** El campo de una contraseña guardada no la enseña: lleva puntos en su lugar, que se van al escribir. */
  protected ejemploDeContrasena(lado: Lado): string | undefined {
    return this.hayGuardada(lado) ? '••••••••' : undefined;
  }

  protected readonly targetError = computed<string | undefined>(() => {
    this.lang();
    return this.errorDe('target');
  });
  protected readonly targetHint = computed<string | undefined>(() => {
    this.lang();
    return this.ayudaDe('target');
  });

  /** Lo mal escrito, en vivo y con su sitio: el nombre repetido y el usuario que no es un correo. */
  private readonly avisosDeContenido = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    const out: AvisoDeFicha[] = [];
    if (this.nameTaken()) {
      out.push({ seccion: SECCIONES.general, texto: this.translate.instant('repositories.emails.mailbox.name_taken'), ancla: 'mailbox-name' });
    }
    for (const lado of this.lados) {
      if (this.userMal(lado)) {
        out.push({ seccion: SECCIONES.mail, texto: this.translate.instant('repositories.emails.errors.email_invalid'), ancla: this.idDe(lado, 'user') });
      }
    }
    return out;
  });

  /** Los avisos del índice (DD-219): lo que falta, cuando ya se dice en rojo, y lo mal escrito, que se dice en vivo. */
  private readonly avisos = computed<readonly AvisoDeFicha[]>(() => {
    this.lang();
    const faltan = this.obligatorios()
      .filter((o) => o.falta && this.ocasion.acusaEnIndice(o.clave))
      .map((o) => ({ seccion: o.seccion, texto: this.translate.instant(o.aviso), ancla: o.ancla }));
    return [...faltan, ...this.avisosDeContenido()];
  });

  /** Lo que falta en cada sección, en una línea para el índice del alta: «Correo entrante, correo saliente». */
  private readonly faltasPorSeccion = computed<Readonly<Record<string, string>>>(() => {
    this.lang();
    const por: Record<string, string[]> = {};
    for (const o of this.obligatorios()) {
      if (!o.falta) continue;
      const lista = (por[o.seccion] ??= []);
      const texto = this.translate.instant(o.etiqueta) as string;
      if (!lista.includes(texto)) lista.push(texto);
    }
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
    () =>
      this.faltas().length === 0 &&
      this.avisosDeContenido().length === 0 &&
      (this.mode() === 'create' || this.formDirty()),
  );

  /** Por qué está apagado el botón, para su tooltip: lo que falta, lo mal escrito o, sin cambios, «No hay cambios». */
  protected readonly motivoApagado = computed(() => {
    this.lang();
    if (this.canSave()) return '';
    const falta = this.obligatorios().find((o) => o.falta);
    if (falta) return this.translate.instant(falta.aviso);
    const mal = this.avisosDeContenido()[0];
    if (mal) return mal.texto;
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
      this.orden.set(this.form().triggerIds);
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
    this.guardadas.set({ incoming: mailbox.incoming.password, outgoing: mailbox.outgoing.password });
    this.form.set({
      name: mailbox.name,
      incoming: { ...mailbox.incoming, password: '' },
      outgoing: { ...mailbox.outgoing, password: '' },
      triggerIds: mailbox.triggerIds,
      defaultAction: mailbox.defaultAction,
      defaultTarget: mailbox.defaultTarget,
    });
    this.orden.set(mailbox.triggerIds);
    this.dirtyState.markPristine();
  }

  /**
   * Duplicar es un alta, como en Agendas y los demás repositorios (DD-234, DD-292): `?seedFromId` abre «Nueva cuenta de
   * correo» con los datos de la original y su nombre «X (1)». Las contraseñas no viajan: no se ven en el alta, y cada
   * cuenta lleva la suya, así que la copia pide la suya para completar sus servidores. La cuenta no existe hasta «Crear
   * cuenta», y la copia es el punto de partida: «Descartar cambios» vuelve a ella y salir sin tocar nada no pregunta.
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
  protected portOf(which: Lado): number | null {
    const port = Number(this.form()[which].port);
    return Number.isInteger(port) && port > 0 ? port : null;
  }

  protected setServer(which: Lado, key: keyof MailServer, value: string): void {
    this.form.update((f) => ({ ...f, [which]: { ...f[which], [key]: value } }));
    this.prueba.set(null);
    this.probando.set(null);
  }

  protected hasTrigger(id: number): boolean {
    return this.form().triggerIds.includes(id);
  }

  /** Marca o desmarca un trigger. Los marcados quedan en el orden de la lista, que es el que se guarda. */
  protected toggleTrigger(id: number): void {
    this.form.update((f) => {
      const marcados = new Set(f.triggerIds);
      if (marcados.has(id)) marcados.delete(id);
      else marcados.add(id);
      return { ...f, triggerIds: this.triggerList().map((t) => t.id).filter((t) => marcados.has(t)) };
    });
  }

  /**
   * Se ha soltado un trigger en otro puesto (DD-301). La lista queda en ese orden y los marcados lo siguen: mover uno sin
   * marcar no es un cambio que guardar, mover uno marcado por encima de otro marcado sí.
   */
  protected moverTrigger(event: Pick<CdkDragDrop<unknown>, 'previousIndex' | 'currentIndex'>): void {
    if (event.previousIndex === event.currentIndex) return;
    const ids = this.triggerList().map((t) => t.id);
    moveItemInArray(ids, event.previousIndex, event.currentIndex);
    this.orden.set(ids);
    this.form.update((f) => {
      const marcados = new Set(f.triggerIds);
      return { ...f, triggerIds: ids.filter((t) => marcados.has(t)) };
    });
  }

  protected setAction(value: unknown): void {
    if (value === 'transfer' || value === 'queue') this.form.update((f) => ({ ...f, defaultAction: value }));
  }

  protected setTarget(value: unknown): void {
    this.form.update((f) => ({ ...f, defaultTarget: typeof value === 'string' ? value : '' }));
  }

  /** El resultado de la última prueba de un servidor, junto a su botón (DD-191). Se borra al tocar sus datos, como en Voice. */
  protected readonly prueba = signal<{ which: Lado; tipo: 'ok' | 'falta' | 'falla'; texto: string } | null>(null);
  protected readonly probando = signal<Lado | null>(null);

  /**
   * Probar un servidor (DD-304): con algún dato sin poner, lo dice sin intentarlo; con los cuatro, intenta conectar y dice si pudo
   * (como los «Test Inbox» y «Test Outbox» de Voice, que fallan si el servidor no responde o no acepta el usuario). El
   * prototipo no sale a ninguna parte: conecta con los servidores de ejemplo (`example.com`) y con cualquier otro falla,
   * tras la espera de un intento de verdad.
   */
  protected test(which: Lado): void {
    const completo = DATOS_SERVIDOR.every((d) => this.lleno(which, d)) && !this.userMal(which);
    if (!completo) {
      this.prueba.set({ which, tipo: 'falta', texto: this.translate.instant('repositories.emails.mailbox.test_missing') });
      return;
    }
    this.prueba.set(null);
    this.probando.set(which);
    const conecta = /(^|\.)example\.com$/i.test(this.form()[which].host.trim());
    setTimeout(() => {
      if (this.probando() !== which) return;
      this.probando.set(null);
      this.prueba.set({
        which,
        tipo: conecta ? 'ok' : 'falla',
        texto: this.translate.instant(`repositories.emails.mailbox.test_${conecta ? 'ok' : 'failed'}_${which}`),
      });
    }, 800);
  }

  protected save(): void {
    // El botón está apagado si falta algo, pero se llega aquí también con Ctrl/Cmd + S: no crea ni guarda, dice lo que
    // falta en rojo y lleva al primer campo. Con algo mal escrito, igual: su aviso ya está en rojo.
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
    const limpio = (lado: Lado): MailServer => {
      const s = f[lado];
      return { host: s.host.trim(), port: s.port.trim(), user: s.user.trim(), password: s.password || (this.hayGuardada(lado) ? this.guardadas()[lado] : '') };
    };
    const draft = { ...f, name: f.name.trim(), incoming: limpio('incoming'), outgoing: limpio('outgoing') };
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
    this.guardadas.set({ incoming: draft.incoming.password, outgoing: draft.outgoing.password });
    this.form.set({ ...draft, incoming: { ...draft.incoming, password: '' }, outgoing: { ...draft.outgoing, password: '' } });
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('repositories.emails.mailbox.toasts.updated', { name: draft.name }));
  }

  protected discard(): void {
    this.form.set(this.dirtyState.pristineValue());
    this.orden.set(this.form().triggerIds);
    this.ocasion.olvidar();
    this.prueba.set(null);
    this.probando.set(null);
    if (this.mode() === 'create') this.alta.reiniciar();
  }
}
