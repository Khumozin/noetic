import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { DialogsService } from '../../../../shared/services/dialogs-service';
import DialogsList from './dialogs-list';

@Component({ template: '' })
class DetailStub {}

describe('DialogsList', () => {
  let component: DialogsList;
  let fixture: ComponentFixture<DialogsList>;
  let service: DialogsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [DialogsList],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(DialogsService);
    fixture = TestBed.createComponent(DialogsList);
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
    el.querySelector<HTMLButtonElement>('button[aria-label="Create dialog"]')!;
  const deleteButton = (name: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render no dialogs initially', () => {
    expect(rows()).toHaveLength(0);
    expect(el.querySelector('h2')?.textContent).toContain('Dialogs');
    expect(el.querySelector('h2')?.textContent).toContain('0');
  });

  it('should render one row per dialog with name and action count', async () => {
    const id = service.addDialog({ name: 'Confirm' });
    service.addAction(id);
    service.addAction(id);
    await fixture.whenStable();

    expect(rows()).toHaveLength(1);
    expect(el.textContent).toContain('Confirm');
    expect(el.textContent).toContain('2 actions');
  });

  it('should create a dialog from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.dialogs()).toHaveLength(1);
  });

  it('should always show the delete button, even for the only dialog', async () => {
    service.addDialog({ name: 'Only' });
    await fixture.whenStable();

    expect(deleteButton('Only')).toBeTruthy();
  });

  it('should delete a dialog on delete click, even down to zero', async () => {
    service.addDialog({ name: 'One' });
    await fixture.whenStable();

    deleteButton('One')!.click();
    await fixture.whenStable();

    expect(service.dialogs()).toEqual([]);
  });

  it('should mark the active dialog with aria-current', async () => {
    const first = service.addDialog({ name: 'One' });
    service.addDialog({ name: 'Two' });
    service.selectDialog(first);
    await fixture.whenStable();

    const [firstBtn, secondBtn] = Array.from(selectButtons());
    expect(firstBtn.getAttribute('aria-current')).toBe('true');
    expect(secondBtn.hasAttribute('aria-current')).toBe(false);
  });

  it('should select a dialog on click', async () => {
    const first = service.addDialog({ name: 'One' });
    service.addDialog({ name: 'Two' });
    await fixture.whenStable();

    selectButtons()[0].click();

    expect(service.activeDialog()?.id).toBe(first);
  });

  it('should navigate to the detail content outlet on select', async () => {
    const router = TestBed.inject(Router);
    const id = service.addDialog({ name: 'One' });
    await fixture.whenStable();

    selectButtons()[0].click();
    await fixture.whenStable();

    expect(router.url).toContain(`(content:detail/${id})`);
  });
});
