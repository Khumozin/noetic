import { Component, computed, inject, signal } from '@angular/core';
import { HlmAlertImports } from '@neotic/helm/alert';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDialogImports } from '@neotic/helm/dialog';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideAlertCircle,
  lucideCircleCheck,
  lucideFileJson,
  lucideTriangleAlert,
  lucideUpload,
} from '@ng-icons/lucide';
import { injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import {
  AppImportService,
  ImportMode,
  ImportParseResult,
  MAX_IMPORT_BYTES,
} from '../../../shared/services/app-import-service';

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Paste app JSON or upload a .json file. The text is checked as it changes,
 * without touching any app: problems show in a red alert, a valid app in a
 * green one, and Import stays disabled until the app is valid. If an app
 * with the same id already exists the user chooses between replacing it and
 * importing a copy.
 */
@Component({
  imports: [HlmAlertImports, HlmButtonImports, HlmDialogImports, NgIcon],
  providers: [
    provideIcons({
      lucideAlertCircle,
      lucideCircleCheck,
      lucideFileJson,
      lucideTriangleAlert,
      lucideUpload,
    }),
  ],
  selector: 'app-import-dialog',
  styles: ``,
  // the dialog frame is a grid, so bound this component's own height: the
  // body scrolls and the footer always stays inside the card
  host: { class: 'flex min-h-0 max-h-[calc(80vh-2rem)] flex-col' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle>Import App Configuration</h2>
      <p hlmDialogDescription>Paste app JSON or upload a .json file</p>
    </div>

    <div class="my-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <div class="flex items-center gap-2">
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="sm"
          data-cy="import-upload"
          (click)="fileInput.click()">
          <ng-icon name="lucideUpload" aria-hidden="true" />
          Upload File
        </button>
        <input
          #fileInput
          type="file"
          accept=".json,application/json"
          class="hidden"
          aria-label="Noetic export file"
          data-cy="import-file"
          (change)="onFile($event)" />
        @if (fileName()) {
          <span
            class="text-muted-foreground flex min-w-0 items-center gap-1 text-sm"
            data-cy="import-file-name">
            <ng-icon
              name="lucideFileJson"
              aria-hidden="true"
              class="shrink-0" />
            <span class="truncate">{{ fileName() }}</span>
          </span>
        }
      </div>

      <textarea
        class="bg-muted border-border focus-visible:ring-ring h-[min(16rem,32vh)] w-full shrink-0 resize-none rounded-lg border p-3 font-mono text-sm focus-visible:ring-2 focus-visible:outline-none"
        placeholder="Paste your app JSON here..."
        aria-label="App JSON"
        spellcheck="false"
        data-cy="import-json"
        [value]="text()"
        (input)="onInput($event)"></textarea>

      @if (failure(); as errors) {
        <div hlmAlert variant="destructive" data-cy="import-errors">
          <ng-icon name="lucideAlertCircle" aria-hidden="true" />
          <div hlmAlertDescription>
            @if (errors.length === 1) {
              <p>{{ errors[0] }}</p>
            } @else {
              <p>This app can't be imported:</p>
              <ul class="list-disc ps-5">
                @for (error of errors; track $index) {
                  <li>{{ error }}</li>
                }
              </ul>
            }
          </div>
        </div>
      }

      @if (parsed(); as ok) {
        <div
          hlmAlert
          role="status"
          class="border-success/30 bg-success/10 text-success"
          data-cy="import-preview">
          <ng-icon name="lucideCircleCheck" aria-hidden="true" />
          <p hlmAlertDescription class="text-success">
            Ready to import:
            <strong>{{ ok.app.metadata.name }}</strong>
            v{{ ok.app.metadata.version }} —
            {{ plural(ok.app.pages.length, 'page') }},
            {{ plural(ok.app.routes.length, 'route') }},
            {{ plural(ok.app.workflows.length, 'workflow') }}
          </p>
        </div>

        @if (ok.collision) {
          <div hlmAlert role="status" data-cy="import-collision">
            <p hlmAlertDescription>
              An app with the same id already exists in this browser. Replace
              it, or import this one as a copy and keep both?
            </p>
          </div>
        }

        @if (ok.issues.length > 0) {
          <div
            hlmAlert
            role="status"
            class="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300"
            data-cy="import-issues">
            <ng-icon name="lucideTriangleAlert" aria-hidden="true" />
            <div hlmAlertDescription class="text-current">
              <p class="font-medium">
                {{ plural(ok.issues.length, 'reference') }}
                {{ ok.issues.length === 1 ? 'points' : 'point' }} to something
                missing. They are imported as they are; fix them in the builder
                after.
              </p>
              <ul class="mt-1 max-h-32 list-disc overflow-y-auto ps-5 text-xs">
                @for (issue of ok.issues; track $index) {
                  <li>{{ issue.message }}</li>
                }
              </ul>
            </div>
          </div>
        }
      }
    </div>

    <div hlmDialogFooter class="flex gap-2 sm:justify-end">
      <button hlmBtn type="button" variant="outline" hlmDialogClose>
        Cancel
      </button>
      @if (parsed()?.collision) {
        <button
          hlmBtn
          type="button"
          variant="destructive"
          data-cy="import-replace"
          (click)="confirm('replace')">
          Replace existing
        </button>
        <button
          hlmBtn
          type="button"
          data-cy="import-copy"
          (click)="confirm('copy')">
          Import as copy
        </button>
      } @else {
        <button
          hlmBtn
          type="button"
          data-cy="import-confirm"
          [disabled]="!parsed()"
          (click)="confirm('copy')">
          Import
        </button>
      }
    </div>
  `,
})
export class ImportDialog {
  private readonly _importService = inject(AppImportService);
  private readonly _context = injectBrnDialogContext<{
    close: (result?: unknown) => void;
  }>();

  protected readonly plural = plural;

  protected readonly text = signal('');
  protected readonly fileName = signal('');
  private readonly _result = signal<ImportParseResult | null>(null);

  protected readonly parsed = computed(() => {
    const result = this._result();
    return result?.ok ? result : null;
  });

  protected readonly failure = computed(() => {
    const result = this._result();
    return result && !result.ok ? result.errors : null;
  });

  protected onInput(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.text.set(value);
    this.fileName.set('');
    this._evaluate(value);
  }

  protected async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.fileName.set(file.name);

    if (file.size > MAX_IMPORT_BYTES) {
      this.text.set('');
      this._result.set({
        ok: false,
        errors: ['This file is too large to import.'],
      });
    } else {
      const content = await file.text();
      this.text.set(content);
      this._evaluate(content);
    }

    // so choosing the same file again still fires `change`
    input.value = '';
  }

  protected confirm(mode: ImportMode): void {
    const ok = this.parsed();
    if (!ok) return;

    this._importService.import(ok.app, mode);
    toast.success(`Imported "${ok.app.metadata.name}"`);
    this._context.close();
  }

  private _evaluate(text: string): void {
    this._result.set(text.trim() ? this._importService.parse(text) : null);
  }
}
