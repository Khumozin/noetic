import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { vi } from 'vitest';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import NotificationsList from './notifications-list';

@Component({ template: '' })
class DetailStub {}

describe('NotificationsList', () => {
  let component: NotificationsList;
  let fixture: ComponentFixture<NotificationsList>;
  let service: NotificationsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    await TestBed.configureTestingModule({
      imports: [NotificationsList],
      providers: [
        provideRouter([
          { path: 'detail/:id', outlet: 'content', component: DetailStub },
        ]),
      ],
    }).compileComponents();

    service = TestBed.inject(NotificationsService);
    fixture = TestBed.createComponent(NotificationsList);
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
      'button[aria-label="Create notification"]',
    )!;
  const deleteButton = (name: string) =>
    el.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render no notifications initially', () => {
    expect(rows()).toHaveLength(0);
    expect(el.querySelector('h2')?.textContent).toContain('Notifications');
    expect(el.querySelector('h2')?.textContent).toContain('0');
  });

  it('should show notification count in header', async () => {
    service.addNotification({ name: 'One' });
    await fixture.whenStable();

    expect(el.querySelector('h2')?.textContent).toContain('1');

    service.addNotification({ name: 'Two' });
    await fixture.whenStable();

    expect(el.querySelector('h2')?.textContent).toContain('2');
  });

  it('should render one row per notification with name and variant', async () => {
    service.addNotification({ name: 'Saved', variant: 'success' });
    await fixture.whenStable();

    expect(rows()).toHaveLength(1);
    expect(el.textContent).toContain('Saved');
    expect(el.textContent).toContain('success');
  });

  it.each([
    ['success', 'lucideCircleCheck'],
    ['error', 'lucideOctagonX'],
    ['warning', 'lucideTriangleAlert'],
    ['info', 'lucideInfo'],
  ] as const)(
    'should show the %s icon for a %s notification',
    async (variant, icon) => {
      service.addNotification({ name: 'One', variant });
      await fixture.whenStable();

      const mediaIcon = fixture.debugElement.query(
        By.css('[hlmItemMedia] ng-icon'),
      );
      expect(mediaIcon.injector.get(NgIcon).name()).toBe(icon);
    },
  );

  it('should create a notification from the header button', async () => {
    createButton().click();
    await fixture.whenStable();

    expect(service.notifications()).toHaveLength(1);
  });

  it('should give the create button an accessible name with no visible text', () => {
    const button = createButton();

    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('ng-icon')).toBeTruthy();
  });

  it('should always show the delete button, even for the only notification', async () => {
    service.addNotification({ name: 'Only' });
    await fixture.whenStable();

    expect(deleteButton('Only')).toBeTruthy();
  });

  it('should delete a notification on delete click, even down to zero', async () => {
    service.addNotification({ name: 'One' });
    await fixture.whenStable();

    deleteButton('One')!.click();
    await fixture.whenStable();

    expect(service.notifications()).toEqual([]);
  });

  it('should mark the active notification with aria-current', async () => {
    const first = service.addNotification({ name: 'One' });
    service.addNotification({ name: 'Two' });
    service.selectNotification(first);
    await fixture.whenStable();

    const [firstBtn, secondBtn] = Array.from(selectButtons());
    expect(firstBtn.getAttribute('aria-current')).toBe('true');
    expect(secondBtn.hasAttribute('aria-current')).toBe(false);
  });

  it('should select a notification on click', async () => {
    const first = service.addNotification({ name: 'One' });
    service.addNotification({ name: 'Two' });
    await fixture.whenStable();

    selectButtons()[0].click();

    expect(service.activeNotification()?.id).toBe(first);
  });

  it('should navigate to the detail content outlet on select', async () => {
    const router = TestBed.inject(Router);
    const id = service.addNotification({ name: 'One' });
    await fixture.whenStable();

    selectButtons()[0].click();
    await fixture.whenStable();

    expect(router.url).toContain(`(content:detail/${id})`);
  });

  it('should hide decorative icons from assistive tech', async () => {
    service.addNotification({ name: 'One' });
    await fixture.whenStable();

    el.querySelectorAll('ng-icon').forEach(icon =>
      expect(icon.getAttribute('aria-hidden')).toBe('true'),
    );
  });
});
