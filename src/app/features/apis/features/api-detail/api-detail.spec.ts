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
  });
});
