import {
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { FormPreview } from '../features/builder/ui/builder-canvas/ui/form-preview/form-preview';
import { PagesService } from '../shared/services/pages-service';
import { TablesService } from '../shared/services/tables-service';
import { WorkflowRunner } from '../shared/services/workflow-runner-service';
import { TablePreview } from '../shared/ui/table-preview/table-preview';
import { bindPageArgs, PAGE_ARGS_PROVIDERS } from '../shared/utils/page-args';

/**
 * One page of the running app: its form or its table. Showing it starts the
 * workflows set to run when the page is entered.
 */
@Component({
  imports: [FormPreview, TablePreview],
  selector: 'app-run-page',
  providers: PAGE_ARGS_PROVIDERS,
  styles: ``,
  template: `
    @if (page(); as p) {
      <div class="mx-auto w-full max-w-5xl p-4 lg:p-6" data-cy="run-page">
        @if (p.type === 'table') {
          @if (table(); as t) {
            <app-table-preview [table]="t" />
          } @else {
            <p class="text-muted-foreground text-sm">This page has no table.</p>
          }
        } @else {
          <app-form-preview [rows]="p.rows" [embedded]="true" [pageId]="p.id" />
        }
      </div>
    }
  `,
})
export class RunPage {
  private readonly _pages = inject(PagesService);
  private readonly _tables = inject(TablesService);
  private readonly _runner = inject(WorkflowRunner);

  pageId = input.required<string>();

  protected readonly page = computed(
    () => this._pages.pages().find(p => p.id === this.pageId()) ?? null,
  );

  protected readonly table = computed(() => {
    const id = this.page()?.tableConfigId;
    return id ? (this._tables.tables().find(t => t.id === id) ?? null) : null;
  });

  constructor() {
    bindPageArgs(this.pageId);
    effect(() => {
      const id = this.pageId();
      untracked(() => {
        // the page being shown is the active one: it also scopes cancelling
        // a run that is still waiting when the user moves on
        this._pages.selectPage(id);
        this._runner.runPageEnter(id);
      });
    });
  }
}
