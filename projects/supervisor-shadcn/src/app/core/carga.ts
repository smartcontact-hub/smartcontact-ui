import { inject, Injectable } from '@angular/core';
import { type NavigationError, type PreloadingStrategy, type Route, Router } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { EMPTY, type Observable, switchMap, timer } from 'rxjs';

/** Con la primera pantalla ya pintada se traen las demás, para que abrirlas sea inmediato y no dependa de la conexión. */
@Injectable({ providedIn: 'root' })
export class TraeElResto implements PreloadingStrategy {
  private orden = 0;
  preload(ruta: Route, trae: () => Observable<unknown>): Observable<unknown> {
    return ruta.path === 'entrar' ? EMPTY : timer(4000 + 120 * this.orden++).pipe(switchMap(trae));
  }
}

/** Una pantalla que no se ha podido traer: sin conexión se avisa; si es que hay versión nueva, se recarga en ella. */
export function alNoPoderAbrir(e: NavigationError): void {
  const router = inject(Router);
  if (!navigator.onLine) {
    toast.error('No hay conexión', { description: 'Esa pantalla no se ha podido abrir. Lo que ya ves sigue aquí.', action: { label: 'Reintentar', onClick: () => void router.navigateByUrl(e.url) } });
  } else if (router.navigated) {
    location.assign(e.url);
  }
}
