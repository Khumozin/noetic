import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { Component } from '@angular/core';
import { BuilderCanvas } from '../builder-canvas/builder-canvas';
import { BuilderLeftPanel } from '../builder-left-panel/builder-left-panel';
import { BuilderRightPanel } from '../builder-right-panel/builder-right-panel';

@Component({
  hostDirectives: [CdkDropListGroup],
  imports: [BuilderLeftPanel, BuilderCanvas, BuilderRightPanel],
  selector: 'app-builder-pages-view',
  styles: ``,
  template: `
    <aside
      aria-label="Elements and pages"
      class="border-border h-full w-72 shrink-0 overflow-hidden border-r">
      <app-builder-left-panel />
    </aside>
    <section class="h-full min-w-0 flex-1 overflow-y-auto">
      <app-builder-canvas />
    </section>
    <aside
      aria-label="Field settings"
      class="border-border h-full w-80 shrink-0 overflow-y-auto border-l">
      <app-builder-right-panel />
    </aside>
  `,
  host: {
    class: 'flex h-full w-full',
  },
})
export default class BuilderPagesView {}
