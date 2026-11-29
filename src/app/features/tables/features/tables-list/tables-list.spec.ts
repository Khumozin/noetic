import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { TablesService } from '../../../../shared/services/tables-service';
import TablesList from './tables-list';

@Component({ template: '' })
class DetailStub {}

describe('TablesList', () => {
  let component: TablesList;
  let fixture: ComponentFixture<TablesList>;
  let service: TablesService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [TablesList],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(TablesService);
    fixture = TestBed.createComponent(TablesList);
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
    el.querySelector<HTMLButtonElement>('button[aria-label="Create table"]')!;
  const deleteButton = (name: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render no tables initially', () => {
    expect(rows()).toHaveLength(0);
    expect(el.querySelector('h2')?.textContent).toContain('Tables');
    expect(el.querySelector('h2')?.textContent).toContain('0');
  });

  it('should render one row per table with name and column count', async () => {
    const id = service.addTable({ name: 'Users' });
    service.addColumn(id);
    service.addColumn(id);
    await fixture.whenStable();

    expect(rows()).toHaveLength(1);
    expect(el.textContent).toContain('Users');
    expect(el.textContent).toContain('2 columns');
  });

  it('should create a table from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.tables()).toHaveLength(1);
  });

  it('should always show the delete button, even for the only table', async () => {
    service.addTable({ name: 'Only' });
    await fixture.whenStable();

    expect(deleteButton('Only')).toBeTruthy();
  });

  it('should delete a table on delete click, even down to zero', async () => {
    service.addTable({ name: 'One' });
    await fixture.whenStable();

    deleteButton('One')!.click();
    await fixture.whenStable();

    expect(service.tables()).toEqual([]);
  });

  it('should mark the active table with aria-current', async () => {
    const first = service.addTable({ name: 'One' });
    service.addTable({ name: 'Two' });
    service.selectTable(first);
    await fixture.whenStable();

    const [firstBtn, secondBtn] = Array.from(selectButtons());
    expect(firstBtn.getAttribute('aria-current')).toBe('true');
    expect(secondBtn.hasAttribute('aria-current')).toBe(false);
  });

  it('should select a table on click', async () => {
    const first = service.addTable({ name: 'One' });
    service.addTable({ name: 'Two' });
    await fixture.whenStable();

    selectButtons()[0].click();

    expect(service.activeTable()?.id).toBe(first);
  });

  it('should navigate to the detail content outlet on select', async () => {
    const router = TestBed.inject(Router);
    const id = service.addTable({ name: 'One' });
    await fixture.whenStable();

    selectButtons()[0].click();
    await fixture.whenStable();

    expect(router.url).toContain(`(content:detail/${id})`);
  });
});
