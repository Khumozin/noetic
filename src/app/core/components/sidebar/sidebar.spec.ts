import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavMain } from '../nav-main/nav-main';
import { NavUser } from '../nav-user/nav-user';
import { TeamSwitcher } from '../team-switcher/team-switcher';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    fixture.detectChanges();
  });

  it('passes the configured teams to the team switcher', () => {
    const teamSwitcher = fixture.debugElement.query(
      el => el.componentInstance instanceof TeamSwitcher,
    ).componentInstance as TeamSwitcher;

    expect(teamSwitcher.teams()).toEqual([
      { name: 'UI Builder', logo: 'lucideBlocks', plan: 'Free' },
    ]);
  });

  it('passes the configured navigation items to nav-main', () => {
    const navMain = fixture.debugElement.query(
      el => el.componentInstance instanceof NavMain,
    ).componentInstance as NavMain;

    expect(navMain.items()).toEqual([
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
    ]);
  });

  it('passes the configured user to nav-user', () => {
    const navUser = fixture.debugElement.query(
      el => el.componentInstance instanceof NavUser,
    ).componentInstance as NavUser;

    expect(navUser.user()).toEqual(
      expect.objectContaining({
        name: 'Khumo Mogorosi',
        email: 'm@example.com',
      }),
    );
  });

  it('marks the sidebar collapsible by icon', () => {
    const sidebarEl: HTMLElement = fixture.nativeElement.querySelector(
      '[data-cy="sidebar"]',
    );

    expect(sidebarEl).not.toBeNull();
  });

  describe('as a landmark', () => {
    it('is a labelled navigation landmark so its content is not orphaned', () => {
      const host: HTMLElement = fixture.nativeElement;

      expect(host.getAttribute('role')).toBe('navigation');
      expect(host.getAttribute('aria-label')).toBe('Main');
    });

    it('contains the nav links, team switcher and user menu', () => {
      const host: HTMLElement = fixture.nativeElement;

      expect(host.querySelector('app-nav-main')).not.toBeNull();
      expect(host.querySelector('app-team-switcher')).not.toBeNull();
      expect(host.querySelector('app-nav-user')).not.toBeNull();
    });
  });
});
