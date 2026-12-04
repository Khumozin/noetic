import {
  Component,
  computed,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import {
  form,
  FormField,
  submit,
  validateStandardSchema,
} from '@angular/forms/signals';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmDialogService } from '@neotic/helm/dialog';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTextareaImports } from '@neotic/helm/textarea';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucideEye,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  dialogActionKind,
  DialogActionVariant,
  dialogActionVariantSchema,
  DialogMetadata,
  dialogMetadataSchema,
  DialogSize,
  dialogSizeSchema,
} from '../../../../shared/models/dialog.schema';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import { PagesService } from '../../../../shared/services/pages-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
import { DialogRenderer } from '../../../../shared/ui/dialog-renderer/dialog-renderer';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const SIZES: { value: DialogSize; label: string }[] =
  dialogSizeSchema.options.map(value => ({
    value,
    label: value.toUpperCase(),
  }));

const ACTION_VARIANTS: { value: DialogActionVariant; label: string }[] =
  dialogActionVariantSchema.options.map(value => ({
    value,
    label: capitalize(value),
  }));

const BUILT_IN_ACTION_TYPES: { value: string; label: string }[] = [
  { value: 'close', label: 'Close' },
  { value: 'submit', label: 'Submit' },
];

const EMPTY_DIALOG: DialogMetadata = {
  name: '',
  title: '',
  description: '',
  size: 'md',
};

