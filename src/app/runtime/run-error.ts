import { Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';

/** Shown instead of an app that could not be started, and why. */
@Component({
  imports: [NgIcon],
  providers: [provideIcons({ lucideTriangleAlert })],
  selector: 'app-run-error',
  styles: ``,
  template: `
    <div
      class="flex h-svh flex-col items-center justify-center gap-3 p-6 text-center"
      role="alert"
      data-cy="run-error">
      <ng-icon
        name="lucideTriangleAlert"
        class="text-destructive text-4xl"
        aria-hidden="true" />
      <h1 class="text-xl font-semibold">{{ title() }}</h1>
      <p
        class="text-muted-foreground max-w-md text-sm"
        data-cy="run-error-message">
        {{ message() }}
      </p>
      @if (hint()) {
        <p class="text-muted-foreground max-w-md text-xs">{{ hint() }}</p>
      }
    </div>
  `,
})
export class RunError {
  title = input('This app could not be started');
  message = input.required<string>();
  hint = input('');
}
