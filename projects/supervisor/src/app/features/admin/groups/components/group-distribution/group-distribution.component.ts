import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, model, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

import { injectLangChange } from '@core/utils/lang-change';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';
import { resumenDeLaSemana } from '@features/admin/repositories/state/horarios.core.mjs';
import { hasChatFamily } from '@features/admin/services/group-channels.core.mjs';
import { AudioPickerComponent, ChannelIconComponent } from '@shared/components';
import {
  ScButtonComponent as ButtonComponent,
  ScFileUploadComponent as FileUploadComponent,
  ScInputNumberComponent as InputNumberComponent,
  ScInputTagsComponent as InputTagsComponent,
  ScMessageComponent as MessageComponent,
  ScOptionCardsComponent as OptionCardsComponent,
  ScSectionCardComponent as SectionCardComponent,
  ScSelectButtonComponent as SelectButtonComponent,
  ScSelectComponent as SelectComponent,
  ScSlotComponent as SlotComponent,
  ScSubsectionComponent as SubsectionComponent,
  ScTextareaComponent as TextareaComponent,
  ScToggleSwitchComponent as ToggleSwitchComponent,
} from '@smartcontact-hub/components';

import {
  CHANNEL_LABEL_KEYS,
  CHAT_STRATEGIES,
  CHAT_SUB_STRATEGIES,
  EMAIL_STRATEGIES,
  OUTBOUND_NUMBERS,
  PHONE_STRATEGIES,
  PHONE_STRATEGY_HELP_KEYS,
  RING_ALL_ALLOWED_MAX,
  RING_ALL_OPTIONS,
  SUB_STRATEGIES,
  VOICE_OPTIONS,
  WHATSAPP_NUMBERS,
  groupDurationOptions,
  queueSizeErrorKey,
  formatQueueCount,
  QUEUE_PER_AGENT_MIN,
  QUEUE_PER_AGENT_MAX,
  type AudioFile,
  type ChannelQueue,
  type ChatQueueMessages,
  type ChatSettings,
  type ChatSubchannel,
  type GroupAdvanced,
  type GroupAnnouncements,
  type GroupChannel,
} from '../../data/groups-data';
import { QUEUE_FIELD, type CambioDeFicha, type GroupFormState, type QueueChannel } from '../../state/group-form-state';

/** Los audios de un solo archivo de la ficha. */
type AudioKey = 'holdMusicFile' | 'queueIdFile' | 'nextInLineFile' | 'outboundAudioFile';

/** Un obligatorio de esta sección que se dejó: la ficha decide si desde ahora se dice en rojo (DD-219). */
export interface DejarCampoDeDistribucion {
  readonly evento: FocusEvent;
  readonly clave: 'phone' | 'whatsapp';
}

/**
 * DISTRIBUCIÓN Y COLAS, la sección de la ficha de grupo que más mide: lo común a todos los canales y un bloque por canal
 * activo, con su reparto, su cola y sus mensajes (visión de producto de grupos, 2026-09-25; DD-121).
 *
 * Es una sección de la ficha, no una pieza suelta: no guarda nada propio. Lee lo que se edita (`form`) y devuelve cada
 * cambio como función del estado (`editar`), que la ficha aplica sobre el suyo; los obligatorios (el teléfono saliente y
 * el número de WhatsApp) los decide la ficha, que le pasa su aviso y su ayuda, porque los cuenta también el índice, el
 * resumen y el botón de guardar. El aviso de Ring All vive en la ficha (`ringAllBlocked`): sigue a la vista al ir a otra
 * sección y volver, como cuando esta sección era una plantilla de la ficha.
 */
