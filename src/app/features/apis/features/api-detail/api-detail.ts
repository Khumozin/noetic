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
import { lucidePlus, lucideTrash2 } from '@ng-icons/lucide';
import { toast } from '@spartan-ng/brain/sonner';
import {
  ApiEndpointMetadata,
  apiEndpointMetadataSchema,
  AuthScheme,
  authSchemeSchema,
  HttpMethod,
  httpMethodSchema,
} from '../../../../shared/models/api.schema';
import { ApisService } from '../../../../shared/services/apis-service';

const METHODS: HttpMethod[] = [...httpMethodSchema.options];

const AUTH_SCHEME_LABELS: Record<AuthScheme, string> = {
  none: 'None',
  bearer: 'Bearer token',
  'api-key': 'API key',
  basic: 'Basic (user:password)',
};

// derived from the schema, so a new scheme can't be left out of the menu
const AUTH_SCHEMES: { value: AuthScheme; label: string }[] =
  authSchemeSchema.options.map(value => ({
    value,
    label: AUTH_SCHEME_LABELS[value],
  }));

const AUTH_VALUE_LABELS: Record<AuthScheme, string> = {
  none: '',
  bearer: 'Token',
  'api-key': 'Key',
  basic: 'user:password',
};

const METHODS_WITH_BODY: HttpMethod[] = ['POST', 'PUT', 'PATCH'];

