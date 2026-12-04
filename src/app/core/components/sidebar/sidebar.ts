import { Component } from '@angular/core';
import { HlmSidebarImports } from '@neotic/helm/sidebar';
import { provideIcons } from '@ng-icons/core';
import {
  lucideAppWindow,
  lucideArrowLeftRight,
  lucideBell,
  lucideBlocks,
  lucideChevronsUpDown,
  lucideGitBranch,
  lucideGlobe,
  lucideLayoutGrid,
  lucideLayoutTemplate,
  lucidePencilRuler,
  lucidePlug,
  lucideTable2,
  lucideWorkflow,
} from '@ng-icons/lucide';
import { NavMain } from '../nav-main/nav-main';
import { NavUser } from '../nav-user/nav-user';
import { TeamSwitcher } from '../team-switcher/team-switcher';

const data = {
  user: {
    name: 'Khumo Mogorosi',
    email: 'm@example.com',
    avatar:
      'https://avatars.githubusercontent.com/u/30941916?s=400&u=99cb30e3609f8089467a7b3bd3f7570b5178e8ea&v=4',
  },
  teams: [
    {
      name: 'UI Builder',
      logo: 'lucideBlocks',
      plan: 'Free',
    },
  ],
  navMain: [
    {
      title: 'Apps',
      url: '/apps',
      icon: 'lucideLayoutGrid',
      items: [],
    },
    {
      title: 'Pages',
      url: '/pages',
      icon: 'lucideLayoutTemplate',
      items: [],
    },
    {
      title: 'Builder',
      url: '/builder',
      icon: 'lucidePencilRuler',
      items: [],
    },
    {
      title: 'Notifications',
      url: '/notifications',
      icon: 'lucideBell',
      items: [],
    },
    {
      title: 'Workflows',
      url: '/workflows',
      icon: 'lucideWorkflow',
      items: [],
    },
    {
      title: 'Tables',
      url: '/tables',
      icon: 'lucideTable2',
      items: [],
    },
    {
      title: 'Dialogs',
      url: '/dialogs',
      icon: 'lucideAppWindow',
      items: [],
    },
    {
      title: 'APIs',
      url: '/apis',
      icon: 'lucidePlug',
      items: [],
    },
    {
      title: 'Routes',
      url: '/routes',
      icon: 'lucideGitBranch',
      items: [],
    },
  ],
};

@Component({
  imports: [HlmSidebarImports, NavMain, NavUser, TeamSwitcher],
  providers: [
    provideIcons({
      lucideBlocks,
      lucideLayoutGrid,
      lucideLayoutTemplate,
      lucideArrowLeftRight,
      lucideTable2,
      lucideGlobe,
      lucideBell,
      lucideGitBranch,
      lucideChevronsUpDown,
      lucidePencilRuler,
      lucideWorkflow,
      lucideAppWindow,
      lucidePlug,
    }),
  ],
  selector: 'app-sidebar',
  styles: ``,
  // the sidebar is the app's main navigation; as a landmark, its content
  // (nav links, team switcher, user menu) is reachable by landmark
  host: { role: 'navigation', 'aria-label': 'Main' },
  template: `
    <hlm-sidebar [collapsible]="'icon'" data-cy="sidebar">
      <div hlmSidebarHeader>
        <app-team-switcher [teams]="_data.teams" />
      </div>
      <div hlmSidebarContent>
        <app-nav-main [items]="_data.navMain" />
      </div>
      <div hlmSidebarFooter>
        <app-nav-user [user]="_data.user" />
      </div>
    </hlm-sidebar>
  `,
})
export class Sidebar {
  readonly _data = data;
}
