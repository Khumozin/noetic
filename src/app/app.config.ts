import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideScrollbarOptions } from 'ngx-scrollbar';
import { routes } from './app.routes';
import { ThemeService } from './shared/services/theme-service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // create the theme service up front so the saved theme is applied on
    // every route, not only once the header is on screen
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    provideRouter(routes, withComponentInputBinding()),
    provideScrollbarOptions({
      appearance: 'compact',
      visibility: 'hover',
    }),
  ],
};
