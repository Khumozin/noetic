import {
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { FormField } from '../../../../../../shared/models/field';
import { FormRow } from '../../../../../../shared/models/form';
import { ApiDataService } from '../../../../../../shared/services/api-data-service';
import { PageContextService } from '../../../../../../shared/services/page-context-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { getValueForViewport } from '../../../../../../shared/utils/responsive-helpers';
import { FieldPreview } from '../field-preview/field-preview';

const VIEWPORT_WIDTHS = {
  sm: 'max-w-[370px] w-full',
  md: 'max-w-[818px] w-full',
  lg: 'w-full',
} as const;

@Component({
  imports: [FieldPreview],
  selector: 'app-form-preview',
  styles: ``,
  template: `
    <div
      [class]="
        embedded()
          ? 'my-2 flex w-full flex-col gap-4'
          : 'flex w-full justify-center py-6'
      ">
      <div
        [class]="embedded() ? '' : deviceWidth()"
        [class.border-border]="!embedded()"
        [class.bg-background]="!embedded()"
        [class.border]="!embedded()"
        [class.p-6]="!embedded()"
        [class.shadow-md]="!embedded()"
        class="flex flex-col gap-4 rounded-lg transition-[width] duration-300 ease-in-out">
        @if (status(); as data) {
          @if (data.state === 'loading') {
            <p
              role="status"
              class="text-muted-foreground text-xs"
              data-cy="page-data-loading">
              Loading data…
            </p>
          } @else if (data.state === 'error') {
            <div
              role="alert"
              class="border-destructive/40 bg-destructive/10 text-destructive flex items-center justify-between gap-2 rounded-md border p-2 text-xs"
              data-cy="page-data-error">
              <span>Could not load data: {{ data.error }}</span>
              <button
                type="button"
                class="underline underline-offset-2"
                data-cy="page-data-retry"
                (click)="retry()">
                Try again
              </button>
            </div>
          }
        }
        @for (row of rows(); track row.id) {
          <div class="flex flex-wrap gap-4">
            @for (field of row.fields; track field.id) {
              @if (isFieldVisible(field)) {
                <app-field-preview
                  class="flex-1"
                  [field]="field"
                  [pageId]="pageId()" />
              }
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class FormPreview {
  private readonly _pagesService = inject(PagesService);

  rows = input.required<FormRow[]>();
  /** When rendered inside another surface (e.g. a dialog), drop the card chrome. */
  embedded = input(false);
  /** The page these rows belong to: loads its data sources and fills its `${...}` text. */
  pageId = input<string | null | undefined>(undefined);

  private readonly _context = inject(PageContextService);
  private readonly _data = inject(ApiDataService);

  protected readonly status = computed(() => {
    const id = this.pageId();
    return id ? this._context.status(id) : null;
  });

  constructor() {
    effect(() => {
      const id = this.pageId();
      this._data.epoch(); // load again after the data was cleared
      if (id) untracked(() => this._context.loadPage(id));
    });
  }

  protected retry(): void {
    const id = this.pageId();
    if (id) this._context.loadPage(id, true);
  }

  protected readonly deviceWidth = computed(
    () => VIEWPORT_WIDTHS[this._pagesService.viewportSize()],
  );

  protected isFieldVisible(field: FormField): boolean {
    return getValueForViewport(
      field.visible,
      this._pagesService.viewportSize(),
      true,
    );
  }
}
