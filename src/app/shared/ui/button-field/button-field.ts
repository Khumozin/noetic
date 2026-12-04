import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { FormField } from '../../models/field';
import { PagesService } from '../../services/pages-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';

@Component({
  imports: [HlmButtonImports],
  selector: 'app-button-field',
  styles: ``,
  template: `
    <button
      hlmBtn
      class="w-full"
      [variant]="field().variant"
      [type]="field().type"
      (click)="onClick()">
      {{ field().content }}
    </button>
  `,
})
export class ButtonField {
  private readonly _pagesService = inject(PagesService);
  private readonly _runner = inject(WorkflowRunner);

  field = input.required<FormField>();

  protected onClick(): void {
    if (this._pagesService.activeTab() !== 'preview') return;

    const workflowId = this.field().onClickWorkflowId;
    if (!workflowId) return;

    this._runner.runById(workflowId);
  }
}
