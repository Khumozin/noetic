import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HlmAccordionImports } from '@neotic/helm/accordion';
import { vi } from 'vitest';
import {
  FieldGroupSettingsDefinition,
  FormField,
} from '../../../../shared/models/field';
import { FieldSettingsPanel, SettingChangeEvent } from './field-settings-panel';

const FIELD: FormField = {
  id: 'f1',
  type: 'text',
  label: 'Name',
  required: false,
  placeholder: 'Enter name',
};

const GROUP: FieldGroupSettingsDefinition = {
  label: 'Input',
  key: 'input',
  settings: [
    { type: 'text', key: 'placeholder', label: 'Placeholder' },
    {
      type: 'toggle',
      key: 'required',
      label: 'Required',
      options: [
        { label: 'yes', value: true },
        { label: 'no', value: false },
      ],
    },
  ],
};

// hlm-accordion-item/trigger/content require an ancestor hlm-accordion
@Component({
  imports: [FieldSettingsPanel, HlmAccordionImports],
  selector: 'app-host',
  template: `
    <hlm-accordion type="multiple">
      <app-field-settings-panel [group]="group" [field]="field" />
    </hlm-accordion>
  `,
})
class HostComponent {
  group = GROUP;
  field = FIELD;
}

describe('FieldSettingsPanel', () => {
  let fixture: ComponentFixture<HostComponent>;
  let panel: FieldSettingsPanel;
  let el: HTMLElement;

  beforeEach(async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });

    await TestBed.configureTestingModule({
      imports: [HostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    el = fixture.nativeElement;
    panel = fixture.debugElement.query(
      By.directive(FieldSettingsPanel),
    ).componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should create', () => {
    expect(panel).toBeTruthy();
  });

  it('should render the group label as a heading', () => {
    expect(el.querySelector('h3')?.textContent?.trim()).toBe('Input');
  });

  it('should populate a text setting with the field value', () => {
    expect(
      el.querySelector<HTMLInputElement>('#setting-placeholder')!.value,
    ).toBe('Enter name');
  });

  it('should emit a settingChange when a text setting changes', async () => {
    const emitted = vi.fn<(event: SettingChangeEvent) => void>();
    panel.settingChange.subscribe(emitted);

    const input = el.querySelector<HTMLInputElement>('#setting-placeholder')!;
    input.value = 'Jane';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(emitted).toHaveBeenCalledWith({
      key: 'placeholder',
      value: 'Jane',
    });
  });

  it('should emit a settingChange when a toggle setting changes', async () => {
    const emitted = vi.fn<(event: SettingChangeEvent) => void>();
    panel.settingChange.subscribe(emitted);

    const yesButton = Array.from(
      el.querySelectorAll<HTMLButtonElement>(
        '#setting-required [hlmToggleGroupItem]',
      ),
    ).find(b => b.getAttribute('aria-label') === 'yes')!;
    yesButton.click();
    await fixture.whenStable();

    expect(emitted).toHaveBeenCalledWith({ key: 'required', value: true });
  });
});
