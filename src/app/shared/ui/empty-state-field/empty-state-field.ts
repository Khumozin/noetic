import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { FormField } from '../../models/field';
import { PagesService } from '../../services/pages-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { AppIcon } from '../app-icon/app-icon';

/** "Nothing here yet": an icon, a title, a line of text and, optionally, a button. */
@Component({
  imports: [AppIcon, HlmButtonImports],
  selector: 'app-empty-state-field',
  styles: ``,
  template: `
    <div
      class="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
      @if (field().icon) {
        <span
          class="bg-muted flex size-10 items-center justify-center rounded-lg text-xl">
          <app-icon [name]="field().icon ?? ''" />
        </span>
      }
      <h3 class="text-lg font-semibold">{{ field().label }}</h3>
      @if (field().content) {
        <p class="text-muted-foreground max-w-sm text-sm">
          {{ field().content }}
        </p>
      }
      @if (field().actionLabel) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          data-cy="empty-state-action"
          (click)="onClick()">
          {{ field().actionLabel }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateField {
  private readonly _pages = inject(PagesService);
  private readonly _runner = inject(WorkflowRunner);

  field = input.required<FormField>();

  protected onClick(): void {
    if (this._pages.activeTab() !== 'preview') return;
    const id = this.field().onClickWorkflowId;
    if (id) this._runner.runById(id);
  }
}
