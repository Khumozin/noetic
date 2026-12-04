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
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import { RUNTIME_ICONS } from '../../../../runtime/run-nav';
import { ROUTE_ICONS } from '../../../../shared/models/route-icons';
import {
  RouteGuardType,
  routeGuardTypeSchema,
  RouteMetadata,
  routeMetadataSchema,
} from '../../../../shared/models/route.schema';
import { PagesService } from '../../../../shared/services/pages-service';
import { RoutesService } from '../../../../shared/services/routes-service';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const GUARD_TYPES: { value: RouteGuardType; label: string }[] =
  routeGuardTypeSchema.options.map(value => ({
    value,
    label: capitalize(value.replace('-', ' ')),
  }));

const EMPTY_ROUTE: RouteMetadata = { name: '', path: '', lazyLoad: false };

@Component({
  imports: [
    FormField,
    HlmButtonImports,
    HlmCheckboxImports,
    HlmFieldImports,
    HlmInputImports,
    HlmLabelImports,
    HlmSelectImports,
    NgIcon,
  ],
  providers: [provideIcons({ lucidePlus, lucideTrash2, ...RUNTIME_ICONS })],
  selector: 'app-route-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Route Settings
        </h2>
        @if (_routesService.activeRoute(); as route) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ route.name }}
          </span>
        }
      </div>

      @if (_routesService.activeRoute(); as route) {
        <div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <form novalidate (submit)="save($event, route.id)">
            <div class="flex flex-col gap-4">
              <div hlmField>
                <label hlmFieldLabel for="route-name">Name</label>
                <input
                  hlmInput
                  id="route-name"
                  data-cy="setting-name"
                  autocomplete="off"
                  [formField]="routeForm.name" />
                @if (routeForm.name().touched()) {
                  @for (error of routeForm.name().errors(); track error) {
                    <hlm-field-error class="text-xs">
                      {{ error.message }}
                    </hlm-field-error>
                  }
                }
              </div>

              <div hlmField>
                <label hlmFieldLabel for="route-path">Path</label>
                <input
                  hlmInput
                  id="route-path"
                  data-cy="setting-path"
                  autocomplete="off"
                  [formField]="routeForm.path" />
              </div>

              <div class="flex items-center gap-3">
                <hlm-checkbox
                  inputId="route-lazy-load"
                  [formField]="routeForm.lazyLoad" />
                <label hlmLabel for="route-lazy-load">Lazy loaded</label>
              </div>
            </div>

            <div class="mt-3 flex justify-end gap-2">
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
          </form>

          <div class="mt-5 flex flex-col gap-2 border-t pt-3">
            <label hlmFieldLabel for="route-page">Page</label>
            <hlm-select
              [value]="route.pageId ?? ''"
              [itemToString]="pageLabel"
              (valueChange)="
                _routesService.updateRoute(route.id, {
                  pageId: $event || null,
                })
              ">
              <hlm-select-trigger
                buttonId="route-page"
                data-cy="setting-pageId"
                class="w-full">
                <hlm-select-value />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (page of _pagesService.pages(); track page.id) {
                  <hlm-select-item [value]="page.id">
                    {{ page.name }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>

          <div class="mt-5 flex flex-col gap-2 border-t pt-3">
            <label hlmFieldLabel for="route-icon">
              Icon
              <span class="text-muted-foreground text-xs font-normal">
                (in the running app's sidebar)
              </span>
            </label>
            <hlm-select
              [value]="route.icon"
              [itemToString]="iconLabel"
              (valueChange)="
                _routesService.updateRoute(route.id, { icon: $event ?? '' })
              ">
              <hlm-select-trigger
                buttonId="route-icon"
                data-cy="setting-icon"
                class="w-full">
                <hlm-select-value placeholder="None" />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                <hlm-select-item value="">None</hlm-select-item>
                @for (icon of icons; track icon.name) {
                  <hlm-select-item [value]="icon.name">
                    <ng-icon [name]="icon.name" aria-hidden="true" />
                    {{ icon.label }}
                  </hlm-select-item>
                }
              </hlm-select-content>
            </hlm-select>
          </div>

          <div class="mt-5 flex flex-col gap-2 border-t pt-3">
            <label hlmFieldLabel for="route-redirect">
              Redirect to
              <span class="text-muted-foreground text-xs font-normal">
                (optional)
              </span>
            </label>
            <input
              hlmInput
              id="route-redirect"
              data-cy="setting-redirectTo"
              autocomplete="off"
              [value]="route.redirectTo ?? ''"
              (input)="
                _routesService.updateRoute(route.id, {
                  redirectTo: $any($event.target).value || null,
                })
              " />
          </div>

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Guards
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-guard"
              (click)="_routesService.addGuard(route.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add guard
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (guard of route.guards; track guard.id) {
              <div
                class="bg-card flex items-center gap-2 rounded-md border p-2">
                <hlm-select
                  [value]="guard.type"
                  [itemToString]="guardTypeLabel"
                  (valueChange)="
                    _routesService.updateGuard(route.id, guard.id, {
                      type: $any($event),
                    })
                  "
                  class="w-36 shrink-0">
                  <hlm-select-trigger
                    [buttonId]="'guard-type-' + guard.id"
                    class="w-full">
                    <hlm-select-value />
                  </hlm-select-trigger>
                  <hlm-select-content *hlmSelectPortal>
                    @for (option of guardTypes; track option.value) {
                      <hlm-select-item [value]="option.value">
                        {{ option.label }}
                      </hlm-select-item>
                    }
                  </hlm-select-content>
                </hlm-select>
                <input
                  hlmInput
                  placeholder="Redirect to"
                  class="min-w-0 flex-1 text-xs"
                  [value]="guard.redirectTo ?? ''"
                  (input)="
                    _routesService.updateGuard(route.id, guard.id, {
                      redirectTo: $any($event.target).value || null,
                    })
                  " />
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  data-cy="remove-guard"
                  [attr.aria-label]="'Remove guard'"
                  (click)="_routesService.removeGuard(route.id, guard.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }
          </div>
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select a route to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class RouteDetail {
  protected readonly _routesService = inject(RoutesService);
  protected readonly _pagesService = inject(PagesService);

  protected readonly guardTypes = GUARD_TYPES;
  protected readonly icons = ROUTE_ICONS;
  protected readonly iconLabel = (name: string) =>
    ROUTE_ICONS.find(i => i.name === name)?.label ?? 'None';

  // last saved name/path/lazyLoad for the selected route
  private readonly _saved = computed<RouteMetadata>(() => {
    const route = this._routesService.activeRoute();
    if (!route) return EMPTY_ROUTE;
    const { name, path, lazyLoad } = route;
    return { name, path, lazyLoad };
  });

  // reset the form only when the selected route changes, not on every save
  protected readonly model = linkedSignal<string | undefined, RouteMetadata>({
    source: () => this._routesService.activeRoute()?.id,
    computation: () => untracked(() => this._saved()),
  });

  protected readonly isChanged = computed(() => {
    const value = this.model();
    const saved = this._saved();
    return (Object.keys(saved) as (keyof RouteMetadata)[]).some(
      key => value[key] !== saved[key],
    );
  });

  protected readonly routeForm = form(this.model, path => {
    validateStandardSchema(path, routeMetadataSchema);
  });

  protected readonly pageLabel = (id: string) => {
    if (!id) return 'None';
    return this._pagesService.pages().find(p => p.id === id)?.name ?? 'None';
  };
  protected readonly guardTypeLabel = (value: RouteGuardType) =>
    capitalize(value.replace('-', ' '));

  protected async save(event: Event, routeId: string): Promise<void> {
    event.preventDefault();

    await submit(this.routeForm, async () => {
      const data = routeMetadataSchema.parse(this.model());
      this._routesService.updateRoute(routeId, data);
      this.routeForm().reset(data);
      toast.success('Route saved');
      return undefined;
    });
  }

  protected reset(): void {
    this.routeForm().reset(this._saved());
  }
}
