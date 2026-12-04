import { bootstrapApplication } from '@angular/platform-browser';
import { RuntimeApp } from '../../../src/app/runtime/runtime-app';
import { appConfig } from './app.config';

bootstrapApplication(RuntimeApp, appConfig).catch(err => console.error(err));
