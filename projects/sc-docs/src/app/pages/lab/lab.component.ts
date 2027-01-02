import { Location } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ScButtonComponent, ScSearchComponent } from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';

import { MascotaComponent } from '../../shared/mascota/mascota.component';
import { APPS, ENLACES } from './enlaces.data';
import type { LabTema } from './explorations.data';
import { EN_PRUEBA, GALERIA, TEMAS, casa, reparto, type Hueco, type Pieza } from './galeria';
import { LabDetalleComponent } from './lab-detalle.component';
import { LabPiezaComponent } from './lab-pieza.component';

/** Lo que se puede elegir en la barra: un tema, los enlaces o todo. */
type Filtro = LabTema | 'enlaces' | null;

interface Seccion {
  readonly id: string;
  readonly titulo: string;
  readonly piezas: readonly { readonly pieza: Pieza; readonly hueco: Hueco }[];
}

const seccion = (id: string, titulo: string, piezas: readonly Pieza[], primera: boolean): Seccion => {
  const huecos = reparto(piezas.length, primera);
  return { id, titulo, piezas: piezas.map((pieza, i) => ({ pieza, hueco: huecos[i] })) };
};

/**
 * Lab: una galería. Cada versión que se prueba se reconoce por su pantalla de verdad y se abre con un clic.
 *
 * Arriba, lo que está sin decidir; debajo, todo por tema, con lo decidido primero y más grande. La barra filtra por
 * tema y busca por texto, y lo elegido va en la dirección (`/lab?tema=horarios`, `/lab?ver=desde-cero`) para poder
 * mandarlo. Los datos, en `galeria.ts` y `enlaces.data.ts`.
 *
 * Rehecho el 2027-01-02: hasta entonces iba por familias (exploraciones, laboratorios, guardado) y por autoría, con
 * ilustraciones en vez de pantallas, y para encontrar algo había que saber cómo se había hecho.
 */
@Component({
  selector: 'app-lab',
  imports: [
    RouterLink,
    ScButtonComponent,
    ScIconComponent,
    ScSearchComponent,
    LabDetalleComponent,
    LabPiezaComponent,
    MascotaComponent,
  ],
  templateUrl: './lab.component.html',
  styleUrl: './lab.component.scss',
})
export class LabComponent {
  private readonly location = inject(Location);
  private readonly barra = viewChild.required<ElementRef<HTMLElement>>('barra');

  protected readonly filtros: readonly { readonly id: Filtro; readonly label: string }[] = [
    { id: null, label: 'Todo' },
    ...TEMAS.map((t) => ({ id: t.id, label: t.corto ?? t.titulo })),
    { id: 'enlaces', label: 'Enlaces' },
  ];
  protected readonly apps = APPS;
  protected readonly enlaces = ENLACES;

  protected readonly filtro = signal<Filtro>(null);
  protected readonly busqueda = signal('');
  private readonly texto = computed(() => this.busqueda().trim());

  /** La pieza del detalle se queda al cerrarlo, para que no se vacíe mientras se va. */
  protected readonly abierta = signal<Pieza | null>(null);
  protected readonly detalle = signal(false);

  /** Lo que está sin decidir abre la página; con un filtro puesto sale en su tema, como lo demás. */
  protected readonly enPrueba = computed(() => !this.filtro() && !this.texto() && this.portada);

  protected readonly portada = EN_PRUEBA.at(0);
  protected readonly pruebas = seccion('en-prueba', 'En prueba', EN_PRUEBA.slice(1), false);

  protected readonly secciones = computed<readonly Seccion[]>(() => {
    const filtro = this.filtro();
    const texto = this.texto();
    if (texto) {
      const piezas = GALERIA.filter((p) => (!filtro || p.tema === filtro) && casa(p, texto));
      const titulo = piezas.length === 1 ? '1 resultado' : `${piezas.length} resultados`;
      return piezas.length ? [seccion('resultados', titulo, piezas, false)] : [];
    }
    return TEMAS.filter((t) => !filtro || t.id === filtro)
      .map((t) => {
        const piezas = GALERIA.filter((p) => p.tema === t.id && (filtro || p.estado !== 'en-revision'));
        return seccion(t.id, t.titulo, piezas, true);
      })
      .filter((s) => s.piezas.length);
  });

  protected readonly verEnlaces = computed(
    () => !this.texto() && (!this.filtro() || this.filtro() === 'enlaces'),
  );
  protected readonly vacio = computed(() => !!this.texto() && !this.secciones().length);

  constructor() {
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((q) => {
        const tema = q.get('tema');
        this.filtro.set(this.filtros.find((f) => f.id === tema)?.id ?? null);
        const pieza = GALERIA.find((p) => p.id === q.get('ver'));
        if (pieza) this.ver(pieza);
        else this.detalle.set(false);
      });
  }

  protected filtrar(id: Filtro): void {
    this.filtro.set(id);
    this.anotar();
    // Con la barra ya pegada arriba, lo elegido empezaría a media lista: se vuelve al principio de lo filtrado.
    const barra = this.barra().nativeElement;
    const tope = parseFloat(getComputedStyle(barra).top);
    if (barra.getBoundingClientRect().top <= tope) {
      const cabeza = barra.previousElementSibling?.getBoundingClientRect().bottom ?? tope;
      window.scrollBy({ top: cabeza - tope, behavior: 'instant' });
    }
  }

  protected limpiar(): void {
    this.busqueda.set('');
    this.filtrar(null);
  }

  protected ver(pieza: Pieza): void {
    this.abierta.set(pieza);
    this.detalle.set(true);
    this.anotar();
  }

  protected cambiaDetalle(visible: boolean): void {
    this.detalle.set(visible);
    this.anotar();
  }

  /** La dirección dice lo que se ve, sin navegar: nada se vuelve a pintar ni se llena el historial. */
  private anotar(): void {
    const q = new URLSearchParams();
    const filtro = this.filtro();
    const pieza = this.abierta();
    if (filtro) q.set('tema', filtro);
    if (this.detalle() && pieza) q.set('ver', pieza.id);
    this.location.replaceState('/lab', q.toString());
  }
}
