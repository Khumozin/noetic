import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideScrollbarOptions } from 'ngx-scrollbar';
import { RunStub } from '../../../src/app/runtime/run-stub';
import { APP_PERSISTENCE } from '../../../src/app/shared/services/app-service';
import { ThemeService } from '../../../src/app/shared/services/theme-service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // the runtime shows one app it was given: it never writes apps to the
    // host's browser storage
    { provide: APP_PERSISTENCE, useValue: false },
    provideAppInitializer(() => {
      inject(ThemeService);
    }),
    // every address is the app's own; the run shell matches it to a page
    provideRouter([{ path: '**', component: RunStub }]),
    provideScrollbarOptions({ appearance: 'compact', visibility: 'hover' }),
  ],
};
