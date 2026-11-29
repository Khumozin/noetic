import { Routes } from '@angular/router';

const TABLES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./tables'),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/tables-list/tables-list'),
      },
      {
        path: 'detail/:id',
        loadComponent: () => import('./features/table-detail/table-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default TABLES_ROUTES;
