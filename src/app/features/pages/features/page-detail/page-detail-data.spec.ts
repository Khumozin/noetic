import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { PagesService } from '../../../../shared/services/pages-service';
import PageDetail from './page-detail';

describe('PageDetail data sources', () => {
  let fixture: ComponentFixture<PageDetail>;
  let el: HTMLElement;
  let pages: PagesService;
  let apis: ApisService;
  let pageId: string;

  beforeEach(async () => {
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
    await TestBed.configureTestingModule({
      imports: [PageDetail],
    }).compileComponents();
    pages = TestBed.inject(PagesService);
    apis = TestBed.inject(ApisService);
    pageId = pages.addPage({ name: 'Account' });
    pages.selectPage(pageId);
    fixture = TestBed.createComponent(PageDetail);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  const sources = () => pages.pages().find(p => p.id === pageId)!.dataSources;

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  it('should show the Data section for a form page, with a hint', () => {
    expect(cy('page-data-sources')).not.toBeNull();
    expect(el.textContent).toContain('${name.field}');
  });

  it('should not show it for a table page', async () => {
    pages.updatePage(pageId, { type: 'table' });
    await fixture.whenStable();

    expect(cy('page-data-sources')).toBeNull();
  });

  it('should add a data source', async () => {
    await click(cy('add-data-source')!);

    expect(sources()).toHaveLength(1);
    expect(cy(`data-source-name-${sources()[0].id}`)).not.toBeNull();
  });

  it('should save the name as it is typed', async () => {
    await click(cy('add-data-source')!);
    const id = sources()[0].id;

    const box = cy(`data-source-name-${id}`) as HTMLInputElement;
    box.value = 'acct';
    box.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(sources()[0].name).toBe('acct');
  });

  it('should pick the endpoint', async () => {
    const endpoint = apis.addApi({ name: 'Accounts API' });
    await click(cy('add-data-source')!);
    const id = sources()[0].id;

    cy(`data-source-endpoint-${id}`)!.querySelector('button')!.click();
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
      .find(i => i.textContent?.trim() === 'Accounts API')!
      .click();
    await fixture.whenStable();

    expect(sources()[0].endpointId).toBe(endpoint);
  });

  it('should remove a data source', async () => {
    await click(cy('add-data-source')!);
    const id = sources()[0].id;

    await click(cy(`remove-data-source-${id}`)!);

    expect(sources()).toEqual([]);
  });

  it('should label the controls for assistive technology', async () => {
    await click(cy('add-data-source')!);

    expect(el.querySelector('[aria-label="Data name"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Data endpoint"]')).not.toBeNull();
  });
});
