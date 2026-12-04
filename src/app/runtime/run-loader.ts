import {
  Component,
  effect,
  inject,
  input,
  OnDestroy,
  signal,
  untracked,
} from '@angular/core';
import { AppService } from '../shared/services/app-service';
import { loadConfigFile } from './fetch-runtime-files';
import { RunError } from './run-error';
import { RunShell } from './run-shell';
import { RuntimeService } from './runtime-service';

type State =
  | { kind: 'loading' }
  | { kind: 'running'; base: string }
  | { kind: 'error'; message: string; hint: string };

/**
 * `/run/:slug` inside the builder: finds the app with that slug among the
 * ones saved in this browser and runs it, full screen, read-only. An optional
 * `/config.json` is applied in memory (nothing is saved).
 */
@Component({
  imports: [RunError, RunShell],
  selector: 'app-run-loader',
  styles: ``,
  template: `
    @switch (state().kind) {
      @case ('running') {
        <app-run-shell [base]="base()" />
      }
      @case ('error') {
        <app-run-error [message]="message()" [hint]="hint()" />
      }
    }
  `,
})
export class RunLoader implements OnDestroy {
  private readonly _apps = inject(AppService);
  private readonly _runtime = inject(RuntimeService);

  slug = input.required<string>();

  protected readonly state = signal<State>({ kind: 'loading' });
  protected readonly base = () => {
    const s = this.state();
    return s.kind === 'running' ? s.base : '';
  };
  protected readonly message = () => {
    const s = this.state();
    return s.kind === 'error' ? s.message : '';
  };
  protected readonly hint = () => {
    const s = this.state();
    return s.kind === 'error' ? s.hint : '';
  };

  private _run = 0;

  constructor() {
    effect(() => {
      const slug = this.slug();
      // starting reads and writes other signals; only the slug is a trigger
      untracked(() => void this._start(slug));
    });
  }

  ngOnDestroy(): void {
    this._run++;
    this._runtime.stop();
  }

  private async _start(slug: string): Promise<void> {
    const run = ++this._run;
    this._runtime.stop();
    this.state.set({ kind: 'loading' });

    const app = this._apps.apps().find(a => a.metadata.slug === slug);
    if (!app) {
      this.state.set({
        kind: 'error',
        message: `No app with the address "${slug}" is saved in this browser.`,
        hint: 'Apps are saved per browser. Open the builder here and use Run, or deploy the standalone runtime.',
      });
      return;
    }

    const config = await loadConfigFile('/config.json', { lenient: true });
    if (run !== this._run) return; // another app was asked for meanwhile
    if (!config.ok) {
      this.state.set({ kind: 'error', message: config.error, hint: '' });
      return;
    }

    const base = `/run/${slug}`;
    this._runtime.start(app, config.value, base);
    this.state.set({ kind: 'running', base });
  }
}
