import { Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDropdownMenuImports } from '@neotic/helm/dropdown-menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideAppWindow,
  lucideArrowRight,
  lucideBell,
  lucideCopy,
  lucideEraser,
  lucideGitBranch,
  lucidePencil,
  lucidePlus,
  lucideRefreshCw,
  lucideRepeat,
  lucideServer,
  lucideTextCursorInput,
  lucideTimer,
} from '@ng-icons/lucide';
import { WorkflowStepType } from '../../../../../../shared/models/workflow.schema';
import { STEP_ICONS, StepTypeOption } from '../../../../workflow-meta';

/**
 * The dashed "+ Add step…" control: a menu of step types. Used at the end of
 * the main flow (all types) and inside each conditional branch (no nested
 * conditionals), so the caller passes the allowed types.
 */
@Component({
  imports: [HlmButtonImports, HlmDropdownMenuImports, NgIcon],
  providers: [
    provideIcons({
      lucideAppWindow,
      lucideArrowRight,
      lucideBell,
      lucideCopy,
      lucideEraser,
      lucideGitBranch,
      lucidePencil,
      lucideRefreshCw,
      lucideRepeat,
      lucideTextCursorInput,
      lucideTimer,
      lucidePlus,
      lucideServer,
    }),
  ],
  selector: 'app-workflow-add-step',
  styles: ``,
  template: `
    <button
      hlmBtn
      type="button"
      variant="outline"
      [size]="compact() ? 'sm' : 'default'"
      class="text-muted-foreground border-dashed"
      [hlmDropdownMenuTrigger]="menu"
      [attr.data-cy]="dataCy()">
      <ng-icon hlm name="lucidePlus" aria-hidden="true" />
      {{ label() }}
    </button>

    <ng-template #menu>
      <hlm-dropdown-menu class="min-w-44">
        <hlm-dropdown-menu-group>
          @for (option of types(); track option.value) {
            <button
              hlmDropdownMenuItem
              type="button"
              class="gap-2"
              [attr.data-cy]="dataCy() + '-' + option.value"
              (click)="add.emit(option.value)">
              <ng-icon [name]="icons[option.value]" aria-hidden="true" />
              {{ option.label }}
            </button>
          }
        </hlm-dropdown-menu-group>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class WorkflowAddStep {
  types = input.required<StepTypeOption[]>();
  label = input('Add step');
  dataCy = input('add-step');
  compact = input(false);

  add = output<WorkflowStepType>();

  protected readonly icons = STEP_ICONS;
}
