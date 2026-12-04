import { TestBed } from '@angular/core/testing';
import { RunError } from './run-error';

describe('RunError', () => {
  function render(inputs: Record<string, string>) {
    const fixture = TestBed.createComponent(RunError);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('should show the message under a level-one heading, as an alert', () => {
    const el = render({ message: 'No file.' });

    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(el.querySelector('h1')!.textContent).toContain(
      'This app could not be started',
    );
    expect(el.textContent).toContain('No file.');
  });

  it('should take its own title', () => {
    expect(
      render({ message: 'x', title: 'Oops' }).querySelector('h1')!.textContent,
    ).toBe('Oops');
  });

  it('should show a hint when there is one', () => {
    expect(render({ message: 'x', hint: 'Try this.' }).textContent).toContain(
      'Try this.',
    );
  });

  it('should show no hint line when there is none', () => {
    expect(render({ message: 'x' }).querySelectorAll('p')).toHaveLength(1);
  });

  it('should hide its decorative icon from assistive technology', () => {
    expect(
      render({ message: 'x' })
        .querySelector('ng-icon')!
        .getAttribute('aria-hidden'),
    ).toBe('true');
  });
});
