import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RunNavItem } from './resolve-run-route';
import { RunNav } from './run-nav';
import { RunStub } from './run-stub';

const item = (over: Partial<RunNavItem>): RunNavItem => ({
  id: 'i',
  name: 'Item',
  icon: '',
  path: 'item',
  pageId: 'p',
  children: [],
  ...over,
});

const items: RunNavItem[] = [
  item({ id: 'a', name: 'Accounts', path: 'accounts', icon: 'lucideUsers' }),
  item({
    id: 'g',
    name: 'Money',
    path: 'money',
    pageId: null,
    children: [
      item({ id: 'c1', name: 'Transfers', path: 'money/transfers' }),
      item({ id: 'c2', name: 'Deposits', path: 'money/deposits' }),
    ],
  }),
  item({
    id: 'p',
    name: 'Parent page',
    path: 'parent',
    children: [item({ id: 'pc', name: 'Child', path: 'parent/child' })],
  }),
];

@Component({
  imports: [RunNav],
  template: `
    <app-run-nav [items]="items" [base]="base" [currentPath]="current" />
  `,
})
class Host {
  items = items;
  base = '/run/bank';
  current: string | null = 'accounts';
}

describe('RunNav', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideRouter([{ path: '**', component: RunStub }])],
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  const cy = (id: string) =>
    el.querySelector<HTMLElement>(`[data-cy=nav-${id}]`);
  async function set(current: string | null) {
    host.current = current;
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.current = current;
    el = fixture.nativeElement;
    await fixture.whenStable();
  }

  it('should link each page under the base', () => {
    expect(cy('a')!.getAttribute('href')).toBe('/run/bank/accounts');
  });

  it('should link the home page (empty path) to the base', async () => {
    host.items = [item({ id: 'home', path: '' })];
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.items = [item({ id: 'home', path: '' })];
    el = fixture.nativeElement;
    await fixture.whenStable();

    expect(cy('home')!.getAttribute('href')).toBe('/run/bank');
  });

  it('should mark only the current page', () => {
    expect(cy('a')!.getAttribute('aria-current')).toBe('page');
    expect(cy('p')!.getAttribute('aria-current')).toBeNull();
  });

  it('should mark nothing when there is no current page', async () => {
    await set(null);

    expect(el.querySelector('[aria-current=page]')).toBeNull();
  });

  it('should draw an item’s icon only when it has one', () => {
    expect(cy('a')!.querySelector('ng-icon')).not.toBeNull();
    expect(cy('p')!.querySelector('ng-icon')).toBeNull();
  });

  it('should show a group as a button, not a link', () => {
    expect(cy('g')!.tagName).toBe('BUTTON');
    expect(cy('g')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('should keep a closed group’s pages out of the page', () => {
    expect(cy('c1')).toBeNull();
  });

  it('should open and close a group', async () => {
    cy('g')!.click();
    await fixture.whenStable();
    expect(cy('c1')).not.toBeNull();
    expect(cy('g')!.getAttribute('aria-expanded')).toBe('true');

    cy('g')!.click();
    await fixture.whenStable();
    expect(cy('c1')).toBeNull();
  });

  it('should start a group open when it holds the current page', async () => {
    await set('money/deposits');

    expect(cy('c2')!.getAttribute('aria-current')).toBe('page');
    expect(cy('g')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('should let the user close a group that holds the current page', async () => {
    await set('money/deposits');

    cy('g')!.click();
    await fixture.whenStable();

    expect(cy('c2')).toBeNull();
  });

  it('should always show the children of a group that is also a page', () => {
    expect(cy('pc')).not.toBeNull();
  });

  it('should link children under the base', async () => {
    cy('g')!.click();
    await fixture.whenStable();

    expect(cy('c1')!.getAttribute('href')).toBe('/run/bank/money/transfers');
  });
});
