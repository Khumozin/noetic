import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { HlmAccordionImports } from '@neotic/helm/accordion';
import { vi } from 'vitest';
import { APP_ICON_OPTIONS } from '../../../../shared/models/app-icons';
import {
  FieldGroupSettingsDefinition,
  FormField,
} from '../../../../shared/models/field';
import { ApisService } from '../../../../shared/services/apis-service';
import { TablesService } from '../../../../shared/services/tables-service';
import { WorkflowsService } from '../../../../shared/services/workflows-service';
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

  describe('workflow setting', () => {
    const WORKFLOW_GROUP: FieldGroupSettingsDefinition = {
      label: 'Buttons',
      key: 'button',
      settings: [
        { type: 'workflow', key: 'onClickWorkflowId', label: 'On Click' },
      ],
    };

    let workflows: WorkflowsService;
    let workflowFixture: ComponentFixture<HostComponent>;
    let workflowEl: HTMLElement;
    let workflowPanel: FieldSettingsPanel;

    beforeEach(async () => {
      workflows = TestBed.inject(WorkflowsService);
      workflowFixture = TestBed.createComponent(HostComponent);
      workflowFixture.componentInstance.group = WORKFLOW_GROUP;
      workflowEl = workflowFixture.nativeElement;
      workflowPanel = workflowFixture.debugElement.query(
        By.directive(FieldSettingsPanel),
      ).componentInstance;
      await workflowFixture.whenStable();
    });

    const trigger = () =>
      workflowEl.querySelector<HTMLButtonElement>(
        '#setting-onClickWorkflowId',
      )!;

    async function chooseWorkflow(label: string) {
      trigger().click();
      await workflowFixture.whenStable();
      const item = Array.from(
        document.querySelectorAll<HTMLElement>('hlm-select-item'),
      ).find(i => i.textContent?.trim() === label)!;
      item.click();
      await workflowFixture.whenStable();
    }

    it('should list "None" plus every workflow by name', async () => {
      workflows.addWorkflow({ name: 'Greeting' });
      await workflowFixture.whenStable();

      trigger().click();
      await workflowFixture.whenStable();
      const labels = Array.from(
        document.querySelectorAll('hlm-select-item'),
      ).map(i => i.textContent?.trim());

      expect(labels).toEqual(['None', 'Greeting']);
    });

    it('should emit the workflow id when one is chosen', async () => {
      const id = workflows.addWorkflow({ name: 'Greeting' });
      await workflowFixture.whenStable();
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      workflowPanel.settingChange.subscribe(emitted);

      await chooseWorkflow('Greeting');

      expect(emitted).toHaveBeenCalledWith({
        key: 'onClickWorkflowId',
        value: id,
      });
    });

    it('should emit undefined when switching back to "None"', async () => {
      const id = workflows.addWorkflow({ name: 'Greeting' });
      // simulate the parent persisting a previous selection back onto the field
      workflowFixture.componentInstance.field = {
        ...workflowFixture.componentInstance.field,
        onClickWorkflowId: id,
      };
      await workflowFixture.whenStable();
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      workflowPanel.settingChange.subscribe(emitted);

      await chooseWorkflow('None');

      expect(emitted).toHaveBeenCalledWith({
        key: 'onClickWorkflowId',
        value: undefined,
      });
    });
  });

  describe('pickers for endpoints, tables and icons', () => {
    let pickerFixture: ComponentFixture<HostComponent>;
    let pickerEl: HTMLElement;
    let pickerPanel: FieldSettingsPanel;

    function group(
      type: 'endpoint' | 'table' | 'icon',
      key: string,
    ): FieldGroupSettingsDefinition {
      return {
        label: 'Data',
        key: 'input',
        settings: [{ type, key, label: key }],
      };
    }
    async function open(g: FieldGroupSettingsDefinition) {
      pickerFixture = TestBed.createComponent(HostComponent);
      pickerFixture.componentInstance.group = g;
      pickerEl = pickerFixture.nativeElement;
      pickerPanel = pickerFixture.debugElement.query(
        By.directive(FieldSettingsPanel),
      ).componentInstance;
      await pickerFixture.whenStable();
    }
    const items = async (id: string) => {
      pickerEl.querySelector<HTMLElement>(`#setting-${id}`)!.click();
      await pickerFixture.whenStable();
      return Array.from(document.querySelectorAll('hlm-select-item')).map(i =>
        i.textContent?.trim(),
      );
    };
    async function pick(id: string, label: string) {
      // the list may already be open from looking at it
      if (!document.querySelector('hlm-select-item')) {
        pickerEl.querySelector<HTMLElement>(`#setting-${id}`)!.click();
        await pickerFixture.whenStable();
      }
      Array.from(document.querySelectorAll<HTMLElement>('hlm-select-item'))
        .find(i => i.textContent?.trim() === label)!
        .click();
      await pickerFixture.whenStable();
    }

    it('should list the app’s endpoints and emit the chosen id', async () => {
      const apiId = TestBed.inject(ApisService).addApi({ name: 'Accounts' });
      await open(group('endpoint', 'optionsEndpointId'));
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      pickerPanel.settingChange.subscribe(emitted);

      expect(await items('optionsEndpointId')).toEqual(['None', 'Accounts']);
      await pick('optionsEndpointId', 'Accounts');

      expect(emitted).toHaveBeenCalledWith({
        key: 'optionsEndpointId',
        value: apiId,
      });
    });

    it('should list the app’s tables and emit the chosen id', async () => {
      const tableId = TestBed.inject(TablesService).addTable({
        name: 'People',
      });
      await open(group('table', 'tableConfigId'));
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      pickerPanel.settingChange.subscribe(emitted);

      expect(await items('tableConfigId')).toEqual(['None', 'People']);
      await pick('tableConfigId', 'People');

      expect(emitted).toHaveBeenCalledWith({
        key: 'tableConfigId',
        value: tableId,
      });
    });

    it('should list every app icon by name', async () => {
      await open(group('icon', 'icon'));

      const labels = await items('icon');

      expect(labels).toEqual(['None', ...APP_ICON_OPTIONS.map(i => i.label)]);
    });

    it('should emit the icon’s name when one is chosen', async () => {
      await open(group('icon', 'icon'));
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      pickerPanel.settingChange.subscribe(emitted);

      await pick('icon', 'Star');

      expect(emitted).toHaveBeenCalledWith({
        key: 'icon',
        value: 'lucideStar',
      });
    });

    it('should emit undefined when switching back to None', async () => {
      await open(group('icon', 'icon'));
      pickerFixture.componentInstance.field = {
        ...pickerFixture.componentInstance.field,
        icon: 'lucideStar',
      };
      await pickerFixture.whenStable();
      const emitted = vi.fn<(event: SettingChangeEvent) => void>();
      pickerPanel.settingChange.subscribe(emitted);

      await pick('icon', 'None');

      expect(emitted).toHaveBeenCalledWith({ key: 'icon', value: undefined });
    });
  });
});
