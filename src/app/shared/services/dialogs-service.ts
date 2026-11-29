import { computed, inject, Service, signal } from '@angular/core';
import { AppDialog, DialogAction } from '../models/dialog.schema';
import { AppService } from './app-service';

@Service()
export class DialogsService {
  private readonly _appService = inject(AppService);

  private readonly _activeDialogId = signal<string | null>(null);

  readonly dialogs = computed(() => this._appService.activeApp().dialogs);

  /**
   * Unlike `PagesService.activePage`, this does NOT fall back to the first
   * dialog: having zero dialogs, or none selected, are both legitimate
   * states here.
   */
  readonly activeDialog = computed<AppDialog | null>(() => {
    const id = this._activeDialogId();
    if (!id) return null;
    return this.dialogs().find(d => d.id === id) ?? null;
  });

  selectDialog(id: string | null): void {
    this._activeDialogId.set(id);
  }

  addDialog(data?: Partial<Omit<AppDialog, 'id'>>): string {
    const id = crypto.randomUUID();
    const dialog: AppDialog = {
      name: 'New Dialog',
      title: 'Dialog title',
      description: '',
      size: 'md',
      contentPageId: null,
      actions: [],
      ...data,
      id,
    };

    this._appService.updateActiveApp(app => ({
      ...app,
      dialogs: [...app.dialogs, dialog],
    }));
    return id;
  }

  updateDialog(id: string, data: Partial<Omit<AppDialog, 'id'>>): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      dialogs: app.dialogs.map(d => (d.id === id ? { ...d, ...data } : d)),
    }));
  }

  deleteDialog(id: string): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      dialogs: app.dialogs.filter(d => d.id !== id),
    }));
    if (this._activeDialogId() === id) {
      this._activeDialogId.set(null);
    }
  }

  addAction(dialogId: string): void {
    const action: DialogAction = {
      id: crypto.randomUUID(),
      label: 'Action',
      variant: 'default',
      action: 'close',
    };
    this._mapActions(dialogId, actions => [...actions, action]);
  }

  updateAction(
    dialogId: string,
    actionId: string,
    data: Partial<Omit<DialogAction, 'id'>>,
  ): void {
    this._mapActions(dialogId, actions =>
      actions.map(a => (a.id === actionId ? { ...a, ...data } : a)),
    );
  }

  removeAction(dialogId: string, actionId: string): void {
    this._mapActions(dialogId, actions =>
      actions.filter(a => a.id !== actionId),
    );
  }

  /** Moves an action one position earlier, if it isn't already first. */
  moveActionUp(dialogId: string, actionId: string): void {
    this._moveAction(dialogId, actionId, -1);
  }

  /** Moves an action one position later, if it isn't already last. */
  moveActionDown(dialogId: string, actionId: string): void {
    this._moveAction(dialogId, actionId, 1);
  }

  private _moveAction(dialogId: string, actionId: string, by: -1 | 1): void {
    const dialog = this.dialogs().find(d => d.id === dialogId);
    if (!dialog) return;

    const index = dialog.actions.findIndex(a => a.id === actionId);
    const targetIndex = index + by;
    if (
      index === -1 ||
      targetIndex < 0 ||
      targetIndex >= dialog.actions.length
    ) {
      return;
    }

    this._mapActions(dialogId, actions => {
      const reordered = [...actions];
      const [moved] = reordered.splice(index, 1);
      reordered.splice(targetIndex, 0, moved);
      return reordered;
    });
  }

  private _mapActions(
    dialogId: string,
    fn: (actions: DialogAction[]) => DialogAction[],
  ): void {
    this._appService.updateActiveApp(app => ({
      ...app,
      dialogs: app.dialogs.map(d =>
        d.id === dialogId ? { ...d, actions: fn(d.actions) } : d,
      ),
    }));
  }
}
