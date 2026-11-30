import { Routes } from '@angular/router';

const APIS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./apis'),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/apis-list/apis-list'),
      },
      {
        path: 'detail/:id',
        loadComponent: () => import('./features/api-detail/api-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default APIS_ROUTES;
