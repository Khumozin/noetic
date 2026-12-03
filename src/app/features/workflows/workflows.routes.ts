import { Routes } from '@angular/router';

const WORKFLOWS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./workflows'),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/workflows-list/workflows-list'),
      },
    ],
  },
];

export default WORKFLOWS_ROUTES;
