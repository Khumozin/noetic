import {
  Component,
  computed,
  inject,
  linkedSignal,
  untracked,
} from '@angular/core';
import {
  form,
  FormField,
  submit,
  validateStandardSchema,
} from '@angular/forms/signals';
import { HlmButtonImports } from '@neotic/helm/button';
import { HlmCheckboxImports } from '@neotic/helm/checkbox';
import { HlmFieldImports } from '@neotic/helm/field';
import { HlmInputImports } from '@neotic/helm/input';
import { HlmLabelImports } from '@neotic/helm/label';
import { HlmSelectImports } from '@neotic/helm/select';
import { HlmTextareaImports } from '@neotic/helm/textarea';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBellRing } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  NotificationMetadata,
  notificationMetadataSchema,
  ToastPosition,
  toastPositionSchema,
  ToastVariant,
  toastVariantSchema,
} from '../../../../shared/models/notification.schema';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import { fireToast } from '../../../../shared/utils/fire-toast';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// derived from the schema so a new variant only needs adding there
const TOAST_VARIANTS: { value: ToastVariant; label: string }[] =
  toastVariantSchema.options.map(value => ({
    value,
    label: capitalize(value),
  }));

function positionLabel(value: ToastPosition): string {
  if (value === 'default') return "Toaster's default";
  return value.split('-').map(capitalize).join(' ');
}

// derived from the schema so a new position only needs adding there
const TOAST_POSITIONS: { value: ToastPosition; label: string }[] =
  toastPositionSchema.options.map(value => ({
    value,
    label: positionLabel(value),
  }));

const EMPTY_NOTIFICATION: NotificationMetadata = {
  name: '',
  title: '',
  description: '',
  variant: 'info',
  duration: 4000,
  closeButton: false,
  dismissible: true,
  position: 'default',
  invert: false,
  important: false,
};

