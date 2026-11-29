import { Component, computed, inject } from '@angular/core';
import { HlmAccordionImports } from '@neotic/helm/accordion';
import { FormField } from '../../../../shared/models/field';
import { FieldTypesService } from '../../../../shared/services/field-types-service';
import { PagesService } from '../../../../shared/services/pages-service';
import {
  FieldSettingsPanel,
  SettingChangeEvent,
} from '../field-settings-panel/field-settings-panel';

@Component({
  imports: [FieldSettingsPanel, HlmAccordionImports],
  selector: 'app-builder-right-panel',
  styles: ``,
  template: `
    @if (!field(); as noField) {
      <p class="text-muted-foreground p-4 text-xs">
        Select a field on the canvas to edit its settings.
      </p>
    } @else {
      <div class="flex h-full flex-col">
        <div class="flex-1 overflow-y-auto px-3 pb-4">
          <hlm-accordion type="multiple">
            @for (group of groups(); track group.key) {
              <app-field-settings-panel
                [group]="group"
                [field]="field()!"
                (settingChange)="onSettingChange($event)" />
            }
          </hlm-accordion>
        </div>
      </div>
    }
  `,
})
export class BuilderRightPanel {
  private readonly _pagesService = inject(PagesService);
  private readonly _fieldTypesService = inject(FieldTypesService);

  protected readonly field = computed(() => this._pagesService.activeField());

  protected readonly groups = computed(() => {
    const field = this.field();
    if (!field) return [];
    return (
      this._fieldTypesService.getFieldType(field.type)?.settingsConfig ?? []
    );
  });

  protected onSettingChange({ key, value }: SettingChangeEvent): void {
    if (key === 'id') return; // never overwrite the canvas field id
    const field = this.field();
    if (!field) return;
    this._pagesService.updateField(field.id, {
      [key]: value,
    } as Partial<FormField>);
  }
}
