import { Routes } from '@angular/router';

const APP_ROUTES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./routes'),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/routes-tree/routes-tree'),
      },
      {
        path: 'detail/:id',
        loadComponent: () => import('./features/route-detail/route-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default APP_ROUTES_ROUTES;
