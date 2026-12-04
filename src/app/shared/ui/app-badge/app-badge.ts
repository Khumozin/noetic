import { Component, computed, input } from '@angular/core';
import { AppIcon } from '../app-icon/app-icon';

export const BADGE_VARIANTS = [
  'default',
  'secondary',
  'outline',
  'destructive',
  'success',
  'warning',
  'info',
] as const;

export type BadgeVariant = (typeof BADGE_VARIANTS)[number];

const CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-primary text-primary-foreground border-transparent',
  secondary: 'bg-secondary text-secondary-foreground border-transparent',
  outline: 'text-foreground border-border',
  destructive: 'bg-destructive/10 text-destructive border-destructive/30',
  success: 'bg-success/10 text-success border-success/30',
  warning: 'bg-warning/10 text-warning border-warning/30',
  info: 'bg-primary/10 text-primary border-primary/30',
};

/** A small coloured label, with an optional icon: a status, a type, a count. */
@Component({
  imports: [AppIcon],
  selector: 'app-badge',
  styles: ``,
  template: `
    @if (icon()) {
      <app-icon [name]="icon()" class="text-xs" />
    }
    <ng-content />
  `,
  host: {
    class:
      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
    '[class]': 'classes()',
  },
})
export class AppBadge {
  variant = input<string>('default');
  icon = input('');

  protected readonly classes = computed(
    () => CLASSES[this.variant() as BadgeVariant] ?? CLASSES.outline,
  );
}
