import { Component, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTooltipImports } from '@neotic/helm/tooltip';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { EnvironmentsService } from '../../../../shared/services/environments-service';

/**
 * Picks the active environment and edits its values. Endpoint URLs, headers
 * and bodies read them as `${name}`, so one app can point at dev or staging.
 */
@Component({
  imports: [
    HlmButtonImports,
    HlmInputImports,
    HlmSelectImports,
    HlmTooltipImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
  selector: 'app-environment-editor',
  styles: ``,
  template: `
    <section
      class="border-border shrink-0 border-t p-3"
      aria-labelledby="environment-heading"
      data-cy="environment-editor">
      <div class="flex items-center justify-between gap-2">
        <h2
          id="environment-heading"
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Environment
        </h2>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          hlmTooltip="Add environment"
          aria-label="Add environment"
          data-cy="add-environment"
          (click)="_environments.addEnvironment()">
          <ng-icon hlm name="lucidePlus" aria-hidden="true" class="text-base" />
        </button>
      </div>

      @if (_environments.environments().length === 0) {
        <p class="text-muted-foreground mt-2 text-xs">
          Add an environment to keep service addresses (such as
          {{ '\${account_service_url}' }}) in one place.
        </p>
      } @else {
        <div class="mt-2 flex items-center gap-2">
          <hlm-select
            class="min-w-0 flex-1"
            [value]="_environments.activeEnvironment()?.id ?? ''"
            [itemToString]="environmentLabel"
            (valueChange)="_environments.selectEnvironment($event || null)">
            <hlm-select-trigger
              buttonId="environment-select"
              data-cy="environment-select"
              class="w-full">
              <hlm-select-value placeholder="None" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              <hlm-select-item value="">None</hlm-select-item>
              @for (env of _environments.environments(); track env.id) {
                <hlm-select-item [value]="env.id">
                  {{ env.name }}
                </hlm-select-item>
              }
            </hlm-select-content>
          </hlm-select>
        </div>
      }

      @if (_environments.activeEnvironment(); as env) {
        <div class="mt-2 flex items-center gap-2">
          <input
            hlmInput
            aria-label="Environment name"
            class="min-w-0 flex-1 text-xs"
            data-cy="environment-name"
            [value]="env.name"
            (input)="
              _environments.renameEnvironment(env.id, $any($event.target).value)
            " />
          <button
            hlmBtn
            size="icon"
            variant="ghost"
            class="text-muted-foreground hover:text-destructive size-7 shrink-0"
            aria-label="Delete environment"
            data-cy="delete-environment"
            (click)="_environments.deleteEnvironment(env.id)">
            <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
          </button>
        </div>

        <div class="mt-2 flex flex-col gap-2">
          @for (variable of env.variables; track variable.id) {
            <div class="flex items-center gap-2">
              <input
                hlmInput
                placeholder="Name"
                aria-label="Variable name"
                class="min-w-0 flex-1 text-xs"
                [attr.data-cy]="'environment-key-' + variable.id"
                [value]="variable.key"
                (input)="
                  _environments.updateVariable(env.id, variable.id, {
                    key: $any($event.target).value,
                  })
                " />
              <input
                hlmInput
                placeholder="Value"
                aria-label="Variable value"
                class="min-w-0 flex-[2] text-xs"
                [attr.data-cy]="'environment-value-' + variable.id"
                [value]="variable.value"
                (input)="
                  _environments.updateVariable(env.id, variable.id, {
                    value: $any($event.target).value,
                  })
                " />
              <button
                hlmBtn
                variant="ghost"
                size="icon"
                class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                [attr.aria-label]="'Remove variable ' + variable.key"
                [attr.data-cy]="'remove-environment-variable-' + variable.id"
                (click)="_environments.removeVariable(env.id, variable.id)">
                <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
              </button>
            </div>
          }
          <button
            hlmBtn
            type="button"
            size="sm"
            variant="outline"
            class="self-start"
            data-cy="add-environment-variable"
            (click)="_environments.addVariable(env.id)">
            <ng-icon hlm name="lucidePlus" aria-hidden="true" />
            Add variable
          </button>
          <p class="text-muted-foreground text-xs">
            Names that look like credentials are left blank when you export.
          </p>
        </div>
      }
    </section>
  `,
})
export class EnvironmentEditor {
  protected readonly _environments = inject(EnvironmentsService);

  protected readonly environmentLabel = (id: string): string =>
    id === ''
      ? 'None'
      : (this._environments.environments().find(e => e.id === id)?.name ?? '');
}
