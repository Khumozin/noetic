import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { EnvironmentsService } from '../../../../shared/services/environments-service';
import { EnvironmentEditor } from './environment-editor';

describe('EnvironmentEditor', () => {
  let fixture: ComponentFixture<EnvironmentEditor>;
  let el: HTMLElement;
  let service: EnvironmentsService;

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
      imports: [EnvironmentEditor],
    }).compileComponents();
    service = TestBed.inject(EnvironmentsService);
    fixture = TestBed.createComponent(EnvironmentEditor);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  const cy = (name: string) =>
    el.querySelector<HTMLElement>(`[data-cy=${name}]`);
  async function click(target: HTMLElement) {
    target.click();
    await fixture.whenStable();
  }
  async function type(target: HTMLElement, value: string) {
    (target as HTMLInputElement).value = value;
    target.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('should explain itself when there are no environments', () => {
    expect(el.textContent).toContain('Add an environment');
    expect(cy('environment-select')).toBeNull();
  });

  it('should add an environment, select it and show its editor', async () => {
    await click(cy('add-environment')!);

    expect(service.environments()).toHaveLength(1);
    expect(cy('environment-name')).not.toBeNull();
    expect(cy('environment-select')?.textContent).toContain('New Environment');
  });

  it('should rename the active environment', async () => {
    await click(cy('add-environment')!);

    await type(cy('environment-name')!, 'Dev');

    expect(service.environments()[0].name).toBe('Dev');
  });

  it('should add, edit and remove variables', async () => {
    await click(cy('add-environment')!);
    await click(cy('add-environment-variable')!);
    const variable = service.environments()[0].variables[0];

    await type(cy(`environment-key-${variable.id}`)!, 'base');
    await type(cy(`environment-value-${variable.id}`)!, 'http://x');
    expect(service.variables()).toEqual({ base: 'http://x' });

    await click(cy(`remove-environment-variable-${variable.id}`)!);
    expect(service.environments()[0].variables).toEqual([]);
  });

  it('should delete the environment', async () => {
    await click(cy('add-environment')!);

    await click(cy('delete-environment')!);

    expect(service.environments()).toEqual([]);
    expect(el.textContent).toContain('Add an environment');
  });

  it('should switch between environments', async () => {
    const dev = service.addEnvironment('Dev', [{ key: 'a', value: '1' }]);
    service.addEnvironment('Staging', [{ key: 'a', value: '2' }]);
    await fixture.whenStable();

    await click(
      cy('environment-select')!.querySelector('button') ??
        cy('environment-select')!,
    );
    Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
      .find(i => i.textContent?.trim() === 'Dev')!
      .click();
    await fixture.whenStable();

    expect(service.activeEnvironment()?.id).toBe(dev);
  });

  it('should say that credential-like names are left blank on export', async () => {
    await click(cy('add-environment')!);

    expect(el.textContent).toContain('left blank when you export');
  });

  it('should label its controls for assistive technology', async () => {
    await click(cy('add-environment')!);
    await click(cy('add-environment-variable')!);

    expect(el.querySelector('[aria-label="Variable name"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Variable value"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Add environment"]')).not.toBeNull();
    expect(el.querySelector('section[aria-labelledby]')).not.toBeNull();
  });
});
