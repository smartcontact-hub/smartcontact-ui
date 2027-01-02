import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withNavigationErrorHandler, withPreloading, withViewTransitions } from '@angular/router';
import { provideIcons } from '@ng-icons/core';

import { alNoPoderAbrir, TraeElResto } from './core/carga';
import { RUTAS } from './app.routes';
import { ICONOS } from './iconos';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(RUTAS, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }), withViewTransitions({ skipInitialTransition: true }), withPreloading(TraeElResto), withNavigationErrorHandler(alNoPoderAbrir)),
    provideIcons(ICONOS),
  ],
};
