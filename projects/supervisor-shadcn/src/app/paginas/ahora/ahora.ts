import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';

import { Barra } from '@app/comun/barra';
import { Barras, type BarraDeDatos } from '@app/comun/barras';
import { Cifra } from '@app/comun/cifra';
import { Cara, Vacio } from '@app/comun/piezas';
import { PRESENCIAS } from '@app/core/canales';
import { COLAS } from '@app/core/datos';
import { cuantos, num, pct, reloj, sumarDias } from '@app/core/formato';
import { Mundo, OBJETIVO } from '@app/core/mundo';
import { Refuerzos } from '@app/core/refuerzos';

import { Atencion, type Aviso } from './atencion';
import { Centralita } from './centralita';
import { Escucha } from './escucha';
import { Perdidas } from './perdidas';
import { Reforzar } from './reforzar';

const MEDIA_HORA = 1800;
interface Medida {
  readonly nombre: string;
  readonly detalle: string;
  readonly trozos: readonly { ancho: number; clase: string }[];
  readonly marca?: number;
}

@Component({
  selector: 'app-ahora',
  imports: [NgIcon, RouterLink, HlmButton, Barra, Barras, Cifra, Cara, Vacio, Centralita, Escucha, Perdidas, Reforzar],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra />
    <div class="pagina">
      <h2 class="flex flex-wrap items-baseline gap-x-2 text-2xl font-medium tracking-tight" [attr.aria-label]="titular()">@if (mundo.esperando().length; as n) { <app-cifra [valor]="n" aria-hidden="true" /><span aria-hidden="true">{{ n === 1 ? 'cliente esperando' : 'clientes esperando' }}</span> } @else { {{ titular() }} }</h2>
      <p class="text-muted-foreground mt-1 text-sm tabular-nums">{{ bajada() }}</p>

      <dl class="mt-6 grid gap-x-10 gap-y-5 @3xl:grid-cols-3">
        @for (k of medidas(); track k.nombre) {
          <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <dt>{{ k.nombre }}</dt><dd class="text-muted-foreground">{{ k.detalle }}</dd>
            <dd class="relative mt-2 w-full" aria-hidden="true">
              <div class="bg-muted flex h-1.5 gap-0.5 overflow-hidden rounded-full">@for (t of k.trozos; track $index) { <span class="transition-[width] duration-500" [class]="t.clase" [style.width.%]="t.ancho"></span> }</div>
              @if (k.marca; as m) { <span class="bg-foreground absolute -inset-y-1 w-0.5 rounded-full" [style.left.%]="m"></span> }
            </dd>
          </div>
        }
      </dl>

      <div class="mt-9 grid items-start gap-x-12 gap-y-10 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div class="grid min-w-0 gap-12 @max-4xl:contents">
          <section class="min-w-0 @max-4xl:order-1" aria-labelledby="t-centralita" data-guia="grupos">
            <h2 id="t-centralita" class="mb-3 font-medium @2xl:mb-4">Los grupos</h2>
            <app-centralita (persona)="persona.set($event)" (reforzar)="cola.set($event)" (mover)="mueve($event)" />
          </section>

          <section class="min-w-0 @max-4xl:order-3" aria-labelledby="t-dia">
            <h2 id="t-dia" class="font-medium">El día, cada media hora</h2>
            <p class="text-muted-foreground mt-1 mb-5 text-sm">{{ peorHora() }}</p>
            <app-barras [datos]="dia()" [series]="series" [alto]="280" descripcion="Conversaciones atendidas y perdidas de hoy, cada media hora" />
          </section>
        </div>

        <div class="grid gap-9 @max-4xl:contents">
          <section class="bg-muted/60 rounded-2xl px-4 pt-4 pb-1 @max-4xl:order-2" aria-labelledby="t-atencion">
            <h2 id="t-atencion" class="font-medium">Necesita tu atención</h2>
            <ul>
              @for (a of avisos(); track a.id) {
                <li class="border-foreground/8 flex gap-3 border-b py-4 last:border-0">
                  <ng-icon [name]="a.icono" class="mt-0.5 shrink-0 text-lg" [class]="a.tono === 'urgente' ? 'text-destructive' : 'text-warning-ink'" aria-hidden="true" />
                  <div class="min-w-0 flex-1">
                    <h3 class="text-sm font-medium">{{ a.titulo }}</h3>
                    <p class="text-muted-foreground mt-0.5 text-sm">{{ a.detalle }}</p>
                    <button hlmBtn size="sm" class="bg-background mt-3" variant="outline" (click)="hace(a)">{{ a.accion }}</button>
                  </div>
                </li>
              } @empty {
                <li><app-vacio icono="lucideCheckCheck" titulo="Nada más" texto="Las llamadas sin devolver y las pausas largas salen aquí." /></li>
              }
            </ul>
          </section>

          <section class="@max-4xl:order-4" aria-labelledby="t-equipo">
            <h2 id="t-equipo" class="font-medium">El turno</h2>
            <p class="text-muted-foreground mt-1 text-sm">{{ resumenDelTurno() }}</p>
            <ul class="relative -mx-2 mt-3 max-h-[26rem] overflow-y-auto">
              @for (e of turno(); track e.persona.id) {
                <li>
                  <button type="button" class="hover:bg-muted/60 focus-visible:ring-ring/50 flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left outline-none focus-visible:ring-3" (click)="persona.set(e.persona.id)">
                    <app-cara [nombre]="e.persona.name" [presencia]="e.presencia" />
                    <span class="min-w-0 flex-1"><span class="block truncate text-sm">{{ e.persona.name }}</span><span class="text-muted-foreground block truncate text-xs">{{ donde(e) }}</span></span>
                    <span class="text-xs tabular-nums" [class]="e.segundos > 2400 && estado(e.presencia).pausa ? 'text-destructive' : 'text-muted-foreground'">{{ reloj(e.segundos) }}</span>
                  </button>
                </li>
              }
            </ul>
            <a hlmBtn variant="ghost" class="mt-1 -ms-2.5" routerLink="/equipo/turno">Ver el turno por horas<ng-icon name="lucideArrowRight" /></a>
          </section>
        </div>
      </div>
    </div>

    <app-reforzar [(colaId)]="cola" />
    <app-perdidas [(abierto)]="perdidas" />
    <app-escucha [(personaId)]="persona" />
  `,
})
export class Ahora {
  readonly ver = input<string>();
  protected readonly mundo = inject(Mundo);
  protected readonly atencion = inject(Atencion);
  private readonly refuerzos = inject(Refuerzos);
  protected readonly cola = signal<number | null>(null);
  protected readonly persona = signal<number | null>(null);
  protected readonly perdidas = signal(false);
  protected readonly reloj = reloj;
  protected estado = (p: keyof typeof PRESENCIAS) => PRESENCIAS[p];

  constructor() {
    effect(() => this.ver() === 'perdidas' && this.perdidas.set(true));
  }

  protected readonly titular = computed(() => {
    const n = this.mundo.esperando().length;
    return n ? `${n === 1 ? 'Hay 1 cliente' : `Hay ${n} clientes`} esperando` : 'Nadie está esperando';
  });
  protected readonly bajada = computed(() => {
    const [primera] = this.mundo.esperando();
    if (!primera) return `${cuantos(this.mundo.hablando().length, 'conversación en curso', 'conversaciones en curso')}`;
    return `El que más lleva ${reloj(primera.segundos)}, en ${this.mundo.nombreDeCola(primera.grupoId)}`;
  });

  private readonly sinEmail = { grupos: COLAS.filter((c) => c.id !== 9).map((c) => c.id), canales: ['phone', 'chat', 'whatsapp'] as const };
  /** Tres medidas y no más: si se llega al objetivo, con cuánta gente se cuenta y a cuántos se les debe una llamada. */
  protected readonly medidas = computed<readonly Medida[]>(() => {
    const nivel = this.mundo.resumen(this.sinEmail)?.nivelDeServicio ?? 0;
    const equipo = this.mundo.equipo().filter((e) => e.presencia !== 'desconectado');
    const libres = equipo.filter((e) => e.presencia === 'disponible').length;
    const perdidas = this.mundo.perdidasHoy();
    const deben = this.mundo.porDevolver().length;
    return [
      { nombre: 'Contestadas a tiempo hoy', detalle: `${pct(nivel)}, objetivo ${OBJETIVO} %`, trozos: [{ ancho: nivel, clase: nivel < OBJETIVO ? 'bg-warning' : 'bg-success' }], marca: OBJETIVO },
      { nombre: 'Gente libre', detalle: `${libres} de ${equipo.length}`, trozos: [{ ancho: (libres / Math.max(1, equipo.length)) * 100, clase: 'bg-success' }] },
      { nombre: 'Llamadas por devolver', detalle: `${deben} de ${num(perdidas)} perdidas`, trozos: [{ ancho: (deben / Math.max(1, perdidas)) * 100, clase: 'bg-destructive' }] },
    ];
  });

  protected readonly series = [
    { nombre: 'Atendidas', color: 'var(--chart-1)' },
    { nombre: 'Perdidas', color: 'var(--destructive)' },
    { nombre: 'Lo que suele venir', color: 'var(--chart-2)' },
  ];
  /** Lo que queda de día se pinta con lo que entró el mismo día de la semana pasada. */
  private readonly previsto = computed(() => this.mundo.fotoDe(sumarDias(this.mundo.hoy(), -7)).contactos.filter((c) => c.direccion === 'in' && c.canal !== 'email'));
  /** La gráfica va por medias horas: no hace falta rehacerla cada dos segundos, basta con cada minuto. */
  private readonly minuto = computed(() => Math.floor(this.mundo.segundo() / 60));
  protected readonly dia = computed<readonly BarraDeDatos[]>(() => {
    const ahora = this.minuto() * 60;
    const foto = this.mundo.foto();
    if (!foto) return [];
    const desde = 8 * 3600;
    return Array.from({ length: 24 }, (_, i) => {
      const t = desde + i * MEDIA_HORA;
      const suyos = foto.contactos.filter((c) => c.direccion === 'in' && c.canal !== 'email' && c.llegada >= t && c.llegada < t + MEDIA_HORA);
      const atendidas = suyos.filter((c) => c.estado === 'atendida' || c.estado === 'en_curso').length;
      const perdidas = suyos.filter((c) => c.estado !== 'atendida' && c.estado !== 'en_curso' && c.estado !== 'esperando').length;
      const h = (s: number) => `${Math.floor(s / 3600)}:${String((s % 3600) / 60).padStart(2, '0')}`;
      const suele = t > ahora ? this.previsto().filter((c) => c.llegada >= t && c.llegada < t + MEDIA_HORA).length : 0;
      return { etiqueta: h(t), larga: `De ${h(t)} a ${h(t + MEDIA_HORA)}`, valores: [atendidas, perdidas, suele] };
    });
  });
  protected readonly peorHora = computed(() => {
    const peor = this.dia().reduce<BarraDeDatos | null>((a, d) => (d.valores[1] > (a?.valores[1] ?? 0) ? d : a), null);
    return peor ? `Lo peor, a las ${peor.etiqueta}: ${cuantos(peor.valores[1], 'perdida', 'perdidas')}` : 'Sin llamadas perdidas por ahora';
  });

  /** Lo de los grupos ya se ve en el tablero de al lado: aquí, lo demás. */
  protected readonly avisos = computed(() => this.atencion.avisos().filter((a) => !/^(cola|nivel)/.test(a.id)));
  protected readonly turno = computed(() => {
    const orden = { disponible: 1, hablando: 0 } as Readonly<Record<string, number>>;
    return [...this.mundo.equipo()].sort((a, b) => (orden[b.presencia] ?? 2) - (orden[a.presencia] ?? 2) || b.segundos - a.segundos);
  });
  protected readonly resumenDelTurno = computed(() => {
    const e = this.mundo.equipo();
    const hablan = e.filter((x) => x.presencia === 'hablando').length;
    const pausa = e.filter((x) => PRESENCIAS[x.presencia].pausa).length;
    return `${hablan} hablando y ${pausa} en pausa. Toca a alguien para escucharle o ayudarle.`;
  });
  protected donde(e: ReturnType<Mundo['equipo']>[number]): string {
    const [c] = e.suyas;
    const ayuda = this.refuerzos.activos().find((r) => r.personaId === e.persona.id);
    if (ayuda && !c) return `De refuerzo en ${this.mundo.nombreDeCola(ayuda.colaId).split(',')[0]}`;
    return c ? `Hablando en ${this.mundo.nombreDeCola(c.grupoId).split(',')[0]}` : PRESENCIAS[e.presencia].nombre;
  }

  protected hace(a: Aviso): void {
    if (a.hacer.tipo === 'reforzar') this.cola.set(a.hacer.colaId);
    else if (a.hacer.tipo === 'perdidas') this.perdidas.set(true);
    else this.mundo.cambiarPresencia(a.hacer.personaId, 'disponible');
  }
  protected mueve(m: { personaId: number; colaId: number }): void {
    this.refuerzos.suma(m.colaId, [m.personaId], 'calma');
  }
}
