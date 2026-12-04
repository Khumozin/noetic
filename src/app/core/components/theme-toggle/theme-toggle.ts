import { Component, computed, inject } from '@angular/core';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmDropdownMenuImports } from '@neotic/helm/dropdown-menu';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCheck,
  lucideMonitor,
  lucideMoon,
  lucideSun,
} from '@ng-icons/lucide';
import {
  ThemePreference,
  ThemeService,
} from '../../../shared/services/theme-service';

const OPTIONS: { value: ThemePreference; label: string; icon: string }[] = [
  { value: 'light', label: 'Light', icon: 'lucideSun' },
  { value: 'dark', label: 'Dark', icon: 'lucideMoon' },
  { value: 'system', label: 'System', icon: 'lucideMonitor' },
];

/**
 * Header control for the colour theme. The button shows the current choice
 * (sun, moon or monitor) and opens a Light / Dark / System menu.
 */
@Component({
  imports: [HlmButtonImports, HlmDropdownMenuImports, NgIcon],
  providers: [
    provideIcons({ lucideCheck, lucideMonitor, lucideMoon, lucideSun }),
  ],
  selector: 'app-theme-toggle',
  styles: ``,
  template: `
    <button
      hlmBtn
      type="button"
      variant="outline"
      size="icon"
      data-cy="theme-toggle"
      [attr.aria-label]="'Theme: ' + current().label"
      [hlmDropdownMenuTrigger]="menu">
      <ng-icon [name]="current().icon" aria-hidden="true" />
    </button>

    <ng-template #menu>
      <hlm-dropdown-menu class="w-40">
        <hlm-dropdown-menu-group>
          @for (option of options; track option.value) {
            <button
              hlmDropdownMenuItem
              type="button"
              role="menuitemradio"
              class="gap-2"
              [attr.aria-checked]="preference() === option.value"
              [attr.data-cy]="'theme-' + option.value"
              (click)="select(option.value)">
              <ng-icon [name]="option.icon" aria-hidden="true" />
              {{ option.label }}
              @if (preference() === option.value) {
                <ng-icon
                  name="lucideCheck"
                  aria-hidden="true"
                  class="ms-auto" />
              }
            </button>
          }
        </hlm-dropdown-menu-group>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class ThemeToggle {
  private readonly _theme = inject(ThemeService);

  protected readonly options = OPTIONS;
  protected readonly preference = this._theme.preference;
  protected readonly current = computed(() =>
    OPTIONS.find(o => o.value === this.preference())!,
  );

  protected select(preference: ThemePreference): void {
    this._theme.setPreference(preference);
  }
}
