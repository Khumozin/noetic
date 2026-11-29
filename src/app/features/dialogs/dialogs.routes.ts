import { Routes } from '@angular/router';

const DIALOGS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./dialogs'),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/dialogs-list/dialogs-list'),
      },
      {
        path: 'detail/:id',
        loadComponent: () => import('./features/dialog-detail/dialog-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default DIALOGS_ROUTES;