const EMPTY_API: ApiEndpointMetadata = {
  name: '',
  method: 'GET',
  url: '',
  description: '',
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
  providers: [provideIcons({ lucidePlus, lucideTrash2 })],
  selector: 'app-api-detail',
  styles: ``,
  template: `
    <div class="flex h-full w-full flex-col">
      <div
        class="border-border flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <h2
          class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Endpoint Settings
        </h2>
        @if (_apisService.activeApi(); as api) {
          <span class="text-muted-foreground min-w-0 truncate text-xs">
            {{ api.name }}
          </span>
        }
      </div>

      @if (_apisService.activeApi(); as api) {
        <div class="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
          <form novalidate (submit)="save($event, api.id)">
            <div class="flex flex-col gap-4">
              <div hlmField>
                <label hlmFieldLabel for="api-name">Name</label>
                <input
                  hlmInput
                  id="api-name"
                  data-cy="setting-name"
                  autocomplete="off"
                  [formField]="apiForm.name" />
                @if (apiForm.name().touched()) {
                  @for (error of apiForm.name().errors(); track error) {
                    <hlm-field-error class="text-xs">
                      {{ error.message }}
                    </hlm-field-error>
                  }
                }
              </div>

              <div class="flex gap-2">
                <div hlmField class="w-28 shrink-0">
                  <label hlmFieldLabel for="api-method">Method</label>
                  <hlm-select
                    [formField]="apiForm.method"
                    [itemToString]="methodLabel">
                    <hlm-select-trigger buttonId="api-method" class="w-full">
                      <hlm-select-value />
                    </hlm-select-trigger>
                    <hlm-select-content *hlmSelectPortal>
                      @for (method of methods; track method) {
                        <hlm-select-item [value]="method">
                          {{ method }}
                        </hlm-select-item>
                      }
                    </hlm-select-content>
                  </hlm-select>
                </div>

                <div hlmField class="min-w-0 flex-1">
                  <label hlmFieldLabel for="api-url">URL</label>
                  <input
                    hlmInput
                    id="api-url"
                    data-cy="setting-url"
                    autocomplete="off"
                    [formField]="apiForm.url" />
                </div>
              </div>

              <div hlmField>
                <label hlmFieldLabel for="api-description">
                  Description
                  <span class="text-muted-foreground text-xs font-normal">
                    (optional)
                  </span>
                </label>
                <textarea
                  hlmTextarea
                  id="api-description"
                  data-cy="setting-description"
                  [formField]="apiForm.description"></textarea>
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

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Query parameters
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-query-param"
              (click)="_apisService.addQueryParam(api.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add parameter
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (param of api.queryParams; track param.id) {
              <div
                class="bg-card flex items-center gap-2 rounded-md border p-2">
                <input
                  hlmInput
                  placeholder="Parameter"
                  aria-label="Parameter name"
                  class="min-w-0 flex-1 text-xs"
                  [attr.data-cy]="'query-param-key-' + param.id"
                  [value]="param.key"
                  (input)="
                    _apisService.updateQueryParam(api.id, param.id, {
                      key: $any($event.target).value,
                    })
                  " />
                <input
                  hlmInput
                  placeholder="Value"
                  aria-label="Parameter value"
                  class="min-w-0 flex-1 text-xs"
                  [attr.data-cy]="'query-param-value-' + param.id"
                  [value]="param.value"
                  (input)="
                    _apisService.updateQueryParam(api.id, param.id, {
                      value: $any($event.target).value,
                    })
                  " />
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  [attr.data-cy]="'remove-query-param-' + param.id"
                  [attr.aria-label]="'Remove parameter ' + param.key"
                  (click)="_apisService.removeQueryParam(api.id, param.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }
            @if (api.queryParams.length > 0) {
              <p class="text-muted-foreground text-xs">
                Use {{ '\${name}' }} for a workflow variable. A parameter whose
                value is empty is left out.
              </p>
            }
          </div>

          <div
            class="border-border mt-5 flex items-center justify-between border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Headers
            </span>
            <button
              hlmBtn
              type="button"
              size="sm"
              variant="outline"
              data-cy="add-header"
              (click)="_apisService.addHeader(api.id)">
              <ng-icon hlm name="lucidePlus" aria-hidden="true" />
              Add header
            </button>
          </div>

          <div class="mt-3 flex flex-col gap-2">
            @for (header of api.headers; track header.id) {
              <div
                class="bg-card flex items-center gap-2 rounded-md border p-2">
                <input
                  hlmInput
                  placeholder="Key"
                  class="min-w-0 flex-1 text-xs"
                  [value]="header.key"
                  (input)="
                    _apisService.updateHeader(api.id, header.id, {
                      key: $any($event.target).value,
                    })
                  " />
                <input
                  hlmInput
                  placeholder="Value"
                  class="min-w-0 flex-1 text-xs"
                  [value]="header.value"
                  (input)="
                    _apisService.updateHeader(api.id, header.id, {
                      value: $any($event.target).value,
                    })
                  " />
                <button
                  hlmBtn
                  variant="ghost"
                  size="icon"
                  class="text-muted-foreground hover:text-destructive size-7 shrink-0"
                  data-cy="remove-header"
                  [attr.aria-label]="'Remove header ' + header.key"
                  (click)="_apisService.removeHeader(api.id, header.id)">
                  <ng-icon hlm name="lucideTrash2" aria-hidden="true" />
                </button>
              </div>
            }
          </div>

          <div class="border-border mt-5 flex flex-col gap-3 border-t pt-3">
            <span
              class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              Authentication
            </span>

            <div hlmField>
              <label hlmFieldLabel for="api-auth-scheme">Scheme</label>
              <hlm-select
                [value]="api.authScheme"
                [itemToString]="authSchemeLabel"
                (valueChange)="
                  _apisService.updateApi(api.id, { authScheme: $any($event) })
                ">
                <hlm-select-trigger
                  buttonId="api-auth-scheme"
                  data-cy="setting-authScheme"
                  class="w-full">
                  <hlm-select-value />
                </hlm-select-trigger>
                <hlm-select-content *hlmSelectPortal>
                  @for (option of authSchemes; track option.value) {
                    <hlm-select-item [value]="option.value">
                      {{ option.label }}
                    </hlm-select-item>
                  }
                </hlm-select-content>
              </hlm-select>
            </div>

            @if (api.authScheme === 'api-key') {
              <div hlmField>
                <label hlmFieldLabel for="api-key-header">Header name</label>
                <input
                  hlmInput
                  id="api-key-header"
                  data-cy="setting-apiKeyHeader"
                  autocomplete="off"
                  placeholder="X-API-Key"
                  [value]="api.apiKeyHeader"
                  (input)="
                    _apisService.updateApi(api.id, {
                      apiKeyHeader: $any($event.target).value,
                    })
                  " />
              </div>
            }

            @if (api.authScheme !== 'none') {
              <div hlmField>
                <label hlmFieldLabel for="api-auth-value">
                  {{ authValueLabel(api.authScheme) }}
                </label>
                <input
                  hlmInput
                  type="password"
                  id="api-auth-value"
                  data-cy="setting-authValue"
                  autocomplete="off"
                  spellcheck="false"
                  [value]="api.authValue"
                  (input)="
                    _apisService.updateApi(api.id, {
                      authValue: $any($event.target).value,
                    })
                  " />
                <p class="text-muted-foreground text-xs">
                  Saved in this browser only, and left blank when you export the
                  app.
                </p>
              </div>
            }
          </div>

          @if (hasBody(api.method)) {
            <div class="border-border mt-5 flex flex-col gap-2 border-t pt-3">
              <label hlmFieldLabel for="api-request-body">
                Request body (JSON)
                <span class="text-muted-foreground text-xs font-normal">
                  — use {{ '\${name}' }} for a workflow variable
                </span>
              </label>
              <textarea
                hlmTextarea
                id="api-request-body"
                data-cy="setting-requestBodyTemplate"
                rows="5"
                spellcheck="false"
                class="font-mono text-xs"
                [value]="api.requestBodyTemplate"
                (input)="
                  _apisService.updateApi(api.id, {
                    requestBodyTemplate: $any($event.target).value,
                  })
                "></textarea>
              @if (requestBodyError(); as error) {
                <hlm-field-error class="text-xs" data-cy="request-body-error">
                  {{ error }}
                </hlm-field-error>
              }
            </div>
          }

          <div class="border-border mt-5 flex flex-col gap-2 border-t pt-3">
            <div class="flex items-center gap-3">
              <hlm-checkbox
                inputId="api-use-mock"
                data-cy="setting-useMock"
                [checked]="api.useMock"
                (checkedChange)="
                  _apisService.updateApi(api.id, { useMock: $event })
                " />
              <label hlmLabel for="api-use-mock">
                Use the mock response (don't call the network)
              </label>
            </div>

            @if (api.useMock) {
              <label hlmFieldLabel for="api-mock-response">
                Mock response (JSON)
                <span class="text-muted-foreground text-xs font-normal">
                  — what the endpoint "returns" while mocking is on
                </span>
              </label>
              <textarea
                hlmTextarea
                id="api-mock-response"
                data-cy="setting-mockResponseJson"
                rows="6"
                class="font-mono text-xs"
                [value]="api.mockResponseJson"
                (input)="
                  _apisService.updateApi(api.id, {
                    mockResponseJson: $any($event.target).value,
                  })
                "></textarea>
              @if (mockResponseError(); as error) {
                <hlm-field-error class="text-xs" data-cy="mock-response-error">
                  {{ error }}
                </hlm-field-error>
              }
            } @else {
              <p class="text-muted-foreground text-xs" data-cy="real-call-note">
                Calls are sent for real, from this browser, to the URL above.
                Sending your credentials there is your call: only use endpoints
                you trust.
              </p>
            }
          </div>
        </div>
      } @else {
        <div
          class="text-muted-foreground flex flex-1 items-center justify-center p-3 text-center text-xs">
          Select an endpoint to edit its settings.
        </div>
      }
    </div>
  `,
})
export default class ApiDetail {
  protected readonly _apisService = inject(ApisService);

