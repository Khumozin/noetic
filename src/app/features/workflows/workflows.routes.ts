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
      {
        path: 'detail/:id',
        loadComponent: () =>
          import('./features/workflow-detail/workflow-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default WORKFLOWS_ROUTES;
