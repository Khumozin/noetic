import { AngularApp } from '../shared/models/app.schema';
import { AppPage } from '../shared/models/page.schema';
import { AppRoute } from '../shared/models/route.schema';

/** Test helpers: build the pieces of an app without going through the services. */
export const page = (over: Partial<AppPage> = {}): AppPage => ({
  id: 'p1',
  name: 'Page',
  slug: 'page',
  type: 'form',
  title: '',
  rows: [],
  tableConfigId: null,
  dataSources: [],
  ...over,
});

export const route = (over: Partial<AppRoute> = {}): AppRoute => ({
  id: 'r1',
  name: 'Route',
  path: '',
  pageId: null,
  children: [],
  lazyLoad: false,
  guards: [],
  redirectTo: null,
  icon: '',
  ...over,
});

export const makeApp = (over: Partial<AngularApp> = {}): AngularApp => ({
  id: 'app',
  homePageId: 'home',
  metadata: {
    name: 'Bank',
    slug: 'bank',
    description: '',
    prefix: 'app',
    version: '1.0.0',
  },
  pages: [page({ id: 'home', name: 'Home', slug: 'home' })],
  notifications: [],
  workflows: [],
  tables: [],
  dialogs: [],
  apis: [],
  routes: [],
  environments: [],
  activeEnvironmentId: null,
  ...over,
});
