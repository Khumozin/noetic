import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import ApiDetail from './api-detail';

describe('ApiDetail', () => {
  let component: ApiDetail;
  let fixture: ComponentFixture<ApiDetail>;
  let service: ApisService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );

    await TestBed.configureTestingModule({
      imports: [ApiDetail],
    }).compileComponents();

    service = TestBed.inject(ApisService);
    fixture = TestBed.createComponent(ApiDetail);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const textarea = (id: string) =>
    el.querySelector<HTMLTextAreaElement>(`#${id}`)!;
  const formButton = (label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('form button')).find(
      b => b.textContent?.trim() === label,
    )!;
  const dataCy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`)!;

  async function type(
    target: HTMLInputElement | HTMLTextAreaElement,
    value: string,
  ) {
    target.value = value;
    target.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  async function choose(trigger: HTMLElement, label: string) {
    await click(trigger);
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no endpoint is selected', () => {
    expect(el.textContent).toContain(
      'Select an endpoint to edit its settings.',
    );
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected endpoint', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addApi({ name: 'List users' });
      service.selectApi(id);
      await fixture.whenStable();
    });

    it('should show the form with the endpoint values', () => {
      expect(input('api-name').value).toBe('List users');
      expect(input('api-method').textContent).toContain('GET');
    });

    it('should save a valid edit', async () => {
      const success = vi.spyOn(toast, 'success');

      await type(input('api-name'), 'Renamed');
      await click(formButton('Save'));

      expect(service.apis()[0].name).toBe('Renamed');
      expect(success).toHaveBeenCalledOnce();
    });

    it('should reject an empty name', async () => {
      await type(input('api-name'), '');
      await click(formButton('Save'));

      expect(el.textContent).toContain('Enter an endpoint name.');
      expect(service.apis()[0].name).toBe('List users');
    });

    it('should change method and url immediately via Save', async () => {
      await choose(input('api-method'), 'POST');
      await type(input('api-url'), '/api/users');
      await click(formButton('Save'));

      expect(service.apis()[0]).toEqual(
        expect.objectContaining({ method: 'POST', url: '/api/users' }),
      );
    });

    it('should add, edit, and remove headers immediately, no Save needed', async () => {
      await click(dataCy('add-header'));
      expect(service.apis()[0].headers).toHaveLength(1);

      const headerId = service.apis()[0].headers[0].id;
      const [keyInput, valueInput] = Array.from(
        el.querySelectorAll<HTMLInputElement>(
          'input[placeholder="Key"], input[placeholder="Value"]',
        ),
      );
      await type(keyInput, 'Authorization');
      await type(valueInput, 'Bearer x');

      expect(service.apis()[0].headers[0]).toEqual(
        expect.objectContaining({
          id: headerId,
          key: 'Authorization',
          value: 'Bearer x',
        }),
      );

      await click(dataCy('remove-header'));
      expect(service.apis()[0].headers).toEqual([]);
    });

    it('should save the mock response JSON immediately, no Save needed', async () => {
      await type(textarea('api-mock-response'), '{"ok":true}');

      expect(service.apis()[0].mockResponseJson).toBe('{"ok":true}');
      expect(el.querySelector('[data-cy=mock-response-error]')).toBeNull();
    });

    it('should show an error for invalid mock response JSON', async () => {
      await type(textarea('api-mock-response'), '{not json');

      expect(el.textContent).toContain('Not valid JSON.');
    });

    it('should switch to a different endpoint when selection changes', async () => {
      const other = service.addApi({ name: 'Other' });
      await type(input('api-name'), 'Unsaved edit');

      service.selectApi(other);
      await fixture.whenStable();

      expect(input('api-name').value).toBe('Other');
      expect(service.apis()[0].name).toBe('List users');
    });

    describe('authentication', () => {
      it('should default to no auth with no secret fields', () => {
        expect(input('api-auth-scheme').textContent).toContain('None');
        expect(input('api-auth-value')).toBeNull();
        expect(input('api-key-header')).toBeNull();
      });

      it('should save the chosen scheme', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');

        expect(service.apis()[0].authScheme).toBe('bearer');
      });

      it('should show a masked secret field once a scheme is chosen', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');

        expect(input('api-auth-value').type).toBe('password');
      });

      it('should save the secret as it is typed', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');
        await type(input('api-auth-value'), 'tok-123');

        expect(service.apis()[0].authValue).toBe('tok-123');
      });

      it('should only ask for a header name with an API key', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');
        expect(input('api-key-header')).toBeNull();

        await choose(input('api-auth-scheme'), 'API key');
        expect(input('api-key-header').value).toBe('X-API-Key');
      });

      it('should save a custom API key header name', async () => {
        await choose(input('api-auth-scheme'), 'API key');
        await type(input('api-key-header'), 'X-Token');

        expect(service.apis()[0].apiKeyHeader).toBe('X-Token');
      });

      it('should say the secret is blanked on export', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');

        expect(el.textContent).toContain('left blank when you export');
      });

      it('should hide the secret fields again when switched back to none', async () => {
        await choose(input('api-auth-scheme'), 'Bearer token');
        await choose(input('api-auth-scheme'), 'None');

        expect(input('api-auth-value')).toBeNull();
      });
    });

    describe('request body', () => {
      it('should not offer a body for GET', () => {
        expect(textarea('api-request-body')).toBeNull();
      });

      it.each(['POST', 'PUT', 'PATCH'])(
        'should offer a body for %s',
        async method => {
          service.updateApi(id, { method: method as 'POST' });
          await fixture.whenStable();

          expect(textarea('api-request-body')).not.toBeNull();
        },
      );

      it('should not offer a body for DELETE', async () => {
        service.updateApi(id, { method: 'DELETE' });
        await fixture.whenStable();

        expect(textarea('api-request-body')).toBeNull();
      });

      describe('on a POST endpoint', () => {
        beforeEach(async () => {
          service.updateApi(id, { method: 'POST' });
          await fixture.whenStable();
        });

        it('should save the template as it is typed', async () => {
          await type(textarea('api-request-body'), '{"id":"${uid}"}');

          expect(service.apis()[0].requestBodyTemplate).toBe('{"id":"${uid}"}');
          expect(dataCy('request-body-error')).toBeNull();
        });

        it('should flag a template that is not JSON', async () => {
          await type(textarea('api-request-body'), '{nope');

          expect(dataCy('request-body-error').textContent).toContain(
            'Not valid JSON.',
          );
        });

        it('should not flag an empty template', async () => {
          await type(textarea('api-request-body'), '');

          expect(dataCy('request-body-error')).toBeNull();
        });
      });
    });

    describe('mock switch', () => {
      const checkbox = () => el.querySelector<HTMLElement>('#api-use-mock')!;

      it('should default to mocking with the mock response editable', () => {
        expect(textarea('api-mock-response')).not.toBeNull();
        expect(dataCy('real-call-note')).toBeNull();
      });

      it('should switch to real calls and say so', async () => {
        await click(checkbox());

        expect(service.apis()[0].useMock).toBe(false);
        expect(dataCy('real-call-note').textContent).toContain('sent for real');
      });

      it('should hide the mock response while real calls are on', async () => {
        await click(checkbox());

        expect(textarea('api-mock-response')).toBeNull();
      });

      it('should switch back to mocking', async () => {
        await click(checkbox());
        await click(checkbox());

        expect(service.apis()[0].useMock).toBe(true);
        expect(textarea('api-mock-response')).not.toBeNull();
      });
    });
    describe('query parameters', () => {
      const keyInput = () =>
        el.querySelector<HTMLInputElement>('[data-cy^=query-param-key-]')!;
      const valueInput = () =>
        el.querySelector<HTMLInputElement>('[data-cy^=query-param-value-]')!;

      it('should start with none and no hint', () => {
        expect(keyInput()).toBeNull();
        expect(el.textContent).not.toContain('left out');
      });

      it('should add, edit and remove a parameter immediately', async () => {
        await click(dataCy('add-query-param'));
        expect(service.apis()[0].queryParams).toHaveLength(1);

        await type(keyInput(), 'status');
        await type(valueInput(), '${status}');
        expect(service.apis()[0].queryParams[0]).toMatchObject({
          key: 'status',
          value: '${status}',
        });

        const paramId = service.apis()[0].queryParams[0].id;
        await click(dataCy(`remove-query-param-${paramId}`));
        expect(service.apis()[0].queryParams).toEqual([]);
      });

      it('should explain variables and empty values once there is a parameter', async () => {
        await click(dataCy('add-query-param'));

        expect(el.textContent).toContain('left out');
      });

      it('should label the inputs for assistive technology', async () => {
        await click(dataCy('add-query-param'));

        expect(
          el.querySelector('[aria-label="Parameter name"]'),
        ).not.toBeNull();
        expect(
          el.querySelector('[aria-label="Parameter value"]'),
        ).not.toBeNull();
      });

      it('should not mix up with headers', async () => {
        await click(dataCy('add-query-param'));

        expect(service.apis()[0].headers).toEqual([]);
      });
    });
  });
});
