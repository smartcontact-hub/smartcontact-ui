import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';

import { Barras } from '@app/comun/barras';
import { Cabecera, type Opcion, Selector } from '@app/comun/piezas';
import { dec, diaCorto, num, sumarDias } from '@app/core/formato';
import { Historico, mesesDeLey } from '@app/core/historico';
import { FUERA_DE_HORARIO, Mundo } from '@app/core/mundo';
import { MOTIVOS } from '@app/core/motivos';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const HORAS = Array.from({ length: 13 }, (_, i) => i + 8);
const LEY = 95;

/** Tres preguntas, no un almacén de informes. Cada una se contesta en el título y se demuestra debajo. */
@Component({
  selector: 'app-analisis',
  imports: [NgIcon, NgTemplateOutlet, RouterLink, HlmCardImports, HlmTabsImports, HlmSkeletonImports, Barras, Cabecera, Selector],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="entra">
      <app-cabecera titulo="Análisis" [texto]="periodo()">
        <app-select [opciones]="opcionesDeCola()" [(valor)]="cola" etiqueta="Cola" class="w-52" />
      </app-cabecera>

      <hlm-tabs tab="motivos" class="mt-5">
        <div class="sin-barra -mx-4 overflow-x-auto px-4">
          <hlm-tabs-list aria-label="Preguntas">
            <button hlmTabsTrigger="motivos">¿Por qué llaman?</button>
            <button hlmTabsTrigger="horas">¿Cuándo no llegamos?</button>
            <button hlmTabsTrigger="ley">¿Cumplimos la ley?</button>
          </hlm-tabs-list>
        </div>

        <div hlmTabsContent="motivos" class="mt-4">
          @if (motivos(); as ms) {
            <section hlmCard>
              <div hlmCardHeader>
                <h2 hlmCardTitle class="text-lg">{{ fraseDeMotivos() }}</h2>
                <p hlmCardDescription>Última semana completa. El cambio es contra la semana anterior. Toca un motivo para oír sus conversaciones.</p>
              </div>
              <div hlmCardContent>
                <div class="text-muted-foreground mb-1 grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem] gap-4 text-xs md:grid-cols-[13rem_minmax(0,1fr)_4.5rem_5.5rem]">
                  <span>Motivo</span><span class="max-md:hidden"></span><span class="text-right">Cambio</span><span class="text-right">Enfadados</span>
                </div>
                <ol>
                  @for (m of ms; track m.id) {
                    <li>
                      <a routerLink="/conversaciones" [queryParams]="{ motivo: m.id }" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 grid grid-cols-[minmax(0,1fr)_4.5rem_5.5rem] items-center gap-x-4 gap-y-1 rounded-lg px-2 py-2 text-sm outline-none focus-visible:ring-3 md:grid-cols-[13rem_minmax(0,1fr)_4.5rem_5.5rem]">
                        <span class="truncate">{{ m.nombre }}</span>
                        <span class="flex items-center gap-2 max-md:order-last max-md:col-span-3">
                          <span class="bg-chart-1 h-5 min-w-0.5 rounded-r-[4px]" [style.width.%]="m.ancho"></span><span class="text-muted-foreground text-xs tabular-nums">{{ num(m.n) }}</span>
                        </span>
                        <span class="text-right text-xs tabular-nums" [class]="m.cambio > 15 ? 'text-foreground font-medium' : 'text-muted-foreground'">{{ m.cambio > 0 ? '+' : '' }}{{ m.cambio }}&nbsp;%</span>
                        <span class="text-right text-xs tabular-nums" [class]="m.enfado >= 30 ? 'text-destructive font-medium' : 'text-muted-foreground'">{{ m.enfado }}&nbsp;%</span>
                      </a>
                    </li>
                  }
                </ol>
              </div>
            </section>
          } @else { <ng-container [ngTemplateOutlet]="cargando" /> }
        </div>

        <div hlmTabsContent="horas" class="mt-4">
          @if (mapa(); as mp) {
            <section hlmCard>
              <div hlmCardHeader>
                <h2 hlmCardTitle class="text-lg">{{ mp.frase }}</h2>
                <p hlmCardDescription>De cada cien llamadas, cuántas se pierden. Media de las cuatro últimas semanas.</p>
              </div>
              <div hlmCardContent>
                <div class="overflow-x-auto">
                  <div class="grid min-w-[40rem] grid-cols-[5.5rem_repeat(13,minmax(0,1fr))] gap-0.5" role="table" aria-label="Llamadas perdidas por día y hora">
                    <span role="columnheader"><span class="sr-only">Día</span></span>
                    @for (h of horas; track h) { <span role="columnheader" class="text-muted-foreground pb-1 text-center text-xs tabular-nums">{{ h }}:00</span> }
                    @for (f of mp.filas; track f.dia) {
                      <span role="rowheader" class="text-muted-foreground flex items-center text-sm first-letter:uppercase">{{ f.dia }}</span>
                      @for (c of f.celdas; track $index) {
                        <span role="cell" class="grid h-10 place-items-center rounded-sm text-xs tabular-nums transition-[outline-color] duration-150" [style.background]="c.fondo" [class]="c.fuerte ? 'text-white' : 'text-foreground'" [title]="c.titulo">{{ c.n ? c.pct : '' }}</span>
                      }
                    }
                  </div>
                </div>
                <div class="text-muted-foreground mt-4 flex items-center gap-2 text-xs"><span>Ninguna</span>@for (p of escala; track p) { <span class="h-3 w-7 rounded-sm" [style.background]="tono(p)"></span> }<span>16&nbsp;% o más</span></div>
                @if (mp.consejo) {
                  <p class="bg-muted/60 mt-5 flex items-start gap-3 rounded-lg p-3 text-sm"><ng-icon name="lucideUserPlus" class="mt-0.5 text-base" /><span>{{ mp.consejo }} <a routerLink="/equipo/colas" class="font-medium underline underline-offset-4">Repartir las colas</a></span></p>
                }
                @if (mp.cerrado) {
                  <p class="bg-muted/60 mt-2 flex items-start gap-3 rounded-lg p-3 text-sm"><ng-icon name="lucideMoon" class="mt-0.5 text-base" /><span>{{ mp.cerrado }} <a routerLink="/biblioteca/horarios" class="font-medium underline underline-offset-4">Ver los horarios</a></span></p>
                }
              </div>
            </section>
          } @else { <ng-container [ngTemplateOutlet]="cargando" /> }
        </div>

        <div hlmTabsContent="ley" class="mt-4">
          <section hlmCard>
            <div hlmCardHeader>
              <h2 hlmCardTitle class="text-lg">{{ fraseDeLey() }}</h2>
              <p hlmCardDescription>La Ley de Atención a la Clientela pide que el {{ leyMinima }}&nbsp;% de quienes piden hablar con una persona lo consigan en menos de tres minutos.</p>
            </div>
            <div hlmCardContent>
              <app-barras [datos]="meses()" [series]="serieDeLey" [alto]="300" eje="Mes" [minimo]="90" [maximo]="100" [desde]="{ valor: leyMinima, nombre: 'Mínimo legal, 95 %' }" [formato]="enPct" descripcion="Porcentaje de llamadas atendidas en menos de tres minutos, mes a mes" />
            </div>
          </section>
        </div>
      </hlm-tabs>
    </div>
    <ng-template #cargando>
      <div class="grid gap-3 rounded-xl border p-6" aria-label="Cargando" role="status"><hlm-skeleton class="h-6 w-80 max-w-full" /><hlm-skeleton class="h-4 w-56" />@for (i of [90, 74, 66, 52, 40, 33]; track i) { <hlm-skeleton class="mt-1 h-6" [style.width.%]="i" /> }</div>
    </ng-template>
  `,
})
export class Analisis {
  private readonly mundo = inject(Mundo);
  private readonly historico = inject(Historico);
  protected readonly num = num;
  protected readonly horas = HORAS;
  protected readonly leyMinima = LEY;
  protected readonly escala = [0, 4, 8, 12, 16];
  protected readonly enPct = (n: number) => `${dec(n)} %`;
  protected readonly serieDeLey = [{ nombre: 'En menos de tres minutos', color: 'var(--chart-1)' }];
  protected readonly cola = signal<number | null>(0);
  protected readonly opcionesDeCola = computed<readonly Opcion<number>[]>(() => [{ valor: 0, texto: 'Todas las colas' }, ...this.mundo.colas().filter((c) => c.id !== 9).map((c) => ({ valor: c.id, texto: c.name }))]);

  constructor() {
    void this.historico.prepara();
  }

  private readonly semanas = computed(() => {
    const cola = this.cola();
    return this.historico.semanas()?.map((s) => ({ lunes: s.lunes, lista: s.conversaciones.filter((c) => !c.saliente && (!cola || c.colaId === cola)) })) ?? null;
  });
  protected readonly periodo = computed(() => {
    const s = this.historico.semanas();
    return s ? `Del ${diaCorto(s[0].lunes)} al ${diaCorto(sumarDias(s[s.length - 1].lunes, 6))}` : 'Cuatro semanas completas';
  });

  protected readonly motivos = computed(() => {
    const s = this.semanas();
    if (!s) return null;
    const cuenta = (lista: readonly { motivo: { id: string }; animo: string }[]) => {
      const m = new Map<string, { n: number; mal: number }>();
      for (const c of lista) {
        const x = m.get(c.motivo.id) ?? { n: 0, mal: 0 };
        x.n++;
        if (c.animo === 'mal') x.mal++;
        m.set(c.motivo.id, x);
      }
      return m;
    };
    const ultima = cuenta(s[s.length - 1].lista);
    const anterior = cuenta(s[s.length - 2].lista);
    const filas = MOTIVOS.flatMap((m) => {
      const u = ultima.get(m.id);
      if (!u) return [];
      const a = anterior.get(m.id)?.n ?? u.n;
      return [{ id: m.id, nombre: m.nombre, n: u.n, enfado: Math.round((100 * u.mal) / u.n), cambio: Math.round((100 * (u.n - a)) / Math.max(1, a)) }];
    }).sort((a, b) => b.n - a.n).slice(0, 12);
    const max = filas[0]?.n ?? 1;
    return filas.map((f) => ({ ...f, ancho: (f.n / max) * 82 }));
  });
  protected readonly fraseDeMotivos = computed(() => {
    const m = this.motivos() ?? [];
    const peor = [...m].filter((x) => x.n >= 10 && x.id !== 'queja').sort((a, b) => b.enfado - a.enfado)[0] ?? m[0];
    return m.length ? `Lo que más piden es «${m[0].nombre.toLowerCase()}». Lo que más enfada, «${peor.nombre.toLowerCase()}»` : '';
  });

  protected tono = (p: number) => (p < 2 ? 'var(--muted)' : `color-mix(in oklch, var(--destructive) ${Math.min(100, 10 + p * 5.5)}%, var(--background))`);
  protected readonly mapa = computed(() => {
    const s = this.semanas();
    if (!s) return null;
    const casillas = DIAS.map(() => HORAS.map(() => ({ n: 0, perdidas: 0, cerrado: 0 })));
    let fuera = 0;
    let finde = 0;
    for (const { lista } of s)
      for (const c of lista) {
        if (c.canal !== 'phone') continue;
        const h = Math.floor(c.segundo / 3600) - 8;
        const d = (new Date(`${c.dia}T12:00:00Z`).getUTCDay() + 6) % 7;
        const aqui = h >= 0 && h < HORAS.length;
        // Quien llama con la cola cerrada no es gente que falte: se cuenta aparte, porque se arregla con el horario.
        if (c.porque === FUERA_DE_HORARIO) {
          fuera++;
          if (d > 4) finde++;
          if (aqui) casillas[d][h].cerrado++;
          continue;
        }
        if (!aqui) continue;
        casillas[d][h].n++;
        if (c.perdida) casillas[d][h].perdidas++;
      }
    const celdas = casillas.flatMap((fila, d) => fila.map((c, h) => ({ ...c, d, h, pct: c.n ? Math.round((100 * c.perdidas) / c.n) : 0 })));
    const peor = celdas.filter((c) => c.n >= 12).sort((a, b) => b.pct - a.pct || b.perdidas - a.perdidas)[0];
    const total = celdas.reduce((a, c) => a + c.perdidas, 0);
    return {
      filas: DIAS.map((dia, d) => ({
        dia,
        celdas: celdas.filter((c) => c.d === d).map((c) => ({ n: c.n, pct: c.pct, fondo: this.tono(c.pct), fuerte: c.pct >= 13, titulo: `${dia} a las ${HORAS[c.h]}:00. ${c.n ? `${c.perdidas} perdidas de ${c.n}` : c.cerrado ? `Cerrado, llamaron ${c.cerrado}` : 'Sin llamadas'}` })),
      })),
      frase: peor ? `El peor momento es el ${DIAS[peor.d]} a las ${HORAS[peor.h]}:00: se pierde ${peor.pct >= 30 && peor.pct <= 36 ? 'una de cada tres' : `el ${peor.pct} %`}` : 'No se pierden llamadas',
      consejo: peor && total > 20 ? `En cuatro semanas se han perdido ${num(total)} llamadas. Una persona más de ${HORAS[peor.h]}:00 a ${HORAS[peor.h] + 1}:00 es donde más se notaría.` : '',
      cerrado: fuera > 20 ? `Otras ${num(fuera)} llamaron con la cola cerrada${finde / fuera > 0.5 ? ', la mayoría en fin de semana' : ''}.` : '',
    };
  });

  private readonly ley = computed(() => mesesDeLey(this.mundo.hoy()));
  protected readonly meses = computed(() => this.ley().map((m) => ({ etiqueta: m.mes, larga: `${m.largo[0].toUpperCase()}${m.largo.slice(1)}, ${num(m.llamadas)} llamadas`, valores: [m.aTiempo] })));
  protected readonly fraseDeLey = computed(() => {
    const m = this.ley();
    const u = m[m.length - 1];
    const mal = m.filter((x) => x.aTiempo < LEY).length;
    return `${u.aTiempo >= LEY ? 'Este mes sí' : 'Este mes no'}, con un ${dec(u.aTiempo)} %. En el último año, ${mal} de 12 meses por debajo`;
  });
}
