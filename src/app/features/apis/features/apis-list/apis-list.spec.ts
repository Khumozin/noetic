import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HlmDialogService } from '@neotic/helm/dialog';
import { vi } from 'vitest';
import { ApisService } from '../../../../shared/services/apis-service';
import { ApiImportDialog } from '../../ui/api-import-dialog/api-import-dialog';
import ApisList from './apis-list';

@Component({ template: '' })
class DetailStub {}

describe('ApisList', () => {
  let component: ApisList;
  let fixture: ComponentFixture<ApisList>;
  let service: ApisService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [ApisList],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(ApisService);
    fixture = TestBed.createComponent(ApisList);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const rows = () => el.querySelectorAll('li');
  const selectButtons = () =>
    el.querySelectorAll<HTMLButtonElement>('li button:not([aria-label])');
  const createButton = () =>
    el.querySelector<HTMLButtonElement>(
      'button[aria-label="Create endpoint"]',
    )!;
  const deleteButton = (name: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render no endpoints initially', () => {
    expect(rows()).toHaveLength(0);
    expect(el.querySelector('h2')?.textContent).toContain('APIs');
    expect(el.querySelector('h2')?.textContent).toContain('0');
  });

  it('should render one row per endpoint with method and URL', async () => {
    service.addApi({ name: 'List users', method: 'POST', url: '/api/users' });
    await fixture.whenStable();

    expect(rows()).toHaveLength(1);
    expect(el.textContent).toContain('List users');
    expect(el.textContent).toContain('POST /api/users');
  });

  it('should create an endpoint from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.apis()).toHaveLength(1);
  });

  it('should always show the delete button, even for the only endpoint', async () => {
    service.addApi({ name: 'Only' });
    await fixture.whenStable();

    expect(deleteButton('Only')).toBeTruthy();
  });

  it('should delete an endpoint on delete click, even down to zero', async () => {
    service.addApi({ name: 'One' });
    await fixture.whenStable();

    deleteButton('One')!.click();
    await fixture.whenStable();

    expect(service.apis()).toEqual([]);
  });

  it('should mark the active endpoint with aria-current', async () => {
    const first = service.addApi({ name: 'One' });
    service.addApi({ name: 'Two' });
    service.selectApi(first);
    await fixture.whenStable();

    const [firstBtn, secondBtn] = Array.from(selectButtons());
    expect(firstBtn.getAttribute('aria-current')).toBe('true');
    expect(secondBtn.hasAttribute('aria-current')).toBe(false);
  });

  it('should select an endpoint on click', async () => {
    const first = service.addApi({ name: 'One' });
    service.addApi({ name: 'Two' });
    await fixture.whenStable();

    selectButtons()[0].click();

    expect(service.activeApi()?.id).toBe(first);
  });

  it('should navigate to the detail content outlet on select', async () => {
    const router = TestBed.inject(Router);
    const id = service.addApi({ name: 'One' });
    await fixture.whenStable();

    selectButtons()[0].click();
    await fixture.whenStable();

    expect(router.url).toContain(`(content:detail/${id})`);
  });

  describe('importing endpoints', () => {
    it('should offer an Import endpoints button', () => {
      expect(
        el.querySelector('button[aria-label="Import endpoints"]'),
      ).not.toBeNull();
    });

    it('should open the import dialog', async () => {
      const dialogs = TestBed.inject(HlmDialogService);
      const open = vi
        .spyOn(dialogs, 'open')
        .mockReturnValue(undefined as never);

      el.querySelector<HTMLButtonElement>('[data-cy=import-apis]')!.click();
      await fixture.whenStable();

      expect(open).toHaveBeenCalledWith(ApiImportDialog, expect.anything());
    });

    it('should include the environment editor', () => {
      expect(el.querySelector('app-environment-editor')).not.toBeNull();
    });
  });
});
