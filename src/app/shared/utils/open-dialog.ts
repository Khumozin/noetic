import { HlmDialogService } from '@neotic/helm/dialog';

/**
 * Opens a configured dialog by id, e.g. from a workflow's `show-dialog` step.
 * Imports `DialogRenderer` lazily: it renders a page via `FormPreview`,
 * which (through the field-type registry) can reach back to `ButtonField`,
 * which can itself open a dialog — a static import here would cycle.
 */
export function openDialogById(
  dialogService: HlmDialogService,
  dialogId: string,
  variables?: Record<string, string>,
): void {
  import('../ui/dialog-renderer/dialog-renderer').then(({ DialogRenderer }) => {
    dialogService.open(DialogRenderer, { context: { dialogId, variables } });
  });
}
