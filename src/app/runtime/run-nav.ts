import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmSidebarImports } from '@neotic/helm/sidebar';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeftRight,
  lucideBell,
  lucideBox,
  lucideBriefcase,
  lucideCalendar,
  lucideChartPie,
  lucideChevronRight,
  lucideCreditCard,
  lucideFileText,
  lucideFolder,
  lucideHeart,
  lucideHouse,
  lucideInbox,
  lucideLandmark,
  lucideLayoutDashboard,
  lucideMail,
  lucideMap,
  lucideSettings,
  lucideShoppingCart,
  lucideStar,
  lucideTag,
  lucideUsers,
  lucideUsersRound,
  lucideWallet,
} from '@ng-icons/lucide';
import { RunNavItem } from './resolve-run-route';

/** Every icon in `ROUTE_ICONS`, registered for the running app. */
export const RUNTIME_ICONS = {
  lucideArrowLeftRight,
  lucideBell,
  lucideBox,
  lucideBriefcase,
  lucideCalendar,
  lucideChartPie,
  lucideCreditCard,
  lucideFileText,
  lucideFolder,
  lucideHeart,
  lucideHouse,
  lucideInbox,
  lucideLandmark,
  lucideLayoutDashboard,
  lucideMail,
  lucideMap,
  lucideSettings,
  lucideShoppingCart,
  lucideStar,
  lucideTag,
  lucideUsers,
  lucideUsersRound,
  lucideWallet,
};

/**
 * The running app's sidebar: the route tree as links, with groups that open
 * and close. The link to the page being shown is marked as the current page.
 */
@Component({
  imports: [HlmSidebarImports, NgIcon, RouterLink],
  providers: [provideIcons({ ...RUNTIME_ICONS, lucideChevronRight })],
  selector: 'app-run-nav',
  styles: ``,
  template: `
    <div hlmSidebarGroup>
      <ul hlmSidebarMenu>
        @for (item of items(); track item.id) {
          <li hlmSidebarMenuItem>
            @if (item.pageId) {
              <a
                hlmSidebarMenuButton
                [routerLink]="url(item)"
                [class.bg-accent]="isCurrent(item)"
                [attr.aria-current]="isCurrent(item) ? 'page' : null"
                [attr.data-cy]="'nav-' + item.id">
                @if (item.icon) {
                  <ng-icon [name]="item.icon" aria-hidden="true" />
                }
                <span>{{ item.name }}</span>
              </a>
            } @else {
              <button
                hlmSidebarMenuButton
                type="button"
                [attr.aria-expanded]="isOpen(item)"
                [attr.data-cy]="'nav-' + item.id"
                (click)="toggle(item)">
                @if (item.icon) {
                  <ng-icon [name]="item.icon" aria-hidden="true" />
                }
                <span>{{ item.name }}</span>
                <ng-icon
                  name="lucideChevronRight"
                  aria-hidden="true"
                  class="ml-auto transition-transform"
                  [class.rotate-90]="isOpen(item)" />
              </button>
            }

            @if (item.children.length > 0 && (item.pageId || isOpen(item))) {
              <ul hlmSidebarMenuSub>
                @for (child of item.children; track child.id) {
                  <li hlmSidebarMenuSubItem>
                    <a
                      hlmSidebarMenuSubButton
                      [routerLink]="url(child)"
                      [class.bg-accent]="isCurrent(child)"
                      [attr.aria-current]="isCurrent(child) ? 'page' : null"
                      [attr.data-cy]="'nav-' + child.id">
                      <span>{{ child.name }}</span>
                    </a>
                  </li>
                }
              </ul>
            }
          </li>
        }
      </ul>
    </div>
  `,
})
export class RunNav {
  private readonly _router = inject(Router);

  items = input.required<RunNavItem[]>();
  /** The URL the app starts at. */
  base = input('');
  /** The path of the page being shown. */
  currentPath = input<string | null>(null);

  private readonly _toggled = signal<Record<string, boolean>>({});

  /** Groups that hold the current page start open. */
  private readonly _holdsCurrent = computed(() => {
    const open = new Set<string>();
    const visit = (item: RunNavItem): boolean => {
      const inside =
        this.currentPath() === item.path && item.pageId !== null
          ? true
          : item.children.map(visit).some(Boolean);
      if (inside) open.add(item.id);
      return inside;
    };
    this.items().forEach(visit);
    return open;
  });

  protected url(item: RunNavItem): string {
    return `${this.base()}/${item.path}`.replace(/\/{2,}/g, '/') || '/';
  }

  protected isCurrent(item: RunNavItem): boolean {
    return item.pageId !== null && this.currentPath() === item.path;
  }

  protected isOpen(item: RunNavItem): boolean {
    return this._toggled()[item.id] ?? this._holdsCurrent().has(item.id);
  }

  protected toggle(item: RunNavItem): void {
    this._toggled.update(t => ({ ...t, [item.id]: !this.isOpen(item) }));
  }
}
