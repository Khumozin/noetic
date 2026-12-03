import { Component, inject, input } from '@angular/core';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmSelectImports } from '@neotic/helm/select';
import { Workflow } from '../../../../../../shared/models/workflow.schema';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../../../shared/services/workflows-service';
import { TRIGGER_TYPES, triggerTypeLabel } from '../../../../workflow-meta';

/** The first card on the canvas: what starts the workflow. */
@Component({
  imports: [HlmFieldImports, HlmSelectImports],
  selector: 'app-workflow-trigger-card',
  styles: ``,
  template: `
    <section
      class="bg-card border-workflow/30 flex flex-col gap-3 rounded-xl border p-4"
      aria-labelledby="workflow-trigger-heading">
      <h3
        id="workflow-trigger-heading"
        class="text-workflow text-[10px] font-semibold tracking-wider uppercase">
        Trigger
      </h3>

      <div hlmField>
        <label hlmFieldLabel for="workflow-trigger">Trigger</label>
        <hlm-select
          [value]="workflow().trigger.type"
          [itemToString]="triggerTypeLabel"
          (valueChange)="
            _workflowsService.updateWorkflow(workflow().id, {
              trigger: {
                type: $any($event),
                pageId: workflow().trigger.pageId,
              },
            })
          ">
          <hlm-select-trigger
            buttonId="workflow-trigger"
            data-cy="setting-trigger-type"
            class="w-full">
            <hlm-select-value />
          </hlm-select-trigger>
          <hlm-select-content *hlmSelectPortal>
            @for (option of triggerTypes; track option.value) {
              <hlm-select-item [value]="option.value">
                {{ option.label }}
              </hlm-select-item>
            }
          </hlm-select-content>
        </hlm-select>
      </div>

      @if (workflow().trigger.type === 'page-enter') {
        <div hlmField>
          <label hlmFieldLabel for="workflow-trigger-page">Page</label>
          <hlm-select
            [value]="workflow().trigger.pageId ?? ''"
            [itemToString]="pageLabel"
            (valueChange)="
              _workflowsService.updateWorkflow(workflow().id, {
                trigger: { type: 'page-enter', pageId: $event || null },
              })
            ">
            <hlm-select-trigger
              buttonId="workflow-trigger-page"
              data-cy="setting-trigger-pageId"
              class="w-full">
              <hlm-select-value placeholder="None" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="">None</hlm-select-item>
              @for (page of _pagesService.pages(); track page.id) {
                <hlm-select-item [value]="page.id">
                  {{ page.name }}
                </hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
        </div>
      }
    </section>
  `,
})
export class WorkflowTriggerCard {
  protected readonly _workflowsService = inject(WorkflowsService);
  protected readonly _pagesService = inject(PagesService);

  workflow = input.required<Workflow>();

  protected readonly triggerTypes = TRIGGER_TYPES;
  protected readonly triggerTypeLabel = triggerTypeLabel;

  protected readonly pageLabel = (id: string) => {
    if (!id) return 'None';
    return this._pagesService.pages().find(p => p.id === id)?.name ?? 'None';
  };
}
