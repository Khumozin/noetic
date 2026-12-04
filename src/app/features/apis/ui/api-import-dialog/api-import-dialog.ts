import { Component, computed, inject, signal } from '@angular/core';
import { HlmAlertImports } from '@neotic/helm/alert';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmDialogImports } from '@neotic/helm/dialog';
import { HlmLabelImports } from '@neotic/helm/label';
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
import { ApisService } from '../../../../shared/services/apis-service';
import { EnvironmentsService } from '../../../../shared/services/environments-service';
import { HistoryService } from '../../../../shared/services/history-service';
import {
  ImportedEndpoints,
  MAX_ENDPOINT_FILE_BYTES,
  parseEndpoints,
  ParseEndpointsResult,
} from '../../../../shared/utils/import-endpoints';

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Paste a Postman collection (v2.x) or an OpenAPI 3 file, or upload it. The
 * text is checked as it changes without touching the app. Endpoints come in
 * mocked unless "Send real requests" is ticked; a collection's variables
 * become a new, active environment so `${base_url}`-style URLs resolve.
 */
@Component({
  imports: [
    HlmAlertImports,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmDialogImports,
    HlmLabelImports,
    NgIcon,
  ],
  providers: [
    provideIcons({
      lucideAlertCircle,
      lucideCircleCheck,
      lucideFileJson,
      lucideTriangleAlert,
      lucideUpload,
    }),
  ],
  selector: 'app-api-import-dialog',
  styles: ``,
  host: { class: 'flex min-h-0 max-h-[calc(80vh-2rem)] flex-col' },
  template: `
    <div hlmDialogHeader>
      <h2 hlmDialogTitle>Import endpoints</h2>
      <p hlmDialogDescription>
        Paste a Postman collection or an OpenAPI 3 file (JSON), or upload it
      </p>
    </div>

    <div class="my-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
      <div class="flex items-center gap-2">
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="sm"
          data-cy="api-import-upload"
          (click)="fileInput.click()">
          <ng-icon name="lucideUpload" aria-hidden="true" />
          Upload File
        </button>
        <input
          #fileInput
          type="file"
          accept=".json,application/json"
          class="hidden"
          aria-label="Postman or OpenAPI file"
          data-cy="api-import-file"
          (change)="onFile($event)" />
        @if (fileName()) {
          <span
            class="text-muted-foreground flex min-w-0 items-center gap-1 text-sm">
            <ng-icon
              name="lucideFileJson"
              aria-hidden="true"
              class="shrink-0" />
            <span class="truncate">{{ fileName() }}</span>
          </span>
        }
      </div>

      <textarea
        class="bg-muted border-border focus-visible:ring-ring h-[min(14rem,28vh)] w-full shrink-0 resize-none rounded-lg border p-3 font-mono text-sm focus-visible:ring-2 focus-visible:outline-none"
        placeholder="Paste a Postman collection or OpenAPI JSON here..."
        aria-label="Collection JSON"
        spellcheck="false"
        data-cy="api-import-json"
        [value]="text()"
        (input)="onInput($event)"></textarea>

      @if (failure(); as error) {
        <div hlmAlert variant="destructive" data-cy="api-import-error">
          <ng-icon name="lucideAlertCircle" aria-hidden="true" />
          <p hlmAlertDescription>{{ error }}</p>
        </div>
      }

      @if (parsed(); as ok) {
        <div
          hlmAlert
          role="status"
          class="border-success/30 bg-success/10 text-success"
          data-cy="api-import-preview">
          <ng-icon name="lucideCircleCheck" aria-hidden="true" />
          <p hlmAlertDescription class="text-success">
            Ready to import
            <strong>{{ plural(ok.endpoints.length, 'endpoint') }}</strong>
            from
            {{
              ok.source === 'postman'
                ? 'a Postman collection'
                : 'an OpenAPI file'
            }}
            @if (ok.variables.length > 0) {
              and
              {{ plural(ok.variables.length, 'variable') }}
              (added as a new environment)
            }
          </p>
        </div>

        <div class="flex items-center gap-3">
          <hlm-checkbox
            inputId="api-import-real"
            data-cy="api-import-real"
            [checked]="real()"
            (checkedChange)="real.set($event)" />
          <label hlmLabel for="api-import-real">
            Send real requests (turn mocking off)
          </label>
        </div>

        @if (ok.skipped.length > 0) {
          <div
            hlmAlert
            role="status"
            class="border-warning/40 bg-warning/10 text-warning"
            data-cy="api-import-skipped">
            <ng-icon name="lucideTriangleAlert" aria-hidden="true" />
            <div hlmAlertDescription class="text-current">
              <p class="font-medium">
                {{ plural(ok.skipped.length, 'thing') }} could not be carried
                over:
              </p>
              <ul class="mt-1 max-h-32 list-disc overflow-y-auto ps-5 text-xs">
                @for (item of ok.skipped; track $index) {
                  <li>{{ item }}</li>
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
      <button
        hlmBtn
        type="button"
        data-cy="api-import-confirm"
        [disabled]="!parsed()"
        (click)="confirm()">
        Import
      </button>
    </div>
  `,
})
export class ApiImportDialog {
  private readonly _apis = inject(ApisService);
  private readonly _environments = inject(EnvironmentsService);
  private readonly _history = inject(HistoryService);
  private readonly _context = injectBrnDialogContext<{
    close: (result?: unknown) => void;
  }>();

  protected readonly plural = plural;

  protected readonly text = signal('');
  protected readonly fileName = signal('');
  protected readonly real = signal(false);
  private readonly _result = signal<ParseEndpointsResult | null>(null);

  protected readonly parsed = computed<ImportedEndpoints | null>(() => {
    const result = this._result();
    return result?.ok ? result.value : null;
  });

  protected readonly failure = computed(() => {
    const result = this._result();
    return result && !result.ok ? result.error : null;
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
    if (file.size > MAX_ENDPOINT_FILE_BYTES) {
      this.text.set('');
      this._result.set({
        ok: false,
        error: 'This file is too large to import.',
      });
    } else {
      const content = await file.text();
      this.text.set(content);
      this._evaluate(content);
    }
    input.value = '';
  }

  protected confirm(): void {
    const ok = this.parsed();
    if (!ok) return;

    this._history.transaction('Import endpoints', () => {
      this._apis.addMany(
        ok.endpoints.map(e => ({ ...e, useMock: !this.real() })),
      );
      if (ok.variables.length > 0) {
        this._environments.addEnvironment(ok.title || 'Imported', ok.variables);
      }
    });
    toast.success(`Imported ${plural(ok.endpoints.length, 'endpoint')}`);
    this._context.close();
  }

  private _evaluate(text: string): void {
    this._result.set(text.trim() ? parseEndpoints(text) : null);
  }
}
