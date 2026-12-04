import { Component, computed, inject, input } from '@angular/core';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmSelectImports } from '@neotic/helm/select';
import { Workflow } from '../../../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../../../shared/services/apis-service';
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
              trigger: { ...workflow().trigger, type: $any($event) },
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

      @if (isPageTrigger()) {
        <div hlmField>
          <label hlmFieldLabel for="workflow-trigger-page">Page</label>
          @if (workflow().trigger.type === 'form-submit') {
            <p class="text-muted-foreground text-xs">
              Starts when a button set to "Submit the form" on this page is
              clicked and every required field is filled in. The workflow can
              read each field as {{ '\${fieldName}' }}.
            </p>
          }
          <hlm-select
            [value]="workflow().trigger.pageId ?? ''"
            [itemToString]="pageLabel"
            (valueChange)="
              _workflowsService.updateWorkflow(workflow().id, {
                trigger: { ...workflow().trigger, pageId: $event || null },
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

      @if (isApiTrigger()) {
        <div hlmField>
          <label hlmFieldLabel for="workflow-trigger-endpoint">Endpoint</label>
          <hlm-select
            [value]="workflow().trigger.endpointId ?? ''"
            [itemToString]="endpointLabel"
            (valueChange)="
              _workflowsService.updateWorkflow(workflow().id, {
                trigger: { ...workflow().trigger, endpointId: $event || null },
              })
            ">
            <hlm-select-trigger
              buttonId="workflow-trigger-endpoint"
              data-cy="setting-trigger-endpointId"
              class="w-full">
              <hlm-select-value placeholder="None" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="">None</hlm-select-item>
              @for (api of _apisService.apis(); track api.id) {
                <hlm-select-item [value]="api.id">
                  {{ api.name }}
                </hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
          <p class="text-muted-foreground text-xs">
            Runs when a call to this endpoint
            {{
              workflow().trigger.type === 'api-success' ? 'succeeds' : 'fails'
            }}. The workflow can read {{ '\${apiStatus}' }}
            @if (workflow().trigger.type === 'api-error') {
              and {{ '\${apiError}' }}
            }
            .
          </p>
        </div>
      }
    </section>
  `,
})
export class WorkflowTriggerCard {
  protected readonly _workflowsService = inject(WorkflowsService);
  protected readonly _pagesService = inject(PagesService);
  protected readonly _apisService = inject(ApisService);

  workflow = input.required<Workflow>();

  protected readonly triggerTypes = TRIGGER_TYPES;
  protected readonly triggerTypeLabel = triggerTypeLabel;

  /** Triggers tied to one page: entering it, or submitting its form. */
  protected readonly isPageTrigger = computed(() => {
    const type = this.workflow().trigger.type;
    return type === 'page-enter' || type === 'form-submit';
  });

  protected readonly isApiTrigger = computed(() => {
    const type = this.workflow().trigger.type;
    return type === 'api-success' || type === 'api-error';
  });

  protected readonly endpointLabel = (id: string) => {
    if (!id) return 'None';
    return this._apisService.apis().find(a => a.id === id)?.name ?? 'None';
  };

  protected readonly pageLabel = (id: string) => {
    if (!id) return 'None';
    return this._pagesService.pages().find(p => p.id === id)?.name ?? 'None';
  };
}
