import { Component, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmItemImports } from '@neotic/helm/item';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2, lucideWorkflow } from '@ng-icons/lucide';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { triggerTypeLabel } from '../../workflow-meta';

@Component({
  imports: [NgIcon, HlmButtonImports, HlmItemImports, HlmTooltipImports],
  providers: [provideIcons({ lucidePlus, lucideTrash2, lucideWorkflow })],
  selector: 'app-workflows-list',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Workflows
        </h2>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          hlmTooltip="Create workflow"
          aria-label="Create workflow"
          data-cy="add-workflow"
          (click)="add()">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-base" />
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-3">
        <ul hlmItemGroup class="gap-2">
          @for (workflow of _workflowsService.workflows(); track workflow.id) {
            <li
              hlmItem
              variant="outline"
              [attr.data-cy]="'workflow-item-' + workflow.id"
              class="group hover:bg-muted/50 has-[button[aria-current]]:border-primary/40 has-[button[aria-current]]:bg-primary/5 rounded-lg shadow-xs">
              <div
                hlmItemMedia
                class="bg-primary/5 text-primary size-8 rounded-lg">
                <ng-icon
                  hlm
                  name="lucideWorkflow"
                  class="text-base"
                  aria-hidden="true" />
              </div>
              <button
                hlmItemContent
                type="button"
                class="focus-visible:ring-ring min-w-0 flex-1 cursor-pointer rounded-md text-left outline-none focus-visible:ring-2"
                [attr.aria-current]="isActive(workflow.id) ? 'true' : null"
                (click)="_workflowsService.selectWorkflow(workflow.id)">
                <span hlmItemTitle class="truncate">
                  {{ workflow.name }}
                </span>
                <span
                  hlmItemDescription
                  class="truncate text-xs"
                  [attr.data-cy]="'workflow-trigger-' + workflow.id">
                  {{ triggerLabel(workflow.trigger.type) }}
                </span>
              </button>
              <div hlmItemActions>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                  [attr.aria-label]="'Delete ' + workflow.name"
                  data-cy="delete-workflow"
                  (click)="_workflowsService.deleteWorkflow(workflow.id)">
                  <ng-icon
                    hlm
                    name="lucideTrash2"
                    class="text-base"
                    aria-hidden="true" />
                </button>
              </div>
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export default class WorkflowsList {
  protected readonly _workflowsService = inject(WorkflowsService);

  protected readonly triggerLabel = triggerTypeLabel;

  isActive(id: string): boolean {
    return this._workflowsService.activeWorkflow()?.id === id;
  }

  add(): void {
    this._workflowsService.addWorkflow();
  }
}
