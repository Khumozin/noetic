import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    // a saved app, run full screen and read-only; any path below the slug is
    // matched against the app's own routes by the run shell
    path: 'run/:slug',
    loadComponent: () => import('./runtime/run-loader').then(m => m.RunLoader),
    children: [
      {
        path: '**',
        loadComponent: () => import('./runtime/run-stub').then(m => m.RunStub),
      },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./core/components/main-layout/main-layout'),
    children: [
      {
        path: 'apps',
        loadChildren: () => import('./features/apps/apps.routes'),
      },
      {
        path: 'pages',
        loadChildren: () => import('./features/pages/pages.routes'),
      },
      {
        path: 'builder',
        loadChildren: () => import('./features/builder/builder.routes'),
      },
      {
        path: 'notifications',
        loadChildren: () =>
          import('./features/notifications/notifications.routes'),
      },
      {
        path: 'workflows',
        loadChildren: () => import('./features/workflows/workflows.routes'),
      },
      {
        path: 'tables',
        loadChildren: () => import('./features/tables/tables.routes'),
      },
      {
        path: 'dialogs',
        loadChildren: () => import('./features/dialogs/dialogs.routes'),
      },
      {
        path: 'apis',
        loadChildren: () => import('./features/apis/apis.routes'),
      },
      {
        path: 'routes',
        loadChildren: () => import('./features/routes/routes.routes'),
      },
    ],
  },
];