@Component({
  imports: [
    FormField,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    HlmTextareaImports,
    NgIcon,
  ],
  providers: [
    provideIcons({
      lucideChevronDown,
      lucideChevronUp,
      lucideEye,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  selector: 'app-dialog-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Dialog Settings
        </h2>
        @if (_dialogsService.activeDialog(); as dialog) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ dialog.name }}
          </span>
        }
      </div>

      @if (_dialogsService.activeDialog(); as dialog) {
        <div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <form novalidate (submit)="save($event, dialog.id)">
            <div class="flex flex-col gap-4">
              <div hlmField>
                <label hlmFieldLabel for="dialog-name">Name</label>
                <input
                  hlmInput
                  id="dialog-name"
                  data-cy="setting-name"
                  autocomplete="off"
                  [formField]="dialogForm.name" />
                @if (dialogForm.name().touched()) {
                  @for (error of dialogForm.name().errors(); track error) {
                    <hlm-field-error class="text-xs">
                      {{ error.message }}
                    </hlm-field-error>
                  }
                }
              </div>

              <div hlmField>
                <label hlmFieldLabel for="dialog-title">Title</label>
                <input
                  hlmInput
                  id="dialog-title"
                  data-cy="setting-title"
                  autocomplete="off"
                  [formField]="dialogForm.title" />
                @if (dialogForm.title().touched()) {
                  @for (error of dialogForm.title().errors(); track error) {
                    <hlm-field-error class="text-xs">
                      {{ error.message }}
                    </hlm-field-error>
                  }
                }
              </div>

              <div hlmField>
                <label hlmFieldLabel for="dialog-description">
                  Description
                  <span class="text-muted-foreground text-xs font-normal">
                    (optional)
                  </span>
                </label>
                <textarea
                  hlmTextarea
                  id="dialog-description"
                  data-cy="setting-description"
                  [formField]="dialogForm.description"></textarea>
              </div>

              <div hlmField>
                <label hlmFieldLabel for="dialog-size">Size</label>
                <hlm-select
                  [formField]="dialogForm.size"
                  [itemToString]="sizeLabel">
                  <hlm-select-trigger buttonId="dialog-size" class="w-full">
                    <hlm-select-value />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (option of sizes; track option.value) {
                      <hlm-select-item [value]="option.value">
                        {{ option.label }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
              </div>
            </div>

            <div class="mt-3 flex justify-end gap-2">
              <button
                hlmBtn
                type="button"
                variant="outline"
                [disabled]="!isChanged()"
                (click)="reset()">
                Reset
              </button>
              <button hlmBtn type="submit" [disabled]="!isChanged()">
                Save
              </button>
            </div>
          </form>

          <div class="mt-5 flex flex-col gap-2 border-t pt-3">
            <label hlmFieldLabel for="dialog-content-page">Content</label>
            <hlm-select
              [value]="dialog.contentPageId ?? ''"
              [itemToString]="pageLabel"
              (valueChange)="
                _dialogsService.updateDialog(dialog.id, {
                  contentPageId: $event || null,
                })
              ">
              <hlm-select-trigger
                buttonId="dialog-content-page"
                data-cy="setting-contentPageId"
                class="w-full">
                <hlm-select-value />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (page of _pagesService.pages(); track page.id) {
                  <hlm-select-item [value]="page.id">
                    {{ page.name }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Actions
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-action"
              (click)="_dialogsService.addAction(dialog.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add action
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (action of dialog.actions; track action.id; let i = $index) {
              <div
                class="bg-card flex flex-wrap items-center gap-2 rounded-md border p-2">
                <input
                  hlmInput
                  placeholder="Label"
                  class="w-24 text-xs"
                  [value]="action.label"
                  (input)="
                    _dialogsService.updateAction(dialog.id, action.id, {
                      label: $any($event.target).value,
                    })
                  " />
                <label
                  class="sr-only"
                  [attr.for]="'dialog-action-variant-' + action.id">
                  Style of action {{ i + 1 }}
                </label>
                <hlm-select
                  [value]="action.variant"
                  [itemToString]="variantLabel"
                  (valueChange)="
                    _dialogsService.updateAction(dialog.id, action.id, {
                      variant: $any($event),
                    })
                  "
                  class="w-28">
                  <hlm-select-trigger
                    [buttonId]="'dialog-action-variant-' + action.id"
                    class="w-full">
                    <hlm-select-value />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (option of actionVariants; track option.value) {
                      <hlm-select-item [value]="option.value">
                        {{ option.label }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
                <label
                  class="sr-only"
                  [attr.for]="'dialog-action-type-' + action.id">
                  What action {{ i + 1 }} does
                </label>
                <hlm-select
                  [value]="action.action"
                  [itemToString]="actionTypeLabel"
                  (valueChange)="
                    _dialogsService.updateAction(dialog.id, action.id, {
                      action: $any($event),
                    })
                  "
                  class="min-w-0 flex-1">
                  <hlm-select-trigger
                    [buttonId]="'dialog-action-type-' + action.id"
                    class="w-full">
                    <hlm-select-value class="truncate" />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (option of builtInActionTypes; track option.value) {
                      <hlm-select-item [value]="option.value">
                        {{ option.label }}
                      </hlm-select-item>
                    }
                    @for (
                      workflow of _workflowsService.workflows();
                      track workflow.id
                    ) {
                      <hlm-select-item [value]="workflow.id">
                        {{ workflow.name }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="size-7 shrink-0"
                  [attr.data-cy]="'move-action-up-' + action.id"
                  [disabled]="i === 0"
                  [attr.aria-label]="'Move action ' + (i + 1) + ' up'"
                  (click)="_dialogsService.moveActionUp(dialog.id, action.id)">
                  <ng-icon hlm name="lucideChevronUp" aria-hidden="true" />
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="size-7 shrink-0"
                  [attr.data-cy]="'move-action-down-' + action.id"
                  [disabled]="i === dialog.actions.length - 1"
                  [attr.aria-label]="'Move action ' + (i + 1) + ' down'"
                  (click)="
                    _dialogsService.moveActionDown(dialog.id, action.id)
                  ">
                  <ng-icon hlm name="lucideChevronDown" aria-hidden="true" />
                </button>
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  data-cy="remove-action"
                  [attr.aria-label]="'Remove action ' + (i + 1)"
                  (click)="_dialogsService.removeAction(dialog.id, action.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
                @if (isWorkflowAction(action.action)) {
                  <div class="flex w-full flex-wrap gap-x-4 gap-y-1 ps-1">
                    <div class="flex items-center gap-2">
                      <hlm-checkbox
                        [inputId]="'dialog-action-submits-' + action.id"
                        [attr.data-cy]="'action-submits-' + action.id"
                        [checked]="action.submitsForm ?? false"
                        (checkedChange)="
                          _dialogsService.updateAction(dialog.id, action.id, {
                            submitsForm: $event,
                          })
                        " />
                      <label
                        hlmLabel
                        class="text-xs"
                        [for]="'dialog-action-submits-' + action.id">
                        Check the form first
                      </label>
                    </div>
                    <div class="flex items-center gap-2">
                      <hlm-checkbox
                        [inputId]="'dialog-action-closes-' + action.id"
                        [attr.data-cy]="'action-closes-' + action.id"
                        [checked]="action.closeWhenDone ?? false"
                        (checkedChange)="
                          _dialogsService.updateAction(dialog.id, action.id, {
                            closeWhenDone: $event,
                          })
                        " />
                      <label
                        hlmLabel
                        class="text-xs"
                        [for]="'dialog-action-closes-' + action.id">
                        Close when it worked
                      </label>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <div class="border-border mt-5 border-t pt-3">
            <button
              hlmBtn
              type="button"
              variant="outline"
              data-cy="preview-dialog"
              (click)="preview(dialog.id)">
              <ng-icon hlm name="lucideEye" aria-hidden="true" />
              Preview
            </button>
          </div>
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select a dialog to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class DialogDetail {
  protected readonly _dialogsService = inject(DialogsService);
  protected readonly _pagesService = inject(PagesService);
  protected readonly _workflowsService = inject(WorkflowsService);

  protected readonly sizes = SIZES;
  protected readonly actionVariants = ACTION_VARIANTS;
  protected readonly isWorkflowAction = (action: string) =>
    dialogActionKind(action) === 'workflow';
  protected readonly builtInActionTypes = BUILT_IN_ACTION_TYPES;

  // last saved name/title/description/size for the selected dialog
  private readonly _saved = computed<DialogMetadata>(() => {
    const dialog = this._dialogsService.activeDialog();
    if (!dialog) return EMPTY_DIALOG;
    const { name, title, description, size } = dialog;
    return { name, title, description, size };
  });

  // reset the form only when the selected dialog changes, not on every save
  protected readonly model = linkedSignal<string | undefined, DialogMetadata>({
    source: () => this._dialogsService.activeDialog()?.id,
    computation: () => untracked(() => this._saved()),
  });

  protected readonly isChanged = computed(() => {
    const value = this.model();
    const saved = this._saved();
    return (Object.keys(saved) as (keyof DialogMetadata)[]).some(
      key => value[key] !== saved[key],
    );
  });

  protected readonly dialogForm = form(this.model, path => {
    validateStandardSchema(path, dialogMetadataSchema);
  });

  protected readonly sizeLabel = (value: DialogSize) => value.toUpperCase();
  protected readonly variantLabel = (value: DialogActionVariant) =>
    capitalize(value);
  protected readonly pageLabel = (id: string) => {
    if (!id) return 'None';
    return this._pagesService.pages().find(p => p.id === id)?.name ?? 'None';
  };
  protected readonly actionTypeLabel = (value: string) => {
    const builtIn = BUILT_IN_ACTION_TYPES.find(a => a.value === value);
    if (builtIn) return builtIn.label;
    // an id with no workflow behind it: the workflow was deleted
    return (
      this._workflowsService.workflows().find(w => w.id === value)?.name ??
      'Missing workflow'
    );
  };

  protected async save(event: Event, dialogId: string): Promise<void> {
    event.preventDefault();

    await submit(this.dialogForm, async () => {
      const data = dialogMetadataSchema.parse(this.model());
      this._dialogsService.updateDialog(dialogId, data);
      this.dialogForm().reset(data);
      toast.success('Dialog saved');
      return undefined;
    });
  }

  protected reset(): void {
    this.dialogForm().reset(this._saved());
  }

  private readonly _dialogService = inject(HlmDialogService);

  protected preview(dialogId: string): void {
    this._dialogService.open(DialogRenderer, { context: { dialogId } });
  }
}
