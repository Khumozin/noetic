import { Component, computed, input, output, signal } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmSelectImports } from '@neotic/helm/select';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCirclePlus, lucideTrash2, lucideX } from '@ng-icons/lucide';
import {
  ValidationPresetType,
  ValidationRule,
} from '../../../../shared/models/field';
import {
  getValidationPreset,
  VALIDATION_PRESETS,
} from '../../../../shared/models/validation-presets';

@Component({
  imports: [
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSelectImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucideCirclePlus, lucideTrash2, lucideX })],
  selector: 'app-dynamic-validations',
  styles: ``,
  template: `
    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between">
        <span class="text-muted-foreground text-xs">Validation Rules</span>
        <button
          hlmBtn
          size="icon"
          variant="ghost"
          class="size-7"
          [attr.aria-label]="showAddForm() ? 'Cancel' : 'Add validation rule'"
          data-cy="toggle-add-validation"
          (click)="toggleAddForm()">
          <ng-icon
            hlm
            [name]="showAddForm() ? 'lucideX' : 'lucideCirclePlus'"
            aria-hidden="true" />
        </button>
      </div>

      @if (showAddForm()) {
        <div class="bg-muted flex flex-col gap-3 rounded-md border p-3">
          <div hlmField>
            <label hlmFieldLabel for="new-validation-type" class="text-xs">
              Validation Type
            </label>
            <hlm-select
              [value]="newType()"
              (valueChange)="onTypeChange($event)">
              <hlm-select-trigger
                buttonId="new-validation-type"
                data-cy="validation-type-select"
                class="w-full">
                <hlm-select-value />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal class="max-h-60">
                <hlm-select-item
                  value="custom"
                  data-cy="validation-type-option-custom">
                  Custom Pattern
                </hlm-select-item>
                @for (preset of presets; track preset.type) {
                  <hlm-select-item
                    [value]="preset.type"
                    [attr.data-cy]="'validation-type-option-' + preset.type">
                    {{ preset.label }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>

          @if (newType() === 'custom') {
            <div hlmField>
              <label hlmFieldLabel for="new-validation-pattern" class="text-xs">
                Regex Pattern
              </label>
              <input
                hlmInput
                id="new-validation-pattern"
                class="text-xs"
                placeholder="^[a-zA-Z]+$"
                [value]="newPattern()"
                (input)="newPattern.set($any($event.target).value)" />
            </div>
          } @else if (selectedPreset(); as preset) {
            <p
              class="text-muted-foreground bg-background rounded p-2 text-[10px]">
              <span class="font-medium">Pattern:</span>
              <code class="break-all">{{ preset.pattern }}</code>
            </p>
          }

          <div hlmField>
            <label hlmFieldLabel for="new-validation-message" class="text-xs">
              Error Message
            </label>
            <input
              hlmInput
              id="new-validation-message"
              class="text-xs"
              placeholder="Please enter a valid value"
              [value]="newMessage()"
              (input)="newMessage.set($any($event.target).value)" />
          </div>

          <div class="flex justify-end gap-2">
            <button
              hlmBtn
              size="sm"
              variant="ghost"
              data-cy="cancel-validation"
              (click)="toggleAddForm()">
              Cancel
            </button>
            <button
              hlmBtn
              size="sm"
              [disabled]="!canAdd()"
              data-cy="confirm-add-validation"
              (click)="addValidation()">
              Add
            </button>
          </div>
        </div>
      }

      <div class="flex flex-col gap-2">
        @for (rule of validations(); track rule.id) {
          <div class="bg-card flex items-start gap-2 rounded-md border p-2">
            <hlm-checkbox
              class="mt-1"
              [checked]="rule.enabled"
              [aria-label]="'Enable ' + label(rule)"
              (checkedChange)="toggleValidation(rule.id)" />
            <div class="min-w-0 flex-1">
              <span class="text-xs font-medium">{{ label(rule) }}</span>
              <input
                hlmInput
                class="mt-1 w-full text-xs"
                [class.opacity-50]="!rule.enabled"
                [attr.aria-label]="label(rule) + ' message'"
                [value]="rule.message"
                (input)="updateMessage(rule.id, $any($event.target).value)" />
              @if (rule.type === 'custom' && rule.pattern) {
                <p class="text-muted-foreground mt-1 truncate text-xs">
                  Pattern: {{ rule.pattern }}
                </p>
              }
            </div>
            <button
              hlmBtn
              size="icon"
              variant="ghost"
              class="text-muted-foreground hover:text-destructive size-7 shrink-0"
              [attr.aria-label]="'Remove ' + label(rule)"
              (click)="removeValidation(rule.id)">
              <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
            </button>
          </div>
        } @empty {
          @if (!showAddForm()) {
            <p class="text-muted-foreground py-4 text-center text-xs">
              No validation rules added.
            </p>
          }
        }
      </div>
    </div>
  `,
})
export class DynamicValidations {
  validations = input<ValidationRule[]>([]);
  validationsChange = output<ValidationRule[]>();

  protected readonly presets = VALIDATION_PRESETS;

  protected readonly showAddForm = signal(false);
  protected readonly newType = signal<ValidationPresetType | 'custom'>('email');
  protected readonly newPattern = signal('');
  protected readonly newMessage = signal('');

  protected readonly selectedPreset = computed(() => {
    const type = this.newType();
    return type === 'custom' ? null : getValidationPreset(type);
  });

  protected readonly canAdd = computed(() => {
    if (!this.newMessage().trim()) return false;
    return this.newType() !== 'custom' || this.newPattern().trim() !== '';
  });

  protected toggleAddForm(): void {
    this.showAddForm.update(open => !open);
    if (this.showAddForm()) this.resetForm();
  }

  protected onTypeChange(
    type:
      | ValidationPresetType
      | 'custom'
      | ValidationPresetType[]
      | null
      | undefined,
  ): void {
    if (typeof type !== 'string') return;
    this.newType.set(type);
    this.newMessage.set(
      type === 'custom'
        ? ''
        : (getValidationPreset(type)?.defaultMessage ?? ''),
    );
  }

  protected addValidation(): void {
    if (!this.canAdd()) return;

    const type = this.newType();
    const pattern =
      type === 'custom'
        ? this.newPattern()
        : getValidationPreset(type)?.pattern;

    const rule: ValidationRule = {
      id: crypto.randomUUID(),
      type,
      pattern,
      message: this.newMessage(),
      enabled: true,
    };

    this.validationsChange.emit([...this.validations(), rule]);
    this.toggleAddForm();
  }

  protected removeValidation(id: string): void {
    this.validationsChange.emit(this.validations().filter(v => v.id !== id));
  }

  protected toggleValidation(id: string): void {
    this.validationsChange.emit(
      this.validations().map(v =>
        v.id === id ? { ...v, enabled: !v.enabled } : v,
      ),
    );
  }

  protected updateMessage(id: string, message: string): void {
    this.validationsChange.emit(
      this.validations().map(v => (v.id === id ? { ...v, message } : v)),
    );
  }

  protected label(rule: ValidationRule): string {
    if (rule.type === 'custom') return 'Custom Pattern';
    return getValidationPreset(rule.type)?.label ?? rule.type;
  }

  private resetForm(): void {
    this.newType.set('email');
    this.newPattern.set('');
    this.newMessage.set(getValidationPreset('email')?.defaultMessage ?? '');
  }
}
