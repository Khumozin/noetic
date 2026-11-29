import { DragDropModule } from '@angular/cdk/drag-drop';
import { Component, input, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCalendar,
  lucideCircleDot,
  lucideHash,
  lucideKeySquare,
  lucideLink,
  lucideList,
  lucideLock,
  lucideMail,
  lucidePhone,
  lucideSquareCheck,
  lucideSquareMousePointer,
  lucideText,
  lucideTextAlignJustify,
  lucideTextCursorInput,
  lucideToggleLeft,
  lucideUpload,
} from '@ng-icons/lucide';
import { FieldTypeDefinition } from '../../../../shared/models/field';

@Component({
  imports: [NgIcon, DragDropModule],
  providers: [
    provideIcons({
      lucideTextAlignJustify,
      lucideTextCursorInput,
      lucideText,
      lucideHash,
      lucideMail,
      lucideLock,
      lucideUpload,
      lucidePhone,
      lucideLink,
      lucideSquareCheck,
      lucideList,
      lucideCircleDot,
      lucideToggleLeft,
      lucideCalendar,
      lucideSquareMousePointer,
      lucideKeySquare,
    }),
  ],
  selector: 'app-field-button',
  styles: ``,
  template: `
    <div
      cdkDrag
      [cdkDragData]="field().type"
      [attr.data-cy]="'palette-field-' + field().type"
      (cdkDragStarted)="whileDragging.set(true)"
      (cdkDragEnded)="whileDragging.set(false)"
      class="hover:border-ring hover:bg-muted flex w-full cursor-pointer items-center gap-2 rounded-lg p-2 transition-colors hover:shadow-sm">
      <div class="bg-muted flex items-center justify-center rounded-md p-2">
        <ng-icon hlm [name]="field().icon" />
      </div>

      <div class="flex flex-col">
        <span class="text-foreground text-sm font-medium">
          {{ field().label }}
        </span>
        <span class="text-muted-foreground text-xs">
          {{ field().description }}
        </span>
      </div>

      <div *cdkDragPlaceholder></div>
    </div>

    @if (whileDragging()) {
      <div class="flex w-full items-center gap-2 rounded-lg p-2">
        <div class="bg-muted flex items-center justify-center rounded-md p-2">
          <ng-icon hlm size="sm" [name]="field().icon" />
        </div>

        <div class="flex flex-col">
          <span class="text-foreground text-sm font-medium">
            {{ field().label }}
          </span>
          <span class="text-muted-foreground text-xs">
            {{ field().description }}
          </span>
        </div>
      </div>
    }
  `,
  host: {
    class: 'block',
  },
})
export class FieldButton {
  field = input.required<FieldTypeDefinition>();

  whileDragging = signal(false);
}
