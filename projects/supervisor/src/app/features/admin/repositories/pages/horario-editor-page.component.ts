import { afterNextRender, Component, computed, DestroyRef, type ElementRef, inject, Injector, type OnInit, signal, type TemplateRef, viewChild } from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { type Popover, PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import {
  ScButtonComponent,
  ScChipComponent,
  ScInputTextComponent,
  ScSearchComponent,
  ScSelectComponent,
} from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';

import type { DirtyAware } from '@core/guards';
import { useTopbarActions } from '@core/layout/top-bar/use-topbar-actions';
import { injectAlertModal, injectAlertModalConTercero, ResultadoAccionService } from '@core/services';
import { LanguageService } from '@core/services/language.service';
import { injectLangChange } from '@core/utils/lang-change';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { ayudaDeObligatorio, dejoElCampo, ocasionDeAvisar } from '@shared/utils/alta-secciones';
import { nombreDeCopia } from '@shared/utils/copy-name';
import { useAndamiajeDeEditor } from '@shared/utils/andamiaje-editor';
import { createFormDirtyState } from '@shared/utils/form-dirty-state';

import { HorarioSemanaVistaComponent } from '../components/horario/horario-semana-vista.component';
import { DIAS_DE_LA_SEMANA } from '../components/horario/horario-semana.component';
import { subcanalesConHorario } from '../state/horario-uso.service';
import { CLAVE_DE_USO, ICONO_DE_USO, type TipoDeUso, usosDelHorario } from '../state/horario-usos';
import {
  DESCRIPCION_MAXIMA,
  type Horario,
  NOMBRE_MAXIMO,
  normalizarHorario,
  partirMedianoche,
  resumenDeLaSemana,
  type Semana,
  unirMedianoche,
  validarSemana,
  zonaParaUnoNuevo,
} from '../state/horarios.core.mjs';
import { HorariosStore } from '../state/horarios.store';
import { opcionesDeZona, relojDeAlli, sinAcentos, zonaDeQuienMira } from '../state/zonas-horarias';

type Borrador = Omit<Horario, 'id'>;

const VACIO: Borrador = {
  name: '',
  timezone: 'Europe/Madrid',
  description: '',
  status: 'active',
  // De primeras, sin configurar: ningún día tiene franjas ni está cerrado.
  week: [[], [], [], [], [], [], []],
  periods: [],
  specials: [],
  holidayCalendarIds: [],
};

const FALTA_NOMBRE = 'repositories.horarios.errors.name_required';
/** Lo que cambia CUÁNDO se atiende (no el nombre ni la descripción): si el horario se usa, guardar lo avisa. */
const CAMPOS_DE_HORAS: ReadonlySet<string> = new Set(['week', 'timezone', 'periods', 'specials', 'holidayCalendarIds']);
/** Cuántos pasos se pueden deshacer con Ctrl/Cmd + Z. */
const MAX_PASOS = 50;
/** «Aplicado en»: un tooltip no se desplaza, así que enseña como mucho estos nombres y «y N más» (como `sc-group-popover`). */
const NOMBRES_EN_TOOLTIP = 15;
/** Un nombre suelto en su chip, como mucho de estas letras; más largo, acaba en «…» y el entero sale en su tooltip. */
const NOMBRE_EN_CHIP = 32;
/** La lista entera de un sitio lleva buscador con más de estos nombres (como el globo de Columnas). */
const BUSCADOR_DESDE = 12;
/** En el tooltip, cada nombre en una línea: más largo que esto, acaba en «…» (15 nombres de 100 letras medían 1.231 px de alto). */
const NOMBRE_EN_TOOLTIP = 30;
const acortar = (texto: string, max: number): string => (texto.length > max ? `${texto.slice(0, max - 1).trimEnd()}…` : texto);
const ES_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);
/** Lo que se edita: las noches en sus dos trozos (`partirMedianoche`). Lo que se guarda: las noches enteras otra vez. */
const paraEditar = (b: Borrador): Borrador => ({ ...b, week: partirMedianoche(b.week) });
const paraGuardar = (b: Borrador): Borrador => ({ ...b, week: unirMedianoche(b.week) });

