import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormField } from '../../../../../../shared/models/field';
import { API_FETCH } from '../../../../../../shared/services/api-runtime-service';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { EnvironmentsService } from '../../../../../../shared/services/environments-service';
import { FormStateService } from '../../../../../../shared/services/form-state-service';
import { PageContextService } from '../../../../../../shared/services/page-context-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { FieldPreview } from './field-preview';

const heading = (overrides: Partial<FormField> = {}): FormField => ({
  id: 'h',
  type: 'heading',
  label: 'Heading',
  content: 'Balance: ${acct.balance}',
  required: false,
  ...overrides,
});

describe('FieldPreview (live)', () => {
  let fixture: ComponentFixture<FieldPreview>;
  let el: HTMLElement;
  let pageId: string;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [FieldPreview],
      providers: [
        {
          provide: API_FETCH,
          useValue: async () =>
            new Response('{"balance":12.5}', { status: 200, statusText: 'OK' }),
        },
      ],
    }).compileComponents();

    const pages = TestBed.inject(PagesService);
    const apis = TestBed.inject(ApisService);
    pageId = pages.addPage({ name: 'P' });
    const endpoint = apis.addApi({
      name: 'A',
      url: 'https://x.test/',
      useMock: false,
    });
    const source = pages.addDataSource(pageId);
    pages.updateDataSource(pageId, source, {
      name: 'acct',
      endpointId: endpoint,
    });

    fixture = TestBed.createComponent(FieldPreview);
    el = fixture.nativeElement;
  });

  afterEach(() => vi.unstubAllGlobals());

  async function show(field: FormField, id: string | null | undefined) {
    fixture.componentRef.setInput('field', field);
    fixture.componentRef.setInput('pageId', id);
    await fixture.whenStable();
  }

  it('should show the text as written in the editor (no page)', async () => {
    await show(heading(), undefined);

    expect(el.textContent).toContain('Balance: ${acct.balance}');
  });

  it('should fill the text from the page data once loaded', async () => {
    await TestBed.inject(PageContextService).loadPage(pageId);
    await show(heading(), pageId);

    expect(el.textContent).toContain('Balance: 12.5');
  });

  it('should fill a value from the forms', async () => {
    TestBed.inject(FormStateService).set('who', 'Ada');
    await show(heading({ content: 'Hi ${who}' }), pageId);

    expect(el.textContent).toContain('Hi Ada');
  });

  it('should fill a value from the environment', async () => {
    TestBed.inject(EnvironmentsService).addEnvironment('Dev', [
      { key: 'region', value: 'eu' },
    ]);
    await show(heading({ content: 'In ${region}' }), pageId);

    expect(el.textContent).toContain('In eu');
  });

  it('should update when the data changes', async () => {
    await show(heading({ content: 'Hi ${who}' }), pageId);
    TestBed.inject(FormStateService).set('who', 'Bob');
    await fixture.whenStable();

    expect(el.textContent).toContain('Hi Bob');
  });

  it('should fill the label of an input', async () => {
    TestBed.inject(FormStateService).set('currency', 'ZAR');
    await show(
      {
        id: 'f',
        type: 'text',
        label: 'Amount (${currency})',
        fieldName: 'amount',
        required: false,
      },
      pageId,
    );

    expect(el.querySelector('label')?.textContent).toContain('Amount (ZAR)');
  });

  it('should keep a field under the name of its written label, not the filled one', async () => {
    const forms = TestBed.inject(FormStateService);
    forms.set('currency', 'ZAR');
    await show(
      { id: 'f', type: 'text', label: 'Amount ${currency}', required: false },
      pageId,
    );

    const input = el.querySelector('input')!;
    input.value = '5';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(forms.values()['amountCurrency']).toBe('5');
  });

  it('should not touch text without placeholders', async () => {
    await show(heading({ content: 'Plain $ text' }), pageId);

    expect(el.textContent).toContain('Plain $ text');
  });

  describe('form errors', () => {
    const input = (): FormField => ({
      id: 'f',
      type: 'text',
      label: 'Name',
      required: true,
    });

    it('should show the error of its field', async () => {
      TestBed.inject(FormStateService).setErrors({ name: 'Name is required.' });
      await show(input(), pageId);

      const alert = el.querySelector('[role=alert]');
      expect(alert?.textContent).toContain('Name is required.');
      expect(alert?.getAttribute('data-cy')).toBe('field-error-name');
    });

    it('should show nothing for another field’s error', async () => {
      TestBed.inject(FormStateService).setErrors({ other: 'x' });
      await show(input(), pageId);

      expect(el.querySelector('[role=alert]')).toBeNull();
    });

    it('should not show errors in the editor', async () => {
      TestBed.inject(FormStateService).setErrors({ name: 'Name is required.' });
      await show(input(), undefined);

      expect(el.querySelector('[role=alert]')).toBeNull();
    });

    it('should drop the error once the field is edited', async () => {
      const forms = TestBed.inject(FormStateService);
      forms.setErrors({ name: 'Name is required.' });
      await show(input(), pageId);

      const box = el.querySelector('input')!;
      box.value = 'Ada';
      box.dispatchEvent(new Event('input'));
      await fixture.whenStable();

      expect(el.querySelector('[role=alert]')).toBeNull();
    });
  });

  describe('a description list', () => {
    const list = (): FormField => ({
      id: 'dl',
      type: 'description-list',
      label: 'Account',
      required: false,
      options: [
        { label: 'Owner', value: '${who}' },
        { label: 'Balance', value: 'R ${acct.balance}' },
        { label: '${who}’s note', value: 'plain' },
      ],
    });

    it('should fill ${...} in the values from the page’s data and the forms', async () => {
      TestBed.inject(FormStateService).set('who', 'Ada');
      await TestBed.inject(PageContextService).loadPage(pageId);

      await show(list(), pageId);

      const values = Array.from(el.querySelectorAll('dd')).map(d =>
        d.textContent?.trim(),
      );
      expect(values).toEqual(['Ada', 'R 12.5', 'plain']);
    });

    it('should fill the names too', async () => {
      TestBed.inject(FormStateService).set('who', 'Ada');

      await show(list(), pageId);

      expect(el.querySelectorAll('dt')[2].textContent).toContain('Ada’s note');
    });

    it('should show the template as written in the editor', async () => {
      await show(list(), undefined);

      expect(el.querySelectorAll('dd')[0].textContent).toContain('${who}');
    });
  });

  it('should fill the label of an empty state’s button', async () => {
    TestBed.inject(FormStateService).set('count', '3');

    await show(
      {
        id: 'e',
        type: 'empty-state',
        label: 'Empty',
        actionLabel: 'Refresh (${count})',
        required: false,
      },
      pageId,
    );

    expect(el.querySelector('button')!.textContent).toContain('Refresh (3)');
  });
});
