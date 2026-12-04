import { Component, computed, inject, input, output } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideAppWindow,
  lucideArrowRight,
  lucideBell,
  lucideCopy,
  lucideEraser,
  lucideGitBranch,
  lucidePencil,
  lucideRefreshCw,
  lucideRepeat,
  lucideServer,
  lucideTextCursorInput,
  lucideTimer,
  lucideTrash2,
} from '@ng-icons/lucide';
import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_ATTEMPTS,
  WorkflowStep,
} from '../../../../../../shared/models/workflow.schema';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { DialogsService } from '../../../../../../shared/services/dialogs-service';
import { NotificationsService } from '../../../../../../shared/services/notifications-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import {
  conditionSummary,
  formatDuration,
  STEP_ICONS,
  stepTypeLabel,
} from '../../../../workflow-meta';

/**
 * One step on the workflow canvas: icon, type, and a one-line summary that
 * names the thing the step points at (endpoint, dialog, toast, page).
 * Selecting is a real button; delete is a sibling button (buttons can't nest)
 * that only shows on hover or keyboard focus.
 */
@Component({
  imports: [HlmButtonImports, NgIcon],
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
      lucideServer,
      lucideTrash2,
    }),
  ],
  selector: 'app-workflow-step-card',
  styles: ``,
  template: `
    <div class="group relative">
      <button
        type="button"
        class="bg-card hover:bg-muted/40 focus-visible:ring-ring flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 pr-10 text-left shadow-xs transition-colors outline-none focus-visible:ring-2"
        [class.ring-2]="active()"
        [class.ring-ring]="active()"
        [attr.aria-pressed]="active()"
        [attr.data-cy]="'step-card-' + step().id"
        (click)="picked.emit(step().id)">
        <ng-icon
          [name]="icon()"
          aria-hidden="true"
          class="text-muted-foreground shrink-0 text-base" />
        <span class="min-w-0 flex-1">
          <span class="block text-sm font-medium">{{ label() }}</span>
          <span
            class="text-muted-foreground block truncate text-xs"
            [attr.data-cy]="'step-summary-' + step().id">
            {{ summary() }}
          </span>
        </span>
      </button>
      <button
        hlmBtn
        type="button"
        variant="ghost"
        size="icon"
        class="text-muted-foreground hover:text-destructive absolute top-1/2 right-1.5 size-7 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
        data-cy="remove-step"
        [attr.aria-label]="'Remove ' + label() + ' step'"
        (click)="remove.emit(step().id)">
        <ng-icon hlm name="lucideTrash2" aria-hidden="true" class="text-base" />
      </button>
    </div>
  `,
})
export class WorkflowStepCard {
  private readonly _apisService = inject(ApisService);
  private readonly _dialogsService = inject(DialogsService);
  private readonly _notificationsService = inject(NotificationsService);
  private readonly _pagesService = inject(PagesService);

  step = input.required<WorkflowStep>();
  active = input(false);

  picked = output<string>();
  remove = output<string>();

  protected readonly icon = computed(() => STEP_ICONS[this.step().type]);
  protected readonly label = computed(() => stepTypeLabel(this.step().type));

  protected readonly summary = computed(() => {
    const s = this.step();
    switch (s.type) {
      case 'call-api':
        return (
          this._apisService.apis().find(a => a.id === s.endpointId)?.name ??
          'No endpoint selected'
        );
      case 'navigate': {
        const page = this._pagesService.pages().find(p => p.id === s.pageId);
        return page ? `→ ${page.name}` : 'No page selected';
      }
      case 'show-dialog':
        return (
          this._dialogsService.dialogs().find(d => d.id === s.dialogId)?.name ??
          'No dialog selected'
        );
      case 'show-toast':
        return (
          this._notificationsService
            .notifications()
            .find(n => n.id === s.toastId)?.name ?? 'No notification selected'
        );
      case 'set-variable':
        return s.variableName
          ? `${s.variableName} = ${s.variableValue ?? ''}`
          : 'No variable set';
      case 'conditional':
        return conditionSummary(s.condition);
      case 'delay':
        return `Wait ${formatDuration(s.delayMs ?? DEFAULT_DELAY_MS)}`;
      case 'refresh-data':
        return (
          this._apisService.apis().find(a => a.id === s.endpointId)?.name ??
          'No endpoint selected'
        );
      case 'copy-to-clipboard':
        return s.variableValue ? `Copy ${s.variableValue}` : 'Nothing to copy';
      case 'reset-form':
        return 'Clear the forms';
      case 'set-field':
        return s.variableName
          ? `${s.variableName} ← ${s.variableValue ?? ''}`
          : 'No field set';
      case 'repeat-until': {
        const tries = s.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
        return `${conditionSummary(s.condition)} · up to ${tries} tries`;
      }
    }
  });
}
