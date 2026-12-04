import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { AppService } from '../../../../shared/services/app-service';
import { EnvironmentsService } from '../../../../shared/services/environments-service';
import { ApiImportDialog } from './api-import-dialog';

const COLLECTION = JSON.stringify({
  info: { name: 'Bank' },
  variable: [{ key: 'account_url', value: 'http://localhost:5001' }],
  item: [
    {
      name: 'Accounts',
      item: [
        {
          name: 'List',
          request: { method: 'GET', url: '{{account_url}}/api/accounts' },
        },
        {
          name: 'Create',
          request: {
            method: 'POST',
            url: '{{account_url}}/api/accounts',
            header: [{ key: 'Authorization', value: 'Bearer s3cret' }],
            body: { mode: 'raw', raw: '{"ownerName":"{{ownerName}}"}' },
          },
        },
      ],
    },
  ],
});

describe('ApiImportDialog', () => {
  let fixture: ComponentFixture<ApiImportDialog>;
  let el: HTMLElement;
  let close: ReturnType<typeof vi.fn<(result?: unknown) => void>>;
  let apis: ApisService;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    close = vi.fn<(result?: unknown) => void>();
    await TestBed.configureTestingModule({
      imports: [ApiImportDialog],
      providers: [
        { provide: DIALOG_DATA, useValue: { close } },
        {
          provide: BrnDialogRef,
          useValue: {
            dialogId: 1,
            registerDescription: () => undefined,
            unregisterDescription: () => undefined,
          },
        },
      ],
    }).compileComponents();
    apis = TestBed.inject(ApisService);
    fixture = TestBed.createComponent(ApiImportDialog);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  const confirm = () => cy('api-import-confirm') as HTMLButtonElement;

  async function paste(text: string) {
    const area = cy('api-import-json') as HTMLTextAreaElement;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('should start with Import disabled and no messages', () => {
    expect(confirm().disabled).toBe(true);
    expect(cy('api-import-error')).toBeNull();
    expect(cy('api-import-preview')).toBeNull();
  });

  it('should say what it found in a valid collection', async () => {
    await paste(COLLECTION);

    const preview = cy('api-import-preview')!.textContent!;
    expect(preview).toContain('2 endpoints');
    expect(preview).toContain('Postman collection');
    expect(preview).toContain('1 variable');
    expect(confirm().disabled).toBe(false);
  });

  it('should name what could not be carried over', async () => {
    await paste(COLLECTION);

    expect(cy('api-import-skipped')!.textContent).toContain(
      '"Authorization" header',
    );
  });

  it('should show an error for text it cannot read, and keep Import disabled', async () => {
    await paste('nope');

    expect(cy('api-import-error')!.textContent).toContain('not valid JSON');
    expect(confirm().disabled).toBe(true);
  });

  it('should recover when the text is cleared', async () => {
    await paste('nope');
    await paste('');

    expect(cy('api-import-error')).toBeNull();
    expect(confirm().disabled).toBe(true);
  });

  it('should check the text as it changes without touching the app', async () => {
    await paste(COLLECTION);

    expect(apis.apis()).toEqual([]);
  });

  describe('importing', () => {
    beforeEach(async () => {
      await paste(COLLECTION);
    });

    it('should add the endpoints, mocked by default, with folder names', async () => {
      confirm().click();
      await fixture.whenStable();

      expect(apis.apis().map(a => [a.name, a.useMock])).toEqual([
        ['Accounts / List', true],
        ['Accounts / Create', true],
      ]);
    });

    it('should turn mocking off when asked to send real requests', async () => {
      (el.querySelector('#api-import-real') as HTMLElement).click();
      await fixture.whenStable();

      confirm().click();
      await fixture.whenStable();

      expect(apis.apis().every(a => !a.useMock)).toBe(true);
    });

    it('should add the collection variables as an active environment', async () => {
      confirm().click();
      await fixture.whenStable();

      const environments = TestBed.inject(EnvironmentsService);
      expect(environments.activeEnvironment()?.name).toBe('Bank');
      expect(environments.variables()).toEqual({
        account_url: 'http://localhost:5001',
      });
    });

    it('should convert placeholders and keep secrets out', async () => {
      confirm().click();
      await fixture.whenStable();

      const create = apis.apis()[1];
      expect(create.url).toBe('${account_url}/api/accounts');
      expect(create.requestBodyTemplate).toBe('{"ownerName":"${ownerName}"}');
      expect(
        JSON.stringify(TestBed.inject(AppService).activeApp()),
      ).not.toContain('s3cret');
    });

    it('should confirm with a toast and close', async () => {
      const success = vi.spyOn(toast, 'success');

      confirm().click();
      await fixture.whenStable();

      expect(success).toHaveBeenCalledWith('Imported 2 endpoints');
      expect(close).toHaveBeenCalledOnce();
    });

    it('should be one undo step, endpoints and environment together', async () => {
      confirm().click();
      await fixture.whenStable();

      TestBed.inject(AppService).undo();

      expect(apis.apis()).toEqual([]);
      expect(TestBed.inject(EnvironmentsService).environments()).toEqual([]);
    });
  });

  it('should not add an environment for a file with no variables', async () => {
    await paste(
      JSON.stringify({
        item: [{ name: 'A', request: { method: 'GET', url: 'http://x/' } }],
      }),
    );

    confirm().click();
    await fixture.whenStable();

    expect(TestBed.inject(EnvironmentsService).environments()).toEqual([]);
  });

  it('should read an uploaded file', async () => {
    const input = cy('api-import-file') as HTMLInputElement;
    Object.defineProperty(input, 'files', {
      value: [
        new File([COLLECTION], 'bank.json', { type: 'application/json' }),
      ],
      configurable: true,
    });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(cy('api-import-preview')).not.toBeNull());

    expect(el.textContent).toContain('bank.json');
  });

  it('should refuse a file that is too large', async () => {
    const input = cy('api-import-file') as HTMLInputElement;
    const big = new File(['{}'], 'big.json');
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    Object.defineProperty(input, 'files', { value: [big], configurable: true });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(cy('api-import-error')!.textContent).toContain('too large');
  });

  it('should import an OpenAPI file too', async () => {
    await paste(
      JSON.stringify({
        openapi: '3.0.0',
        servers: [{ url: 'http://localhost:3001' }],
        paths: { '/tx': { get: { summary: 'List' } } },
      }),
    );

    expect(cy('api-import-preview')!.textContent).toContain('OpenAPI file');
    confirm().click();
    await fixture.whenStable();

    expect(apis.apis()[0].url).toBe('${baseUrl}/tx');
    expect(TestBed.inject(EnvironmentsService).variables()).toEqual({
      baseUrl: 'http://localhost:3001',
    });
  });
});
