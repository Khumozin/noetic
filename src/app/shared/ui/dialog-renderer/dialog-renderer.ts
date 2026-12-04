import { Component, computed, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogImports } from '@neotic/helm/dialog';
import { injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { FormPreview } from '../../../features/builder/ui/builder-canvas/ui/form-preview/form-preview';
import { DialogAction, dialogActionKind } from '../../models/dialog.schema';
import { DialogsService } from '../../services/dialogs-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { WorkflowsService } from '../../services/workflows-service';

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
        <app-form-preview
          [rows]="page.rows"
          [embedded]="true"
          [pageId]="page.id" />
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
  private readonly _runner = inject(WorkflowRunner);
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

    this._runner.runById(action.action);
  }
}
