import {
  CLOSE_DIALOG_ACTIONS,
  dialogActionKind,
  storedDialogActionSchema,
} from './dialog.schema';

describe('dialog action semantics', () => {
  it('should treat close as closing the dialog', () => {
    expect(dialogActionKind('close')).toBe('close');
  });

  it('should treat the older submit action as closing too', () => {
    expect(dialogActionKind('submit')).toBe('close');
  });

  it('should treat any other value as a workflow id', () => {
    expect(dialogActionKind('0b6d7c3e-1111-4222-8333-444455556666')).toBe(
      'workflow',
    );
    expect(dialogActionKind('anything-else')).toBe('workflow');
  });

  it('should be case sensitive, since ids are opaque', () => {
    expect(dialogActionKind('Close')).toBe('workflow');
  });

  it('should treat an empty action as a workflow (which resolves to nothing)', () => {
    expect(dialogActionKind('')).toBe('workflow');
  });

  it('should expose exactly the built-in close actions', () => {
    expect([...CLOSE_DIALOG_ACTIONS]).toEqual(['close', 'submit']);
  });
});

describe('storedDialogActionSchema', () => {
  const base = { id: 'a1', label: 'OK', action: 'close' };

  it.each(['default', 'outline', 'destructive', 'ghost'])(
    'should keep the %s variant',
    variant => {
      expect(storedDialogActionSchema.parse({ ...base, variant }).variant).toBe(
        variant,
      );
    },
  );

  it('should fall back to default for an unknown variant', () => {
    expect(
      storedDialogActionSchema.parse({ ...base, variant: 'sparkly' }).variant,
    ).toBe('default');
  });
});

describe('dialog action options', () => {
  const base = { id: 'a1', label: 'Create', action: 'wf1' };

  it('should leave both unset for an older action', () => {
    const parsed = storedDialogActionSchema.parse(base);

    expect(parsed.submitsForm).toBeUndefined();
    expect(parsed.closeWhenDone).toBeUndefined();
  });

  it('should keep them', () => {
    expect(
      storedDialogActionSchema.parse({
        ...base,
        submitsForm: true,
        closeWhenDone: true,
      }),
    ).toMatchObject({
      submitsForm: true,
      closeWhenDone: true,
    });
  });

  it('should drop values that are not true or false', () => {
    const parsed = storedDialogActionSchema.parse({
      ...base,
      submitsForm: 'yes',
      closeWhenDone: 1,
    });

    expect(parsed.submitsForm).toBeUndefined();
    expect(parsed.closeWhenDone).toBeUndefined();
  });

  it('should treat the options as part of a workflow action only', () => {
    expect(dialogActionKind('wf1')).toBe('workflow');
    expect(dialogActionKind('close')).toBe('close');
  });
});
