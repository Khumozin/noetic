import { Component, computed, inject, signal } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogImports } from '@neotic/helm/dialog';
import { injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { FormPreview } from '../../../features/builder/ui/builder-canvas/ui/form-preview/form-preview';
import { DialogAction, dialogActionKind } from '../../models/dialog.schema';
import { DialogsService } from '../../services/dialogs-service';
import { PagesService } from '../../services/pages-service';
import { WorkflowRunner } from '../../services/workflow-runner-service';
import { WorkflowsService } from '../../services/workflows-service';
import { PAGE_VARIABLES } from '../../utils/page-variables';

export interface DialogRendererContext {
  dialogId: string;
  /** What the dialog was opened for, e.g. the clicked row's `row.*` values. */
  variables?: Record<string, string>;
}

@Component({
  imports: [HlmButtonImports, HlmDialogImports, FormPreview],
  selector: 'app-dialog-renderer',
  styles: ``,
  // everything inside the dialog (its page's text, data and tables) can read
  // what the dialog was opened for
  providers: [
    {
      provide: PAGE_VARIABLES,
      useFactory: () =>
        signal(injectBrnDialogContext<DialogRendererContext>().variables ?? {}),
    },
  ],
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

  private readonly _variables = () => this._context.variables ?? {};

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

  protected async run(action: DialogAction): Promise<void> {
    if (dialogActionKind(action.action) === 'close') {
      this._context.close();
      return;
    }

    // what the dialog was opened for goes into the action's workflow
    const seed = this._variables();

    if (action.submitsForm) {
      const page = this.contentPage();
      if (page && !this._runner.validateForm(page.id)) return;
    }

    if (action.closeWhenDone) {
      // stays open when a step failed, so the user can fix it and try again
      if (await this._runner.runForResult(action.action, seed)) {
        this._context.close();
      }
      return;
    }

    this._runner.runById(action.action, seed);
  }
}
