import { Routes } from '@angular/router';

const BUILDER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./builder'),
  },
];

export default BUILDER_ROUTES;
