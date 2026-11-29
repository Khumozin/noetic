import { Component, input, output } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmInputImports } from '@neotic/helm/input';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCirclePlus, lucideTrash2 } from '@ng-icons/lucide';
import { OptionItem } from '../../../../shared/models/field';

@Component({
  imports: [HlmButtonImports, HlmInputImports, NgIcon],
  providers: [provideIcons({ lucideCirclePlus, lucideTrash2 })],
  selector: 'app-dynamic-options',
  styles: ``,
  template: `
    <div class="flex flex-col gap-2">
      @for (option of options(); track $index; let i = $index) {
        <div class="flex items-center gap-2">
          <input
            hlmInput
            class="text-xs"
            placeholder="Label"
            data-cy="option-label"
            [value]="option.label ?? ''"
            (input)="updateLabel(i, $any($event.target).value)" />
          <input
            hlmInput
            class="text-xs"
            placeholder="Value"
            data-cy="option-value"
            [value]="option.value"
            (input)="updateValue(i, $any($event.target).value)" />
          <button
            hlmBtn
            type="button"
            size="icon"
            variant="ghost"
            class="text-muted-foreground hover:text-destructive size-8 shrink-0"
            [attr.aria-label]="'Remove option ' + (i + 1)"
            data-cy="remove-option"
            (click)="removeOption(i)">
            <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
          </button>
        </div>
      }

      <button
        hlmBtn
        type="button"
        variant="outline"
        size="sm"
        class="gap-1.5 self-start text-xs"
        data-cy="add-option"
        (click)="addOption()">
        <ng-icon hlm name="lucideCirclePlus" aria-hidden="true" />
        Add option
      </button>
    </div>
  `,
})
export class DynamicOptions {
  options = input<OptionItem[]>([]);
  optionsChange = output<OptionItem[]>();

  protected addOption(): void {
    const options = this.options();
    const n = options.length + 1;
    this.optionsChange.emit([
      ...options,
      { label: `Option ${n}`, value: `option${n}` },
    ]);
  }

  protected removeOption(index: number): void {
    this.optionsChange.emit(this.options().filter((_, i) => i !== index));
  }

  protected updateLabel(index: number, label: string): void {
    this.optionsChange.emit(
      this.options().map((o, i) => (i === index ? { ...o, label } : o)),
    );
  }

  protected updateValue(index: number, value: string): void {
    this.optionsChange.emit(
      this.options().map((o, i) => (i === index ? { ...o, value } : o)),
    );
  }
}
