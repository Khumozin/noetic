import { Component, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogService } from '@neotic/helm/dialog';
import { FormField } from '../../models/field';
import { ApisService } from '../../services/apis-service';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { openDialogById } from '../../utils/open-dialog';
import { runWorkflow } from '../../utils/run-workflow';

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
  private readonly _workflowsService = inject(WorkflowsService);
  private readonly _notificationsService = inject(NotificationsService);
  private readonly _apisService = inject(ApisService);
  private readonly _dialogService = inject(HlmDialogService);

  field = input.required<FormField>();

  protected onClick(): void {
    if (this._pagesService.activeTab() !== 'preview') return;

    const workflowId = this.field().onClickWorkflowId;
    if (!workflowId) return;

    const workflow = this._workflowsService
      .workflows()
      .find(w => w.id === workflowId);
    if (!workflow) return;

    runWorkflow(
      workflow,
      this._notificationsService.notifications(),
      id => openDialogById(this._dialogService, id),
      this._apisService.apis(),
      pageId => this._pagesService.selectPage(pageId),
    );
  }
}