@Component({
  imports: [
    FormField,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    HlmTextareaImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucideBellRing })],
  selector: 'app-notification-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Notification Settings
        </h2>
        @if (_notificationsService.activeNotification(); as notification) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ notification.name }}
          </span>
        }
      </div>

      @if (_notificationsService.activeNotification(); as notification) {
        <form
          class="flex min-h-0 flex-1 flex-col"
          novalidate
          (submit)="save($event)">
          <div class="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
            <div hlmField>
              <label hlmFieldLabel for="notification-name">Name</label>
              <input
                hlmInput
                id="notification-name"
                data-cy="setting-name"
                autocomplete="off"
                [formField]="notificationForm.name" />
              @if (notificationForm.name().touched()) {
                @for (error of notificationForm.name().errors(); track error) {
                  <hlm-field-error class="text-xs">
                    {{ error.message }}
                  </hlm-field-error>
                }
              }
            </div>

            <div hlmField>
              <label hlmFieldLabel for="notification-title">Title</label>
              <input
                hlmInput
                id="notification-title"
                data-cy="setting-title"
                autocomplete="off"
                [formField]="notificationForm.title" />
              @if (notificationForm.title().touched()) {
                @for (error of notificationForm.title().errors(); track error) {
                  <hlm-field-error class="text-xs">
                    {{ error.message }}
                  </hlm-field-error>
                }
              }
            </div>

            <div hlmField>
              <label hlmFieldLabel for="notification-description">
                Description
                <span class="text-muted-foreground text-xs font-normal">
                  (optional)
                </span>
              </label>
              <textarea
                hlmTextarea
                id="notification-description"
                data-cy="setting-description"
                [formField]="notificationForm.description"></textarea>
            </div>

            <div hlmField>
              <label hlmFieldLabel for="notification-variant">Variant</label>
              <hlm-select
                [formField]="notificationForm.variant"
                [itemToString]="variantLabel">
                <hlm-select-trigger
                  buttonId="notification-variant"
                  data-cy="setting-variant"
                  class="w-full">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (option of variants; track option.value) {
                    <hlm-select-item
                      [value]="option.value"
                      [attr.data-cy]="'setting-variant-option-' + option.value">
                      {{ option.label }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
            </div>

            <div hlmField>
              <label hlmFieldLabel for="notification-duration">
                Duration (ms)
              </label>
              <input
                hlmInput
                type="number"
                id="notification-duration"
                data-cy="setting-duration"
                autocomplete="off"
                [formField]="notificationForm.duration" />
              @if (notificationForm.duration().touched()) {
                @for (
                  error of notificationForm.duration().errors();
                  track error
                ) {
                  <hlm-field-error class="text-xs">
                    {{ error.message }}
                  </hlm-field-error>
                }
              }
            </div>

            <div hlmField>
              <label hlmFieldLabel for="notification-position">
                Position
                <span class="text-muted-foreground text-xs font-normal">
                  (overrides the toaster default)
                </span>
              </label>
              <hlm-select
                [formField]="notificationForm.position"
                [itemToString]="positionLabel">
                <hlm-select-trigger
                  buttonId="notification-position"
                  data-cy="setting-position"
                  class="w-full">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (option of positions; track option.value) {
                    <hlm-select-item
                      [value]="option.value"
                      [attr.data-cy]="
                        'setting-position-option-' + option.value
                      ">
                      {{ option.label }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
            </div>

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="notification-close-button"
                [formField]="notificationForm.closeButton" />
              <label hlmLabel for="notification-close-button">
                Show close button
              </label>
            </div>

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="notification-dismissible"
                [formField]="notificationForm.dismissible" />
              <label hlmLabel for="notification-dismissible">
                Dismissible
                <span class="text-muted-foreground text-xs font-normal">
                  (swipe or click to dismiss)
                </span>
              </label>
            </div>

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="notification-invert"
                [formField]="notificationForm.invert" />
              <label hlmLabel for="notification-invert">
                Invert theme
                <span class="text-muted-foreground text-xs font-normal">
                  (dark toast on light mode, light toast on dark mode)
                </span>
              </label>
            </div>

            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="notification-important"
                [formField]="notificationForm.important" />
              <label hlmLabel for="notification-important">
                Important
                <span class="text-muted-foreground text-xs font-normal">
                  (announced more assertively to screen readers)
                </span>
              </label>
            </div>
          </div>

          <div
            class="border-border flex shrink-0 flex-wrap justify-between gap-2 border-t p-3">
            <button
              hlmBtn
              type="button"
              variant="outline"
              data-cy="fire-notification"
              (click)="fire(notification.id)">
              <ng-icon hlm name="lucideBellRing" aria-hidden="true" />
              Fire
            </button>
            <div class="flex gap-2">
              <button
                hlmBtn
                type="button"
                variant="outline"
                [disabled]="!isChanged()"
                (click)="reset()">
                Reset
              </button>
              <button hlmBtn type="submit" [disabled]="!isChanged()">
                Save
              </button>
            </div>
          </div>
        </form>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select a notification to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class NotificationDetail {
  protected readonly _notificationsService = inject(NotificationsService);

  protected readonly variants = TOAST_VARIANTS;
  protected readonly positions = TOAST_POSITIONS;

  // last saved values for the selected notification
  private readonly _saved = computed<NotificationMetadata>(() => {
    const notification = this._notificationsService.activeNotification();
    if (!notification) return EMPTY_NOTIFICATION;
    const {
      name,
      title,
      description,
      variant,
      duration,
      closeButton,
      dismissible,
      position,
      invert,
      important,
    } = notification;
    return {
      name,
      title,
      description,
      variant,
      duration,
      closeButton,
      dismissible,
      position,
      invert,
      important,
    };
  });

  // reset the form only when the selected notification changes, not on every save
  protected readonly model = linkedSignal<
    string | undefined,
    NotificationMetadata
  >({
    source: () => this._notificationsService.activeNotification()?.id,
    computation: () => untracked(() => this._saved()),
  });

  protected readonly isChanged = computed(() => {
    const value = this.model();
    const saved = this._saved();
    return (Object.keys(saved) as (keyof NotificationMetadata)[]).some(
      key => value[key] !== saved[key],
    );
  });

  protected readonly notificationForm = form(this.model, path => {
    validateStandardSchema(path, notificationMetadataSchema);
  });

  protected readonly variantLabel = (value: ToastVariant) => capitalize(value);
  protected readonly positionLabel = (value: ToastPosition) =>
    positionLabel(value);

  protected async save(event: Event): Promise<void> {
    event.preventDefault();

    const notification = this._notificationsService.activeNotification();
    if (!notification) return;

    // submit() marks every field touched and only runs the action when valid
    await submit(this.notificationForm, async () => {
      // parse to apply the schema's trimming before saving
      const data = notificationMetadataSchema.parse(this.model());
      this._notificationsService.updateNotification(notification.id, data);
      this.notificationForm().reset(data);
      toast.success('Notification settings saved');
      return undefined;
    });
  }

  protected reset(): void {
    this.notificationForm().reset(this._saved());
  }

  /** Previews the form's current, possibly-unsaved values as a live toast. */
  protected fire(id: string): void {
    fireToast({ id, ...this.model() });
  }
}
