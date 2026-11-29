import { Routes } from '@angular/router';

const NOTIFICATIONS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./notifications'),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/notifications-list/notifications-list'),
      },
      {
        path: 'detail/:id',
        loadComponent: () =>
          import('./features/notification-detail/notification-detail'),
        outlet: 'content',
      },
    ],
  },
];

export default NOTIFICATIONS_ROUTES;