/**
 * El editor de un horario: cuándo se atiende. A la izquierda, sus reglas (la semana habitual, los periodos y las
 * fechas especiales y festivos); a la derecha, el año resultante, que se repinta con cada cambio y dice de cada día sus
 * horas y quién las decide. Va en su ruta, como las fichas: Guardar y «Descartar cambios» suben a la barra de arriba.
 */
@Component({
  selector: 'sc-horario-editor-page',
  host: {
    '(document:keydown)': 'onKeydown($event)',
  },
  imports: [
    HorarioSemanaVistaComponent,
    ScButtonComponent,
    PopoverModule,
    RouterLink,
    ScChipComponent,
    ScInputTextComponent,
    ScSearchComponent,
    ScSelectComponent,
    ScIconComponent,
    TooltipModule,
    TranslateModule,
  ],
  templateUrl: './horario-editor-page.component.html',
  styleUrl: './horario-editor-page.component.scss',
})
export class HorarioEditorPageComponent implements DirtyAware, OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly store = inject(HorariosStore);
  private readonly groupsStore = inject(GroupsStore);
  private readonly resultado = inject(ResultadoAccionService);
  private readonly alertModal = injectAlertModal();
  private readonly alertModalConTercero = injectAlertModalConTercero();
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly lang = injectLangChange();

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
  /** El horario que se edita. Señal: la misma página pasa a otro horario sin desmontarse (al guardar como copia), y «Aplicado en»
   *  tiene que seguirlo; como campo suelto, la copia enseñaba los sitios del original (DD-277). */
  private readonly horarioId = signal<number | null>(null);

  /** La miga de la edición dice el nombre guardado (DD-238); al crear, el de la ruta. */
  private readonly nombreGuardado = signal<string | null>(null);

  protected readonly form = signal<Borrador>(VACIO);
  private readonly dirtyState = createFormDirtyState(() => this.form());
  readonly formDirty = this.dirtyState.dirty;

  /**
   * Solo las reglas, para el calendario: teclear el nombre no cambia ninguna, y sin esto el año (365 días) se volvía a
   * calcular con cada tecla. Medido con la CPU frenada 6 veces: 80-100 ms por tecla antes (DD-252).
   */
  protected readonly reglas = computed(
    () => {
      const { week, periods, specials, holidayCalendarIds } = this.form();
      return { week, periods, specials, holidayCalendarIds };
    },
    { equal: (a, b) => a.week === b.week && a.periods === b.periods && a.specials === b.specials && a.holidayCalendarIds === b.holidayCalendarIds },
  );


  /* ── Lo que falta (DD-219): el nombre y una semana que valga ──────────────────────────────────────────────────── */

  /** Se valida la semana tal como se guarda: un turno de noche, entero (en el mapa va partido en dos días). */
  protected readonly faltaDeSemana = computed(() => validarSemana(unirMedianoche(this.form().week)));
  /** Lo que cabe en el título y el subtítulo sin cortarse (límites del horario, `horarios.core`). */
  protected readonly nombreMaximo = NOMBRE_MAXIMO;
  protected readonly descripcionMaxima = DESCRIPCION_MAXIMA;
  private readonly faltas = computed<readonly string[]>(() => {
    const semana = this.faltaDeSemana();
    return [...(this.form().name.trim() ? [] : [FALTA_NOMBRE]), ...(semana ? [`repositories.horarios.errors.week_${semana.codigo}`] : [])];
  });
  private readonly ocasion = ocasionDeAvisar({
    editando: () => this.mode() === 'edit',
    cambios: () => this.formDirty(),
    faltas: this.faltas,
  });
  private readonly faltaElNombre = computed(() => this.faltas().includes(FALTA_NOMBRE));
  protected readonly nameError = computed<string | undefined>(() => {
    this.lang();
    return this.faltaElNombre() && this.ocasion.acusa(FALTA_NOMBRE) ? this.translate.instant(FALTA_NOMBRE) : undefined;
  });
  protected readonly nameHint = computed<string | undefined>(() => {
    this.lang();
    return this.faltaElNombre() && !this.ocasion.acusa(FALTA_NOMBRE) ? ayudaDeObligatorio(this.translate.instant(FALTA_NOMBRE)) : undefined;
  });

  /**
   * El cursor se pone solo en el nombre de un horario nuevo (DD-272 §3). Salir de ahí sin haber escrito, que es lo que hace el
   * primer clic en el mapa, no es dejar el campo vacío: el aviso sigue en gris hasta que se escriba y se borre, o se intente
   * guardar (DD-277). Si se entra a mano, cuenta como siempre (DD-219).
   */
  private nombreAutoenfocado = false;
  protected dejarNombre(event: FocusEvent): void {
    if (this.nombreAutoenfocado) {
      this.nombreAutoenfocado = false;
      return;
    }
    if (this.faltaElNombre() && dejoElCampo(event)) this.ocasion.tocar(FALTA_NOMBRE);
  }

  protected readonly canSave = computed(() => this.faltas().length === 0 && (this.mode() === 'create' || this.formDirty()));
  protected readonly motivoApagado = computed(() => {
    this.lang();
    if (this.canSave()) return '';
    return this.translate.instant(this.faltas()[0] ?? 'common.no_changes');
  });

  /* ── Lo que se enseña ─────────────────────────────────────────────────────────────────────────────────────────── */

  private readonly diasCortos = computed(() => {
    this.lang();
    return DIAS_DE_LA_SEMANA.map((d) => this.translate.instant(`repositories.horarios.days_short.${d}`) as string);
  });

  private resumen(semana: Semana): string {
    return resumenDeLaSemana(semana, this.diasCortos(), this.translate.instant('repositories.horarios.closed'), this.translate.instant('repositories.horarios.all_day'));
  }

  private readonly traducir = (clave: string, params?: Record<string, string>): string => this.translate.instant(clave, params) as string;
  /** La zona elegida, aparte del formulario: escribir el nombre no rehace la lista de zonas. */
  private readonly zonaElegida = computed(() => this.form().timezone);
  /**
   * Las zonas como se leen («Ciudad de México (UTC-6)», ver `zonas-horarias`): primero la elegida y las que ya usan los
   * horarios de la cuenta, luego las de siempre y al final el resto. Se busca con o sin acentos y por el nombre técnico.
   */
  protected readonly zonas = computed(() => {
    this.lang();
    const enUso = [this.zonaElegida(), ...this.store.items().map((h) => h.timezone)];
    return opcionesDeZona(enUso, this.traducir, new Date(), this.language.locale());
  });

  /** El instante de ahora, al minuto: lo que marca el reloj de la zona del horario. */
  private readonly ahora = signal(Date.now());
  /**
   * Bajo la zona, cuando su reloj no marca lo mismo que el de quien mira, qué hora es allí y cuánto va de un reloj a otro
   * («Ahora allí: 5:00 (7 h menos que tú)», DD-289): la cuenta que posventa hacía a mano con cada servicio de otro país. Con la
   * misma hora, nada (DD-272 §4: cada dato, una vez).
   */
  protected readonly relojAlli = computed(() => {
    this.lang();
    return relojDeAlli(this.zonaElegida(), new Date(this.ahora()), this.traducir, this.language.locale());
  });


  /** Las cabeceras de las dos tablas, en el idioma de la app. */
  /** Los grupos que atienden con este horario (DD-152): cambiarlo les cambia a ellos. */
  protected readonly grupos = computed(() => {
    const id = this.horarioId();
    if (id === null || this.mode() !== 'edit') return [];
    return this.groupsStore.groups().filter((g) => subcanalesConHorario(g).some((s) => s.id === id));
  });
  /** Dónde se usa: por sitios (grupos y calendarios), cada uno con sus nombres. */
  protected readonly usos = computed(() => usosDelHorario(this.mode() === 'edit' ? this.horarioId() : null, this.groupsStore.groups()));

  /** Cuántos sitios usan este horario (para el aviso al guardar). */
  private readonly cuantosDe = (tipo: TipoDeUso): number => this.usos().find((u) => u.tipo === tipo)?.items.length ?? 0;
  protected readonly nGrupos = computed(() => this.cuantosDe('grupos'));
  protected readonly nCalendarios = computed(() => this.cuantosDe('calendarios'));
  protected readonly totalUsos = computed(() => this.nGrupos() + this.nCalendarios());
  /** «7 grupos y 5 calendarios», para el aviso al guardar. */
  private readonly usosTexto = computed(() => {
    this.lang();
    const partes = this.usos().map((u) => this.cuantos(u.tipo, u.items.length));
    return partes.join(` ${this.translate.instant('repositories.horarios.usage_and')} `);
  });

  /** «12 grupos», «1 calendario». */
  private cuantos(tipo: TipoDeUso, n: number): string {
    return this.translate.instant(`repositories.horarios.usage_${CLAVE_DE_USO[tipo]}${n === 1 ? '_one' : ''}`, { count: n }) as string;
  }

  /**
   * «Aplicado en»: un chip por sitio con su cifra o, si es uno solo, su nombre (acortado si es largo). Al pasar el ratón, los
   * primeros nombres y «y N más»; al pulsarlo (o con Intro), la lista entera en un globo pegado a él.
   */
  protected readonly chipsDeUso = computed(() => {
    this.lang();
    return this.usos().map((u) => {
      const nombres = u.items.map((i) => i.nombre);
      const uno = nombres.length === 1 ? nombres[0]! : null;
      const largo = uno !== null && uno.length > NOMBRE_EN_CHIP;
      const resto = nombres.length - NOMBRES_EN_TOOLTIP;
      const mas = resto > 0 ? [this.translate.instant('repositories.horarios.usage_more', { count: resto }) as string] : [];
      return {
        tipo: u.tipo,
        icono: ICONO_DE_USO[u.tipo],
        etiqueta: uno === null ? this.cuantos(u.tipo, nombres.length) : acortar(uno, NOMBRE_EN_CHIP),
        // Cada nombre, en una línea del tooltip: los largos, acortados (enteros en la lista).
        tip: uno === null ? [...nombres.slice(0, NOMBRES_EN_TOOLTIP).map((n) => acortar(n, NOMBRE_EN_TOOLTIP)), ...mas].join('\n') : largo ? uno : '',
        // Acortado, el lector oye el nombre entero.
        aria: largo ? uno : null,
      };
    });
  });

  /** El globo de la lista, del ancho del campo de zona (encima del que suele abrirse) y sin el relleno de PrimeNG. */
  protected readonly estiloListaDeUsos = { width: 'var(--sc-spacing-18)' };
  protected readonly ptListaDeUsos = { content: { style: { padding: '0' } } };
  private readonly listaDeUsos = viewChild<Popover>('listaDeUsos');
  private readonly cajaDeUsos = viewChild<ElementRef<HTMLElement>>('cajaDeUsos');
  /** El sitio cuya lista se enseña (se queda al cerrar, para que el globo no se vacíe mientras se va). */
  protected readonly usoAbierto = signal<TipoDeUso | null>(null);
  protected readonly listaVisible = signal(false);
  protected readonly buscarUso = signal('');
  private origenDeUsos: HTMLElement | null = null;

  /** La lista entera de un sitio: con buscador si son muchos (con o sin tildes); cada grupo lleva a su ficha. */
  protected readonly listaVista = computed(() => {
    const tipo = this.usoAbierto();
    const uso = tipo ? this.usos().find((u) => u.tipo === tipo) : undefined;
    if (!tipo || !uso) return null;
    this.lang();
    const consulta = this.buscarUso().trim();
    const q = sinAcentos(consulta).toLowerCase();
    return {
      titulo: this.cuantos(tipo, uso.items.length),
      buscable: uso.items.length > BUSCADOR_DESDE,
      buscar: this.translate.instant(`repositories.horarios.usage_search_${CLAVE_DE_USO[tipo]}`) as string,
      items: q ? uso.items.filter((i) => sinAcentos(i.nombre).toLowerCase().includes(q)) : uso.items,
      consulta,
    };
  });

  protected abrirUsos(tipo: TipoDeUso, event: Event): void {
    if (this.usoAbierto() !== tipo) this.buscarUso.set('');
    this.usoAbierto.set(tipo);
    this.listaDeUsos()?.toggle(event);
  }

  /** Abierta: el foco, al buscador (o a la lista); se recuerda el chip para volver a él al cerrar. */
  protected usosAbiertos(): void {
    this.listaVisible.set(true);
    const activo = document.activeElement;
    if (activo instanceof HTMLElement && activo !== document.body && !activo.closest('.p-popover')) this.origenDeUsos = activo;
    const caja = this.cajaDeUsos()?.nativeElement;
    (caja?.querySelector<HTMLElement>('input') ?? caja)?.focus({ preventScroll: true });
  }

  protected usosCerrados(): void {
    this.listaVisible.set(false);
    const origen = this.origenDeUsos;
    this.origenDeUsos = null;
    const activo = document.activeElement;
    if (origen?.isConnected && (!activo || activo === document.body || !!activo.closest('.p-popover'))) origen.focus({ preventScroll: true });
  }

  protected readonly iconoDeUso = ICONO_DE_USO;

  /** El horario tal como está guardado; `null` al crear. */
  private readonly guardado = signal<Borrador | null>(null);

  /* ── Deshacer paso a paso (Ctrl/Cmd + Z) y «Descartar cambios» (todo) ──────────────────────────────────────────── */

  /**
   * Cada paso guarda solo lo que deshace: la semana y la zona. Guardar el borrador entero devolvía también el nombre y la
   * descripción de antes, escritos después del gesto que se deshacía (DD-277). «Descartar cambios» sí guarda todo: ⌘Z lo
   * recupera entero.
   */
  private atras: Partial<Borrador>[] = [];
  private adelante: Partial<Borrador>[] = [];
  /** De un borrador, lo mismo que guarda el paso (sus claves). */
  private lo(claves: Partial<Borrador>): Partial<Borrador> {
    const f = this.form();
    return Object.fromEntries(Object.keys(claves).map((k) => [k, f[k as keyof Borrador]])) as Partial<Borrador>;
  }
  protected readonly ayudaDescartar = computed(() => {
    this.lang();
    return this.translate.instant('repositories.horarios.discard_hint', { key: ES_MAC ? '⌘Z' : 'Ctrl+Z' }) as string;
  });

  /** Ctrl/Cmd + Z: vuelve al estado de antes del último cambio de la semana o de la zona (lo escrito en un campo lo deshace el campo). */
  private deshacer(): void {
    const previo = this.atras.pop();
    if (!previo) return;
    this.adelante.push(this.lo(previo));
    this.form.update((f) => ({ ...f, ...previo }));
  }

  private rehacer(): void {
    const siguiente = this.adelante.pop();
    if (!siguiente) return;
    this.atras.push(this.lo(siguiente));
    this.form.update((f) => ({ ...f, ...siguiente }));
  }

  private olvidarPasos(): void {
    this.atras = [];
    this.adelante = [];
  }

  /* ── Ir a Festivos: sale del horario, así que con cambios pide guardar antes, como «Gestionar en Repositorios» del
   *    grupo (SISMAC-4058). Con Cmd+clic o el botón central se abre en otra pestaña sin preguntar. ─────────────────── */

  protected readonly festivosHref = inject(LocationStrategy).prepareExternalUrl('/admin/festivos');
  private destinoTrasGuardar: string | null = null;

  protected irAFestivos(event: MouseEvent): void {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void this.salirAFestivos();
  }

  /** A la lista de calendarios, o al editor de uno (el «Editar festivos» del día elegido en el año, DD-254). */
  private async salirAFestivos(destino = '/admin/festivos'): Promise<void> {
    if (!this.formDirty()) {
      void this.router.navigateByUrl(destino);
      return;
    }
    const guardar = await this.alertModal({
      variant: 'info',
      surface: 'plain',
      title: this.translate.instant('repositories.horarios.festivos_leave.title'),
      message: this.translate.instant('repositories.horarios.festivos_leave.body'),
      actionLabel: this.translate.instant('common.save'),
      secondaryActionLabel: this.translate.instant('common.discard_keep'),
    });
    if (!guardar) return;
    this.destinoTrasGuardar = destino;
    this.save();
  }

  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  /* ── El nombre, escrito en el título (DD-272); la descripción va en su caja (DD-293) ──────────────────────────── */

  /** Lo que tenía el campo al entrar: Esc lo devuelve. */
  private alEntrar = '';
  protected recordarAlEntrar(event: FocusEvent): void {
    this.alEntrar = (event.target as HTMLInputElement).value;
  }
  /** Esc: deja el texto como estaba al entrar y sale del campo. */
  protected volverAlSalir(event: Event, campo: 'name'): void {
    const input = event.target as HTMLInputElement;
    input.value = this.alEntrar;
    this.update(campo, this.alEntrar);
    input.blur();
  }

  ngOnInit(): void {
    // La misma página sirve otro horario sin desmontarse (al guardar como copia se pasa a la copia): se carga cada vez que cambia el id.
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => this.cargar(p.get('id')));
    const reloj = setInterval(() => this.ahora.set(Date.now()), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(reloj));
  }

  private cargar(raw: string | null): void {
    this.olvidarPasos();
    this.ocasion.olvidar();
    if (raw === null) {
      // Un horario nuevo nace en la zona que más usa la cuenta (sin ninguno, en la de quien lo crea), no en una fija (DD-289).
      this.form.set({ ...VACIO, timezone: zonaParaUnoNuevo(this.store.items().map((h) => h.timezone), zonaDeQuienMira()) });
      this.seedFromDuplicate();
      this.dirtyState.markPristine();
      // Un horario nuevo empieza por su nombre: el cursor, en el título (DD-272).
      afterNextRender(
        () => {
          const campo = document.getElementById('horario-name');
          if (!campo) return;
          campo.focus({ preventScroll: true });
          // Solo si el cursor llegó de verdad: si no, la primera salida del campo cuenta como siempre.
          this.nombreAutoenfocado = document.activeElement === campo;
        },
        { injector: this.injector },
      );
      return;
    }
    const horario = this.store.items().find((h) => h.id === Number(raw));
    if (!horario) {
      void this.router.navigateByUrl('/admin/horarios', { replaceUrl: true });
      return;
    }
    this.mode.set('edit');
    this.horarioId.set(horario.id);
    this.nombreGuardado.set(horario.name);
    const { id: _id, ...datos } = normalizarHorario(horario as unknown as Record<string, unknown>) as Horario;
    // En el mapa, una noche (23–7) se edita en sus dos trozos; al guardar vuelve a ser una (`paraEditar`, `paraGuardar`).
    this.form.set(paraEditar(datos));
    this.guardado.set(datos);
    this.dirtyState.markPristine();
  }

  /** Duplicar es un alta (DD-234): `?seedFromId` abre «Nuevo horario» con los datos del original y su nombre «X (1)». */
  private seedFromDuplicate(): void {
    const seed = this.route.snapshot.queryParamMap.get('seedFromId');
    if (!seed) return;
    const origen = this.store.items().find((h) => h.id === Number(seed));
    if (!origen) {
      void this.router.navigateByUrl('/admin/horarios', { replaceUrl: true });
      return;
    }
    const { id: _id, ...datos } = normalizarHorario(origen as unknown as Record<string, unknown>) as Horario;
    this.form.set(paraEditar({ ...datos, name: nombreDeCopia(origen.name, this.store.items().map((h) => h.name)) }));
  }

  protected update<K extends keyof Borrador>(key: K, value: Borrador[K]): void {
    // Cada gesto sobre la semana (o la zona) es un paso que Ctrl/Cmd + Z deshace; el nombre y la descripción los deshace su campo.
    if (key !== 'name' && key !== 'description') {
      const { week, timezone } = this.form();
      this.atras = [...this.atras.slice(-(MAX_PASOS - 1)), { week, timezone }];
      this.adelante = [];
    }
    if (key === 'name') this.nombreAutoenfocado = false;
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  /* ── Guardar ──────────────────────────────────────────────────────────────────────────────────────────────────── */

  protected save(): void {
    // El botón está apagado si falta algo, pero se llega aquí también con Ctrl/Cmd + S: dice lo que falta y lleva al campo.
    if (this.faltas().length > 0) {
      this.ocasion.intentar();
      if (this.faltaElNombre()) document.getElementById('horario-name')?.focus();
      return;
    }
    if (!this.canSave()) return;
    if (this.mode() === 'edit' && this.totalUsos() > 0 && [...this.dirtyState.changedKeys()].some((k) => CAMPOS_DE_HORAS.has(k))) {
      void this.guardarConUsos();
      return;
    }
    this.guardar();
  }

  /**
   * Guardar un horario que se usa cambia las horas de todos esos sitios: se dice antes cuántos son y se ofrece guardarlo como
   * copia (un horario nuevo con estas horas, sin tocar el que se usa).
   */
  private async guardarConUsos(): Promise<void> {
    const n = this.totalUsos();
    const respuesta = await this.alertModalConTercero({
      variant: 'info',
      surface: 'plain',
      title: this.translate.instant(`repositories.horarios.save_in_use.title${n === 1 ? '_one' : ''}`, { count: n }),
      message: this.translate.instant(`repositories.horarios.save_in_use.body${n === 1 ? '_one' : ''}`, { uses: this.usosTexto() }),
      actionLabel: this.translate.instant('common.save'),
      secondaryActionLabel: this.translate.instant('common.cancel'),
      tertiaryActionLabel: this.translate.instant('repositories.horarios.save_in_use.copy'),
    });
    if (respuesta === 'action') this.guardar();
    else if (respuesta === 'tertiary') this.guardarComoCopia();
  }

  /** Un horario nuevo con lo que hay en pantalla y el nombre «X (1)»; el de verdad queda como estaba. */
  private guardarComoCopia(): void {
    const f = this.form();
    const nombre = nombreDeCopia(f.name.trim(), this.store.items().map((h) => h.name));
    const created = this.store.addItem(paraGuardar({ ...f, name: nombre, description: f.description.trim() }));
    this.form.set(this.dirtyState.pristineValue());
    this.olvidarPasos();
    const creado = this.translate.instant('repositories.horarios.toasts.created', { name: created.name });
    void this.router.navigateByUrl(`/admin/horarios/editar/${created.id}`).then(() => this.resultado.contar(creado));
  }

  private guardar(): void {
    this.ocasion.olvidar();
    this.olvidarPasos();
    const f = this.form();
    const draft: Borrador = paraGuardar({ ...f, name: f.name.trim(), description: f.description.trim() });
    if (this.mode() === 'create') {
      const created = this.store.addItem(draft);
      this.dirtyState.markPristine();
      const creado = this.translate.instant('repositories.horarios.toasts.created', { name: created.name });
      // El toast, ya en la ficha a la que se llega (DD-211 §5); o en Festivos, si se guardó para ir allí.
      const destino = this.destinoTrasGuardar ?? `/admin/horarios/editar/${created.id}`;
      this.destinoTrasGuardar = null;
      void this.router.navigateByUrl(destino, { replaceUrl: destino !== '/admin/festivos' }).then(() => this.resultado.contar(creado));
      return;
    }
    this.store.updateItem(this.horarioId()!, draft);
    this.nombreGuardado.set(draft.name);
    this.guardado.set(draft);
    this.form.set(paraEditar(draft));
    this.dirtyState.markPristine();
    this.resultado.contar(this.translate.instant('repositories.horarios.toasts.updated', { name: draft.name }));
    if (this.destinoTrasGuardar) {
      void this.router.navigateByUrl(this.destinoTrasGuardar);
      this.destinoTrasGuardar = null;
    }
  }

  /** Vuelve a lo guardado sin preguntar (DD-273), pero no sin vuelta atrás: está a un paso de «Guardar», y ⌘Z lo recupera todo (DD-277). */
  protected discard(): void {
    this.atras = [...this.atras.slice(-(MAX_PASOS - 1)), { ...this.form() }];
    this.adelante = [];
    this.form.set(this.dirtyState.pristineValue());
    this.ocasion.olvidar();
  }

  /** ⌘Z / Ctrl+Z deshace el último gesto y ⇧⌘Z (o Ctrl+Y) lo rehace, fuera de los campos de texto, que tienen el suyo. ⌘S va por el andamiaje. */
  protected onKeydown(event: KeyboardEvent): void {
    const mod = event.metaKey || event.ctrlKey;
    const tecla = event.key.toLowerCase();
    const objetivo = event.target as HTMLElement | null;
    if (!mod || objetivo?.closest('input, textarea, select, [contenteditable="true"], .p-overlay, .p-popover, .p-dialog')) return;
    if (tecla === 'z' && !event.shiftKey) {
      event.preventDefault();
      this.deshacer();
    } else if ((tecla === 'z' && event.shiftKey) || (tecla === 'y' && !ES_MAC)) {
      event.preventDefault();
      this.rehacer();
    }
  }
}