  protected readonly methods = METHODS;
  protected readonly authSchemes = AUTH_SCHEMES;

  // last saved name/method/url/description for the selected endpoint
  private readonly _saved = computed<ApiEndpointMetadata>(() => {
    const api = this._apisService.activeApi();
    if (!api) return EMPTY_API;
    const { name, method, url, description } = api;
    return { name, method, url, description };
  });

  // reset the form only when the selected endpoint changes, not on every save
  protected readonly model = linkedSignal<
    string | undefined,
    ApiEndpointMetadata
  >({
    source: () => this._apisService.activeApi()?.id,
    computation: () => untracked(() => this._saved()),
  });

  protected readonly isChanged = computed(() => {
    const value = this.model();
    const saved = this._saved();
    return (Object.keys(saved) as (keyof ApiEndpointMetadata)[]).some(
      key => value[key] !== saved[key],
    );
  });

  protected readonly apiForm = form(this.model, path => {
    validateStandardSchema(path, apiEndpointMetadataSchema);
  });

  protected readonly methodLabel = (value: HttpMethod) => value;
  protected readonly authSchemeLabel = (value: AuthScheme) =>
    AUTH_SCHEME_LABELS[value];
  protected readonly authValueLabel = (scheme: AuthScheme) =>
    AUTH_VALUE_LABELS[scheme];
  protected readonly hasBody = (method: HttpMethod) =>
    METHODS_WITH_BODY.includes(method);

  protected readonly requestBodyError = computed(() => {
    const raw = this._apisService.activeApi()?.requestBodyTemplate.trim();
    if (!raw) return null;
    try {
      JSON.parse(raw);
      return null;
    } catch {
      return 'Not valid JSON.';
    }
  });

  protected readonly mockResponseError = computed(() => {
    const raw = this._apisService.activeApi()?.mockResponseJson.trim();
    if (!raw) return null;
    try {
      JSON.parse(raw);
      return null;
    } catch {
      return 'Not valid JSON.';
    }
  });

  protected async save(event: Event, apiId: string): Promise<void> {
    event.preventDefault();

    await submit(this.apiForm, async () => {
      const data = apiEndpointMetadataSchema.parse(this.model());
      this._apisService.updateApi(apiId, data);
      this.apiForm().reset(data);
      toast.success('Endpoint saved');
      return undefined;
    });
  }

  protected reset(): void {
    this.apiForm().reset(this._saved());
  }
}
