import { Component, inject, OnInit, signal } from '@angular/core';
import { HlmToasterImports } from '@neotic/helm/sonner';
import { loadAppFile, loadConfigFile } from './fetch-runtime-files';
import { RunError } from './run-error';
import { RunShell } from './run-shell';
import { RuntimeService } from './runtime-service';

type State =
  | { kind: 'loading' }
  | { kind: 'running' }
  | { kind: 'error'; message: string };

/**
 * The root of the standalone runtime: loads `app.noetic.json` and
 * `config.json` from beside the page, runs the app at the root of the site,
 * and shows what went wrong when it cannot.
 */
@Component({
  imports: [HlmToasterImports, RunError, RunShell],
  selector: 'app-runtime',
  styles: ``,
  template: `
    <hlm-toaster />
    @switch (state().kind) {
      @case ('running') {
        <app-run-shell base="" />
      }
      @case ('error') {
        <app-run-error [message]="errorMessage()" />
      }
      @default {
        <p class="text-muted-foreground p-6 text-sm" role="status">Loading…</p>
      }
    }
  `,
})
export class RuntimeApp implements OnInit {
  private readonly _runtime = inject(RuntimeService);

  protected readonly state = signal<State>({ kind: 'loading' });
  protected readonly errorMessage = () => {
    const s = this.state();
    return s.kind === 'error' ? s.message : '';
  };

  async ngOnInit(): Promise<void> {
    const app = await loadAppFile('app.noetic.json');
    if (!app.ok) return this._fail(app.error);

    const config = await loadConfigFile('config.json');
    if (!config.ok) return this._fail(config.error);

    this._runtime.start(app.value, config.value, '');
    this.state.set({ kind: 'running' });
  }

  private _fail(message: string): void {
    this.state.set({ kind: 'error', message });
  }
}
