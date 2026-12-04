import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormRow } from '../../../../../../shared/models/form';
import { ApiDataService } from '../../../../../../shared/services/api-data-service';
import { API_FETCH } from '../../../../../../shared/services/api-runtime-service';
import { ApisService } from '../../../../../../shared/services/apis-service';
import { PagesService } from '../../../../../../shared/services/pages-service';
import { FormPreview } from './form-preview';

const rows: FormRow[] = [
  {
    id: 'r',
    fields: [
      {
        id: 'h',
        type: 'heading',
        label: 'H',
        content: 'Owner: ${acct.owner}',
        required: false,
      },
    ],
  },
];

describe('FormPreview data sources', () => {
  let fixture: ComponentFixture<FormPreview>;
  let el: HTMLElement;
  let fetchStub: ReturnType<typeof vi.fn>;
  let pageId: string;

  const respond = (status: number) =>
    new Response(status === 200 ? '{"owner":"Ada"}' : '', {
      status,
      statusText: status === 200 ? 'OK' : 'Boom',
    });

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(async () => respond(200));
    await TestBed.configureTestingModule({
      imports: [FormPreview],
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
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

    fixture = TestBed.createComponent(FormPreview);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('rows', rows);
  });

  afterEach(() => vi.unstubAllGlobals());

  /** Lets a request that is out finish, and the page show the result. */
  async function settle() {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  }

  const cy = (name: string) => el.querySelector(`[data-cy=${name}]`);

  it('should load the page data and fill the text', async () => {
    fixture.componentRef.setInput('pageId', pageId);
    await settle();

    expect(fetchStub).toHaveBeenCalledOnce();
    expect(el.textContent).toContain('Owner: Ada');
  });

  it('should show loading while the data is on its way', async () => {
    fetchStub.mockImplementation(() => new Promise(() => undefined));
    fixture.componentRef.setInput('pageId', pageId);
    await fixture.whenStable();

    expect(cy('page-data-loading')?.textContent).toContain('Loading data');
  });

  it('should show an error with a way to try again', async () => {
    fetchStub.mockImplementation(async () => respond(500));
    fixture.componentRef.setInput('pageId', pageId);
    await settle();

    expect(cy('page-data-error')?.textContent).toContain('Could not load data');
    expect(cy('page-data-retry')).not.toBeNull();
  });

  it('should load again on Try again and recover', async () => {
    fetchStub.mockImplementationOnce(async () => respond(500));
    fixture.componentRef.setInput('pageId', pageId);
    await settle();

    (cy('page-data-retry') as HTMLElement).click();
    await settle();

    expect(cy('page-data-error')).toBeNull();
    expect(el.textContent).toContain('Owner: Ada');
  });

  it('should show nothing extra for a page with no data', async () => {
    fixture.componentRef.setInput(
      'pageId',
      TestBed.inject(PagesService).addPage({ name: 'Plain' }),
    );
    await fixture.whenStable();

    expect(cy('page-data-loading')).toBeNull();
    expect(cy('page-data-error')).toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('should not load anything without a page (the editor)', async () => {
    await fixture.whenStable();

    expect(fetchStub).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Owner: ${acct.owner}');
  });

  it('should load again after the data was cleared', async () => {
    fixture.componentRef.setInput('pageId', pageId);
    await settle();

    TestBed.inject(ApiDataService).clear();
    await settle();

    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});
