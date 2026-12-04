import { Component, computed, inject, input } from '@angular/core';
import { FormField } from '../../models/field';
import { TablesService } from '../../services/tables-service';
import { TablePreview } from '../table-preview/table-preview';

/** A table placed on a page, among other blocks. */
@Component({
  imports: [TablePreview],
  selector: 'app-table-field',
  styles: ``,
  template: `
    @if (table(); as t) {
      <app-table-preview [table]="t" />
    } @else {
      <p class="text-muted-foreground text-sm" data-cy="table-field-empty">
        Pick a table in the settings.
      </p>
    }
  `,
})
export class TableField {
  private readonly _tables = inject(TablesService);

  field = input.required<FormField>();

  protected readonly table = computed(() => {
    const id = this.field().tableConfigId;
    return id ? (this._tables.tables().find(t => t.id === id) ?? null) : null;
  });
}
