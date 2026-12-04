import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { FormField } from '../../models/field';
import { PagesService } from '../../services/pages-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { injectPageVariables } from '../../utils/page-variables';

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
  private readonly _variables = injectPageVariables();

  field = input.required<FormField>();

  protected onClick(): void {
    if (this._pagesService.activeTab() !== 'preview') return;

    if (this.field().submitsForm) {
      // the page this button is on: its required fields are checked first
      const page = this._pagesService
        .pages()
        .find(p =>
          p.rows.some(r => r.fields.some(f => f.id === this.field().id)),
        );
      if (page && !this._runner.submitForm(page.id)) return;
    }

    const workflowId = this.field().onClickWorkflowId;
    if (!workflowId) return;

    // what the page was opened with goes into the button's workflow
    this._runner.runById(workflowId, this._variables?.());
  }
}
