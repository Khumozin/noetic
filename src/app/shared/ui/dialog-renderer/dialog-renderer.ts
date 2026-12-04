import { Component, computed, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogImports, HlmDialogService } from '@neotic/helm/dialog';
import { injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { FormPreview } from '../../../features/builder/ui/builder-canvas/ui/form-preview/form-preview';
import { DialogAction, dialogActionKind } from '../../models/dialog.schema';
import { ApisService } from '../../services/apis-service';
import { DialogsService } from '../../services/dialogs-service';
import { NotificationsService } from '../../services/notifications-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowsService } from '../../services/workflows-service';
import { runWorkflow } from '../../utils/run-workflow';

export interface DialogRendererContext {
  dialogId: string;
}

@Component({
  imports: [HlmButtonImports, HlmDialogImports, FormPreview],
  selector: 'app-dialog-renderer',
  styles: ``,
  template: `
    @if (dialog(); as dialog) {
      <div hlmDialogHeader>
        <h2 hlmDialogTitle>{{ dialog.title }}</h2>
        @if (dialog.description) {
          <p hlmDialogDescription>{{ dialog.description }}</p>
        }
      </div>

      @if (contentPage(); as page) {
        <app-form-preview [rows]="page.rows" [embedded]="true" />
      } @else {
        <p class="text-muted-foreground my-2 text-xs">
          This dialog has no page linked.
        </p>
      }

      <div hlmDialogFooter>
        @for (action of dialog.actions; track action.id) {
          <button
            hlmBtn
            type="button"
            [variant]="action.variant"
            [disabled]="isBroken(action)"
            [attr.title]="
              isBroken(action)
                ? 'The workflow for this action was deleted'
                : null
            "
            [attr.data-cy]="'dialog-action-' + action.id"
            (click)="run(action)">
            {{ action.label }}
          </button>
        }
      </div>
    }
  `,
})
export class DialogRenderer {
  private readonly _dialogsService = inject(DialogsService);
  private readonly _pagesService = inject(PagesService);
  private readonly _workflowsService = inject(WorkflowsService);
  private readonly _notificationsService = inject(NotificationsService);
  private readonly _apisService = inject(ApisService);
  private readonly _dialogService = inject(HlmDialogService);
  private readonly _context = injectBrnDialogContext<
    DialogRendererContext & { close: (result?: unknown) => void }
  >();

  protected readonly dialog = computed(
    () =>
      this._dialogsService
        .dialogs()
        .find(d => d.id === this._context.dialogId) ?? null,
  );

  protected readonly contentPage = computed(() => {
    const id = this.dialog()?.contentPageId;
    if (!id) return null;
    return this._pagesService.pages().find(p => p.id === id) ?? null;
  });

  /** A workflow action whose workflow no longer exists can do nothing. */
  protected isBroken(action: DialogAction): boolean {
    return (
      dialogActionKind(action.action) === 'workflow' &&
      !this._workflowsService.workflows().some(w => w.id === action.action)
    );
  }

  protected run(action: DialogAction): void {
    if (dialogActionKind(action.action) === 'close') {
      this._context.close();
      return;
    }

    const workflow = this._workflowsService
      .workflows()
      .find(w => w.id === action.action);
    if (workflow) {
      runWorkflow(
        workflow,
        this._notificationsService.notifications(),
        id =>
          this._dialogService.open(DialogRenderer, {
            context: { dialogId: id },
          }),
        this._apisService.apis(),
        pageId => this._pagesService.selectPage(pageId),
      );
    }
  }
}
