import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { AppRoute } from '../../../../../../shared/models/route.schema';
import { RoutesService } from '../../../../../../shared/services/routes-service';

/**
 * One route and its children, rendered recursively — a route tree can nest
 * arbitrarily deep, unlike the one-level-only workflow step branches.
 */
@Component({
  imports: [HlmButtonImports, NgIcon, RouterLink, RouteTreeNode],
  providers: [
    provideIcons({
      lucideChevronDown,
      lucideChevronUp,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  selector: 'app-route-tree-node',
  // the host is the list item, so the `ul` above it has valid children
  host: { role: 'listitem' },
  styles: ``,
  template: `
    <div class="flex flex-col gap-1">
      <div
        class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 flex items-center gap-1 rounded-md border border-transparent p-1">
        <button
          type="button"
          class="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-md px-1 text-left text-xs outline-none focus-visible:ring-2"
          [attr.aria-current]="isActive() ? 'true' : null"
          [attr.data-cy]="'route-item-' + route().id"
          [routerLink]="[
            './',
            { outlets: { content: ['detail', route().id] } },
          ]"
          (click)="_routesService.selectRoute(route().id)">
          <span class="font-medium">{{ route().name }}</span>
          <span class="text-muted-foreground ms-1">/{{ route().path }}</span>
        </button>

        <button
          hlmBtn
          variant="ghost"
          size="icon"
          class="size-6 shrink-0"
          [attr.data-cy]="'add-child-route-' + route().id"
          [attr.aria-label]="'Add a child route under ' + route().name"
          (click)="_routesService.addRoute(route().id)">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-xs" />
        </button>
        <button
          hlmBtn
          variant="ghost"
          size="icon"
          class="size-6 shrink-0"
          [attr.data-cy]="'move-route-up-' + route().id"
          [attr.aria-label]="'Move ' + route().name + ' up'"
          (click)="_routesService.moveRouteUp(route().id)">
          <ng-icon
            hlm
            name="lucideChevronUp"
            aria-hidden="true"
            class="text-xs" />
        </button>
        <button
          hlmBtn
          variant="ghost"
          size="icon"
          class="size-6 shrink-0"
          [attr.data-cy]="'move-route-down-' + route().id"
          [attr.aria-label]="'Move ' + route().name + ' down'"
          (click)="_routesService.moveRouteDown(route().id)">
          <ng-icon
            hlm
            name="lucideChevronDown"
            aria-hidden="true"
            class="text-xs" />
        </button>
        <button
          hlmBtn
          variant="ghost"
          size="icon"
          class="text-muted-foreground hover:text-destructive size-6 shrink-0"
          data-cy="delete-route"
          [attr.aria-label]="'Delete ' + route().name"
          (click)="_routesService.deleteRoute(route().id)">
          <ng-icon hlm name="lucideTrash2" aria-hidden="true" class="text-xs" />
        </button>
      </div>

      @if (route().children.length > 0) {
        <ul class="border-border ms-4 flex flex-col gap-1 border-l ps-2">
          @for (child of route().children; track child.id) {
            <app-route-tree-node [route]="child" />
          }
        </ul>
      }
    </div>
  `,
})
export class RouteTreeNode {
  protected readonly _routesService = inject(RoutesService);

  route = input.required<AppRoute>();

  protected isActive(): boolean {
    return this._routesService.activeRoute()?.id === this.route().id;
  }
}
