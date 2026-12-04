import { Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { APP_ICONS } from '../../models/app-icons';

/** Draws one of the app icons by name; nothing for an empty or unknown name. */
@Component({
  imports: [NgIcon],
  providers: [provideIcons(APP_ICONS)],
  selector: 'app-icon',
  styles: ``,
  template: `
    @if (known()) {
      <ng-icon [name]="name()" aria-hidden="true" />
    }
  `,
  host: { class: 'inline-flex shrink-0 items-center' },
})
export class AppIcon {
  name = input('');

  protected known(): boolean {
    return Object.hasOwn(APP_ICONS, this.name());
  }
}
