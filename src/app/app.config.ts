import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideScrollbarOptions } from 'ngx-scrollbar';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideScrollbarOptions({
      appearance: 'compact',
      visibility: 'hover',
    }),
  ],
};
