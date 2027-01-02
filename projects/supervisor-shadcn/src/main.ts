import { bootstrapApplication } from '@angular/platform-browser';

import { App } from './app/app';
import { appConfig } from './app/app.config';
import { prepararDatos } from './app/core/datos';

prepararDatos();
bootstrapApplication(App, appConfig).catch((error: unknown) => console.error(error));
