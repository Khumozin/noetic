import { Component, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideGitBranch, lucidePlus } from '@ng-icons/lucide';
import { RoutesService } from '../../../../shared/services/routes-service';
import { RouteTreeNode } from './ui/route-tree-node/route-tree-node';

@Component({
  imports: [HlmButtonImports, HlmTooltipImports, NgIcon, RouteTreeNode],
  providers: [provideIcons({ lucideGitBranch, lucidePlus })],
  selector: 'app-routes-tree',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Routes
          <span class="text-muted-foreground/70 ms-1 font-normal">
            {{ _routesService.routes().length }}
          </span>
        </h2>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          hlmTooltip="Create root route"
          aria-label="Create root route"
          data-cy="add-route"
          (click)="_routesService.addRoute(null)">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-base" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-3">
        @if (_routesService.routes().length > 0) {
          <ul class="flex flex-col gap-1">
            @for (route of _routesService.routes(); track route.id) {
              <app-route-tree-node [route]="route" />
            }
          </ul>
        } @else {
          <div
            class="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 text-center text-xs">
            <ng-icon
              hlm
              name="lucideGitBranch"
              class="text-2xl"
              aria-hidden="true" />
            No routes yet.
          </div>
        }
      </div>
    </div>
  `,
})
export default class RoutesTree {
  protected readonly _routesService = inject(RoutesService);
}
