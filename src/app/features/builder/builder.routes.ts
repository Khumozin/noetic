import { Routes } from '@angular/router';

const BUILDER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'pages' },
  {
    path: 'pages',
    loadComponent: () => import('./ui/builder-pages-view/builder-pages-view'),
  },
];

export default BUILDER_ROUTES;