@Component({
  selector: 'sc-group-distribution',
  imports: [
    NgTemplateOutlet,
    AudioPickerComponent,
    ChannelIconComponent,
    ButtonComponent,
    FileUploadComponent,
    InputNumberComponent,
    InputTagsComponent,
    MessageComponent,
    OptionCardsComponent,
    SectionCardComponent,
    SelectButtonComponent,
    SelectComponent,
    SlotComponent,
    SubsectionComponent,
    TextareaComponent,
    ToggleSwitchComponent,
    TranslateModule,
  ],
  templateUrl: './group-distribution.component.html',
  styleUrl: './group-distribution.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupDistributionComponent {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();
  private readonly horariosStore = inject(HorariosStore);

  /** Lo que se edita en la ficha, entero. */
  readonly form = input.required<GroupFormState>();
  /** El grupo que se edita; al crear, ninguno (el script de chat dice «nuevo»). */
  readonly grupoId = input<number | null>(null);
  /** Los avisos y las ayudas de los obligatorios de la sección, ya decididos por la ficha (DD-219). */
  readonly phoneError = input<string | null>(null);
  readonly phoneHint = input<string | undefined>(undefined);
  readonly whatsappError = input<string | null>(null);
  readonly whatsappHint = input<string | undefined>(undefined);

  /** Cada cambio, como función del estado: la ficha hace `form.update(cambio)`. */
  readonly editar = output<CambioDeFicha>();
  /** Se dejó el campo de un obligatorio: la ficha decide si se dice en rojo. */
  readonly dejar = output<DejarCampoDeDistribucion>();

  protected readonly channelKeys = CHANNEL_LABEL_KEYS;
  protected readonly phoneStrategyOptions = PHONE_STRATEGIES.map((s) => ({ label: s, value: s }));
  protected readonly chatStrategies = CHAT_STRATEGIES;
  protected readonly emailStrategyOptions = EMAIL_STRATEGIES.map((s) => ({ label: s, value: s }));
  protected readonly chatSubStrategies = CHAT_SUB_STRATEGIES;
  protected readonly subStrategies = SUB_STRATEGIES;
  protected readonly ringAllOptions = RING_ALL_OPTIONS;
  protected readonly voiceOptions = VOICE_OPTIONS;

  /* Los canales del grupo, como los cuenta la ficha: Chat es la madre de Web Chat y WhatsApp. */
  protected readonly hasChatFamily = computed(() => hasChatFamily(this.form().channels));
  protected readonly hasWebChat = computed(() => this.form().channels.has('chat'));
  protected readonly hasWhatsApp = computed(() => this.form().channels.has('whatsapp'));
  protected readonly hasPhone = computed(() => this.form().channels.has('phone'));
  protected readonly hasEmail = computed(() => this.form().channels.has('email'));
  protected readonly isNiveles = computed(() => this.hasPhone() && this.form().strategy === 'Niveles');
  protected readonly isRingAll = computed(() => this.hasPhone() && this.form().strategy === 'Ring All');
  protected readonly isEmailNiveles = computed(() => this.hasEmail() && this.form().emailStrategy === 'Niveles');

  private updateField<K extends keyof GroupFormState>(key: K, value: GroupFormState[K]): void {
    this.editar.emit((f) => ({ ...f, [key]: value }));
  }

  private setAdvanced<K extends keyof GroupAdvanced>(key: K, value: GroupAdvanced[K]): void {
    this.editar.emit((f) => ({ ...f, advanced: { ...f.advanced, [key]: value } }));
  }

  /** Números: un campo vaciado no se guarda como 0, se queda en su valor anterior. */
  protected setAdvancedNumber(key: 'wrapUpSec', value: unknown): void {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) this.setAdvanced(key, value);
  }

  protected attendanceOptions(channel: ChatSubchannel) {
    this.lang();
    const current = this.form().chat.attendanceScheduleIds?.[channel];
    return [{ label: this.translate.instant('groups.form.chat.schedule_always'), value: null, disabled: false },
      ...this.horariosStore.items().filter(h => h.status === 'active' || h.id === current)
        .map(h => ({ label: h.name, value: h.id, disabled: h.status !== 'active' }))];
  }

  /** La semana del horario elegido en una línea («L–J 09:00–18:00; V 09:00–15:00»), bajo su desplegable; con «Siempre», nada. */
  protected attendanceSummary(channel: ChatSubchannel): string | undefined {
    this.lang();
    const id = this.attendanceSchedule(channel);
    const horario = id === null ? undefined : this.horariosStore.items().find((h) => h.id === id);
    if (!horario) return undefined;
    const dias = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => this.translate.instant(`repositories.horarios.days_short.${d}`));
    return resumenDeLaSemana(horario.week, dias, this.translate.instant('repositories.horarios.closed'), this.translate.instant('repositories.horarios.all_day'));
  }

  protected setAttendanceSchedule(channel: ChatSubchannel, value: unknown): void {
    if (value !== null && (typeof value !== 'number' || !this.horariosStore.items().some(h => h.id === value && h.status === 'active'))) return;
    this.setChat('attendanceScheduleIds', { ...this.form().chat.attendanceScheduleIds, [channel]: value });
  }

  /** Los mensajes de un subcanal, por su sitio en la ficha: el inicial y el final, y los dos que dependen del horario
   *  (solo con uno elegido). */
  protected readonly chatMessageGroups: Readonly<Record<'frame' | 'schedule', readonly { key: keyof ChatQueueMessages; labelKey: string; placeholderKey: string }[]>> = {
    frame: [
      { key: 'initial', labelKey: 'groups.form.chat.message_initial', placeholderKey: 'groups.form.chat.message_initial_placeholder' },
      { key: 'final', labelKey: 'groups.form.chat.message_final', placeholderKey: 'groups.form.chat.message_final_placeholder' },
    ],
    schedule: [
      { key: 'outOfSchedule', labelKey: 'groups.form.chat.message_schedule', placeholderKey: 'groups.form.chat.message_schedule_placeholder' },
      { key: 'nonWorkingDay', labelKey: 'groups.form.chat.message_non_working_day', placeholderKey: 'groups.form.chat.message_non_working_day_placeholder' },
    ],
  };
  protected chatMessageSet(set: 'frame' | 'schedule') {
    return this.chatMessageGroups[set];
  }
  protected chatMessage(sub: ChatSubchannel, key: keyof ChatQueueMessages): string {
    return this.form().chat.queueMessages[sub][key];
  }
  protected attendanceSchedule(sub: ChatSubchannel): number | null {
    return this.form().chat.attendanceScheduleIds?.[sub] ?? null;
  }
  /** Los números de WhatsApp de la cuenta, más el que ya tuviera guardado el grupo, y «Sin número» para quitarlo. */
  protected readonly whatsappOptions = computed(() => {
    this.lang();
    const numbers = new Set(WHATSAPP_NUMBERS);
    const current = this.form().advanced.whatsappNumber;
    if (current) numbers.add(current);
    return [{ label: this.translate.instant('groups.form.summary.no_number'), value: '' }, ...[...numbers].map((n) => ({ label: n, value: n }))];
  });
  protected setWhatsappNumber(value: unknown): void {
    this.setAdvanced('whatsappNumber', typeof value === 'string' ? value : '');
  }
  /** Los subcanales de Chat que el grupo tiene, para la cabecera de su bloque: «Web Chat · WhatsApp». */
  protected readonly chatSubchannelLabels = computed(() => {
    this.lang();
    const subchannels: readonly GroupChannel[] = ['chat', 'whatsapp'];
    return subchannels
      .filter((c) => this.form().channels.has(c))
      .map((c) => this.translate.instant(this.channelKeys[c]))
      .join(', ');
  });
  /** Qué hace la estrategia de teléfono elegida, en una línea bajo el campo (DD-133): `PHONE_STRATEGY_HELP_KEYS`,
   *  compartida con el selector rápido del resumen. */
  protected readonly strategyHelpKey = computed<string | null>(() => PHONE_STRATEGY_HELP_KEYS[this.form().strategy] ?? null);

  /** Email, con las mismas estrategias y la misma ayuda que Teléfono (Voice). */
  protected readonly emailStrategyHelpKey = computed<string | null>(() => PHONE_STRATEGY_HELP_KEYS[this.form().emailStrategy] ?? null);

  /** Los números asignados a la cuenta, sin escribir uno nuevo (DD-142). Y el que ya tuviera guardado el grupo, aunque
   *  no esté entre ellos: abrir la ficha no lo borra. */
  protected readonly phoneOptions = computed<readonly string[]>(() => {
    const phones = new Set(OUTBOUND_NUMBERS);
    if (this.form().phone) phones.add(this.form().phone);
    return [...phones].sort();
  });

  /**
   * Los saltos de Distribución y colas (DD-130): uno por bloque de canal activo, en su orden, y solo con dos o más
   * (con uno, la sección ya empieza en él). Con los cuatro canales la sección mide 2.355 px y nada nace plegado
   * (DD-121 §5): el salto lleva al bloque y deja el foco en su título.
   */
  protected readonly channelJumps = computed(() => {
    const saltos: { id: string; channel: 'phone' | 'chat' | 'email'; labelKey: string }[] = [];
    if (this.hasPhone()) saltos.push({ id: 'group-channel-phone', channel: 'phone', labelKey: this.channelKeys.phone });
    if (this.hasChatFamily()) saltos.push({ id: 'group-channel-chat', channel: 'chat', labelKey: 'groups.channel.chat_family' });
    if (this.hasEmail()) saltos.push({ id: 'group-channel-email', channel: 'email', labelKey: this.channelKeys.email });
    return saltos.length > 1 ? saltos : [];
  });

  /** El enlace de un salto: la dirección de la ficha con su ancla. Un `#id` suelto se resolvería contra
   *  `<base href="/">`, y Cmd+clic abriría la raíz de la app. */
  protected jumpHref(id: string): string {
    return `${this.router.url.split('#')[0]}#${id}`;
  }

  /** El clic principal, sin teclas, salta al canal sin navegar y deja el foco en su título; con una tecla o el botón
   *  central, el enlace hace lo suyo (otra pestaña), la misma regla que el índice. */
  protected jumpToChannel(event: MouseEvent, id: string): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    this.document.getElementById(id)?.scrollIntoView({ block: 'start' });
    this.document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
  }

  /** El código que se pega en la web para el chat de este grupo (manual de Voice, «Script de chat»). */
  protected readonly chatScript = computed(
    () => `<script src="https://chat.smart-contact.com/widget.js" data-group="${this.grupoId() ?? 'nuevo'}" async></script>`,
  );

  protected durationOptions(value: number) {
    this.lang();
    return groupDurationOptions(value, this.translate.currentLang || 'es');
  }

  /** El canal cuya cifra de cola se está escribiendo. Variable se capa a 2-10 al salir del campo, así que mientras se
   *  escribe no se juzga: sin esto, el «1» de camino al «10» pintaría un error. */
  protected readonly queueSizeEditing = signal<QueueChannel | null>(null);

  protected queueSizeError(queue: ChannelQueue, channel: QueueChannel): string | undefined {
    if (queue.queueSizeType === 'per_agent' && this.queueSizeEditing() === channel) return undefined;
    const key = queueSizeErrorKey(queue);
    return key ? this.translate.instant(key) : undefined;
  }

  protected readonly queuePerAgentMin = QUEUE_PER_AGENT_MIN;
  protected readonly queuePerAgentMax = QUEUE_PER_AGENT_MAX;
  protected readonly formatQueueCount = formatQueueCount;

  protected setQueueType(channel: QueueChannel, value: unknown): void {
    if (value !== 'fixed' && value !== 'per_agent') return;
    const field = QUEUE_FIELD[channel];
    this.editar.emit(f => ({ ...f, [field]: { ...f[field], queueSizeType: value,
      queueSize: value === 'per_agent' && f[field].queueSizeType !== value ? QUEUE_PER_AGENT_MIN : f[field].queueSize } }));
  }

  /** De dónde sale cada mensaje de la cola de Teléfono: nada, la voz sintética o un .wav propio. */
  protected readonly audioSourceOptions = computed(() => {
    this.lang();
    return (['none', 'tts', 'file'] as const).map((value) => ({
      label: this.translate.instant(`groups.form.announcements.source_${value}`),
      value,
    }));
  });

  protected readonly queueSizeOptions = computed(() => {
    this.lang();
    return [
    { label: this.translate.instant('groups.form.advanced.queue_fixed'), value: 'fixed', description: this.translate.instant('groups.form.advanced.queue_fixed_desc') },
    { label: this.translate.instant('groups.form.advanced.queue_per_agent'), value: 'per_agent', description: this.translate.instant('groups.form.advanced.queue_per_agent_desc') },
    ];
  });

  protected onStrategyValueChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('strategy', value);
  }

  protected onChatSubStrategyChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('chatSubStrategy', value);
  }

  protected onChatStrategyValueChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('chatStrategy', value);
  }

  protected onEmailStrategyValueChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('emailStrategy', value);
  }

  protected onEmailSubStrategyChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('emailSubStrategy', value);
  }

  protected setAnnouncement<K extends keyof GroupAnnouncements>(key: K, value: GroupAnnouncements[K]): void {
    this.editar.emit((f) => ({ ...f, announcements: { ...f.announcements, [key]: value } }));
  }

  /** La cola de un canal: cada uno la suya. */
  protected setQueue<K extends keyof ChannelQueue>(channel: QueueChannel, key: K, value: ChannelQueue[K]): void {
    const field = QUEUE_FIELD[channel];
    this.editar.emit((f) => ({ ...f, [field]: { ...f[field], [key]: value } }));
  }

  /** Números de la cola: como los de Avanzado, un campo vaciado se queda en su valor anterior. */
  protected setQueueNumber(channel: QueueChannel, key: 'queueSize' | 'maxQueueWaitSec' | 'serviceLevelSec' | 'transferSec', value: unknown): void {
    if (typeof value === 'number' && Number.isFinite(value)) this.setQueue(channel, key, value);
  }

  protected setChat<K extends keyof ChatSettings>(key: K, value: ChatSettings[K]): void {
    this.editar.emit((f) => ({ ...f, chat: { ...f.chat, [key]: value } }));
  }

  protected setInactivityMinutes(value: unknown): void {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 1) this.setChat('inactivityMinutes', value);
  }

  /** Un mensaje de cola de UN subcanal, sin tocar los del otro. */
  protected setChatMessage(subchannel: ChatSubchannel, key: keyof ChatQueueMessages, value: string | null): void {
    this.editar.emit((f) => ({
      ...f,
      chat: {
        ...f.chat,
        queueMessages: {
          ...f.chat.queueMessages,
          [subchannel]: { ...f.chat.queueMessages[subchannel], [key]: value ?? '' },
        },
      },
    }));
  }

  /** «Dominios permitidos» del script de chat (decisión de producto, 2026-09-20): en qué webs se puede insertar sin que
   *  cualquiera lo copie. `sc-inputtags` los añade y los quita (DD-195); aquí se guardan en minúsculas, sin repetir y
   *  uno por etiqueta: un dominio no lleva comas ni espacios, así que «a.com, b.com» con Enter son dos. */
  protected setDomains(domains: readonly string[]): void {
    const limpios = [...new Set(domains.flatMap((d) => d.toLowerCase().split(/[\s,]+/)).filter(Boolean))];
    this.setAdvanced('allowedDomains', limpios);
  }

  /** El audio elegido: su nombre y su tamaño (demo: el archivo no se sube a ningún sitio). */
  protected onAudioFile(key: AudioKey, files: readonly File[]): void {
    const file = files[0];
    if (file) this.setAnnouncement(key, { name: file.name, size: file.size });
  }

  /** El audio elegido en el campo propio (música de espera y audio saliente): su nombre y su tamaño. */
  protected onAudioPicked(key: AudioKey, file: File): void {
    this.setAnnouncement(key, { name: file.name, size: file.size });
  }

  /** Lo que hay guardado de un audio, para el campo propio. */
  protected audioDe(key: string): AudioFile | null {
    return this.form().announcements[key as AudioKey];
  }

  /** Lo guardado de cada audio, para la lista del uploader. La misma lista mientras no cambie: el uploader la pinta
   *  cada vez que le llega una nueva. */
  private audioGuardado(key: AudioKey) {
    return computed<readonly AudioFile[]>(
      () => {
        const audio = this.form().announcements[key];
        return audio ? [audio] : [];
      },
      { equal: (a, b) => a.length === b.length && a.every((x, i) => x.name === b[i]!.name && x.size === b[i]!.size) },
    );
  }
  private readonly audiosGuardados: Readonly<Record<AudioKey, () => readonly AudioFile[]>> = {
    holdMusicFile: this.audioGuardado('holdMusicFile'),
    queueIdFile: this.audioGuardado('queueIdFile'),
    nextInLineFile: this.audioGuardado('nextInLineFile'),
    outboundAudioFile: this.audioGuardado('outboundAudioFile'),
  };
  /** Para la plantilla, que pasa la clave como texto. */
  protected audioGuardadoDe(key: string): readonly AudioFile[] {
    return this.audiosGuardados[key as AudioKey]();
  }

  /** «Audio saliente» lo habilita backoffice por cliente; sin él, el campo no sale (revisión del 2026-10-15). Esta
   *  demo lo tiene habilitado. */
  protected readonly conAudioSaliente = true;
  /** Los audios admiten .wav y .mp3 (desarrollo, 2026-10-15). */
  protected readonly audioAccept = '.wav,.mp3,audio/wav,audio/mpeg';

  /** Un mensaje periódico más por cada .wav elegido: cada 30 s hasta que se cambie. */
  protected onPeriodicFiles(files: readonly File[]): void {
    if (files.length === 0) return;
    this.setAnnouncement('periodicAnnouncements', [
      ...this.form().announcements.periodicAnnouncements,
      ...files.map((file) => ({ file: file.name, everySec: 30 })),
    ]);
  }

  protected setPeriodicFrequency(index: number, value: unknown): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 5) return;
    this.setAnnouncement(
      'periodicAnnouncements',
      this.form().announcements.periodicAnnouncements.map((a, i) => (i === index ? { ...a, everySec: value } : a)),
    );
  }

  protected removePeriodicAnnouncement(index: number): void {
    this.setAnnouncement('periodicAnnouncements', this.form().announcements.periodicAnnouncements.filter((_, i) => i !== index));
  }

  protected onSubStrategyChange(value: unknown): void {
    if (typeof value === 'string') this.updateField('subStrategy', value);
  }

  /** Ring All a la vez: dos agentes los tiene cualquiera; tres o más los activa el administrador (revisión del
   *  2026-10-15). Elegir más de lo permitido deja el valor en lo permitido y lo dice junto al campo: este aviso sale
   *  hasta que se cierra. */
  readonly ringAllBlocked = model(false);
  private readonly ringAllSelect = viewChild<SelectComponent>('ringAllSelect');

  protected onRingAllChange(value: unknown): void {
    if (typeof value !== 'number') return;
    if (value > RING_ALL_ALLOWED_MAX) {
      this.ringAllBlocked.set(true);
      this.updateField('ringAllAgents', RING_ALL_ALLOWED_MAX);
      // El desplegable ya pinta lo elegido, y el campo no cambia (seguía en lo permitido): se le devuelve lo permitido
      // en la vuelta siguiente, cuando su `ngModel` ya ha visto lo elegido y nota el cambio.
      setTimeout(() => this.ringAllSelect()?.value.set(RING_ALL_ALLOWED_MAX));
      return;
    }
    this.updateField('ringAllAgents', value);
  }

  protected onPhoneValueChange(phone: unknown): void {
    this.updateField('phone', typeof phone === 'string' ? phone : '');
  }
}
