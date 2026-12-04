import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormField } from '../models/field';
import { API_FETCH } from '../services/api-runtime-service';
import { ApisService } from '../services/apis-service';
import { FormStateService } from '../services/form-state-service';
import { RadioGroupField } from './radio-group-field/radio-group-field';
import { SelectField } from './select-field/select-field';

describe('select and radio options from an API', () => {
  let fetchStub: ReturnType<typeof vi.fn>;
  let endpointId: string;

  const field = (over: Partial<FormField> = {}): FormField => ({
    id: 'f',
    type: 'select',
    label: 'Account',
    required: false,
    optionsEndpointId: endpointId,
    optionLabelPath: 'ownerName',
    optionValuePath: 'accountId',
    ...over,
  });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    fetchStub = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { accountId: 'a1', ownerName: 'Ada' },
            { accountId: 'a2', ownerName: 'Bob' },
          ]),
          {
            status: 200,
            statusText: 'OK',
          },
        ),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    endpointId = TestBed.inject(ApisService).addApi({
      name: 'Accounts',
      url: 'https://x.test/a',
      useMock: false,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render<T>(component: Type<T>, f: FormField) {
    const fixture = TestBed.createComponent(component);
    fixture.componentRef.setInput('field', f);
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  describe('select', () => {
    it('should load the options and offer them by label', async () => {
      const { fixture, el } = await render(SelectField, field());

      el.querySelector<HTMLElement>('#f')!.click();
      await fixture.whenStable();

      expect(
        Array.from(document.querySelectorAll('hlm-select-item')).map(i =>
          i.textContent?.trim(),
        ),
      ).toEqual(['Ada', 'Bob']);
    });

    it('should store the value of the chosen option', async () => {
      const { fixture, el } = await render(
        SelectField,
        field({ fieldName: 'accountId' }),
      );

      el.querySelector<HTMLElement>('#f')!.click();
      await fixture.whenStable();
      Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
        .find(i => i.textContent?.trim() === 'Bob')!
        .click();
      await fixture.whenStable();

      expect(TestBed.inject(FormStateService).values()['accountId']).toBe('a2');
    });

    it('should say the options are loading', async () => {
      fetchStub.mockImplementation(() => new Promise(() => undefined));
      const { el } = await render(SelectField, field());

      expect(el.querySelector('[role=status]')!.textContent).toContain(
        'Loading options',
      );
    });

    it('should say why the options could not be loaded', async () => {
      fetchStub.mockImplementation(
        async () =>
          new Response('{"message":"Accounts are down"}', { status: 503 }),
      );
      const { el } = await render(SelectField, field());

      expect(el.querySelector('[role=alert]')!.textContent).toContain(
        'Accounts are down',
      );
    });

    it('should use its own list when it has no endpoint', async () => {
      const { fixture, el } = await render(
        SelectField,
        field({
          optionsEndpointId: undefined,
          options: [{ label: 'One', value: 'one' }],
        }),
      );

      el.querySelector<HTMLElement>('#f')!.click();
      await fixture.whenStable();

      expect(
        Array.from(document.querySelectorAll('hlm-select-item')).map(i =>
          i.textContent?.trim(),
        ),
      ).toEqual(['One']);
      expect(fetchStub).not.toHaveBeenCalled();
    });

    it('should show no status line for a plain select', async () => {
      const { el } = await render(
        SelectField,
        field({ optionsEndpointId: undefined }),
      );

      expect(el.querySelector('[role=status]')).toBeNull();
      expect(el.querySelector('[role=alert]')).toBeNull();
    });
  });

  describe('radio group', () => {
    it('should list the loaded options as radios', async () => {
      const { el } = await render(RadioGroupField, field({ type: 'radio' }));

      expect(el.querySelectorAll('input[type=radio]')).toHaveLength(2);
      expect(el.textContent).toContain('Ada');
      expect(el.textContent).toContain('Bob');
    });

    it('should store the value of the chosen option', async () => {
      const { fixture, el } = await render(
        RadioGroupField,
        field({ type: 'radio', fieldName: 'accountId' }),
      );

      el.querySelectorAll<HTMLInputElement>('input[type=radio]')[1].click();
      await fixture.whenStable();

      expect(TestBed.inject(FormStateService).values()['accountId']).toBe('a2');
    });
  });
});
