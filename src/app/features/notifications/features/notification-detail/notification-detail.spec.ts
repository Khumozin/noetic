import { ComponentFixture, TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { vi } from 'vitest';
import { NotificationsService } from '../../../../shared/services/notifications-service';
import NotificationDetail from './notification-detail';

describe('NotificationDetail', () => {
  let component: NotificationDetail;
  let fixture: ComponentFixture<NotificationDetail>;
  let service: NotificationsService;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    // the select's overlay panel needs these, which jsdom doesn't implement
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
      imports: [NotificationDetail],
    }).compileComponents();

    service = TestBed.inject(NotificationsService);
    fixture = TestBed.createComponent(NotificationDetail);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const input = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
  const textarea = (id: string) =>
    el.querySelector<HTMLTextAreaElement>(`#${id}`)!;
  const button = (label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('form button')).find(
      b => b.textContent?.trim() === label,
    )!;
  const selectTrigger = () =>
    el.querySelector<HTMLButtonElement>('#notification-variant')!;
  const positionTrigger = () =>
    el.querySelector<HTMLButtonElement>('#notification-position')!;
  const checkbox = (id: string) => el.querySelector<HTMLElement>(`#${id}`)!;

  async function type(id: string, value: string, blur = true) {
    const control = input(id);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    if (blur) control.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }

  // the select panel portals to document.body, outside the fixture's element
  async function chooseVariant(label: string) {
    await click(selectTrigger());
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  async function choosePosition(label: string) {
    await click(positionTrigger());
    const item = Array.from(
      document.querySelectorAll<HTMLElement>('hlm-select-item'),
    ).find(i => i.textContent?.trim() === label)!;
    await click(item);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an empty state when no notification is selected', () => {
    expect(el.textContent).toContain(
      'Select a notification to edit its settings.',
    );
    expect(el.querySelector('form')).toBeNull();
  });

  describe('with a selected notification', () => {
    let id: string;

    beforeEach(async () => {
      id = service.addNotification({
        name: 'Saved',
        title: 'Saved successfully',
        description: 'Changes were saved.',
        variant: 'success',
        duration: 3000,
      });
      service.selectNotification(id);
      await fixture.whenStable();
    });

    it('should show the form with the notification values', () => {
      expect(input('notification-name').value).toBe('Saved');
      expect(input('notification-title').value).toBe('Saved successfully');
      expect(textarea('notification-description').value).toBe(
        'Changes were saved.',
      );
      expect(input('notification-duration').value).toBe('3000');
      expect(selectTrigger().textContent).toContain('Success');
      expect(
        checkbox('notification-close-button').getAttribute('aria-checked'),
      ).toBe('false');
      expect(
        checkbox('notification-dismissible').getAttribute('aria-checked'),
      ).toBe('true');
    });

    it('should save the close button and dismissible settings', async () => {
      await click(checkbox('notification-close-button'));
      await click(checkbox('notification-dismissible'));
      await click(button('Save'));

      expect(service.notifications()[0]).toEqual(
        expect.objectContaining({ closeButton: true, dismissible: false }),
      );
    });

    it('should default position/invert/important and list every position', async () => {
      expect(positionTrigger().textContent).toContain("Toaster's default");
      expect(checkbox('notification-invert').getAttribute('aria-checked')).toBe(
        'false',
      );
      expect(
        checkbox('notification-important').getAttribute('aria-checked'),
      ).toBe('false');

      await click(positionTrigger());
      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());
      expect(labels).toEqual([
        "Toaster's default",
        'Top Left',
        'Top Center',
        'Top Right',
        'Bottom Left',
        'Bottom Center',
        'Bottom Right',
      ]);
    });

    it('should save position, invert and important', async () => {
      await choosePosition('Top Center');
      await click(checkbox('notification-invert'));
      await click(checkbox('notification-important'));
      await click(button('Save'));

      expect(service.notifications()[0]).toEqual(
        expect.objectContaining({
          position: 'top-center',
          invert: true,
          important: true,
        }),
      );
    });

    it('should disable Save and Reset until something changes', () => {
      expect(button('Save').disabled).toBe(true);
      expect(button('Reset').disabled).toBe(true);
    });

    it('should save valid edits on Save', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('notification-name', 'Renamed');
      await click(button('Save'));

      expect(service.notifications()[0]).toEqual(
        expect.objectContaining({ name: 'Renamed' }),
      );
      expect(success).toHaveBeenCalledOnce();
    });

    it('should save a variant change', async () => {
      await chooseVariant('Error');
      await click(button('Save'));

      expect(service.notifications()[0].variant).toBe('error');
    });

    it('should restore saved values on Reset', async () => {
      await type('notification-name', 'Renamed');

      await click(button('Reset'));

      expect(input('notification-name').value).toBe('Saved');
      expect(service.notifications()[0].name).toBe('Saved');
      expect(button('Save').disabled).toBe(true);
    });

    it('should reject an empty name', async () => {
      await type('notification-name', '');
      await click(button('Save'));

      expect(el.textContent).toContain('Enter a notification name.');
      expect(service.notifications()[0].name).toBe('Saved');
    });

    it('should reject a non-positive duration', async () => {
      await type('notification-duration', '0');
      await click(button('Save'));

      expect(el.textContent).toContain('Enter a duration greater than 0.');
      expect(service.notifications()[0].duration).toBe(3000);
    });

    it('should fire a preview toast with the current, unsaved edits', async () => {
      const success = vi.spyOn(toast, 'success');

      await type('notification-title', 'Unsaved title', false);
      await click(button('Fire'));

      expect(success).toHaveBeenCalledWith('Unsaved title', {
        description: 'Changes were saved.',
        duration: 3000,
        closeButton: false,
        dismissible: true,
        position: undefined,
        invert: false,
        important: false,
      });
      // the preview never writes the edit back to the service
      expect(service.notifications()[0].title).toBe('Saved successfully');
    });

    it('should switch to a different notification when selection changes', async () => {
      const other = service.addNotification({ name: 'Other' });
      await type('notification-name', 'Unsaved edit', false);

      service.selectNotification(other);
      await fixture.whenStable();

      expect(input('notification-name').value).toBe('Other');
      expect(service.notifications()[0].name).toBe('Saved');
    });
  });
});
