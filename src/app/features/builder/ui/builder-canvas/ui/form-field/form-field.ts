import { TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash2 } from '@ng-icons/lucide';
import { FormField } from '../../../../../../shared/models/field';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { getValueForViewport } from '../../../../../../shared/utils/responsive-helpers';
import { FieldPreview } from '../field-preview/field-preview';

@Component({
  imports: [FieldPreview, HlmButtonImports, NgIcon, TitleCasePipe],
  providers: [provideIcons({ lucideTrash2 })],
  selector: 'app-form-field',
  styles: ``,
  template: `
    <div class="mb-1 flex items-center justify-between">
      <span class="text-muted-foreground text-xs">
        {{ field().type | titlecase }}
        @if (!_isVisible()) {
          (Hidden)
        }
      </span>
      <button
        hlmBtn
        type="button"
        variant="ghost"
        size="icon"
        class="size-7"
        [attr.aria-label]="'Remove ' + field().label + ' field'"
        data-cy="remove-field"
        (click)="remove($event)">
        <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
      </button>
    </div>

    @if (_isVisible()) {
      <app-field-preview [field]="field()" />
    }
  `,
  host: {
    class:
      'border-border hover:border-ring cursor-pointer rounded-lg border p-4 outline-none',
    '[class]': '_columnClass()',
    '[class.border-dashed]': '!_isVisible()',
    '[class.opacity-50]': '!_isVisible()',
    '[class.bg-muted]': '!_isVisible()',
    '[class.border-primary]': '_isSelected()',
    '[class.bg-background]': '_isVisible()',
    '[class.shadow-sm]': '_isVisible()',
    '[attr.tabindex]': '0',
    '[attr.aria-current]': '_isSelected() ? "true" : null',
    '[attr.data-cy]': '"canvas-field-" + field().type',
    '(click)': 'select()',
    '(keydown.enter)': 'select()',
  },
})
export class FormFieldItem {
  private readonly _pagesService = inject(PagesService);

  field = input.required<FormField>();
  rowId = input.required<string>();

  protected readonly _isSelected = computed(
    () => this._pagesService.activeField()?.id === this.field().id,
  );

  protected readonly _isVisible = computed(() =>
    getValueForViewport(
      this.field().visible,
      this._pagesService.viewportSize(),
      true,
    ),
  );

  // the "block" display is required for col-span/col-start grid placement
  protected readonly _columnClass = computed(() => {
    const viewport = this._pagesService.viewportSize();
    const columnSpan = getValueForViewport(
      this.field().columnSpan,
      viewport,
      'col-span-12',
    );
    const columnStart = getValueForViewport(
      this.field().columnStart,
      viewport,
      'col-start-auto',
    );
    return `block ${columnSpan} ${columnStart}`;
  });

  protected select(): void {
    this._pagesService.selectField(this.field().id);
  }

  protected remove(e: Event): void {
    e.stopPropagation();
    this._pagesService.removeField(this.rowId(), this.field().id);
  }
}
